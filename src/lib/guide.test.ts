import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import swords from "../../data/swords.json";
import { bladeFigure } from "./blade-figure";
import { GUIDE_EXAMPLES, GUIDE_SOURCES, GUIDE_TERMS, guideHref } from "./guide";

const page = readFileSync(new URL("../pages/guide.astro", import.meta.url), "utf8");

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
    for (const key of Object.keys(GUIDE_SOURCES)) expect(page, key).toContain(`"${key}"`);
  });

  it("刀の読み物に残している専門用語は、本文で説明している（D-051）", () => {
    const readings = swords.flatMap((s) => [...(s.highlights ?? []), ...(s.episodes ?? [])].map((r) => r.text)).join("\n");
    const used = ["小乱れ", "丁子", "互の目", "皆焼", "沸", "棒樋"].filter((w) => readings.includes(w));
    expect(used.length).toBeGreaterThan(0);
    for (const word of used) expect(page, word).toContain(`name: "${word}"`);
  });

  it("出典は https で、URLに重複がない", () => {
    const urls = Object.values(GUIDE_SOURCES).map((s) => s.url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) expect(url).toMatch(/^https:\/\//);
  });

  it("用語の見出しのIDは、すべて本文にある", () => {
    expect(guideHref("attribution")).toBe("/guide#term-attribution");
    for (const key of Object.keys(GUIDE_TERMS)) expect(page, key).toContain(`id={GUIDE_TERMS.${key}}`);
  });
});

describe("bladeFigure（刀の略図の座標）", () => {
  const f = bladeFigure({ x: 100, top: 10, length: 400, sori: 20, width: 40, tang: 100 });

  it("切先と棟区は同じ縦の線の上にあり、中ほどで反りの分だけ離れる", () => {
    expect(f.at.mune(0)).toEqual({ x: 100, y: 10 });
    expect(f.at.mune(1)).toEqual({ x: 100, y: 410 });
    expect(f.at.mune(0.5).x).toBe(80);
  });

  it("刃・刃文・鎬・棟が、左からこの順に並ぶ", () => {
    for (const t of [0.15, 0.3, 0.5, 0.75, 1]) {
      const xs = [f.at.ha(t).x, f.at.hamon(t).x, f.at.shinogi(t).x, f.at.mune(t).x];
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
    }
  });

  it("パスに数値でない値が入らない", () => {
    for (const d of [f.blade, f.haArea, f.hamon, f.shinogi, f.yokote, f.tang, f.chord]) expect(d).not.toMatch(/NaN|undefined/);
  });
});
