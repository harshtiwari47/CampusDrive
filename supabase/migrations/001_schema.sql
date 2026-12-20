-- CampusDrive Migration 001: Normalized Multi-Tenant PostgreSQL Schema
-- Requires pgcrypto for gen_random_uuid()
create extension if not exists pgcrypto;

-- 1. Organizations (Tenants: ABES Clubs & Departments)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  org_type text not null check (org_type in ('club', 'department')),
  description text not null default '',
  status text not null default 'active' check (status in ('active', 'suspended')),
  storage_quota_bytes bigint not null default 524288000 check (storage_quota_bytes > 0),
  storage_used_bytes bigint not null default 0 check (storage_used_bytes >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_organizations_status on public.organizations(status);
create index if not exists idx_organizations_type on public.organizations(org_type);

-- 2. User Profiles (Synced with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  roll_number text,
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email on public.profiles(lower(email));

-- 3. Organization Memberships (Tenant-User Role Mapping)
create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('org_admin', 'member')),
  can_upload boolean not null default true,
  can_share boolean not null default true,
  invited_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index if not exists idx_org_members_org on public.organization_members(organization_id);
create index if not exists idx_org_members_user on public.organization_members(user_id);

-- 4. Folders (Hierarchical Tenant Folder Tree)
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  parent_id uuid references public.folders(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_folders_unique_child
  on public.folders(organization_id, parent_id, lower(name))
  where parent_id is not null;

create unique index if not exists idx_folders_unique_root
  on public.folders(organization_id, lower(name))
  where parent_id is null;

create index if not exists idx_folders_org_parent on public.folders(organization_id, parent_id);

-- 5. Files (Logical File Metadata — No Binary Data in DB)
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 255),
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  current_version_id uuid,
  current_version_number integer not null default 1 check (current_version_number >= 1),
  is_starred boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'ready')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_files_org_folder_status on public.files(organization_id, folder_id, status);
create index if not exists idx_files_org_updated on public.files(organization_id, updated_at desc);
create index if not exists idx_files_org_starred on public.files(organization_id, is_starred) where is_starred = true;
create index if not exists idx_files_name_search on public.files using gin (to_tsvector('english', name));

-- 6. File Versions (Immutable Version History + Object Storage Keys)
create table if not exists public.file_versions (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.files(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  size_bytes bigint not null check (size_bytes >= 0),
  storage_path text not null unique,
  mime_type text not null default 'application/octet-stream',
  status text not null default 'pending' check (status in ('pending', 'ready')),
  restored_from_version_id uuid references public.file_versions(id) on delete set null,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (file_id, version_number)
);

create index if not exists idx_file_versions_file on public.file_versions(file_id, version_number desc);
create index if not exists idx_file_versions_org on public.file_versions(organization_id);

-- Add deferred FK from files.current_version_id -> file_versions.id
alter table public.files
  drop constraint if exists fk_files_current_version;
alter table public.files
  add constraint fk_files_current_version
  foreign key (current_version_id) references public.file_versions(id) on delete set null;

-- 7. Expiring Share Links (Stores SHA-256 Token Hash Only)
create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.files(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  token_hash text not null unique,
  token_prefix text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  access_count integer not null default 0 check (access_count >= 0),
  last_accessed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_share_links_org on public.share_links(organization_id, created_at desc);
create index if not exists idx_share_links_file on public.share_links(file_id);
create index if not exists idx_share_links_hash on public.share_links(token_hash);

-- 8. Audit Logs (Security & Activity Trail)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_org_created on public.audit_logs(organization_id, created_at desc);
create index if not exists idx_audit_logs_actor on public.audit_logs(actor_id, created_at desc);

-- Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_organizations_updated_at on public.organizations;
create trigger trg_organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_folders_updated_at on public.folders;
create trigger trg_folders_updated_at
  before update on public.folders
  for each row execute function public.set_updated_at();

drop trigger if exists trg_files_updated_at on public.files;
create trigger trg_files_updated_at
  before update on public.files
  for each row execute function public.set_updated_at();

-- Auto-create public.profiles on Supabase Auth user signup
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, roll_number)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data->>'roll_number'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case
          when public.profiles.full_name = '' then excluded.full_name
          else public.profiles.full_name
        end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
