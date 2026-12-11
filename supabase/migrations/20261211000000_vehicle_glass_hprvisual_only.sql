-- The vehicle-glass library is a private DEV feature for the verified
-- hprvisual@gmail.com account. Billing DEV exemptions remain independent.
begin;

create or replace function private.metriflux_vehicle_glass_dev_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1
    from auth.users u
    where u.id = (select auth.uid())
      and lower(u.email) = 'hprvisual@gmail.com'
      and u.email_confirmed_at is not null
  );
$$;
revoke all on function private.metriflux_vehicle_glass_dev_access() from public, anon, authenticated, service_role;

create or replace function public.can_curate_vehicle_glass()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.metriflux_vehicle_glass_dev_access();
$$;
revoke all on function public.can_curate_vehicle_glass() from public, anon;
grant execute on function public.can_curate_vehicle_glass() to authenticated;

create or replace function public.list_vehicle_glass_records(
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
  if not private.metriflux_vehicle_glass_dev_access() then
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

create or replace function public.save_vehicle_glass_contribution(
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
  if not private.metriflux_vehicle_glass_dev_access() then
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

create or replace function public.delete_vehicle_glass_contribution(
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
  if not private.metriflux_vehicle_glass_dev_access() then
    raise exception 'Metriflux developer access required' using errcode = '42501';
  end if;

  return private._vehicle_glass_delete_contribution_dev_internal(
    p_workspace_id, p_operator_session_token, p_id
  );
end;
$$;
revoke all on function public.delete_vehicle_glass_contribution(uuid, text, uuid) from public, anon;
grant execute on function public.delete_vehicle_glass_contribution(uuid, text, uuid) to authenticated;

create or replace function public.review_vehicle_glass_contribution(
  p_reviewer_workspace_id uuid,
  p_operator_session_token text,
  p_contribution_id uuid,
  p_approve boolean,
  p_review_note text default ''
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team boolean;
  v_operator_id uuid;
  v_submission private.vehicle_glass_contributions%rowtype;
  v_note text := coalesce(trim(p_review_note), '');
begin
  if not private.metriflux_vehicle_glass_dev_access()
    or not public.is_grafiflow_workspace_member(p_reviewer_workspace_id) then
    raise exception 'Metriflux developer access required' using errcode = '42501';
  end if;
  v_team := private.grafiflow_team_enabled(p_reviewer_workspace_id);
  if v_team then
    v_operator_id := private.grafiflow_operator_for_token(p_reviewer_workspace_id, p_operator_session_token);
    if v_operator_id is null or not private.grafiflow_operator_is_admin(p_reviewer_workspace_id, v_operator_id) then
      raise exception 'developer administrator PIN required' using errcode = '42501';
    end if;
  end if;
  if char_length(v_note) > 500 then raise exception 'review note is too long' using errcode = '22023'; end if;

  select s.* into v_submission from private.vehicle_glass_contributions s
  where s.id = p_contribution_id and s.record_status = 'pending_review' for update;
  if not found then raise exception 'pending contribution not found' using errcode = 'P0002'; end if;

  if coalesce(p_approve, false) then
    insert into public.vehicle_glass_library (
      source_contribution_id, make, model, generation, year_start, year_end,
      body_style, trim_level, glass_part, width_mm, height_mm, source_type,
      source_label, source_url, license_name, rights_statement_version, rights_confirmed_at,
      validation_note, validated_by, validated_at
    ) values (
      v_submission.id, v_submission.make, v_submission.model, v_submission.generation,
      v_submission.year_start, v_submission.year_end, v_submission.body_style,
      v_submission.trim_level, v_submission.glass_part, v_submission.width_mm,
      v_submission.height_mm, v_submission.source_type, v_submission.source_label,
      v_submission.source_url, v_submission.license_name, v_submission.rights_statement_version,
      v_submission.rights_confirmed_at, v_note, auth.uid(), clock_timestamp()
    ) on conflict (source_contribution_id) do nothing;
    update private.vehicle_glass_contributions set record_status = 'published', review_note = v_note,
      reviewed_by_user_id = auth.uid(), reviewed_at = clock_timestamp(), updated_at = clock_timestamp()
    where id = p_contribution_id;
  else
    update private.vehicle_glass_contributions set record_status = 'rejected', review_note = v_note,
      reviewed_by_user_id = auth.uid(), reviewed_at = clock_timestamp(), updated_at = clock_timestamp()
    where id = p_contribution_id;
  end if;
  return true;
end;
$$;
revoke all on function public.review_vehicle_glass_contribution(uuid, text, uuid, boolean, text) from public, anon;
grant execute on function public.review_vehicle_glass_contribution(uuid, text, uuid, boolean, text) to authenticated;

notify pgrst, 'reload schema';
commit;
