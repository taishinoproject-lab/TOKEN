import { describe, expect, it } from "vitest";
import type { Visit, VisitSword } from "./visits";
import { layoutNames, NAME_ROW_HEIGHT, visitYears, yearCardContent, yearSummary } from "./year-card";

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
    expect(c.names).toEqual(["東京国立博物館"]);
    expect(c.stats.map((s) => s.label)).toEqual(["訪れた館", "展覧会"]);
  });
});

describe("layoutNames", () => {
  const box = { width: 936, height: 790 };
  const names = (n: number) => Array.from({ length: n }, (_, i) => ["鬼切丸", "三日月宗近", "古今伝授の太刀", "太刀 銘 国行"][i % 4]);
  const measure = (text: string) => [...text].length;

  /** 枠からはみ出さず、名どうしが重ならないこと */
  const check = (list: string[]) => {
    const layout = layoutNames(list, box, measure);
    const row = layout.size * NAME_ROW_HEIGHT;
    for (const [i, p] of layout.placed.entries()) {
      expect(measure(p.text) * layout.size).toBeLessThanOrEqual(p.width + 0.01);
      expect(p.x + p.width).toBeLessThanOrEqual(box.width + 0.01);
      expect(p.y + row).toBeLessThanOrEqual(box.height + 0.01);
      for (const q of layout.placed.slice(i + 1)) {
        expect(q.x >= p.x + p.width || Math.abs(q.y - p.y) >= row - 0.01).toBe(true);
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
    expect(sizes[0]).toBe(84);
  });

  it("入りきらないときは、「ほか○口」の場所を残して、先頭から入る分だけを並べる", () => {
    const layout = check(names(100));
    expect(layout.placed.length).toBeGreaterThan(20);
    expect(layout.placed.length + layout.rest).toBe(100);
    const row = layout.size * NAME_ROW_HEIGHT;
    expect(layout.placed.at(-1)!.y + row * 2).toBeLessThanOrEqual(box.height);
  });

  it("長すぎる名は「…」で切る", () => {
    expect(check(["あ".repeat(80)]).placed[0].text).toMatch(/^あ+…$/);
  });

  it("名がなければ空", () => {
    expect(layoutNames([], box, measure).placed).toEqual([]);
  });
});
