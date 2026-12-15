import { AppShell } from "@/components/AppShell";
import { getActivityLog } from "@/lib/data";

export const metadata = { title: "活動ログ | BIZNOVA" };

const KIND_LABEL: Record<string, string> = {
  instruction: "指示",
  start: "着手",
  complete: "完了",
  approve: "承認",
  revise: "差し戻し",
  reject: "却下",
  error: "失敗",
  info: "お知らせ",
};

function formatTime(iso: string) {
  const d = new Date(iso);
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", ...o }).format(d);
  return { date: fmt({ month: "numeric", day: "numeric" }), time: fmt({ hour: "2-digit", minute: "2-digit", hour12: false }) };
}

export default async function LogPage() {
  const log = await getActivityLog();
  return (
    <AppShell>
      {() => (
        <div className="flex flex-col gap-3.5">
          <h2 className="m-0 text-lg font-bold">活動ログ</h2>
          {log.length === 0 ? (
            <p className="m-0 text-[13px] text-sub">まだ記録はありません。</p>
          ) : (
            <ol className="m-0 list-none rounded-[14px] border border-line bg-panel p-0">
              {log.map((l) => {
                const t = formatTime(l.created_at);
                return (
                  <li key={l.id} className="flex gap-4 border-b border-line-soft px-[18px] py-3 text-[13px] leading-normal last:border-b-0">
                    <time dateTime={l.created_at} className="flex-none font-display text-sub">
                      <span className="mr-1.5 text-[11px]">{t.date}</span>
                      {t.time}
                    </time>
                    <span className="flex-none text-[11px] leading-5 text-sub">{KIND_LABEL[l.kind] ?? ""}</span>
                    <span className={l.kind === "error" ? "text-danger" : "text-ink-2"}>{l.text}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </AppShell>
  );
}
