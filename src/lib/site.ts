import "server-only";

/**
 * アプリの公開 URL（メールのリンクや OAuth の戻り先に使う）。
 * NEXT_PUBLIC_SITE_URL を優先し、なければ Vercel の本番 URL、どちらもなければローカル。
 */
export function siteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://127.0.0.1:3000";
}
