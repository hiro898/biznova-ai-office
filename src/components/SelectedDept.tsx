"use client";

import type { DeptView } from "@/lib/data";
import { AGENT_STATUS } from "./status";
import { useSelection } from "./Selection";

export function SelectedDept({ depts }: { depts: DeptView[] }) {
  const { selected } = useSelection();
  const d = depts.find((x) => x.id === selected) ?? depts[0];
  if (!d) return null;
  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <p className="m-0 mb-1 text-xs text-sub">選択中の部署</p>
      <h3 className="m-0 mb-1 text-xl font-bold">{d.name}</h3>
      <p className="m-0 mb-3.5 text-[13px] text-ink-4">
        担当AI：{d.agent} · {AGENT_STATUS[d.status].label}
      </p>
      <p className="m-0 mb-1.5 text-[11px] text-sub">いまの作業</p>
      <p className="m-0 mb-3.5 text-[13px] leading-normal">{d.task}</p>
      <p className="m-0 mb-2 text-[11px] text-sub">次にやること（{d.todo.length}件）</p>
      {d.todo.length === 0 ? (
        <p className="m-0 text-[13px] text-sub">予定はありません。</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {d.todo.map((t, i) => (
            <li key={i} className="flex gap-2.5 text-[13px] leading-normal text-ink-2">
              <span className="mt-2 size-1.5 flex-none rounded-full bg-accent" />
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
