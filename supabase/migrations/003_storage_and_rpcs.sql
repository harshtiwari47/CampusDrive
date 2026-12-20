-- CampusDrive Migration 003: Supabase Storage Bucket, Storage RLS & Transactional Quota RPCs

-- 1. Private Storage Bucket (50 MB Free-Tier Max File Size)
insert into storage.buckets (id, name, public, file_size_limit)
values ('campusdrive', 'campusdrive', false, 52428800)
on conflict (id) do update
  set public = false,
      file_size_limit = 52428800;

-- 2. Storage RLS Policies: Enforce organizations/{org_id}/files/{file_id}/{version_id} Isolation
drop policy if exists "campusdrive_storage_select_org_member" on storage.objects;
create policy "campusdrive_storage_select_org_member"
  on storage.objects for select
  using (
    bucket_id = 'campusdrive'
    and (storage.foldername(name))[1] = 'organizations'
    and (storage.foldername(name))[2] ~ '^[0-9a-fA-F-]{36}$'
    and public.is_org_member(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists "campusdrive_storage_insert_org_uploader" on storage.objects;
create policy "campusdrive_storage_insert_org_uploader"
  on storage.objects for insert
  with check (
    bucket_id = 'campusdrive'
    and (storage.foldername(name))[1] = 'organizations'
    and (storage.foldername(name))[2] ~ '^[0-9a-fA-F-]{36}$'
    and public.can_org_upload(((storage.foldername(name))[2])::uuid)
    and public.is_org_active(((storage.foldername(name))[2])::uuid)
  );

drop policy if exists "campusdrive_storage_delete_org_admin" on storage.objects;
create policy "campusdrive_storage_delete_org_admin"
  on storage.objects for delete
  using (
    bucket_id = 'campusdrive'
    and (storage.foldername(name))[1] = 'organizations'
    and (storage.foldername(name))[2] ~ '^[0-9a-fA-F-]{36}$'
    and public.is_org_admin(((storage.foldername(name))[2])::uuid)
    and public.is_org_active(((storage.foldername(name))[2])::uuid)
  );

-- 3. Atomic Quota Reservation RPC: New File Upload (Row-Locked with FOR UPDATE)
create or replace function public.prepare_file_upload(
  p_org_id uuid,
  p_folder_id uuid,
  p_name text,
  p_mime_type text,
  p_size_bytes bigint,
  p_user_id uuid
)
returns table (
  file_id uuid,
  version_id uuid,
  version_number integer,
  storage_path text,
  storage_used_bytes bigint,
  storage_quota_bytes bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org public.organizations%rowtype;
  v_file_id uuid := gen_random_uuid();
  v_version_id uuid := gen_random_uuid();
  v_storage_path text;
begin
  if p_size_bytes < 0 then
    raise exception 'INVALID_SIZE: File size must be non-negative';
  end if;

  if not public.can_org_upload(p_org_id, p_user_id) then
    raise exception 'FORBIDDEN: User does not have upload permission in this organization';
  end if;

  if p_folder_id is not null then
    if not exists (
      select 1 from public.folders f
      where f.id = p_folder_id and f.organization_id = p_org_id
    ) then
      raise exception 'INVALID_FOLDER: Folder does not belong to organization';
    end if;
  end if;

  -- Serialize concurrent uploads per tenant using a row-level exclusive lock
  select * into v_org
  from public.organizations
  where id = p_org_id
  for update;

  if not found then
    raise exception 'NOT_FOUND: Organization not found';
  end if;

  if v_org.status <> 'active' then
    raise exception 'ORG_SUSPENDED: Organization is suspended';
  end if;

  if (v_org.storage_used_bytes + p_size_bytes) > v_org.storage_quota_bytes then
    raise exception 'QUOTA_EXCEEDED: Upload of % bytes exceeds remaining quota (% of % bytes used)',
      p_size_bytes, v_org.storage_used_bytes, v_org.storage_quota_bytes;
  end if;

  v_storage_path := 'organizations/' || p_org_id::text || '/files/' || v_file_id::text || '/' || v_version_id::text;

  update public.organizations
  set storage_used_bytes = v_org.storage_used_bytes + p_size_bytes
  where id = p_org_id;

  insert into public.files (
    id, organization_id, folder_id, name, mime_type, size_bytes,
    current_version_id, current_version_number, status, created_by
  ) values (
    v_file_id, p_org_id, p_folder_id, trim(p_name), p_mime_type, p_size_bytes,
    null, 1, 'pending', p_user_id
  );

  insert into public.file_versions (
    id, file_id, organization_id, version_number, size_bytes,
    storage_path, mime_type, status, uploaded_by
  ) values (
    v_version_id, v_file_id, p_org_id, 1, p_size_bytes,
    v_storage_path, p_mime_type, 'pending', p_user_id
  );

  update public.files
  set current_version_id = v_version_id
  where id = v_file_id;

  return query
  select
    v_file_id,
    v_version_id,
    1,
    v_storage_path,
    v_org.storage_used_bytes + p_size_bytes,
    v_org.storage_quota_bytes;
end;
$$;

-- 4. Atomic Quota Reservation RPC: New Version Upload for Existing File
create or replace function public.prepare_version_upload(
  p_file_id uuid,
  p_mime_type text,
  p_size_bytes bigint,
  p_user_id uuid
)
returns table (
  file_id uuid,
  organization_id uuid,
  version_id uuid,
  version_number integer,
  storage_path text,
  storage_used_bytes bigint,
  storage_quota_bytes bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_file public.files%rowtype;
  v_org public.organizations%rowtype;
  v_version_id uuid := gen_random_uuid();
  v_next_version integer;
  v_storage_path text;
begin
  if p_size_bytes < 0 then
    raise exception 'INVALID_SIZE: File size must be non-negative';
  end if;

  select * into v_file
  from public.files
  where id = p_file_id;

  if not found then
    raise exception 'NOT_FOUND: File not found';
  end if;

  if not public.can_org_upload(v_file.organization_id, p_user_id) then
    raise exception 'FORBIDDEN: User does not have upload permission in this organization';
  end if;

  -- Lock organization row to prevent concurrent uploads from bypassing quota
  select * into v_org
  from public.organizations
  where id = v_file.organization_id
  for update;

  if v_org.status <> 'active' then
    raise exception 'ORG_SUSPENDED: Organization is suspended';
  end if;

  if (v_org.storage_used_bytes + p_size_bytes) > v_org.storage_quota_bytes then
    raise exception 'QUOTA_EXCEEDED: Version upload of % bytes exceeds remaining quota (% of % bytes used)',
      p_size_bytes, v_org.storage_used_bytes, v_org.storage_quota_bytes;
  end if;

  select coalesce(max(fv.version_number), 0) + 1
  into v_next_version
  from public.file_versions fv
  where fv.file_id = p_file_id;

  v_storage_path := 'organizations/' || v_file.organization_id::text || '/files/' || p_file_id::text || '/' || v_version_id::text;

  update public.organizations
  set storage_used_bytes = v_org.storage_used_bytes + p_size_bytes
  where id = v_file.organization_id;

  insert into public.file_versions (
    id, file_id, organization_id, version_number, size_bytes,
    storage_path, mime_type, status, uploaded_by
  ) values (
    v_version_id, p_file_id, v_file.organization_id, v_next_version, p_size_bytes,
    v_storage_path, p_mime_type, 'pending', p_user_id
  );

  return query
  select
    p_file_id,
    v_file.organization_id,
    v_version_id,
    v_next_version,
    v_storage_path,
    v_org.storage_used_bytes + p_size_bytes,
    v_org.storage_quota_bytes;
end;
$$;

-- 5. Commit Uploaded Version (Adjusts Actual Bytes if Different & Activates Version)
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
    select * into v_org from public.organizations where id = v_version.organization_id;
    return query select p_file_id, p_version_id, v_version.version_number, v_org.storage_used_bytes;
    return;
  end if;

  select * into v_org
  from public.organizations
  where id = v_version.organization_id
  for update;

  v_delta := p_actual_size_bytes - v_version.size_bytes;

  if v_delta > 0 and (v_org.storage_used_bytes + v_delta) > v_org.storage_quota_bytes then
    raise exception 'QUOTA_EXCEEDED: Actual uploaded object exceeds remaining quota';
  end if;

  update public.organizations
  set storage_used_bytes = greatest(0, v_org.storage_used_bytes + v_delta)
  where id = v_version.organization_id;

  update public.file_versions
  set status = 'ready',
      size_bytes = p_actual_size_bytes
  where id = p_version_id;

  update public.files
  set status = 'ready',
      current_version_id = p_version_id,
      current_version_number = v_version.version_number,
      size_bytes = p_actual_size_bytes,
      mime_type = v_version.mime_type,
      updated_at = now()
  where id = p_file_id;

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

-- 6. Abort Pending Upload (Reclaims Reserved Quota Safely)
create or replace function public.abort_file_version(
  p_file_id uuid,
  p_version_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_version public.file_versions%rowtype;
  v_org public.organizations%rowtype;
begin
  select * into v_version
  from public.file_versions
  where id = p_version_id and file_id = p_file_id and status = 'pending';

  if not found then
    return;
  end if;

  if v_version.uploaded_by <> p_user_id and not public.is_org_admin(v_version.organization_id, p_user_id) then
    raise exception 'FORBIDDEN: Not allowed to abort this upload';
  end if;

  select * into v_org
  from public.organizations
  where id = v_version.organization_id
  for update;

  update public.organizations
  set storage_used_bytes = greatest(0, v_org.storage_used_bytes - v_version.size_bytes)
  where id = v_version.organization_id;

  delete from public.file_versions where id = p_version_id;

  -- If this was v1 and no other versions exist, remove the pending file shell too
  if not exists (select 1 from public.file_versions where file_id = p_file_id) then
    delete from public.files where id = p_file_id and status = 'pending';
  end if;
end;
$$;

-- 7. Restore Previous Version (Reserves Quota for New Independent Copy)
create or replace function public.restore_file_version_record(
  p_file_id uuid,
  p_source_version_id uuid,
  p_user_id uuid
)
returns table (
  organization_id uuid,
  source_storage_path text,
  new_version_id uuid,
  new_version_number integer,
  new_storage_path text,
  size_bytes bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_src public.file_versions%rowtype;
  v_org public.organizations%rowtype;
  v_new_version_id uuid := gen_random_uuid();
  v_next_version integer;
  v_new_path text;
begin
  select * into v_src
  from public.file_versions
  where id = p_source_version_id and file_id = p_file_id and status = 'ready';

  if not found then
    raise exception 'NOT_FOUND: Source version not found';
  end if;

  if not public.can_org_upload(v_src.organization_id, p_user_id) then
    raise exception 'FORBIDDEN: User does not have permission to restore versions';
  end if;

  select * into v_org
  from public.organizations
  where id = v_src.organization_id
  for update;

  if v_org.status <> 'active' then
    raise exception 'ORG_SUSPENDED: Organization is suspended';
  end if;

  if (v_org.storage_used_bytes + v_src.size_bytes) > v_org.storage_quota_bytes then
    raise exception 'QUOTA_EXCEEDED: Restoring version (% bytes) exceeds remaining quota', v_src.size_bytes;
  end if;

  select coalesce(max(fv.version_number), 0) + 1
  into v_next_version
  from public.file_versions fv
  where fv.file_id = p_file_id;

  v_new_path := 'organizations/' || v_src.organization_id::text || '/files/' || p_file_id::text || '/' || v_new_version_id::text;

  update public.organizations
  set storage_used_bytes = v_org.storage_used_bytes + v_src.size_bytes
  where id = v_src.organization_id;

  insert into public.file_versions (
    id, file_id, organization_id, version_number, size_bytes,
    storage_path, mime_type, status, restored_from_version_id, uploaded_by
  ) values (
    v_new_version_id, p_file_id, v_src.organization_id, v_next_version, v_src.size_bytes,
    v_new_path, v_src.mime_type, 'pending', p_source_version_id, p_user_id
  );

  return query
  select
    v_src.organization_id,
    v_src.storage_path,
    v_new_version_id,
    v_next_version,
    v_new_path,
    v_src.size_bytes;
end;
$$;

-- 8. Delete File & Reclaim All Version Storage Bytes Atomically
create or replace function public.delete_file_with_usage_update(
  p_file_id uuid,
  p_user_id uuid
)
returns table (
  organization_id uuid,
  reclaimed_bytes bigint,
  storage_paths text[]
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_file public.files%rowtype;
  v_org public.organizations%rowtype;
  v_total_bytes bigint;
  v_paths text[];
begin
  select * into v_file
  from public.files
  where id = p_file_id;

  if not found then
    raise exception 'NOT_FOUND: File not found';
  end if;

  if not public.is_org_admin(v_file.organization_id, p_user_id)
     and v_file.created_by <> p_user_id then
    raise exception 'FORBIDDEN: Only organization admins or the file owner can delete files';
  end if;

  select * into v_org
  from public.organizations
  where id = v_file.organization_id
  for update;

  if v_org.status <> 'active' then
    raise exception 'ORG_SUSPENDED: Organization is suspended';
  end if;

  select
    coalesce(sum(fv.size_bytes), 0),
    coalesce(array_agg(fv.storage_path), array[]::text[])
  into v_total_bytes, v_paths
  from public.file_versions fv
  where fv.file_id = p_file_id;

  delete from public.files where id = p_file_id;

  update public.organizations
  set storage_used_bytes = greatest(0, v_org.storage_used_bytes - v_total_bytes)
  where id = v_file.organization_id;

  insert into public.audit_logs (organization_id, actor_id, action, resource_type, resource_id, metadata)
  values (
    v_file.organization_id,
    p_user_id,
    'file.deleted',
    'file',
    p_file_id,
    jsonb_build_object('file_name', v_file.name, 'reclaimed_bytes', v_total_bytes)
  );

  return query
  select v_file.organization_id, v_total_bytes, v_paths;
end;
$$;
