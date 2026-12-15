import type { Autonomy } from "@/lib/types";

/** お金が動く・社外に出る作業を見分けるための言葉（AIの自己申告が抜けたときの保険） */
const MONEY_WORDS = ["支払", "振込", "振り込", "送金", "決済", "購入", "発注", "契約", "出稿", "請求", "値引", "返金"];
const EXTERNAL_WORDS = ["送信", "送付", "メールを送", "投稿", "公開", "掲載", "プレスリリース", "告知", "配信", "求人"];

export function mentionsMoney(text: string) {
  return MONEY_WORDS.some((w) => text.includes(w));
}
export function mentionsExternal(text: string) {
  return EXTERNAL_WORDS.some((w) => text.includes(w));
}

export interface ApprovalDecision {
  required: boolean;
  reason: "policy" | "money" | "external" | "unclassified" | "auto";
}

/**
 * SPEC §6-6: 任せる範囲に従って承認を作る。
 * お金が動く作業と社外に出す作業は、どの設定でも必ず承認を通す。
 * AI が分類を返さなかった（meta が読めなかった）ときも、安全側に倒して承認を求める。
 */
export function decideApproval(params: {
  autonomy: Autonomy;
  instruction: string;
  meta: { involves_money: boolean; external_facing: boolean } | null;
}): ApprovalDecision {
  const { autonomy, instruction, meta } = params;
  const money = (meta?.involves_money ?? false) || mentionsMoney(instruction);
  const external = (meta?.external_facing ?? false) || mentionsExternal(instruction);

  if (money) return { required: true, reason: "money" };
  if (external) return { required: true, reason: "external" };
  if (!meta) return { required: true, reason: "unclassified" };
  if (autonomy === "every") return { required: true, reason: "policy" };
  // important / auto: お金・社外以外は任せる
  return { required: false, reason: "auto" };
}
