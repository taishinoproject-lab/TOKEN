// 検索結果に添える「会えるかどうか」のテスト（data-model.md §10.4）。
// 名前は架空のもの。最後のテストだけ、実際のデータで刀のページと同じ判定になることを確かめる。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { venueClosures } from "./closures";
import { addDays } from "./date";
import type { Exhibition, Sword, Venue } from "./schema";
import { searchPrefectures, swordDisplayLine, swordsAtVenues, toSearchDisplay } from "./search-display";
import { swordStatus } from "./status";

type Source = Parameters<typeof toSearchDisplay>[0][number];

const venues = [
  { id: "a", name: "架空博物館", prefecture: "福岡県" },
  { id: "b", name: "架空寺", prefecture: "京都府" },
  { id: "c", name: "使われない館", prefecture: "東京都" },
];
const exhibition = (id: string, fields: Partial<Source>): Source => ({
  id,
  venue_id: "a",
  start_date: "2026-10-20",
  end_date: "2026-12-27",
  periods: [],
  exhibits: [],
  confidence: "confirmed",
  ...fields,
});
const shows = (sword_id: string, rest: object = {}) => ({ label: sword_id, sword_id, ...rest });
const line = (list: Source[], sword: string, today = "2026-12-23") =>
  swordDisplayLine(sword, toSearchDisplay(list, venues, today), today);

describe("swordDisplayLine", () => {
  it("展示中：いま会えます・館（県）・終わりの日", () => {
    expect(line([exhibition("x", { exhibits: [shows("s")] })], "s")).toEqual({
      kind: "on_display",
      lead: "いま会えます",
      venue: venues[0],
      tail: "12月27日（日）まで",
      unverified: false,
    });
  });

  it("常設展示と会期未定は、終わりの日の代わりにそう書く", () => {
    const open = { end_date: null, exhibits: [shows("s")] };
    expect(line([exhibition("x", { ...open, permanent: true })], "s").tail).toBe("常設展示");
    expect(line([exhibition("x", open)], "s").tail).toBe("会期未定（公式サイトで確認）");
  });

  it("会場が年末年始の休館中（D-079）：いま会えますと書かず、休館の最終日と展示の終わりを書く", () => {
    const source = { url: "https://example.com/", retrieved_at: "2026-12-23" };
    const closedVenues = [{ ...venues[0], closures: [{ start_date: "2026-12-20", end_date: "2026-12-25", source }] }];
    const data = toSearchDisplay([exhibition("x", { exhibits: [shows("s")] })], closedVenues, "2026-12-23");
    expect(swordDisplayLine("s", data, "2026-12-23")).toEqual({
      kind: "closed",
      lead: "12月25日（金）まで休館",
      venue: venues[0],
      tail: "展示は12月27日（日）まで",
      unverified: false,
    });
    expect(swordDisplayLine("s", data, "2026-12-26").lead).toBe("いま会えます");
  });

  it("開催予定：始まりの日と館（県）", () => {
    const list = [exhibition("x", { venue_id: "b", start_date: "2027-01-08", end_date: "2027-03-18", exhibits: [shows("s")] })];
    expect(line(list, "s")).toMatchObject({ kind: "upcoming_exhibition", lead: "1月8日（金）から", venue: venues[1], tail: null });
  });

  it("前期・後期：会期の中でも、その刀の展示期間で判定する", () => {
    const list = [
      exhibition("x", {
        start_date: "2026-11-01",
        end_date: "2027-02-27",
        periods: [
          { id: "前期", start_date: "2026-11-01", end_date: "2026-12-20" },
          { id: "後期", start_date: "2027-01-05", end_date: "2027-02-27" },
        ],
        exhibits: [shows("first", { period_ids: ["前期"] }), shows("second", { period_ids: ["後期"] })],
      }),
    ];
    expect(line(list, "first").kind).toBe("none");
    expect(line(list, "second")).toMatchObject({ kind: "coming_in_ongoing", lead: "1月5日（火）から" });
    // 同じデータのまま日付だけが進むと、結果も変わる
    const data = toSearchDisplay(list, venues, "2026-12-01");
    expect(swordDisplayLine("first", data, "2026-12-01").tail).toBe("12月20日（日）まで");
    expect(swordDisplayLine("first", data, "2026-12-21").kind).toBe("none");
    expect(swordDisplayLine("second", data, "2027-01-05").lead).toBe("いま会えます");
  });

  it("展示日が分からない出品（D-032）は「いま会えます」と書かない", () => {
    const result = line([exhibition("x", { exhibits: [shows("s", { dates_unconfirmed: true })] })], "s");
    expect(result).toMatchObject({ kind: "announced", lead: "出品予定（展示日は要確認）", venue: venues[0], tail: null });
  });

  it("予定がない刀は、館を出さずにそう書く", () => {
    expect(line([], "s")).toEqual({ kind: "none", lead: "展示の予定は見つかっていません", venue: null, tail: null, unverified: false });
  });

  it("未確認の展覧会には要確認を付ける", () => {
    expect(line([exhibition("x", { confidence: "unverified", exhibits: [shows("s")] })], "s").unverified).toBe(true);
  });
});

