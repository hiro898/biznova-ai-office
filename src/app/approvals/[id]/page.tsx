import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/data";
import { Logo } from "@/components/Logo";
import { Markdown } from "@/components/Markdown";
import type { Approval, Deliverable, Task } from "@/lib/types";
import { DecisionForm } from "./DecisionForm";

export const metadata = { title: "承認レビュー | BIZNOVA" };

const STATUS = {
  pending: { label: "承認待ち", color: "var(--color-approve)" },
  approved: { label: "承認済み", color: "var(--color-accent)" },
  revise: { label: "修正依頼中", color: "var(--color-ink-3)" },
  rejected: { label: "却下", color: "var(--color-sub)" },
} as const;

const REASON: Record<Approval["required_reason"], string> = {
  policy: "任せる範囲が「毎回あなたが承認」のため",
  money: "お金が動く作業のため（どの設定でも承認が必要）",
  external: "社外に出す成果物のため（どの設定でも承認が必要）",
  unclassified: "AIが作業の種類を判定できなかったため、念のため",
  auto: "任せる範囲の設定により自動で完了",
};

const TOOL_LABEL: Record<string, string> = { web_search: "Web検索" };

export default async function ApprovalPage({ params }: PageProps<"/approvals/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await requireSession();
  const supabase = await createClient();

  const { data: approval } = await supabase.from("approvals").select("*").eq("id", id).maybeSingle<Approval>();
  if (!approval) notFound();
  const { data: deliverable } = await supabase.from("deliverables").select("*").eq("id", approval.deliverable_id).single<Deliverable>();
  if (!deliverable) notFound();
  const [{ data: task }, { data: versions }] = await Promise.all([
    supabase.from("tasks").select("*, agents(name, departments(name))").eq("id", deliverable.task_id).single(),
    supabase
      .from("deliverables")
      .select("id, version, created_at, approvals(id, decision, comment, decided_at)")
      .eq("task_id", deliverable.task_id)
      .order("version"),
  ]);
  const t = task as (Task & { agents: { name: string; departments: { name: string } } }) | null;
  if (!t) notFound();

  const agentName = t.agents.name;
  const deptName = t.agents.departments.name;
  const st = STATUS[approval.decision];
  const notes = deliverable.work_notes ?? {};

  type VersionRow = { id: string; version: number; approvals: { id: string; decision: Approval["decision"]; comment: string | null }[] };
  const history = ((versions ?? []) as VersionRow[]).filter((v) => v.version < deliverable.version);

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center gap-4 border-b border-line-soft bg-chrome px-4 py-3.5 sm:px-7">
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-[10px] border border-line px-3.5 text-[13px] text-ink-3 no-underline hover:text-ink">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          オフィスに戻る
        </Link>
        <Logo size={22} />
        <span className="font-display text-base font-bold tracking-[0.14em]">BIZNOVA</span>
        <span className="text-[13px] text-sub">承認レビュー</span>
      </header>

      <main className="mx-auto box-border flex max-w-[1280px] flex-wrap gap-7 px-4 py-8 sm:px-7">
        <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border px-2.5 py-[3px] text-[11px]" style={{ color: st.color, borderColor: st.color }}>
                {st.label}
              </span>
              <span className="text-xs text-sub">
                {deptName} · 担当AI {agentName} · 第{deliverable.version}版
              </span>
            </div>
            <h1 className="m-0 text-[28px] leading-snug font-bold">{deliverable.title}</h1>
            <p className="m-0 leading-relaxed text-ink-4">
              指示：「{t.instruction}」。{agentName}が作った成果物です。中身を確認して、承認するか修正を依頼してください。
            </p>
            {notes.revision_comment && (
              <p className="m-0 text-[13px] text-ink-4">
                第{notes.revision_of}版への修正依頼：「{notes.revision_comment}」を反映した版です。
              </p>
            )}
          </div>

          <article className="rounded-[14px] border border-line bg-panel p-5 sm:p-6">
            <Markdown>{deliverable.body_md}</Markdown>
          </article>

          <div className="rounded-[14px] border border-dashed border-line-strong bg-chrome p-5">
            <h2 className="m-0 mb-3 text-[15px] font-bold">{agentName}の作業メモ</h2>
            {notes.mock && (
              <p className="m-0 mb-2 text-[13px] text-approve">試作モード（AI_MOCK）の応答です。Claude は呼ばれていません。</p>
            )}
            {notes.notes && notes.notes.length > 0 ? (
              <ol className="m-0 list-decimal pl-5 text-[13px] leading-[1.8] text-ink-4">
                {notes.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ol>
            ) : (
              <p className="m-0 text-[13px] text-sub">作業メモはありません。</p>
            )}
            <h3 className="m-0 mt-4 mb-2 text-[13px] font-bold">使ったツール</h3>
            {notes.tools_used && notes.tools_used.length > 0 ? (
              <ul className="m-0 list-disc pl-5 text-[13px] leading-[1.8] text-ink-4">
                {notes.tools_used.map((u, i) => (
                  <li key={i}>
                    {TOOL_LABEL[u.name] ?? u.name}
                    {u.query ? `：「${u.query}」` : ""}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-[13px] text-sub">ツールは使っていません。</p>
            )}
            <h3 className="m-0 mt-4 mb-2 text-[13px] font-bold">参照元</h3>
            {notes.sources && notes.sources.length > 0 ? (
              <ul className="m-0 list-disc pl-5 text-[13px] leading-[1.8]">
                {notes.sources.map((s) =>
                  /^https?:\/\//.test(s.url) ? (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">
                        {s.title || s.url}
                      </a>
                    </li>
                  ) : null,
                )}
              </ul>
            ) : (
              <p className="m-0 text-[13px] text-sub">参照元はありません。</p>
            )}
            {notes.model && <p className="m-0 mt-4 text-[11px] text-sub">モデル：{notes.model}</p>}
          </div>
        </section>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <DecisionForm
            approvalId={approval.id}
            agentName={agentName}
            decision={approval.decision}
            decidedComment={approval.comment}
            taskStatus={t.status}
          />

          <div className="rounded-2xl border border-line bg-panel p-5">
            <h2 className="m-0 mb-3 text-[15px] font-bold">承認が必要な理由</h2>
            <p className="m-0 text-[13px] leading-[1.7] text-ink-4">{REASON[approval.required_reason]}</p>
          </div>

          <div className="rounded-2xl border border-line bg-panel p-5">
            <h2 className="m-0 mb-3 text-[15px] font-bold">承認したあとの動き</h2>
            <p className="m-0 text-[13px] leading-[1.7] text-ink-4">
              このタスクは完了になり、{agentName}は次の予定に進みます。修正を依頼すると、コメントを読んで同じタスクを作り直します（第
              {deliverable.version + 1}版）。メールの送信、支払い、公開などは、AIは実行しません。承認した成果物をもとに人が行います。
            </p>
          </div>

          {history.length > 0 && (
            <div className="rounded-2xl border border-line bg-panel p-5">
              <h2 className="m-0 mb-3 text-[15px] font-bold">これまでの版</h2>
              <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[13px]">
                {history.map((v) => {
                  const a = v.approvals[0];
                  return (
                    <li key={v.id} className="text-ink-4">
                      {a ? <Link href={`/approvals/${a.id}`}>第{v.version}版</Link> : `第${v.version}版`}
                      {a ? `：${a.decision === "revise" ? "差し戻し" : STATUS[a.decision].label}` : ""}
                      {a?.comment ? `「${a.comment}」` : ""}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
