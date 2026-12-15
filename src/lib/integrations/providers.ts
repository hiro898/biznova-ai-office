import "server-only";

export type Provider = "google_drive" | "slack" | "freee";
export const PROVIDERS: Provider[] = ["google_drive", "slack", "freee"];

export interface ProviderConfig {
  id: Provider;
  name: string;
  desc: string;
  /** agents.tools のキー */
  toolId: "drive" | "slack" | "accounting";
  authorizeUrl: string;
  tokenUrl: string;
  apiBase: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  /** 認可画面に足すパラメータ（スコープなど）。すべて読み取りだけ */
  authorizeParams: Record<string, string>;
}

/**
 * 開発・テスト用：INTEGRATION_FAKE_URL を設定すると、すべての通信を偽のサーバーに向ける。
 * 本番（NODE_ENV=production）では無視する。
 */
function fake(provider: Provider, path: string) {
  const base = process.env.NODE_ENV !== "production" ? process.env.INTEGRATION_FAKE_URL : undefined;
  return base ? `${base.replace(/\/$/, "")}/${provider}${path}` : null;
}

export function getProvider(id: Provider): ProviderConfig {
  switch (id) {
    case "google_drive":
      return {
        id,
        name: "Googleドライブ",
        desc: "社内資料を検索して読みます（読み取りのみ）",
        toolId: "drive",
        authorizeUrl: fake(id, "/authorize") ?? "https://accounts.google.com/o/oauth2/v2/auth",
        tokenUrl: fake(id, "/token") ?? "https://oauth2.googleapis.com/token",
        apiBase: fake(id, "/api") ?? "https://www.googleapis.com",
        clientIdEnv: "GOOGLE_CLIENT_ID",
        clientSecretEnv: "GOOGLE_CLIENT_SECRET",
        authorizeParams: {
          scope: "https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/userinfo.email",
          access_type: "offline",
          prompt: "consent",
          include_granted_scopes: "true",
        },
      };
    case "slack":
      return {
        id,
        name: "Slack",
        desc: "公開チャンネルのメッセージを検索して読みます（読み取りのみ。投稿はしません）",
        toolId: "slack",
        authorizeUrl: fake(id, "/authorize") ?? "https://slack.com/oauth/v2/authorize",
        tokenUrl: fake(id, "/token") ?? "https://slack.com/api/oauth.v2.access",
        apiBase: fake(id, "/api") ?? "https://slack.com/api",
        clientIdEnv: "SLACK_CLIENT_ID",
        clientSecretEnv: "SLACK_CLIENT_SECRET",
        // ユーザートークンで検索だけ行う（search:read）。書き込みのスコープは求めない
        authorizeParams: { user_scope: "search:read" },
      };
    case "freee":
      return {
        id,
        name: "freee会計",
        desc: "損益計算書を読み、経営指標に使います（読み取りのみ）",
        toolId: "accounting",
        authorizeUrl: fake(id, "/authorize") ?? "https://accounts.secure.freee.co.jp/public_api/authorize",
        tokenUrl: fake(id, "/token") ?? "https://accounts.secure.freee.co.jp/public_api/token",
        apiBase: fake(id, "/api") ?? "https://api.freee.co.jp",
        clientIdEnv: "FREEE_CLIENT_ID",
        clientSecretEnv: "FREEE_CLIENT_SECRET",
        authorizeParams: { scope: "read" },
      };
  }
}

export function isProvider(v: string): v is Provider {
  return (PROVIDERS as string[]).includes(v);
}

export function isConfigured(p: ProviderConfig) {
  // トークンを暗号化して保存するので、暗号化キーも要る
  return !!process.env[p.clientIdEnv] && !!process.env[p.clientSecretEnv] && !!process.env.INTEGRATION_ENCRYPTION_KEY;
}

export function redirectUri(provider: Provider) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000";
  return `${site.replace(/\/$/, "")}/api/integrations/${provider}/callback`;
}
