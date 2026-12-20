import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { handleApiRequest } from '../server/router.js';
import { hashShareToken } from '../server/crypto.js';
import { validateFileUploadInput } from '../shared/validation.js';
import { InMemoryVaultBackend } from './inMemoryVaultBackend.js';

async function apiCall(
  backend: InMemoryVaultBackend,
  method: string,
  urlPath: string,
  token?: string,
  body?: unknown
) {
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (body !== undefined) headers.set('Content-Type', 'application/json');

  const req = new Request(`https://campusdrive.local${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const res = await handleApiRequest(req, backend);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, data };
}

async function uploadTestFile(
  backend: InMemoryVaultBackend,
  token: string,
  orgId: string,
  name: string,
  sizeBytes: number
) {
  const prep = await apiCall(backend, 'POST', '/api/files', token, {
    organizationId: orgId,
    name,
    mimeType: 'application/pdf',
    sizeBytes,
  });
  if (prep.status !== 201) return prep;

  backend.putStorageObject(prep.data.storage_path, sizeBytes);
  const commit = await apiCall(
    backend,
    'POST',
    `/api/files/${prep.data.file_id}/versions/${prep.data.version_id}/commit`,
    token
  );
  return { status: commit.status, data: { ...prep.data, ...commit.data } };
}

function setupFixture() {
  const backend = new InMemoryVaultBackend();
  const platformAdmin = backend.seedUser({
    email: 'admin@abes.ac.in',
    fullName: 'Platform Admin',
    isPlatformAdmin: true,
    token: 'tok-platform',
  });
  const orgAdminA = backend.seedUser({
    email: 'lead.a@abes.ac.in',
    fullName: 'Org A Lead',
    token: 'tok-orgA-admin',
  });
  const memberA = backend.seedUser({
    email: 'member.a@abes.ac.in',
    fullName: 'Org A Member',
    token: 'tok-orgA-member',
  });
  const userB = backend.seedUser({
    email: 'user.b@abes.ac.in',
    fullName: 'Org B Member',
    token: 'tok-orgB',
  });

  const orgA = backend.seedOrganization({
    name: 'ABES Robotics Club',
    orgType: 'club',
    storageQuotaBytes: 1000, // 1000 bytes tight quota for deterministic testing
  });
  const orgB = backend.seedOrganization({
    name: 'CSE Department',
    orgType: 'department',
    storageQuotaBytes: 2000,
  });

  backend.seedMembership({ organizationId: orgA.id, userId: orgAdminA.id, role: 'org_admin' });
  backend.seedMembership({ organizationId: orgA.id, userId: memberA.id, role: 'member' });
  backend.seedMembership({ organizationId: orgB.id, userId: userB.id, role: 'org_admin' });

  return { backend, platformAdmin, orgAdminA, memberA, userB, orgA, orgB };
}

describe('CampusDrive Core Multi-Tenant, Quota, Versioning, Share & Security Tests', () => {
  it('1. User from Organization A cannot access Organization B files', async () => {
    const { backend, orgA, orgB, orgAdminA, userB } = setupFixture();
    const uploaded = await uploadTestFile(backend, 'tok-orgB', orgB.id, 'exam-paper.pdf', 200);
    expect(uploaded.status).toBe(200);

    const listAsA = await apiCall(backend, 'GET', `/api/files?organizationId=${orgB.id}`, 'tok-orgA-admin');
    expect(listAsA.status).toBe(403);

    const detailAsA = await apiCall(backend, 'GET', `/api/files/${uploaded.data.file_id}`, 'tok-orgA-admin');
    expect(detailAsA.status).toBe(403);

    const downloadAsA = await apiCall(
      backend,
      'GET',
      `/api/files/${uploaded.data.file_id}/download`,
      'tok-orgA-admin'
    );
    expect(downloadAsA.status).toBe(403);
    expect(orgAdminA.id).not.toBe(userB.id);
    expect(orgA.id).not.toBe(orgB.id);
  });

  it('2. User cannot access another organization metadata (members, usage, shares, folders)', async () => {
    const { backend, orgB } = setupFixture();
    const membersRes = await apiCall(backend, 'GET', `/api/organizations/${orgB.id}/members`, 'tok-orgA-member');
    expect(membersRes.status).toBe(403);

    const usageRes = await apiCall(backend, 'GET', `/api/storage/usage?organizationId=${orgB.id}`, 'tok-orgA-member');
    expect(usageRes.status).toBe(403);

    const sharesRes = await apiCall(backend, 'GET', `/api/shares?organizationId=${orgB.id}`, 'tok-orgA-member');
    expect(sharesRes.status).toBe(403);

    const foldersRes = await apiCall(backend, 'GET', `/api/folders?organizationId=${orgB.id}`, 'tok-orgA-member');
    expect(foldersRes.status).toBe(403);
  });

  it('3. Upload succeeds within quota and tracks storage path isolation', async () => {
    const { backend, orgA } = setupFixture();
    const up = await uploadTestFile(backend, 'tok-orgA-member', orgA.id, 'syllabus.pdf', 400);
    expect(up.status).toBe(200);
    expect(up.data.storage_path).toMatch(
      new RegExp(`^organizations/${orgA.id}/files/${up.data.file_id}/${up.data.version_id}$`)
    );

    const usage = await apiCall(backend, 'GET', `/api/storage/usage?organizationId=${orgA.id}`, 'tok-orgA-member');
    expect(usage.status).toBe(200);
    expect(usage.data.storage_used_bytes).toBe(400);
    expect(usage.data.storage_remaining_bytes).toBe(600);
  });

  it('4. Upload fails when quota is exceeded', async () => {
    const { backend, orgA } = setupFixture();
    const first = await uploadTestFile(backend, 'tok-orgA-member', orgA.id, 'part1.pdf', 700);
    expect(first.status).toBe(200);

    const second = await apiCall(backend, 'POST', '/api/files', 'tok-orgA-member', {
      organizationId: orgA.id,
      name: 'too-big.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 301,
    });
    expect(second.status).toBe(413);
    expect(second.data.error.code).toBe('QUOTA_EXCEEDED');
  });

  it('5. Deleting a file updates storage usage correctly across all versions', async () => {
    const { backend, orgA } = setupFixture();
    const v1 = await uploadTestFile(backend, 'tok-orgA-admin', orgA.id, 'notes.pdf', 300);
    expect(v1.status).toBe(200);

    const prepV2 = await apiCall(backend, 'POST', `/api/files/${v1.data.file_id}/versions`, 'tok-orgA-admin', {
      mimeType: 'application/pdf',
      sizeBytes: 250,
    });
    backend.putStorageObject(prepV2.data.storage_path, 250);
    await apiCall(
      backend,
      'POST',
      `/api/files/${v1.data.file_id}/versions/${prepV2.data.version_id}/commit`,
      'tok-orgA-admin'
    );

    const usageBefore = await apiCall(
      backend,
      'GET',
      `/api/storage/usage?organizationId=${orgA.id}`,
      'tok-orgA-admin'
    );
    expect(usageBefore.data.storage_used_bytes).toBe(550);

    const del = await apiCall(backend, 'DELETE', `/api/files/${v1.data.file_id}`, 'tok-orgA-admin');
    expect(del.status).toBe(200);
    expect(del.data.reclaimedBytes).toBe(550);

    const usageAfter = await apiCall(
      backend,
      'GET',
      `/api/storage/usage?organizationId=${orgA.id}`,
      'tok-orgA-admin'
    );
    expect(usageAfter.data.storage_used_bytes).toBe(0);
  });

  it('6 & 7. Previous file versions remain available and restoring a previous version works without overwriting', async () => {
    const { backend, orgA } = setupFixture();
    const v1 = await uploadTestFile(backend, 'tok-orgA-member', orgA.id, 'design.pdf', 200);
    expect(v1.status).toBe(200);

    const prepV2 = await apiCall(backend, 'POST', `/api/files/${v1.data.file_id}/versions`, 'tok-orgA-member', {
      mimeType: 'application/pdf',
      sizeBytes: 300,
    });
    backend.putStorageObject(prepV2.data.storage_path, 300);
    await apiCall(
      backend,
      'POST',
      `/api/files/${v1.data.file_id}/versions/${prepV2.data.version_id}/commit`,
      'tok-orgA-member'
    );

    const versionsRes = await apiCall(
      backend,
      'GET',
      `/api/files/${v1.data.file_id}/versions`,
      'tok-orgA-member'
    );
    expect(versionsRes.status).toBe(200);
    expect(versionsRes.data.versions).toHaveLength(2);
    const v1Record = versionsRes.data.versions.find((v: { version_number: number }) => v.version_number === 1);

    // Download previous version v1
    const dlV1 = await apiCall(
      backend,
      'GET',
      `/api/files/${v1.data.file_id}/versions/${v1Record.id}/download`,
      'tok-orgA-member'
    );
    expect(dlV1.status).toBe(200);
    expect(dlV1.data.versionNumber).toBe(1);

    // Restore v1 -> creates independent v3 copy
    const restoreRes = await apiCall(
      backend,
      'POST',
      `/api/files/${v1.data.file_id}/versions/${v1Record.id}/restore`,
      'tok-orgA-member'
    );
    expect(restoreRes.status).toBe(201);
    expect(restoreRes.data.version.version_number).toBe(3);
    expect(restoreRes.data.version.restored_from_version_id).toBe(v1Record.id);

    const afterVersions = await apiCall(
      backend,
      'GET',
      `/api/files/${v1.data.file_id}/versions`,
      'tok-orgA-member'
    );
    expect(afterVersions.data.versions).toHaveLength(3);
    const paths = new Set(afterVersions.data.versions.map((v: { storage_path: string }) => v.storage_path));
    expect(paths.size).toBe(3);
  });

  it('8 & 9. Share links store SHA-256 hash only, and reject expired or revoked tokens', async () => {
    const { backend, orgA } = setupFixture();
    const up = await uploadTestFile(backend, 'tok-orgA-member', orgA.id, 'handbook.pdf', 150);
    const created = await apiCall(backend, 'POST', `/api/files/${up.data.file_id}/share`, 'tok-orgA-member', {
      duration: '1h',
    });
    expect(created.status).toBe(201);
    const rawToken: string = created.data.rawToken;
    const stored = backend.shares.get(created.data.share.id)!;
    expect(stored.token_hash).toBe(hashShareToken(rawToken));
    expect(stored.token_hash).not.toBe(rawToken);

    // Viewing the share page does NOT increment download count
    const okResolve = await apiCall(backend, 'GET', `/api/share/${rawToken}`);
    expect(okResolve.status).toBe(200);
    expect(okResolve.data.file.name).toBe('handbook.pdf');
    expect(okResolve.data.downloadUrl).toBeUndefined();
    expect(stored.access_count).toBe(0);

    // Explicit download mints signed URL and increments download count
    const okDownload = await apiCall(backend, 'POST', `/api/share/${rawToken}/download`);
    expect(okDownload.status).toBe(200);
    expect(okDownload.data.downloadUrl).toContain('exp=60');
    expect(stored.access_count).toBe(1);

    // Revoke link -> rejected
    const rev = await apiCall(backend, 'DELETE', `/api/share/${created.data.share.id}`, 'tok-orgA-member');
    expect(rev.status).toBe(200);
    const afterRevoke = await apiCall(backend, 'GET', `/api/share/${rawToken}`);
    expect(afterRevoke.status).toBe(410);
    const downloadAfterRevoke = await apiCall(backend, 'POST', `/api/share/${rawToken}/download`);
    expect(downloadAfterRevoke.status).toBe(410);

    // New link -> expire clock by 2 hours -> rejected
    const created2 = await apiCall(backend, 'POST', `/api/files/${up.data.file_id}/share`, 'tok-orgA-member', {
      duration: '1h',
    });
    backend.advanceClockMs(2 * 60 * 60 * 1000);
    const afterExpiry = await apiCall(backend, 'GET', `/api/share/${created2.data.rawToken}`);
    expect(afterExpiry.status).toBe(410);
  });

  it('10. Unauthorized users cannot perform administrative operations', async () => {
    const { backend, orgA } = setupFixture();

    const createOrgAsMember = await apiCall(backend, 'POST', '/api/organizations', 'tok-orgA-member', {
      name: 'Rogue Club',
      orgType: 'club',
      storageQuotaBytes: 1000000,
    });
    expect(createOrgAsMember.status).toBe(403);

    const quotaBumpAsOrgAdmin = await apiCall(backend, 'PATCH', `/api/organizations/${orgA.id}`, 'tok-orgA-admin', {
      storageQuotaBytes: 999999999,
    });
    expect(quotaBumpAsOrgAdmin.status).toBe(403);

    const statsAsOrgAdmin = await apiCall(backend, 'GET', '/api/admin/stats', 'tok-orgA-admin');
    expect(statsAsOrgAdmin.status).toBe(403);

    const addMemberAsMember = await apiCall(
      backend,
      'POST',
      `/api/organizations/${orgA.id}/members`,
      'tok-orgA-member',
      { email: 'user.b@abes.ac.in', role: 'member' }
    );
    expect(addMemberAsMember.status).toBe(403);

    // Platform Admin CAN perform platform actions
    const statsAsPlatform = await apiCall(backend, 'GET', '/api/admin/stats', 'tok-platform');
    expect(statsAsPlatform.status).toBe(200);
    expect(statsAsPlatform.data.total_organizations).toBe(2);
  });

  it('11. Concurrent uploads cannot exceed the organization quota', async () => {
    const { backend, orgA } = setupFixture();
    // orgA quota is 1000 bytes; fire 3 simultaneous 600-byte uploads
    const results = await Promise.all([
      apiCall(backend, 'POST', '/api/files', 'tok-orgA-member', {
        organizationId: orgA.id,
        name: 'concurrent-1.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 600,
      }),
      apiCall(backend, 'POST', '/api/files', 'tok-orgA-admin', {
        organizationId: orgA.id,
        name: 'concurrent-2.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 600,
      }),
      apiCall(backend, 'POST', '/api/files', 'tok-orgA-member', {
        organizationId: orgA.id,
        name: 'concurrent-3.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 600,
      }),
    ]);

    const successes = results.filter((r) => r.status === 201);
    const rejections = results.filter((r) => r.status === 413);
    expect(successes).toHaveLength(1);
    expect(rejections).toHaveLength(2);
    expect(backend.organizations.get(orgA.id)!.storage_used_bytes).toBe(600);
  });

  it('12. SQL migrations enforce RLS, private storage bucket, and tenant-isolated storage policies', () => {
    const schemaSql = readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/001_schema.sql'),
      'utf8'
    );
    const rlsSql = readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/002_rls_policies.sql'),
      'utf8'
    );
    const storageSql = readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/003_storage_and_rpcs.sql'),
      'utf8'
    );

    const requiredTables = [
      'organizations',
      'profiles',
      'organization_members',
      'folders',
      'files',
      'file_versions',
      'share_links',
      'audit_logs',
    ];

    for (const tbl of requiredTables) {
      expect(schemaSql).toContain(`create table if not exists public.${tbl}`);
      expect(rlsSql).toContain(`alter table public.${tbl} enable row level security`);
    }

    expect(storageSql).toContain("values ('campusdrive', 'campusdrive', false, 52428800)");
    expect(storageSql).toContain("(storage.foldername(name))[1] = 'organizations'");
    expect(storageSql).toContain('public.is_org_member(((storage.foldername(name))[2])::uuid)');
    expect(storageSql).toContain('for update');
  });

  it('Validation rejects executable extensions and oversized files', () => {
    const exeCheck = validateFileUploadInput({
      name: 'malware.exe',
      mimeType: 'application/octet-stream',
      sizeBytes: 1024,
    });
    expect(exeCheck.valid).toBe(false);

    const bigCheck = validateFileUploadInput({
      name: 'dataset.zip',
      mimeType: 'application/zip',
      sizeBytes: 51 * 1024 * 1024,
    });
    expect(bigCheck.valid).toBe(false);
  });

  it('13. Directory hides private quota data; students can apply, cancel, reapply, and org admins review', async () => {
    const { backend, orgA } = setupFixture();

    // Register a brand-new student with zero organization memberships
    const now = new Date().toISOString();
    backend.profiles.set('u-newbie', {
      id: 'u-newbie',
      email: 'newbie@abes.ac.in',
      full_name: 'New Student',
      roll_number: '2500320100999',
      is_platform_admin: false,
      created_at: now,
      updated_at: now,
    });
    backend.tokens.set('tok-newbie', 'u-newbie');

    // Directory exposes safe metadata only (no storage usage or quota leaks)
    const dir = await apiCall(backend, 'GET', '/api/organizations/directory?search=Robotics', 'tok-newbie');
    expect(dir.status).toBe(200);
    expect(dir.data.organizations).toHaveLength(1);
    expect(dir.data.organizations[0].name).toBe('ABES Robotics Club');
    expect(dir.data.organizations[0].storage_used_bytes).toBeUndefined();
    expect(dir.data.organizations[0].storage_quota_bytes).toBeUndefined();
    expect(dir.data.organizations[0].membership_role).toBeNull();

    // Apply to Org A
    const applied = await apiCall(
      backend,
      'POST',
      `/api/organizations/${orgA.id}/join-requests`,
      'tok-newbie',
      { message: 'Interested in robotics hardware.' }
    );
    expect(applied.status).toBe(201);
    expect(applied.data.request.status).toBe('pending');

    // Duplicate pending request rejected
    const dup = await apiCall(
      backend,
      'POST',
      `/api/organizations/${orgA.id}/join-requests`,
      'tok-newbie',
      { message: 'Again' }
    );
    expect(dup.status).toBe(409);

    // Cancel and reapply
    const cancelled = await apiCall(
      backend,
      'DELETE',
      `/api/organizations/${orgA.id}/join-requests/me`,
      'tok-newbie'
    );
    expect(cancelled.status).toBe(200);

    const reapplied = await apiCall(
      backend,
      'POST',
      `/api/organizations/${orgA.id}/join-requests`,
      'tok-newbie',
      { message: 'Second year CSE.' }
    );
    expect(reapplied.status).toBe(201);

    // Regular member cannot list or review join requests
    const memberList = await apiCall(
      backend,
      'GET',
      `/api/organizations/${orgA.id}/join-requests`,
      'tok-orgA-member'
    );
    expect(memberList.status).toBe(403);

    // Org admin approves -> student immediately gains membership
    const approve = await apiCall(
      backend,
      'PATCH',
      `/api/organizations/${orgA.id}/join-requests/${reapplied.data.request.id}`,
      'tok-orgA-admin',
      { decision: 'approve', canUpload: true, canShare: false }
    );
    expect(approve.status).toBe(200);
    expect(approve.data.request.status).toBe('approved');

    const myOrgs = await apiCall(backend, 'GET', '/api/organizations', 'tok-newbie');
    expect(myOrgs.status).toBe(200);
    expect(myOrgs.data.organizations.map((o: { id: string }) => o.id)).toContain(orgA.id);

    // Platform admin can inspect registered users; non-admins are blocked
    const forbiddenUsers = await apiCall(backend, 'GET', '/api/admin/users', 'tok-orgA-admin');
    expect(forbiddenUsers.status).toBe(403);

    const adminUsers = await apiCall(backend, 'GET', '/api/admin/users?search=newbie', 'tok-platform');
    expect(adminUsers.status).toBe(200);
    expect(adminUsers.data.users).toHaveLength(1);
    expect(adminUsers.data.users[0].memberships[0].organization_id).toBe(orgA.id);
  });

  it('14. Migration 007 enables RLS and isolates join_requests policies', () => {
    const joinSql = readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/007_join_requests.sql'),
      'utf8'
    );
    expect(joinSql).toContain('create table if not exists public.join_requests');
    expect(joinSql).toContain('alter table public.join_requests enable row level security');
    expect(joinSql).toContain('public.is_org_admin(organization_id)');
    expect(joinSql).toContain('public.is_platform_admin()');
  });
});
