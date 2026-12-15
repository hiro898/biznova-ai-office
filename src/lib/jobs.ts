import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { runTask } from "@/lib/ai/run-task";
import type { Task } from "@/lib/types";

/**
 * DB のキュー（tasks.status = 'queued'）から順に取り出して実行する。
 * MVP では指示の直後に after() で呼ぶ。取りこぼしは /api/jobs/run（Cron）が拾う。
 * claim_next_task は FOR UPDATE SKIP LOCKED で取り出すので、同時に何本走っても二重実行しない。
 */
export async function processQueue({ maxTasks = 5, concurrency = 3 } = {}) {
  const admin = createAdminClient();
  let processed = 0;

  const worker = async () => {
    while (processed < maxTasks) {
      const { data, error } = await admin.rpc("claim_next_task");
      if (error) {
        console.error("[jobs] claim failed", error.message);
        return;
      }
      const task = (data as Task[] | null)?.[0];
      if (!task) return;
      processed++;
      await runTask(admin, task);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, worker));
  return processed;
}
