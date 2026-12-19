import { Logo } from "./Logo";

/** ログイン・初期設定の中央のカード */
export function AuthCard({ maxWidth = 420, sub, children }: { maxWidth?: number; sub?: string; children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50 blur-3xl"
        style={{ background: "conic-gradient(from 120deg, rgb(95 212 255 / 0.35), rgb(110 155 255 / 0.4), rgb(165 139 255 / 0.35), rgb(95 212 255 / 0.35))" }}
      />
      <div className="ai-border glass relative flex w-full animate-rise flex-col gap-6 rounded-3xl p-7 sm:p-8" style={{ maxWidth }}>
        <div className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-xl font-bold tracking-[0.14em]">BIZNOVA</span>
          <span className="rounded-md border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-display text-[10px] font-bold tracking-[0.12em] text-link">AI</span>
          {sub && <span className="text-[13px] text-sub">{sub}</span>}
        </div>
        {children}
      </div>
    </main>
  );
}
