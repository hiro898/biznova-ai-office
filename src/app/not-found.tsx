import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 p-6 text-center">
      <p className="ai-text m-0 font-display text-[64px] leading-none font-bold">404</p>
      <h1 className="m-0 text-xl font-bold">ページが見つかりません</h1>
      <Link href="/" className="ai-btn min-h-11 px-6 text-sm">
        オフィスに戻る
      </Link>
    </main>
  );
}
