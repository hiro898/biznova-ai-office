import { beforeAll, describe, expect, it } from "vitest";

describe("連携トークンの暗号化", () => {
  beforeAll(() => {
    process.env.INTEGRATION_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  });

  it("暗号化して元に戻せる。平文は残らない", async () => {
    const { encrypt, decrypt } = await import("@/lib/integrations/crypto");
    const enc = encrypt("xoxp-secret-token");
    expect(enc).not.toContain("xoxp");
    expect(enc.startsWith("v1.")).toBe(true);
    expect(decrypt(enc)).toBe("xoxp-secret-token");
    // 同じ値でも毎回ちがう暗号文（IV がランダム）
    expect(encrypt("a")).not.toBe(encrypt("a"));
  });

  it("書き換えられた暗号文は読めない", async () => {
    const { encrypt, decrypt } = await import("@/lib/integrations/crypto");
    const [v, iv, tag, data] = encrypt("hello").split(".");
    const flipped = Buffer.from(data, "base64");
    flipped[0] ^= 1;
    expect(() => decrypt([v, iv, tag, flipped.toString("base64")].join("."))).toThrow();
  });

  it("鍵が違えば読めない", async () => {
    const { encrypt, decrypt } = await import("@/lib/integrations/crypto");
    const enc = encrypt("hello");
    process.env.INTEGRATION_ENCRYPTION_KEY = Buffer.alloc(32, 8).toString("base64");
    expect(() => decrypt(enc)).toThrow();
    process.env.INTEGRATION_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  });
});
