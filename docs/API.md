# CampusDrive REST API Reference

Base URL: `/api` (served by `api/index.ts` on Vercel and `server/dev-api.ts` on `http://localhost:3001` in development).

## Authentication & Error Format

- Authenticated endpoints require `Authorization: Bearer <supabase_access_token>`.
- `GET /api/health` and `GET /api/share/:token` are public.
- Errors follow a consistent JSON envelope:

```json
{
  "error": {
    "code": "QUOTA_EXCEEDED",
    "message": "Human-readable explanation"
  }
}
```

---

## 1. Organizations & Members

### `GET /api/organizations`
- **Auth**: Required (any authenticated user).
- **Purpose**: Lists organizations the caller belongs to (or all organizations for Platform Admins).
- **Response (`200`)**: `{ "organizations": OrganizationMembership[] }`

### `POST /api/organizations`
- **Auth**: Platform Admin only (`403` otherwise).
- **Request**:
  ```json
  {
    "name": "Data Science Club",
    "orgType": "club",
    "storageQuotaBytes": 524288000,
    "description": "Club vault",
    "adminEmail": "lead@abes.ac.in"
  }
  ```
- **Response (`201`)**: `{ "organization": Organization }`

### `PATCH /api/organizations/:id`
- **Auth**: Org Admin (`name`, `description`) or Platform Admin (`status`, `storageQuotaBytes`, `name`, `description`).
- **Response (`200`)**: `{ "organization": Organization }`

### `GET /api/organizations/:id/members`
- **Auth**: Org Member or Platform Admin.
- **Response (`200`)**: `{ "members": MemberRecord[] }`

### `POST /api/organizations/:id/members`
- **Auth**: Org Admin or Platform Admin.
- **Request**: `{ "email": "student@abes.ac.in", "role": "member", "canUpload": true, "canShare": true }`
- **Response (`201`)**: `{ "member": MemberRecord }`

### `PATCH /api/organizations/:id/members/:memberId` & `DELETE /api/organizations/:id/members/:memberId`
- **Auth**: Org Admin or Platform Admin (blocks demoting/removing the last Org Admin).

---

## 2. Files & Folders

### `GET /api/folders?organizationId=<uuid>&parentId=<uuid|null>`
- **Auth**: Org Member.
- **Response (`200`)**: `{ "folders": Folder[] }`

### `POST /api/folders`
- **Auth**: Org Member with upload permission (`can_upload` or `org_admin`).
- **Request**: `{ "organizationId": "uuid", "parentId": null, "name": "Lab Manuals" }`
- **Response (`201`)**: `{ "folder": Folder }`

### `GET /api/files`
- **Auth**: Org Member.
- **Query Params**: `organizationId` (required), `folderId`, `search`, `category` (`all|document|image|archive|media|code|other`), `sort` (`name|size|date`), `order` (`asc|desc`), `starred` (`true`), `recent` (`true`).
- **Response (`200`)**: `{ "files": FileItem[] }`

### `POST /api/files`
- **Auth**: Org Member with upload permission on an `active` organization.
- **Purpose**: Validates file name/type/size, acquires row-level `FOR UPDATE` lock on the organization, checks quota, reserves `storage_used_bytes`, creates `pending` file & `v1` records, and returns a short-lived signed upload URL.
- **Request**:
  ```json
  {
    "organizationId": "uuid",
    "folderId": null,
    "name": "syllabus.pdf",
    "mimeType": "application/pdf",
    "sizeBytes": 1048576
  }
  ```
- **Response (`201`)**:
  ```json
  {
    "file_id": "uuid",
    "version_id": "uuid",
    "version_number": 1,
    "storage_path": "organizations/{orgId}/files/{fileId}/{versionId}",
    "signed_upload_url": "https://...",
    "upload_token": "...",
    "storage_used_bytes": 1048576,
    "storage_quota_bytes": 524288000
  }
  ```
- **Errors**: `400 VALIDATION_ERROR`, `403 FORBIDDEN / ORG_SUSPENDED`, `413 QUOTA_EXCEEDED`.

