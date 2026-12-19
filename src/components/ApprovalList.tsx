"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { decideApproval } from "@/app/actions";
import type { ApprovalView } from "@/lib/data";

function ApprovalItem({ a }: { a: ApprovalView }) {
  const [revising, setRevising] = useState(false);
  const [state, action, pending] = useActionState(decideApproval, null);

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
      <div>
        <div className="text-[13px] font-medium leading-normal">{a.title}</div>
        <div className="mt-0.5 text-[11px] text-sub">
          {a.from} ·{" "}
          <Link href={`/approvals/${a.id}`} className="text-approve hover:text-approve">
            中身を見る
          </Link>
        </div>
      </div>
      <form action={action} className="flex flex-col gap-2">
        <input type="hidden" name="approvalId" value={a.id} />
        {revising && (
          <>
            <label htmlFor={`c-${a.id}`} className="text-[11px] text-sub">
              修正の内容（必須）
            </label>
            <textarea
              id={`c-${a.id}`}
              name="comment"
              rows={3}
              required
              autoFocus
              placeholder="例：もう少し費用を抑えた案に"
              className="resize-y rounded-lg border border-line-strong bg-chrome p-2.5 text-[13px] text-ink"
            />
          </>
        )}
        <div className="flex gap-2">
          {revising ? (
            <>
              <button type="submit" name="decision" value="revise" disabled={pending} className="min-h-9 flex-1 rounded-lg bg-approve text-xs font-bold text-approve-ink disabled:opacity-60">
                修正を依頼
              </button>
              <button type="button" onClick={() => setRevising(false)} className="min-h-9 flex-1 rounded-lg border border-approve-line text-xs text-approve">
                やめる
              </button>
            </>
          ) : (
            <>
              <button type="submit" name="decision" value="approved" disabled={pending} className="min-h-9 flex-1 rounded-lg bg-approve text-xs font-bold text-approve-ink disabled:opacity-60">
                承認
              </button>
              <button type="button" onClick={() => setRevising(true)} className="min-h-9 flex-1 rounded-lg border border-approve-line text-xs text-approve">
                差し戻し
              </button>
            </>
          )}
        </div>
        {state && !state.ok && <p role="alert" className="m-0 text-xs text-danger">{state.message}</p>}
      </form>
    </div>
  );
}

export function ApprovalList({ approvals }: { approvals: ApprovalView[] }) {
  return (
    <div id="approvals" className="glass scroll-mt-20 rounded-2xl !border-approve-line p-5">
      <div className="mb-3.5 flex items-center justify-between">
        <h3 className="m-0 text-[15px] font-bold">あなたの承認待ち</h3>
        <span className="rounded-full bg-approve/15 px-2 py-0.5 text-xs text-approve">{approvals.length}件</span>
      </div>
      {approvals.length === 0 ? (
        <p className="m-0 text-[13px] text-sub">承認待ちはありません。</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {approvals.map((a) => (
            <ApprovalItem key={a.id} a={a} />
          ))}
        </div>
      )}
    </div>
  );
}
