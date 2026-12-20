-- CampusDrive Migration 002: Row Level Security (RLS) Policies for Strict Multi-Tenant Isolation

-- Security-definer helper functions (avoid RLS recursion & keep search_path locked)
create or replace function public.is_platform_admin(p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_uid and is_platform_admin = true
  );
$$;

create or replace function public.is_org_member(p_org_id uuid, p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = p_org_id and user_id = p_uid
  );
$$;

create or replace function public.is_org_admin(p_org_id uuid, p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = p_org_id
      and user_id = p_uid
      and role = 'org_admin'
  );
$$;

create or replace function public.can_org_upload(p_org_id uuid, p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = p_org_id
      and user_id = p_uid
      and (role = 'org_admin' or can_upload = true)
  );
$$;

create or replace function public.can_org_share(p_org_id uuid, p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = p_org_id
      and user_id = p_uid
      and (role = 'org_admin' or can_share = true)
  );
$$;

create or replace function public.is_org_active(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organizations
    where id = p_org_id and status = 'active'
  );
$$;

-- Enable RLS on all tenant-sensitive tables
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_members enable row level security;
alter table public.folders enable row level security;
alter table public.files enable row level security;
alter table public.file_versions enable row level security;
alter table public.share_links enable row level security;
alter table public.audit_logs enable row level security;

-- ============================================================================
-- ORGANIZATIONS POLICIES
-- ============================================================================
drop policy if exists "orgs_select_member_or_platform_admin" on public.organizations;
create policy "orgs_select_member_or_platform_admin"
  on public.organizations for select
  using (public.is_org_member(id) or public.is_platform_admin());

drop policy if exists "orgs_insert_platform_admin_only" on public.organizations;
create policy "orgs_insert_platform_admin_only"
  on public.organizations for insert
  with check (public.is_platform_admin());

drop policy if exists "orgs_update_platform_admin_only" on public.organizations;
create policy "orgs_update_platform_admin_only"
  on public.organizations for update
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

drop policy if exists "orgs_delete_platform_admin_only" on public.organizations;
create policy "orgs_delete_platform_admin_only"
  on public.organizations for delete
  using (public.is_platform_admin());

-- ============================================================================
-- PROFILES POLICIES
-- ============================================================================
drop policy if exists "profiles_select_self_comember_or_admin" on public.profiles;
create policy "profiles_select_self_comember_or_admin"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.is_platform_admin()
    or exists (
      select 1
      from public.organization_members om1
      join public.organization_members om2 on om1.organization_id = om2.organization_id
      where om1.user_id = auth.uid() and om2.user_id = profiles.id
    )
  );

drop policy if exists "profiles_update_self_without_privilege_escalation" on public.profiles;
create policy "profiles_update_self_without_privilege_escalation"
  on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and is_platform_admin = (select p.is_platform_admin from public.profiles p where p.id = auth.uid())
  );

-- ============================================================================
-- ORGANIZATION MEMBERS POLICIES
-- ============================================================================
drop policy if exists "members_select_same_org_or_platform_admin" on public.organization_members;
create policy "members_select_same_org_or_platform_admin"
  on public.organization_members for select
  using (public.is_org_member(organization_id) or public.is_platform_admin());

drop policy if exists "members_insert_org_admin_or_platform_admin" on public.organization_members;
create policy "members_insert_org_admin_or_platform_admin"
  on public.organization_members for insert
  with check (public.is_org_admin(organization_id) or public.is_platform_admin());

drop policy if exists "members_update_org_admin_or_platform_admin" on public.organization_members;
create policy "members_update_org_admin_or_platform_admin"
  on public.organization_members for update
  using (public.is_org_admin(organization_id) or public.is_platform_admin())
  with check (public.is_org_admin(organization_id) or public.is_platform_admin());

drop policy if exists "members_delete_org_admin_or_platform_admin" on public.organization_members;
create policy "members_delete_org_admin_or_platform_admin"
  on public.organization_members for delete
  using (public.is_org_admin(organization_id) or public.is_platform_admin());

