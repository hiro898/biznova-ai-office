import { z } from "zod";

export const META_FENCE = "biznova-meta";

const MetaSchema = z.object({
  involves_money: z.boolean(),
  external_facing: z.boolean(),
  notes: z.array(z.string()).max(20).optional(),
});
export type Meta = z.infer<typeof MetaSchema>;

export interface ParsedOutput {
  title: string;
  body: string;
  meta: Meta | null;
}

const META_RE = new RegExp("```" + META_FENCE + "\\s*\\n([\\s\\S]*?)\\n?```\\s*$");

/**
 * AI の出力を「タイトル・本文・分類」に分ける。
 * 出力の最後に ```biznova-meta {json}``` を付けるよう指示している。
 */
export function parseOutput(raw: string, fallbackTitle: string): ParsedOutput {
  let text = raw.trim();
  let meta: Meta | null = null;

  const m = text.match(META_RE);
  if (m) {
    text = text.slice(0, m.index).trim();
    try {
      const parsed = MetaSchema.safeParse(JSON.parse(m[1]));
      if (parsed.success) meta = parsed.data;
    } catch {
      meta = null;
    }
  }

  let title = fallbackTitle;
  const h = text.match(/^#\s+(.+)\n?/);
  if (h) {
    title = h[1].trim();
    text = text.slice(h[0].length).trim();
  }
  return { title: title.slice(0, 120), body: text, meta };
}
