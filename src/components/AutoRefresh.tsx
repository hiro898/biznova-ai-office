"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * 作業中のタスクがある間だけ、数秒ごとに画面のデータを取り直す。
 * フェーズ2で Supabase Realtime に置き換える。
 */
export function AutoRefresh({ active, intervalMs = 3000 }: { active: boolean; intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => router.refresh(), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs, router]);
  return null;
}
