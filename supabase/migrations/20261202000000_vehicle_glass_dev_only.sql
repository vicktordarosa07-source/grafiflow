-- Restrict vehicle-glass listing and contribution endpoints to accounts
-- explicitly enabled in private.grafiflow_dev_accounts.
-- The existing implementations are retained as private helpers, so their
-- workspace, ownership and team-PIN checks keep running unchanged.

begin;

alter function public.list_vehicle_glass_records(uuid, text, text, integer, integer) set schema private;
alter function private.list_vehicle_glass_records(uuid, text, text, integer, integer) rename to _vehicle_glass_list_records_dev_internal;
revoke all on function private._vehicle_glass_list_records_dev_internal(uuid, text, text, integer, integer) from public, anon, authenticated;

alter function public.save_vehicle_glass_contribution(uuid, text, uuid, text, text, text, smallint, smallint, text, text, text, numeric, numeric, text, text, text, text, boolean, boolean) set schema private;
alter function private.save_vehicle_glass_contribution(uuid, text, uuid, text, text, text, smallint, smallint, text, text, text, numeric, numeric, text, text, text, text, boolean, boolean) rename to _vehicle_glass_save_contribution_dev_internal;
revoke all on function private._vehicle_glass_save_contribution_dev_internal(uuid, text, uuid, text, text, text, smallint, smallint, text, text, text, numeric, numeric, text, text, text, text, boolean, boolean) from public, anon, authenticated;

alter function public.delete_vehicle_glass_contribution(uuid, text, uuid) set schema private;
alter function private.delete_vehicle_glass_contribution(uuid, text, uuid) rename to _vehicle_glass_delete_contribution_dev_internal;
revoke all on function private._vehicle_glass_delete_contribution_dev_internal(uuid, text, uuid) from public, anon, authenticated;

create function public.list_vehicle_glass_records(
  p_workspace_id uuid,
  p_operator_session_token text default null,
  p_search text default null,
  p_offset integer default 0,
  p_limit integer default 200
)
returns table (
  id uuid,
  workspace_id uuid,
  make text,
  model text,
  generation text,
  year_start smallint,
  year_end smallint,
  body_style text,
  trim_level text,
  glass_part text,
  width_mm numeric,
  height_mm numeric,
  source_type text,
  source_label text,
  source_url text,
  license_name text,
  record_scope text,
  record_status text,
  created_by_operator_id uuid,
  review_note text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from private.grafiflow_dev_accounts d
    where d.user_id = auth.uid() and d.enabled
  ) then
    raise exception 'Metriflux developer access required' using errcode = '42501';
  end if;

  return query
  select * from private._vehicle_glass_list_records_dev_internal(
    p_workspace_id, p_operator_session_token, p_search, p_offset, p_limit
  );
end;
$$;
revoke all on function public.list_vehicle_glass_records(uuid, text, text, integer, integer) from public, anon;
grant execute on function public.list_vehicle_glass_records(uuid, text, text, integer, integer) to authenticated;

create function public.save_vehicle_glass_contribution(
  p_workspace_id uuid,
  p_operator_session_token text,
  p_id uuid,
  p_make text,
  p_model text,
  p_generation text,
  p_year_start smallint,
  p_year_end smallint,
  p_body_style text,
  p_trim_level text,
  p_glass_part text,
  p_width_mm numeric,
  p_height_mm numeric,
  p_source_type text,
  p_source_label text,
  p_source_url text,
  p_license_name text,
  p_submit_for_review boolean,
  p_rights_confirmed boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from private.grafiflow_dev_accounts d
    where d.user_id = auth.uid() and d.enabled
  ) then
    raise exception 'Metriflux developer access required' using errcode = '42501';
  end if;

  return private._vehicle_glass_save_contribution_dev_internal(
    p_workspace_id, p_operator_session_token, p_id, p_make, p_model, p_generation,
    p_year_start, p_year_end, p_body_style, p_trim_level, p_glass_part, p_width_mm,
    p_height_mm, p_source_type, p_source_label, p_source_url, p_license_name,
    p_submit_for_review, p_rights_confirmed
  );
end;
$$;
revoke all on function public.save_vehicle_glass_contribution(uuid, text, uuid, text, text, text, smallint, smallint, text, text, text, numeric, numeric, text, text, text, text, boolean, boolean) from public, anon;
grant execute on function public.save_vehicle_glass_contribution(uuid, text, uuid, text, text, text, smallint, smallint, text, text, text, numeric, numeric, text, text, text, text, boolean, boolean) to authenticated;

create function public.delete_vehicle_glass_contribution(
  p_workspace_id uuid,
  p_operator_session_token text,
  p_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from private.grafiflow_dev_accounts d
    where d.user_id = auth.uid() and d.enabled
  ) then
    raise exception 'Metriflux developer access required' using errcode = '42501';
  end if;

  return private._vehicle_glass_delete_contribution_dev_internal(
    p_workspace_id, p_operator_session_token, p_id
  );
end;
$$;
revoke all on function public.delete_vehicle_glass_contribution(uuid, text, uuid) from public, anon;
grant execute on function public.delete_vehicle_glass_contribution(uuid, text, uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
