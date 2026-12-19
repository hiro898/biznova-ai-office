"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveAgentSettings } from "@/app/actions";
import { TOOLS } from "@/lib/ai/tools";
import type { Autonomy } from "@/lib/types";

const LEVELS: { id: Autonomy; title: string; desc: string }[] = [
  { id: "every", title: "毎回あなたが承認", desc: "成果物はすべて承認待ちになります。始めのうちにおすすめです。" },
  { id: "important", title: "大事なことだけ承認", desc: "お金が動く作業と、社外に出す文章だけ承認を求めます。" },
  { id: "auto", title: "ほぼ任せる", desc: "予算の範囲内なら自分で進め、結果を報告します。お金が動く作業と社外に出す作業は、この設定でも必ず承認を求めます。" },
];

const panel = "glass rounded-2xl p-[22px]";

export function AgentSettingsForm(props: {
  canEdit: boolean;
  agent: {
    id: string;
    name: string;
    dept: string;
    description: string;
    systemPrompt: string;
    autonomy: Autonomy;
    tools: Record<string, boolean>;
    budget: number;
    pausedReason: "user" | "budget" | null;
  };
  usage: { costJpy: number; inputTokens: number; outputTokens: number };
  /** 会社が接続済みの連携サービス */
  connected: string[];
  status: React.ReactNode;
  orb: React.ReactNode;
}) {
  const { agent, usage, canEdit } = props;
  const [state, action, pending] = useActionState(saveAgentSettings, null);
  const [level, setLevel] = useState<Autonomy>(agent.autonomy);
  const [tools, setTools] = useState<Record<string, boolean>>(agent.tools ?? {});
  const [dirty, setDirty] = useState(false);
  const touch = () => setDirty(true);

  const pct = agent.budget > 0 ? Math.min(100, (usage.costJpy / agent.budget) * 100) : 100;
  const barColor = pct >= 90 ? "var(--color-approve)" : "linear-gradient(90deg, var(--color-accent-3), var(--color-accent), var(--color-accent-2))";

  return (
    <form action={action} onChange={touch} onSubmit={() => setDirty(false)} className="flex flex-col gap-6">
      <input type="hidden" name="agentId" value={agent.id} />
      <input type="hidden" name="autonomy" value={level} />

      <div className="flex flex-wrap items-center gap-[18px]">
        {props.orb}
        <div className="min-w-0 flex-[1_1_300px]">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="ai-text m-0 text-[30px] font-bold tracking-tight">{agent.name}</h1>
            {props.status}
          </div>
          <p className="m-0 mt-1 text-ink-4">
            {agent.dept}のAI社員。{agent.description}
          </p>
        </div>
        {canEdit && (
          <button type="submit" disabled={pending} className="ai-btn min-h-12 px-7 text-sm">
            {pending ? "保存中…" : "保存する"}
          </button>
        )}
      </div>
      {!canEdit && <p className="m-0 -mt-2 text-[13px] text-sub">設定を変えられるのはオーナーだけです。</p>}
      {state && !dirty && (
        <p role="status" className={`m-0 -mt-2 text-[13px] ${state.ok ? "text-link" : "text-danger"}`}>
          {state.message}
        </p>
      )}

      <fieldset disabled={!canEdit} className="m-0 flex min-w-0 flex-wrap gap-6 border-none p-0">
        <section className="flex min-w-0 flex-[3_1_480px] flex-col gap-5">
          <div className={`${panel} flex flex-col gap-2.5`}>
            <label htmlFor="role" className="text-[15px] font-bold">
              役割と指示
            </label>
            <p className="m-0 text-xs text-sub">
              {agent.name}がいつも守る方針です。会社の言葉づかいや、やってはいけないことを書きます。会社の基本情報と出力の形式は自動で足されます。
            </p>
            <textarea
              id="role"
              name="systemPrompt"
              rows={10}
              required
              maxLength={8000}
              defaultValue={agent.systemPrompt}
              className="ai-field resize-y p-3.5 text-sm leading-[1.7]"
            />
          </div>

          <div className={panel}>
            <h2 className="m-0 mb-1 text-[15px] font-bold">任せる範囲</h2>
            <p className="m-0 mb-3.5 text-xs text-sub">どこまで{agent.name}が自分で判断してよいかを決めます。</p>
            <div role="radiogroup" aria-label="任せる範囲" className="flex flex-col gap-2.5">
              {LEVELS.map((l) => {
                const on = level === l.id;
                const color = on ? "var(--color-accent)" : "rgb(148 170 210 / 0.25)";
                return (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setLevel(l.id);
                      touch();
                    }}
                    className={`flex items-start gap-3.5 rounded-xl border px-4 py-3.5 text-left text-inherit transition-[background,box-shadow] ${
                      on ? "bg-accent/10 shadow-[0_0_24px_-10px_rgb(110_155_255/0.8)]" : "bg-white/[0.02] hover:bg-white/[0.05]"
                    }`}
                    style={{ borderColor: color }}
                  >
                    <span className="mt-0.5 box-border flex size-[18px] flex-none items-center justify-center rounded-full border-2" style={{ borderColor: color }}>
                      <span className="size-2 rounded-full" style={{ background: on ? color : "transparent" }} />
                    </span>
                    <span>
                      <span className="block text-sm font-bold">{l.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-ink-4">{l.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <aside className="flex min-w-0 flex-[2_1_320px] flex-col gap-5">
          <div className={panel}>
            <h2 className="m-0 mb-1 text-[15px] font-bold">使えるツール</h2>
            <p className="m-0 mb-3 text-xs text-sub">オンにしたものだけ{agent.name}が使えます。</p>
            {TOOLS.map((t) => {
              const on = !!tools[t.id];
              return (
                <div key={t.id} className="flex items-center justify-between gap-3 border-t border-white/[0.06] py-2.5">
                  <span>
                    <span className="block text-sm">{t.name}</span>
                    <span className="block text-[11px] text-sub">
                      {t.desc}
                      {t.provider && !props.connected.includes(t.provider) && (
                        <>
                          <br />
                          <Link href="/settings/integrations" className="text-link">
                            連携の画面で接続すると使えます
                          </Link>
                        </>
                      )}
                    </span>
                  </span>
                  {on && <input type="hidden" name={`tool_${t.id}`} value="on" />}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={t.name}
                    onClick={() => {
                      setTools({ ...tools, [t.id]: !on });
                      touch();
                    }}
                    className="flex h-7 w-12 flex-none rounded-full border-none p-[3px] transition-[background] disabled:opacity-50"
                    style={{
                      background: on ? "linear-gradient(135deg, var(--color-accent-3), var(--color-accent), var(--color-accent-2))" : "rgb(148 170 210 / 0.2)",
                      justifyContent: on ? "flex-end" : "flex-start",
                      boxShadow: on ? "0 0 16px -4px rgb(110 155 255 / 0.8)" : "none",
                    }}
                  >
                    <span className="size-[22px] rounded-full bg-white shadow" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className={`${panel} flex flex-col gap-2.5`}>
            <label htmlFor="budget" className="text-[15px] font-bold">
              月の予算上限
            </label>
            <p className="m-0 text-xs leading-relaxed text-sub">
              AIの利用料の上限です。今月の利用料が90%に達したら、作業を止めて知らせます。0円にすると作業しません。
            </p>
            <div className="flex items-center gap-2">
              <span className="text-sub">¥</span>
              <input
                id="budget"
                name="budget"
                inputMode="numeric"
                required
                defaultValue={agent.budget}
                className="ai-field h-12 min-w-0 flex-1 px-3.5 text-sm"
              />
            </div>
            <div className="mt-1">
              <div className="flex justify-between text-[11px] text-sub">
                <span>今月の利用料</span>
                <span className="font-display">
                  ¥{usage.costJpy.toLocaleString("ja-JP", { maximumFractionDigits: 0 })} / ¥{agent.budget.toLocaleString("ja-JP")}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: barColor }} />
              </div>
              <p className="m-0 mt-1.5 font-display text-[11px] text-sub">
                入力 {usage.inputTokens.toLocaleString("ja-JP")} / 出力 {usage.outputTokens.toLocaleString("ja-JP")} トークン
              </p>
            </div>
            {agent.pausedReason === "budget" && (
              <p role="alert" className="m-0 text-[13px] leading-relaxed text-approve">
                予算の90%に達したため停止中です。予算を上げて保存したあと、「AI社員」の画面から再開してください。
              </p>
            )}
          </div>
        </aside>
      </fieldset>
    </form>
  );
}
