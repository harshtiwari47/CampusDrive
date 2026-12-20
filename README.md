# CampusDrive — ABES Multi-Tenant Cloud File Vault

CampusDrive is a multi-tenant SaaS cloud file vault built for ABES Engineering College clubs and departments. Each club or department operates as an isolated tenant with independent member permissions, concurrency-safe storage quotas, immutable file versioning, expiring cryptographic share links, and PostgreSQL Row Level Security (RLS) backed by private cloud object storage.

---

## 1. Project Overview

CampusDrive demonstrates core cloud computing principles through real implementation on free-tier cloud infrastructure (Supabase + Vercel + GitHub). Instead of storing binaries in a relational database or relying on frontend-only filtering, CampusDrive separates relational metadata (PostgreSQL) from binary object storage (Supabase Storage) and enforces tenant boundaries at the database, storage, and REST API layers.

## 2. Problem Statement

College clubs and academic departments often share documents and media through fragmented personal drives and chat groups, causing broken access control, accidental overwrites, untracked storage consumption, and permanent unrevokable links. CampusDrive centralizes file management into isolated organizational vaults with auditable version history, strict quotas, and expiring share links.

## 3. Cloud Concepts Demonstrated

- **SaaS (Software as a Service)**: Single deployed web application serving multiple ABES clubs and departments.
- **Multi-Tenancy**: Shared PostgreSQL and Object Storage partitioned logically by `organization_id`, isolated with PostgreSQL RLS and Storage RLS.
- **Cloud Object Storage**: Actual file binaries stored in a private Supabase Storage bucket under `organizations/{organization_id}/files/{file_id}/{version_id}`.
- **REST Services**: Documented HTTP endpoints (`/api/*`) served via Vercel Node.js Functions (Fluid Compute).
- **Stateless Application Architecture**: Zero server-memory sessions or local filesystem writes; every API call authenticates via Bearer JWT and persists state in PostgreSQL and Object Storage.
- **Atomic Quota & Concurrency Control**: Row-level `FOR UPDATE` locking in PostgreSQL RPCs prevents parallel uploads from bypassing tenant quotas.

## 4. Technology Stack

**Frontend**
- React 19 + TypeScript + Vite
- Tailwind CSS v4 (Light & Dark theme)
- React Router v7
- Lucide React icons

**Backend & Cloud Infrastructure**
- Supabase Auth (Email/password authentication, JWT sessions)
- Supabase PostgreSQL (8-table normalized schema, RLS policies, transactional RPCs)
- Supabase Storage (Private `campusdrive` bucket, signed upload & 60s signed download URLs)
- Vercel Node.js Functions (`api/index.ts`) + Edge CDN
- GitHub (`https://github.com/harshtiwari47/CampusDrive.git`)

## 5. Architecture Diagram

```text
User → React Frontend (Vercel) → Supabase Auth (JWT) → REST API (/api/*) → PostgreSQL (RLS + RPCs) & Supabase Storage
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full Mermaid diagram and component responsibilities.

## 6. Database Schema

Migrations are located in `supabase/migrations/`:
- `001_schema.sql`: Normalized tables (`organizations`, `profiles`, `organization_members`, `folders`, `files`, `file_versions`, `share_links`, `audit_logs`), indexes, constraints, and `on_auth_user_created` trigger.
- `002_rls_policies.sql`: `SECURITY DEFINER` helper functions and strict RLS policies across all 8 tables.
- `003_storage_and_rpcs.sql`: Private `campusdrive` storage bucket (`50 MB` limit), `storage.objects` tenant isolation policies, and `FOR UPDATE` atomic quota RPCs (`prepare_file_upload`, `prepare_version_upload`, `commit_file_version`, `abort_file_version`, `restore_file_version_record`, `delete_file_with_usage_update`).
- `004_seed_demo.sql`: Idempotent ABES demo clubs & departments (`CSE Department`, `ABES ACM Student Chapter`, `ABES Robotics & IoT Club`, `Training & Placement Cell`).
- `005_grants_and_rpc_hardening.sql`: Explicit role grants for `service_role` and `authenticated`, plus `REVOKE EXECUTE` on privileged `SECURITY DEFINER` quota RPCs from `public`/`anon`/`authenticated`.
- `006_fix_rpc_ambiguity.sql`: Resolves `file_id` output-variable ambiguity in `commit_file_version` (`#variable_conflict use_column` + table aliases).

## 7. Core Features

