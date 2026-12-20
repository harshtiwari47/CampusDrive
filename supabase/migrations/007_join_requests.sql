-- CampusDrive Migration 007: Organization Join Requests & Safe Discovery Directory
-- Allows students to apply to clubs/departments and org/platform admins to approve or reject.
-- Safe and idempotent to run on an existing CampusDrive database.

create table if not exists public.join_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null default '' check (char_length(message) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text not null default '' check (char_length(review_note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index if not exists idx_join_requests_org_status
  on public.join_requests(organization_id, status, created_at desc);

create index if not exists idx_join_requests_user
  on public.join_requests(user_id, created_at desc);

drop trigger if exists trg_join_requests_updated_at on public.join_requests;
create trigger trg_join_requests_updated_at
  before update on public.join_requests
  for each row execute function public.set_updated_at();

alter table public.join_requests enable row level security;

-- Applicants see their own requests; org admins see requests for their org; platform admins see all.
drop policy if exists "join_requests_select_self_or_admin" on public.join_requests;
create policy "join_requests_select_self_or_admin"
  on public.join_requests for select
  using (
    user_id = auth.uid()
    or public.is_org_admin(organization_id)
    or public.is_platform_admin()
  );

-- Authenticated users may only apply for themselves to an active organization they are not already in.
drop policy if exists "join_requests_insert_self_pending" on public.join_requests;
create policy "join_requests_insert_self_pending"
  on public.join_requests for insert
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and public.is_org_active(organization_id)
    and not public.is_org_member(organization_id)
  );

-- Only org admins (for their org) or platform admins may approve/reject.
drop policy if exists "join_requests_update_admin_only" on public.join_requests;
create policy "join_requests_update_admin_only"
  on public.join_requests for update
  using (public.is_org_admin(organization_id) or public.is_platform_admin())
  with check (public.is_org_admin(organization_id) or public.is_platform_admin());

-- Applicants may cancel their own pending request; admins may clean up requests for their org.
drop policy if exists "join_requests_delete_self_pending_or_admin" on public.join_requests;
create policy "join_requests_delete_self_pending_or_admin"
  on public.join_requests for delete
  using (
    (user_id = auth.uid() and status = 'pending')
    or public.is_org_admin(organization_id)
    or public.is_platform_admin()
  );

grant all on public.join_requests to service_role;
grant select, insert, update, delete on public.join_requests to authenticated;
