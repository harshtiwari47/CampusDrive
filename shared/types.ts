export type OrgType = 'club' | 'department';
export type OrgStatus = 'active' | 'suspended';
export type OrgRole = 'org_admin' | 'member';
export type JoinRequestStatus = 'pending' | 'approved' | 'rejected';
export type FileCategory = 'all' | 'document' | 'image' | 'archive' | 'media' | 'code' | 'other';
export type SortField = 'name' | 'size' | 'date';
export type SortOrder = 'asc' | 'desc';
export type ShareDuration = '1h' | '24h' | '7d' | '30d';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  roll_number: string | null;
  is_platform_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  org_type: OrgType;
  description: string;
  status: OrgStatus;
  storage_quota_bytes: number;
  storage_used_bytes: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMembership extends Organization {
  role: OrgRole;
  can_upload: boolean;
  can_share: boolean;
  joined_at: string;
}

/**
 * Safe directory view shown to authenticated students searching for clubs/departments to join.
 * Intentionally omits storage quotas, storage usage, files, folders, and member identities.
 */
export interface DirectoryOrganization {
  id: string;
  name: string;
  slug: string;
  org_type: OrgType;
  description: string;
  status: OrgStatus;
  member_count: number;
  membership_role: OrgRole | null;
  join_request: {
    id: string;
    status: JoinRequestStatus;
    message: string;
    review_note: string;
    created_at: string;
    updated_at: string;
  } | null;
}

export interface JoinRequestRecord {
  id: string;
  organization_id: string;
  user_id: string;
  message: string;
  status: JoinRequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string;
  created_at: string;
  updated_at: string;
  profile: Pick<Profile, 'id' | 'email' | 'full_name' | 'roll_number'>;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  full_name: string;
  roll_number: string | null;
  is_platform_admin: boolean;
  created_at: string;
  memberships: Array<{
    member_id: string;
    organization_id: string;
    organization_name: string;
    org_type: OrgType;
    role: OrgRole;
  }>;
  pending_requests_count: number;
}

export interface MemberRecord {
  id: string;
  organization_id: string;
  user_id: string;
  role: OrgRole;
  can_upload: boolean;
  can_share: boolean;
  joined_at: string;
  profile: Pick<Profile, 'id' | 'email' | 'full_name' | 'roll_number'>;
}

export interface Folder {
  id: string;
  organization_id: string;
  parent_id: string | null;
  name: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FileItem {
  id: string;
  organization_id: string;
  folder_id: string | null;
  name: string;
  mime_type: string;
  size_bytes: number;
  current_version_id: string | null;
  current_version_number: number;
  is_starred: boolean;
  status: 'pending' | 'ready';
  created_by: string | null;
  created_at: string;
  updated_at: string;
  uploader?: Pick<Profile, 'id' | 'email' | 'full_name'> | null;
}

export interface FileVersion {
  id: string;
  file_id: string;
  organization_id: string;
  version_number: number;
  size_bytes: number;
  storage_path: string;
  mime_type: string;
  status: 'pending' | 'ready';
  restored_from_version_id: string | null;
  uploaded_by: string | null;
  created_at: string;
  uploader?: Pick<Profile, 'id' | 'email' | 'full_name'> | null;
}

export interface ShareLinkRecord {
  id: string;
  file_id: string;
  organization_id: string;
  created_by: string | null;
  token_prefix: string;
  expires_at: string;
  revoked_at: string | null;
  access_count: number;
  last_accessed_at: string | null;
  created_at: string;
  file?: Pick<FileItem, 'id' | 'name' | 'mime_type' | 'size_bytes'> | null;
  creator?: Pick<Profile, 'id' | 'email' | 'full_name'> | null;
  status?: 'active' | 'expired' | 'revoked';
}

export interface AuditLog {
  id: string;
  organization_id: string | null;
  actor_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  actor?: Pick<Profile, 'id' | 'email' | 'full_name'> | null;
}

export interface StorageUsageSummary {
  organization_id: string;
  organization_name: string;
  status: OrgStatus;
  storage_quota_bytes: number;
  storage_used_bytes: number;
  storage_remaining_bytes: number;
  usage_percentage: number;
  quota_mb: number;
  used_mb: number;
  remaining_mb: number;
  quota_gb: number;
  used_gb: number;
  remaining_gb: number;
  file_count: number;
  version_count: number;
  member_count: number;
  category_breakdown: Array<{
    category: Exclude<FileCategory, 'all'>;
    bytes: number;
    count: number;
  }>;
  recent_files: FileItem[];
}

export interface AnalyticsResponse {
  usage: StorageUsageSummary;
  active_versions_bytes: number;
  historical_versions_bytes: number;
  largest_files: FileItem[];
  audit_logs: AuditLog[];
}

export interface PlatformStatsResponse {
  total_organizations: number;
  active_organizations: number;
  suspended_organizations: number;
  total_users: number;
  total_files: number;
  total_storage_used_bytes: number;
  total_storage_quota_bytes: number;
  organizations: Organization[];
  recent_audit_logs: AuditLog[];
}

export interface UploadPreparationResponse {
  file_id: string;
  version_id: string;
  version_number: number;
  storage_path: string;
  signed_upload_url: string;
  upload_token: string;
  storage_used_bytes: number;
  storage_quota_bytes: number;
}
