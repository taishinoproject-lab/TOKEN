import { readdirSync, readFileSync } from "node:fs";
// @ts-expect-error 型の定義が付いていない部品
import subsetFont from "subset-font";
import { describe, expect, it } from "vitest";
import { readCmapCodePoints } from "../../scripts/fonts/cmap";
import { buildFonts, parseFaces, tierOf, visibleChars } from "./site-fonts.mjs";

const page = (path: string, body: string) => ({ path, chars: visibleChars(`<html><head><title>題</title></head><body>${body}</body></html>`) });

describe("サイトで使う書体を作り直す", () => {
  it("画面に出る字だけを数える（タグ・スクリプト・題名は除き、文字参照は字に直す）", () => {
    const chars = page("index.html", '<p title="札">刀&#x3042;&#12356;</p><script>const a = "鞘";</script><style>p{content:"鍔"}</style>').chars;
    expect([...chars].sort()).toEqual(["あ", "い", "刀"]);
  });

  it("漢字を、トップ・一覧・詳細・どのページにもない字に分ける。かなと英数字は分けない", () => {
    const details = ["a", "b", "c", "d", "e"].map((id) => page(`swords/${id}/index.html`, id === "a" ? "銘" : "")); // 7ページのうち1ページだけ
    const tier = tierOf([page("index.html", "刀"), page("swords/index.html", "鎌"), ...details]);
    expect([..."刀鎌銘鯰のA"].map(tier)).toEqual([0, 1, 2, 3, 0, 0]);
  });

  it("もとの書体の CSS の形が変わったら、気づけるように止まる", () => {
    expect(() => parseFaces("@font-face { font-family: 'X'; }", "/")).toThrow("想定と違います");
  });

  it("データに出てくる字のすべてが、作った書体か、端末の書体で出る字の一覧に入る", { timeout: 120_000 }, async () => {
    const chars = new Set(readdirSync("data").flatMap((name) => (name.endsWith(".json") ? [...readFileSync(`data/${name}`, "utf8")] : [])));
    for (const c of "Ⅱ※―") chars.add(c); // もとの書体にない字と、字形のない分割まで範囲に含めている字
    const { files, css, missing } = await buildFonts(chars, () => 0);

    const made = new Set(files.flatMap((f) => f.chars));
    expect([...chars].filter((c) => !/\p{C}/u.test(c) && !made.has(c) && !missing.includes(c))).toEqual([]);
    expect(missing).toContain("Ⅱ");
    expect(css.match(/@font-face/g)).toHaveLength(files.length);

    // 日本語の字は、書体のファイルに字形が本当に入っていること（CSS の範囲だけに書いてあると、抜けに気づけない）
    const glyphs = new Set<number>();
    for (const { data } of files) {
      for (const code of readCmapCodePoints(await subsetFont(data, "", { keepAllGlyphs: true, targetFormat: "sfnt" }))) glyphs.add(code);
    }
    const japanese = [...made].filter((c) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}※―]/u.test(c));
    expect(japanese.filter((c) => !glyphs.has(c.codePointAt(0) ?? 0))).toEqual([]);
  });
});
