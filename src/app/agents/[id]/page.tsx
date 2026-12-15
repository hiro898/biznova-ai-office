import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { currentMonth, requireSession } from "@/lib/data";
import { Logo } from "@/components/Logo";
import { StatusPill } from "@/components/status";
import type { Agent } from "@/lib/types";
import { AgentSettingsForm } from "./AgentSettingsForm";

export const metadata = { title: "AI社員の設定 | BIZNOVA" };

export default async function AgentSettingsPage({ params }: PageProps<"/agents/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const session = await requireSession();
  const supabase = await createClient();

  const { data: agent } = await supabase.from("agents").select("*, departments(name)").eq("id", id).maybeSingle();
  if (!agent) notFound();
  const a = agent as Agent & { departments: { name: string } };
  const { data: usage } = await supabase
    .from("usage")
    .select("input_tokens, output_tokens, cost_jpy")
    .eq("agent_id", id)
    .eq("month", currentMonth())
    .maybeSingle();

  const { data: integ } = await supabase.from("integrations").select("provider");

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center gap-4 border-b border-line-soft bg-chrome px-4 py-3.5 sm:px-7">
        <Link href="/agents" className="flex min-h-11 items-center gap-2 rounded-[10px] border border-line px-3.5 text-[13px] text-ink-3 no-underline hover:text-ink">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          AI社員に戻る
        </Link>
        <Logo size={22} />
        <span className="font-display text-base font-bold tracking-[0.14em]">BIZNOVA</span>
        <span className="text-[13px] text-sub">AI社員の設定</span>
      </header>

      <main className="mx-auto box-border flex max-w-[1100px] flex-col gap-6 px-4 py-8 sm:px-7">
        <AgentSettingsForm
          canEdit={session.role === "owner"}
          agent={{
            id: a.id,
            name: a.name,
            dept: a.departments.name,
            description: a.description,
            systemPrompt: a.system_prompt,
            autonomy: a.autonomy,
            tools: a.tools,
            budget: a.monthly_budget_jpy,
            pausedReason: a.paused_reason,
          }}
          usage={{
            costJpy: Number(usage?.cost_jpy ?? 0),
            inputTokens: Number(usage?.input_tokens ?? 0),
            outputTokens: Number(usage?.output_tokens ?? 0),
          }}
          status={<StatusPill status={a.status} />}
          connected={(integ ?? []).map((r) => r.provider as string)}
        />
      </main>
    </div>
  );
}