describe("toSearchDisplay", () => {
  it("終了・中止・延期の展覧会、刀に結び付かない展覧会、使わない区分は入れない。館はすべて入れる", () => {
    const data = toSearchDisplay(
      [
        exhibition("now", {
          periods: [
            { id: "前期", start_date: "2026-10-20", end_date: "2026-11-20" },
            { id: "後期", start_date: "2026-11-21", end_date: "2026-12-27" },
          ],
          exhibits: [shows("s", { period_ids: ["後期"] }), { label: "刀装具" }],
        }),
        exhibition("ended", { end_date: "2026-12-01", exhibits: [shows("s")] }),
        exhibition("cancelled", { status: "cancelled", exhibits: [shows("s")] }),
        exhibition("postponed", { status: "postponed", exhibits: [shows("s")] }),
        exhibition("no-sword", { venue_id: "c", exhibits: [{ label: "刀装具" }] }),
      ],
      venues,
      "2026-12-23",
    );
    expect(data.exhibitions.map((e) => e.id)).toEqual(["now"]);
    expect(data.exhibitions[0].periods.map((p) => p.id)).toEqual(["後期"]);
    expect(data.exhibitions[0].exhibits).toEqual([{ sword_id: "s", period_ids: ["後期"] }]);
    expect(data.venues).toEqual(venues);
  });

  it("館の短い名前は、名前と違うときだけ入れる", () => {
    const named = [
      { id: "a", name: "架空国立博物館", short_name: "架博", prefecture: "福岡県" },
      { id: "b", name: "架空寺", short_name: "架空寺", prefecture: "京都府" },
    ];
    expect(toSearchDisplay([], named, "2026-12-23").venues).toEqual([named[0], { id: "b", name: "架空寺", prefecture: "京都府" }]);
  });

  it("実際のデータで、どの刀も、どの日でも、刀のページと同じ判定になる", () => {
    const read = <T,>(name: string) => JSON.parse(readFileSync(`data/${name}.json`, "utf-8")) as T[];
    const buildDay = "2026-12-23";
    const allVenues = read<Venue>("venues");
    // 刀のページと同じく、館の年末年始の休館（D-079）を添える
    const exhibitions = read<Exhibition>("exhibitions").map((ex) => ({ ...ex, ...venueClosures(allVenues.find((v) => v.id === ex.venue_id), buildDay) }));
    const data = JSON.parse(JSON.stringify(toSearchDisplay(exhibitions, allVenues, buildDay)));
    const swords = read<Sword>("swords");
    for (let day = 0; day <= 300; day += 7) {
      const today = addDays(buildDay, day);
      for (const { id } of swords) {
        expect(swordStatus(id, data.exhibitions, today), `${id} ${today}`).toEqual(swordStatus(id, exhibitions, today));
      }
    }
  });
});

describe("searchPrefecture（都道府県名で探す）", () => {
  const swords = ["late", "soon", "coming2", "coming1", "unknown", "elsewhere"].map((id) => ({ id, sortKey: id }));
  const next = { start_date: "2027-02-01", end_date: "2027-03-01" };
  const list = [
    exhibition("long", { end_date: "2027-01-31", exhibits: [shows("late")] }),
    exhibition("short", { exhibits: [shows("soon")] }),
    exhibition("next2", { ...next, exhibits: [shows("coming2")] }),
    exhibition("next1", { ...next, start_date: "2027-01-08", exhibits: [shows("coming1")] }),
    exhibition("announced", { exhibits: [shows("unknown", { dates_unconfirmed: true })] }),
    exhibition("kyoto", { venue_id: "b", exhibits: [shows("elsewhere"), shows("coming1")] }),
  ];
  const search = (prefecture: string, today = "2026-12-23") =>
    searchPrefectures([prefecture], swords, toSearchDisplay(list, venues, "2026-12-23"), today);

  it("展示中（終わりが近い順）→ 開催予定（始まりが近い順）→ 展示日の分からない出品の順に、その県のものだけを出す", () => {
    const result = search("福岡県");
    expect(result.swords.map((s) => s.sword.id)).toEqual(["soon", "late", "coming1", "coming2", "unknown"]);
    expect(result.swords.every((s) => s.line.venue?.prefecture === "福岡県")).toBe(true);
    expect(result.venues.map((v) => v.id)).toEqual(["a"]);
  });

  it("いま別の県で展示中の刀も、この県での予定を出す", () => {
    expect(search("福岡県").swords.find((s) => s.sword.id === "coming1")?.line.lead).toBe("1月8日（金）から");
    expect(search("京都府").swords.find((s) => s.sword.id === "coming1")?.line.lead).toBe("いま会えます");
  });

  it("館を1つに絞ると、その館で会えるものだけになる（館の名前で探したとき。§10.6）", () => {
    const at = (id: string) =>
      swordsAtVenues(venues.filter((v) => v.id === id), swords, toSearchDisplay(list, venues, "2026-12-23"), "2026-12-23").map((s) => s.sword.id);
    expect(at("a")).toEqual(["soon", "late", "coming1", "coming2", "unknown"]);
    expect(at("b")).toEqual(["coming1", "elsewhere"]);
    expect(at("c")).toEqual([]);
  });

  it("今日の日付で判定し直す", () => {
    expect(search("福岡県", "2026-12-28").swords.map((s) => s.sword.id)).toEqual(["late", "coming1", "coming2"]);
  });

  it("会える刀がない県は館だけ、館もない県は空になる", () => {
    expect(search("東京都")).toEqual({ swords: [], venues: [venues[2]] });
    expect(search("北海道")).toEqual({ swords: [], venues: [] });
  });
});
