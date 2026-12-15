import { processQueue } from "@/lib/jobs";

export const maxDuration = 300;

/** キューに残ったタスクを実行する。Vercel Cron などから CRON_SECRET 付きで呼ぶ。 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const processed = await processQueue();
  return Response.json({ processed });
}
