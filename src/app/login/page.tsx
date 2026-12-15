import { Suspense } from "react";
import { LoginForm } from "./LoginForm";
import { Logo } from "@/components/Logo";

export const metadata = { title: "ログイン | BIZNOVA" };

async function LinkError({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p role="alert" className="m-0 text-[13px] text-danger">
      リンクが無効か、期限が切れています。もう一度送ってください。
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="flex w-full max-w-[420px] flex-col gap-6 rounded-2xl border border-line bg-panel p-7">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-xl font-bold tracking-[0.14em]">BIZNOVA</span>
          <span className="text-[13px] text-sub">AIオフィス</span>
        </div>
        <div>
          <h1 className="m-0 text-2xl font-bold">ログイン</h1>
          <p className="m-0 mt-2 text-[13px] leading-relaxed text-ink-4">
            メールアドレスにログイン用のリンクを送ります。パスワードはいりません。
          </p>
        </div>
        <Suspense>
          <LinkError searchParams={searchParams} />
        </Suspense>
        <LoginForm />
      </div>
    </main>
  );
}
