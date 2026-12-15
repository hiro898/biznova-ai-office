import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { freeePl } from "./apis";
import { getConnection, IntegrationError, markError, markOk } from "./oauth";

/** 日本時間の今月1日と今日（yyyy-mm-dd） */
export function thisMonthRange(now = new Date()) {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return { start: `${ymd.slice(0, 7)}-01`, end: ymd, period: ymd.slice(0, 7) };
}

/** freee の損益計算書から、今月の売上と営業利益を経営指標に入れる（SPEC フェーズ3） */
export async function syncFreeeKpi(admin: SupabaseClient, companyId: string) {
  const conn = await getConnection(admin, companyId, "freee");
  if (!conn) return { ok: false as const, message: "freee につながっていません。" };
  const freeeCompanyId = Number(conn.config.freee_company_id);
  if (!freeeCompanyId) return { ok: false as const, message: "freee の事業所を選んでください。" };

  const { start, end, period } = thisMonthRange();
  try {
    const pl = await freeePl(conn.accessToken, freeeCompanyId, start, end);
    await admin.rpc("set_company_kpi_from_source", {
      p_company: companyId,
      p_source: "freee",
      p_sales: pl.sales,
      p_profit: pl.operatingProfit,
      p_period: period,
    });
    await markOk(admin, conn.id);
    if (pl.sales == null || pl.operatingProfit == null) {
      return { ok: true as const, message: "freee から取得しましたが、売上高または営業損益の行が見つかりませんでした。" };
    }
    return { ok: true as const, message: "freee から最新の数字を取得しました。" };
  } catch (err) {
    const message = err instanceof IntegrationError ? err.message : "freee から取得できませんでした。";
    if (err instanceof IntegrationError && err.auth) await markError(admin, conn.id, "接続が切れています。もう一度接続してください。");
    return { ok: false as const, message };
  }
}

/** Cron から：freee につながっている会社の経営指標を、古ければ取り直す */
export async function syncStaleKpis(admin: SupabaseClient, maxAgeMinutes = 360) {
  const { data } = await admin.from("integrations").select("company_id, companies(kpi_synced_at)").eq("provider", "freee");
  const cutoff = Date.now() - maxAgeMinutes * 60 * 1000;
  let n = 0;
  for (const row of (data ?? []) as unknown as { company_id: string; companies: { kpi_synced_at: string | null } | null }[]) {
    const at = row.companies?.kpi_synced_at ? new Date(row.companies.kpi_synced_at).getTime() : 0;
    if (at < cutoff) {
      await syncFreeeKpi(admin, row.company_id);
      n++;
    }
  }
  return n;
}
