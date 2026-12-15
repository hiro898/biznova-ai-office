import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export const DEFAULT_MODEL = "claude-opus-5-5";

export function getModel() {
  return process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
}

/**
 * 試作用の応答を返すか。AI_MOCK=1 のとき、または開発中で API キーがないとき。
 * 本番（NODE_ENV=production）ではキーがなくても試作にはしない（タスクは「キー未設定」で失敗し、気づける）。
 */
export function isMock() {
  if (process.env.AI_MOCK === "1") return true;
  return !process.env.ANTHROPIC_API_KEY && process.env.NODE_ENV !== "production";
}

let client: Anthropic | null = null;
export function getClient() {
  // API キーは環境変数からサーバー側だけで読む
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY が設定されていません（管理者に連絡してください）。");
  client ??= new Anthropic();
  return client;
}

/** サーバー側フォールバック（断られたときに別モデルで続ける）に対応するモデル */
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-1", "claude-fable-5-2"]);
export function supportsFallbacks(model: string) {
  return FALLBACK_MODELS.has(model);
}

/** 利用料の目安（USD / 100万トークン）。分からないモデルは Opus 5.5 の値で見積もる */
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-opus-5": [5, 25],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-fable-5-2": [8, 40],
};
export function estimateCostJpy(model: string, input: number, output: number, webSearches = 0) {
  const [pin, pout] = PRICES[model] ?? PRICES[DEFAULT_MODEL];
  const usd = (input * pin + output * pout) / 1_000_000 + webSearches * 0.01; // Web検索は1回 $0.01
  const rate = Number(process.env.USD_JPY) || 155;
  return Math.round(usd * rate * 100) / 100;
}
