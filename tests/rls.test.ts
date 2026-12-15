/**
 * RLS の確認（ローカル Supabase が必要: npx supabase start）。
 * 2つの会社を作り、互いのデータが読めない・書けないことを確かめる。
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const run = ANON && SERVICE ? describe : describe.skip;

async function userClient(admin: SupabaseClient, email: string) {
  const password = "pw-" + Math.random().toString(36).slice(2);
  await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return c;
}

run("RLS", () => {
  let a: SupabaseClient, b: SupabaseClient, anon: SupabaseClient;
  let companyA: string;
  beforeAll(async () => {
    const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
    const tag = Date.now();
    a = await userClient(admin, `a-${tag}@example.com`);
    b = await userClient(admin, `b-${tag}@example.com`);
    anon = createClient(URL, ANON, { auth: { persistSession: false } });
    companyA = (await a.rpc("bootstrap_company", { p_name: "A社" })).data;
    await b.rpc("bootstrap_company", { p_name: "B社" });
    const { data: agents } = await a.from("agents").select("id").limit(1);
    await a.rpc("create_task", { p_agent: agents![0].id, p_instruction: "A社の秘密の作業" });
  });

  it("自分の会社の6部署・6人だけ見える", async () => {
    expect((await a.from("departments").select("id")).data).toHaveLength(6);
    expect((await a.from("agents").select("id")).data).toHaveLength(6);
    expect((await b.from("companies").select("name")).data).toEqual([{ name: "B社" }]);
  });

  it("他社のタスク・ログは読めない", async () => {
    expect((await b.from("tasks").select("id").eq("company_id", companyA)).data).toEqual([]);
    expect((await b.from("activity_log").select("id").eq("company_id", companyA)).data).toEqual([]);
  });

  it("未ログインでは何も読めない", async () => {
    expect((await anon.from("companies").select("id")).data).toEqual([]);
    expect((await anon.from("tasks").select("id")).data).toEqual([]);
  });

  it("テーブルへの直接書き込みはできない", async () => {
    const { error } = await a.from("tasks").update({ status: "done" }).eq("company_id", companyA);
    expect(error).not.toBeNull();
    const ins = await a.from("activity_log").insert({ company_id: companyA, actor: "user", text: "x" });
    expect(ins.error).not.toBeNull();
  });

  it("他社のAI社員には指示できない", async () => {
    const { data: agentsA } = await a.from("agents").select("id").limit(1);
    const { error } = await b.rpc("create_task", { p_agent: agentsA![0].id, p_instruction: "乗っ取り" });
    expect(error?.message).toContain("agent not found");
  });

  it("ジョブ用の関数は利用者から呼べない", async () => {
    const { error } = await a.rpc("claim_next_task");
    expect(error).not.toBeNull();
    const c = await a.rpc("complete_task", { p_task: "00000000-0000-0000-0000-000000000000", p_title: "t", p_body_md: "b", p_work_notes: {}, p_requires_approval: false, p_reason: "auto" });
    expect(c.error).not.toBeNull();
  });

  it("一時停止と再開", async () => {
    const { data: ag } = await a.from("agents").select("id").eq("name", "ZEN").single();
    await a.rpc("set_agent_paused", { p_agent: ag!.id, p_paused: true });
    expect((await a.from("agents").select("status").eq("id", ag!.id).single()).data?.status).toBe("pause");
    await a.rpc("set_agent_paused", { p_agent: ag!.id, p_paused: false });
    expect((await a.from("agents").select("status").eq("id", ag!.id).single()).data?.status).toBe("idle");
  });

  it("差し戻しはコメント必須", async () => {
    const { error } = await a.rpc("decide_approval", { p_approval: "00000000-0000-0000-0000-000000000000", p_decision: "revise", p_comment: "" });
    expect(error).not.toBeNull();
  });

  it("他社のAI社員の設定は変えられない", async () => {
    const { data: agentsA } = await a.from("agents").select("id").limit(1);
    const { error } = await b.rpc("update_agent_settings", { p_agent: agentsA![0].id, p_system_prompt: "x", p_autonomy: "auto", p_tools: {}, p_budget: 1 });
    expect(error?.message).toContain("agent not found");
  });

  it("設定の保存：知らないツールは捨て、任せる範囲は3つだけ", async () => {
    const { data: ag } = await a.from("agents").select("id").eq("name", "NOVA").single();
    const bad = await a.rpc("update_agent_settings", { p_agent: ag!.id, p_system_prompt: "x", p_autonomy: "yolo", p_tools: {}, p_budget: 1000 });
    expect(bad.error).not.toBeNull();
    const ok = await a.rpc("update_agent_settings", { p_agent: ag!.id, p_system_prompt: "方針", p_autonomy: "important", p_tools: { web_search: true, rm_rf: true }, p_budget: 1000 });
    expect(ok.error).toBeNull();
    const { data } = await a.from("agents").select("autonomy, tools, monthly_budget_jpy").eq("id", ag!.id).single();
    expect(data).toEqual({ autonomy: "important", tools: { web_search: true, drive: false, slack: false, accounting: false }, monthly_budget_jpy: 1000 });
  });

  it("予算の90%で止まり、再開もできない", async () => {
    const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
    const { data: ag } = await a.from("agents").select("id, company_id").eq("name", "MIRA").single();
    await admin.rpc("record_usage", { p_agent: ag!.id, p_input: 1, p_output: 1, p_cost_jpy: 2700 }); // 3000円の90%
    await a.rpc("create_task", { p_agent: ag!.id, p_instruction: "採用計画" });
    // 他社のタスクが先に取り出されることがあるので、空になるまで取り出す
    for (let i = 0; i < 10; i++) {
      const { data } = await admin.rpc("claim_next_task");
      if (!data?.length) break;
      expect(data[0].agent_id).not.toBe(ag!.id);
    }
    const { data: after } = await a.from("agents").select("status, paused_reason").eq("id", ag!.id).single();
    expect(after).toEqual({ status: "pause", paused_reason: "budget" });
    const resume = await a.rpc("set_agent_paused", { p_agent: ag!.id, p_paused: false });
    expect(resume.error?.message).toContain("over budget");
    const { data: log } = await a.from("activity_log").select("text").eq("kind", "error");
    expect(log!.some((l) => l.text.includes("MIRA") && l.text.includes("90%"))).toBe(true);
  });
});
