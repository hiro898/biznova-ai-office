"use client";

import { useActionState } from "react";
import { createCompany } from "@/app/actions";

const field = "rounded-[10px] border border-line-strong bg-bg px-4 text-sm text-ink";

export function OnboardingForm() {
  const [state, action, pending] = useActionState(createCompany, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-xs text-sub">
        会社名（必須）
        <input name="name" required maxLength={100} placeholder="例：株式会社サンプル" className={`h-12 ${field}`} />
      </label>
      <label className="flex flex-col gap-1.5 text-xs text-sub">
        あなたの名前（ヘッダーに表示）
        <input name="displayName" maxLength={40} placeholder="例：山田" className={`h-12 ${field}`} />
      </label>
      <label className="flex flex-col gap-1.5 text-xs text-sub">
        会社の説明（事業内容、お客様、大事にしていること など）
        <textarea name="profile" rows={5} maxLength={4000} className={`resize-y py-3 leading-relaxed ${field}`} />
      </label>
      <button type="submit" disabled={pending} className="h-12 rounded-[10px] bg-accent text-sm font-bold text-accent-ink disabled:opacity-60">
        {pending ? "準備中…" : "オフィスを開く"}
      </button>
      {state && !state.ok && (
        <p role="alert" className="m-0 text-[13px] text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}