1. **Authentication & RBAC**: Sign up, login, logout, persistent sessions, protected routes, and three roles (`Platform Administrator`, `Organization Administrator`, `Organization Member`).
2. **Organization Dashboard**: Live quota, used, and remaining storage in MB and GB, file/version/member counts, recent uploads, and category breakdown.
3. **Cloud File Explorer**: Grid & list views, nested folders, drag-and-drop uploads with real progress, search, type filter, sorting (name/size/date), starred & recent views, and 60s signed downloads.
4. **Concurrency-Safe Storage Quotas**: `FOR UPDATE` row locking reserves quota atomically before upload; deletes and aborted uploads reclaim bytes. All versions count toward storage consumption.
5. **Immutable File Versioning**: Every version is stored as an independent object (`organizations/{org_id}/files/{file_id}/{version_id}`). Users can view history, download any prior version, and restore older versions non-destructively.
6. **Expiring Share Links**: Generate `1h`, `24h`, `7d`, or `30d` links using 256-bit random tokens (SHA-256 hashed in DB), revoke active links, and serve public downloads at `/share/:token` via 60s signed URLs.
7. **Storage Analytics & Platform Admin**: Active vs historical version overhead, audit logs, and Platform Admin controls to create organizations, adjust quotas, and suspend/activate tenants.

## 8. API Documentation

Full endpoint specifications (authentication, request payloads, responses, and error codes) are documented in [docs/API.md](docs/API.md).

## 9. Security Implementation

- `SUPABASE_SERVICE_ROLE_KEY` is strictly server-side (never prefixed with `VITE_`).
- Tenant isolation is enforced at three layers: REST API membership validation, PostgreSQL RLS, and Supabase Storage `storage.objects` RLS.
- Executable file extensions (`.exe`, `.bat`, `.ps1`, etc.) and files over `50 MB` are rejected.
- Share links store only `token_hash` (SHA-256), never raw tokens, and issue 60-second signed storage URLs instead of public bucket URLs.

## 10. Free-Tier Infrastructure Details

| Service | Tier | Verified Limits |
| --- | --- | --- |
| **Supabase** | Free ($0) | 500 MB database, 1 GB file storage, 50 MB max file size, 50,000 MAUs, 5 GB bandwidth/mo (pauses after 7 days idle) |
| **Vercel** | Hobby ($0) | 100 GB Fast Data Transfer/mo, 1M function invocations/mo, 4.5 MB function payload limit (bypassed via signed storage URLs) |
| **GitHub** | Free ($0) | Unlimited public/private repositories |

## 11. Local Setup Instructions

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY

# 3. Apply SQL migrations in Supabase SQL Editor (001 through 004)

# 4. Run frontend (Vite :5173) + local REST API (:3001)
npm run dev
```

## 12. Deployment Instructions

See [docs/academic/PAGE_B_HOW_TO_BUILD_AND_DEPLOY.md](docs/academic/PAGE_B_HOW_TO_BUILD_AND_DEPLOY.md) for step-by-step Supabase + GitHub + Vercel Hobby deployment instructions.

- **GitHub Repository**: `https://github.com/harshtiwari47/CampusDrive.git`
- **Live Vercel URL**: `https://campusdrive-abes.vercel.app` *(connected to Supabase Auth, PostgreSQL RLS, and Private Object Storage).*

## 13. Testing Instructions

```bash
npm run typecheck
npm run build
npm test
```

`tests/campusdrive.test.ts` includes 11 automated Vitest suites verifying cross-tenant access denial, metadata isolation, quota enforcement, concurrent upload serialization, version preservation & restoration, share link hashing/expiry/revocation, RBAC enforcement, validation rules, and SQL migration RLS/storage assertions.

## 14. Academic Documentation

- **Page A — Problem Statement**: [docs/academic/PAGE_A_PROBLEM_STATEMENT.md](docs/academic/PAGE_A_PROBLEM_STATEMENT.md)
- **Page B — How to Build and Deploy**: [docs/academic/PAGE_B_HOW_TO_BUILD_AND_DEPLOY.md](docs/academic/PAGE_B_HOW_TO_BUILD_AND_DEPLOY.md)
- **Page C — Submission and Evaluation**: [docs/academic/PAGE_C_SUBMISSION_AND_EVALUATION.md](docs/academic/PAGE_C_SUBMISSION_AND_EVALUATION.md)

## 15. Limitations & Future Improvements

- **Supabase Free Storage Cap (1 GB)**: Demo quotas demonstrate multi-tenant quota enforcement; production college rollout across dozens of large clubs would require a larger object storage tier.
- **In-Browser Previews**: Currently renders image previews inline and downloads documents/PDFs/archives via signed URLs; future work can add sandboxed PDF/text previews and chunked resumable uploads (TUS).
- **Live Screenshots & Roll-Number Personal Variant**: Pending live Supabase/Vercel provisioning and roll-number variant formula input.
