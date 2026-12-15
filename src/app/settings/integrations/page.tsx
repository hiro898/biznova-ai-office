import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/data";
import { getProvider, isConfigured, PROVIDERS, type Provider } from "@/lib/integrations/providers";
import type { Integration } from "@/lib/types";
import { DisconnectButton, FreeeCompanySelect } from "./IntegrationControls";

export const metadata = { title: "連携 | BIZNOVA" };

const INFO: Record<Provider, { what: string; uses: string }> = {
  google_drive: { what: "社内資料を検索して読みます（読み取りのみ）。", uses: "AI社員の「Googleドライブ」ツール" },
  slack: { what: "公開チャンネルのメッセージを検索します。投稿はしません。", uses: "AI社員の「Slack」ツール" },
  freee: { what: "損益計算書を読み、経営指標の売上と営業利益に入れます（読み取りのみ）。", uses: "経営指標、AI社員の「会計ソフト」ツール" },
};

const ERRORS: Record<string, string> = {
  owner: "連携を変えられるのはオーナーだけです。",
  not_configured: "このサービスのアプリ登録（クライアントID・シークレット）がまだです。docs/INTEGRATIONS.md の手順で設定してください。",
  denied: "接続がキャンセルされました。",
  state: "接続の確認に失敗しました。もう一度お試しください。",
  token: "サービスから接続の許可を受け取れませんでした。もう一度お試しください。",
  failed: "接続に失敗しました。もう一度お試しください。",
  unknown: "不明な連携です。",
};

export default async function IntegrationsPage({ searchParams }: PageProps<"/settings/integrations">) {
  return (
    <AppShell>
      {() => <Integrations searchParams={searchParams} />}
    </AppShell>
  );
}

async function Integrations({ searchParams }: { searchParams: PageProps<"/settings/integrations">["searchParams"] }) {
  const sp = await searchParams;
  const session = await requireSession();
  const isOwner = session.role === "owner";
  const supabase = await createClient();
  const { data } = await supabase.from("integrations").select("*");
  const rows = new Map(((data ?? []) as Integration[]).map((r) => [r.provider, r]));
  const error = typeof sp.error === "string" ? sp.error : null;
  const connected = typeof sp.connected === "string" ? sp.connected : null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="m-0 text-lg font-bold">外部サービスとの連携</h2>
        <p className="m-0 mt-1 text-[13px] leading-relaxed text-sub">
          会社全体で1つずつ接続します。どれも読み取りのみで、AI社員が外へ送ったり、書き換えたりすることはありません。
          {!isOwner && " 接続や解除はオーナーだけができます。"}
        </p>
      </div>
      {error && (
        <p role="alert" className="m-0 rounded-xl border border-danger/50 bg-panel p-3 text-[13px] text-danger">
          {ERRORS[error] ?? ERRORS.failed}
        </p>
      )}
      {connected && rows.has(connected as Provider) && (
        <p role="status" className="m-0 rounded-xl border border-line bg-panel p-3 text-[13px]">
          {getProvider(connected as Provider).name}と接続しました。
        </p>
      )}
      {PROVIDERS.map((p) => {
        const cfg = getProvider(p);
        const row = rows.get(p);
        const configured = isConfigured(cfg);
        return (
          <section key={p} aria-labelledby={`int-${p}`} className="rounded-2xl border border-line bg-panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 id={`int-${p}`} className="m-0 text-[15px] font-bold">
                  {cfg.name}
                </h3>
                <p className="m-0 mt-1 text-[13px] text-ink-3">{INFO[p].what}</p>
                <p className="m-0 mt-0.5 text-[11px] text-sub">使う場所：{INFO[p].uses}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  !row ? "bg-bg text-sub" : row.status === "error" ? "bg-bg text-danger" : "bg-bg text-accent"
                }`}
              >
                {!row ? "未接続" : row.status === "error" ? "要再接続" : "接続中"}
              </span>
            </div>

            {row && (
              <div className="mt-3 flex flex-col gap-1 text-[13px]">
                {row.account_label && <p className="m-0">接続先：{row.account_label}</p>}
                <p className="m-0 text-[11px] text-sub">
                  接続日時：{new Date(row.connected_at).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}
                </p>
                {row.last_error && (
                  <p role="alert" className="m-0 text-xs text-danger">
                    {row.last_error}
                  </p>
                )}
                {p === "freee" && (row.config.companies?.length ?? 0) > 1 && (
                  <FreeeCompanySelect
                    companies={row.config.companies!}
                    current={row.config.freee_company_id ?? null}
                    disabled={!isOwner}
                  />
                )}
              </div>
            )}

            {isOwner && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {configured ? (
                  // ページ遷移で OAuth の画面へ進むので、リンクにする（prefetch しない）
                  <a
                    href={`/api/integrations/${p}/connect`}
                    className="flex min-h-10 items-center rounded-lg bg-accent px-4 text-xs font-bold text-accent-ink no-underline hover:text-accent-ink"
                  >
                    {row ? "接続し直す" : "接続する"}
                  </a>
                ) : (
                  <p className="m-0 text-xs text-sub">
                    アプリ登録（{cfg.clientIdEnv} / {cfg.clientSecretEnv}）か暗号化キー（INTEGRATION_ENCRYPTION_KEY）がまだのため接続できません。手順は docs/INTEGRATIONS.md にあります。
                  </p>
                )}
                {row && <DisconnectButton provider={p} name={cfg.name} />}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
