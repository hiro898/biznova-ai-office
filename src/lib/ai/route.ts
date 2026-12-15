import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getClient, getModel, isMock } from "./client";

export interface RouteCandidate {
  agentId: string;
  code: string;
  name: string;
  agent: string;
  keywords: string[];
  description: string;
}

/** 部署名やキーワードで担当を決める。決まらなければ null */
export function routeByKeywords(instruction: string, candidates: RouteCandidate[]): RouteCandidate | null {
  let best: { c: RouteCandidate; score: number } | null = null;
  for (const c of candidates) {
    const words = [c.name, c.name.replace(/(部|室)$/, ""), c.agent, ...c.keywords];
    // 先に出てくる言葉ほど優先（「営業で…」の「営業」を強く見る）
    let score = 0;
    for (const w of words) {
      const i = instruction.indexOf(w);
      if (i >= 0) score = Math.max(score, 1000 - i + w.length);
    }
    if (score > 0 && (!best || score > best.score)) best = { c, score };
  }
  return best?.c ?? null;
}

/** SPEC §6-1: キーワードで分からなければ、Claude に担当部署を選ばせる */
export async function routeWithClaude(
  instruction: string,
  candidates: RouteCandidate[],
): Promise<RouteCandidate | null> {
  if (isMock() || candidates.length === 0) return null;
  const codes = candidates.map((c) => c.code);
  try {
    const res = await getClient().messages.create({
      model: getModel(),
      max_tokens: 1024,
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            properties: { code: { type: "string", enum: codes } },
            required: ["code"],
            additionalProperties: false,
          },
        },
      },
      system:
        "あなたは会社の受付です。CEOの指示を、最も適した部署に割り振ります。部署コードを1つだけ選んでください。",
      messages: [
        {
          role: "user",
          content:
            "部署の一覧:\n" +
            candidates.map((c) => `- ${c.code}: ${c.name}（${c.description}）`).join("\n") +
            `\n\nCEOの指示:\n${instruction}`,
        },
      ],
    });
    if (res.stop_reason === "refusal") return null;
    const text = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text;
    if (!text) return null;
    const code = (JSON.parse(text) as { code?: string }).code;
    return candidates.find((c) => c.code === code) ?? null;
  } catch (err) {
    console.error("[route] Claude routing failed", err instanceof Anthropic.APIError ? err.status : err);
    return null;
  }
}
