import { describe, expect, it } from "vitest";
import { footerLinks, openLinks } from "./site-links";

describe("openLinks", () => {
  it("URL が決まっているリンクだけを出す", () => {
    const open = { label: "運営を応援したい方へ", url: "https://example.com/" };
    expect(openLinks([{ label: "誤りの報告", url: null }, open])).toEqual([open]);
  });
});

describe("footerLinks", () => {
  it("URL は https で始まるか、未設定である", () => {
    for (const link of footerLinks) {
      if (link.url !== null) expect(link.url).toMatch(/^https:\/\//);
    }
  });
});
