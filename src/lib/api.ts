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
} from '@shared/types';
import { supabase } from './supabase';

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function getAccessToken(): Promise<string> {
  if (!supabase) {
    throw new ApiClientError(500, 'CONFIG_MISSING', 'Supabase client is not configured.');
  }
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || '';
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  requireAuth = true
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (requireAuth) {
    const token = await getAccessToken();
    if (!token) {
      throw new ApiClientError(401, 'UNAUTHORIZED', 'Session expired. Please sign in again.');
    }
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const errObj = parsed.error as { code?: string; message?: string } | undefined;
    throw new ApiClientError(
      res.status,
      errObj?.code || 'REQUEST_FAILED',
      errObj?.message || `Request failed with status ${res.status}`
    );
  }

  return parsed as T;
}

export function uploadFileWithProgress(
  signedUrl: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Storage upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during storage upload.'));
    xhr.onabort = () => reject(new Error('Upload aborted.'));
    xhr.send(file);
  });
}

export const api = {
  getMe: () => apiFetch<{ profile: Profile; memberships: OrganizationMembership[] }>('/api/me'),

  listOrganizations: () =>
    apiFetch<{ organizations: OrganizationMembership[] }>('/api/organizations'),

  listDirectory: (opts?: { search?: string; type?: OrgType | 'all' }) => {
    const params = new URLSearchParams();
    if (opts?.search) params.set('search', opts.search);
    if (opts?.type && opts.type !== 'all') params.set('type', opts.type);
    const qs = params.toString();
    return apiFetch<{ organizations: DirectoryOrganization[] }>(
      `/api/organizations/directory${qs ? `?${qs}` : ''}`
    );
  },

  applyToOrganization: (orgId: string, message?: string) =>
    apiFetch<{ request: JoinRequestRecord }>(`/api/organizations/${orgId}/join-requests`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  cancelJoinRequest: (orgId: string) =>
    apiFetch<{ deleted: boolean }>(`/api/organizations/${orgId}/join-requests/me`, {
      method: 'DELETE',
    }),

  listJoinRequests: (orgId: string, status: JoinRequestStatus | 'all' = 'all') => {
    const params = new URLSearchParams();
    if (status !== 'all') params.set('status', status);
    const qs = params.toString();
    return apiFetch<{ requests: JoinRequestRecord[] }>(
      `/api/organizations/${orgId}/join-requests${qs ? `?${qs}` : ''}`
    );
  },

  reviewJoinRequest: (
    orgId: string,
    requestId: string,
    input: {
      decision: 'approve' | 'reject';
      reviewNote?: string;
      role?: OrgRole;
      canUpload?: boolean;
      canShare?: boolean;
    }
  ) =>
    apiFetch<{ request: JoinRequestRecord }>(
      `/api/organizations/${orgId}/join-requests/${requestId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      }
    ),

  createOrganization: (input: {
    name: string;
    slug?: string;
    orgType: OrgType;
    description?: string;
    storageQuotaBytes: number;
    adminEmail?: string;
  }) =>
    apiFetch<{ organization: Organization }>('/api/organizations', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateOrganization: (
    orgId: string,
    input: {
      name?: string;
      description?: string;
      status?: OrgStatus;
      storageQuotaBytes?: number;
    }
  ) =>
    apiFetch<{ organization: Organization }>(`/api/organizations/${orgId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  listMembers: (orgId: string) =>
    apiFetch<{ members: MemberRecord[] }>(`/api/organizations/${orgId}/members`),

  addMember: (
    orgId: string,
    input: { email: string; role: OrgRole; canUpload?: boolean; canShare?: boolean }
  ) =>
    apiFetch<{ member: MemberRecord }>(`/api/organizations/${orgId}/members`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateMember: (
    orgId: string,
    memberId: string,
    input: { role?: OrgRole; canUpload?: boolean; canShare?: boolean }
  ) =>
    apiFetch<{ member: MemberRecord }>(`/api/organizations/${orgId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  removeMember: (orgId: string, memberId: string) =>
    apiFetch<{ deleted: boolean }>(`/api/organizations/${orgId}/members/${memberId}`, {
      method: 'DELETE',
    }),

  listFolders: (orgId: string, parentId?: string | null) => {
    const params = new URLSearchParams({ organizationId: orgId });
    if (parentId !== undefined) params.set('parentId', parentId === null ? 'null' : parentId);
    return apiFetch<{ folders: Folder[] }>(`/api/folders?${params.toString()}`);
  },

  createFolder: (input: { organizationId: string; parentId?: string | null; name: string }) =>
    apiFetch<{ folder: Folder }>('/api/folders', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  deleteFolder: (folderId: string) =>
    apiFetch<{ deleted: boolean }>(`/api/folders/${folderId}`, { method: 'DELETE' }),

  listFiles: (opts: {
    organizationId: string;
    folderId?: string | null;
    search?: string;
    category?: string;
    sort?: SortField;
    order?: SortOrder;
    starred?: boolean;
    recent?: boolean;
  }) => {
    const params = new URLSearchParams({ organizationId: opts.organizationId });
    if (opts.folderId) params.set('folderId', opts.folderId);
    if (opts.search) params.set('search', opts.search);
    if (opts.category && opts.category !== 'all') params.set('category', opts.category);
    if (opts.sort) params.set('sort', opts.sort);
    if (opts.order) params.set('order', opts.order);
    if (opts.starred) params.set('starred', 'true');
    if (opts.recent) params.set('recent', 'true');
    return apiFetch<{ files: FileItem[] }>(`/api/files?${params.toString()}`);
  },

  getFileDetails: (fileId: string) =>
    apiFetch<{ file: FileItem; breadcrumbs: Folder[]; versionsCount: number }>(
      `/api/files/${fileId}`
    ),

  prepareFileUpload: (input: {
    organizationId: string;
    folderId?: string | null;
    name: string;
    mimeType: string;
    sizeBytes: number;
  }) =>
    apiFetch<UploadPreparationResponse>('/api/files', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateFile: (
    fileId: string,
    input: { name?: string; folderId?: string | null; isStarred?: boolean }
  ) =>
    apiFetch<{ file: FileItem }>(`/api/files/${fileId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteFile: (fileId: string) =>
    apiFetch<{ deleted: boolean; reclaimedBytes: number }>(`/api/files/${fileId}`, {
      method: 'DELETE',
    }),

  getFileDownloadUrl: (fileId: string) =>
    apiFetch<{ url: string; fileName: string; expiresInSeconds: number }>(
      `/api/files/${fileId}/download`
    ),

  listVersions: (fileId: string) =>
    apiFetch<{ versions: FileVersion[] }>(`/api/files/${fileId}/versions`),

  prepareVersionUpload: (fileId: string, input: { mimeType: string; sizeBytes: number }) =>
    apiFetch<UploadPreparationResponse>(`/api/files/${fileId}/versions`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  commitVersion: (fileId: string, versionId: string) =>
    apiFetch<{
      fileId: string;
      versionId: string;
      versionNumber: number;
      storageUsedBytes: number;
    }>(`/api/files/${fileId}/versions/${versionId}/commit`, { method: 'POST' }),

  abortVersion: (fileId: string, versionId: string) =>
    apiFetch<{ aborted: boolean }>(`/api/files/${fileId}/versions/${versionId}/abort`, {
      method: 'POST',
    }),

  restoreVersion: (fileId: string, versionId: string) =>
    apiFetch<{ version: FileVersion }>(`/api/files/${fileId}/versions/${versionId}/restore`, {
      method: 'POST',
    }),

  getVersionDownloadUrl: (fileId: string, versionId: string) =>
    apiFetch<{ url: string; fileName: string; versionNumber: number; expiresInSeconds: number }>(
      `/api/files/${fileId}/versions/${versionId}/download`
    ),

  listShares: (orgId: string) =>
    apiFetch<{ shares: ShareLinkRecord[] }>(`/api/shares?organizationId=${orgId}`),

  createShareLink: (fileId: string, duration: ShareDuration) =>
    apiFetch<{ share: ShareLinkRecord; rawToken: string; shareUrl: string }>(
      `/api/files/${fileId}/share`,
      {
        method: 'POST',
        body: JSON.stringify({ duration }),
      }
    ),

  resolveShareToken: (token: string) =>
    apiFetch<{
      file: Pick<FileItem, 'id' | 'name' | 'mime_type' | 'size_bytes' | 'current_version_number'>;
      organizationName: string;
      expiresAt: string;
      expiresInSeconds: number;
    }>(`/api/share/${encodeURIComponent(token)}`, {}, false),

  downloadShareToken: (token: string) =>
    apiFetch<{
      downloadUrl: string;
      expiresInSeconds: number;
      fileName: string;
    }>(`/api/share/${encodeURIComponent(token)}/download`, { method: 'POST' }, false),

  revokeShareLink: (shareId: string) =>
    apiFetch<{ share: ShareLinkRecord }>(`/api/share/${shareId}`, { method: 'DELETE' }),

  getStorageUsage: (orgId: string) =>
    apiFetch<StorageUsageSummary>(`/api/storage/usage?organizationId=${orgId}`),

  getAnalytics: (orgId: string) =>
    apiFetch<AnalyticsResponse>(`/api/analytics?organizationId=${orgId}`),

  getPlatformStats: () => apiFetch<PlatformStatsResponse>('/api/admin/stats'),

  listAdminUsers: (search?: string) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    const qs = params.toString();
    return apiFetch<{ users: AdminUserRecord[] }>(`/api/admin/users${qs ? `?${qs}` : ''}`);
  },
};
