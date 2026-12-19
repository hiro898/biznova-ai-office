"use client";

import type { DeptView } from "@/lib/data";
import { AGENT_STATUS, AgentOrb, StatusPill } from "./status";
import { useSelection } from "./Selection";

export function OfficeFloor({ depts }: { depts: DeptView[] }) {
  const { selected, setSelected } = useSelection();
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between">
        <h2 className="m-0 text-lg font-bold">オフィスフロア</h2>
        <span className="text-xs text-sub">部署をクリックで詳細</span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
        {depts.map((d, i) => {
          const on = d.id === selected;
          const live = d.status === "run";
          const color = AGENT_STATUS[d.status].color;
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={on}
              onClick={() => setSelected(d.id)}
              style={{ animationDelay: `${i * 50}ms` }}
              className={`glass group relative flex min-h-[176px] animate-rise cursor-pointer flex-col gap-3 overflow-hidden rounded-2xl p-5 text-left text-inherit transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 ${
                on ? "ring-2 ring-accent/70 shadow-[0_0_40px_-12px_rgb(110_155_255/0.7)]" : "hover:ring-1 hover:ring-white/15"
              }`}
            >
              {live && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full opacity-60 blur-3xl"
                  style={{ background: "radial-gradient(closest-side, rgb(110 155 255 / 0.5), transparent)" }}
                />
              )}
              <div className="flex items-start justify-between gap-2">
                <AgentOrb name={d.agent} status={d.status} />
                <StatusPill status={d.status} />
              </div>
              <div>
                <div className="text-base font-bold leading-tight">{d.name}</div>
                <div className="mt-1 font-display text-[10px] tracking-[0.16em] text-sub">{d.code} · 担当AI {d.agent}</div>
              </div>
              <div className={`line-clamp-3 text-[13px] leading-normal ${live ? "ai-shimmer" : "text-ink-2"}`}>{d.task}</div>
              <div className="mt-auto flex items-center gap-2.5">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="relative h-full rounded-full transition-[width] duration-700"
                    style={{
                      width: `${d.progress}%`,
                      background: live ? "linear-gradient(90deg, var(--color-accent-3), var(--color-accent), var(--color-accent-2))" : color,
                    }}
                  >
                    {live && <span className="ai-bar-live absolute inset-0 rounded-full" />}
                  </div>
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
