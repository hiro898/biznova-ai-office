import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decrypt, encrypt } from "./crypto";
import { getProvider, redirectUri, type Provider } from "./providers";

export class IntegrationError extends Error {
  /** 認証が切れている（取り消し・失効）。接続し直しが要る */
  readonly auth: boolean;
  constructor(message: string, opts: { auth?: boolean } = {}) {
    super(message);
    this.auth = opts.auth ?? false;
  }
}

interface TokenSet {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: string | null;
  raw: Record<string, unknown>;
}

export function authorizeUrl(provider: Provider, state: string) {
  const p = getProvider(provider);
  const url = new URL(p.authorizeUrl);
  url.searchParams.set("client_id", process.env[p.clientIdEnv] ?? "");
  url.searchParams.set("redirect_uri", redirectUri(provider));
  url.searchParams.set("state", state);
  if (provider !== "slack") url.searchParams.set("response_type", "code");
  for (const [k, v] of Object.entries(p.authorizeParams)) url.searchParams.set(k, v);
  return url.toString();
}

async function tokenRequest(provider: Provider, params: Record<string, string>): Promise<TokenSet> {
  const p = getProvider(provider);
  const body = new URLSearchParams({
    client_id: process.env[p.clientIdEnv] ?? "",
    client_secret: process.env[p.clientSecretEnv] ?? "",
    ...params,
  });
  const res = await fetch(p.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body,
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || json.ok === false || json.error) {
    throw new IntegrationError(`${p.name}の認証に失敗しました（${String(json.error ?? res.status)}）`);
  }
  // Slack はユーザートークンが authed_user の中に入っている
  const src = (provider === "slack" ? (json.authed_user as Record<string, unknown>) : json) ?? {};
  const accessToken = src.access_token as string | undefined;
  if (!accessToken) throw new IntegrationError(`${p.name}からトークンを受け取れませんでした`);
  const expiresIn = Number(src.expires_in);
  return {
    accessToken,
    refreshToken: (src.refresh_token as string | undefined) ?? null,
    expiresAt: Number.isFinite(expiresIn) && expiresIn > 0 ? new Date(Date.now() + expiresIn * 1000).toISOString() : null,
    raw: json,
  };
}

export function exchangeCode(provider: Provider, code: string) {
  return tokenRequest(provider, { grant_type: "authorization_code", code, redirect_uri: redirectUri(provider) });
}

/** 接続を保存する（トークンは暗号化して別テーブルへ） */
export async function saveConnection(
  admin: SupabaseClient,
  args: { companyId: string; provider: Provider; userId: string; tokens: TokenSet; label: string; config: Record<string, unknown> },
) {
  const { data, error } = await admin
    .from("integrations")
    .upsert(
      {
        company_id: args.companyId,
        provider: args.provider,
        status: "connected",
        account_label: args.label,
        config: args.config,
        last_error: null,
        connected_by: args.userId,
        connected_at: new Date().toISOString(),
      },
      { onConflict: "company_id,provider" },
    )
    .select("id")
    .single();
  if (error || !data) throw new IntegrationError(error?.message ?? "保存に失敗しました");
  const { error: secretError } = await admin.from("integration_secrets").upsert({
    integration_id: data.id,
    access_token_enc: encrypt(args.tokens.accessToken),
    refresh_token_enc: args.tokens.refreshToken ? encrypt(args.tokens.refreshToken) : null,
    expires_at: args.tokens.expiresAt,
  });
  if (secretError) throw new IntegrationError(secretError.message);
  return data.id as string;
}

export interface Connection {
  id: string;
  provider: Provider;
  config: Record<string, unknown>;
  accessToken: string;
}

/** 使えるアクセストークンを返す。期限が近ければ更新する（freee はリフレッシュトークンも入れ替わる） */
export async function getConnection(admin: SupabaseClient, companyId: string, provider: Provider): Promise<Connection | null> {
  const { data: integ } = await admin
    .from("integrations")
    .select("id, config, integration_secrets(access_token_enc, refresh_token_enc, expires_at)")
    .eq("company_id", companyId)
    .eq("provider", provider)
    .maybeSingle();
  if (!integ) return null;
  const secret = (integ.integration_secrets as unknown as { access_token_enc: string; refresh_token_enc: string | null; expires_at: string | null } | null);
  if (!secret) return null;

  let accessToken = decrypt(secret.access_token_enc);
  const expiring = secret.expires_at && new Date(secret.expires_at).getTime() - Date.now() < 2 * 60 * 1000;
  if (expiring) {
    if (!secret.refresh_token_enc) {
      await markError(admin, integ.id, "接続の期限が切れました。もう一度接続してください。");
      throw new IntegrationError(`${getProvider(provider).name}の接続の期限が切れました`);
    }
    try {
      const t = await tokenRequest(provider, { grant_type: "refresh_token", refresh_token: decrypt(secret.refresh_token_enc) });
      accessToken = t.accessToken;
      await admin.from("integration_secrets").update({
        access_token_enc: encrypt(t.accessToken),
        // 新しいリフレッシュトークンが来たら差し替える（来なければ今のものを使い続ける）
        ...(t.refreshToken ? { refresh_token_enc: encrypt(t.refreshToken) } : {}),
        expires_at: t.expiresAt,
      }).eq("integration_id", integ.id);
    } catch (err) {
      await markError(admin, integ.id, "接続を更新できませんでした。もう一度接続してください。");
      throw err;
    }
  }
  return { id: integ.id, provider, config: (integ.config ?? {}) as Record<string, unknown>, accessToken };
}

export async function markError(admin: SupabaseClient, integrationId: string, message: string) {
  await admin.from("integrations").update({ status: "error", last_error: message }).eq("id", integrationId);
}

export async function markOk(admin: SupabaseClient, integrationId: string) {
  await admin.from("integrations").update({ status: "connected", last_error: null }).eq("id", integrationId).eq("status", "error");
}
