-- フェーズ3: 外部サービスとの連携（Googleドライブ、Slack、freee）。すべて読み取りのみ。

create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  provider text not null check (provider in ('google_drive', 'slack', 'freee')),
  status text not null default 'connected' check (status in ('connected', 'error')),
  account_label text not null default '',   -- 画面に出す接続先の名前（ワークスペース名、事業所名など）
  config jsonb not null default '{}'::jsonb, -- 例: freee の事業所ID
  last_error text,
  connected_by uuid references auth.users(id) on delete set null,
  connected_at timestamptz not null default now(),
  unique (company_id, provider)
);

-- トークンは別テーブルに、アプリ側で暗号化して保存する。
-- RLS は有効でポリシーなし = 利用者からは読めない。サーバー（service_role）だけが触る。
create table public.integration_secrets (
  integration_id uuid primary key references public.integrations(id) on delete cascade,
  access_token_enc text not null,
  refresh_token_enc text,
  expires_at timestamptz
);

alter table public.integrations enable row level security;
alter table public.integration_secrets enable row level security;
create policy "members read" on public.integrations for select to authenticated using (public.is_member(company_id));
revoke all on public.integration_secrets from anon, authenticated;
revoke insert, update, delete on public.integrations from anon, authenticated;

-- 経営指標の出どころ
alter table public.companies
  add column kpi_source text not null default 'manual' check (kpi_source in ('manual', 'freee')),
  add column kpi_period text,          -- 例: 2026-12
  add column kpi_synced_at timestamptz;

-- freee から取った経営指標を保存（サーバーだけ）
create or replace function public.set_company_kpi_from_source(
  p_company uuid, p_source text, p_sales bigint, p_profit bigint, p_period text)
returns void
language sql security definer set search_path = public
as $$
  update companies set kpi_sales_jpy = p_sales, kpi_profit_jpy = p_profit, kpi_source = p_source,
    kpi_period = p_period, kpi_synced_at = now()
  where id = p_company;
$$;

-- 手入力は freee につながっていないときだけ
create or replace function public.set_company_kpi(p_sales bigint, p_profit bigint)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_company uuid;
begin
  select company_id into v_company from members where user_id = auth.uid() and role = 'owner' limit 1;
  if v_company is null then raise exception 'only the owner can edit KPIs'; end if;
  if exists (select 1 from integrations where company_id = v_company and provider = 'freee') then
    raise exception 'KPIs come from freee';
  end if;
  update companies set kpi_sales_jpy = p_sales, kpi_profit_jpy = p_profit, kpi_source = 'manual',
    kpi_period = null, kpi_synced_at = now()
  where id = v_company;
end;
$$;

revoke execute on function public.set_company_kpi_from_source(uuid, text, bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.set_company_kpi_from_source(uuid, text, bigint, bigint, text) to service_role;
revoke execute on function public.set_company_kpi(bigint, bigint) from public, anon;
grant execute on function public.set_company_kpi(bigint, bigint) to authenticated;

-- 連携を外す（オーナーだけ）。トークンも一緒に消える（on delete cascade）
create or replace function public.disconnect_integration(p_provider text)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_company uuid;
begin
  select company_id into v_company from members where user_id = auth.uid() and role = 'owner' limit 1;
  if v_company is null then raise exception 'only the owner can manage integrations'; end if;
  delete from integrations where company_id = v_company and provider = p_provider;
  if not found then raise exception 'not connected'; end if;
  if p_provider = 'freee' then
    update companies set kpi_source = 'manual', kpi_period = null where id = v_company;
  end if;
  perform log_activity(v_company, 'user', auth.uid(), 'info',
    case p_provider when 'google_drive' then 'Googleドライブ' when 'slack' then 'Slack' else 'freee' end
    || 'との連携を外しました。');
end;
$$;

-- freee の事業所を選び直す（オーナーだけ。接続時に取った一覧の中からだけ選べる）
create or replace function public.select_freee_company(p_freee_company bigint)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_company uuid; v_integ integrations; v_name text;
begin
  select company_id into v_company from members where user_id = auth.uid() and role = 'owner' limit 1;
  if v_company is null then raise exception 'only the owner can manage integrations'; end if;
  select * into v_integ from integrations where company_id = v_company and provider = 'freee';
  if v_integ.id is null then raise exception 'not connected'; end if;
  select c->>'name' into v_name from jsonb_array_elements(coalesce(v_integ.config->'companies', '[]'::jsonb)) c
    where (c->>'id')::bigint = p_freee_company;
  if v_name is null then raise exception 'unknown freee company'; end if;
  update integrations set config = config || jsonb_build_object('freee_company_id', p_freee_company), account_label = v_name
    where id = v_integ.id;
end;
$$;

revoke execute on function public.disconnect_integration(text) from public, anon;
grant execute on function public.disconnect_integration(text) to authenticated;
revoke execute on function public.select_freee_company(bigint) from public, anon;
grant execute on function public.select_freee_company(bigint) to authenticated;

alter publication supabase_realtime add table public.integrations;
