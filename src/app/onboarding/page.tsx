import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/Logo";
import { OnboardingForm } from "./OnboardingForm";

export const metadata = { title: "はじめての設定 | BIZNOVA" };

export default async function OnboardingPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const { count } = await supabase.from("members").select("id", { count: "exact", head: true });
  if (count) redirect("/");

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="flex w-full max-w-[560px] flex-col gap-6 rounded-2xl border border-line bg-panel p-7">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-xl font-bold tracking-[0.14em]">BIZNOVA</span>
        </div>
        <div>
          <h1 className="m-0 text-2xl font-bold">オフィスを開きましょう</h1>
          <p className="m-0 mt-2 text-[13px] leading-relaxed text-ink-4">
            会社名を入れると、6つの部署とAI社員（NOVA / KAI / LUMA / ORIN / MIRA / ZEN）が着任します。
            会社の説明は、AI社員が仕事をするときの前提になります。
          </p>
        </div>
        <OnboardingForm />
      </div>
    </main>
  );
}
