import { describe, expect, it } from "vitest";
import { inUnicodeRange } from "./fonts";
import { ogImagePath, ogPage, ogUrls } from "./meta";

describe("ogImagePath", () => {
  it("刀剣・刀匠・展覧会のページだけに画像がある", () => {
    expect(ogImagePath("/swords/mikazuki-munechika")).toBe("/og/swords/mikazuki-munechika.png");
    expect(ogImagePath("/smiths/masamune/")).toBe("/og/smiths/masamune.png");
    expect(ogImagePath("/exhibitions/2026-tnm-honkan-13-0804")).toBe("/og/exhibitions/2026-tnm-honkan-13-0804.png");
    expect(ogImagePath("/")).toBeNull();
    expect(ogImagePath("/venues/tnm")).toBeNull();
    expect(ogImagePath("/swords/mikazuki-munechika.ics")).toBeNull();
    expect(ogPage("/map")).toBeNull();
  });
});

describe("ogUrls", () => {
  it("公開先があれば、絶対URLにする", () => {
    expect(ogUrls("/swords/okanehira", new URL("https://token.example.jp"))).toEqual({
      url: "https://token.example.jp/swords/okanehira",
      image: "https://token.example.jp/og/swords/okanehira.png?v=2",
    });
    expect(ogUrls("/about", new URL("https://token.example.jp"))).toEqual({
      url: "https://token.example.jp/about",
      image: "https://token.example.jp/og/site.png?v=2",
    });
  });

  it("公開先が未設定なら、og:url は入れず、画像はサイト内のパス", () => {
    expect(ogUrls("/swords/okanehira", undefined)).toEqual({ url: null, image: "/og/swords/okanehira.png?v=2" });
  });
});

describe("inUnicodeRange", () => {
  it("1字の指定と、範囲の指定を読む", () => {
    expect(inUnicodeRange("刁", "U+5200-5202,U+25a1")).toBe(true);
    expect(inUnicodeRange("□", "U+5200-5202, U+25a1")).toBe(true);
    expect(inUnicodeRange("刀", "U+5201")).toBe(false);
  });
});
