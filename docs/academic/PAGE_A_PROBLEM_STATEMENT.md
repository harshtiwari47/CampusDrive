# Page A: Problem Statement — CampusDrive

## 1. Problem Description

ABES Engineering College clubs, technical chapters, and academic departments frequently share syllabi, lab manuals, event media, CAD schematics, and project archives using ad-hoc personal cloud drives or messaging groups. This creates fragmented ownership, accidental overwrites, lack of storage accountability, no version rollback, and permanently exposed public links.

**CampusDrive** solves this by delivering a **multi-tenant SaaS cloud file vault** where each club or department operates as an isolated tenant on shared cloud infrastructure—with independent membership roles, per-tenant storage quotas, immutable file versioning, expiring cryptographic share links, and PostgreSQL Row Level Security (RLS) + private Object Storage isolation.

## 2. Cloud Computing Concepts Tested

1. **Software as a Service (SaaS)**: Single deployed application serving multiple independent ABES organizations.
2. **Multi-Tenancy & Tenant Isolation**: Shared PostgreSQL and Object Storage infrastructure partitioned logically by `organization_id`, enforced in database RLS and storage RLS rather than UI-only filtering.
3. **Cloud Object Storage**: Decoupling binary object storage (`organizations/{organization_id}/files/{file_id}/{version_id}`) from relational metadata in PostgreSQL.
4. **Storage Quota & Concurrency Control**: Server-side atomic quota enforcement using PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) so concurrent uploads cannot exceed tenant limits.
5. **Immutable File Versioning**: Preserving prior binary objects and tracking version history, uploader attribution, and non-destructive version restoration.
6. **Zero-Trust Expiring Share Links**: 256-bit cryptographically random tokens stored exclusively as SHA-256 hashes, resolved to 60-second signed object URLs.
7. **Stateless REST Architecture**: JWT-authenticated REST endpoints (`/api/*`) with zero server-memory session dependency.

## 3. Personal Variant (Roll-Number Suffix)

> **Status: Awaiting Roll-Number Suffix & College Formula**
>
> Per academic guidelines, the personal-variant formula has **not** been fabricated or assumed. Please provide:
> 1. The **last two digits** of your roll number.
> 2. Your college's **official personal-variant mapping/formula**.
>
> Once provided, this section can be populated with your exact calculated variant and any variant-specific parameters.

## 4. Must-Have Features

- [x] Supabase Auth (Sign up, login, logout, session persistence, protected routes).
- [x] Role-based access control (`Platform Administrator`, `Organization Administrator`, `Organization Member`).
- [x] Multi-tenant organization dashboard displaying quota, used, and remaining storage in MB and GB.
- [x] Private Supabase Storage object vault with folder hierarchy, search, filtering, sorting, starred & recent views.
- [x] Concurrency-safe server-side storage quota validation (`FOR UPDATE` row locking).
- [x] Immutable file versioning (history, download previous versions, restore previous version; all versions count toward quota).
- [x] Expiring shareable links (`1h`, `24h`, `7d`, `30d`) with SHA-256 token hashing, revocation, and 60s signed download URLs.
- [x] Documented REST endpoints (`/api/organizations`, `/api/files`, `/api/files/:id/versions`, `/api/files/:id/share`, `/api/share/:token`, `/api/storage/usage`).
- [x] Normalized 8-table PostgreSQL schema with RLS policies and private storage policies.
- [x] Dark & light theme support, responsive UI, loading/empty/error states, and destructive action confirmations.

## 5. Bonus Features Implemented

- Atomic upload reservation & abort cleanup (`prepare_file_upload` → signed upload → `commit_file_version` / `abort_file_version`) bypassing Vercel's 4.5 MB serverless body limit while preventing quota bypass.
- Storage analytics separating active head-version bytes from historical version overhead, plus per-category distribution and largest-file ranking.
- Full database-backed `audit_logs` feed for uploads, version restores, share creations/revocations, member changes, and organization lifecycle actions.
- Granular per-member `can_upload` and `can_share` toggles controllable by Organization Admins.

## 6. Submission Requirements

1. Public GitHub repository URL (`https://github.com/harshtiwari47/CampusDrive.git`) containing frontend, backend, SQL migrations, RLS policies, tests, and documentation.
2. Live deployed Vercel URL connected to a free-tier Supabase project.
3. Comprehensive `README.md`, architecture diagram, API documentation, and Pages A, B, and C.
4. Verified passing test suite covering multi-tenant isolation, quotas, concurrency, versioning, and share links.
