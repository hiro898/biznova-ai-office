import { createBrowserClient } from "@supabase/ssr";

/** ブラウザ用（Realtime の購読だけに使う。読み書きはサーバー経由） */
export function createClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
