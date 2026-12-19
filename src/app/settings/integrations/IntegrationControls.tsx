"use client";

import { useActionState, useState } from "react";
import { disconnectIntegration, selectFreeeCompany } from "@/app/actions";

export function DisconnectButton({ provider, name }: { provider: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState(disconnectIntegration, null);
  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="ai-btn-ghost min-h-10 px-4 text-xs"
      >
        連携を外す
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="provider" value={provider} />
      <span className="text-xs">{name}との連携を外しますか？保存した接続情報も消します。</span>
      <button type="submit" disabled={pending} className="min-h-10 rounded-xl bg-danger px-4 text-xs font-bold text-accent-ink">
        外す
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="ai-btn-ghost min-h-10 px-4 text-xs">
        やめる
      </button>
      {state && !state.ok && (
        <p role="alert" className="m-0 w-full text-xs text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

export function FreeeCompanySelect(props: { companies: { id: number; name: string }[]; current: number | null; disabled: boolean }) {
  const [state, action, pending] = useActionState(selectFreeeCompany, null);
  return (
    <form action={action} className="mt-2 flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-[11px] text-sub">
        使う事業所
        <select
          name="freee_company_id"
          defaultValue={props.current ?? ""}
          disabled={props.disabled}
          className="ai-field h-10 px-3 text-sm"
        >
          {props.companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {!props.disabled && (
        <button type="submit" disabled={pending} className="ai-btn-ghost min-h-10 px-4 text-xs">
          この事業所にする
        </button>
      )}
      {state && (
        <p role={state.ok ? "status" : "alert"} className={`m-0 w-full text-xs ${state.ok ? "text-sub" : "text-danger"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
