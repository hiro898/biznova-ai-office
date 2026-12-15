"use client";

import { useTransition } from "react";
import { setAgentPaused } from "@/app/actions";
import type { DeptView } from "@/lib/data";
import { StatusPill } from "./status";

function AgentRow({ d }: { d: DeptView }) {
  const [pending, start] = useTransition();
  const paused = d.status === "pause";
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-line bg-panel px-[18px] py-4">
      <span className="flex size-11 items-center justify-center rounded-xl bg-avatar font-display text-xs font-bold text-link-hi">{d.agent}</span>
      <div className="min-w-0 flex-[1_1_220px]">
        <div className="font-bold">
          {d.agent} <span className="text-xs font-normal text-sub">· {d.name}</span>
        </div>
        <div className="mt-0.5 text-[13px] text-ink-4">{d.task}</div>
      </div>
      <StatusPill status={d.status} />
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => void (await setAgentPaused(d.agentId, !paused)))}
        className="min-h-10 rounded-lg border border-line-strong bg-transparent px-4 text-xs text-ink disabled:opacity-60"
      >
        {paused ? "再開" : "一時停止"}
      </button>
      <span
        title="AI社員の設定画面はフェーズ2で作ります"
        className="flex min-h-10 cursor-not-allowed items-center rounded-lg border border-line px-4 text-xs text-sub"
      >
        設定（準備中）
      </span>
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
