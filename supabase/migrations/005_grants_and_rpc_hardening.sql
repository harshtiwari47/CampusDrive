-- CampusDrive Migration 005: Role Grants & Privileged RPC Hardening

-- 1. Schema & table permissions for Supabase service_role (backend) and authenticated (RLS-enforced)
grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all routines in schema public to service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- 2. Allow authenticated users to evaluate RLS helper functions
grant execute on function public.is_platform_admin(uuid) to authenticated, service_role;
grant execute on function public.is_org_member(uuid, uuid) to authenticated, service_role;
grant execute on function public.is_org_admin(uuid, uuid) to authenticated, service_role;
grant execute on function public.can_org_upload(uuid, uuid) to authenticated, service_role;
grant execute on function public.can_org_share(uuid, uuid) to authenticated, service_role;
grant execute on function public.is_org_active(uuid) to authenticated, service_role;

-- 3. Restrict privileged quota/mutation RPCs strictly to service_role (server-side API only)
revoke execute on function public.prepare_file_upload(uuid, uuid, text, text, bigint, uuid) from public, anon, authenticated;
revoke execute on function public.prepare_version_upload(uuid, text, bigint, uuid) from public, anon, authenticated;
revoke execute on function public.commit_file_version(uuid, uuid, bigint, uuid) from public, anon, authenticated;
revoke execute on function public.abort_file_version(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.restore_file_version_record(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.delete_file_with_usage_update(uuid, uuid) from public, anon, authenticated;

grant execute on function public.prepare_file_upload(uuid, uuid, text, text, bigint, uuid) to service_role;
grant execute on function public.prepare_version_upload(uuid, text, bigint, uuid) to service_role;
grant execute on function public.commit_file_version(uuid, uuid, bigint, uuid) to service_role;
grant execute on function public.abort_file_version(uuid, uuid, uuid) to service_role;
grant execute on function public.restore_file_version_record(uuid, uuid, uuid) to service_role;
grant execute on function public.delete_file_with_usage_update(uuid, uuid) to service_role;
