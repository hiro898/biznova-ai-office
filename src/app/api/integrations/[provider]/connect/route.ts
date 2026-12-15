import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/data";
import { authorizeUrl } from "@/lib/integrations/oauth";
import { getProvider, isConfigured, isProvider } from "@/lib/integrations/providers";

/** 連携の開始：オーナーだけ。state を Cookie に入れて、サービスの認可画面へ送る */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/integrations/[provider]/connect">) {
  const { provider } = await ctx.params;
  const back = (q: string) => NextResponse.redirect(new URL(`/settings/integrations?${q}`, request.url));
  if (!isProvider(provider)) return back("error=unknown");
  const session = await requireSession();
  if (session.role !== "owner") return back("error=owner");
  if (!isConfigured(getProvider(provider))) return back(`error=not_configured&provider=${provider}`);

  const state = randomBytes(24).toString("base64url");
  (await cookies()).set(`oauth_state_${provider}`, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: `/api/integrations/${provider}`,
    maxAge: 600,
  });
  return NextResponse.redirect(authorizeUrl(provider, state));
}
