import { describe, expect, it } from "vitest";
import type { ExhibitionForStatus } from "../../src/lib/status.ts";
import { addMonths, buildDueMarkdown, checkWatch, dueItems, uncoveredFamousSwords, type WatchItem } from "./watch-lib.ts";

const base: WatchItem = {
  id: "season-a",
  kind: "時期",
  place: "甲美術館",
  venue_id: "venue-a",
  url: "https://example.jp/a",
  sword_ids: ["sword-a"],
  next_check: "2027-03-01",
  interval_months: 12,
  todo: "春の公開の案内",
  why: "毎年春に公開",
  basis: "推定",
  last_checked: "2026-12-22",
  last_result: "未発表",
};
const auto: WatchItem = { ...base, id: "auto-a", kind: "自動", next_check: null, interval_months: null };
const refs = {
  swordIds: new Set(["sword-a", "sword-b"]),
  venueIds: new Set(["venue-a", "venue-b"]),
  crawledVenueIds: new Set(["venue-a"]),
};
const messages = (items: unknown[]) => checkWatch({ items }, refs).errors.map((e) => `${e.target} ${e.message}`);

describe("checkWatch", () => {
  it("正しい予定表はエラーなし", () => {
    expect(checkWatch({ items: [base, auto] }, refs)).toEqual({ items: [base, auto], errors: [] });
  });

  it("存在しない刀・館のIDと、IDの重複はエラー", () => {
    expect(messages([{ ...base, sword_ids: ["no-sword"], venue_id: "no-venue" }, base])).toEqual([
      'season-a sword_ids の刀剣 "no-sword" が存在しません',
      'season-a venue_id の館 "no-venue" が存在しません',
      "season-a IDが重複しています",
    ]);
  });

  it("実在しない日付・知らない分類・項目名の間違いは、どの予定かが分かるエラーにする", () => {
    expect(messages([{ ...base, next_check: "2027-02-30" }])[0]).toMatch(/^season-a next_check: 日付は YYYY-MM-DD/);
    expect(messages([{ ...base, kind: "たまに" }])[0]).toMatch(/^season-a kind: kind は 自動・/);
    expect(messages([{ ...base, memo: "x" }])[0]).toMatch(/^season-a/);
  });

  it("次に見る日が、最後に見た日より後でなければエラー（書き換え忘れ）", () => {
    expect(messages([{ ...base, last_checked: "2027-03-01" }])[0]).toContain("より後になっていません");
  });

  it("「自動」以外は next_check が必須。「自動」は巡回先にある館だけで、next_check を持たない", () => {
    expect(messages([{ ...base, next_check: null }])[0]).toContain("next_check（次に見る日）が必要です");
    expect(messages([{ ...auto, venue_id: "venue-b" }])[0]).toContain("crawl/targets.json");
    expect(messages([{ ...auto, next_check: "2027-03-01" }])[0]).toContain("null にしてください");
  });
});

describe("uncoveredFamousSwords", () => {
  const ex: ExhibitionForStatus = {
    id: "ex",
    start_date: "2027-01-01",
    end_date: "2027-02-28",
    periods: [],
    exhibits: [{ sword_id: "sword-b" }],
  };
  it("予定も予定表の行もない刀だけを返す。展示が終わった刀も出てくる", () => {
    expect(uncoveredFamousSwords(["sword-a", "sword-b"], [base], [ex], "2026-12-22")).toEqual([]);
    expect(uncoveredFamousSwords(["sword-a", "sword-b"], [], [ex], "2026-12-22")).toEqual(["sword-a"]);
    expect(uncoveredFamousSwords(["sword-a", "sword-b"], [base], [ex], "2027-03-01")).toEqual(["sword-b"]);
  });
});

describe("dueItems", () => {
  it("その日までのもの（過ぎたものも）を日付順に返し、「自動」は出さない", () => {
    const items = [base, auto, { ...base, id: "b", next_check: "2027-01-04" }, { ...base, id: "c", next_check: "2027-03-02" }];
    expect(dueItems(items, "2027-03-01").map((i) => i.id)).toEqual(["b", "season-a"]);
  });
});

describe("addMonths", () => {
  it("年をまたぐ。その月にない日は月末にする", () => {
    expect(addMonths("2026-12-22", 1)).toBe("2027-01-22");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
  });
});

describe("buildDueMarkdown", () => {
  const swordNames = new Map([["sword-a", "甲丸"]]);
  const build = (item: WatchItem, today: string) =>
    buildDueMarkdown({ today, items: dueItems([item], "2027-12-31"), uncovered: [], swordNames });

  it("見るものがなければ空文字", () => {
    expect(buildDueMarkdown({ today: "2026-12-22", items: [], uncovered: [], swordNames })).toBe("");
  });

  it("ページ・見ること・推定の別・次の日付の案を書く", () => {
    const md = build(base, "2027-03-01");
    expect(md).toContain("**甲美術館**（甲丸）");
    expect(md).toContain("https://example.jp/a");
    expect(md).toContain("毎年春に公開（推定）");
    expect(md).toContain("`2028-03-01`（まだ発表がなければ `2027-04-01`）");
  });

  it("予定の日より前に見ても、遅れて見ても、次の日付は時期がずれない", () => {
    expect(build(base, "2027-02-25")).toContain("`2028-03-01`");
    expect(build(base, "2027-05-20")).toContain("`2028-03-01`");
  });

  it("1回で終わる予定は、消すように書く", () => {
    expect(build({ ...base, interval_months: null }, "2027-03-01")).toContain("済んだら、この予定を消す");
  });

  it("予定表にない有名な刀だけがあるときも、本文を作る", () => {
    const md = buildDueMarkdown({ today: "2027-03-01", items: [], uncovered: ["sword-a"], swordNames });
    expect(md).toContain("- 甲丸（`sword-a`）");
    expect(md).not.toContain("見終わったら");
  });
});
