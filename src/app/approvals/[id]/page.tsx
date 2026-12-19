import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/data";
import { SubHeader } from "@/components/SubHeader";
import { AgentOrb } from "@/components/status";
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
      <SubHeader backHref="/" backLabel="オフィスに戻る" title="承認レビュー" />

      <main className="mx-auto box-border flex max-w-[1280px] flex-wrap gap-7 px-4 py-8 sm:px-7">
        <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11px]"
                style={{ color: st.color, background: `color-mix(in oklab, ${st.color} 12%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${st.color} 35%, transparent)` }}
              >
                <span className="size-1.5 rounded-full" style={{ background: st.color }} />
                {st.label}
              </span>
              <span className="text-xs text-sub">
                {deptName} · 担当AI {agentName} · 第{deliverable.version}版
              </span>
            </div>
            <h1 className="m-0 text-[28px] leading-snug font-bold tracking-tight sm:text-[32px]">{deliverable.title}</h1>
            <div className="mt-1 flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <AgentOrb name={agentName} status="idle" size={36} />
              <p className="m-0 text-[13px] leading-relaxed text-ink-4">
                <span className="text-ink-2">指示：「{t.instruction}」</span>
                <br />
                {agentName}が作った成果物です。中身を確認して、承認するか修正を依頼してください。
              </p>
            </div>
            {notes.revision_comment && (
              <p className="m-0 text-[13px] text-ink-4">
                第{notes.revision_of}版への修正依頼：「{notes.revision_comment}」を反映した版です。
              </p>
            )}
          </div>

          <article className="glass rounded-2xl p-5 sm:p-7">
            <Markdown>{deliverable.body_md}</Markdown>
          </article>

          <div className="rounded-2xl border border-dashed border-white/[0.14] bg-white/[0.015] p-5">
            <h2 className="m-0 mb-3 flex items-center gap-2 text-[15px] font-bold">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-3.5 text-link">
                <path d="M12 2.5c.4 4.6 2.9 7.1 7.5 7.5-4.6.4-7.1 2.9-7.5 7.5-.4-4.6-2.9-7.1-7.5-7.5 4.6-.4 7.1-2.9 7.5-7.5z" />
              </svg>
              {agentName}の作業メモ
            </h2>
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

          <div className="glass rounded-2xl p-5">
            <h2 className="m-0 mb-3 text-[15px] font-bold">承認が必要な理由</h2>
            <p className="m-0 text-[13px] leading-[1.7] text-ink-4">{REASON[approval.required_reason]}</p>
          </div>

          <div className="glass rounded-2xl p-5">
            <h2 className="m-0 mb-3 text-[15px] font-bold">承認したあとの動き</h2>
            <p className="m-0 text-[13px] leading-[1.7] text-ink-4">
              このタスクは完了になり、{agentName}は次の予定に進みます。修正を依頼すると、コメントを読んで同じタスクを作り直します（第
              {deliverable.version + 1}版）。メールの送信、支払い、公開などは、AIは実行しません。承認した成果物をもとに人が行います。
            </p>
          </div>

          {history.length > 0 && (
            <div className="glass rounded-2xl p-5">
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
