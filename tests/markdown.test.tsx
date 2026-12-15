import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "@/components/Markdown";

describe("Markdown（SPEC §8: AI の出力を HTML として表示しない）", () => {
  it("生の HTML を描画しない", () => {
    const html = renderToStaticMarkup(<Markdown>{"# t\n<script>alert(1)</script>\n<img src=x onerror=alert(1)>"}</Markdown>);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
  });
  it("javascript: のリンクを無効にする", () => {
    const html = renderToStaticMarkup(<Markdown>{"[x](javascript:alert(1)) [y](https://example.com)"}</Markdown>);
    expect(html).not.toContain("javascript:");
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });
});
