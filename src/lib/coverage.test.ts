import { describe, expect, it } from "vitest";
import { buildCoverage } from "./coverage";
import type { Venue } from "./schema";

const venue = (id: string, prefecture: string, crawl?: boolean) =>
  ({ id, name: `${id}館`, prefecture, crawl: crawl === undefined ? undefined : { enabled: crawl } }) as Venue;

describe("buildCoverage", () => {
  const venues = [
    venue("a", "愛知県", true),
    venue("b", "東京都", true),
    venue("c", "京都府", false),
    venue("d", "北海道"),
    venue("e", "福岡県", true),
  ];
  const entries = [
    { venue_id: "a", fetched_at: "2026-10-07" },
    { venue_id: "b", fetched_at: "2026-10-07" },
    { venue_id: "b", fetched_at: "2026-11-16" },
  ];
  const c = buildCoverage(venues, entries);

  it("直近の巡回の日は、最も新しい取得日", () => {
    expect(c.lastCrawlDate).toBe("2026-11-16");
  });

  it("巡回の対象と対象外に分け、都道府県コードの順に並べる", () => {
    expect(c.crawled.map((v) => v.id)).toEqual(["b", "a", "e"]);
    expect(c.manual.map((v) => v.id)).toEqual(["d", "c"]);
  });

  it("直近の巡回で取得できた館だけに日付を付け、それ以外は null（確認できていません）", () => {
    const last = Object.fromEntries(c.crawled.map((v) => [v.id, v.lastChecked]));
    expect(last).toEqual({ b: "2026-11-16", a: null, e: null });
  });

  it("週1回の巡回のあとに1館だけ取り直しても、ほかの館は確認できた扱いのまま、それぞれの取得日を付ける", () => {
    const r = buildCoverage(venues, [
      { venue_id: "a", fetched_at: "2026-12-14" },
      { venue_id: "b", fetched_at: "2026-12-15" },
      { venue_id: "e", fetched_at: "2026-12-07" },
    ]);
    const last = Object.fromEntries(r.crawled.map((v) => [v.id, v.lastChecked]));
    expect(last).toEqual({ a: "2026-12-14", b: "2026-12-15", e: null });
  });

  it("最も新しい取得日の6日前までは直近の巡回とみなし、7日前（前の週の巡回）は含めない", () => {
    const r = buildCoverage(venues, [
      { venue_id: "a", fetched_at: "2026-12-08" },
      { venue_id: "b", fetched_at: "2026-12-14" },
      { venue_id: "e", fetched_at: "2026-12-07" },
    ]);
    const last = Object.fromEntries(r.crawled.map((v) => [v.id, v.lastChecked]));
    expect(last).toEqual({ a: "2026-12-08", b: "2026-12-14", e: null });
  });

  it("巡回の結果がなければ、日付はすべて null", () => {
    const empty = buildCoverage(venues, []);
    expect(empty.lastCrawlDate).toBeNull();
    expect(empty.crawled.every((v) => v.lastChecked === null)).toBe(true);
  });
});
