"use client";

import { useActionState, useLayoutEffect, useRef, useState } from "react";
import { submitInstruction } from "@/app/actions";
import { useSelection } from "./Selection";

const CHIPS = [
  { label: "財務で週次レポートを作成", icon: "M4 19V9M10 19V5M16 19v-7M22 19H2" },
  { label: "マーケで競合を調査", icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3" },
  { label: "人事で採用計画を見直す", icon: "M9 8a4 4 0 1 0 0 .01M2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6" },
];
const MAX = 2000;

function Sparkle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 2.5c.4 4.6 2.9 7.1 7.5 7.5-4.6.4-7.1 2.9-7.5 7.5-.4-4.6-2.9-7.1-7.5-7.5 4.6-.4 7.1-2.9 7.5-7.5z" />
      <path d="M19 15.5c.2 1.9 1.1 2.8 3 3-1.9.2-2.8 1.1-3 3-.2-1.9-1.1-2.8-3-3 1.9-.2 2.8-1.1 3-3z" opacity=".7" />
    </svg>
  );
}

/** AI社員への指示欄。チャット型の入力（Enter で送信、Shift+Enter で改行） */
export function CommandForm({ depts = [] }: { depts?: { id: string; name: string }[] }) {
  const { selected, setSelected } = useSelection();
  const deptName = depts.find((d) => d.id === selected)?.name;
  const [cmd, setCmd] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(
    async (prev: Awaited<ReturnType<typeof submitInstruction>> | null, fd: FormData) => {
      const r = await submitInstruction(prev, fd);
      if (r.ok) {
        setCmd("");
        if (r.deptId) setSelected(r.deptId);
      }
      return r;
    },
    null,
  );

  // 入力に合わせて高さを伸ばす（最大 8 行ほど）
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [cmd]);

  const empty = cmd.trim() === "";

  return (
    <div className="flex flex-col gap-3">
      <form ref={formRef} action={action} className="ai-border glass rounded-3xl">
        <label htmlFor="cmd" className="sr-only">
          AI社員への指示（部署名を入れるとその部署へ。なければ内容から担当を選び、迷ったら選択中の部署へ）
        </label>
        <input type="hidden" name="deptId" value={selected} />
        <textarea
          id="cmd"
          ref={inputRef}
          name="instruction"
          rows={2}
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          onKeyDown={(e) => {
            // 日本語の変換確定の Enter では送らない
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (!empty && !pending) formRef.current?.requestSubmit();
            }
          }}
          maxLength={MAX}
          placeholder="AI社員に指示する… 例：営業で来月の重点顧客リストを作って"
          className="block max-h-[220px] min-h-[64px] w-full resize-none border-none bg-transparent px-5 pt-5 pb-2 text-[15px] leading-relaxed text-ink outline-none focus-visible:outline-none"
        />
        <div className="flex items-center gap-2 px-3 pb-3 pl-4">
          <span className="mr-auto flex min-w-0 items-center gap-1.5 truncate rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-ink-4">
            <Sparkle className="size-3 flex-none text-link" />
            <span className="truncate">
              自動で担当を選択{deptName ? <span className="text-sub">・迷ったら {deptName}</span> : null}
            </span>
          </span>
          <span className="hidden font-display text-[11px] text-placeholder sm:inline">
            {cmd.length > 0 ? `${cmd.length} / ${MAX}` : "Enter で送信 · Shift+Enter で改行"}
          </span>
          <button
            type="submit"
            disabled={pending || empty}
            aria-label={pending ? "送信中" : "実行する"}
            className="flex size-10 flex-none items-center justify-center rounded-full bg-gradient-to-br from-accent-3 via-accent to-accent-2 text-accent-ink shadow-[0_6px_20px_-6px_rgb(110_155_255/0.8)] transition-[transform,opacity,filter] hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            {pending ? (
              <span className="size-4 animate-spin rounded-full border-2 border-accent-ink/30 border-t-accent-ink" />
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            )}
          </button>
        </div>
      </form>
      <div className="flex flex-wrap gap-2">
        {CHIPS.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => {
              setCmd(c.label);
              inputRef.current?.focus();
            }}
            className="group flex min-h-9 items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 text-xs text-ink-3 transition-colors hover:border-accent/40 hover:bg-accent/10 hover:text-ink"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="text-sub transition-colors group-hover:text-link">
              <path d={c.icon} />
            </svg>
            {c.label}
          </button>
        ))}
      </div>
      {state?.message && (
        <p role="status" className={`m-0 flex items-center gap-2 text-[13px] ${state.ok ? "text-link" : "text-danger"}`}>
          {state.ok && <Sparkle className="size-3.5" />}
          {state.message}
        </p>
      )}
    </div>
  );
}