### `GET /api/files/:id`, `PATCH /api/files/:id`, `DELETE /api/files/:id`
- **Auth**: Org Member (`GET`, `PATCH` star), File Owner or Org Admin (`PATCH` rename/move, `DELETE`).
- **`DELETE` Response (`200`)**: `{ "deleted": true, "reclaimedBytes": 1048576 }` (removes all version objects from Supabase Storage and decrements `storage_used_bytes`).

### `GET /api/files/:id/download`
- **Auth**: Org Member.
- **Response (`200`)**: `{ "url": "https://...", "fileName": "syllabus.pdf", "expiresInSeconds": 60 }`

---

## 3. File Versioning

### `GET /api/files/:id/versions`
- **Auth**: Org Member.
- **Response (`200`)**: `{ "versions": FileVersion[] }`

### `POST /api/files/:id/versions`
- **Auth**: Org Member with upload permission.
- **Purpose**: Atomically checks quota with `FOR UPDATE`, reserves bytes, allocates `version_number = max + 1`, and returns a signed upload URL for a brand-new storage object.
- **Request**: `{ "mimeType": "application/pdf", "sizeBytes": 204800 }`
- **Response (`201`)**: `UploadPreparationResponse`

### `POST /api/files/:id/versions/:versionId/commit`
- **Auth**: Uploader or Org Admin.
- **Purpose**: Verifies the binary object exists in Supabase Storage, adjusts actual byte size if needed, promotes version to `ready`, and updates `files.current_version_id`.

### `POST /api/files/:id/versions/:versionId/abort`
- **Auth**: Uploader or Org Admin.
- **Purpose**: Reclaims reserved quota if client upload fails or is cancelled before commit.

### `POST /api/files/:id/versions/:versionId/restore`
- **Auth**: Org Member with upload permission.
- **Purpose**: Reserves quota for a non-destructive copy of the older version's storage object, copies it to a new immutable path, and activates it as `v(N+1)`.
- **Response (`201`)**: `{ "version": FileVersion }`

### `GET /api/files/:id/versions/:versionId/download`
- **Auth**: Org Member.
- **Response (`200`)**: `{ "url": "https://...", "fileName": "...", "versionNumber": 1, "expiresInSeconds": 60 }`

---

## 4. Expiring Share Links

### `POST /api/files/:id/share`
- **Auth**: Org Member with `can_share` or Org Admin.
- **Request**: `{ "duration": "1h" | "24h" | "7d" | "30d" }`
- **Response (`201`)**:
  ```json
  {
    "share": { "id": "uuid", "token_prefix": "ab12cd34", "expires_at": "..." },
    "rawToken": "<256-bit base64url token>",
    "shareUrl": "https://your-app.vercel.app/share/<rawToken>"
  }
  ```

### `GET /api/share/:token`
- **Auth**: Public (no JWT required).
- **Purpose**: Hashes `:token` with SHA-256, checks `share_links` for existence, non-revocation, and non-expiration, verifies organization is `active`, increments `access_count`, and issues a 60-second signed download URL.
- **Responses**: `200` (file metadata + signed URL), `404 SHARE_NOT_FOUND`, `410 SHARE_EXPIRED / SHARE_REVOKED`, `403 ORG_SUSPENDED`.

### `DELETE /api/share/:id`
- **Auth**: Link creator or Org Admin.
- **Purpose**: Sets `revoked_at = now()`.

---

## 5. Storage Usage, Analytics & Platform Stats

### `GET /api/storage/usage?organizationId=<uuid>`
- **Auth**: Org Member or Platform Admin.
- **Response (`200`)**: `StorageUsageSummary` (quota, used, and remaining in bytes, MB, and GB, plus category breakdown and recent files).

### `GET /api/analytics?organizationId=<uuid>`
- **Auth**: Org Member or Platform Admin.
- **Response (`200`)**: `AnalyticsResponse` (active vs historical version storage overhead, largest files, audit logs).

### `GET /api/admin/stats`
- **Auth**: Platform Admin only (`403` otherwise).
- **Response (`200`)**: `PlatformStatsResponse`.
