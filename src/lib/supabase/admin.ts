import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * service_role で DB に触るクライアント。RLS を通らないので、
 * バックグラウンドジョブ（AI社員の実行）からだけ使う。画面の処理では使わない。
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
