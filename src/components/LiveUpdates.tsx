"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const TABLES = ["agents", "tasks", "approvals", "activity_log", "companies"] as const;

/**
 * Supabase Realtime で変更を受け取り、画面のデータを取り直す（SPEC §5・フェーズ2）。
 * RLS が効くので、届くのは自分の会社の変更だけ。
 * つながらないときは、作業中のタスクがある間だけ数秒ごとに取り直す。
 */
export function LiveUpdates({ fallbackActive }: { fallbackActive: boolean }) {
  const router = useRouter();
  const [connected, setConnected] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const refresh = () => {
      // 進み具合の更新などが続けて届くので、まとめて1回だけ取り直す
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 250);
    };
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    // ログイン中のトークンで購読しないと、RLS で何も届かない
    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) void supabase.realtime.setAuth(session.access_token);
    });

    void supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      channel = supabase.channel("office");
      for (const table of TABLES) {
        channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, refresh);
      }
      channel.subscribe((status) => setConnected(status === "SUBSCRIBED"));
    });

    return () => {
      cancelled = true;
      authSub.subscription.unsubscribe();
      if (timer.current) clearTimeout(timer.current);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [router]);

  useEffect(() => {
    if (connected || !fallbackActive) return;
    const id = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(id);
  }, [connected, fallbackActive, router]);

  return <span hidden data-live={connected ? "on" : "off"} />;
}
