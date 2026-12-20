# Page B: How to Build and Deploy — CampusDrive

## 1. 48-Hour Development Plan

| Window | Milestone | Key Deliverables |
| --- | --- | --- |
| **Hours 0–6** | Architecture & Database Design | Finalize 8-table PostgreSQL schema (`001_schema.sql`), security-definer RLS policies (`002_rls_policies.sql`), private `campusdrive` Storage bucket + Storage RLS + `FOR UPDATE` quota RPCs (`003_storage_and_rpcs.sql`). |
| **Hours 6–14** | REST API & Quota Engine | Implement stateless Web `Request`/`Response` REST router (`server/router.ts`), Vercel Serverless adapter (`api/index.ts`), SHA-256 share token generator, and Supabase Service Role backend (`server/supabaseService.ts`). |
| **Hours 14–24** | Auth & Core Workspace UI | Build Vite + React + Tailwind v4 app shell, dark/light theme, Supabase Auth screens, Org Selection, Org Dashboard (MB/GB metrics), and File Explorer (grid/list views, drag-drop progress, folders, search/filter/sort). |
| **Hours 24–34** | Versioning, Shares, Analytics & Admin | Build File Details, Version History (download & non-destructive restore), Expiring Share Links + public `/share/:token` landing page, Members management, Storage Analytics, and Platform Admin console. |
| **Hours 34–42** | Automated Testing & Security Audit | Implement automated Vitest suite (`tests/campusdrive.test.ts`) verifying all 12 isolation, quota, concurrency, versioning, and share-link scenarios; verify `tsc --noEmit` and `vite build`. |
| **Hours 42–48** | Cloud Deployment & Documentation | Provision free-tier Supabase project, run SQL migrations, push to GitHub, deploy to Vercel Hobby with env vars, smoke-test live URL, and finalize `README.md` + Pages A/B/C. |

## 2. Approved Free Platforms

This project uses strictly free-tier plans from approved platforms:

- **Supabase** (Free Plan) — Auth, PostgreSQL database, RLS, and Object Storage.
- **Vercel** (Hobby Plan) — Frontend CDN hosting and Node.js Serverless REST Functions (`/api/*`).
- **GitHub** (Free Plan) — Source control and Vercel Git integration.

## 3. Verified Free-Tier Limits

Verified against current platform specifications:

| Platform | Resource | Free-Tier Limit | How CampusDrive Fits Safely |
| --- | --- | --- | --- |
| **Supabase Free** | Database Size | **500 MB** | Stores metadata only (no file binaries in PostgreSQL). |
| **Supabase Free** | Object Storage | **1 GB** | Demo quotas configured cleanly (e.g., 500 MB / 1 GB / 2 GB logical limits; actual uploads capped within 1 GB free pool). |
| **Supabase Free** | Max Single File Upload | **50 MB** | Enforced in `shared/validation.ts` (`MAX_FILE_SIZE_BYTES`) and bucket `file_size_limit = 52428800`. |
| **Supabase Free** | Auth MAUs | **50,000 / month** | More than sufficient for ABES clubs and departments. |
| **Supabase Free** | Bandwidth / Egress | **5 GB / month** | Short-lived 60s signed URLs minimize unauthorized hotlinking. |
| **Supabase Free** | Inactivity Policy | Pauses after **7 days** idle | Manual resume in Supabase Dashboard if paused (data preserved). |
| **Vercel Hobby** | Fast Data Transfer | **100 GB / month** | Lightweight Vite bundle (~110 KB gzipped JS) + direct-to-Supabase-Storage signed uploads. |
| **Vercel Hobby** | Serverless Invocations | **1,000,000 / month** | Consolidated single-function router (`api/index.ts`) minimizes cold starts. |
| **Vercel Hobby** | Function Payload Limit | **4.5 MB** request/response | Bypassed cleanly via signed upload/download URLs directly between browser and Supabase Storage. |

## 4. Zero-Cost Policy Rules

1. Never enter credit or debit card details on any cloud platform.
2. Never upgrade to paid tiers or enable pay-as-you-go billing.
3. Never use personal AWS, Google Cloud, or DigitalOcean accounts.
4. Keep `MAX_FILE_SIZE_BYTES = 50 MB` and monitor total Supabase Storage under `1 GB` on free projects.
5. Report any accidental charge to faculty immediately.

## 5. Deployment Architecture

```text
GitHub (main branch) ──▶ Vercel Auto-Build (npm run build + api/index.ts)
                              │
                              ├──▶ Static React SPA (Edge CDN)
                              └──▶ Stateless REST API (/api/* on Fluid Compute)
                                        │
                                        ├──▶ Supabase Auth (JWT validation)
                                        ├──▶ Supabase PostgreSQL (RLS + FOR UPDATE RPCs)
                                        └──▶ Supabase Storage (Private bucket: campusdrive)
```

## 6. Deployment Instructions

1. **Create Supabase Project (Free Tier)**:
   - Create a project in [Supabase Dashboard](https://supabase.com/dashboard) (no card required).
   - Open **SQL Editor** and run migrations in order:
     1. `supabase/migrations/001_schema.sql`
     2. `supabase/migrations/002_rls_policies.sql`
     3. `supabase/migrations/003_storage_and_rpcs.sql`
     4. `supabase/migrations/004_seed_demo.sql`
     5. `supabase/migrations/005_grants_and_rpc_hardening.sql`
     6. `supabase/migrations/006_fix_rpc_ambiguity.sql`
   - Copy **Project URL**, **anon public key**, and **service_role secret key** from **Settings → API**.
2. **Promote Initial Platform Admin**:
   - Sign up via the app (or create a user in Supabase Auth → Users).
   - Run in SQL Editor:
     ```sql
     update public.profiles
     set is_platform_admin = true
     where email = 'your-admin-email@abes.ac.in';
     ```
3. **Push to GitHub**:
   ```bash
   git add .
   git commit -m "Implement CampusDrive multi-tenant cloud vault"
   git push -u origin main
   ```
4. **Deploy to Vercel (Hobby Free Tier)**:
   - Import `harshtiwari47/CampusDrive` in Vercel.
   - Framework Preset: **Vite** (`Build Command`: `npm run build`, `Output Directory`: `dist`).
   - Add Environment Variables (Production & Preview):
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
     - `SUPABASE_URL`
     - `SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY` (Server-side only — **never** `VITE_*`)
     - `SUPABASE_STORAGE_BUCKET=campusdrive`
   - Deploy and verify `https://<your-vercel-domain>/api/health` returns `{"status":"ok"}`.
