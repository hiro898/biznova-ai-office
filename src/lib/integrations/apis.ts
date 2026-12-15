import "server-only";
import { IntegrationError } from "./oauth";
import { getProvider, type Provider } from "./providers";

/** すべて GET（読み取り）だけ。書き込み・削除の呼び出しはこのファイルに置かない */
async function getJson<T>(provider: Provider, path: string, token: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(getProvider(provider).apiBase + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, cache: "no-store" });
  const json = (await res.json().catch(() => null)) as (T & { ok?: boolean; error?: unknown }) | null;
  if (!res.ok || !json || json.ok === false) {
    const auth = res.status === 401 || ["invalid_auth", "token_revoked", "token_expired", "account_inactive", "not_authed"].includes(String(json?.error));
    throw new IntegrationError(
      `${getProvider(provider).name}の読み取りに失敗しました（${res.status}${json?.error ? ` ${JSON.stringify(json.error).slice(0, 80)}` : ""}）`,
      { auth },
    );
  }
  return json;
}

async function getText(provider: Provider, path: string, token: string, params: Record<string, string> = {}) {
  const url = new URL(getProvider(provider).apiBase + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!res.ok) throw new IntegrationError(`${getProvider(provider).name}の読み取りに失敗しました（${res.status}）`, { auth: res.status === 401 });
  return res.text();
}

// ---------------------------------------------------------------------------
// Google ドライブ
// ---------------------------------------------------------------------------

export async function googleEmail(token: string) {
  const j = await getJson<{ email?: string }>("google_drive", "/oauth2/v2/userinfo", token);
  return j.email ?? "";
}

export interface DriveDoc {
  id: string;
  name: string;
  url: string;
  modifiedTime?: string;
  text?: string;
}

const TEXT_EXPORT: Record<string, string> = {
  "application/vnd.google-apps.document": "text/plain",
  "application/vnd.google-apps.spreadsheet": "text/csv",
  "application/vnd.google-apps.presentation": "text/plain",
};
const TEXT_DOWNLOAD = ["text/plain", "text/csv", "text/markdown"];

/** 全文検索して、上位の文書は本文（テキスト）も読む */
export async function driveSearch(token: string, query: string, { maxFiles = 8, readTop = 3, maxChars = 6000 } = {}) {
  const q = `fullText contains '${query.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' and trashed = false`;
  const j = await getJson<{ files?: { id: string; name: string; mimeType: string; webViewLink?: string; modifiedTime?: string }[] }>(
    "google_drive",
    "/drive/v3/files",
    token,
    { q, pageSize: String(maxFiles), fields: "files(id,name,mimeType,webViewLink,modifiedTime)", orderBy: "modifiedTime desc" },
  );
  const files = j.files ?? [];
  const docs: DriveDoc[] = [];
  for (const [i, f] of files.entries()) {
    const doc: DriveDoc = { id: f.id, name: f.name, url: f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view`, modifiedTime: f.modifiedTime };
    if (i < readTop) {
      try {
        if (TEXT_EXPORT[f.mimeType]) {
          doc.text = await getText("google_drive", `/drive/v3/files/${encodeURIComponent(f.id)}/export`, token, { mimeType: TEXT_EXPORT[f.mimeType] });
        } else if (TEXT_DOWNLOAD.includes(f.mimeType)) {
          doc.text = await getText("google_drive", `/drive/v3/files/${encodeURIComponent(f.id)}`, token, { alt: "media" });
        }
        if (doc.text && doc.text.length > maxChars) doc.text = doc.text.slice(0, maxChars) + "\n…（以下省略）";
      } catch {
        doc.text = undefined;
      }
    }
    docs.push(doc);
  }
  return docs;
}

// ---------------------------------------------------------------------------
// Slack（search:read のユーザートークンで検索だけ）
// ---------------------------------------------------------------------------

export interface SlackHit {
  channel: string;
  user: string;
  text: string;
  ts: string;
  permalink: string;
}

export async function slackSearch(token: string, query: string, count = 20): Promise<SlackHit[]> {
  const j = await getJson<{
    messages?: { matches?: { channel?: { name?: string; is_private?: boolean }; username?: string; user?: string; text?: string; ts?: string; permalink?: string }[] };
  }>("slack", "/search.messages", token, { query, count: String(count), sort: "timestamp" });
  return (j.messages?.matches ?? [])
    // 非公開チャンネルや DM の内容は AI に渡さない
    .filter((m) => m.channel && m.channel.is_private !== true && m.channel.name && !m.channel.name.startsWith("mpdm-"))
    .map((m) => ({
      channel: m.channel?.name ?? "",
      user: m.username ?? m.user ?? "",
      text: (m.text ?? "").slice(0, 1500),
      ts: m.ts ?? "",
      permalink: m.permalink ?? "",
    }));
}

// ---------------------------------------------------------------------------
// freee 会計
// ---------------------------------------------------------------------------

export interface FreeeCompany {
  id: number;
  display_name: string | null;
  name: string | null;
  role: string;
}

export async function freeeCompanies(token: string) {
  const j = await getJson<{ companies: FreeeCompany[] }>("freee", "/api/1/companies", token);
  return j.companies ?? [];
}

interface TrialPlRow {
  account_item_name?: string;
  account_category_name?: string;
  hierarchy_level?: number;
  total_line?: boolean;
  closing_balance?: number;
}

export interface PlSummary {
  startDate: string;
  endDate: string;
  sales: number | null;
  operatingProfit: number | null;
  rows: { name: string; amount: number }[];
}

/** 科目区分の名前から合計行を探す（勘定科目の構成は会社ごとに違うので、候補を順に見る） */
function findTotal(rows: TrialPlRow[], names: string[]) {
  for (const n of names) {
    const hit = rows.find((r) => r.account_category_name === n && r.total_line !== false && r.account_item_name == null);
    if (hit?.closing_balance != null) return hit.closing_balance;
  }
  return null;
}

export async function freeePl(token: string, companyId: number, startDate: string, endDate: string): Promise<PlSummary> {
  const j = await getJson<{ trial_pl: { balances: TrialPlRow[] } }>("freee", "/api/1/reports/trial_pl", token, {
    company_id: String(companyId),
    start_date: startDate,
    end_date: endDate,
  });
  const rows = j.trial_pl?.balances ?? [];
  return {
    startDate,
    endDate,
    sales: findTotal(rows, ["売上高", "営業収益"]),
    operatingProfit: findTotal(rows, ["営業損益金額", "営業利益", "営業損益"]),
    rows: rows
      .filter((r) => r.account_item_name == null && r.account_category_name && r.closing_balance != null && (r.hierarchy_level ?? 1) <= 2)
      .map((r) => ({ name: r.account_category_name!, amount: r.closing_balance! })),
  };
}
