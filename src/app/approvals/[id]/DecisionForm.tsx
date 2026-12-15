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
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-5">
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
    <form action={action} className="flex flex-col gap-3.5 rounded-2xl border border-approve-line bg-panel p-5">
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
        className="resize-y rounded-[10px] border border-line-strong bg-bg p-3 text-sm leading-relaxed text-ink"
      />
      <button type="submit" name="decision" value="approved" disabled={pending} className="min-h-12 rounded-[10px] bg-approve text-sm font-bold text-approve-ink disabled:opacity-60">
        承認して進める
      </button>
      <button type="submit" name="decision" value="revise" disabled={pending} className="min-h-12 rounded-[10px] border border-approve bg-transparent text-sm text-approve disabled:opacity-60">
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
        className="min-h-11 rounded-[10px] border border-line-strong bg-transparent text-[13px] text-ink-4 disabled:opacity-60"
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
