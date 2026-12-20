# Page C: Submission and Evaluation — CampusDrive

## 1. Submission Form Fields

| Field | Value / Notes |
| --- | --- |
| **Project Title** | CampusDrive — Multi-Tenant Cloud Vault for ABES Clubs & Departments |
| **Student Name & Roll Number** | Harsh Tiwari (Update with official roll number) |
| **GitHub Repository URL** | `https://github.com/harshtiwari47/CampusDrive.git` |
| **Live Deployment URL (Vercel)** | `[Deploy to Vercel and paste live URL here]` |
| **Backend Provider** | Supabase (Free Tier: Auth + PostgreSQL + RLS + Private Storage) |
| **Frontend Stack** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Lucide Icons |
| **Personal Variant ID** | `[Pending roll-number suffix & formula — see Page A]` |

## 2. README Template Checklist

- [x] Project Overview & Problem Statement
- [x] Cloud Concepts Demonstrated (SaaS, Multi-Tenancy, Object Storage, REST, Statelessness)
- [x] Technology Stack & Architecture Diagram
- [x] Normalized PostgreSQL Database Schema (8 tables) & RLS Policies
- [x] Feature Descriptions (Auth, Dashboard, Explorer, Quotas, Versioning, Share Links, Search)
- [x] REST API Documentation (`/api/*`)
- [x] Security Implementation & Key Management
- [x] Verified Free-Tier Infrastructure Limits
- [x] Local Setup, Deployment & Testing Instructions
- [ ] Live Screenshots (capture after connecting live Supabase & Vercel URL)

## 3. Evaluation Marking Rubric (Reference Guide)

| Criterion | Weight | Key Verification Points |
| --- | --- | --- |
| **Multi-Tenancy & RLS Isolation** | 25% | Org A cannot read/write Org B files, metadata, members, or Storage paths (tested at DB & API layers). |
| **Cloud Storage & Versioning** | 20% | Real Supabase Storage objects (`organizations/{org_id}/files/{file_id}/{version_id}`), non-destructive versions, restore works. |
| **Quota & Concurrency Control** | 15% | Accurate MB/GB usage calculation, upload rejection above quota, `FOR UPDATE` row locking prevents race conditions, delete reclaims bytes. |
| **Expiring Share Links & Security** | 15% | 256-bit random tokens, SHA-256 hash stored, expiration/revocation enforced, 60s signed URLs, no service-role key in frontend. |
| **UI/UX & Functional Completeness** | 15% | All 10 screens functional, grid/list views, dark/light theme, real data, loading/empty/error states, confirmation modals. |
| **Documentation, Tests & Viva** | 10% | Automated tests passing, clean README, API/architecture docs, Pages A/B/C, accurate viva defense. |

## 4. Viva Preparation Questions & Answers

1. **How does CampusDrive enforce multi-tenancy beyond frontend filtering?**
   - Every tenant-owned table includes `organization_id` and has PostgreSQL Row Level Security (`ENABLE ROW LEVEL SECURITY`) checking `public.is_org_member(organization_id)`. Additionally, `storage.objects` RLS checks `(storage.foldername(name))[2]::uuid`, and the REST API verifies JWT + membership on every request.
2. **How do you prevent two simultaneous uploads from bypassing an organization's storage quota?**
   - `prepare_file_upload` and `prepare_version_upload` execute `SELECT ... FROM public.organizations WHERE id = p_org_id FOR UPDATE`, acquiring a row-level exclusive lock in PostgreSQL so concurrent requests serialize, verify `storage_used_bytes + size_bytes <= storage_quota_bytes`, and atomically reserve the bytes before issuing a signed upload URL.
3. **Why use signed upload/download URLs instead of proxying binaries through Vercel Functions?**
   - Vercel Functions limit request/response bodies to 4.5 MB, whereas Supabase Free Storage supports up to 50 MB per object. Signed URLs allow direct browser-to-storage transfer with progress tracking while keeping the bucket private (`public = false`) and keeping quota/auth control on the server.
4. **How are share links secured against database leaks or guessing?**
   - Tokens use 32 cryptographically random bytes (`256` bits of entropy). Only the SHA-256 hash (`token_hash`) is persisted in `share_links`. On access, the server hashes the incoming token, checks `revoked_at` and `expires_at`, and issues a 60-second signed download URL.
5. **Do previous file versions count toward storage quota? Why?**
   - Yes. Every version creates an independent immutable object in Supabase Storage (`organizations/{org_id}/files/{file_id}/{version_id}`), consuming real cloud storage, so `organizations.storage_used_bytes` sums all versions and reclaims all version bytes when the file is deleted.
6. **What makes this backend stateless?**
   - No local disk uploads and no in-memory session maps. Every request carries a Supabase JWT verified statelessly, and all state lives in Supabase PostgreSQL and Supabase Storage.

## 5. Academic Penalties to Avoid

- Using paid cloud services or enabling billing on any platform.
- Exposing `SUPABASE_SERVICE_ROLE_KEY` in client-side code (`VITE_*`).
- Trusting client-supplied `organization_id` without server-side & RLS membership verification.
- Leaving static/mocked dashboard counters or non-functional buttons.
- Plagiarizing documentation or fabricating deployment URLs/test outputs.

## 6. Submission Timeline

- **Milestone 1**: Schema, RLS, and core API verified locally.
- **Milestone 2**: All 10 UI screens integrated and automated tests passing.
- **Milestone 3**: Supabase project configured, pushed to GitHub, deployed on Vercel Hobby, and end-to-end live verification completed prior to final viva.
