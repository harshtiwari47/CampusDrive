import type {
  AdminUserRecord,
  AnalyticsResponse,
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
  SortField,
  SortOrder,
  StorageUsageSummary,
  UploadPreparationResponse,
} from '../shared/types.js';

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  isPlatformAdmin: boolean;
}

export interface FileQueryOptions {
  organizationId: string;
  folderId?: string | null;
  search?: string;
  category?: string;
  sort?: SortField;
  order?: SortOrder;
  starred?: boolean;
  recent?: boolean;
}

export interface VaultBackend {
  authenticate(bearerToken: string): Promise<AuthContext>;

  getProfile(auth: AuthContext): Promise<{ profile: Profile; memberships: OrganizationMembership[] }>;

  listOrganizations(auth: AuthContext): Promise<OrganizationMembership[]>;
  listDirectoryOrganizations(
    auth: AuthContext,
    opts?: { search?: string; type?: OrgType | 'all' }
  ): Promise<DirectoryOrganization[]>;
  applyToOrganization(
    auth: AuthContext,
    orgId: string,
    message?: string
  ): Promise<JoinRequestRecord>;
  cancelJoinRequest(auth: AuthContext, orgId: string): Promise<void>;
  listJoinRequests(
    auth: AuthContext,
    orgId: string,
    status?: JoinRequestStatus | 'all'
  ): Promise<JoinRequestRecord[]>;
  reviewJoinRequest(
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
  ): Promise<JoinRequestRecord>;
  createOrganization(
    auth: AuthContext,
    input: {
      name: string;
      slug?: string;
      orgType: OrgType;
      description?: string;
      storageQuotaBytes: number;
      adminEmail?: string;
    }
  ): Promise<Organization>;
  updateOrganization(
    auth: AuthContext,
    orgId: string,
    input: {
      name?: string;
      description?: string;
      status?: OrgStatus;
      storageQuotaBytes?: number;
    }
  ): Promise<Organization>;

  listMembers(auth: AuthContext, orgId: string): Promise<MemberRecord[]>;
  addMember(
    auth: AuthContext,
    orgId: string,
    input: { email: string; role: OrgRole; canUpload?: boolean; canShare?: boolean }
  ): Promise<MemberRecord>;
  updateMember(
    auth: AuthContext,
    orgId: string,
    memberId: string,
    input: { role?: OrgRole; canUpload?: boolean; canShare?: boolean }
  ): Promise<MemberRecord>;
  removeMember(auth: AuthContext, orgId: string, memberId: string): Promise<void>;

  listFolders(auth: AuthContext, orgId: string, parentId?: string | null): Promise<Folder[]>;
  createFolder(
    auth: AuthContext,
    input: { organizationId: string; parentId?: string | null; name: string }
  ): Promise<Folder>;
  deleteFolder(auth: AuthContext, folderId: string): Promise<void>;

  listFiles(auth: AuthContext, opts: FileQueryOptions): Promise<FileItem[]>;
  getFileDetails(
    auth: AuthContext,
    fileId: string
  ): Promise<{ file: FileItem; breadcrumbs: Folder[]; versionsCount: number }>;
  prepareFileUpload(
    auth: AuthContext,
    input: {
      organizationId: string;
      folderId?: string | null;
      name: string;
      mimeType: string;
      sizeBytes: number;
    }
  ): Promise<UploadPreparationResponse>;
  updateFile(
    auth: AuthContext,
    fileId: string,
    input: { name?: string; folderId?: string | null; isStarred?: boolean }
  ): Promise<FileItem>;
  deleteFile(auth: AuthContext, fileId: string): Promise<{ reclaimedBytes: number }>;
  getFileDownloadUrl(
    auth: AuthContext,
    fileId: string
  ): Promise<{ url: string; fileName: string; expiresInSeconds: number }>;

  listVersions(auth: AuthContext, fileId: string): Promise<FileVersion[]>;
  prepareVersionUpload(
    auth: AuthContext,
    fileId: string,
    input: { mimeType: string; sizeBytes: number }
  ): Promise<UploadPreparationResponse>;
  commitVersion(
    auth: AuthContext,
    fileId: string,
    versionId: string
  ): Promise<{ fileId: string; versionId: string; versionNumber: number; storageUsedBytes: number }>;
  abortVersion(auth: AuthContext, fileId: string, versionId: string): Promise<void>;
  restoreVersion(auth: AuthContext, fileId: string, versionId: string): Promise<FileVersion>;
  getVersionDownloadUrl(
    auth: AuthContext,
    fileId: string,
    versionId: string
  ): Promise<{ url: string; fileName: string; versionNumber: number; expiresInSeconds: number }>;

  listShares(auth: AuthContext, orgId: string): Promise<ShareLinkRecord[]>;
  createShareLink(
    auth: AuthContext,
    fileId: string,
    duration: ShareDuration,
    origin: string
  ): Promise<{ share: ShareLinkRecord; rawToken: string; shareUrl: string }>;
  resolvePublicShareToken(rawToken: string): Promise<{
    file: Pick<FileItem, 'id' | 'name' | 'mime_type' | 'size_bytes' | 'current_version_number'>;
    organizationName: string;
    expiresAt: string;
    expiresInSeconds: number;
  }>;
  downloadPublicShareToken(rawToken: string): Promise<{
    downloadUrl: string;
    expiresInSeconds: number;
    fileName: string;
  }>;
  revokeShareLink(auth: AuthContext, shareId: string): Promise<ShareLinkRecord>;

  getStorageUsage(auth: AuthContext, orgId: string): Promise<StorageUsageSummary>;
  getAnalytics(auth: AuthContext, orgId: string): Promise<AnalyticsResponse>;
  getPlatformStats(auth: AuthContext): Promise<PlatformStatsResponse>;
  listAdminUsers(auth: AuthContext, search?: string): Promise<AdminUserRecord[]>;
}
