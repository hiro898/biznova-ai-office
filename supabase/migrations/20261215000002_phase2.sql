-- フェーズ2: AI社員の設定、予算での停止、Realtime

-- 一時停止の理由（人が止めたのか、予算で止まったのか）
alter table public.agents
  add column paused_reason text check (paused_reason in ('user', 'budget'));

-- ---------------------------------------------------------------------------
-- 予算
-- ---------------------------------------------------------------------------

-- 今月（日本時間）の利用料
create or replace function public.agent_month_cost(p_agent uuid)
returns numeric
language sql stable security definer set search_path = public
as $$
  select coalesce(sum(cost_jpy), 0) from usage
  where agent_id = p_agent and month = date_trunc('month', now() at time zone 'Asia/Tokyo')::date;
$$;

-- 予算の 90% 以上使っているか
create or replace function public.agent_over_budget(p_agent uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.agent_month_cost(a.id) >= a.monthly_budget_jpy * 0.9 from agents a where a.id = p_agent;
$$;

-- 月の区切りを日本時間にそろえる
create or replace function public.record_usage(p_agent uuid, p_input bigint, p_output bigint, p_cost_jpy numeric)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_company uuid;
begin
  select company_id into v_company from agents where id = p_agent;
  insert into usage (agent_id, company_id, month, input_tokens, output_tokens, cost_jpy)
    values (p_agent, v_company, date_trunc('month', now() at time zone 'Asia/Tokyo')::date, p_input, p_output, p_cost_jpy)
  on conflict (agent_id, month) do update set
    input_tokens = usage.input_tokens + excluded.input_tokens,
    output_tokens = usage.output_tokens + excluded.output_tokens,
    cost_jpy = usage.cost_jpy + excluded.cost_jpy;
end;
$$;

-- SPEC §6-8: 予算上限の 90% を超えたら止めて知らせる。止めたら true
create or replace function public.enforce_budget(p_agent uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare v_agent agents%rowtype; v_cost numeric;
begin
  select * into v_agent from agents where id = p_agent for update;
  if not found then return false; end if;
  v_cost := agent_month_cost(p_agent);
  if v_cost < v_agent.monthly_budget_jpy * 0.9 then return false; end if;
  if v_agent.status = 'pause' and v_agent.paused_reason = 'budget' then return true; end if;

  update agents set status = 'pause', paused_reason = 'budget' where id = p_agent;
  perform log_activity(v_agent.company_id, 'system', null, 'error',
    v_agent.name || 'は今月の利用料が予算の90%（' || round(v_cost)::text || '円 / ' ||
    v_agent.monthly_budget_jpy::text || '円）に達したため、作業を止めました。予算を見直すか、来月まで待ってください。');
  return true;
end;
$$;

-- 予算を超えたAI社員の仕事は取り出さない
create or replace function public.claim_next_task()
returns setof public.tasks
language plpgsql security definer set search_path = public
as $$
declare v_task tasks%rowtype; v_agent uuid;
begin
  -- 予算を超えたのにまだ止まっていないAI社員（予算を下げた直後など）は、ここで止めて知らせる
  for v_agent in
    select distinct a.id from agents a join tasks t on t.agent_id = a.id
    where t.status = 'queued' and a.status <> 'pause' and agent_month_cost(a.id) >= a.monthly_budget_jpy * 0.9
  loop
    perform enforce_budget(v_agent);
  end loop;

  select t.* into v_task
  from tasks t join agents a on a.id = t.agent_id
  where a.status <> 'pause'
    and agent_month_cost(a.id) < a.monthly_budget_jpy * 0.9
    and (
      (t.status = 'queued' and not exists (
        select 1 from tasks r where r.agent_id = t.agent_id and r.status = 'running'
          and r.started_at > now() - interval '10 minutes'))
      or (t.status = 'running' and t.started_at <= now() - interval '10 minutes')
    )
    and t.attempts < 3
  order by t.created_at
  limit 1
  for update of t skip locked;

  if not found then return; end if;

  update tasks set status = 'running', progress = 5, started_at = now(), attempts = attempts + 1, error = null
    where id = v_task.id returning * into v_task;
  perform refresh_agent_status(v_task.agent_id);
  return next v_task;
end;
$$;

-- 一時停止・再開。予算で止まっている間は再開できない
create or replace function public.set_agent_paused(p_agent uuid, p_paused boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_agent agents%rowtype;
begin
  select * into v_agent from agents where id = p_agent;
  if not found or not is_member(v_agent.company_id) then raise exception 'agent not found'; end if;
  if p_paused then
    update agents set status = 'pause', paused_reason = 'user' where id = p_agent;
  else
    if agent_over_budget(p_agent) then raise exception 'over budget'; end if;
    update agents set status = 'idle', paused_reason = null where id = p_agent;
    perform refresh_agent_status(p_agent);
  end if;
  perform log_activity(v_agent.company_id, 'user', auth.uid(), 'info',
    v_agent.name || 'を' || case when p_paused then '一時停止' else '再開' end || 'しました。');
end;
$$;

-- ---------------------------------------------------------------------------
-- AI社員の設定（オーナーだけ）
-- ---------------------------------------------------------------------------

create or replace function public.update_agent_settings(
  p_agent uuid, p_system_prompt text, p_autonomy text, p_tools jsonb, p_budget int)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_agent agents%rowtype;
  v_tools jsonb := '{}'::jsonb;
  k text;
begin
  select * into v_agent from agents where id = p_agent for update;
  if not found or not is_member(v_agent.company_id) then raise exception 'agent not found'; end if;
  if not exists (select 1 from members where company_id = v_agent.company_id and user_id = auth.uid() and role = 'owner') then
    raise exception 'only the owner can change agent settings';
  end if;
  if p_autonomy not in ('every', 'important', 'auto') then raise exception 'invalid autonomy'; end if;
  if char_length(coalesce(p_system_prompt, '')) > 8000 then raise exception 'system prompt too long'; end if;
  if trim(coalesce(p_system_prompt, '')) = '' then raise exception 'system prompt is required'; end if;
  if p_budget is null or p_budget < 0 or p_budget > 10000000 then raise exception 'invalid budget'; end if;

  -- 知っているツールだけ、真偽値で保存する
  foreach k in array array['web_search', 'drive', 'slack', 'accounting'] loop
    v_tools := v_tools || jsonb_build_object(k, coalesce((p_tools ->> k)::boolean, false));
  end loop;

  update agents set system_prompt = p_system_prompt, autonomy = p_autonomy, tools = v_tools, monthly_budget_jpy = p_budget
    where id = p_agent;

  perform log_activity(v_agent.company_id, 'user', auth.uid(), 'info', v_agent.name || 'の設定を変更しました。');
  -- 予算を今月の利用料より下げたら、すぐ止めて知らせる
  perform enforce_budget(p_agent);
end;
$$;

-- ---------------------------------------------------------------------------
-- 権限
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_member(uuid)                                    to authenticated;
grant execute on function public.bootstrap_company(text, text, text)                to authenticated;
grant execute on function public.create_task(uuid, text)                            to authenticated;
grant execute on function public.set_agent_paused(uuid, boolean)                    to authenticated;
grant execute on function public.set_company_kpi(bigint, bigint)                    to authenticated;
grant execute on function public.decide_approval(uuid, text, text)                  to authenticated;
grant execute on function public.update_agent_settings(uuid, text, text, jsonb, int) to authenticated;

grant execute on function public.agent_month_cost(uuid)  to service_role;
grant execute on function public.agent_over_budget(uuid) to service_role;
grant execute on function public.enforce_budget(uuid)    to service_role;

-- ---------------------------------------------------------------------------
-- Realtime: 画面の状態を自動更新する（RLS が効くので自分の会社の変更だけ届く）
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.agents, public.tasks, public.approvals, public.activity_log, public.companies;
