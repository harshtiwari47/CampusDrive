import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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
import { generateShareToken, hashShareToken } from './crypto.js';
import { ApiError, throwRpcError } from './errors.js';
import type { AuthContext, FileQueryOptions, VaultBackend } from './types.js';

function getEnv(name: string, fallbackName?: string): string {
  const val = process.env[name] || (fallbackName ? process.env[fallbackName] : undefined);
  if (!val) {
    throw new ApiError(
      500,
      'CONFIG_MISSING',
      `Server configuration missing required environment variable (${name}).`
    );
  }
  return val;
}

function getBucketName(): string {
  return process.env.SUPABASE_STORAGE_BUCKET || 'campusdrive';
}

export class SupabaseVaultBackend implements VaultBackend {
  private adminClient: SupabaseClient | null = null;

  private getAdmin(): SupabaseClient {
    if (!this.adminClient) {
      const url = getEnv('SUPABASE_URL', 'VITE_SUPABASE_URL');
      const serviceKey = getEnv('SUPABASE_SERVICE_ROLE_KEY');
      this.adminClient = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
    return this.adminClient;
  }

  private async getMembership(
    orgId: string,
    userId: string
  ): Promise<{ role: OrgRole; can_upload: boolean; can_share: boolean } | null> {
    const { data, error } = await this.getAdmin()
      .from('organization_members')
      .select('role, can_upload, can_share')
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw new ApiError(500, 'DB_ERROR', error.message);
    return data as { role: OrgRole; can_upload: boolean; can_share: boolean } | null;
  }

  private async requireOrgMember(orgId: string, userId: string) {
    const membership = await this.getMembership(orgId, userId);
    if (!membership) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not belong to this organization.');
    }
    return membership;
  }

  private async requireOrgAdmin(orgId: string, auth: AuthContext) {
    if (auth.isPlatformAdmin) return;
    const membership = await this.requireOrgMember(orgId, auth.userId);
    if (membership.role !== 'org_admin') {
      throw new ApiError(403, 'FORBIDDEN', 'Organization administrator role required.');
    }
  }

  private async requireActiveOrg(orgId: string): Promise<Organization> {
    const { data, error } = await this.getAdmin()
      .from('organizations')
      .select('*')
      .eq('id', orgId)
      .maybeSingle();
    if (error) throw new ApiError(500, 'DB_ERROR', error.message);
    if (!data) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
    const org = data as Organization;
    if (org.status !== 'active') {
      throw new ApiError(403, 'ORG_SUSPENDED', 'This organization is currently suspended.');
    }
    return org;
  }

  private async writeAudit(input: {
    organizationId: string | null;
    actorId: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    metadata?: Record<string, unknown>;
  }) {
    await this.getAdmin()
      .from('audit_logs')
      .insert({
        organization_id: input.organizationId,
        actor_id: input.actorId,
        action: input.action,
        resource_type: input.resourceType,
        resource_id: input.resourceId ?? null,
        metadata: input.metadata ?? {},
      });
  }

