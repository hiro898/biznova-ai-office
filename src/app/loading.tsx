/** データを読む間の表示（ページ全体がログイン中のユーザーごとに変わるため） */
export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center" aria-busy="true">
      <p className="font-display text-xs tracking-[0.2em] text-sub">LOADING…</p>
    </div>
  );
}
