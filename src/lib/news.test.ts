import { describe, expect, it } from "vitest";
import { groupByAddedDate, newsItems, shortSwordNamesText, swordNamesText, toNewsExhibitions, type NewsExhibition } from "./news";
import type { Exhibition, Sword, Venue } from "./schema";

const TODAY = "2026-12-22";

const news = (id: string, over: Partial<NewsExhibition> = {}): NewsExhibition => ({
  id,
  title: id,
  start_date: "2026-12-01",
  end_date: "2027-01-31",
  periods: [],
  confidence: "confirmed",
  added_at: "2026-12-21",
  venueName: "A館",
  area: "東京都台東区",
  exhibits: [],
  famousSwords: [],
  ...over,
});
const withSword = { exhibits: [{ sword_id: "s" }], famousSwords: [{ id: "s", name: "見本丸" }] };
const ids = (list: NewsExhibition[], today = TODAY, options?: Parameters<typeof newsItems>[2]) =>
  newsItems(list, today, options).map((i) => i.exhibition.id);

describe("newsItems", () => {
  it("載せた日の新しい順に並べる", () => {
    expect(ids([news("old", { added_at: "2026-12-01" }), news("new"), news("mid", { added_at: "2026-12-18" })])).toEqual(["new", "mid", "old"]);
  });

  it("同じ日の中は、会える有名な刀があるもの、開催中（終わりが近い順）、開催予定（始まりが近い順）、延期の順", () => {
    expect(
      ids([
        news("postponed", { status: "postponed" }),
        news("upcoming-late", { start_date: "2027-03-01", end_date: "2027-04-01" }),
        news("upcoming-soon", { start_date: "2027-01-05", end_date: "2027-06-01" }),
        news("open-ended", { end_date: null }),
        news("ends-late", { end_date: "2027-02-28" }),
        news("ends-soon", { end_date: "2026-12-27" }),
        news("famous", { start_date: "2027-05-01", end_date: "2027-06-01", ...withSword }),
      ]),
    ).toEqual(["famous", "ends-soon", "ends-late", "open-ended", "upcoming-soon", "upcoming-late", "postponed"]);
  });

  it("終了・中止の展覧会は出さない。最終日までは出す", () => {
    const list = [news("last-day", { end_date: TODAY }), news("ended", { end_date: "2026-12-21" }), news("cancelled", { status: "cancelled" })];
    expect(ids(list)).toEqual(["last-day"]);
    expect(ids(list, "2026-12-23")).toEqual([]);
  });

  it("60日以内のものだけを、30件まで出す", () => {
    expect(ids([news("day60", { added_at: "2026-10-23" }), news("day61", { added_at: "2026-10-22" })])).toEqual(["day60"]);
    expect(ids(Array.from({ length: 35 }, (_, i) => news(`e${i}`)))).toHaveLength(30);
    expect(ids(Array.from({ length: 5 }, (_, i) => news(`e${i}`)), TODAY, { withinDays: 60, limit: 3 })).toHaveLength(3);
  });

  it("展示を終えた刀は出さず、会期と違う展示期間には日付を添える", () => {
    const ex = news("e", {
      periods: [
        { id: "前期", start_date: "2026-12-01", end_date: "2026-12-31" },
        { id: "後期", start_date: "2027-01-02", end_date: "2027-01-31" },
      ],
      exhibits: [
        { sword_id: "all" },
        { sword_id: "first", period_ids: ["前期"] },
        { sword_id: "second", period_ids: ["後期"] },
        { sword_id: "unknown", dates_unconfirmed: true },
      ],
      famousSwords: ["all", "first", "second", "unknown"].map((id) => ({ id, name: id })),
    });
    const swords = (today: string) => newsItems([ex], today)[0].swords;
    expect(swords("2026-11-30")).toEqual(["all", "first", "second（1月2日から）", "unknown（展示日は要確認）"]);
    expect(swords(TODAY)).toEqual(["all", "first（12月31日まで）", "second（1月2日から）", "unknown（展示日は要確認）"]);
    expect(swords("2027-01-05")).toEqual(["all", "second", "unknown（展示日は要確認）"]);
  });
});

describe("groupByAddedDate", () => {
  it("載せた日ごとにまとめる", () => {
    const items = newsItems([news("a"), news("b", { added_at: "2026-12-18" }), news("c")], TODAY);
    expect(groupByAddedDate(items).map((g) => [g.date, g.items.map((i) => i.exhibition.id)])).toEqual([
      ["2026-12-21", ["a", "c"]],
      ["2026-12-18", ["b"]],
    ]);
  });
});

describe("swordNamesText", () => {
  it("上限を超えた分は「ほか○口」にする。なければ null", () => {
    expect(swordNamesText([])).toBeNull();
    expect(swordNamesText(["甲", "乙"])).toBe("甲、乙");
    expect(swordNamesText(["甲", "乙", "丙"], 2)).toBe("甲、乙 ほか1口");
  });
});

describe("toNewsExhibitions", () => {
  const source = { url: "https://example.com/", retrieved_at: TODAY };
  const exhibition: Exhibition = {
    id: "ex",
    title: "名刀展",
    venue_id: "v",
    room: "展示室1",
    start_date: "2026-12-01",
    end_date: "2027-01-31",
    official_url: "https://example.com/",
    periods: [],
    exhibits: [{ label: "乙", sword_id: "s2" }, { label: "甲", sword_id: "s1" }, { label: "丙", sword_id: "s3" }, { label: "拵" }],
    sources: [source],
    verified_at: TODAY,
    added_at: "2026-12-21",
    confidence: "confirmed",
  };
  const venue = { id: "v", name: "A館", prefecture: "東京都", city: "台東区" } as Venue;
  const swords = [
    { id: "s1", go: "甲丸", blade_type: "太刀", mei: "甲", attributions: [] },
    { id: "s2", go: null, blade_type: "刀", mei: "無銘", attributions: [] },
    { id: "s3", go: "丙丸", blade_type: "刀", mei: "丙", attributions: [] },
  ] as unknown as Sword[];
  const run = (over: Partial<Exhibition> = {}) => toNewsExhibitions([{ ...exhibition, ...over }], [venue], swords, [], ["s1", "s2"], TODAY);

  it("有名な刀だけを、有名な刀の並びの順で持つ", () => {
    expect(run()).toEqual([
      expect.objectContaining({
        venueName: "A館 展示室1",
        area: "東京都台東区",
        famousSwords: [
          { id: "s1", name: "甲丸" },
          { id: "s2", name: "刀 無銘" },
        ],
      }),
    ]);
    expect(run()[0].exhibits.map((e) => e.sword_id)).toEqual(["s2", "s1"]);
  });

  it("載せた日がないもの、古いもの、終わったものは渡さない", () => {
    expect(run({ added_at: undefined })).toEqual([]);
    expect(run({ added_at: "2026-10-07" })).toEqual([]);
    expect(run({ end_date: "2026-12-21" })).toEqual([]);
  });
});

describe("shortSwordNamesText（展覧会の一覧）", () => {
  it("3つまで並べ、残りは「ほか」とだけ書く", () => {
    expect(shortSwordNamesText([])).toBeNull();
    expect(shortSwordNamesText(["a", "b", "c"])).toBe("a、b、c");
    expect(shortSwordNamesText(["a", "b", "c", "d", "e"])).toBe("a、b、c ほか");
  });
});
