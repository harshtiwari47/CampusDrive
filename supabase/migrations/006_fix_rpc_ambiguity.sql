-- CampusDrive Migration 006: Fix PL/pgSQL output-parameter ambiguity in commit_file_version & harden RPCs

create or replace function public.commit_file_version(
  p_file_id uuid,
  p_version_id uuid,
  p_actual_size_bytes bigint,
  p_user_id uuid
)
returns table (
  file_id uuid,
  version_id uuid,
  version_number integer,
  storage_used_bytes bigint
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_version public.file_versions%rowtype;
  v_org public.organizations%rowtype;
  v_delta bigint;
begin
  select * into v_version
  from public.file_versions fv
  where fv.id = p_version_id and fv.file_id = p_file_id;

  if not found then
    raise exception 'NOT_FOUND: File version not found';
  end if;

  if v_version.status = 'ready' then
    select * into v_org from public.organizations o where o.id = v_version.organization_id;
    return query select p_file_id, p_version_id, v_version.version_number, v_org.storage_used_bytes;
    return;
  end if;

  select * into v_org
  from public.organizations o
  where o.id = v_version.organization_id
  for update;

  v_delta := p_actual_size_bytes - v_version.size_bytes;

  if v_delta > 0 and (v_org.storage_used_bytes + v_delta) > v_org.storage_quota_bytes then
    raise exception 'QUOTA_EXCEEDED: Actual uploaded object exceeds remaining quota';
  end if;

  update public.organizations o
  set storage_used_bytes = greatest(0, v_org.storage_used_bytes + v_delta)
  where o.id = v_version.organization_id;

  update public.file_versions fv
  set status = 'ready',
      size_bytes = p_actual_size_bytes
  where fv.id = p_version_id;

  update public.files f
  set status = 'ready',
      current_version_id = p_version_id,
      current_version_number = v_version.version_number,
      size_bytes = p_actual_size_bytes,
      mime_type = v_version.mime_type,
      updated_at = now()
  where f.id = p_file_id;

  insert into public.audit_logs (organization_id, actor_id, action, resource_type, resource_id, metadata)
  values (
    v_version.organization_id,
    p_user_id,
    case
      when v_version.restored_from_version_id is not null then 'file.version_restored'
      when v_version.version_number = 1 then 'file.uploaded'
      else 'file.version_uploaded'
    end,
    'file',
    p_file_id,
    jsonb_build_object(
      'version_id', p_version_id,
      'version_number', v_version.version_number,
      'size_bytes', p_actual_size_bytes,
      'restored_from_version_id', v_version.restored_from_version_id
    )
  );

  return query
  select
    p_file_id,
    p_version_id,
    v_version.version_number,
    greatest(0, v_org.storage_used_bytes + v_delta);
end;
$$;

revoke execute on function public.commit_file_version(uuid, uuid, bigint, uuid) from public, anon, authenticated;
grant execute on function public.commit_file_version(uuid, uuid, bigint, uuid) to service_role;
