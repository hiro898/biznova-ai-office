"use client";

import { useActionState } from "react";
import { signInWithEmail } from "@/app/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signInWithEmail, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="email" className="text-xs text-sub">
        メールアドレス
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
        className="ai-field h-12 px-4 text-sm"
      />
      <button type="submit" disabled={pending} className="ai-btn h-12 text-sm">
        {pending ? "送信中…" : "ログイン用リンクを送る"}
      </button>
      {state && (
        <p role="status" className={`m-0 text-[13px] leading-relaxed ${state.ok ? "text-link" : "text-danger"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
