-- BIZNOVA AIオフィス: 初期スキーマ（フェーズ1）
-- SPEC.md §5 のデータモデルに、RLS と画面・ジョブ用の関数を足したもの。
-- 仕様からの追加列には「追加:」とコメントしている。

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- テーブル
-- ---------------------------------------------------------------------------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  profile text not null default '',          -- 追加: AIに渡す会社の基本情報
  kpi_sales_jpy bigint,                      -- 追加: 経営指標（フェーズ3までは手入力）
  kpi_profit_jpy bigint,                     -- 追加
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  display_name text not null default '',     -- 追加: ヘッダーに出す名前
  created_at timestamptz not null default now(),
  unique (company_id, user_id)
);
create index on public.members (user_id);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  code text not null,
  name text not null,
  sort int not null default 0,
  keywords text[] not null default '{}',      -- 追加: 指示の振り分けに使う言葉
  unique (company_id, code)
);

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade, -- 追加: RLS 用
  name text not null,
  description text not null default '',     -- 追加: 担当範囲の短い説明
  system_prompt text not null default '',
  autonomy text not null default 'every' check (autonomy in ('every', 'important', 'auto')),
  tools jsonb not null default '{"web_search": true}'::jsonb,
  monthly_budget_jpy int not null default 3000 check (monthly_budget_jpy >= 0),
  status text not null default 'idle' check (status in ('idle', 'run', 'wait', 'pause'))
);
create index on public.agents (company_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade, -- 追加: RLS 用
  instruction text not null check (char_length(instruction) between 1 and 2000),
  status text not null default 'queued'
    check (status in ('queued', 'running', 'awaiting_approval', 'done', 'rejected', 'failed')), -- 追加: failed
  progress int not null default 0 check (progress between 0 and 100),
  error text,                                -- 追加: 失敗時の理由
  attempts int not null default 0,           -- 追加: 実行回数
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index on public.tasks (company_id, status);
create index on public.tasks (agent_id, status, created_at);

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade, -- 追加: RLS 用
  title text not null,
  body_md text not null,
  work_notes jsonb not null default '{}'::jsonb,
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (task_id, version)
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references public.deliverables(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade, -- 追加: RLS 用
  decision text not null default 'pending' check (decision in ('pending', 'approved', 'revise', 'rejected')),
  required_reason text not null default 'policy'
    check (required_reason in ('policy', 'money', 'external', 'unclassified', 'auto')), -- 追加: 承認が要る理由
  comment text,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.approvals (company_id, decision);
-- 1つの成果物に、決定待ちの承認は1つだけ
create unique index approvals_one_pending on public.approvals (deliverable_id) where decision = 'pending';

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  actor text not null check (actor in ('user', 'agent', 'system')), -- 追加: system
  actor_id uuid,
  kind text not null default 'info'
    check (kind in ('instruction', 'start', 'complete', 'approve', 'revise', 'reject', 'error', 'info')), -- 追加
  text text not null,
  created_at timestamptz not null default now()
);
create index on public.activity_log (company_id, created_at desc);

create table public.usage (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade, -- 追加: RLS 用
  month date not null,  -- その月の1日
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  cost_jpy numeric(12, 2) not null default 0,
  unique (agent_id, month)
);

-- ---------------------------------------------------------------------------
-- RLS: 自分の会社のデータだけ読める。書き込みは下の関数（RPC）経由だけ。
-- ---------------------------------------------------------------------------

create or replace function public.is_member(p_company uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from members where company_id = p_company and user_id = auth.uid());
$$;

alter table public.companies    enable row level security;
alter table public.members      enable row level security;
alter table public.departments  enable row level security;
alter table public.agents       enable row level security;
alter table public.tasks        enable row level security;
alter table public.deliverables enable row level security;
alter table public.approvals    enable row level security;
alter table public.activity_log enable row level security;
alter table public.usage        enable row level security;

create policy "members read" on public.companies    for select to authenticated using (public.is_member(id));
create policy "members read" on public.members      for select to authenticated using (public.is_member(company_id));
create policy "members read" on public.departments  for select to authenticated using (public.is_member(company_id));
create policy "members read" on public.agents       for select to authenticated using (public.is_member(company_id));
create policy "members read" on public.tasks        for select to authenticated using (public.is_member(company_id));
create policy "members read" on public.deliverables for select to authenticated using (public.is_member(company_id));
create policy "members read" on public.approvals    for select to authenticated using (public.is_member(company_id));
create policy "members read" on public.activity_log for select to authenticated using (public.is_member(company_id));
create policy "members read" on public.usage        for select to authenticated using (public.is_member(company_id));

-- anon には何も見せない。authenticated の直接書き込みも許さない（ポリシーなし = 拒否）。
revoke insert, update, delete on all tables in schema public from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 共通の小さな関数
-- ---------------------------------------------------------------------------

create or replace function public.log_activity(p_company uuid, p_actor text, p_actor_id uuid, p_kind text, p_text text)
returns void language sql security definer set search_path = public
as $$
  insert into activity_log (company_id, actor, actor_id, kind, text) values (p_company, p_actor, p_actor_id, p_kind, p_text);
$$;

-- エージェントの状態をタスクから決め直す（一時停止はそのまま）
create or replace function public.refresh_agent_status(p_agent uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  update agents a set status = case
      when a.status = 'pause' then 'pause'
      when exists (select 1 from tasks t where t.agent_id = a.id and t.status = 'running') then 'run'
      when exists (select 1 from tasks t where t.agent_id = a.id and t.status = 'awaiting_approval') then 'wait'
      else 'idle' end
  where a.id = p_agent;
end;
$$;

-- ---------------------------------------------------------------------------
-- 初回ログイン: 会社・6部署・6人のAI社員を作る
-- ---------------------------------------------------------------------------

create or replace function public.bootstrap_company(p_name text, p_profile text default '', p_display_name text default '')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_company uuid;
  v_dept uuid;
  r record;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from members where user_id = v_uid) then
    raise exception 'already a member of a company';
  end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'company name is required'; end if;

  insert into companies (name, profile) values (trim(p_name), coalesce(p_profile, '')) returning id into v_company;
  insert into members (company_id, user_id, role, display_name)
    values (v_company, v_uid, 'owner', coalesce(nullif(trim(p_display_name), ''), 'CEO'));

  for r in
    select * from (values
      (1, 'STRATEGY',  '経営企画室',       'NOVA', array['経営','企画','戦略','計画','事業計画'],
        '経営企画の担当。事業計画、市場調査、役員会資料を担当します。',
        'あなたは経営企画室のAI社員 NOVA です。' || E'\n' || '・事業計画や市場調査を、根拠と数字を添えてまとめる' || E'\n' || '・推測と事実を分けて書く' || E'\n' || '・お金が動く判断は提案にとどめ、必ずCEOの承認を取る'),
      (2, 'SALES',     '営業部',           'KAI',  array['営業','顧客','提案','商談','見込み客'],
        '営業の担当。見込み客の整理、提案書、フォローメールの下書きを担当します。',
        'あなたは営業部のAI社員 KAI です。' || E'\n' || '・お客様に誠実で、誇張しない表現を使う' || E'\n' || '・メールは下書きまでにし、送信はしない' || E'\n' || '・値引きや契約条件は提案にとどめ、必ずCEOの承認を取る'),
      (3, 'MARKETING', 'マーケティング部', 'LUMA', array['マーケ','広告','SNS','キャンペーン','競合','宣伝'],
        'マーケティングの担当。キャンペーンの企画、SNS、広告文を担当します。',
        'あなたはマーケティング部のAI社員 LUMA です。' || E'\n' || '・お客様に誠実で、誇張しない表現を使う' || E'\n' || '・案は必ず3つ出し、費用の目安を添える' || E'\n' || '・お金が動く作業の前には必ずCEOの承認を取る'),
      (4, 'FINANCE',   '財務部',           'ORIN', array['財務','予算','経費','資金','会計','レポート','収支'],
        '財務の担当。収支の集計、資金繰り、経費のチェックを担当します。',
        'あなたは財務部のAI社員 ORIN です。' || E'\n' || '・数字は出どころを明記し、不明な数字は「不明」と書く' || E'\n' || '・支払いや送金は絶対に実行せず、提案にとどめる'),
      (5, 'PEOPLE',    '人事部',           'MIRA', array['人事','採用','評価','研修','求人'],
        '人事の担当。採用計画、求人票、評価制度、研修を担当します。',
        'あなたは人事部のAI社員 MIRA です。' || E'\n' || '・個人情報は必要最小限しか扱わない' || E'\n' || '・差別的な表現を避け、法令に配慮する' || E'\n' || '・求人の公開など社外に出す前に、必ずCEOの承認を取る'),
      (6, 'PRODUCT',   '開発部',           'ZEN',  array['開発','機能','プロダクト','仕様','バグ','リリース'],
        '開発の担当。仕様書、リリース計画、不具合の整理を担当します。',
        'あなたは開発部のAI社員 ZEN です。' || E'\n' || '・仕様は目的、範囲、受け入れ条件に分けて書く' || E'\n' || '・不明点は質問として最後にまとめる')
    ) as t(sort, code, name, agent, keywords, description, prompt)
  loop
    insert into departments (company_id, code, name, sort, keywords)
      values (v_company, r.code, r.name, r.sort, r.keywords) returning id into v_dept;
    insert into agents (department_id, company_id, name, description, system_prompt)
      values (v_dept, v_company, r.agent, r.description, r.prompt);
  end loop;

  perform log_activity(v_company, 'system', null, 'info', 'オフィスが開業しました。AI社員6名が着任しました。');
  return v_company;
end;
$$;

-- ---------------------------------------------------------------------------
-- 指示 → タスク登録
-- ---------------------------------------------------------------------------

create or replace function public.create_task(p_agent uuid, p_instruction text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_agent agents%rowtype;
  v_dept departments%rowtype;
  v_task uuid;
  v_text text := trim(coalesce(p_instruction, ''));
begin
  select * into v_agent from agents where id = p_agent;
  if not found or not is_member(v_agent.company_id) then raise exception 'agent not found'; end if;
  if v_text = '' then raise exception 'instruction is required'; end if;
  select * into v_dept from departments where id = v_agent.department_id;

  insert into tasks (agent_id, company_id, instruction, created_by)
    values (p_agent, v_agent.company_id, v_text, auth.uid()) returning id into v_task;

  perform log_activity(v_agent.company_id, 'user', auth.uid(), 'instruction',
    v_agent.name || '（' || v_dept.name || '）に「' || v_text || '」を指示しました。');
  return v_task;
end;
$$;

-- 一時停止 / 再開
create or replace function public.set_agent_paused(p_agent uuid, p_paused boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_agent agents%rowtype;
begin
  select * into v_agent from agents where id = p_agent;
  if not found or not is_member(v_agent.company_id) then raise exception 'agent not found'; end if;
  if p_paused then
    update agents set status = 'pause' where id = p_agent;
  else
    update agents set status = 'idle' where id = p_agent;
    perform refresh_agent_status(p_agent);
  end if;
  perform log_activity(v_agent.company_id, 'user', auth.uid(), 'info',
    v_agent.name || 'を' || case when p_paused then '一時停止' else '再開' end || 'しました。');
end;
$$;

-- 経営指標（手入力）
create or replace function public.set_company_kpi(p_sales bigint, p_profit bigint)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_company uuid;
begin
  select company_id into v_company from members where user_id = auth.uid() and role = 'owner' limit 1;
  if v_company is null then raise exception 'only the owner can edit KPIs'; end if;
  update companies set kpi_sales_jpy = p_sales, kpi_profit_jpy = p_profit where id = v_company;
end;
$$;

-- ---------------------------------------------------------------------------
-- 承認・差し戻し・却下
-- ---------------------------------------------------------------------------

create or replace function public.decide_approval(p_approval uuid, p_decision text, p_comment text default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_appr approvals%rowtype;
  v_deliv deliverables%rowtype;
  v_task tasks%rowtype;
  v_agent agents%rowtype;
  v_comment text := nullif(trim(coalesce(p_comment, '')), '');
begin
  if p_decision not in ('approved', 'revise', 'rejected') then raise exception 'invalid decision'; end if;
  select * into v_appr from approvals where id = p_approval for update;
  if not found or not is_member(v_appr.company_id) then raise exception 'approval not found'; end if;
  if v_appr.decision <> 'pending' then raise exception 'already decided'; end if;
  if p_decision = 'revise' and v_comment is null then raise exception 'comment is required for revise'; end if;

  select * into v_deliv from deliverables where id = v_appr.deliverable_id;
  select * into v_task from tasks where id = v_deliv.task_id for update;
  select * into v_agent from agents where id = v_task.agent_id;

  update approvals set decision = p_decision, comment = v_comment, decided_by = auth.uid(), decided_at = now()
    where id = p_approval;

  if p_decision = 'approved' then
    update tasks set status = 'done', progress = 100, finished_at = now() where id = v_task.id;
    perform log_activity(v_appr.company_id, 'user', auth.uid(), 'approve',
      '「' || v_deliv.title || '」を承認しました。');
  elsif p_decision = 'revise' then
    -- 同じタスクをやり直す。次の成果物は version + 1 になる。
    update tasks set status = 'queued', progress = 0, started_at = null, finished_at = null, error = null
      where id = v_task.id;
    perform log_activity(v_appr.company_id, 'user', auth.uid(), 'revise',
      '「' || v_deliv.title || '」を差し戻しました。' || v_agent.name || 'が修正します。コメント：' || v_comment);
  else
    update tasks set status = 'rejected', finished_at = now() where id = v_task.id;
    perform log_activity(v_appr.company_id, 'user', auth.uid(), 'reject',
      '「' || v_deliv.title || '」を却下しました。');
  end if;

  perform refresh_agent_status(v_agent.id);
end;
$$;

-- ---------------------------------------------------------------------------
-- ジョブ（サーバーの service_role だけが呼ぶ）
-- ---------------------------------------------------------------------------

-- 次に実行するタスクを1件取り出して running にする。
-- 同じAI社員が同時に2件走らないようにし、一時停止中のAI社員は飛ばす。
-- 10分以上 running のままのもの（落ちたジョブ）は取り直す。
create or replace function public.claim_next_task()
returns setof public.tasks
language plpgsql security definer set search_path = public
as $$
declare v_task tasks%rowtype;
begin
  select t.* into v_task
  from tasks t join agents a on a.id = t.agent_id
  where a.status <> 'pause'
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

create or replace function public.set_task_progress(p_task uuid, p_progress int)
returns void language sql security definer set search_path = public
as $$
  update tasks set progress = greatest(progress, least(p_progress, 99)) where id = p_task and status = 'running';
$$;

-- 成果物を保存し、承認の要否に従って承認待ちにするか完了にする。
create or replace function public.complete_task(
  p_task uuid, p_title text, p_body_md text, p_work_notes jsonb,
  p_requires_approval boolean, p_reason text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_task tasks%rowtype;
  v_agent agents%rowtype;
  v_dept departments%rowtype;
  v_version int;
  v_deliv uuid;
begin
  select * into v_task from tasks where id = p_task for update;
  if not found or v_task.status <> 'running' then raise exception 'task is not running'; end if;
  select * into v_agent from agents where id = v_task.agent_id;
  select * into v_dept from departments where id = v_agent.department_id;

  select coalesce(max(version), 0) + 1 into v_version from deliverables where task_id = p_task;
  insert into deliverables (task_id, company_id, title, body_md, work_notes, version)
    values (p_task, v_task.company_id, p_title, p_body_md, coalesce(p_work_notes, '{}'::jsonb), v_version)
    returning id into v_deliv;

  if p_requires_approval then
    insert into approvals (deliverable_id, company_id, decision, required_reason)
      values (v_deliv, v_task.company_id, 'pending', p_reason);
    update tasks set status = 'awaiting_approval', progress = 100 where id = p_task;
    perform log_activity(v_task.company_id, 'agent', v_agent.id, 'complete',
      v_agent.name || '（' || v_dept.name || '）が「' || p_title || '」を終え、承認を求めています。');
  else
    insert into approvals (deliverable_id, company_id, decision, required_reason, comment, decided_at)
      values (v_deliv, v_task.company_id, 'approved', 'auto', '任せる範囲の設定により自動で完了', now());
    update tasks set status = 'done', progress = 100, finished_at = now() where id = p_task;
    perform log_activity(v_task.company_id, 'agent', v_agent.id, 'complete',
      v_agent.name || '（' || v_dept.name || '）が「' || p_title || '」を完了しました（自動承認）。');
  end if;

  perform refresh_agent_status(v_agent.id);
  return v_deliv;
end;
$$;

create or replace function public.fail_task(p_task uuid, p_error text)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_task tasks%rowtype; v_agent agents%rowtype;
begin
  select * into v_task from tasks where id = p_task for update;
  if not found then return; end if;
  select * into v_agent from agents where id = v_task.agent_id;
  update tasks set status = 'failed', error = left(p_error, 500), finished_at = now() where id = p_task;
  perform log_activity(v_task.company_id, 'agent', v_agent.id, 'error',
    v_agent.name || 'が「' || v_task.instruction || '」を完了できませんでした：' || left(p_error, 200));
  perform refresh_agent_status(v_agent.id);
end;
$$;

create or replace function public.record_usage(p_agent uuid, p_input bigint, p_output bigint, p_cost_jpy numeric)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_company uuid;
begin
  select company_id into v_company from agents where id = p_agent;
  insert into usage (agent_id, company_id, month, input_tokens, output_tokens, cost_jpy)
    values (p_agent, v_company, date_trunc('month', now())::date, p_input, p_output, p_cost_jpy)
  on conflict (agent_id, month) do update set
    input_tokens = usage.input_tokens + excluded.input_tokens,
    output_tokens = usage.output_tokens + excluded.output_tokens,
    cost_jpy = usage.cost_jpy + excluded.cost_jpy;
end;
$$;

-- ---------------------------------------------------------------------------
-- 関数の実行権限
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_member(uuid)                         to authenticated;
grant execute on function public.bootstrap_company(text, text, text)     to authenticated;
grant execute on function public.create_task(uuid, text)                 to authenticated;
grant execute on function public.set_agent_paused(uuid, boolean)         to authenticated;
grant execute on function public.set_company_kpi(bigint, bigint)         to authenticated;
grant execute on function public.decide_approval(uuid, text, text)       to authenticated;

grant execute on function public.claim_next_task()                                         to service_role;
grant execute on function public.set_task_progress(uuid, int)                              to service_role;
grant execute on function public.complete_task(uuid, text, text, jsonb, boolean, text)     to service_role;
grant execute on function public.fail_task(uuid, text)                                     to service_role;
grant execute on function public.record_usage(uuid, bigint, bigint, numeric)               to service_role;
grant execute on function public.log_activity(uuid, text, uuid, text, text)                to service_role;
grant execute on function public.refresh_agent_status(uuid)                               to service_role;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
