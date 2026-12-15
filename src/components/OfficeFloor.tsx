"use client";

import type { DeptView } from "@/lib/data";
import { AGENT_STATUS, StatusPill } from "./status";
import { useSelection } from "./Selection";

export function OfficeFloor({ depts }: { depts: DeptView[] }) {
  const { selected, setSelected } = useSelection();
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between">
        <h2 className="m-0 text-lg font-bold">オフィスフロア</h2>
        <span className="text-xs text-sub">部署をクリックで詳細</span>
      </div>
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
        {depts.map((d) => {
          const on = d.id === selected;
          const color = AGENT_STATUS[d.status].color;
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={on}
              onClick={() => setSelected(d.id)}
              className="flex min-h-[168px] cursor-pointer flex-col gap-3 border-none p-5 text-left text-inherit"
              style={{ background: on ? "var(--color-panel-hi)" : "var(--color-chrome)", boxShadow: on ? "inset 0 0 0 2px var(--color-accent)" : "none" }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] tracking-[0.16em] text-sub">{d.code}</span>
                <StatusPill status={d.status} />
              </div>
              <div>
                <div className="text-base font-bold">{d.name}</div>
                <div className="mt-0.5 text-xs text-sub">担当AI：{d.agent}</div>
              </div>
              <div className="line-clamp-3 text-[13px] leading-normal text-ink-2">{d.task}</div>
              <div className="mt-auto flex items-center gap-2.5">
                <div className="h-1 flex-1 rounded-sm bg-line">
                  <div className="h-1 rounded-sm transition-[width] duration-600" style={{ width: `${d.progress}%`, background: color }} />
                </div>
                <span className="min-w-8 text-right font-display text-[11px] text-sub">{d.progress}%</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
