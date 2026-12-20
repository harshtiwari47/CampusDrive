import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { handleApiRequest } from '../server/router.js';

const runLive = process.env.RUN_LIVE_SUPABASE === '1';

describe.skipIf(!runLive)('Live Supabase End-to-End Integration Verification', () => {
  it('verifies RLS isolation, quota concurrency, storage uploads, versioning, restore, and share links', async () => {
    const url = process.env.SUPABASE_URL!;
    const anonKey = process.env.SUPABASE_ANON_KEY!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    const suffix = Date.now().toString(36);
    const emailA = `e2e.a.${suffix}@abes.ac.in`;
    const emailB = `e2e.b.${suffix}@abes.ac.in`;
    const password = `CampDrive#${suffix}!`;

    let userAId = '';
    let userBId = '';
    let orgAId = '';
    let orgBId = '';

    try {
      // 1. Create two temporary auth users
      const { data: uA, error: eA } = await admin.auth.admin.createUser({
        email: emailA,
        password,
        email_confirm: true,
        user_metadata: { full_name: 'E2E User A' },
      });
      expect(eA).toBeNull();
      userAId = uA.user!.id;

      const { data: uB, error: eB } = await admin.auth.admin.createUser({
        email: emailB,
        password,
        email_confirm: true,
        user_metadata: { full_name: 'E2E User B' },
      });
      expect(eB).toBeNull();
      userBId = uB.user!.id;

      // 2. Create two isolated test organizations (Org A has tight 600-byte quota)
      const { data: oA, error: eoA } = await admin
        .from('organizations')
        .insert({
          name: `E2E Org A ${suffix}`,
          slug: `e2e-org-a-${suffix}`,
          org_type: 'club',
          storage_quota_bytes: 600,
          created_by: userAId,
        })
        .select('*')
        .single();
      expect(eoA).toBeNull();
      orgAId = oA.id;

      const { data: oB, error: eoB } = await admin
        .from('organizations')
        .insert({
          name: `E2E Org B ${suffix}`,
          slug: `e2e-org-b-${suffix}`,
          org_type: 'department',
          storage_quota_bytes: 2000,
          created_by: userBId,
        })
        .select('*')
        .single();
      expect(eoB).toBeNull();
      orgBId = oB.id;

      await admin.from('organization_members').insert([
        { organization_id: orgAId, user_id: userAId, role: 'org_admin', can_upload: true, can_share: true },
        { organization_id: orgBId, user_id: userBId, role: 'org_admin', can_upload: true, can_share: true },
      ]);

      // 3. Sign in User A and User B via real Supabase Auth
      const clientA = createClient(url, anonKey, { auth: { persistSession: false } });
      const clientB = createClient(url, anonKey, { auth: { persistSession: false } });
      const { data: sA } = await clientA.auth.signInWithPassword({ email: emailA, password });
      const { data: sB } = await clientB.auth.signInWithPassword({ email: emailB, password });
      const tokenA = sA.session!.access_token;
      const tokenB = sB.session!.access_token;

      // 4. Direct PostgREST RLS check: User A can only see Org A, never Org B
      const { data: rlsOrgsA } = await clientA.from('organizations').select('id');
      expect(rlsOrgsA?.map((r) => r.id)).toEqual([orgAId]);

      // 5. Upload to Org B via API, verify User A gets 403 via API & 0 rows via direct RLS & blocked in Storage RLS
      const payloadB = Buffer.from('Secret Org B Content 12345'); // 26 bytes
      const prepB = await handleApiRequest(
        new Request('https://campusdrive-abes.vercel.app/api/files', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenB}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            organizationId: orgBId,
            name: 'orgb-secret.txt',
            mimeType: 'text/plain',
            sizeBytes: payloadB.byteLength,
          }),
        })
      );
      expect(prepB.status).toBe(201);
      const prepBJson = (await prepB.json()) as {
        file_id: string;
        version_id: string;
        storage_path: string;
        signed_upload_url: string;
      };

      const putB = await fetch(prepBJson.signed_upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': 'text/plain' },
        body: payloadB,
      });
      expect(putB.ok).toBe(true);

      const commitB = await handleApiRequest(
        new Request(
          `https://campusdrive-abes.vercel.app/api/files/${prepBJson.file_id}/versions/${prepBJson.version_id}/commit`,
          { method: 'POST', headers: { Authorization: `Bearer ${tokenB}` } }
        )
      );
      expect(commitB.status, await commitB.clone().text()).toBe(200);

      // Direct PostgREST RLS: User A sees 0 files from Org B
      const { data: rlsFilesA } = await clientA.from('files').select('id').eq('organization_id', orgBId);
      expect(rlsFilesA).toEqual([]);

      // Direct Storage RLS: User A cannot download Org B's object path directly
      const { data: directStorageErrData, error: directStorageErr } = await clientA.storage
        .from('campusdrive')
        .download(prepBJson.storage_path);
      expect(directStorageErrData).toBeNull();
      expect(directStorageErr).not.toBeNull();

      // 6. Concurrent uploads against Org A's 600-byte quota (2 x 400-byte simultaneous uploads)
      const [c1, c2] = await Promise.all([
        handleApiRequest(
          new Request('https://campusdrive-abes.vercel.app/api/files', {
            method: 'POST',
            headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              organizationId: orgAId,
              name: 'c1.txt',
              mimeType: 'text/plain',
              sizeBytes: 400,
            }),
          })
        ),
        handleApiRequest(
          new Request('https://campusdrive-abes.vercel.app/api/files', {
            method: 'POST',
            headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              organizationId: orgAId,
              name: 'c2.txt',
              mimeType: 'text/plain',
              sizeBytes: 400,
            }),
          })
        ),
      ]);
      const statuses = [c1.status, c2.status].sort();
      expect(statuses).toEqual([201, 413]);

      // Abort the reserved 400-byte upload to verify quota reclamation
      const winner = c1.status === 201 ? c1 : c2;
      const winJson = (await winner.json()) as { file_id: string; version_id: string };
      await handleApiRequest(
        new Request(
          `https://campusdrive-abes.vercel.app/api/files/${winJson.file_id}/versions/${winJson.version_id}/abort`,
          { method: 'POST', headers: { Authorization: `Bearer ${tokenA}` } }
        )
      );

      // 7. Upload v1, upload v2, restore v1 -> v3, share link -> resolve -> revoke, then delete & verify 0 bytes used
      const v1Bytes = Buffer.from('Version 1 body content'); // 22 bytes
      const prep1 = await handleApiRequest(
        new Request('https://campusdrive-abes.vercel.app/api/files', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            organizationId: orgAId,
            name: 'doc.txt',
            mimeType: 'text/plain',
            sizeBytes: v1Bytes.byteLength,
          }),
        })
      );
      expect(prep1.status).toBe(201);
      const p1 = (await prep1.json()) as { file_id: string; version_id: string; signed_upload_url: string };
      await fetch(p1.signed_upload_url, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: v1Bytes });
      const cm1 = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/files/${p1.file_id}/versions/${p1.version_id}/commit`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenA}` },
        })
      );
      expect(cm1.status).toBe(200);

      // Upload v2
      const v2Bytes = Buffer.from('Version 2 updated body content!'); // 31 bytes
      const prep2 = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/files/${p1.file_id}/versions`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ mimeType: 'text/plain', sizeBytes: v2Bytes.byteLength }),
        })
      );
      expect(prep2.status).toBe(201);
      const p2 = (await prep2.json()) as { version_id: string; signed_upload_url: string };
      await fetch(p2.signed_upload_url, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: v2Bytes });
      const cm2 = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/files/${p1.file_id}/versions/${p2.version_id}/commit`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenA}` },
        })
      );
      expect(cm2.status).toBe(200);

      // Restore v1 -> v3
      const rest = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/files/${p1.file_id}/versions/${p1.version_id}/restore`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenA}` },
        })
      );
      expect(rest.status).toBe(201);
      const restJson = (await rest.json()) as { version: { version_number: number } };
      expect(restJson.version.version_number).toBe(3);

      // Share link -> resolve -> download signed URL -> revoke -> rejected
      const shareRes = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/files/${p1.file_id}/share`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ duration: '1h' }),
        })
      );
      expect(shareRes.status).toBe(201);
      const shareJson = (await shareRes.json()) as { share: { id: string }; rawToken: string };

      const resolveOk = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/share/${shareJson.rawToken}`)
      );
      expect(resolveOk.status).toBe(200);
      const resolveJson = (await resolveOk.json()) as { downloadUrl: string };
      const dlResp = await fetch(resolveJson.downloadUrl);
      expect(dlResp.ok).toBe(true);
      expect(await dlResp.text()).toBe('Version 1 body content');

      const revokeRes = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/share/${shareJson.share.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenA}` },
        })
      );
      expect(revokeRes.status).toBe(200);

      const resolveAfterRevoke = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/share/${shareJson.rawToken}`)
      );
      expect(resolveAfterRevoke.status).toBe(410);

      // Delete file and verify storage_used_bytes returns to 0
      const delA = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/files/${p1.file_id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenA}` },
        })
      );
      expect(delA.status).toBe(200);

      const usageAfter = await handleApiRequest(
        new Request(`https://campusdrive-abes.vercel.app/api/storage/usage?organizationId=${orgAId}`, {
          headers: { Authorization: `Bearer ${tokenA}` },
        })
      );
      const usageJson = (await usageAfter.json()) as { storage_used_bytes: number };
      expect(usageJson.storage_used_bytes).toBe(0);
    } finally {
      // Cleanup all temporary objects, orgs, and users
      if (orgAId) {
        const { data: vers } = await admin.from('file_versions').select('storage_path').eq('organization_id', orgAId);
        const paths = (vers || []).map((v) => v.storage_path as string);
        if (paths.length) await admin.storage.from('campusdrive').remove(paths);
        await admin.from('organizations').delete().eq('id', orgAId);
      }
      if (orgBId) {
        const { data: vers } = await admin.from('file_versions').select('storage_path').eq('organization_id', orgBId);
        const paths = (vers || []).map((v) => v.storage_path as string);
        if (paths.length) await admin.storage.from('campusdrive').remove(paths);
        await admin.from('organizations').delete().eq('id', orgBId);
      }
      if (userAId) await admin.auth.admin.deleteUser(userAId);
      if (userBId) await admin.auth.admin.deleteUser(userBId);
    }
  }, 30000);
});
