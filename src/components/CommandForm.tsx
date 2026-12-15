"use client";

import { useActionState, useRef, useState } from "react";
import { submitInstruction } from "@/app/actions";
import { useSelection } from "./Selection";

const CHIPS = ["財務で週次レポートを作成", "マーケで競合を調査", "人事で採用計画を見直す"];

export function CommandForm() {
  const { selected, setSelected } = useSelection();
  const [cmd, setCmd] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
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

  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-line-strong bg-panel p-[18px]">
      <label htmlFor="cmd" className="text-xs text-sub">
        AI社員への指示（部署名を入れるとその部署へ。なければ内容から担当を選び、迷ったら選択中の部署へ）
      </label>
      <input type="hidden" name="deptId" value={selected} />
      <div className="flex flex-wrap gap-2.5">
        <input
          id="cmd"
          ref={inputRef}
          name="instruction"
          type="text"
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          maxLength={2000}
          placeholder="例：営業で来月の重点顧客リストを作って"
          className="h-12 min-w-0 flex-[1_1_320px] rounded-[10px] border border-line-strong bg-bg px-4 text-sm text-ink"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-12 rounded-[10px] bg-accent px-6 text-sm font-bold text-accent-ink disabled:opacity-60"
        >
          {pending ? "送信中…" : "実行する"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {CHIPS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCmd(c);
              inputRef.current?.focus();
            }}
            className="min-h-9 rounded-full border border-line-strong bg-transparent px-3.5 text-xs text-ink-3 hover:text-ink"
          >
            {c}
          </button>
        ))}
      </div>
      {state?.message && (
        <p role="status" className={`m-0 text-[13px] ${state.ok ? "text-accent" : "text-danger"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
