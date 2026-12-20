import { randomUUID } from 'node:crypto';
import type {
  AdminUserRecord,
  AnalyticsResponse,
  AuditLog,
  DirectoryOrganization,
  FileItem,
  FileVersion,
  Folder,
  JoinRequestRecord,
  JoinRequestStatus,
  MemberRecord,
  Organization,
  OrganizationMembership,
  OrgRole,
  OrgStatus,
  OrgType,
  PlatformStatsResponse,
  Profile,
  ShareDuration,
  ShareLinkRecord,
  StorageUsageSummary,
  UploadPreparationResponse,
} from '../shared/types.js';
import {
  bytesToGB,
  bytesToMB,
  classifyFileCategory,
  SHARE_DURATION_MS,
  slugifyOrgName,
  validateFileUploadInput,
} from '../shared/validation.js';
import { generateShareToken, hashShareToken } from '../server/crypto.js';
import { ApiError } from '../server/errors.js';
import type { AuthContext, FileQueryOptions, VaultBackend } from '../server/types.js';

interface StoredShare extends ShareLinkRecord {
  token_hash: string;
}

/**
 * Deterministic in-memory implementation of VaultBackend mirroring the exact
 * PostgreSQL FOR UPDATE row-locking, immutable object storage, and RLS tenant boundaries
 * for automated HTTP-level REST API integration testing.
 */
export class InMemoryVaultBackend implements VaultBackend {
  profiles = new Map<string, Profile>();
  tokens = new Map<string, string>(); // bearerToken -> userId
  organizations = new Map<string, Organization>();
  members = new Map<string, MemberRecord & { can_upload: boolean; can_share: boolean }>();
  joinRequests = new Map<string, JoinRequestRecord>();
  folders = new Map<string, Folder>();
  files = new Map<string, FileItem>();
  versions = new Map<string, FileVersion>();
  shares = new Map<string, StoredShare>();
  auditLogs: AuditLog[] = [];
  storageObjects = new Map<string, Uint8Array>();

  // Simulates PostgreSQL row-level FOR UPDATE lock per organization
  private orgLocks = new Map<string, Promise<void>>();
  private nowOffsetMs = 0;

  advanceClockMs(ms: number) {
    this.nowOffsetMs += ms;
  }

  private now(): Date {
    return new Date(Date.now() + this.nowOffsetMs);
  }

