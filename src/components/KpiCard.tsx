"use client";

import { useActionState, useState } from "react";
import { saveKpi } from "@/app/actions";

const yen = (n: number | null) => (n == null ? "未入力" : `¥${n.toLocaleString("ja-JP")}`);

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] bg-bg p-3">
      <div className="text-[11px] text-sub">{label}</div>
      <div className="mt-1 truncate font-display text-xl font-bold">{value}</div>
    </div>
  );
}

/** 経営指標。売上・利益はフェーズ3で会計データから取るまで手入力 */
export function KpiCard(props: { sales: number | null; profit: number | null; doneCount: number; approvalCount: number; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof saveKpi>> | null, fd: FormData) => {
    const r = await saveKpi(prev, fd);
    if (r.ok) setEditing(false);
    return r;
  }, null);

  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <div className="mb-3.5 flex items-center justify-between">
        <h3 className="m-0 text-[15px] font-bold">経営指標</h3>
        {props.canEdit && !editing && (
          <button type="button" onClick={() => setEditing(true)} className="min-h-8 rounded-lg px-2 text-xs text-link hover:text-link-hi">
            売上・利益を入力
          </button>
        )}
      </div>
      {editing ? (
        <form action={action} className="flex flex-col gap-2.5">
          <label className="flex flex-col gap-1 text-[11px] text-sub">
            今月の売上（円）
            <input name="sales" inputMode="numeric" defaultValue={props.sales ?? ""} className="h-10 rounded-lg border border-line-strong bg-bg px-3 text-sm text-ink" />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-sub">
            営業利益（円）
            <input name="profit" inputMode="numeric" defaultValue={props.profit ?? ""} className="h-10 rounded-lg border border-line-strong bg-bg px-3 text-sm text-ink" />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className="min-h-9 flex-1 rounded-lg bg-accent text-xs font-bold text-accent-ink">保存</button>
            <button type="button" onClick={() => setEditing(false)} className="min-h-9 flex-1 rounded-lg border border-line-strong text-xs text-ink-3">やめる</button>
          </div>
          {state && !state.ok && <p role="alert" className="m-0 text-xs text-danger">{state.message}</p>}
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Tile label="今月の売上" value={yen(props.sales)} />
          <Tile label="営業利益" value={yen(props.profit)} />
          <Tile label="完了タスク" value={String(props.doneCount)} />
          <Tile label="承認待ち" value={String(props.approvalCount)} />
        </div>
      )}
    </div>
  );
}
