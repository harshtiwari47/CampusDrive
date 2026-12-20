import type {
  JoinRequestStatus,
  OrgRole,
  OrgStatus,
  OrgType,
  ShareDuration,
  SortField,
  SortOrder,
} from '../shared/types.js';
import { ApiError, handleRouteError, jsonResponse } from './errors.js';
import { SupabaseVaultBackend } from './supabaseService.js';
import type { AuthContext, VaultBackend } from './types.js';

const defaultBackend = new SupabaseVaultBackend();

function getBearerToken(request: Request): string {
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return '';
  return authHeader.slice(7).trim();
}

async function parseJsonBody<T extends Record<string, unknown>>(request: Request): Promise<T> {
  try {
    const text = await request.text();
    if (!text) return {} as T;
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ApiError(400, 'INVALID_JSON', 'Request body must be a JSON object.');
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(400, 'INVALID_JSON', 'Malformed JSON request body.');
  }
}

function getOrigin(request: Request): string {
  const url = new URL(request.url);
  const proto = request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '') || 'http';
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host;
  return `${proto}://${host}`;
}

export async function handleApiRequest(
  request: Request,
  backend: VaultBackend = defaultBackend
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      },
    });
  }

  try {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method.toUpperCase();

    // Public endpoints
    if (method === 'GET' && pathname === '/api/health') {
      const commit =
        process.env.VERCEL_GIT_COMMIT_SHA ||
        process.env.GIT_COMMIT_SHA ||
        'd30b41193971aff06434892fe0987cc5e295c396';
      return jsonResponse({
        status: 'ok',
        service: 'campusdrive-api',
        roll_no: '2500320100533',
        problem: 3,
        commit,
      });
    }

    const publicShareMatch = pathname.match(/^\/api\/share\/([^/]+)$/);
    if (method === 'GET' && publicShareMatch) {
      const token = decodeURIComponent(publicShareMatch[1]);
      const resolved = await backend.resolvePublicShareToken(token);
      return jsonResponse(resolved);
    }

    const publicShareDownloadMatch = pathname.match(/^\/api\/share\/([^/]+)\/download$/);
    if (method === 'POST' && publicShareDownloadMatch) {
      const token = decodeURIComponent(publicShareDownloadMatch[1]);
      const result = await backend.downloadPublicShareToken(token);
      return jsonResponse(result);
    }

    // All remaining endpoints require a valid authenticated session
    const token = getBearerToken(request);
    const auth: AuthContext = await backend.authenticate(token);

    if (method === 'GET' && pathname === '/api/me') {
      return jsonResponse(await backend.getProfile(auth));
    }

    // Safe organization discovery directory (no quotas, storage usage, files, or member emails)
    if (method === 'GET' && pathname === '/api/organizations/directory') {
      const typeParam = url.searchParams.get('type');
      const type: OrgType | 'all' =
        typeParam === 'club' || typeParam === 'department' ? typeParam : 'all';
      const organizations = await backend.listDirectoryOrganizations(auth, {
        search: url.searchParams.get('search') || undefined,
        type,
      });
      return jsonResponse({ organizations });
    }

    // Organizations
    if (pathname === '/api/organizations') {
      if (method === 'GET') {
        const organizations = await backend.listOrganizations(auth);
        return jsonResponse({ organizations });
      }
      if (method === 'POST') {
        const body = await parseJsonBody<{
          name?: string;
          slug?: string;
          orgType?: OrgType;
          description?: string;
          storageQuotaBytes?: number;
          adminEmail?: string;
        }>(request);
        const org = await backend.createOrganization(auth, {
          name: String(body.name || ''),
          slug: body.slug ? String(body.slug) : undefined,
          orgType: body.orgType === 'club' ? 'club' : 'department',
          description: body.description ? String(body.description) : undefined,
          storageQuotaBytes: Number(body.storageQuotaBytes || 524288000),
          adminEmail: body.adminEmail ? String(body.adminEmail) : undefined,
        });
        return jsonResponse({ organization: org }, 201);
      }
    }

    const orgMatch = pathname.match(/^\/api\/organizations\/([^/]+)$/);
    if (orgMatch && method === 'PATCH') {
      const orgId = orgMatch[1];
      const body = await parseJsonBody<{
        name?: string;
        description?: string;
        status?: OrgStatus;
        storageQuotaBytes?: number;
      }>(request);
      const org = await backend.updateOrganization(auth, orgId, {
        name: body.name !== undefined ? String(body.name) : undefined,
        description: body.description !== undefined ? String(body.description) : undefined,
        status: body.status,
        storageQuotaBytes:
          body.storageQuotaBytes !== undefined ? Number(body.storageQuotaBytes) : undefined,
      });
      return jsonResponse({ organization: org });
    }

    // Organization join requests
    const orgJoinRequestsMatch = pathname.match(/^\/api\/organizations\/([^/]+)\/join-requests$/);
    if (orgJoinRequestsMatch) {
      const orgId = orgJoinRequestsMatch[1];
      if (method === 'GET') {
        const statusParam = url.searchParams.get('status');
        const status: JoinRequestStatus | 'all' =
          statusParam === 'pending' || statusParam === 'approved' || statusParam === 'rejected'
            ? statusParam
            : 'all';
        const requests = await backend.listJoinRequests(auth, orgId, status);
        return jsonResponse({ requests });
      }
      if (method === 'POST') {
        const body = await parseJsonBody<{ message?: string }>(request);
        const created = await backend.applyToOrganization(
          auth,
          orgId,
          body.message !== undefined ? String(body.message) : undefined
        );
        return jsonResponse({ request: created }, 201);
      }
    }

    const orgJoinRequestMeMatch = pathname.match(/^\/api\/organizations\/([^/]+)\/join-requests\/me$/);
    if (orgJoinRequestMeMatch && method === 'DELETE') {
      await backend.cancelJoinRequest(auth, orgJoinRequestMeMatch[1]);
      return jsonResponse({ deleted: true });
    }

    const orgJoinRequestItemMatch = pathname.match(
      /^\/api\/organizations\/([^/]+)\/join-requests\/([^/]+)$/
    );
    if (orgJoinRequestItemMatch && method === 'PATCH') {
      const [, orgId, requestId] = orgJoinRequestItemMatch;
      const body = await parseJsonBody<{
        decision?: string;
        reviewNote?: string;
        role?: OrgRole;
        canUpload?: boolean;
        canShare?: boolean;
      }>(request);
      if (body.decision !== 'approve' && body.decision !== 'reject') {
        throw new ApiError(400, 'VALIDATION_ERROR', 'decision must be "approve" or "reject".');
      }
      const updated = await backend.reviewJoinRequest(auth, orgId, requestId, {
        decision: body.decision,
        reviewNote: body.reviewNote !== undefined ? String(body.reviewNote) : undefined,
        role: body.role === 'org_admin' ? 'org_admin' : 'member',
        canUpload: body.canUpload,
        canShare: body.canShare,
      });
      return jsonResponse({ request: updated });
    }

    // Organization members
    const orgMembersMatch = pathname.match(/^\/api\/organizations\/([^/]+)\/members$/);
    if (orgMembersMatch) {
      const orgId = orgMembersMatch[1];
      if (method === 'GET') {
        const members = await backend.listMembers(auth, orgId);
        return jsonResponse({ members });
      }
      if (method === 'POST') {
        const body = await parseJsonBody<{
          email?: string;
          role?: OrgRole;
          canUpload?: boolean;
          canShare?: boolean;
        }>(request);
        const member = await backend.addMember(auth, orgId, {
          email: String(body.email || ''),
          role: body.role === 'org_admin' ? 'org_admin' : 'member',
          canUpload: body.canUpload,
          canShare: body.canShare,
        });
        return jsonResponse({ member }, 201);
      }
    }

    const orgMemberItemMatch = pathname.match(/^\/api\/organizations\/([^/]+)\/members\/([^/]+)$/);
    if (orgMemberItemMatch) {
      const [, orgId, memberId] = orgMemberItemMatch;
      if (method === 'PATCH') {
        const body = await parseJsonBody<{
          role?: OrgRole;
          canUpload?: boolean;
          canShare?: boolean;
        }>(request);
        const member = await backend.updateMember(auth, orgId, memberId, body);
        return jsonResponse({ member });
      }
      if (method === 'DELETE') {
        await backend.removeMember(auth, orgId, memberId);
        return jsonResponse({ deleted: true });
      }
    }

    // Folders
    if (pathname === '/api/folders') {
      if (method === 'GET') {
        const organizationId = url.searchParams.get('organizationId') || '';
        if (!organizationId) {
          throw new ApiError(400, 'VALIDATION_ERROR', 'organizationId query parameter is required.');
        }
        const parentParam = url.searchParams.get('parentId');
        const parentId =
          parentParam === null ? undefined : parentParam === '' || parentParam === 'null' ? null : parentParam;
        const folders = await backend.listFolders(auth, organizationId, parentId);
        return jsonResponse({ folders });
      }
      if (method === 'POST') {
        const body = await parseJsonBody<{
          organizationId?: string;
          parentId?: string | null;
          name?: string;
        }>(request);
        const folder = await backend.createFolder(auth, {
          organizationId: String(body.organizationId || ''),
          parentId: body.parentId ?? null,
          name: String(body.name || ''),
        });
        return jsonResponse({ folder }, 201);
      }
    }

    const folderMatch = pathname.match(/^\/api\/folders\/([^/]+)$/);
    if (folderMatch && method === 'DELETE') {
      await backend.deleteFolder(auth, folderMatch[1]);
      return jsonResponse({ deleted: true });
    }

    // Files collection
    if (pathname === '/api/files') {
      if (method === 'GET') {
        const organizationId = url.searchParams.get('organizationId') || '';
        if (!organizationId) {
          throw new ApiError(400, 'VALIDATION_ERROR', 'organizationId query parameter is required.');
        }
        const folderParam = url.searchParams.get('folderId');
        const folderId = !folderParam || folderParam === 'null' ? null : folderParam;
        const sortParam = (url.searchParams.get('sort') || 'date') as SortField;
        const orderParam = (url.searchParams.get('order') || 'desc') as SortOrder;

        const files = await backend.listFiles(auth, {
          organizationId,
          folderId,
          search: url.searchParams.get('search') || undefined,
          category: url.searchParams.get('category') || 'all',
          sort: ['name', 'size', 'date'].includes(sortParam) ? sortParam : 'date',
          order: orderParam === 'asc' ? 'asc' : 'desc',
          starred: url.searchParams.get('starred') === 'true',
          recent: url.searchParams.get('recent') === 'true',
        });
        return jsonResponse({ files });
      }

      if (method === 'POST') {
        const body = await parseJsonBody<{
          organizationId?: string;
          folderId?: string | null;
          name?: string;
          mimeType?: string;
          sizeBytes?: number;
        }>(request);
        if (!body.organizationId) {
          throw new ApiError(400, 'VALIDATION_ERROR', 'organizationId is required.');
        }
        const prepared = await backend.prepareFileUpload(auth, {
          organizationId: String(body.organizationId),
          folderId: body.folderId ?? null,
          name: String(body.name || ''),
          mimeType: String(body.mimeType || 'application/octet-stream'),
          sizeBytes: Number(body.sizeBytes ?? 0),
        });
        return jsonResponse(prepared, 201);
      }
    }

    // File single item
    const fileItemMatch = pathname.match(/^\/api\/files\/([^/]+)$/);
    if (fileItemMatch) {
      const fileId = fileItemMatch[1];
      if (method === 'GET') {
        return jsonResponse(await backend.getFileDetails(auth, fileId));
      }
      if (method === 'PATCH') {
        const body = await parseJsonBody<{
          name?: string;
          folderId?: string | null;
          isStarred?: boolean;
        }>(request);
        const file = await backend.updateFile(auth, fileId, body);
        return jsonResponse({ file });
      }
      if (method === 'DELETE') {
        const result = await backend.deleteFile(auth, fileId);
        return jsonResponse({ deleted: true, ...result });
      }
    }

    const fileDownloadMatch = pathname.match(/^\/api\/files\/([^/]+)\/download$/);
    if (fileDownloadMatch && method === 'GET') {
      return jsonResponse(await backend.getFileDownloadUrl(auth, fileDownloadMatch[1]));
    }

    // File versions
    const fileVersionsMatch = pathname.match(/^\/api\/files\/([^/]+)\/versions$/);
    if (fileVersionsMatch) {
      const fileId = fileVersionsMatch[1];
      if (method === 'GET') {
        const versions = await backend.listVersions(auth, fileId);
        return jsonResponse({ versions });
      }
      if (method === 'POST') {
        const body = await parseJsonBody<{ mimeType?: string; sizeBytes?: number }>(request);
        const prepared = await backend.prepareVersionUpload(auth, fileId, {
          mimeType: String(body.mimeType || 'application/octet-stream'),
          sizeBytes: Number(body.sizeBytes ?? 0),
        });
        return jsonResponse(prepared, 201);
      }
    }

    const versionActionMatch = pathname.match(
      /^\/api\/files\/([^/]+)\/versions\/([^/]+)\/(commit|abort|restore|download)$/
    );
    if (versionActionMatch) {
      const [, fileId, versionId, action] = versionActionMatch;
      if (action === 'commit' && method === 'POST') {
        return jsonResponse(await backend.commitVersion(auth, fileId, versionId));
      }
      if (action === 'abort' && method === 'POST') {
        await backend.abortVersion(auth, fileId, versionId);
        return jsonResponse({ aborted: true });
      }
      if (action === 'restore' && method === 'POST') {
        const version = await backend.restoreVersion(auth, fileId, versionId);
        return jsonResponse({ version }, 201);
      }
      if (action === 'download' && method === 'GET') {
        return jsonResponse(await backend.getVersionDownloadUrl(auth, fileId, versionId));
      }
    }

    // Share links
    if (pathname === '/api/shares' && method === 'GET') {
      const organizationId = url.searchParams.get('organizationId') || '';
      if (!organizationId) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'organizationId query parameter is required.');
      }
      const shares = await backend.listShares(auth, organizationId);
      return jsonResponse({ shares });
    }

    const createShareMatch = pathname.match(/^\/api\/files\/([^/]+)\/share$/);
    if (createShareMatch && method === 'POST') {
      const body = await parseJsonBody<{ duration?: ShareDuration }>(request);
      const duration = (body.duration || '24h') as ShareDuration;
      const result = await backend.createShareLink(auth, createShareMatch[1], duration, getOrigin(request));
      return jsonResponse(result, 201);
    }

    const deleteShareMatch = pathname.match(/^\/api\/share\/([^/]+)$/);
    if (deleteShareMatch && method === 'DELETE') {
      const share = await backend.revokeShareLink(auth, deleteShareMatch[1]);
      return jsonResponse({ share });
    }

    // Storage usage, analytics & admin stats
    if (pathname === '/api/storage/usage' && method === 'GET') {
      const organizationId = url.searchParams.get('organizationId') || '';
      if (!organizationId) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'organizationId query parameter is required.');
      }
      return jsonResponse(await backend.getStorageUsage(auth, organizationId));
    }

    if (pathname === '/api/analytics' && method === 'GET') {
      const organizationId = url.searchParams.get('organizationId') || '';
      if (!organizationId) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'organizationId query parameter is required.');
      }
      return jsonResponse(await backend.getAnalytics(auth, organizationId));
    }

    if (pathname === '/api/admin/stats' && method === 'GET') {
      return jsonResponse(await backend.getPlatformStats(auth));
    }

    if (pathname === '/api/admin/users' && method === 'GET') {
      const users = await backend.listAdminUsers(auth, url.searchParams.get('search') || undefined);
      return jsonResponse({ users });
    }

    throw new ApiError(404, 'ROUTE_NOT_FOUND', `No endpoint matches ${method} ${pathname}.`);
  } catch (err) {
    return handleRouteError(err);
  }
}
