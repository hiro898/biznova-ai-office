import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AuthCard } from "@/components/AuthCard";
import { OnboardingForm } from "./OnboardingForm";

export const metadata = { title: "はじめての設定 | BIZNOVA" };

export default async function OnboardingPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const { count } = await supabase.from("members").select("id", { count: "exact", head: true });
  if (count) redirect("/");

  return (
    <AuthCard maxWidth={560}>
        <div>
          <h1 className="m-0 text-[26px] font-bold tracking-tight">
            <span className="ai-text">オフィス</span>を開きましょう
          </h1>
          <p className="m-0 mt-2 text-[13px] leading-relaxed text-ink-4">
            会社名を入れると、6つの部署とAI社員（NOVA / KAI / LUMA / ORIN / MIRA / ZEN）が着任します。
            会社の説明は、AI社員が仕事をするときの前提になります。
          </p>
        </div>
        <OnboardingForm />
    </AuthCard>
  );
}
