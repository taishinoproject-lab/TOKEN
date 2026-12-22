import { describe, expect, it } from "vitest";
import { columnHeight } from "./vertical";
import type { Visit, VisitSword } from "./visits";
import { layoutNames, NAME_LINE_HEIGHT, visitYears, yearCardContent, yearSummary } from "./year-card";

const sword = (id: string, heading = id): VisitSword => ({ id, heading, isGo: true });
const visit = (over: Partial<Visit>): Visit => ({
  id: "v",
  exhibitionId: "ex1",
  exhibitionTitle: "名刀展",
  venueId: "tnm",
  venueName: "東京国立博物館",
  date: "2026-09-10",
  note: "",
  createdAt: "2026-09-10T10:00:00.000Z",
  ...over,
});

const visits = [
  visit({ id: "a", date: "2026-11-01", swords: [sword("onikirimaru"), sword("mikazuki")] }),
  visit({ id: "b", date: "2026-02-01", exhibitionId: "ex2", venueId: "sano", venueName: "佐野美術館", swords: [sword("mikazuki")] }),
  visit({ id: "c", date: "2026-03-01" }),
  visit({ id: "d", date: "2025-12-31", swords: [sword("ichigo")] }),
];

describe("visitYears / yearSummary", () => {
  it("記録のある年を新しい順に返す", () => {
    expect(visitYears(visits)).toEqual(["2026", "2025"]);
    expect(visitYears([])).toEqual([]);
  });

  it("その年の刀・館・展覧会を、重複なしで、先に会えた順にまとめる", () => {
    const s = yearSummary(visits, "2026");
    expect(s.swords.map((x) => x.id)).toEqual(["mikazuki", "onikirimaru"]);
    expect(s.venues).toEqual(["佐野美術館", "東京国立博物館"]);
    expect(s.exhibitionCount).toBe(2);
  });
});

describe("yearCardContent", () => {
  it("刀の名と、刀・館・展覧会の数を載せる", () => {
    const c = yearCardContent(yearSummary(visits, "2026"));
    expect(c.title).toBe("2026年に会えた刀");
    expect(c.stats.map((s) => `${s.label}${s.value}${s.unit}`)).toEqual(["会えた刀2口", "訪れた館2館", "展覧会2件"]);
  });

  it("会えた刀の記録がない年は、訪れた館の名を載せる", () => {
    const c = yearCardContent(yearSummary([visit({})], "2026"));
    expect(c.title).toBe("2026年に訪れた館");
    expect(c.names).toEqual([{ text: "東京国立博物館", isGo: false }]);
    expect(c.stats.map((s) => s.label)).toEqual(["訪れた館", "展覧会"]);
  });
});

describe("layoutNames", () => {
  const box = { width: 824, height: 672, restHeight: 64 };
  const names = (n: number) => Array.from({ length: n }, (_, i) => ["鬼切丸", "三日月宗近", "古今伝授の太刀", "太刀 銘 国行"][i % 4]);

  /** 枠からはみ出さず、名どうしが重ならないこと */
  const check = (list: string[]) => {
    const layout = layoutNames(list, box);
    const half = layout.size / 2;
    const cells = layout.placed.flatMap((p) =>
      p.columns.map((c, i) => ({ x: p.xs[i], top: p.y, bottom: p.y + columnHeight(c, layout.size, NAME_LINE_HEIGHT) })),
    );
    for (const [i, c] of cells.entries()) {
      expect(c.x - half).toBeGreaterThanOrEqual(-0.01);
      expect(c.x + half).toBeLessThanOrEqual(box.width + 0.01);
      expect(c.top).toBeGreaterThanOrEqual(-0.01);
      expect(c.bottom).toBeLessThanOrEqual(box.height + 0.01);
      for (const d of cells.slice(i + 1)) {
        expect(Math.abs(c.x - d.x) >= layout.size - 0.01 || c.bottom <= d.top + 0.01 || d.bottom <= c.top + 0.01).toBe(true);
      }
    }
    return layout;
  };

  it("数が増えるほど文字を小さくし、枠に収める", () => {
    const sizes = [1, 5, 12, 20].map((n) => {
      const layout = check(names(n));
      expect(layout.rest).toBe(0);
      return layout.size;
    });
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(sizes[0]).toBe(120);
  });

  it("入りきらないときは、先頭から入る分だけを並べ、残りの数を返す", () => {
    const layout = check(names(100));
    expect(layout.placed.length).toBeGreaterThan(20);
    expect(layout.placed.length + layout.rest).toBe(100);
    expect(layout.placed.map((p) => p.index)).toEqual(layout.placed.map((_, i) => i));
  });

  it("長い名は、空白の位置を優先して2行に分け、長すぎる名は「…」で切る", () => {
    const layout = check(Array.from({ length: 12 }, () => "太刀 銘 信濃守国広造"));
    expect(layout.placed[0].columns.map((c) => c.map((x) => x ?? " ").join(""))).toEqual(["太刀 銘", "信濃守国広造"]);
    expect(check(["あ".repeat(80)]).placed[0].columns.flat().at(-1)).toBe("︙");
  });

  it("名がなければ空", () => {
    expect(layoutNames([], box).placed).toEqual([]);
  });
});