  async authenticate(bearerToken: string): Promise<AuthContext> {
    if (!bearerToken) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Missing Authorization bearer token.');
    }
    const admin = this.getAdmin();
    const { data: userData, error: userErr } = await admin.auth.getUser(bearerToken);
    if (userErr || !userData.user) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired authentication session.');
    }

    const user = userData.user;
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (profErr) throw new ApiError(500, 'DB_ERROR', profErr.message);

    if (!profile) {
      const fullName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.email ? user.email.split('@')[0] : 'Campus User');
      const { data: inserted, error: insertErr } = await admin
        .from('profiles')
        .upsert({
          id: user.id,
          email: user.email || '',
          full_name: fullName,
          roll_number: (user.user_metadata?.roll_number as string | undefined) || null,
        })
        .select('*')
        .single();
      if (insertErr) throw new ApiError(500, 'DB_ERROR', insertErr.message);
      return {
        userId: user.id,
        email: inserted.email,
        fullName: inserted.full_name,
        isPlatformAdmin: Boolean(inserted.is_platform_admin),
      };
    }

    return {
      userId: user.id,
      email: profile.email,
      fullName: profile.full_name,
      isPlatformAdmin: Boolean(profile.is_platform_admin),
    };
  }

  async getProfile(auth: AuthContext): Promise<{ profile: Profile; memberships: OrganizationMembership[] }> {
    const { data: profile, error } = await this.getAdmin()
      .from('profiles')
      .select('*')
      .eq('id', auth.userId)
      .single();
    if (error) throw new ApiError(500, 'DB_ERROR', error.message);

    const memberships = await this.listOrganizations(auth);
    return { profile: profile as Profile, memberships };
  }

  async listOrganizations(auth: AuthContext): Promise<OrganizationMembership[]> {
    const admin = this.getAdmin();
    const { data: memberRows, error: memErr } = await admin
      .from('organization_members')
      .select('role, can_upload, can_share, joined_at, organizations(*)')
      .eq('user_id', auth.userId)
      .order('joined_at', { ascending: true });

    if (memErr) throw new ApiError(500, 'DB_ERROR', memErr.message);

    const mapped: OrganizationMembership[] = [];
    for (const row of memberRows || []) {
      const org = row.organizations as unknown as Organization | null;
      if (!org) continue;
      mapped.push({
        ...org,
        role: row.role as OrgRole,
        can_upload: Boolean(row.can_upload),
        can_share: Boolean(row.can_share),
        joined_at: row.joined_at as string,
      });
    }

    if (auth.isPlatformAdmin) {
      const { data: allOrgs, error: allErr } = await admin
        .from('organizations')
        .select('*')
        .order('name', { ascending: true });
      if (allErr) throw new ApiError(500, 'DB_ERROR', allErr.message);

      const seen = new Set(mapped.map((m) => m.id));
      for (const org of (allOrgs || []) as Organization[]) {
        if (!seen.has(org.id)) {
          mapped.push({
            ...org,
            role: 'org_admin',
            can_upload: true,
            can_share: true,
            joined_at: org.created_at,
          });
        }
      }
    }

    return mapped;
  }

  private isMissingJoinRequestsTable(error: { code?: string; message?: string } | null): boolean {
    if (!error) return false;
    const msg = (error.message || '').toLowerCase();
    return (
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      msg.includes('join_requests') && (msg.includes('does not exist') || msg.includes('schema cache'))
    );
  }

  async listDirectoryOrganizations(
    auth: AuthContext,
    opts?: { search?: string; type?: OrgType | 'all' }
  ): Promise<DirectoryOrganization[]> {
    const admin = this.getAdmin();
    let orgQuery = admin
      .from('organizations')
      .select('id, name, slug, org_type, description, status')
      .order('name', { ascending: true });

    if (opts?.type === 'club' || opts?.type === 'department') {
      orgQuery = orgQuery.eq('org_type', opts.type);
    }

    const [{ data: orgs, error: orgErr }, { data: memberRows }, { data: myMemberships }, reqRes] =
      await Promise.all([
        orgQuery,
        admin.from('organization_members').select('organization_id'),
        admin
          .from('organization_members')
          .select('organization_id, role')
          .eq('user_id', auth.userId),
        admin
          .from('join_requests')
          .select('id, organization_id, status, message, review_note, created_at, updated_at')
          .eq('user_id', auth.userId),
      ]);

    if (orgErr) throw new ApiError(500, 'DB_ERROR', orgErr.message);

    const memberCountMap = new Map<string, number>();
    for (const row of memberRows || []) {
      const id = row.organization_id as string;
      memberCountMap.set(id, (memberCountMap.get(id) || 0) + 1);
    }

    const myRoleMap = new Map<string, OrgRole>();
    for (const row of myMemberships || []) {
      myRoleMap.set(row.organization_id as string, row.role as OrgRole);
    }

    const myRequestMap = new Map<string, DirectoryOrganization['join_request']>();
    if (!reqRes.error) {
      for (const r of reqRes.data || []) {
        myRequestMap.set(r.organization_id as string, {
          id: r.id as string,
          status: r.status as JoinRequestStatus,
          message: (r.message as string) || '',
          review_note: (r.review_note as string) || '',
          created_at: r.created_at as string,
          updated_at: r.updated_at as string,
        });
      }
    }

    const q = (opts?.search || '').trim().toLowerCase();
    const mapped: DirectoryOrganization[] = [];
    for (const org of orgs || []) {
      const id = org.id as string;
      const name = org.name as string;
      const slug = org.slug as string;
      const description = (org.description as string) || '';
      if (
        q &&
        !name.toLowerCase().includes(q) &&
        !slug.toLowerCase().includes(q) &&
        !description.toLowerCase().includes(q)
      ) {
        continue;
      }
      mapped.push({
        id,
        name,
        slug,
        org_type: org.org_type as OrgType,
        description,
        status: org.status as OrgStatus,
        member_count: memberCountMap.get(id) || 0,
        membership_role: myRoleMap.get(id) || null,
        join_request: myRequestMap.get(id) || null,
      });
    }

    return mapped;
  }

  async applyToOrganization(
    auth: AuthContext,
    orgId: string,
    message?: string
  ): Promise<JoinRequestRecord> {
    const admin = this.getAdmin();
    await this.requireActiveOrg(orgId);

    const trimmedMsg = (message || '').trim().slice(0, 500);

    const { data: existingMember } = await admin
      .from('organization_members')
      .select('id')
      .eq('organization_id', orgId)
      .eq('user_id', auth.userId)
      .maybeSingle();

    if (existingMember) {
      throw new ApiError(409, 'ALREADY_MEMBER', 'You are already a member of this organization.');
    }

    const { data: existingReq, error: findErr } = await admin
      .from('join_requests')
      .select('id, status')
      .eq('organization_id', orgId)
      .eq('user_id', auth.userId)
      .maybeSingle();

    if (findErr) {
      if (this.isMissingJoinRequestsTable(findErr)) {
        throw new ApiError(
          503,
          'MIGRATION_REQUIRED',
          'Join requests require running migration 007_join_requests.sql in Supabase.'
        );
      }
      throw new ApiError(500, 'DB_ERROR', findErr.message);
    }

    if (existingReq && existingReq.status === 'pending') {
      throw new ApiError(409, 'DUPLICATE', 'You already have a pending request for this organization.');
    }

    let savedRow;
    if (existingReq) {
      const { data, error } = await admin
        .from('join_requests')
        .update({
          message: trimmedMsg,
          status: 'pending',
          reviewed_by: null,
          reviewed_at: null,
          review_note: '',
        })
        .eq('id', existingReq.id)
        .select(
          'id, organization_id, user_id, message, status, reviewed_by, reviewed_at, review_note, created_at, updated_at, profiles!join_requests_user_id_fkey(id, email, full_name, roll_number)'
        )
        .single();
      if (error) throw new ApiError(500, 'DB_ERROR', error.message);
      savedRow = data;
    } else {
      const { data, error } = await admin
        .from('join_requests')
        .insert({
          organization_id: orgId,
          user_id: auth.userId,
          message: trimmedMsg,
          status: 'pending',
        })
        .select(
          'id, organization_id, user_id, message, status, reviewed_by, reviewed_at, review_note, created_at, updated_at, profiles!join_requests_user_id_fkey(id, email, full_name, roll_number)'
        )
        .single();
      if (error) {
        if (this.isMissingJoinRequestsTable(error)) {
          throw new ApiError(
            503,
            'MIGRATION_REQUIRED',
            'Join requests require running migration 007_join_requests.sql in Supabase.'
          );
        }
        throw new ApiError(500, 'DB_ERROR', error.message);
      }
      savedRow = data;
    }

    await this.writeAudit({
      organizationId: orgId,
      actorId: auth.userId,
      action: 'join_request.created',
      resourceType: 'join_request',
      resourceId: savedRow.id as string,
      metadata: { email: auth.email },
    });

    return {
      id: savedRow.id as string,
      organization_id: savedRow.organization_id as string,
      user_id: savedRow.user_id as string,
      message: (savedRow.message as string) || '',
      status: savedRow.status as JoinRequestStatus,
      reviewed_by: (savedRow.reviewed_by as string | null) || null,
      reviewed_at: (savedRow.reviewed_at as string | null) || null,
      review_note: (savedRow.review_note as string) || '',
      created_at: savedRow.created_at as string,
      updated_at: savedRow.updated_at as string,
      profile: savedRow.profiles as unknown as JoinRequestRecord['profile'],
    };
  }

  async cancelJoinRequest(auth: AuthContext, orgId: string): Promise<void> {
    const admin = this.getAdmin();
    const { data: existing, error: findErr } = await admin
      .from('join_requests')
      .select('id, status')
      .eq('organization_id', orgId)
      .eq('user_id', auth.userId)
      .maybeSingle();

    if (findErr) {
      if (this.isMissingJoinRequestsTable(findErr)) {
        throw new ApiError(
          503,
          'MIGRATION_REQUIRED',
          'Join requests require running migration 007_join_requests.sql in Supabase.'
        );
      }
      throw new ApiError(500, 'DB_ERROR', findErr.message);
    }
    if (!existing || existing.status !== 'pending') {
      throw new ApiError(404, 'NOT_FOUND', 'No pending request found to cancel.');
    }

    const { error } = await admin.from('join_requests').delete().eq('id', existing.id);
    if (error) throw new ApiError(500, 'DB_ERROR', error.message);

    await this.writeAudit({
      organizationId: orgId,
      actorId: auth.userId,
      action: 'join_request.cancelled',
      resourceType: 'join_request',
      resourceId: existing.id as string,
    });
  }

  async listJoinRequests(
    auth: AuthContext,
    orgId: string,
    status?: JoinRequestStatus | 'all'
  ): Promise<JoinRequestRecord[]> {
    await this.requireOrgAdmin(orgId, auth);

    const admin = this.getAdmin();
    let query = admin
      .from('join_requests')
      .select(
        'id, organization_id, user_id, message, status, reviewed_by, reviewed_at, review_note, created_at, updated_at, profiles!join_requests_user_id_fkey(id, email, full_name, roll_number)'
      )
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false });

    if (status === 'pending' || status === 'approved' || status === 'rejected') {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) {
      if (this.isMissingJoinRequestsTable(error)) {
        return [];
      }
      throw new ApiError(500, 'DB_ERROR', error.message);
    }

    return (data || []).map((row) => ({
      id: row.id as string,
      organization_id: row.organization_id as string,
      user_id: row.user_id as string,
      message: (row.message as string) || '',
      status: row.status as JoinRequestStatus,
      reviewed_by: (row.reviewed_by as string | null) || null,
      reviewed_at: (row.reviewed_at as string | null) || null,
      review_note: (row.review_note as string) || '',
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
      profile: row.profiles as unknown as JoinRequestRecord['profile'],
    }));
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
    await this.requireOrgAdmin(orgId, auth);
    await this.requireActiveOrg(orgId);

    const admin = this.getAdmin();
    const { data: existing, error: findErr } = await admin
      .from('join_requests')
      .select('id, organization_id, user_id, status')
      .eq('id', requestId)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (findErr) {
      if (this.isMissingJoinRequestsTable(findErr)) {
        throw new ApiError(
          503,
          'MIGRATION_REQUIRED',
          'Join requests require running migration 007_join_requests.sql in Supabase.'
        );
      }
      throw new ApiError(500, 'DB_ERROR', findErr.message);
    }
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Join request not found.');
    if (existing.status !== 'pending') {
      throw new ApiError(409, 'ALREADY_REVIEWED', 'This request has already been reviewed.');
    }

    const reviewNote = (input.reviewNote || '').trim().slice(0, 300);
    const nextStatus: JoinRequestStatus = input.decision === 'approve' ? 'approved' : 'rejected';

    if (input.decision === 'approve') {
      const assignedRole: OrgRole = input.role === 'org_admin' ? 'org_admin' : 'member';
      const { error: memErr } = await admin.from('organization_members').upsert(
        {
          organization_id: orgId,
          user_id: existing.user_id,
          role: assignedRole,
          can_upload: assignedRole === 'org_admin' ? true : (input.canUpload ?? true),
          can_share: assignedRole === 'org_admin' ? true : (input.canShare ?? true),
          invited_by: auth.userId,
        },
        { onConflict: 'organization_id,user_id' }
      );
      if (memErr) throw new ApiError(500, 'DB_ERROR', memErr.message);
    }

    const { data: updated, error: updErr } = await admin
      .from('join_requests')
      .update({
        status: nextStatus,
        reviewed_by: auth.userId,
        reviewed_at: new Date().toISOString(),
        review_note: reviewNote,
      })
      .eq('id', requestId)
      .select(
        'id, organization_id, user_id, message, status, reviewed_by, reviewed_at, review_note, created_at, updated_at, profiles!join_requests_user_id_fkey(id, email, full_name, roll_number)'
      )
      .single();

    if (updErr) throw new ApiError(500, 'DB_ERROR', updErr.message);

    await this.writeAudit({
      organizationId: orgId,
      actorId: auth.userId,
      action: input.decision === 'approve' ? 'join_request.approved' : 'join_request.rejected',
      resourceType: 'join_request',
      resourceId: requestId,
      metadata: {
        applicant_user_id: existing.user_id,
        review_note: reviewNote || undefined,
      },
    });

    return {
      id: updated.id as string,
      organization_id: updated.organization_id as string,
      user_id: updated.user_id as string,
      message: (updated.message as string) || '',
      status: updated.status as JoinRequestStatus,
      reviewed_by: (updated.reviewed_by as string | null) || null,
      reviewed_at: (updated.reviewed_at as string | null) || null,
      review_note: (updated.review_note as string) || '',
      created_at: updated.created_at as string,
      updated_at: updated.updated_at as string,
      profile: updated.profiles as unknown as JoinRequestRecord['profile'],
    };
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

    const name = input.name.trim();
    if (name.length < 2 || name.length > 120) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Organization name must be 2-120 characters.');
    }
    const slug = slugifyOrgName(input.slug || name);
    if (!slug) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid organization slug.');
    }
    if (!Number.isFinite(input.storageQuotaBytes) || input.storageQuotaBytes <= 0) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Storage quota must be positive.');
    }

    const admin = this.getAdmin();
    const { data: created, error } = await admin
      .from('organizations')
      .insert({
        name,
        slug,
        org_type: input.orgType,
        description: (input.description || '').trim(),
        storage_quota_bytes: Math.round(input.storageQuotaBytes),
        created_by: auth.userId,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ApiError(409, 'DUPLICATE', 'An organization with that slug already exists.');
      }
      throw new ApiError(500, 'DB_ERROR', error.message);
    }

    const org = created as Organization;

    if (input.adminEmail?.trim()) {
      const targetEmail = input.adminEmail.trim().toLowerCase();
      const { data: targetProfile } = await admin
        .from('profiles')
        .select('id')
        .ilike('email', targetEmail)
        .maybeSingle();

      if (targetProfile) {
        await admin.from('organization_members').upsert({
          organization_id: org.id,
          user_id: targetProfile.id,
          role: 'org_admin',
          can_upload: true,
          can_share: true,
          invited_by: auth.userId,
        });
      }
    }

    await this.writeAudit({
      organizationId: org.id,
      actorId: auth.userId,
      action: 'organization.created',
      resourceType: 'organization',
      resourceId: org.id,
      metadata: { name: org.name, quota_bytes: org.storage_quota_bytes },
    });

    return org;
  }

  async updateOrganization(
    auth: AuthContext,
    orgId: string,
    input: {
      name?: string;
      description?: string;
      status?: OrgStatus;
      storageQuotaBytes?: number;
    }
  ): Promise<Organization> {
    await this.requireOrgAdmin(orgId, auth);

    if ((input.status !== undefined || input.storageQuotaBytes !== undefined) && !auth.isPlatformAdmin) {
      throw new ApiError(
        403,
        'FORBIDDEN',
        'Only platform administrators may change organization status or allocated quota.'
      );
    }

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (trimmed.length < 2 || trimmed.length > 120) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Organization name must be 2-120 characters.');
      }
      patch.name = trimmed;
    }
    if (input.description !== undefined) {
      patch.description = input.description.trim();
    }
    if (input.status !== undefined) {
      patch.status = input.status;
    }
    if (input.storageQuotaBytes !== undefined) {
      if (!Number.isFinite(input.storageQuotaBytes) || input.storageQuotaBytes <= 0) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Storage quota must be positive.');
      }
      patch.storage_quota_bytes = Math.round(input.storageQuotaBytes);
    }

    const { data, error } = await this.getAdmin()
      .from('organizations')
      .update(patch)
      .eq('id', orgId)
      .select('*')
      .single();

    if (error) throw new ApiError(500, 'DB_ERROR', error.message);

    await this.writeAudit({
      organizationId: orgId,
      actorId: auth.userId,
      action: 'organization.updated',
      resourceType: 'organization',
      resourceId: orgId,
      metadata: patch,
    });

    return data as Organization;
  }

  async listMembers(auth: AuthContext, orgId: string): Promise<MemberRecord[]> {
    if (!auth.isPlatformAdmin) {
      await this.requireOrgMember(orgId, auth.userId);
    }

    const { data, error } = await this.getAdmin()
      .from('organization_members')
      .select('id, organization_id, user_id, role, can_upload, can_share, joined_at, profiles!organization_members_user_id_fkey(id, email, full_name, roll_number)')
      .eq('organization_id', orgId)
      .order('joined_at', { ascending: true });

    if (error) throw new ApiError(500, 'DB_ERROR', error.message);

    return (data || []).map((row) => ({
      id: row.id as string,
      organization_id: row.organization_id as string,
      user_id: row.user_id as string,
      role: row.role as OrgRole,
      can_upload: Boolean(row.can_upload),
      can_share: Boolean(row.can_share),
      joined_at: row.joined_at as string,
      profile: row.profiles as unknown as MemberRecord['profile'],
    }));
  }

  async addMember(
    auth: AuthContext,
    orgId: string,
    input: { email: string; role: OrgRole; canUpload?: boolean; canShare?: boolean }
  ): Promise<MemberRecord> {
    await this.requireOrgAdmin(orgId, auth);
    await this.requireActiveOrg(orgId);

    const email = input.email.trim().toLowerCase();
    if (!email) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Member email is required.');
    }

    const admin = this.getAdmin();
    const { data: targetProfile, error: profErr } = await admin
      .from('profiles')
      .select('id, email, full_name, roll_number')
      .ilike('email', email)
      .maybeSingle();

    if (profErr) throw new ApiError(500, 'DB_ERROR', profErr.message);
    if (!targetProfile) {
      throw new ApiError(
        404,
        'USER_NOT_FOUND',
        `No registered user found with email ${email}. Ask them to sign up first.`
      );
    }

    const { data, error } = await admin
      .from('organization_members')
      .insert({
        organization_id: orgId,
        user_id: targetProfile.id,
        role: input.role,
        can_upload: input.role === 'org_admin' ? true : input.canUpload ?? true,
        can_share: input.role === 'org_admin' ? true : input.canShare ?? true,
        invited_by: auth.userId,
      })
      .select('id, organization_id, user_id, role, can_upload, can_share, joined_at')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ApiError(409, 'DUPLICATE', 'User is already a member of this organization.');
      }
      throw new ApiError(500, 'DB_ERROR', error.message);
    }

    await this.writeAudit({
      organizationId: orgId,
      actorId: auth.userId,
      action: 'member.added',
      resourceType: 'organization_member',
      resourceId: data.id as string,
      metadata: { email, role: input.role },
    });

    return {
      ...(data as Omit<MemberRecord, 'profile'>),
      profile: targetProfile as MemberRecord['profile'],
    };
  }

  async updateMember(
    auth: AuthContext,
    orgId: string,
    memberId: string,
    input: { role?: OrgRole; canUpload?: boolean; canShare?: boolean }
  ): Promise<MemberRecord> {
    await this.requireOrgAdmin(orgId, auth);

    const admin = this.getAdmin();
    const { data: existing, error: findErr } = await admin
      .from('organization_members')
      .select('*')
      .eq('id', memberId)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Membership record not found.');

    if (existing.role === 'org_admin' && input.role === 'member') {
      const { count } = await admin
        .from('organization_members')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', orgId)
        .eq('role', 'org_admin');
      if ((count ?? 0) <= 1) {
        throw new ApiError(400, 'LAST_ADMIN', 'Cannot demote the last administrator of an organization.');
      }
    }

    const patch: Record<string, unknown> = {};
    if (input.role !== undefined) patch.role = input.role;
    if (input.canUpload !== undefined) patch.can_upload = input.canUpload;
    if (input.canShare !== undefined) patch.can_share = input.canShare;

    const { data: updated, error: updErr } = await admin
      .from('organization_members')
      .update(patch)
      .eq('id', memberId)
      .select('id, organization_id, user_id, role, can_upload, can_share, joined_at, profiles!organization_members_user_id_fkey(id, email, full_name, roll_number)')
      .single();

    if (updErr) throw new ApiError(500, 'DB_ERROR', updErr.message);

    await this.writeAudit({
      organizationId: orgId,
      actorId: auth.userId,
      action: 'member.updated',
      resourceType: 'organization_member',
      resourceId: memberId,
      metadata: patch,
    });

    return {
      id: updated.id as string,
      organization_id: updated.organization_id as string,
      user_id: updated.user_id as string,
      role: updated.role as OrgRole,
      can_upload: Boolean(updated.can_upload),
      can_share: Boolean(updated.can_share),
      joined_at: updated.joined_at as string,
      profile: updated.profiles as unknown as MemberRecord['profile'],
    };
  }

  async removeMember(auth: AuthContext, orgId: string, memberId: string): Promise<void> {
    await this.requireOrgAdmin(orgId, auth);
    const admin = this.getAdmin();
    const { data: existing, error: findErr } = await admin
      .from('organization_members')
      .select('*')
      .eq('id', memberId)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Membership record not found.');

    if (existing.role === 'org_admin') {
      const { count } = await admin
        .from('organization_members')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', orgId)
        .eq('role', 'org_admin');
      if ((count ?? 0) <= 1) {
        throw new ApiError(400, 'LAST_ADMIN', 'Cannot remove the last administrator of an organization.');
      }
    }

    const { error } = await admin.from('organization_members').delete().eq('id', memberId);
    if (error) throw new ApiError(500, 'DB_ERROR', error.message);

    await this.writeAudit({
      organizationId: orgId,
      actorId: auth.userId,
      action: 'member.removed',
      resourceType: 'organization_member',
      resourceId: memberId,
      metadata: { removed_user_id: existing.user_id },
    });
  }

  async listFolders(auth: AuthContext, orgId: string, parentId?: string | null): Promise<Folder[]> {
    await this.requireOrgMember(orgId, auth.userId);
    let query = this.getAdmin()
      .from('folders')
      .select('*')
      .eq('organization_id', orgId)
      .order('name', { ascending: true });

    if (parentId === undefined) {
      // return all folders for tree / breadcrumbs if unspecified
    } else if (parentId === null) {
      query = query.is('parent_id', null);
    } else {
      query = query.eq('parent_id', parentId);
    }

    const { data, error } = await query;
    if (error) throw new ApiError(500, 'DB_ERROR', error.message);
    return (data || []) as Folder[];
  }

  async createFolder(
    auth: AuthContext,
    input: { organizationId: string; parentId?: string | null; name: string }
  ): Promise<Folder> {
    const membership = await this.requireOrgMember(input.organizationId, auth.userId);
    if (membership.role !== 'org_admin' && !membership.can_upload) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to create folders.');
    }
    await this.requireActiveOrg(input.organizationId);

    const name = input.name.trim();
    if (!name || name.length > 120 || name.includes('/') || name.includes('\\')) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid folder name.');
    }

    const admin = this.getAdmin();
    if (input.parentId) {
      const { data: parent } = await admin
        .from('folders')
        .select('id')
        .eq('id', input.parentId)
        .eq('organization_id', input.organizationId)
        .maybeSingle();
      if (!parent) {
        throw new ApiError(404, 'NOT_FOUND', 'Parent folder not found in this organization.');
      }
    }

    const { data, error } = await admin
      .from('folders')
      .insert({
        organization_id: input.organizationId,
        parent_id: input.parentId ?? null,
        name,
        created_by: auth.userId,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ApiError(409, 'DUPLICATE', 'A folder with that name already exists here.');
      }
      throw new ApiError(500, 'DB_ERROR', error.message);
    }

    await this.writeAudit({
      organizationId: input.organizationId,
      actorId: auth.userId,
      action: 'folder.created',
      resourceType: 'folder',
      resourceId: data.id as string,
      metadata: { name },
    });

    return data as Folder;
  }

  async deleteFolder(auth: AuthContext, folderId: string): Promise<void> {
    const admin = this.getAdmin();
    const { data: folder, error: findErr } = await admin
      .from('folders')
      .select('*')
      .eq('id', folderId)
      .maybeSingle();
    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!folder) throw new ApiError(404, 'NOT_FOUND', 'Folder not found.');

    await this.requireOrgAdmin(folder.organization_id as string, auth);
    await this.requireActiveOrg(folder.organization_id as string);

    const { count: fileCount } = await admin
      .from('files')
      .select('id', { count: 'exact', head: true })
      .eq('folder_id', folderId);
    const { count: childCount } = await admin
      .from('folders')
      .select('id', { count: 'exact', head: true })
      .eq('parent_id', folderId);

    if ((fileCount ?? 0) > 0 || (childCount ?? 0) > 0) {
      throw new ApiError(400, 'FOLDER_NOT_EMPTY', 'Delete or move files and subfolders before deleting this folder.');
    }

    const { error } = await admin.from('folders').delete().eq('id', folderId);
    if (error) throw new ApiError(500, 'DB_ERROR', error.message);
  }

  async listFiles(auth: AuthContext, opts: FileQueryOptions): Promise<FileItem[]> {
    await this.requireOrgMember(opts.organizationId, auth.userId);

    let query = this.getAdmin()
      .from('files')
      .select('*, uploader:profiles!files_created_by_fkey(id, email, full_name)')
      .eq('organization_id', opts.organizationId)
      .eq('status', 'ready');

    if (opts.starred) {
      query = query.eq('is_starred', true);
    } else if (!opts.recent && !opts.search && (!opts.category || opts.category === 'all')) {
      if (opts.folderId === null || opts.folderId === undefined) {
        query = query.is('folder_id', null);
      } else {
        query = query.eq('folder_id', opts.folderId);
      }
    }

    if (opts.search?.trim()) {
      query = query.ilike('name', `%${opts.search.trim()}%`);
    }

    const sortColumn =
      opts.sort === 'name' ? 'name' : opts.sort === 'size' ? 'size_bytes' : 'updated_at';
    const ascending = opts.order === 'asc';
    query = query.order(sortColumn, { ascending });

    if (opts.recent) {
      query = query.limit(20);
    }

    const { data, error } = await query;
    if (error) throw new ApiError(500, 'DB_ERROR', error.message);

    let files = (data || []) as unknown as FileItem[];
    if (opts.category && opts.category !== 'all') {
      files = files.filter((f) => classifyFileCategory(f.mime_type, f.name) === opts.category);
    }
    return files;
  }

  async getFileDetails(
    auth: AuthContext,
    fileId: string
  ): Promise<{ file: FileItem; breadcrumbs: Folder[]; versionsCount: number }> {
    const admin = this.getAdmin();
    const { data: file, error } = await admin
      .from('files')
      .select('*, uploader:profiles!files_created_by_fkey(id, email, full_name)')
      .eq('id', fileId)
      .maybeSingle();

    if (error) throw new ApiError(500, 'DB_ERROR', error.message);
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');

    await this.requireOrgMember(file.organization_id as string, auth.userId);

    const { count: versionsCount } = await admin
      .from('file_versions')
      .select('id', { count: 'exact', head: true })
      .eq('file_id', fileId)
      .eq('status', 'ready');

    const breadcrumbs: Folder[] = [];
    let cursorId = file.folder_id as string | null;
    const guard = new Set<string>();
    while (cursorId && !guard.has(cursorId)) {
      guard.add(cursorId);
      const { data: folder } = await admin
        .from('folders')
        .select('*')
        .eq('id', cursorId)
        .maybeSingle();
      if (!folder) break;
      breadcrumbs.unshift(folder as Folder);
      cursorId = (folder as Folder).parent_id;
    }

    return {
      file: file as unknown as FileItem,
      breadcrumbs,
      versionsCount: versionsCount ?? 1,
    };
  }

  async prepareFileUpload(
    auth: AuthContext,
    input: {
      organizationId: string;
      folderId?: string | null;
      name: string;
      mimeType: string;
      sizeBytes: number;
    }
  ): Promise<UploadPreparationResponse> {
    const validation = validateFileUploadInput({
      name: input.name,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });
    if (!validation.valid) {
      throw new ApiError(400, 'VALIDATION_ERROR', validation.error);
    }

    const membership = await this.requireOrgMember(input.organizationId, auth.userId);
    if (membership.role !== 'org_admin' && !membership.can_upload) {
      throw new ApiError(403, 'FORBIDDEN', 'Upload permission is disabled for your account.');
    }

    const admin = this.getAdmin();
    const { data, error } = await admin.rpc('prepare_file_upload', {
      p_org_id: input.organizationId,
      p_folder_id: input.folderId ?? null,
      p_name: input.name.trim(),
      p_mime_type: input.mimeType || 'application/octet-stream',
      p_size_bytes: Math.round(input.sizeBytes),
      p_user_id: auth.userId,
    });

    if (error) throwRpcError(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new ApiError(500, 'RPC_ERROR', 'Upload reservation returned no data.');

    const { data: signed, error: signErr } = await admin.storage
      .from(getBucketName())
      .createSignedUploadUrl(row.storage_path as string);

    if (signErr || !signed) {
      await admin.rpc('abort_file_version', {
        p_file_id: row.file_id,
        p_version_id: row.version_id,
        p_user_id: auth.userId,
      });
      throw new ApiError(500, 'STORAGE_ERROR', signErr?.message || 'Failed to create signed upload URL.');
    }

    return {
      file_id: row.file_id as string,
      version_id: row.version_id as string,
      version_number: Number(row.version_number),
      storage_path: row.storage_path as string,
      signed_upload_url: signed.signedUrl,
      upload_token: signed.token,
      storage_used_bytes: Number(row.storage_used_bytes),
      storage_quota_bytes: Number(row.storage_quota_bytes),
    };
  }

  async updateFile(
    auth: AuthContext,
    fileId: string,
    input: { name?: string; folderId?: string | null; isStarred?: boolean }
  ): Promise<FileItem> {
    const admin = this.getAdmin();
    const { data: existing, error: findErr } = await admin
      .from('files')
      .select('*')
      .eq('id', fileId)
      .maybeSingle();

    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'File not found.');

    const orgId = existing.organization_id as string;
    const membership = await this.requireOrgMember(orgId, auth.userId);
    await this.requireActiveOrg(orgId);

    const isMetadataEdit = input.name !== undefined || input.folderId !== undefined;
    if (isMetadataEdit && membership.role !== 'org_admin' && existing.created_by !== auth.userId) {
      throw new ApiError(403, 'FORBIDDEN', 'Only organization admins or the uploader can rename or move files.');
    }

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (!trimmed || trimmed.length > 255 || trimmed.includes('/') || trimmed.includes('\\')) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid file name.');
      }
      patch.name = trimmed;
    }
    if (input.folderId !== undefined) {
      if (input.folderId !== null) {
        const { data: folder } = await admin
          .from('folders')
          .select('id')
          .eq('id', input.folderId)
          .eq('organization_id', orgId)
          .maybeSingle();
        if (!folder) {
          throw new ApiError(400, 'VALIDATION_ERROR', 'Destination folder does not belong to this organization.');
        }
      }
      patch.folder_id = input.folderId;
    }
    if (input.isStarred !== undefined) {
      patch.is_starred = Boolean(input.isStarred);
    }

    const { data: updated, error: updErr } = await admin
      .from('files')
      .update(patch)
      .eq('id', fileId)
      .select('*, uploader:profiles!files_created_by_fkey(id, email, full_name)')
      .single();

    if (updErr) throw new ApiError(500, 'DB_ERROR', updErr.message);

    if (isMetadataEdit) {
      await this.writeAudit({
        organizationId: orgId,
        actorId: auth.userId,
        action: 'file.updated',
        resourceType: 'file',
        resourceId: fileId,
        metadata: patch,
      });
    }

    return updated as unknown as FileItem;
  }

  async deleteFile(auth: AuthContext, fileId: string): Promise<{ reclaimedBytes: number }> {
    const admin = this.getAdmin();
    const { data: file, error: findErr } = await admin
      .from('files')
      .select('id, organization_id')
      .eq('id', fileId)
      .maybeSingle();

    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');

    await this.requireOrgMember(file.organization_id as string, auth.userId);

    const { data, error } = await admin.rpc('delete_file_with_usage_update', {
      p_file_id: fileId,
      p_user_id: auth.userId,
    });

    if (error) throwRpcError(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    const paths = (row?.storage_paths as string[] | undefined) || [];

    if (paths.length > 0) {
      const { error: rmErr } = await admin.storage.from(getBucketName()).remove(paths);
      if (rmErr) {
        console.error('[CampusDrive] Storage object cleanup warning:', rmErr.message);
      }
    }

    return { reclaimedBytes: Number(row?.reclaimed_bytes ?? 0) };
  }

  async getFileDownloadUrl(
    auth: AuthContext,
    fileId: string
  ): Promise<{ url: string; fileName: string; expiresInSeconds: number }> {
    const admin = this.getAdmin();
    const { data: file, error } = await admin
      .from('files')
      .select('id, name, organization_id, current_version_id, status')
      .eq('id', fileId)
      .maybeSingle();

    if (error) throw new ApiError(500, 'DB_ERROR', error.message);
    if (!file || file.status !== 'ready' || !file.current_version_id) {
      throw new ApiError(404, 'NOT_FOUND', 'File not found or not ready.');
    }

    await this.requireOrgMember(file.organization_id as string, auth.userId);

    const { data: version, error: verErr } = await admin
      .from('file_versions')
      .select('storage_path')
      .eq('id', file.current_version_id)
      .single();

    if (verErr || !version) throw new ApiError(404, 'NOT_FOUND', 'Active file version missing.');

    const expiresInSeconds = 60;
    const { data: signed, error: signErr } = await admin.storage
      .from(getBucketName())
      .createSignedUrl(version.storage_path as string, expiresInSeconds, {
        download: file.name as string,
      });

    if (signErr || !signed) {
      throw new ApiError(500, 'STORAGE_ERROR', signErr?.message || 'Could not generate signed URL.');
    }

    return {
      url: signed.signedUrl,
      fileName: file.name as string,
      expiresInSeconds,
    };
  }

  async listVersions(auth: AuthContext, fileId: string): Promise<FileVersion[]> {
    const admin = this.getAdmin();
    const { data: file, error: findErr } = await admin
      .from('files')
      .select('organization_id')
      .eq('id', fileId)
      .maybeSingle();

    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');

    await this.requireOrgMember(file.organization_id as string, auth.userId);

    const { data, error } = await admin
      .from('file_versions')
      .select('*, uploader:profiles!file_versions_uploaded_by_fkey(id, email, full_name)')
      .eq('file_id', fileId)
      .eq('status', 'ready')
      .order('version_number', { ascending: false });

    if (error) throw new ApiError(500, 'DB_ERROR', error.message);
    return (data || []) as unknown as FileVersion[];
  }

  async prepareVersionUpload(
    auth: AuthContext,
    fileId: string,
    input: { mimeType: string; sizeBytes: number }
  ): Promise<UploadPreparationResponse> {
    const admin = this.getAdmin();
    const { data: file, error: findErr } = await admin
      .from('files')
      .select('id, name, organization_id')
      .eq('id', fileId)
      .maybeSingle();

    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');

    const validation = validateFileUploadInput({
      name: file.name as string,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });
    if (!validation.valid) {
      throw new ApiError(400, 'VALIDATION_ERROR', validation.error);
    }

    const membership = await this.requireOrgMember(file.organization_id as string, auth.userId);
    if (membership.role !== 'org_admin' && !membership.can_upload) {
      throw new ApiError(403, 'FORBIDDEN', 'Upload permission is disabled for your account.');
    }

    const { data, error } = await admin.rpc('prepare_version_upload', {
      p_file_id: fileId,
      p_mime_type: input.mimeType || 'application/octet-stream',
      p_size_bytes: Math.round(input.sizeBytes),
      p_user_id: auth.userId,
    });

    if (error) throwRpcError(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new ApiError(500, 'RPC_ERROR', 'Version reservation returned no data.');

    const { data: signed, error: signErr } = await admin.storage
      .from(getBucketName())
      .createSignedUploadUrl(row.storage_path as string);

    if (signErr || !signed) {
      await admin.rpc('abort_file_version', {
        p_file_id: fileId,
        p_version_id: row.version_id,
        p_user_id: auth.userId,
      });
      throw new ApiError(500, 'STORAGE_ERROR', signErr?.message || 'Failed to create signed upload URL.');
    }

    return {
      file_id: row.file_id as string,
      version_id: row.version_id as string,
      version_number: Number(row.version_number),
      storage_path: row.storage_path as string,
      signed_upload_url: signed.signedUrl,
      upload_token: signed.token,
      storage_used_bytes: Number(row.storage_used_bytes),
      storage_quota_bytes: Number(row.storage_quota_bytes),
    };
  }

  async commitVersion(
    auth: AuthContext,
    fileId: string,
    versionId: string
  ): Promise<{ fileId: string; versionId: string; versionNumber: number; storageUsedBytes: number }> {
    const admin = this.getAdmin();
    const { data: version, error: findErr } = await admin
      .from('file_versions')
      .select('*')
      .eq('id', versionId)
      .eq('file_id', fileId)
      .maybeSingle();

    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!version) throw new ApiError(404, 'NOT_FOUND', 'File version not found.');

    await this.requireOrgMember(version.organization_id as string, auth.userId);
    if (version.uploaded_by !== auth.userId) {
      await this.requireOrgAdmin(version.organization_id as string, auth);
    }

    // Verify object actually exists in private storage bucket before committing
    const fullPath = version.storage_path as string;
    const lastSlash = fullPath.lastIndexOf('/');
    const dir = fullPath.slice(0, lastSlash);
    const filename = fullPath.slice(lastSlash + 1);

    const { data: objects, error: listErr } = await admin.storage
      .from(getBucketName())
      .list(dir, { limit: 10, search: filename });

    if (listErr) throw new ApiError(500, 'STORAGE_ERROR', listErr.message);
    const obj = (objects || []).find((o) => o.name === filename);
    if (!obj) {
      throw new ApiError(
        400,
        'UPLOAD_INCOMPLETE',
        'Object was not found in cloud storage. Complete upload before committing.'
      );
    }

    const actualSize =
      typeof obj.metadata?.size === 'number' && obj.metadata.size > 0
        ? obj.metadata.size
        : Number(version.size_bytes);

    const { data, error } = await admin.rpc('commit_file_version', {
      p_file_id: fileId,
      p_version_id: versionId,
      p_actual_size_bytes: actualSize,
      p_user_id: auth.userId,
    });

    if (error) throwRpcError(error.message);
    const row = Array.isArray(data) ? data[0] : data;

    return {
      fileId: row.file_id as string,
      versionId: row.version_id as string,
      versionNumber: Number(row.version_number),
      storageUsedBytes: Number(row.storage_used_bytes),
    };
  }

  async abortVersion(auth: AuthContext, fileId: string, versionId: string): Promise<void> {
    const admin = this.getAdmin();
    const { data: version } = await admin
      .from('file_versions')
      .select('storage_path, organization_id')
      .eq('id', versionId)
      .eq('file_id', fileId)
      .maybeSingle();

    if (!version) return;
    await this.requireOrgMember(version.organization_id as string, auth.userId);

    const { error } = await admin.rpc('abort_file_version', {
      p_file_id: fileId,
      p_version_id: versionId,
      p_user_id: auth.userId,
    });
    if (error) throwRpcError(error.message);

    await admin.storage.from(getBucketName()).remove([version.storage_path as string]);
  }

  async restoreVersion(auth: AuthContext, fileId: string, versionId: string): Promise<FileVersion> {
    const admin = this.getAdmin();
    const { data: file } = await admin
      .from('files')
      .select('organization_id')
      .eq('id', fileId)
      .maybeSingle();
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');

    const membership = await this.requireOrgMember(file.organization_id as string, auth.userId);
    if (membership.role !== 'org_admin' && !membership.can_upload) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to restore versions.');
    }

    const { data, error } = await admin.rpc('restore_file_version_record', {
      p_file_id: fileId,
      p_source_version_id: versionId,
      p_user_id: auth.userId,
    });

    if (error) throwRpcError(error.message);
    const row = Array.isArray(data) ? data[0] : data;

    // Copy object immutably so each version keeps an independent storage object
    const { error: copyErr } = await admin.storage
      .from(getBucketName())
      .copy(row.source_storage_path as string, row.new_storage_path as string);

    if (copyErr) {
      await admin.rpc('abort_file_version', {
        p_file_id: fileId,
        p_version_id: row.new_version_id,
        p_user_id: auth.userId,
      });
      throw new ApiError(500, 'STORAGE_ERROR', `Failed to duplicate version object: ${copyErr.message}`);
    }

    const { error: commitErr } = await admin.rpc('commit_file_version', {
      p_file_id: fileId,
      p_version_id: row.new_version_id,
      p_actual_size_bytes: Number(row.size_bytes),
      p_user_id: auth.userId,
    });

    if (commitErr) throwRpcError(commitErr.message);

    const { data: created, error: fetchErr } = await admin
      .from('file_versions')
      .select('*, uploader:profiles!file_versions_uploaded_by_fkey(id, email, full_name)')
      .eq('id', row.new_version_id)
      .single();

    if (fetchErr) throw new ApiError(500, 'DB_ERROR', fetchErr.message);
    return created as unknown as FileVersion;
  }

  async getVersionDownloadUrl(
    auth: AuthContext,
    fileId: string,
    versionId: string
  ): Promise<{ url: string; fileName: string; versionNumber: number; expiresInSeconds: number }> {
    const admin = this.getAdmin();
    const { data: file } = await admin
      .from('files')
      .select('name, organization_id')
      .eq('id', fileId)
      .maybeSingle();
    if (!file) throw new ApiError(404, 'NOT_FOUND', 'File not found.');

    await this.requireOrgMember(file.organization_id as string, auth.userId);

    const { data: version, error } = await admin
      .from('file_versions')
      .select('storage_path, version_number, status')
      .eq('id', versionId)
      .eq('file_id', fileId)
      .maybeSingle();

    if (error) throw new ApiError(500, 'DB_ERROR', error.message);
    if (!version || version.status !== 'ready') {
      throw new ApiError(404, 'NOT_FOUND', 'Version not found.');
    }

    const expiresInSeconds = 60;
    const { data: signed, error: signErr } = await admin.storage
      .from(getBucketName())
      .createSignedUrl(version.storage_path as string, expiresInSeconds, {
        download: `v${version.version_number}-${file.name as string}`,
      });

    if (signErr || !signed) {
      throw new ApiError(500, 'STORAGE_ERROR', signErr?.message || 'Could not sign version download.');
    }

    return {
      url: signed.signedUrl,
      fileName: file.name as string,
      versionNumber: Number(version.version_number),
      expiresInSeconds,
    };
  }

  async listShares(auth: AuthContext, orgId: string): Promise<ShareLinkRecord[]> {
    await this.requireOrgMember(orgId, auth.userId);

    const { data, error } = await this.getAdmin()
      .from('share_links')
      .select(
        'id, file_id, organization_id, created_by, token_prefix, expires_at, revoked_at, access_count, last_accessed_at, created_at, file:files!share_links_file_id_fkey(id, name, mime_type, size_bytes), creator:profiles!share_links_created_by_fkey(id, email, full_name)'
      )
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false });

    if (error) throw new ApiError(500, 'DB_ERROR', error.message);

    const now = Date.now();
    return (data || []).map((row) => {
      const revoked = Boolean(row.revoked_at);
      const expired = new Date(row.expires_at as string).getTime() <= now;
      return {
        ...(row as unknown as ShareLinkRecord),
        status: revoked ? 'revoked' : expired ? 'expired' : 'active',
      };
    });
  }

  async createShareLink(
    auth: AuthContext,
    fileId: string,
    duration: ShareDuration,
    origin: string
  ): Promise<{ share: ShareLinkRecord; rawToken: string; shareUrl: string }> {
    const durationMs = SHARE_DURATION_MS[duration];
    if (!durationMs) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid share duration. Use 1h, 24h, 7d, or 30d.');
    }

    const admin = this.getAdmin();
    const { data: file, error: findErr } = await admin
      .from('files')
      .select('id, name, mime_type, size_bytes, organization_id, status')
      .eq('id', fileId)
      .maybeSingle();

    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!file || file.status !== 'ready') throw new ApiError(404, 'NOT_FOUND', 'File not found.');

    const orgId = file.organization_id as string;
    const membership = await this.requireOrgMember(orgId, auth.userId);
    if (membership.role !== 'org_admin' && !membership.can_share) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to create share links.');
    }
    await this.requireActiveOrg(orgId);

    const { rawToken, tokenHash, tokenPrefix } = generateShareToken();
    const expiresAt = new Date(Date.now() + durationMs).toISOString();

    const { data: inserted, error: insErr } = await admin
      .from('share_links')
      .insert({
        file_id: fileId,
        organization_id: orgId,
        created_by: auth.userId,
        token_hash: tokenHash,
        token_prefix: tokenPrefix,
        expires_at: expiresAt,
      })
      .select('id, file_id, organization_id, created_by, token_prefix, expires_at, revoked_at, access_count, last_accessed_at, created_at')
      .single();

    if (insErr) throw new ApiError(500, 'DB_ERROR', insErr.message);

    await this.writeAudit({
      organizationId: orgId,
      actorId: auth.userId,
      action: 'share.created',
      resourceType: 'share_link',
      resourceId: inserted.id as string,
      metadata: { file_id: fileId, duration, expires_at: expiresAt },
    });

    const baseOrigin = origin || process.env.APP_ORIGIN || 'http://localhost:5173';
    return {
      share: {
        ...(inserted as ShareLinkRecord),
        file: {
          id: file.id as string,
          name: file.name as string,
          mime_type: file.mime_type as string,
          size_bytes: Number(file.size_bytes),
        },
        status: 'active',
      },
      rawToken,
      shareUrl: `${baseOrigin.replace(/\/+$/, '')}/share/${rawToken}`,
    };
  }

  private async validateActiveShareLink(rawToken: string) {
    if (!rawToken || rawToken.length < 16) {
      throw new ApiError(404, 'SHARE_NOT_FOUND', 'Share link is invalid.');
    }

    const tokenHash = hashShareToken(rawToken);
    const admin = this.getAdmin();

    const { data: link, error } = await admin
      .from('share_links')
      .select(
        'id, file_id, organization_id, expires_at, revoked_at, access_count, organizations!share_links_organization_id_fkey(name, status), files!share_links_file_id_fkey(id, name, mime_type, size_bytes, current_version_id, current_version_number, status)'
      )
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error) throw new ApiError(500, 'DB_ERROR', error.message);
    if (!link) {
      throw new ApiError(404, 'SHARE_NOT_FOUND', 'Share link does not exist.');
    }

    if (link.revoked_at) {
      throw new ApiError(410, 'SHARE_REVOKED', 'This share link has been revoked by its owner or administrator.');
    }

    if (new Date(link.expires_at as string).getTime() <= Date.now()) {
      throw new ApiError(410, 'SHARE_EXPIRED', 'This share link has expired.');
    }

    const org = link.organizations as unknown as { name: string; status: OrgStatus } | null;
    if (!org || org.status !== 'active') {
      throw new ApiError(403, 'ORG_SUSPENDED', 'The organization hosting this file is currently suspended.');
    }

    const file = link.files as unknown as {
      id: string;
      name: string;
      mime_type: string;
      size_bytes: number;
      current_version_id: string | null;
      current_version_number: number;
      status: string;
    } | null;

    if (!file || file.status !== 'ready' || !file.current_version_id) {
      throw new ApiError(404, 'FILE_UNAVAILABLE', 'The shared file is no longer available.');
    }

    return { link, org, file };
  }

  async resolvePublicShareToken(rawToken: string): Promise<{
    file: Pick<FileItem, 'id' | 'name' | 'mime_type' | 'size_bytes' | 'current_version_number'>;
    organizationName: string;
    expiresAt: string;
    expiresInSeconds: number;
  }> {
    const { link, org, file } = await this.validateActiveShareLink(rawToken);
    // Viewing metadata must NOT increment access_count — only explicit downloads count.
    return {
      file: {
        id: file.id,
        name: file.name,
        mime_type: file.mime_type,
        size_bytes: Number(file.size_bytes),
        current_version_number: file.current_version_number,
      },
      organizationName: org.name,
      expiresAt: link.expires_at as string,
      expiresInSeconds: 60,
    };
  }

  async downloadPublicShareToken(rawToken: string): Promise<{
    downloadUrl: string;
    expiresInSeconds: number;
    fileName: string;
  }> {
    const admin = this.getAdmin();
    const { link, file } = await this.validateActiveShareLink(rawToken);

    const { data: version } = await admin
      .from('file_versions')
      .select('storage_path')
      .eq('id', file.current_version_id!)
      .single();

    if (!version) {
      throw new ApiError(404, 'FILE_UNAVAILABLE', 'Shared file version object missing.');
    }

    const expiresInSeconds = 60;
    const { data: signed, error: signErr } = await admin.storage
      .from(getBucketName())
      .createSignedUrl(version.storage_path as string, expiresInSeconds, {
        download: file.name,
      });

    if (signErr || !signed) {
      throw new ApiError(500, 'STORAGE_ERROR', signErr?.message || 'Failed to sign share download.');
    }

    await admin
      .from('share_links')
      .update({
        access_count: Number(link.access_count ?? 0) + 1,
        last_accessed_at: new Date().toISOString(),
      })
      .eq('id', link.id);

    return {
      downloadUrl: signed.signedUrl,
      expiresInSeconds,
      fileName: file.name,
    };
  }

  async revokeShareLink(auth: AuthContext, shareId: string): Promise<ShareLinkRecord> {
    const admin = this.getAdmin();
    const { data: existing, error: findErr } = await admin
      .from('share_links')
      .select('*')
      .eq('id', shareId)
      .maybeSingle();

    if (findErr) throw new ApiError(500, 'DB_ERROR', findErr.message);
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Share link not found.');

    const orgId = existing.organization_id as string;
    const membership = await this.requireOrgMember(orgId, auth.userId);
    if (existing.created_by !== auth.userId && membership.role !== 'org_admin') {
      throw new ApiError(403, 'FORBIDDEN', 'Only the link creator or an org admin can revoke this link.');
    }

    const { data: updated, error: updErr } = await admin
      .from('share_links')
      .update({ revoked_at: existing.revoked_at || new Date().toISOString() })
      .eq('id', shareId)
      .select('id, file_id, organization_id, created_by, token_prefix, expires_at, revoked_at, access_count, last_accessed_at, created_at')
      .single();

    if (updErr) throw new ApiError(500, 'DB_ERROR', updErr.message);

    await this.writeAudit({
      organizationId: orgId,
      actorId: auth.userId,
      action: 'share.revoked',
      resourceType: 'share_link',
      resourceId: shareId,
    });

    return {
      ...(updated as ShareLinkRecord),
      status: 'revoked',
    };
  }

  async getStorageUsage(auth: AuthContext, orgId: string): Promise<StorageUsageSummary> {
    if (!auth.isPlatformAdmin) {
      await this.requireOrgMember(orgId, auth.userId);
    }

    const admin = this.getAdmin();
    const { data: org, error: orgErr } = await admin
      .from('organizations')
      .select('*')
      .eq('id', orgId)
      .maybeSingle();

    if (orgErr) throw new ApiError(500, 'DB_ERROR', orgErr.message);
    if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');

    const [{ data: files }, { count: versionCount }, { count: memberCount }] = await Promise.all([
      admin
        .from('files')
        .select('*, uploader:profiles!files_created_by_fkey(id, email, full_name)')
        .eq('organization_id', orgId)
        .eq('status', 'ready')
        .order('updated_at', { ascending: false }),
      admin
        .from('file_versions')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', orgId)
        .eq('status', 'ready'),
      admin
        .from('organization_members')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', orgId),
    ]);

    const fileList = (files || []) as unknown as FileItem[];
    const categoryMap = new Map<
      'document' | 'image' | 'archive' | 'media' | 'code' | 'other',
      { bytes: number; count: number }
    >();

    for (const file of fileList) {
      const cat = classifyFileCategory(file.mime_type, file.name);
      const prev = categoryMap.get(cat) || { bytes: 0, count: 0 };
      categoryMap.set(cat, {
        bytes: prev.bytes + Number(file.size_bytes),
        count: prev.count + 1,
      });
    }

    const quota = Number(org.storage_quota_bytes);
    const used = Number(org.storage_used_bytes);
    const remaining = Math.max(0, quota - used);
    const pct = quota > 0 ? Math.min(100, Number(((used / quota) * 100).toFixed(2))) : 0;

    return {
      organization_id: org.id as string,
      organization_name: org.name as string,
      status: org.status as OrgStatus,
      storage_quota_bytes: quota,
      storage_used_bytes: used,
      storage_remaining_bytes: remaining,
      usage_percentage: pct,
      quota_mb: bytesToMB(quota),
      used_mb: bytesToMB(used),
      remaining_mb: bytesToMB(remaining),
      quota_gb: bytesToGB(quota),
      used_gb: bytesToGB(used),
      remaining_gb: bytesToGB(remaining),
      file_count: fileList.length,
      version_count: versionCount ?? 0,
      member_count: memberCount ?? 0,
      category_breakdown: Array.from(categoryMap.entries()).map(([category, v]) => ({
        category,
        bytes: v.bytes,
        count: v.count,
      })),
      recent_files: fileList.slice(0, 6),
    };
  }

  async getAnalytics(auth: AuthContext, orgId: string): Promise<AnalyticsResponse> {
    const usage = await this.getStorageUsage(auth, orgId);
    const admin = this.getAdmin();

    const [{ data: files }, { data: versions }, { data: logs }] = await Promise.all([
      admin
        .from('files')
        .select('*, uploader:profiles!files_created_by_fkey(id, email, full_name)')
        .eq('organization_id', orgId)
        .eq('status', 'ready')
        .order('size_bytes', { ascending: false })
        .limit(8),
      admin
        .from('file_versions')
        .select('id, file_id, size_bytes')
        .eq('organization_id', orgId)
        .eq('status', 'ready'),
      admin
        .from('audit_logs')
        .select('*, actor:profiles!audit_logs_actor_id_fkey(id, email, full_name)')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    const largestFiles = (files || []) as unknown as FileItem[];
    const { data: activeFiles } = await admin
      .from('files')
      .select('current_version_id, size_bytes')
      .eq('organization_id', orgId)
      .eq('status', 'ready');

    const activeVersionIds = new Set(
      (activeFiles || []).map((f) => f.current_version_id as string).filter(Boolean)
    );

    let activeBytes = 0;
    let historicalBytes = 0;
    for (const v of versions || []) {
      if (activeVersionIds.has(v.id as string)) {
        activeBytes += Number(v.size_bytes);
      } else {
        historicalBytes += Number(v.size_bytes);
      }
    }

    return {
      usage,
      active_versions_bytes: activeBytes,
      historical_versions_bytes: historicalBytes,
      largest_files: largestFiles,
      audit_logs: (logs || []) as unknown as AuditLog[],
    };
  }

  async getPlatformStats(auth: AuthContext): Promise<PlatformStatsResponse> {
    if (!auth.isPlatformAdmin) {
      throw new ApiError(403, 'FORBIDDEN', 'Platform administrator role required.');
    }

    const admin = this.getAdmin();
    const [{ data: orgs }, { count: totalUsers }, { count: totalFiles }, { data: logs }] =
      await Promise.all([
        admin.from('organizations').select('*').order('name', { ascending: true }),
        admin.from('profiles').select('id', { count: 'exact', head: true }),
        admin.from('files').select('id', { count: 'exact', head: true }).eq('status', 'ready'),
        admin
          .from('audit_logs')
          .select('*, actor:profiles!audit_logs_actor_id_fkey(id, email, full_name)')
          .order('created_at', { ascending: false })
          .limit(25),
      ]);

    const orgList = (orgs || []) as Organization[];
    const totalUsed = orgList.reduce((acc, o) => acc + Number(o.storage_used_bytes), 0);
    const totalQuota = orgList.reduce((acc, o) => acc + Number(o.storage_quota_bytes), 0);

    return {
      total_organizations: orgList.length,
      active_organizations: orgList.filter((o) => o.status === 'active').length,
      suspended_organizations: orgList.filter((o) => o.status === 'suspended').length,
      total_users: totalUsers ?? 0,
      total_files: totalFiles ?? 0,
      total_storage_used_bytes: totalUsed,
      total_storage_quota_bytes: totalQuota,
      organizations: orgList,
      recent_audit_logs: (logs || []) as unknown as AuditLog[],
    };
  }

  async listAdminUsers(auth: AuthContext, search?: string): Promise<AdminUserRecord[]> {
    if (!auth.isPlatformAdmin) {
      throw new ApiError(403, 'FORBIDDEN', 'Platform administrator role required.');
    }

    const admin = this.getAdmin();
    const [{ data: profiles, error: profErr }, { data: memberships, error: memErr }, reqRes] =
      await Promise.all([
        admin
          .from('profiles')
          .select('id, email, full_name, roll_number, is_platform_admin, created_at')
          .order('created_at', { ascending: false }),
        admin
          .from('organization_members')
          .select('id, user_id, organization_id, role, organizations(name, org_type)'),
        admin.from('join_requests').select('user_id').eq('status', 'pending'),
      ]);

    if (profErr) throw new ApiError(500, 'DB_ERROR', profErr.message);
    if (memErr) throw new ApiError(500, 'DB_ERROR', memErr.message);

    const membershipsByUser = new Map<string, AdminUserRecord['memberships']>();
    for (const row of memberships || []) {
      const org = row.organizations as unknown as { name: string; org_type: OrgType } | null;
      if (!org) continue;
      const uid = row.user_id as string;
      const list = membershipsByUser.get(uid) || [];
      list.push({
        member_id: row.id as string,
        organization_id: row.organization_id as string,
        organization_name: org.name,
        org_type: org.org_type,
        role: row.role as OrgRole,
      });
      membershipsByUser.set(uid, list);
    }

    const pendingByUser = new Map<string, number>();
    if (!reqRes.error) {
      for (const r of reqRes.data || []) {
        const uid = r.user_id as string;
        pendingByUser.set(uid, (pendingByUser.get(uid) || 0) + 1);
      }
    }

    const q = (search || '').trim().toLowerCase();
    const users: AdminUserRecord[] = [];
    for (const p of profiles || []) {
      const email = (p.email as string) || '';
      const fullName = (p.full_name as string) || '';
      const roll = (p.roll_number as string | null) || null;
      if (
        q &&
        !email.toLowerCase().includes(q) &&
        !fullName.toLowerCase().includes(q) &&
        !(roll || '').toLowerCase().includes(q)
      ) {
        continue;
      }
      const id = p.id as string;
      users.push({
        id,
        email,
        full_name: fullName,
        roll_number: roll,
        is_platform_admin: Boolean(p.is_platform_admin),
        created_at: p.created_at as string,
        memberships: membershipsByUser.get(id) || [],
        pending_requests_count: pendingByUser.get(id) || 0,
      });
    }

    return users;
  }
}
