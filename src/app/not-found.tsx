import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
      <h1 className="m-0 text-xl font-bold">ページが見つかりません</h1>
      <Link href="/">オフィスに戻る</Link>
    </main>
  );
}
