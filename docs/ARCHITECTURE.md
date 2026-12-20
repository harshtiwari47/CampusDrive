# CampusDrive Cloud Architecture

## 1. High-Level System Architecture

```mermaid
flowchart LR
  User["User (Browser / Student / Admin)"] --> Frontend["React + TypeScript + Vite Frontend (Vercel Static CDN)"]
  Frontend --> Auth["Supabase Auth (JWT Sessions)"]
  Frontend --> API["Stateless REST API (Vercel Node.js Fluid Compute /api/index.ts)"]
  API --> Auth
  API --> Postgres["Supabase PostgreSQL (Relational Metadata, RLS, FOR UPDATE Quota RPCs)"]
  API --> Storage["Supabase Object Storage (Private Bucket: campusdrive)"]
  Frontend -- "Signed Upload / Signed Download URL (60s TTL)" --> Storage
```

### Text Diagram

```text
User → React Frontend → Supabase Authentication → Backend/API → PostgreSQL and Object Storage
```

## 2. Component Responsibilities

1. **User (Client Browser)**
   - Interacts with the responsive React SPA across 10 core screens plus the public `/share/:token` route.
   - Uploads files directly to Supabase Storage using short-lived signed upload URLs (`PUT`) with real XHR progress tracking, preventing large binaries from saturating serverless request limits (Vercel's 4.5 MB request body limit).

2. **React Frontend (Vercel Edge CDN)**
   - Built with React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, and Lucide icons.
   - Uses only public keys (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). Never holds `SUPABASE_SERVICE_ROLE_KEY`.
   - Persists sessions via Supabase Auth JS client and passes `Authorization: Bearer <access_token>` to `/api/*` endpoints.

3. **Supabase Authentication**
   - Manages user registration, login, password hashing, session refresh, and JWT issuance.
   - Automatically triggers `public.handle_new_auth_user()` on signup to provision a row in `public.profiles`.

4. **Stateless Backend REST API (`/api/index.ts` → `server/router.ts`)**
   - Runs on Vercel Node.js Functions (Fluid Compute) with zero in-memory session state.
   - Validates every caller's JWT via `supabaseAdmin.auth.getUser(token)` and checks organization membership/role before executing privileged operations.
   - Generates cryptographically secure 256-bit share tokens (`crypto.randomBytes(32)`), persists only SHA-256 token hashes (`token_hash`), issues 60-second signed storage URLs, and verifies uploaded objects in Storage before committing quota records.

5. **Supabase PostgreSQL (Database + RLS + Atomic RPCs)**
   - Stores normalized multi-tenant metadata across 8 tables: `organizations`, `profiles`, `organization_members`, `folders`, `files`, `file_versions`, `share_links`, and `audit_logs`.
   - Enforces tenant isolation at the database layer via Row Level Security (RLS) policies and `SECURITY DEFINER` membership helper functions.
   - Prevents concurrent quota bypass using `SELECT ... FROM organizations WHERE id = p_org_id FOR UPDATE` inside transactional PostgreSQL RPCs (`prepare_file_upload`, `prepare_version_upload`, `commit_file_version`, `abort_file_version`, `restore_file_version_record`, `delete_file_with_usage_update`).

6. **Supabase Object Storage (`campusdrive` private bucket)**
   - Stores actual file binaries in strictly tenant-isolated paths:
     `organizations/{organization_id}/files/{file_id}/{version_id}`
   - Configured with `public = false` and `file_size_limit = 52428800` (50 MB free-tier limit).
   - Protected by `storage.objects` RLS policies extracting `organization_id` from `(storage.foldername(name))[2]::uuid`.

## 3. Cloud Concepts Demonstrated

| Concept | Implementation in CampusDrive |
| --- | --- |
| **SaaS** | Single deployed web app and shared database/storage infrastructure serving multiple ABES clubs & departments. |
| **Multi-Tenancy** | Logical tenant isolation keyed by `organization_id` enforced in PostgreSQL RLS, Storage RLS, and API guards. |
| **Object Storage** | Binary blobs live exclusively in Supabase Storage; PostgreSQL stores only relational metadata and object paths. |
| **REST Services** | Resource-oriented HTTP endpoints (`/api/organizations`, `/api/files`, `/api/files/:id/versions`, `/api/share/:token`, `/api/storage/usage`). |
| **Stateless Design** | No server memory sessions or local disk writes; all auth uses Bearer JWTs and state lives in PostgreSQL + Object Storage. |
| **Quota & Concurrency Control** | Row-level pessimistic locking (`FOR UPDATE`) serializes quota checks per tenant so parallel uploads cannot overshoot allocated storage. |
