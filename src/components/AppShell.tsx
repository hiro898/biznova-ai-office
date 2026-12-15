import { after } from "next/server";
import { getOfficeData, requireSession } from "@/lib/data";
import { processQueue } from "@/lib/jobs";
import { ApprovalList } from "./ApprovalList";
import { CommandForm } from "./CommandForm";
import { Header } from "./Header";
import { KpiCard } from "./KpiCard";
import { LiveUpdates } from "./LiveUpdates";
import Link from "next/link";
import { Nav } from "./Nav";
import { SelectedDept } from "./SelectedDept";
import { SelectionProvider } from "./Selection";
import type { OfficeData } from "@/lib/data";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("ja-JP", { hour: "numeric", hour12: false, timeZone: "Asia/Tokyo" }).format(new Date()));
  if (h >= 5 && h < 11) return "おはようございます。";
  if (h >= 11 && h < 18) return "こんにちは。";
  return "おつかれさまです。";
}

/** オフィス / AI社員 / 活動ログ 共通の枠（ヘッダー、左メニュー、指示欄、右の列） */
export async function AppShell({ children }: { children: (data: OfficeData) => React.ReactNode }) {
  const session = await requireSession();
  const data = await getOfficeData();
  // Vercel Hobby の Cron は1日1回なので、取りこぼし（1分以上待っている、10分以上止まっている）は
  // ページを開いたときにも拾い直す。claim_next_task が二重実行を防ぐ
  if (data.needsKick) after(() => processQueue());
  const initial = (data.depts.find((d) => d.status === "run") ?? data.depts[0])?.id ?? "";

  return (
    <SelectionProvider initial={initial}>
      <LiveUpdates fallbackActive={data.hasActiveWork} />
      <div className="flex min-h-screen flex-col">
        <Header
          companyName={session.company.name}
          displayName={session.displayName}
          runningCount={data.runningCount}
          approvalCount={data.approvals.length}
        />
        <div className="flex flex-1 flex-col md:flex-row">
          <Nav />
          <main className="flex min-w-0 flex-1 flex-wrap content-start gap-6 p-4 sm:p-7">
            <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
              <div>
                <p className="m-0 mb-1.5 font-display text-xs tracking-[0.2em] text-accent">COMMAND CENTER</p>
                <h1 className="m-0 text-2xl leading-snug font-bold sm:text-[30px]">{greeting()}今日は何を進めますか？</h1>
              </div>
              {data.budgetStopped.length > 0 && (
                <div role="alert" className="flex flex-col gap-2 rounded-2xl border border-approve-line bg-panel p-4 text-[13px] leading-relaxed">
                  {data.budgetStopped.map((b) => (
                    <p key={b.agentId} className="m-0">
                      <span className="font-bold text-approve">予算で停止中：</span>
                      {b.agent}（{b.dept}）は今月の予算の90%に達したため、作業を止めています。{" "}
                      <Link href={`/agents/${b.agentId}`}>予算を見直す</Link>
                    </p>
                  ))}
                </div>
              )}
              <CommandForm />
              {children(data)}
            </section>
            <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
              <SelectedDept depts={data.depts} />
              <KpiCard
                sales={session.company.kpi_sales_jpy}
                profit={session.company.kpi_profit_jpy}
                doneCount={data.doneCount}
                approvalCount={data.approvals.length}
                canEdit={session.role === "owner"}
                source={session.company.kpi_source}
                period={session.company.kpi_period}
                syncedAt={session.company.kpi_synced_at}
              />
              <ApprovalList approvals={data.approvals} />
            </aside>
          </main>
        </div>
      </div>
    </SelectionProvider>
  );
}
