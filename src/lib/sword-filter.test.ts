import { describe, expect, it } from "vitest";
import type { Designation } from "./schema";
import type { ExhibitionForStatus } from "./status";
import {
  filterSwords,
  NO_FILTER,
  parseSwordFilter,
  parseSwordSort,
  sortByFame,
  swordFilterSearch,
  swordSortSearch,
} from "./sword-filter";

const sword = (id: string, designation: Designation) => ({ id, designation });
const ex = (id: string, start: string, end: string, swordIds: string[]): ExhibitionForStatus => ({
  id,
  start_date: start,
  end_date: end,
  periods: [],
  exhibits: swordIds.map((sword_id) => ({ sword_id })),
});

const swords = [sword("none", "国宝"), sword("later", "未指定"), sword("long", "重要文化財"), sword("soon", "不明"), sword("next", "国宝")];
const exhibitions = [
  ex("a", "2026-12-01", "2027-02-14", ["long"]),
  ex("b", "2026-12-01", "2026-12-27", ["soon"]),
  ex("c", "2027-07-22", "2027-10-11", ["later"]),
  ex("d", "2027-04-17", "2027-06-15", ["next"]),
  ex("e", "2026-10-01", "2026-12-21", ["none"]),
];
const ids = (filter: Parameters<typeof filterSwords>[2]) =>
  filterSwords(swords, exhibitions, filter, "2026-12-22").map((r) => r.sword.id);

describe("filterSwords", () => {
  it("絞り込まなければ、渡された順のまま全件", () => {
    expect(ids(NO_FILTER)).toEqual(["none", "later", "long", "soon", "next"]);
  });
  it("展示中（終わりが近い順）→ 開催予定（始まりが近い順）。終わった展覧会の刀は出さない", () => {
    expect(ids({ display: true, designated: false })).toEqual(["soon", "long", "next", "later"]);
  });
  it("国宝・重要文化財だけ", () => {
    expect(ids({ display: false, designated: true })).toEqual(["none", "long", "next"]);
  });
  it("両方選ぶと、両方に当てはまる刀だけ", () => {
    expect(ids({ display: true, designated: true })).toEqual(["long", "next"]);
  });
  it("写真のある刀だけ（D-047）。URL にも残す", () => {
    const withPhoto = [{ ...sword("a", "国宝"), hasPhoto: true }, sword("b", "国宝"), { ...sword("c", "未指定"), hasPhoto: true }];
    const pick = (filter: Parameters<typeof filterSwords>[2]) => filterSwords(withPhoto, [], filter, "2026-12-22").map((r) => r.sword.id);
    expect(pick({ display: false, designated: false, photo: true })).toEqual(["a", "c"]);
    expect(pick({ display: false, designated: true, photo: true })).toEqual(["a"]);
    expect(parseSwordFilter("?photo=1")).toEqual({ display: false, designated: false, photo: true });
    expect(swordFilterSearch({ display: false, designated: false, photo: true }, "?sort=kana")).toBe("?sort=kana&photo=1");
  });
  it("展示日の分からない刀は、開催予定の後ろ。開催中（終わりが近い順）→ 開催前（D-032）", () => {
    const unconfirmed = (id: string, start: string, end: string, swordId: string): ExhibitionForStatus => ({
      ...ex(id, start, end, []),
      exhibits: [{ sword_id: swordId, dates_unconfirmed: true }],
    });
    const rows = filterSwords(
      [sword("u-next", "国宝"), sword("u-long", "国宝"), sword("u-short", "国宝"), sword("next", "国宝")],
      [
        unconfirmed("f", "2027-01-01", "2027-02-01", "u-next"),
        unconfirmed("g", "2026-12-01", "2027-03-01", "u-long"),
        unconfirmed("h", "2026-12-05", "2027-01-17", "u-short"),
        ex("d", "2027-04-17", "2027-06-15", ["next"]),
      ],
      { display: true, designated: false },
      "2026-12-22",
    );
    expect(rows.map((r) => r.sword.id)).toEqual(["next", "u-short", "u-long", "u-next"]);
  });
});

describe("URL", () => {
  it("書き出して読み戻せる。ほかの項目は残す", () => {
    const search = swordFilterSearch({ display: true, designated: false }, "?q=abc&designated=1");
    expect(search).toBe("?q=abc&display=1");
    expect(parseSwordFilter(search)).toEqual({ display: true, designated: false });
    expect(swordFilterSearch(NO_FILTER, "?display=1")).toBe("");
  });
});

describe("並び替え", () => {
  it("指定した順に並べ、載っていない刀は元の順で後ろに続ける", () => {
    expect(sortByFame(swords, ["soon", "none"]).map((s) => s.id)).toEqual(["soon", "none", "later", "long", "next"]);
  });
  it("初期は有名な刀から。五十音順だけを URL に残す", () => {
    expect(parseSwordSort("")).toBe("famous");
    expect(swordSortSearch("kana", "?display=1")).toBe("?display=1&sort=kana");
    expect(parseSwordSort("?display=1&sort=kana")).toBe("kana");
    expect(swordSortSearch("famous", "?sort=kana")).toBe("");
  });
});