-- ============================================================================
-- FOLDERS POLICIES (Strict Tenant Isolation)
-- ============================================================================
drop policy if exists "folders_select_org_member" on public.folders;
create policy "folders_select_org_member"
  on public.folders for select
  using (public.is_org_member(organization_id));

drop policy if exists "folders_insert_org_uploader" on public.folders;
create policy "folders_insert_org_uploader"
  on public.folders for insert
  with check (public.can_org_upload(organization_id) and public.is_org_active(organization_id));

drop policy if exists "folders_update_org_admin" on public.folders;
create policy "folders_update_org_admin"
  on public.folders for update
  using (public.is_org_admin(organization_id) and public.is_org_active(organization_id))
  with check (public.is_org_admin(organization_id) and public.is_org_active(organization_id));

drop policy if exists "folders_delete_org_admin" on public.folders;
create policy "folders_delete_org_admin"
  on public.folders for delete
  using (public.is_org_admin(organization_id) and public.is_org_active(organization_id));

-- ============================================================================
-- FILES POLICIES (Strict Tenant Isolation)
-- ============================================================================
drop policy if exists "files_select_org_member" on public.files;
create policy "files_select_org_member"
  on public.files for select
  using (public.is_org_member(organization_id));

drop policy if exists "files_insert_org_uploader" on public.files;
create policy "files_insert_org_uploader"
  on public.files for insert
  with check (public.can_org_upload(organization_id) and public.is_org_active(organization_id));

drop policy if exists "files_update_org_admin" on public.files;
create policy "files_update_org_admin"
  on public.files for update
  using (public.is_org_admin(organization_id) and public.is_org_active(organization_id))
  with check (public.is_org_admin(organization_id) and public.is_org_active(organization_id));

drop policy if exists "files_delete_org_admin" on public.files;
create policy "files_delete_org_admin"
  on public.files for delete
  using (public.is_org_admin(organization_id) and public.is_org_active(organization_id));

-- ============================================================================
-- FILE VERSIONS POLICIES (Immutable — No Public Update/Delete Bypass)
-- ============================================================================
drop policy if exists "versions_select_org_member" on public.file_versions;
create policy "versions_select_org_member"
  on public.file_versions for select
  using (public.is_org_member(organization_id));

drop policy if exists "versions_insert_org_uploader" on public.file_versions;
create policy "versions_insert_org_uploader"
  on public.file_versions for insert
  with check (public.can_org_upload(organization_id) and public.is_org_active(organization_id));

-- ============================================================================
-- SHARE LINKS POLICIES (Strict Tenant Isolation)
-- ============================================================================
drop policy if exists "shares_select_org_member" on public.share_links;
create policy "shares_select_org_member"
  on public.share_links for select
  using (public.is_org_member(organization_id));

drop policy if exists "shares_insert_org_sharer" on public.share_links;
create policy "shares_insert_org_sharer"
  on public.share_links for insert
  with check (public.can_org_share(organization_id) and public.is_org_active(organization_id));

drop policy if exists "shares_update_creator_or_org_admin" on public.share_links;
create policy "shares_update_creator_or_org_admin"
  on public.share_links for update
  using (
    (created_by = auth.uid() or public.is_org_admin(organization_id))
    and public.is_org_member(organization_id)
  )
  with check (public.is_org_member(organization_id));

drop policy if exists "shares_delete_creator_or_org_admin" on public.share_links;
create policy "shares_delete_creator_or_org_admin"
  on public.share_links for delete
  using (
    (created_by = auth.uid() or public.is_org_admin(organization_id))
    and public.is_org_member(organization_id)
  );

-- ============================================================================
-- AUDIT LOGS POLICIES
-- ============================================================================
drop policy if exists "audit_select_org_admin_or_platform_admin" on public.audit_logs;
create policy "audit_select_org_admin_or_platform_admin"
  on public.audit_logs for select
  using (
    public.is_platform_admin()
    or (organization_id is not null and public.is_org_admin(organization_id))
  );
