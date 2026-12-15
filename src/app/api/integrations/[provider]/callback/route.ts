import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { freeeCompanies, googleEmail } from "@/lib/integrations/apis";
import { syncFreeeKpi } from "@/lib/integrations/kpi";
import { exchangeCode, IntegrationError, saveConnection } from "@/lib/integrations/oauth";
import { getProvider, isProvider } from "@/lib/integrations/providers";

/** 連携の戻り先：state を確かめ、トークンを暗号化して保存する */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/integrations/[provider]/callback">) {
  const { provider } = await ctx.params;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const back = (q: string) => NextResponse.redirect(new URL(`/settings/integrations?${q}`, `${proto}://${host}`));
  if (!isProvider(provider)) return back("error=unknown");

  const session = await requireSession();
  if (session.role !== "owner") return back("error=owner");

  const jar = await cookies();
  const expected = jar.get(`oauth_state_${provider}`)?.value;
  jar.delete({ name: `oauth_state_${provider}`, path: `/api/integrations/${provider}` });
  const url = request.nextUrl;
  if (url.searchParams.get("error")) return back(`error=denied&provider=${provider}`);
  const code = url.searchParams.get("code");
  if (!code || !expected || url.searchParams.get("state") !== expected) return back(`error=state&provider=${provider}`);

  const admin = createAdminClient();
  try {
    const tokens = await exchangeCode(provider, code);
    let label = "";
    const config: Record<string, unknown> = {};
    if (provider === "google_drive") {
      label = await googleEmail(tokens.accessToken).catch(() => "");
    } else if (provider === "slack") {
      const team = tokens.raw.team as { name?: string; id?: string } | undefined;
      label = team?.name ?? "";
      config.team_id = team?.id;
    } else if (provider === "freee") {
      const companies = await freeeCompanies(tokens.accessToken);
      config.companies = companies.map((c) => ({ id: c.id, name: c.display_name ?? c.name ?? String(c.id) }));
      const first = companies[0];
      if (first) {
        config.freee_company_id = first.id;
        label = first.display_name ?? first.name ?? "";
      }
    }
    await saveConnection(admin, { companyId: session.company.id, provider, userId: session.userId, tokens, label, config });
    await admin.rpc("log_activity", {
      p_company: session.company.id,
      p_actor: "user",
      p_actor_id: session.userId,
      p_kind: "info",
      p_text: `${getProvider(provider).name}と連携しました（読み取りのみ）${label ? `：${label}` : ""}。`,
    });
    if (provider === "freee") await syncFreeeKpi(admin, session.company.id);
    return back(`connected=${provider}`);
  } catch (err) {
    console.error("[integrations] callback failed", provider, err instanceof Error ? err.message : err);
    return back(`error=${err instanceof IntegrationError ? "token" : "failed"}&provider=${provider}`);
  }
}
