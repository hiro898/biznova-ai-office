"use client";

import type { DeptView } from "@/lib/data";
import { AGENT_STATUS, AgentOrb } from "./status";
import { useSelection } from "./Selection";

export function SelectedDept({ depts }: { depts: DeptView[] }) {
  const { selected } = useSelection();
  const d = depts.find((x) => x.id === selected) ?? depts[0];
  if (!d) return null;
  return (
    <div className="glass rounded-2xl p-5">
      <p className="m-0 mb-3 font-display text-[10px] tracking-[0.2em] text-sub">SELECTED · 選択中の部署</p>
      <div className="mb-4 flex items-center gap-3">
        <AgentOrb name={d.agent} status={d.status} size={48} />
        <div>
          <h3 className="m-0 text-xl font-bold leading-tight">{d.name}</h3>
          <p className="m-0 mt-0.5 text-[13px] text-ink-4">
            担当AI：{d.agent} · <span style={{ color: AGENT_STATUS[d.status].color }}>{AGENT_STATUS[d.status].label}</span>
          </p>
        </div>
      </div>
      <p className="m-0 mb-1.5 text-[11px] text-sub">いまの作業</p>
      <p className={`m-0 mb-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[13px] leading-normal ${d.status === "run" ? "ai-shimmer" : ""}`}>{d.task}</p>
      <p className="m-0 mb-2 text-[11px] text-sub">次にやること（{d.todo.length}件）</p>
      {d.todo.length === 0 ? (
        <p className="m-0 text-[13px] text-sub">予定はありません。</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {d.todo.map((t, i) => (
            <li key={i} className="flex gap-2.5 text-[13px] leading-normal text-ink-2">
              <span className="mt-[7px] size-1.5 flex-none rounded-full bg-gradient-to-br from-accent-3 to-accent-2" />
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
