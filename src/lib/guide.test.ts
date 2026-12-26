import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import swords from "../../data/swords.json";
import { GUIDE_PHOTOS } from "./guide-photos";
import { GUIDE_EXAMPLES, GUIDE_SOURCES, GUIDE_TERMS, guideHref } from "./guide";

const page = readFileSync(new URL("../pages/guide.astro", import.meta.url), "utf8");
/** 用語集（D-073）。出典のキーと、見出しのIDは、本文か用語集のどちらかで使う */
const glossary = ["../components/guide/Glossary.astro", "../../data/glossary.json"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");

describe("刀の基礎知識（D-038）", () => {
  it("例に使う刀の内容が、本文の前提と合っている", () => {
    for (const [id, { ...expected }] of Object.entries(GUIDE_EXAMPLES)) {
      const sword = swords.find((s) => s.id === id);
      expect(sword, id).toBeDefined();
      const { basis, ...fields } = expected as { basis?: string };
      expect(sword, id).toMatchObject(fields);
      if (basis) expect(sword!.attributions.map((a) => a.basis), id).toContain(basis);
    }
  });

  it("例に使う刀と出典は、すべて本文で使われている", () => {
    for (const id of Object.keys(GUIDE_EXAMPLES)) expect(page, id).toContain(`id="${id}"`);
    for (const key of Object.keys(GUIDE_SOURCES)) expect(page + glossary, key).toContain(`"${key}"`);
  });

  it("出典は https で、URLに重複がない", () => {
    const urls = Object.values(GUIDE_SOURCES).map((s) => s.url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) expect(url).toMatch(/^https:\/\//);
  });

  it("用語の見出しのIDは、すべて本文にある", () => {
    expect(guideHref("attribution")).toBe("/guide#term-attribution");
    for (const key of Object.keys(GUIDE_TERMS)) expect(page, key).toMatch(new RegExp(`(id=\\{|aliases=\\{\\[)GUIDE_TERMS\\.${key}\\b`));
    // 前からあるリンク先（D-076 で欄の中に残した）
    expect(page).toContain('aliases={["points"]}');
  });
});

describe("名前つきの写真（D-076）", () => {
  it("名前と引き出し線は、図の中に収まっている", () => {
    for (const [id, { box, units, labels }] of Object.entries(GUIDE_PHOTOS)) {
      const [x, y, w, h] = box;
      const height = (h * units) / w;
      for (const { text, to, at } of labels) {
        expect(to[0] >= x && to[0] <= x + w && to[1] >= y && to[1] <= y + h, `${id} ${text}`).toBe(true);
        expect(at[0] >= 0 && at[0] <= units && at[1] >= 22 && at[1] <= height - 3, `${id} ${text}`).toBe(true);
      }
    }
  });
});
