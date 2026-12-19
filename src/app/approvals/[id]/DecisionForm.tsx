"use client";

import { useActionState, useState } from "react";
import { decideApproval } from "@/app/actions";
import type { Decision, TaskStatus } from "@/lib/types";

export function DecisionForm(props: {
  approvalId: string;
  agentName: string;
  decision: Decision;
  decidedComment: string | null;
  taskStatus: TaskStatus;
}) {
  const [state, action, pending] = useActionState(decideApproval, null);
  const [note, setNote] = useState("");
  const decided = props.decision !== "pending";

  if (decided) {
    return (
      <div className="glass flex flex-col gap-3 rounded-2xl p-5">
        <h2 className="m-0 text-base font-bold">判断済み</h2>
        <p className="m-0 text-[13px] leading-relaxed text-ink-4">
          {props.decision === "approved" && "この成果物は承認されました。"}
          {props.decision === "revise" &&
            (props.taskStatus === "awaiting_approval"
              ? `${props.agentName}が修正版を出しました。オフィスの承認待ちから新しい版を開いてください。`
              : `${props.agentName}が修正しています。`)}
          {props.decision === "rejected" && "この成果物は却下され、案件は終了しました。"}
        </p>
        {props.decidedComment && <p className="m-0 text-[13px] text-ink-2">コメント：「{props.decidedComment}」</p>}
        {state?.ok && <p role="status" className="m-0 text-[13px] text-ink-2">{state.message}</p>}
      </div>
    );
  }

  return (
    <form action={action} className="glass flex flex-col gap-3.5 rounded-2xl !border-approve-line p-5 shadow-[0_0_40px_-20px_rgb(245_181_71/0.6)]">
      <h2 className="m-0 text-base font-bold">あなたの判断</h2>
      <input type="hidden" name="approvalId" value={props.approvalId} />
      <label htmlFor="note" className="text-xs text-sub">
        {props.agentName}へのコメント（修正を頼むときは必須）
      </label>
      <textarea
        id="note"
        name="comment"
        rows={5}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="例：案Aの割引率をもう少し控えめに"
        className="ai-field resize-y p-3 text-sm leading-relaxed"
      />
      <button type="submit" name="decision" value="approved" disabled={pending} className="min-h-12 rounded-xl bg-gradient-to-br from-[#ffd27a] to-approve text-sm font-bold text-approve-ink shadow-[0_8px_24px_-10px_rgb(245_181_71/0.9)] transition-[filter] hover:brightness-105 disabled:opacity-60">
        承認して進める
      </button>
      <button type="submit" name="decision" value="revise" disabled={pending} className="min-h-12 rounded-xl border border-approve/60 bg-approve/5 text-sm text-approve transition-colors hover:bg-approve/10 disabled:opacity-60">
        修正を依頼する
      </button>
      <button
        type="submit"
        name="decision"
        value="rejected"
        disabled={pending}
        onClick={(e) => {
          if (!confirm("却下すると、この案件は終了します。よろしいですか？")) e.preventDefault();
        }}
        className="ai-btn-ghost min-h-11 text-[13px] text-ink-4"
      >
        却下する
      </button>
      {state && (
        <p role="status" className={`m-0 text-[13px] leading-relaxed ${state.ok ? "text-ink-2" : "text-approve"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
