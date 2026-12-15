"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { currentMonth, requireSession } from "@/lib/data";
import { processQueue } from "@/lib/jobs";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/site";
import { syncFreeeKpi } from "@/lib/integrations/kpi";
import { isProvider } from "@/lib/integrations/providers";
import { routeByKeywords, routeWithClaude, type RouteCandidate } from "@/lib/ai/route";

export interface ActionResult {
  ok: boolean;
  message: string;
}


// ---------------------------------------------------------------------------
// ログイン（メールのマジックリンク）
// ---------------------------------------------------------------------------

export async function signInWithEmail(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim());
  if (!email.success) return { ok: false, message: "メールアドレスを正しく入力してください。" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback` },
  });
  if (error) {
    // 本番は招待制（Supabase で新規登録を止める）。登録されていないメールにはこの案内を出す
    if (/signups? not allowed|not allowed for otp/i.test(error.message)) {
      return { ok: false, message: "このメールアドレスは登録されていません。管理者に追加を頼んでください。" };
    }
    if (error.status === 429 || /rate limit/i.test(error.message)) {
      return { ok: false, message: "メールの送信回数の上限に達しました。しばらく（1時間ほど）待ってからお試しください。" };
    }
    console.error("[signIn] otp failed", error.status, error.message);
    return { ok: false, message: "ログイン用のメールを送れませんでした。時間をおいてお試しください。" };
  }
  return { ok: true, message: "ログイン用のリンクをメールで送りました。メールを開いてリンクを押してください。" };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ---------------------------------------------------------------------------
// 初回設定：会社を作る
// ---------------------------------------------------------------------------

export async function createCompany(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const name = String(formData.get("name") ?? "").trim();
  const profile = String(formData.get("profile") ?? "").trim();
  const displayName = String(formData.get("displayName") ?? "").trim();
  if (!name) return { ok: false, message: "会社名を入力してください。" };
  if (name.length > 100 || profile.length > 4000 || displayName.length > 40) {
    return { ok: false, message: "入力が長すぎます。" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("bootstrap_company", {
    p_name: name,
    p_profile: profile,
    p_display_name: displayName,
  });
  if (error && !error.message.includes("already a member")) {
    return { ok: false, message: `会社を作れませんでした：${error.message}` };
  }
  redirect("/");
}

// ---------------------------------------------------------------------------
// 指示 → タスク登録 → バックグラウンドで実行
// ---------------------------------------------------------------------------

export async function submitInstruction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult & { deptId?: string }> {
  await requireSession();
  const instruction = String(formData.get("instruction") ?? "").trim();
  const selectedDeptId = String(formData.get("deptId") ?? "");
  if (!instruction) return { ok: false, message: "指示を入力してください。" };
  if (instruction.length > 2000) return { ok: false, message: "指示は2000文字以内にしてください。" };

  const supabase = await createClient();
  const [{ data: depts }, { data: agents }] = await Promise.all([
    supabase.from("departments").select("id, code, name, keywords").order("sort"),
    supabase.from("agents").select("id, name, department_id, description, status, monthly_budget_jpy"),
  ]);
  const candidates: (RouteCandidate & { deptId: string; status: string })[] = (depts ?? []).flatMap((d) => {
    const a = (agents ?? []).find((x) => x.department_id === d.id);
    return a
      ? [{ agentId: a.id, deptId: d.id, code: d.code, name: d.name, agent: a.name, keywords: d.keywords, description: a.description, status: a.status }]
      : [];
  });
  if (!candidates.length) return { ok: false, message: "AI社員が見つかりません。" };

  // SPEC §6-1: 部署名・キーワード → Claude に選ばせる → 選択中の部署
  const target =
    routeByKeywords(instruction, candidates) ??
    (await routeWithClaude(instruction, candidates)) ??
    candidates.find((c) => c.deptId === selectedDeptId) ??
    candidates[0];
  const t = candidates.find((c) => c.agentId === target.agentId)!;
  const budget = (agents ?? []).find((a) => a.id === t.agentId)?.monthly_budget_jpy ?? 0;
  const { data: usage } = await supabase
    .from("usage")
    .select("cost_jpy")
    .eq("agent_id", t.agentId)
    .eq("month", currentMonth())
    .maybeSingle();
  const overBudget = Number(usage?.cost_jpy ?? 0) >= budget * 0.9;

  const { error } = await supabase.rpc("create_task", { p_agent: t.agentId, p_instruction: instruction });
  if (error) return { ok: false, message: `指示を登録できませんでした：${error.message}` };

  // 応答を返したあとに実行を始める（SPEC §6-2: 待機中ならすぐ running になる）
  after(() => processQueue());

  revalidatePath("/", "layout");
  const message = overBudget
    ? `${t.agent}（${t.name}）は今月の予算の90%に達しているため、「${instruction}」は予定に入れました。予算を見直して再開すると始めます。`
    : t.status === "idle"
      ? `${t.agent}（${t.name}）が「${instruction}」に着手します。`
      : t.status === "pause"
        ? `${t.agent}（${t.name}）は一時停止中です。「${instruction}」を予定に追加しました。`
        : `${t.agent}（${t.name}）の予定に「${instruction}」を追加しました。`;
  return { ok: true, message, deptId: t.deptId };
}

// ---------------------------------------------------------------------------
// 承認・差し戻し・却下
// ---------------------------------------------------------------------------

const DecisionSchema = z.object({
  approvalId: z.uuid(),
  decision: z.enum(["approved", "revise", "rejected"]),
  comment: z.string().max(2000).optional(),
});

export async function decideApproval(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireSession();
  const parsed = DecisionSchema.safeParse({
    approvalId: formData.get("approvalId"),
    decision: formData.get("decision"),
    comment: String(formData.get("comment") ?? "").trim() || undefined,
  });
  if (!parsed.success) return { ok: false, message: "入力が正しくありません。" };
  const { approvalId, decision, comment } = parsed.data;
  if (decision === "revise" && !comment) {
    return { ok: false, message: "修正の内容をコメント欄に書いてください。" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_approval", {
    p_approval: approvalId,
    p_decision: decision,
    p_comment: comment ?? null,
  });
  if (error) {
    if (error.message.includes("already decided")) return { ok: false, message: "この成果物はすでに判断済みです。" };
    return { ok: false, message: `保存できませんでした：${error.message}` };
  }

  if (decision === "revise") after(() => processQueue());
  revalidatePath("/", "layout");
  return {
    ok: true,
    message:
      decision === "approved"
        ? "承認しました。"
        : decision === "revise"
          ? "コメントを付けて修正を依頼しました。"
          : "却下しました。この案件は終了します。",
  };
}

// ---------------------------------------------------------------------------
// AI社員の一時停止・再開
// ---------------------------------------------------------------------------

export async function setAgentPaused(agentId: string, paused: boolean): Promise<ActionResult> {
  await requireSession();
  if (!z.uuid().safeParse(agentId).success) return { ok: false, message: "入力が正しくありません。" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_agent_paused", { p_agent: agentId, p_paused: paused });
  if (error) {
    if (error.message.includes("over budget")) {
      return { ok: false, message: "今月の予算の90%に達しているため再開できません。設定で予算を見直してください。" };
    }
    return { ok: false, message: error.message };
  }
  if (!paused) after(() => processQueue());
  // 画面の更新は呼び出し側（router.refresh）と Realtime に任せる
  return { ok: true, message: paused ? "一時停止しました。" : "再開しました。" };
}

// ---------------------------------------------------------------------------
// 経営指標（フェーズ3までは手入力）
// ---------------------------------------------------------------------------

export async function saveKpi(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const toNum = (v: FormDataEntryValue | null) => {
    const s = String(v ?? "").replace(/[,¥\s円]/g, "");
    if (s === "") return null;
    const n = Number(s);
    return Number.isFinite(n) ? Math.round(n) : NaN;
  };
  const sales = toNum(formData.get("sales"));
  const profit = toNum(formData.get("profit"));
  if (Number.isNaN(sales) || Number.isNaN(profit)) return { ok: false, message: "数字で入力してください。" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_company_kpi", { p_sales: sales, p_profit: profit });
  if (error) {
    if (error.message.includes("owner")) return { ok: false, message: "経営指標を変えられるのはオーナーだけです。" };
    if (error.message.includes("freee")) return { ok: false, message: "freee につながっている間は、freee の数字を使います。" };
    return { ok: false, message: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "保存しました。" };
}

// ---------------------------------------------------------------------------
// AI社員の設定（SPEC §4-3）
// ---------------------------------------------------------------------------

const SettingsSchema = z.object({
  agentId: z.uuid(),
  systemPrompt: z.string().trim().min(1, "役割と指示を入力してください。").max(8000, "役割と指示は8000文字以内にしてください。"),
  autonomy: z.enum(["every", "important", "auto"]),
  budget: z.number({ error: "予算を数字で入力してください。" })
    .int("予算は円単位の整数で入力してください。")
    .min(0, "予算は0円以上にしてください。")
    .max(10_000_000, "予算は1000万円以下にしてください。"),
});

export async function saveAgentSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const parsed = SettingsSchema.safeParse({
    agentId: formData.get("agentId"),
    systemPrompt: String(formData.get("systemPrompt") ?? ""),
    autonomy: formData.get("autonomy"),
    budget: (() => {
      const v = String(formData.get("budget") ?? "").replace(/[,¥\s円]/g, "");
      return v === "" ? NaN : Number(v);
    })(),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "入力が正しくありません。" };
  const { agentId, systemPrompt, autonomy, budget } = parsed.data;
  const tools = Object.fromEntries(["web_search", "drive", "slack", "accounting"].map((k) => [k, formData.get(`tool_${k}`) === "on"]));

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_agent_settings", {
    p_agent: agentId,
    p_system_prompt: systemPrompt,
    p_autonomy: autonomy,
    p_tools: tools,
    p_budget: budget,
  });
  if (error) {
    if (error.message.includes("only the owner")) return { ok: false, message: "AI社員の設定を変えられるのはオーナーだけです。" };
    return { ok: false, message: `保存できませんでした：${error.message}` };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "設定を保存しました。" };
}

// ---------------------------------------------------------------------------
// 外部サービスとの連携（フェーズ3）。接続はオーナーだけ、会社全体で1つ
// ---------------------------------------------------------------------------

export async function disconnectIntegration(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireSession();
  const provider = String(formData.get("provider") ?? "");
  if (!isProvider(provider)) return { ok: false, message: "不明な連携です。" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("disconnect_integration", { p_provider: provider });
  if (error) return { ok: false, message: error.message.includes("owner") ? "連携を変えられるのはオーナーだけです。" : "外せませんでした。" };
  revalidatePath("/", "layout");
  return { ok: true, message: "連携を外しました。" };
}

export async function selectFreeeCompany(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const session = await requireSession();
  const id = Number(formData.get("freee_company_id"));
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, message: "事業所を選んでください。" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("select_freee_company", { p_freee_company: id });
  if (error) return { ok: false, message: error.message.includes("owner") ? "連携を変えられるのはオーナーだけです。" : "事業所を変えられませんでした。" };
  const r = await syncFreeeKpi(createAdminClient(), session.company.id);
  revalidatePath("/", "layout");
  return r.ok ? { ok: true, message: `事業所を変えました。${r.message}` } : { ok: false, message: r.message };
}

/** 経営指標を freee から取り直す。誰でも押せるが、読むだけ */
export async function refreshFreeeKpi(): Promise<ActionResult> {
  const session = await requireSession();
  const r = await syncFreeeKpi(createAdminClient(), session.company.id);
  revalidatePath("/", "layout");
  return r;
}
