import { describe, expect, it } from "vitest";
import { decideApproval } from "@/lib/ai/policy";
import { parseOutput } from "@/lib/ai/parse";
import { routeByKeywords } from "@/lib/ai/route";
import { toolsForAgent } from "@/lib/ai/tools";

const meta = (money = false, external = false) => ({ involves_money: money, external_facing: external });

describe("decideApproval（SPEC §6-6）", () => {
  it("毎回承認なら、ふつうの作業も承認待ち", () => {
    expect(decideApproval({ autonomy: "every", instruction: "競合を調査", meta: meta() })).toEqual({ required: true, reason: "policy" });
  });
  it("ほぼ任せるなら、ふつうの作業は自動で完了", () => {
    expect(decideApproval({ autonomy: "auto", instruction: "競合を調査", meta: meta() }).required).toBe(false);
  });
  it("お金が動く作業は、どの設定でも承認待ち", () => {
    for (const autonomy of ["every", "important", "auto"] as const) {
      expect(decideApproval({ autonomy, instruction: "調査", meta: meta(true) })).toEqual({ required: true, reason: "money" });
    }
  });
  it("社外に出す作業は、どの設定でも承認待ち", () => {
    expect(decideApproval({ autonomy: "auto", instruction: "調査", meta: meta(false, true) }).reason).toBe("external");
  });
  it("AIが申告しなくても、指示の言葉で承認に回す", () => {
    expect(decideApproval({ autonomy: "auto", instruction: "広告を出稿して", meta: meta() }).reason).toBe("money");
    expect(decideApproval({ autonomy: "auto", instruction: "お客様にメールを送信", meta: meta() }).reason).toBe("external");
  });
  it("分類が読めなければ、安全側で承認待ち", () => {
    expect(decideApproval({ autonomy: "auto", instruction: "調査", meta: null })).toEqual({ required: true, reason: "unclassified" });
  });
});

describe("parseOutput", () => {
  it("タイトル・本文・分類に分ける", () => {
    const raw = '# 冬のキャンペーン案\n\n## 案A\n本文\n\n```biznova-meta\n{"involves_money": true, "external_facing": false, "notes": ["競合を調べた"]}\n```';
    const p = parseOutput(raw, "fallback");
    expect(p.title).toBe("冬のキャンペーン案");
    expect(p.body).toBe("## 案A\n本文");
    expect(p.meta).toEqual({ involves_money: true, external_facing: false, notes: ["競合を調べた"] });
  });
  it("分類ブロックが壊れていれば meta は null", () => {
    expect(parseOutput("# t\nbody\n```biznova-meta\n{oops}\n```", "f").meta).toBeNull();
    expect(parseOutput("body only", "f")).toEqual({ title: "f", body: "body only", meta: null });
  });
});

describe("routeByKeywords（SPEC §6-1）", () => {
  const c = (code: string, name: string, keywords: string[]) => ({ agentId: code, code, name, agent: code, keywords, description: "" });
  const list = [c("SALES", "営業部", ["営業", "顧客"]), c("MARKETING", "マーケティング部", ["マーケ", "競合"]), c("FINANCE", "財務部", ["財務", "レポート"])];
  it("部署名・キーワードで選ぶ", () => {
    expect(routeByKeywords("財務で週次レポートを作成", list)?.code).toBe("FINANCE");
    expect(routeByKeywords("マーケで競合を調査", list)?.code).toBe("MARKETING");
  });
  it("先に出てくる言葉を優先する", () => {
    expect(routeByKeywords("営業で競合の顧客を調べて", list)?.code).toBe("SALES");
  });
  it("分からなければ null", () => {
    expect(routeByKeywords("明日の天気は？", list)).toBeNull();
  });
});

describe("toolsForAgent（SPEC §8）", () => {
  it("連携が要るツールは、オンでも接続していなければ渡さない", () => {
    expect(toolsForAgent({ web_search: true, slack: true, drive: true }).map((t) => t.id)).toEqual(["web_search"]);
  });
  it("接続済みなら渡す（どれも読み取りのみ）", () => {
    const got = toolsForAgent({ web_search: false, slack: true, drive: true, accounting: true }, new Set(["slack", "freee"]));
    expect(got.map((t) => t.id)).toEqual(["slack", "accounting"]);
    expect(got.every((t) => t.sideEffect === "none")).toBe(true);
  });
  it("オフのツールは渡さない", () => {
    expect(toolsForAgent({}, new Set(["slack", "freee", "google_drive"]))).toEqual([]);
  });
});
