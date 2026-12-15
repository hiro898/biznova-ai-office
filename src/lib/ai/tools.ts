/**
 * AI社員に渡せるツールの一覧。
 *
 * SPEC §8「外部へ送る、支払う、削除する操作は、承認なしでは実行できない作りにする」を
 * 守るため、副作用のあるツールは AI に直接渡さない。副作用のある操作は、
 * 承認済みの成果物を人が実行する（またはフェーズ3以降、承認後にサーバーが実行する）形にする。
 */
export type SideEffect = "none" | "external" | "money" | "destructive";

export interface ToolDef {
  id: string;
  name: string;
  desc: string;
  sideEffect: SideEffect;
  /** このフェーズで実装済みか */
  available: boolean;
}

export const TOOLS: ToolDef[] = [
  { id: "web_search", name: "Web検索", desc: "公開情報の調査", sideEffect: "none", available: true },
  { id: "drive", name: "Googleドライブ", desc: "社内資料の読み込み", sideEffect: "none", available: false },
  { id: "slack", name: "Slack", desc: "チームへの投稿", sideEffect: "external", available: false },
  { id: "accounting", name: "会計ソフト", desc: "数字の参照（読み取りのみ）", sideEffect: "none", available: false },
];

/** AI に直接渡してよいツールだけを返す（オン、実装済み、副作用なし） */
export function toolsForAgent(enabled: Record<string, boolean>): ToolDef[] {
  return TOOLS.filter((t) => enabled[t.id] && t.available && t.sideEffect === "none");
}
