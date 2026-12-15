import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

/** ログイン中のユーザーとして DB に触るクライアント（RLS が効く） */
export async function createClient() {
  // 画面はすべてログイン中のユーザーごとに変わる。リクエストが来てから読む。
  await connection();
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Component からは書けない。proxy.ts がセッションを更新するので無視してよい。
          }
        },
      },
    },
  );
}
