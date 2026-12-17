-- New trials: one 14-day Individual monthly trial per authenticated user.
-- Previously started trials keep their original end date and existing paid periods are untouched.
begin;

create table if not exists private.grafiflow_user_trial_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_workspace_id uuid not null,
  started_at timestamptz not null default now()
);
revoke all on table private.grafiflow_user_trial_usage from public, anon, authenticated, service_role;

insert into private.grafiflow_user_trial_usage (user_id, first_workspace_id, started_at)
select distinct on (m.user_id) m.user_id, s.workspace_id, coalesce(s.trial_started_at, s.created_at, now())
from public.workspace_subscriptions s
join public.workspace_members m on m.workspace_id = s.workspace_id and m.role = 'owner'
where s.trial_used or s.trial_started_at is not null
order by m.user_id, coalesce(s.trial_started_at, s.created_at, now()), s.workspace_id
on conflict (user_id) do nothing;

update private.grafiflow_billing_plans
set trial_days = case when plan_code = 'individual_monthly_v2' then 14 else 0 end,
    updated_at = now()
where active;

create or replace function public.start_grafiflow_plan_trial(p_workspace_id uuid, p_plan_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_row public.workspace_subscriptions%rowtype;
  v_plan private.grafiflow_billing_plans%rowtype;
  v_now timestamptz := clock_timestamp();
begin
  if auth.uid() is null or not exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id and user_id = auth.uid() and role = 'owner'
  ) then raise exception 'workspace owner access required' using errcode = '42501'; end if;
  if p_plan_code <> 'individual_monthly_v2' then
    raise exception 'O teste gratuito está disponível somente no plano Individual mensal.' using errcode = '22023';
  end if;
  select * into v_plan from private.grafiflow_billing_plans
  where plan_code = p_plan_code and active and trial_days = 14;
  if not found then raise exception 'O teste gratuito não está disponível.' using errcode = '22023'; end if;

  insert into public.workspace_subscriptions (workspace_id, status, trial_status)
  values (p_workspace_id, 'pending', 'not_started') on conflict (workspace_id) do nothing;
  select * into v_row from public.workspace_subscriptions where workspace_id = p_workspace_id for update;
  if v_row.legacy_access or v_row.current_period_end > v_now or v_row.trial_used or v_row.trial_started_at is not null then
    return public.get_grafiflow_entitlement(p_workspace_id);
  end if;

  insert into private.grafiflow_user_trial_usage (user_id, first_workspace_id, started_at)
  values (auth.uid(), p_workspace_id, v_now)
  on conflict (user_id) do nothing;
  if not found then
    raise exception 'Este usuário já utilizou o teste gratuito.' using errcode = '23505';
  end if;

  update public.workspace_subscriptions set
    billing_plan_code = v_plan.plan_code,
    product_tier = v_plan.product_tier,
    max_team_members = v_plan.max_team_members,
    trial_used = true, trial_status = 'active', trial_started_at = v_now,
    trial_ends_at = v_now + interval '14 days', status = 'trialing', updated_at = v_now
  where workspace_id = p_workspace_id;
  return public.get_grafiflow_entitlement(p_workspace_id);
end;
$$;
revoke all on function public.start_grafiflow_plan_trial(uuid, text) from public, anon, authenticated;
grant execute on function public.start_grafiflow_plan_trial(uuid, text) to authenticated;

notify pgrst, 'reload schema';
commit;
