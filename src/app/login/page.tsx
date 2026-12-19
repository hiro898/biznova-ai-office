import { Suspense } from "react";
import { LoginForm } from "./LoginForm";
import { AuthCard } from "@/components/AuthCard";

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
    <AuthCard sub="AIオフィス">
        <div>
          <h1 className="m-0 text-[26px] font-bold tracking-tight">
            <span className="ai-text">ログイン</span>
          </h1>
          <p className="m-0 mt-2 text-[13px] leading-relaxed text-ink-4">
            メールアドレスにログイン用のリンクを送ります。パスワードはいりません。
          </p>
        </div>
        <Suspense>
          <LinkError searchParams={searchParams} />
        </Suspense>
        <LoginForm />
    </AuthCard>
  );
}
