"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setAgentPaused } from "@/app/actions";
import type { DeptView } from "@/lib/data";
import { StatusPill } from "./status";

function AgentRow({ d }: { d: DeptView }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const paused = d.status === "pause";
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-line bg-panel px-[18px] py-4">
      <span className="flex size-11 items-center justify-center rounded-xl bg-avatar font-display text-xs font-bold text-link-hi">{d.agent}</span>
      <div className="min-w-0 flex-[1_1_220px]">
        <div className="font-bold">
          {d.agent} <span className="text-xs font-normal text-sub">· {d.name}</span>
        </div>
        <div className="mt-0.5 text-[13px] text-ink-4">{d.task}</div>
        <div className="mt-1 font-display text-[11px] text-sub">
          今月の利用料 ¥{Math.round(d.monthCostJpy).toLocaleString("ja-JP")} / 予算 ¥{d.budgetJpy.toLocaleString("ja-JP")}
        </div>
        {msg && <p role="alert" className="m-0 mt-1 text-xs text-danger">{msg}</p>}
      </div>
      <StatusPill status={d.status} />
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await setAgentPaused(d.agentId, !paused);
            setMsg(r.ok ? null : r.message);
            if (r.ok) router.refresh();
          })
        }
        className="min-h-10 rounded-lg border border-line-strong bg-transparent px-4 text-xs text-ink disabled:opacity-60"
      >
        {paused ? "再開" : "一時停止"}
      </button>
      <Link
        href={`/agents/${d.agentId}`}
        className="flex min-h-10 items-center rounded-lg border border-line-strong px-4 text-xs text-ink no-underline hover:text-ink"
      >
        設定
      </Link>
    </div>
  );
}

export function AgentsList({ depts }: { depts: DeptView[] }) {
  return (
    <div className="flex flex-col gap-3.5">
      <h2 className="m-0 text-lg font-bold">AI社員</h2>
      <div className="flex flex-col gap-2.5">
        {depts.map((d) => (
          <AgentRow key={d.id} d={d} />
        ))}
      </div>
    </div>
  );
}
