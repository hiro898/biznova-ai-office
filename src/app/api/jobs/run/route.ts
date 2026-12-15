import { processQueue } from "@/lib/jobs";
import { syncStaleKpis } from "@/lib/integrations/kpi";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 300;

/** キューに残ったタスクを実行する。Vercel Cron などから CRON_SECRET 付きで呼ぶ。 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const processed = await processQueue();
  // freee につながっている会社の経営指標を、6時間より古ければ取り直す
  const kpiSynced = await syncStaleKpis(createAdminClient());
  return Response.json({ processed, kpiSynced });
}
