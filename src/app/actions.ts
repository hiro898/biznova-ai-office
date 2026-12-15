"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/data";
import { processQueue } from "@/lib/jobs";
import { routeByKeywords, routeWithClaude, type RouteCandidate } from "@/lib/ai/route";

export interface ActionResult {
  ok: boolean;
  message: string;
}

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000";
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
  if (error) return { ok: false, message: `送信できませんでした：${error.message}` };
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
    supabase.from("agents").select("id, name, department_id, description, status"),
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

  const { error } = await supabase.rpc("create_task", { p_agent: t.agentId, p_instruction: instruction });
  if (error) return { ok: false, message: `指示を登録できませんでした：${error.message}` };

  // 応答を返したあとに実行を始める（SPEC §6-2: 待機中ならすぐ running になる）
  after(() => processQueue());

  revalidatePath("/", "layout");
  const message =
    t.status === "idle"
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
  if (error) return { ok: false, message: error.message };
  if (!paused) after(() => processQueue());
  revalidatePath("/", "layout");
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
  if (error) return { ok: false, message: error.message.includes("owner") ? "経営指標を変えられるのはオーナーだけです。" : error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "保存しました。" };
}
