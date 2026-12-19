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
  return (
    <OfficeLayout
      company={session.company}
      displayName={session.displayName}
      canEdit={session.role === "owner"}
      data={data}
    >
      {children(data)}
    </OfficeLayout>
  );
}

type Company = Awaited<ReturnType<typeof requireSession>>["company"];

/** 画面の枠（データの取得はしない。AppShell から呼ぶ） */
export function OfficeLayout({
  company,
  displayName,
  canEdit,
  data,
  children,
}: {
  company: Company;
  displayName: string;
  canEdit: boolean;
  data: OfficeData;
  children: React.ReactNode;
}) {
  const initial = (data.depts.find((d) => d.status === "run") ?? data.depts[0])?.id ?? "";

  return (
    <SelectionProvider initial={initial}>
      <LiveUpdates fallbackActive={data.hasActiveWork} />
      <div className="flex min-h-screen flex-col">
        <Header
          companyName={company.name}
          displayName={displayName}
          runningCount={data.runningCount}
          approvalCount={data.approvals.length}
        />
        <div className="flex flex-1 flex-col md:flex-row">
          <Nav />
          <main className="flex min-w-0 flex-1 flex-wrap content-start gap-6 p-4 sm:p-7">
            <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
              <div className="animate-rise pt-2">
                <p className="m-0 mb-3 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 font-display text-[11px] tracking-[0.2em] text-link">
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-3">
                    <path d="M12 2.5c.4 4.6 2.9 7.1 7.5 7.5-4.6.4-7.1 2.9-7.5 7.5-.4-4.6-2.9-7.1-7.5-7.5 4.6-.4 7.1-2.9 7.5-7.5z" />
                  </svg>
                  COMMAND CENTER
                </p>
                <h1 className="m-0 text-[26px] leading-snug font-bold tracking-tight sm:text-[34px]">
                  {greeting()}
                  <br className="sm:hidden" />
                  <span className="ai-text">今日は何を進めますか？</span>
                </h1>
              </div>
              {data.budgetStopped.length > 0 && (
                <div role="alert" className="flex flex-col gap-2 glass rounded-2xl !border-approve-line p-4 text-[13px] leading-relaxed">
                  {data.budgetStopped.map((b) => (
                    <p key={b.agentId} className="m-0">
                      <span className="font-bold text-approve">予算で停止中：</span>
                      {b.agent}（{b.dept}）は今月の予算の90%に達したため、作業を止めています。{" "}
                      <Link href={`/agents/${b.agentId}`}>予算を見直す</Link>
                    </p>
                  ))}
                </div>
              )}
              <CommandForm depts={data.depts} />
              {children}
            </section>
            <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
              <SelectedDept depts={data.depts} />
              <KpiCard
                sales={company.kpi_sales_jpy}
                profit={company.kpi_profit_jpy}
                doneCount={data.doneCount}
                approvalCount={data.approvals.length}
                canEdit={canEdit}
                source={company.kpi_source}
                period={company.kpi_period}
                syncedAt={company.kpi_synced_at}
              />
              <ApprovalList approvals={data.approvals} />
            </aside>
          </main>
        </div>
      </div>
    </SelectionProvider>
  );
}
