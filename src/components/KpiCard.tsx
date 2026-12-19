"use client";

import { useActionState, useState } from "react";
import { refreshFreeeKpi, saveKpi } from "@/app/actions";

const yen = (n: number | null) => (n == null ? "未入力" : `¥${n.toLocaleString("ja-JP")}`);
/** 枠に収まるよう、100万円以上は「万」「億」で短く出す（正確な金額は title と読み上げで） */
const yenShort = (n: number | null) => {
  if (n == null || Math.abs(n) < 1_000_000) return yen(n);
  const fmt = (v: number) => v.toLocaleString("ja-JP", { maximumFractionDigits: 1 });
  return Math.abs(n) >= 100_000_000 ? `¥${fmt(n / 100_000_000)}億` : `¥${fmt(n / 10_000)}万`;
};

function Tile({ label, value, full }: { label: string; value: string; full?: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
      <div className="text-[11px] text-sub">{label}</div>
      <div className="mt-1 truncate font-display text-xl font-bold" title={full} aria-label={full}>
        {value}
      </div>
    </div>
  );
}

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** 経営指標。freee につながっていれば freee の損益から、なければ手入力 */
export function KpiCard(props: {
  sales: number | null;
  profit: number | null;
  doneCount: number;
  approvalCount: number;
  canEdit: boolean;
  source: "manual" | "freee";
  period: string | null;
  syncedAt: string | null;
}) {
  const fromFreee = props.source === "freee";
  const [refresh, refreshAction, refreshing] = useActionState(refreshFreeeKpi, null);
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof saveKpi>> | null, fd: FormData) => {
    const r = await saveKpi(prev, fd);
    if (r.ok) setEditing(false);
    return r;
  }, null);

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-3.5 flex items-center justify-between">
        <h3 className="m-0 text-[15px] font-bold">経営指標</h3>
        {fromFreee ? (
          <form action={refreshAction}>
            <button type="submit" disabled={refreshing} className="min-h-8 rounded-lg px-2 text-xs text-link hover:text-link-hi disabled:opacity-50">
              {refreshing ? "取得中…" : "freee から取り直す"}
            </button>
          </form>
        ) : props.canEdit && !editing && (
          <button type="button" onClick={() => setEditing(true)} className="min-h-8 rounded-lg px-2 text-xs text-link hover:text-link-hi">
            売上・利益を入力
          </button>
        )}
      </div>
      {fromFreee && (
        <p className="m-0 -mt-2 mb-3 text-[11px] text-sub">
          freee から取得{props.period ? `（${props.period.replace("-", "年")}月分）` : ""}
          {props.syncedAt ? ` · ${fmtTime(props.syncedAt)}` : ""}
        </p>
      )}
      {refresh && !refresh.ok && (
        <p role="alert" className="m-0 mb-2 text-xs text-danger">
          {refresh.message}
        </p>
      )}
      {editing && !fromFreee ? (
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
          <Tile label="今月の売上" value={yenShort(props.sales)} full={yen(props.sales)} />
          <Tile label="営業利益" value={yenShort(props.profit)} full={yen(props.profit)} />
          <Tile label="完了タスク" value={String(props.doneCount)} />
          <Tile label="承認待ち" value={String(props.approvalCount)} />
        </div>
      )}
    </div>
  );
}
