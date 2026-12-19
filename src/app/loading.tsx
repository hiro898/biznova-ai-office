/** データを読む間の表示（ページ全体がログイン中のユーザーごとに変わるため） */
export default function Loading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5" aria-busy="true">
      <span className="relative size-14" aria-hidden="true">
        <span
          className="absolute inset-0 animate-spin rounded-full"
          style={{ background: "conic-gradient(from 0deg, transparent 0 30%, var(--color-accent-3), var(--color-accent), var(--color-accent-2))" }}
        />
        <span className="absolute inset-[3px] rounded-full bg-bg" />
        <span className="absolute inset-[18px] animate-pulse rounded-full bg-gradient-to-br from-accent-3 to-accent-2 blur-[2px]" />
      </span>
      <p className="ai-shimmer m-0 font-display text-xs tracking-[0.3em]">LOADING…</p>
    </div>
  );
}