  private async withOrgLock<T>(orgId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.orgLocks.get(orgId) || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((res) => {
      release = res;
    });
    this.orgLocks.set(orgId, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  seedUser(input: {
    id?: string;
    email: string;
    fullName: string;
    isPlatformAdmin?: boolean;
    token: string;
  }): Profile {
    const id = input.id || randomUUID();
    const now = this.now().toISOString();
    const profile: Profile = {
      id,
      email: input.email,
      full_name: input.fullName,
      roll_number: null,
      is_platform_admin: Boolean(input.isPlatformAdmin),
      created_at: now,
      updated_at: now,
    };
    this.profiles.set(id, profile);
    this.tokens.set(input.token, id);
    return profile;
  }

  seedOrganization(input: {
    id?: string;
    name: string;
    orgType: OrgType;
    storageQuotaBytes: number;
    status?: OrgStatus;
  }): Organization {
    const id = input.id || randomUUID();
    const now = this.now().toISOString();
    const org: Organization = {
      id,
      name: input.name,
      slug: slugifyOrgName(input.name),
      org_type: input.orgType,
      description: '',
      status: input.status || 'active',
      storage_quota_bytes: input.storageQuotaBytes,
      storage_used_bytes: 0,
      created_by: null,
      created_at: now,
      updated_at: now,
    };
    this.organizations.set(id, org);
    return org;
  }

  seedMembership(input: {
    organizationId: string;
    userId: string;
    role: OrgRole;
    canUpload?: boolean;
    canShare?: boolean;
  }): MemberRecord {
    const profile = this.profiles.get(input.userId);
    if (!profile) throw new Error('Profile missing');
    const id = randomUUID();
    const rec: MemberRecord = {
      id,
      organization_id: input.organizationId,
      user_id: input.userId,
      role: input.role,
      can_upload: input.role === 'org_admin' ? true : input.canUpload ?? true,
      can_share: input.role === 'org_admin' ? true : input.canShare ?? true,
      joined_at: this.now().toISOString(),
      profile: {
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name,
        roll_number: profile.roll_number,
      },
    };
    this.members.set(id, rec);
    return rec;
  }

  putStorageObject(storagePath: string, sizeBytes: number) {
    this.storageObjects.set(storagePath, new Uint8Array(sizeBytes));
  }

  private findMember(orgId: string, userId: string): MemberRecord | undefined {
    for (const m of this.members.values()) {
      if (m.organization_id === orgId && m.user_id === userId) return m;
    }
    return undefined;
  }

  private requireMember(orgId: string, userId: string): MemberRecord {
    const m = this.findMember(orgId, userId);
    if (!m) throw new ApiError(403, 'FORBIDDEN', 'You do not belong to this organization.');
    return m;
  }

  private requireOrgAdmin(orgId: string, auth: AuthContext) {
    if (auth.isPlatformAdmin) return;
    const m = this.requireMember(orgId, auth.userId);
    if (m.role !== 'org_admin') {
      throw new ApiError(403, 'FORBIDDEN', 'Organization administrator role required.');
    }
  }

  private requireActiveOrg(orgId: string): Organization {
    const org = this.organizations.get(orgId);
    if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
    if (org.status !== 'active') throw new ApiError(403, 'ORG_SUSPENDED', 'Organization is suspended.');
    return org;
  }

  async authenticate(bearerToken: string): Promise<AuthContext> {
    const userId = this.tokens.get(bearerToken);
    if (!userId) throw new ApiError(401, 'UNAUTHORIZED', 'Invalid token.');
    const profile = this.profiles.get(userId);
    if (!profile) throw new ApiError(401, 'UNAUTHORIZED', 'Profile not found.');
    return {
      userId: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      isPlatformAdmin: profile.is_platform_admin,
    };
  }

  async getProfile(auth: AuthContext) {
    const profile = this.profiles.get(auth.userId)!;
    return { profile, memberships: await this.listOrganizations(auth) };
  }

  async listOrganizations(auth: AuthContext): Promise<OrganizationMembership[]> {
    const result: OrganizationMembership[] = [];
    const seen = new Set<string>();
    for (const m of this.members.values()) {
      if (m.user_id !== auth.userId) continue;
      const org = this.organizations.get(m.organization_id);
      if (!org) continue;
      seen.add(org.id);
      result.push({
        ...org,
        role: m.role,
        can_upload: m.can_upload,
        can_share: m.can_share,
        joined_at: m.joined_at,
      });
    }
    if (auth.isPlatformAdmin) {
      for (const org of this.organizations.values()) {
        if (!seen.has(org.id)) {
          result.push({
            ...org,
            role: 'org_admin',
            can_upload: true,
            can_share: true,
            joined_at: org.created_at,
          });
        }
      }
    }
    return result;
  }

  async createOrganization(
    auth: AuthContext,
    input: {
      name: string;
      slug?: string;
      orgType: OrgType;
      description?: string;
      storageQuotaBytes: number;
      adminEmail?: string;
    }
  ): Promise<Organization> {
    if (!auth.isPlatformAdmin) {
      throw new ApiError(403, 'FORBIDDEN', 'Only platform administrators can create organizations.');
    }
    const org = this.seedOrganization({
      name: input.name,
      orgType: input.orgType,
      storageQuotaBytes: input.storageQuotaBytes,
    });
    org.description = input.description || '';
    org.created_by = auth.userId;
    return org;
  }

  async updateOrganization(
    auth: AuthContext,
    orgId: string,
    input: { name?: string; description?: string; status?: OrgStatus; storageQuotaBytes?: number }
  ): Promise<Organization> {
    this.requireOrgAdmin(orgId, auth);
    if ((input.status !== undefined || input.storageQuotaBytes !== undefined) && !auth.isPlatformAdmin) {
      throw new ApiError(403, 'FORBIDDEN', 'Only platform administrators may modify quota or status.');
    }
    const org = this.organizations.get(orgId);
    if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
    if (input.name !== undefined) org.name = input.name;
    if (input.description !== undefined) org.description = input.description;
    if (input.status !== undefined) org.status = input.status;
    if (input.storageQuotaBytes !== undefined) org.storage_quota_bytes = input.storageQuotaBytes;
    org.updated_at = this.now().toISOString();
    return org;
  }

  async listMembers(auth: AuthContext, orgId: string): Promise<MemberRecord[]> {
    if (!auth.isPlatformAdmin) this.requireMember(orgId, auth.userId);
    return Array.from(this.members.values()).filter((m) => m.organization_id === orgId);
  }

  async addMember(
    auth: AuthContext,
    orgId: string,
    input: { email: string; role: OrgRole; canUpload?: boolean; canShare?: boolean }
  ): Promise<MemberRecord> {
    this.requireOrgAdmin(orgId, auth);
    this.requireActiveOrg(orgId);
    const target = Array.from(this.profiles.values()).find(
      (p) => p.email.toLowerCase() === input.email.toLowerCase()
    );
    if (!target) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found.');
    return this.seedMembership({
      organizationId: orgId,
      userId: target.id,
      role: input.role,
      canUpload: input.canUpload,
      canShare: input.canShare,
    });
  }

  async updateMember(
    auth: AuthContext,
    orgId: string,
    memberId: string,
    input: { role?: OrgRole; canUpload?: boolean; canShare?: boolean }
  ): Promise<MemberRecord> {
    this.requireOrgAdmin(orgId, auth);
    const member = this.members.get(memberId);
    if (!member || member.organization_id !== orgId) throw new ApiError(404, 'NOT_FOUND', 'Not found.');
    if (input.role !== undefined) member.role = input.role;
    if (input.canUpload !== undefined) member.can_upload = input.canUpload;
    if (input.canShare !== undefined) member.can_share = input.canShare;
    return member;
  }

  async removeMember(auth: AuthContext, orgId: string, memberId: string): Promise<void> {
    this.requireOrgAdmin(orgId, auth);
    const member = this.members.get(memberId);
    if (!member || member.organization_id !== orgId) throw new ApiError(404, 'NOT_FOUND', 'Not found.');
    this.members.delete(memberId);
  }

  async listFolders(auth: AuthContext, orgId: string, parentId?: string | null): Promise<Folder[]> {
    this.requireMember(orgId, auth.userId);
    return Array.from(this.folders.values()).filter((f) => {
      if (f.organization_id !== orgId) return false;
      if (parentId === undefined) return true;
      return f.parent_id === parentId;
    });
  }

  async createFolder(
    auth: AuthContext,
    input: { organizationId: string; parentId?: string | null; name: string }
  ): Promise<Folder> {
    const m = this.requireMember(input.organizationId, auth.userId);
    if (m.role !== 'org_admin' && !m.can_upload) throw new ApiError(403, 'FORBIDDEN', 'Cannot create folder.');
    this.requireActiveOrg(input.organizationId);
    const folder: Folder = {
      id: randomUUID(),
      organization_id: input.organizationId,
      parent_id: input.parentId ?? null,
      name: input.name,
      created_by: auth.userId,
      created_at: this.now().toISOString(),
      updated_at: this.now().toISOString(),
    };
    this.folders.set(folder.id, folder);
    return folder;
  }

  async deleteFolder(auth: AuthContext, folderId: string): Promise<void> {
    const folder = this.folders.get(folderId);
    if (!folder) throw new ApiError(404, 'NOT_FOUND', 'Folder not found.');
    this.requireOrgAdmin(folder.organization_id, auth);
    this.folders.delete(folderId);
  }

  async listFiles(auth: AuthContext, opts: FileQueryOptions): Promise<FileItem[]> {
    this.requireMember(opts.organizationId, auth.userId);
    let items = Array.from(this.files.values()).filter(
      (f) => f.organization_id === opts.organizationId && f.status === 'ready'
    );
    if (opts.starred) {
      items = items.filter((f) => f.is_starred);
    } else if (!opts.recent && !opts.search && (!opts.category || opts.category === 'all')) {
      items = items.filter((f) => f.folder_id === (opts.folderId ?? null));
    }
    if (opts.search) {
      const q = opts.search.toLowerCase();
      items = items.filter((f) => f.name.toLowerCase().includes(q));
    }
    if (opts.category && opts.category !== 'all') {
      items = items.filter((f) => classifyFileCategory(f.mime_type, f.name) === opts.category);
    }
    const dir = opts.order === 'asc' ? 1 : -1;
    items.sort((a, b) => {
      if (opts.sort === 'name') return a.name.localeCompare(b.name) * dir;
      if (opts.sort === 'size') return (a.size_bytes - b.size_bytes) * dir;
      return (new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime()) * dir;
    });
    return items;
  }

  async getFileDetails(auth: AuthContext, fileId: string) {
    const file = this.files.get(fileId);
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');
    this.requireMember(file.organization_id, auth.userId);
    const versionsCount = Array.from(this.versions.values()).filter(
      (v) => v.file_id === fileId && v.status === 'ready'
    ).length;
    return { file, breadcrumbs: [], versionsCount };
  }

  async prepareFileUpload(
    auth: AuthContext,
    input: { organizationId: string; folderId?: string | null; name: string; mimeType: string; sizeBytes: number }
  ): Promise<UploadPreparationResponse> {
    const val = validateFileUploadInput({
      name: input.name,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });
    if (!val.valid) throw new ApiError(400, 'VALIDATION_ERROR', val.error);

    const m = this.requireMember(input.organizationId, auth.userId);
    if (m.role !== 'org_admin' && !m.can_upload) {
      throw new ApiError(403, 'FORBIDDEN', 'Upload permission disabled.');
    }

    return this.withOrgLock(input.organizationId, async () => {
      const org = this.requireActiveOrg(input.organizationId);
      // Artificial microtask delay to stress concurrent locking
      await Promise.resolve();
      if (org.storage_used_bytes + input.sizeBytes > org.storage_quota_bytes) {
        throw new ApiError(
          413,
          'QUOTA_EXCEEDED',
          `Upload of ${input.sizeBytes} bytes exceeds remaining quota (${org.storage_used_bytes}/${org.storage_quota_bytes}).`
        );
      }

      org.storage_used_bytes += input.sizeBytes;
      const fileId = randomUUID();
      const versionId = randomUUID();
      const storagePath = `organizations/${org.id}/files/${fileId}/${versionId}`;
      const now = this.now().toISOString();

      this.files.set(fileId, {
        id: fileId,
        organization_id: org.id,
        folder_id: input.folderId ?? null,
        name: input.name,
        mime_type: input.mimeType,
        size_bytes: input.sizeBytes,
        current_version_id: versionId,
        current_version_number: 1,
        is_starred: false,
        status: 'pending',
        created_by: auth.userId,
        created_at: now,
        updated_at: now,
      });

      this.versions.set(versionId, {
        id: versionId,
        file_id: fileId,
        organization_id: org.id,
        version_number: 1,
        size_bytes: input.sizeBytes,
        storage_path: storagePath,
        mime_type: input.mimeType,
        status: 'pending',
        restored_from_version_id: null,
        uploaded_by: auth.userId,
        created_at: now,
      });

      return {
        file_id: fileId,
        version_id: versionId,
        version_number: 1,
        storage_path: storagePath,
        signed_upload_url: `https://storage.local/upload/${storagePath}`,
        upload_token: 'mock-upload-token',
        storage_used_bytes: org.storage_used_bytes,
        storage_quota_bytes: org.storage_quota_bytes,
      };
    });
  }

  async updateFile(
    auth: AuthContext,
    fileId: string,
    input: { name?: string; folderId?: string | null; isStarred?: boolean }
  ): Promise<FileItem> {
    const file = this.files.get(fileId);
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');
    this.requireMember(file.organization_id, auth.userId);
    this.requireActiveOrg(file.organization_id);
    if (input.name !== undefined) file.name = input.name;
    if (input.folderId !== undefined) file.folder_id = input.folderId;
    if (input.isStarred !== undefined) file.is_starred = input.isStarred;
    file.updated_at = this.now().toISOString();
    return file;
  }

  async deleteFile(auth: AuthContext, fileId: string): Promise<{ reclaimedBytes: number }> {
    const file = this.files.get(fileId);
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');
    const m = this.requireMember(file.organization_id, auth.userId);
    if (m.role !== 'org_admin' && file.created_by !== auth.userId) {
      throw new ApiError(403, 'FORBIDDEN', 'Only admins or file owner can delete files.');
    }

    return this.withOrgLock(file.organization_id, async () => {
      const org = this.requireActiveOrg(file.organization_id);
      let reclaimed = 0;
      for (const [vid, ver] of this.versions.entries()) {
        if (ver.file_id === fileId) {
          reclaimed += ver.size_bytes;
          this.storageObjects.delete(ver.storage_path);
          this.versions.delete(vid);
        }
      }
      for (const [sid, s] of this.shares.entries()) {
        if (s.file_id === fileId) this.shares.delete(sid);
      }
      this.files.delete(fileId);
      org.storage_used_bytes = Math.max(0, org.storage_used_bytes - reclaimed);
      return { reclaimedBytes: reclaimed };
    });
  }

  async getFileDownloadUrl(auth: AuthContext, fileId: string) {
    const file = this.files.get(fileId);
    if (!file || file.status !== 'ready' || !file.current_version_id) {
      throw new ApiError(404, 'NOT_FOUND', 'File not found.');
    }
    this.requireMember(file.organization_id, auth.userId);
    const ver = this.versions.get(file.current_version_id)!;
    return {
      url: `https://storage.local/signed/${ver.storage_path}?exp=60`,
      fileName: file.name,
      expiresInSeconds: 60,
    };
  }

  async listVersions(auth: AuthContext, fileId: string): Promise<FileVersion[]> {
    const file = this.files.get(fileId);
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');
    this.requireMember(file.organization_id, auth.userId);
    return Array.from(this.versions.values())
      .filter((v) => v.file_id === fileId && v.status === 'ready')
      .sort((a, b) => b.version_number - a.version_number);
  }

  async prepareVersionUpload(
    auth: AuthContext,
    fileId: string,
    input: { mimeType: string; sizeBytes: number }
  ): Promise<UploadPreparationResponse> {
    const file = this.files.get(fileId);
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');
    const m = this.requireMember(file.organization_id, auth.userId);
    if (m.role !== 'org_admin' && !m.can_upload) throw new ApiError(403, 'FORBIDDEN', 'No upload permission.');

    return this.withOrgLock(file.organization_id, async () => {
      const org = this.requireActiveOrg(file.organization_id);
      if (org.storage_used_bytes + input.sizeBytes > org.storage_quota_bytes) {
        throw new ApiError(413, 'QUOTA_EXCEEDED', 'New version exceeds quota.');
      }
      org.storage_used_bytes += input.sizeBytes;
      const existing = Array.from(this.versions.values()).filter((v) => v.file_id === fileId);
      const nextNum = existing.reduce((max, v) => Math.max(max, v.version_number), 0) + 1;
      const versionId = randomUUID();
      const storagePath = `organizations/${org.id}/files/${fileId}/${versionId}`;

      this.versions.set(versionId, {
        id: versionId,
        file_id: fileId,
        organization_id: org.id,
        version_number: nextNum,
        size_bytes: input.sizeBytes,
        storage_path: storagePath,
        mime_type: input.mimeType,
        status: 'pending',
        restored_from_version_id: null,
        uploaded_by: auth.userId,
        created_at: this.now().toISOString(),
      });

      return {
        file_id: fileId,
        version_id: versionId,
        version_number: nextNum,
        storage_path: storagePath,
        signed_upload_url: `https://storage.local/upload/${storagePath}`,
        upload_token: 'mock-upload-token',
        storage_used_bytes: org.storage_used_bytes,
        storage_quota_bytes: org.storage_quota_bytes,
      };
    });
  }

  async commitVersion(auth: AuthContext, fileId: string, versionId: string) {
    const ver = this.versions.get(versionId);
    const file = this.files.get(fileId);
    if (!ver || !file || ver.file_id !== fileId) {
      throw new ApiError(404, 'NOT_FOUND', 'Version not found.');
    }
    this.requireMember(ver.organization_id, auth.userId);
    const obj = this.storageObjects.get(ver.storage_path);
    if (!obj) {
      throw new ApiError(400, 'UPLOAD_INCOMPLETE', 'Object missing from storage.');
    }
    ver.status = 'ready';
    file.status = 'ready';
    file.current_version_id = ver.id;
    file.current_version_number = ver.version_number;
    file.size_bytes = ver.size_bytes;
    file.mime_type = ver.mime_type;
    file.updated_at = this.now().toISOString();
    const org = this.organizations.get(ver.organization_id)!;
    return {
      fileId,
      versionId,
      versionNumber: ver.version_number,
      storageUsedBytes: org.storage_used_bytes,
    };
  }

  async abortVersion(auth: AuthContext, fileId: string, versionId: string): Promise<void> {
    const ver = this.versions.get(versionId);
    if (!ver || ver.file_id !== fileId || ver.status !== 'pending') return;
    this.requireMember(ver.organization_id, auth.userId);
    await this.withOrgLock(ver.organization_id, async () => {
      const org = this.organizations.get(ver.organization_id)!;
      org.storage_used_bytes = Math.max(0, org.storage_used_bytes - ver.size_bytes);
      this.versions.delete(versionId);
      this.storageObjects.delete(ver.storage_path);
      const remaining = Array.from(this.versions.values()).filter((v) => v.file_id === fileId);
      if (remaining.length === 0) this.files.delete(fileId);
    });
  }

  async restoreVersion(auth: AuthContext, fileId: string, versionId: string): Promise<FileVersion> {
    const src = this.versions.get(versionId);
    const file = this.files.get(fileId);
    if (!src || !file || src.file_id !== fileId || src.status !== 'ready') {
      throw new ApiError(404, 'NOT_FOUND', 'Source version not found.');
    }
    this.requireMember(file.organization_id, auth.userId);

    return this.withOrgLock(file.organization_id, async () => {
      const org = this.requireActiveOrg(file.organization_id);
      if (org.storage_used_bytes + src.size_bytes > org.storage_quota_bytes) {
        throw new ApiError(413, 'QUOTA_EXCEEDED', 'Restore exceeds remaining quota.');
      }
      org.storage_used_bytes += src.size_bytes;
      const existing = Array.from(this.versions.values()).filter((v) => v.file_id === fileId);
      const nextNum = existing.reduce((max, v) => Math.max(max, v.version_number), 0) + 1;
      const newId = randomUUID();
      const newPath = `organizations/${org.id}/files/${fileId}/${newId}`;

      const srcBytes = this.storageObjects.get(src.storage_path) || new Uint8Array(src.size_bytes);
      this.storageObjects.set(newPath, new Uint8Array(srcBytes));

      const restored: FileVersion = {
        id: newId,
        file_id: fileId,
        organization_id: org.id,
        version_number: nextNum,
        size_bytes: src.size_bytes,
        storage_path: newPath,
        mime_type: src.mime_type,
        status: 'ready',
        restored_from_version_id: src.id,
        uploaded_by: auth.userId,
        created_at: this.now().toISOString(),
      };
      this.versions.set(newId, restored);
      file.current_version_id = newId;
      file.current_version_number = nextNum;
      file.size_bytes = src.size_bytes;
      file.updated_at = this.now().toISOString();
      return restored;
    });
  }

  async getVersionDownloadUrl(auth: AuthContext, fileId: string, versionId: string) {
    const file = this.files.get(fileId);
    const ver = this.versions.get(versionId);
    if (!file || !ver || ver.file_id !== fileId) throw new ApiError(404, 'NOT_FOUND', 'Version missing.');
    this.requireMember(file.organization_id, auth.userId);
    return {
      url: `https://storage.local/signed/${ver.storage_path}?exp=60`,
      fileName: file.name,
      versionNumber: ver.version_number,
      expiresInSeconds: 60,
    };
  }

  async listShares(auth: AuthContext, orgId: string): Promise<ShareLinkRecord[]> {
    this.requireMember(orgId, auth.userId);
    const nowMs = this.now().getTime();
    return Array.from(this.shares.values())
      .filter((s) => s.organization_id === orgId)
      .map((s) => ({
        ...s,
        status: s.revoked_at ? 'revoked' : new Date(s.expires_at).getTime() <= nowMs ? 'expired' : 'active',
      }));
  }

  async createShareLink(auth: AuthContext, fileId: string, duration: ShareDuration, origin: string) {
    const file = this.files.get(fileId);
    if (!file || file.status !== 'ready') throw new ApiError(404, 'NOT_FOUND', 'File not found.');
    const m = this.requireMember(file.organization_id, auth.userId);
    if (m.role !== 'org_admin' && !m.can_share) throw new ApiError(403, 'FORBIDDEN', 'Share disabled.');
    this.requireActiveOrg(file.organization_id);

    const { rawToken, tokenHash, tokenPrefix } = generateShareToken();
    const expiresAt = new Date(this.now().getTime() + SHARE_DURATION_MS[duration]).toISOString();
    const share: StoredShare = {
      id: randomUUID(),
      file_id: fileId,
      organization_id: file.organization_id,
      created_by: auth.userId,
      token_hash: tokenHash,
      token_prefix: tokenPrefix,
      expires_at: expiresAt,
      revoked_at: null,
      access_count: 0,
      last_accessed_at: null,
      created_at: this.now().toISOString(),
      status: 'active',
    };
    this.shares.set(share.id, share);
    return { share, rawToken, shareUrl: `${origin}/share/${rawToken}` };
  }

  async resolvePublicShareToken(rawToken: string) {
    const hash = hashShareToken(rawToken);
    const share = Array.from(this.shares.values()).find((s) => s.token_hash === hash);
    if (!share) throw new ApiError(404, 'SHARE_NOT_FOUND', 'Share link not found.');
    if (share.revoked_at) throw new ApiError(410, 'SHARE_REVOKED', 'Share link has been revoked.');
    if (new Date(share.expires_at).getTime() <= this.now().getTime()) {
      throw new ApiError(410, 'SHARE_EXPIRED', 'Share link has expired.');
    }
    const org = this.organizations.get(share.organization_id)!;
    if (org.status !== 'active') throw new ApiError(403, 'ORG_SUSPENDED', 'Organization is suspended.');
    const file = this.files.get(share.file_id)!;
    return {
      file: {
        id: file.id,
        name: file.name,
        mime_type: file.mime_type,
        size_bytes: file.size_bytes,
        current_version_number: file.current_version_number,
      },
      organizationName: org.name,
      expiresAt: share.expires_at,
      expiresInSeconds: 60,
    };
  }

  async downloadPublicShareToken(rawToken: string) {
    const hash = hashShareToken(rawToken);
    const share = Array.from(this.shares.values()).find((s) => s.token_hash === hash);
    if (!share) throw new ApiError(404, 'SHARE_NOT_FOUND', 'Share link not found.');
    if (share.revoked_at) throw new ApiError(410, 'SHARE_REVOKED', 'Share link has been revoked.');
    if (new Date(share.expires_at).getTime() <= this.now().getTime()) {
      throw new ApiError(410, 'SHARE_EXPIRED', 'Share link has expired.');
    }
    const org = this.organizations.get(share.organization_id)!;
    if (org.status !== 'active') throw new ApiError(403, 'ORG_SUSPENDED', 'Organization is suspended.');
    const file = this.files.get(share.file_id)!;
    const ver = this.versions.get(file.current_version_id!)!;
    share.access_count += 1;
    share.last_accessed_at = this.now().toISOString();
    return {
      downloadUrl: `https://storage.local/signed/${ver.storage_path}?exp=60`,
      expiresInSeconds: 60,
      fileName: file.name,
    };
  }

  async revokeShareLink(auth: AuthContext, shareId: string): Promise<ShareLinkRecord> {
    const share = this.shares.get(shareId);
    if (!share) throw new ApiError(404, 'NOT_FOUND', 'Share link not found.');
    const m = this.requireMember(share.organization_id, auth.userId);
    if (share.created_by !== auth.userId && m.role !== 'org_admin') {
      throw new ApiError(403, 'FORBIDDEN', 'Only creator or org admin can revoke.');
    }
    share.revoked_at = this.now().toISOString();
    share.status = 'revoked';
    return share;
  }

  async getStorageUsage(auth: AuthContext, orgId: string): Promise<StorageUsageSummary> {
    if (!auth.isPlatformAdmin) this.requireMember(orgId, auth.userId);
    const org = this.organizations.get(orgId);
    if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
    const files = Array.from(this.files.values()).filter(
      (f) => f.organization_id === orgId && f.status === 'ready'
    );
    const versionCount = Array.from(this.versions.values()).filter(
      (v) => v.organization_id === orgId && v.status === 'ready'
    ).length;
    const memberCount = Array.from(this.members.values()).filter(
      (m) => m.organization_id === orgId
    ).length;
    const remaining = Math.max(0, org.storage_quota_bytes - org.storage_used_bytes);
    return {
      organization_id: org.id,
      organization_name: org.name,
      status: org.status,
      storage_quota_bytes: org.storage_quota_bytes,
      storage_used_bytes: org.storage_used_bytes,
      storage_remaining_bytes: remaining,
      usage_percentage: Number(((org.storage_used_bytes / org.storage_quota_bytes) * 100).toFixed(2)),
      quota_mb: bytesToMB(org.storage_quota_bytes),
      used_mb: bytesToMB(org.storage_used_bytes),
      remaining_mb: bytesToMB(remaining),
      quota_gb: bytesToGB(org.storage_quota_bytes),
      used_gb: bytesToGB(org.storage_used_bytes),
      remaining_gb: bytesToGB(remaining),
      file_count: files.length,
      version_count: versionCount,
      member_count: memberCount,
      category_breakdown: [],
      recent_files: files.slice(0, 6),
    };
  }

  async getAnalytics(auth: AuthContext, orgId: string): Promise<AnalyticsResponse> {
    const usage = await this.getStorageUsage(auth, orgId);
    return {
      usage,
      active_versions_bytes: usage.storage_used_bytes,
      historical_versions_bytes: 0,
      largest_files: usage.recent_files,
      audit_logs: this.auditLogs,
    };
  }

  async getPlatformStats(auth: AuthContext): Promise<PlatformStatsResponse> {
    if (!auth.isPlatformAdmin) {
      throw new ApiError(403, 'FORBIDDEN', 'Platform admin required.');
    }
    const orgs = Array.from(this.organizations.values());
    return {
      total_organizations: orgs.length,
      active_organizations: orgs.filter((o) => o.status === 'active').length,
      suspended_organizations: orgs.filter((o) => o.status === 'suspended').length,
      total_users: this.profiles.size,
      total_files: this.files.size,
      total_storage_used_bytes: orgs.reduce((s, o) => s + o.storage_used_bytes, 0),
      total_storage_quota_bytes: orgs.reduce((s, o) => s + o.storage_quota_bytes, 0),
      organizations: orgs,
      recent_audit_logs: this.auditLogs,
    };
  }

  async listDirectoryOrganizations(
    auth: AuthContext,
    opts?: { search?: string; type?: OrgType | 'all' }
  ): Promise<DirectoryOrganization[]> {
    const q = (opts?.search || '').trim().toLowerCase();
    const out: DirectoryOrganization[] = [];
    for (const org of this.organizations.values()) {
      if (opts?.type && opts.type !== 'all' && org.org_type !== opts.type) continue;
      if (
        q &&
        !org.name.toLowerCase().includes(q) &&
        !org.slug.toLowerCase().includes(q) &&
        !org.description.toLowerCase().includes(q)
      ) {
        continue;
      }
      const memberList = Array.from(this.members.values()).filter(
        (m) => m.organization_id === org.id
      );
      const mine = memberList.find((m) => m.user_id === auth.userId);
      const req = Array.from(this.joinRequests.values()).find(
        (r) => r.organization_id === org.id && r.user_id === auth.userId
      );
      out.push({
        id: org.id,
        name: org.name,
        slug: org.slug,
        org_type: org.org_type,
        description: org.description,
        status: org.status,
        member_count: memberList.length,
        membership_role: mine ? mine.role : null,
        join_request: req
          ? {
              id: req.id,
              status: req.status,
              message: req.message,
              review_note: req.review_note,
              created_at: req.created_at,
              updated_at: req.updated_at,
            }
          : null,
      });
    }
    return out;
  }

  async applyToOrganization(
    auth: AuthContext,
    orgId: string,
    message?: string
  ): Promise<JoinRequestRecord> {
    const org = this.organizations.get(orgId);
    if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
    if (org.status !== 'active') {
      throw new ApiError(403, 'ORG_SUSPENDED', 'Organization is suspended.');
    }
    const alreadyMember = Array.from(this.members.values()).some(
      (m) => m.organization_id === orgId && m.user_id === auth.userId
    );
    if (alreadyMember) {
      throw new ApiError(409, 'ALREADY_MEMBER', 'Already a member.');
    }
    const existing = Array.from(this.joinRequests.values()).find(
      (r) => r.organization_id === orgId && r.user_id === auth.userId
    );
    if (existing && existing.status === 'pending') {
      throw new ApiError(409, 'DUPLICATE', 'Pending request already exists.');
    }
    const profile = this.profiles.get(auth.userId)!;
    const now = this.now().toISOString();
    const record: JoinRequestRecord = existing
      ? {
          ...existing,
          message: (message || '').trim().slice(0, 500),
          status: 'pending',
          reviewed_by: null,
          reviewed_at: null,
          review_note: '',
          updated_at: now,
        }
      : {
          id: randomUUID(),
          organization_id: orgId,
          user_id: auth.userId,
          message: (message || '').trim().slice(0, 500),
          status: 'pending',
          reviewed_by: null,
          reviewed_at: null,
          review_note: '',
          created_at: now,
          updated_at: now,
          profile: {
            id: profile.id,
            email: profile.email,
            full_name: profile.full_name,
            roll_number: profile.roll_number,
          },
        };
    this.joinRequests.set(record.id, record);
    return record;
  }

  async cancelJoinRequest(auth: AuthContext, orgId: string): Promise<void> {
    const existing = Array.from(this.joinRequests.values()).find(
      (r) => r.organization_id === orgId && r.user_id === auth.userId && r.status === 'pending'
    );
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'No pending request found.');
    this.joinRequests.delete(existing.id);
  }

  async listJoinRequests(
    auth: AuthContext,
    orgId: string,
    status?: JoinRequestStatus | 'all'
  ): Promise<JoinRequestRecord[]> {
    this.requireOrgAdmin(orgId, auth);
    return Array.from(this.joinRequests.values()).filter(
      (r) => r.organization_id === orgId && (!status || status === 'all' || r.status === status)
    );
  }

  async reviewJoinRequest(
    auth: AuthContext,
    orgId: string,
    requestId: string,
    input: {
      decision: 'approve' | 'reject';
      reviewNote?: string;
      role?: OrgRole;
      canUpload?: boolean;
      canShare?: boolean;
    }
  ): Promise<JoinRequestRecord> {
    this.requireOrgAdmin(orgId, auth);
    const existing = this.joinRequests.get(requestId);
    if (!existing || existing.organization_id !== orgId) {
      throw new ApiError(404, 'NOT_FOUND', 'Join request not found.');
    }
    if (existing.status !== 'pending') {
      throw new ApiError(409, 'ALREADY_REVIEWED', 'Already reviewed.');
    }
    const now = this.now().toISOString();
    if (input.decision === 'approve') {
      const assignedRole: OrgRole = input.role === 'org_admin' ? 'org_admin' : 'member';
      const existingMem = Array.from(this.members.values()).find(
        (m) => m.organization_id === orgId && m.user_id === existing.user_id
      );
      if (!existingMem) {
        const memId = randomUUID();
        this.members.set(memId, {
          id: memId,
          organization_id: orgId,
          user_id: existing.user_id,
          role: assignedRole,
          can_upload: assignedRole === 'org_admin' ? true : (input.canUpload ?? true),
          can_share: assignedRole === 'org_admin' ? true : (input.canShare ?? true),
          joined_at: now,
          profile: existing.profile,
        });
      }
    }
    const updated: JoinRequestRecord = {
      ...existing,
      status: input.decision === 'approve' ? 'approved' : 'rejected',
      reviewed_by: auth.userId,
      reviewed_at: now,
      review_note: (input.reviewNote || '').trim().slice(0, 300),
      updated_at: now,
    };
    this.joinRequests.set(requestId, updated);
    return updated;
  }

  async listAdminUsers(auth: AuthContext, search?: string): Promise<AdminUserRecord[]> {
    if (!auth.isPlatformAdmin) {
      throw new ApiError(403, 'FORBIDDEN', 'Platform admin required.');
    }
    const q = (search || '').trim().toLowerCase();
    const out: AdminUserRecord[] = [];
    for (const p of this.profiles.values()) {
      if (
        q &&
        !p.email.toLowerCase().includes(q) &&
        !p.full_name.toLowerCase().includes(q) &&
        !(p.roll_number || '').toLowerCase().includes(q)
      ) {
        continue;
      }
      const memberships = Array.from(this.members.values())
        .filter((m) => m.user_id === p.id)
        .map((m) => {
          const org = this.organizations.get(m.organization_id)!;
          return {
            member_id: m.id,
            organization_id: m.organization_id,
            organization_name: org.name,
            org_type: org.org_type,
            role: m.role,
          };
        });
      const pending_requests_count = Array.from(this.joinRequests.values()).filter(
        (r) => r.user_id === p.id && r.status === 'pending'
      ).length;
      out.push({
        id: p.id,
        email: p.email,
        full_name: p.full_name,
        roll_number: p.roll_number,
        is_platform_admin: p.is_platform_admin,
        created_at: p.created_at,
        memberships,
        pending_requests_count,
      });
    }
    return out;
  }
}
