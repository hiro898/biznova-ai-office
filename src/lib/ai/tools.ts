/**
 * AI社員に渡せるツールの一覧。
 *
 * SPEC §8「外部へ送る、支払う、削除する操作は、承認なしでは実行できない作りにする」を
 * 守るため、副作用のあるツールは AI に直接渡さない。フェーズ3の連携はすべて読み取りのみ
 * （Slack は検索だけで投稿しない、freee は参照だけ）。
 */
import type { Provider } from "@/lib/integrations/providers";

export type SideEffect = "none" | "external" | "money" | "destructive";

export interface ToolDef {
  id: string;
  name: string;
  desc: string;
  sideEffect: SideEffect;
  /** 実装済みか */
  available: boolean;
  /** 使うのに会社の連携が要るなら、そのサービス */
  provider?: Provider;
}

export const TOOLS: ToolDef[] = [
  { id: "web_search", name: "Web検索", desc: "公開情報の調査", sideEffect: "none", available: true },
  { id: "drive", name: "Googleドライブ", desc: "社内資料の検索と読み込み（読み取りのみ）", sideEffect: "none", available: true, provider: "google_drive" },
  { id: "slack", name: "Slack", desc: "公開チャンネルの検索（読み取りのみ・投稿しない）", sideEffect: "none", available: true, provider: "slack" },
  { id: "accounting", name: "会計ソフト（freee）", desc: "損益の参照（読み取りのみ）", sideEffect: "none", available: true, provider: "freee" },
];

/** AI に直接渡してよいツールだけを返す（オン、実装済み、副作用なし、連携が要るなら接続済み） */
export function toolsForAgent(enabled: Record<string, boolean>, connected: ReadonlySet<string> = new Set()): ToolDef[] {
  return TOOLS.filter(
    (t) => enabled[t.id] && t.available && t.sideEffect === "none" && (!t.provider || connected.has(t.provider)),
  );
}
