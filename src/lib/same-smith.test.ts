import { describe, expect, it } from "vitest";
import { isClearlyAnotherWork, sameSmithPicks, sameSmithRows, type SameSmithExhibition } from "./same-smith";
import type { Exhibition, Sword } from "./schema";

type S = Pick<Sword, "id" | "attributions" | "blade_type" | "mei" | "mei_kind" | "designation">;
const own: S = { id: "own", attributions: [{ smith_id: "a", basis: "在銘" }], blade_type: "太刀", mei: "甲", mei_kind: "銘", designation: "国宝" };
const other = (id: string, basis: "在銘" | "極め" | "伝", smith_id = "a"): S => ({ ...own, id, attributions: [{ smith_id, basis }] });
const ex = (id: string, end_date: string | null, exhibits: Exhibition["exhibits"], over: Partial<Exhibition> = {}): Exhibition => ({
  id, title: id, venue_id: "v", start_date: "2026-12-01", end_date, official_url: "https://example.com/", periods: [], exhibits, sources: [],
  verified_at: "2026-12-01", confidence: "confirmed", ...over,
});
const smiths = [{ id: "a" }, { id: "b" }, { id: "s", kind: "school" as const }];
const rows = (sword: S, swords: S[], exhibitions: Exhibition[]) => sameSmithRows(sword, [sword, ...swords], smiths, exhibitions);
const picks = (list: SameSmithExhibition[], today = "2026-12-25") => sameSmithPicks(list, today);

describe("isClearlyAnotherWork（題名だけの行が、この刀とは別の作だと言い切れるか）", () => {
  it("種別・指定・銘の有無が食い違えば別の作", () => {
    expect(isClearlyAnotherWork("槍 銘 甲", own)).toBe(true);
    expect(isClearlyAnotherWork("刀 折返銘 甲", own)).toBe(true);
    expect(isClearlyAnotherWork("重要文化財 太刀 銘 甲", own)).toBe(true);
    expect(isClearlyAnotherWork("太刀 無銘 伝 甲", own)).toBe(true);
    expect(isClearlyAnotherWork("太刀 銘 甲", { ...own, mei: "無銘", mei_kind: "無銘" })).toBe(true);
    expect(isClearlyAnotherWork("甲作 大太刀 6口", own)).toBe(true);
  });

  it("この刀かもしれない行は、別の作と言わない", () => {
    expect(isClearlyAnotherWork("国宝 甲の太刀", own)).toBe(false);
    expect(isClearlyAnotherWork("太刀 銘 甲", own)).toBe(false);
    expect(isClearlyAnotherWork("甲", own)).toBe(false);
    expect(isClearlyAnotherWork("小太刀 銘 甲", own)).toBe(false);
    expect(isClearlyAnotherWork("脇差 銘 甲", { ...own, blade_type: "短刀" })).toBe(false);
    expect(isClearlyAnotherWork("打刀 銘 甲", { ...own, blade_type: "刀" })).toBe(false);
    expect(isClearlyAnotherWork("薙刀直し太刀 銘 甲", { ...own, blade_type: "刀" })).toBe(false);
    // 指定が分からない刀は、指定では見分けない
    expect(isClearlyAnotherWork("重要文化財 太刀 銘 甲", { ...own, designation: "不明" })).toBe(false);
    // 銘の中の字は、種別とみない
    expect(isClearlyAnotherWork("太刀 銘 短刀屋甲", own)).toBe(false);
  });
});

describe("sameSmithRows", () => {
  it("別の作だけを拾い、この刀だけが出る展覧会は入れない", () => {
    const out = rows(own, [other("x", "在銘")], [
      ex("e1", "2027-01-31", [{ label: "x", sword_id: "x" }]),
      ex("e2", "2027-01-31", [{ label: "own", sword_id: "own" }]),
      ex("e3", "2027-01-31", [{ label: "国宝 甲の太刀", smith_id: "a" }]),
      ex("e4", "2027-01-31", [{ label: "槍 銘 甲", smith_id: "a" }]),
    ]);
    expect(out.map((e) => e.id)).toEqual(["e1", "e4"]);
  });

  it("流派だけの登録では探さない。刀匠の登録が一緒にあれば、その刀匠だけ", () => {
    const school: S = { ...own, attributions: [{ smith_id: "s", basis: "極め" }] };
    const list = [ex("e1", null, [{ label: "x", sword_id: "x" }])];
    expect(rows(school, [other("x", "極め", "s")], list)).toEqual([]);
    const both: S = { ...own, attributions: [{ smith_id: "s", basis: "極め" }, { smith_id: "a", basis: "伝" }] };
    expect(rows(both, [other("x", "極め", "s")], list)).toEqual([]);
    expect(rows(both, [other("x", "在銘")], list)).toHaveLength(1);
  });

  it("「伝」の作に印を付ける（題名だけの行は、題名の「伝」で見る）", () => {
    const [e] = rows(own, [other("x", "伝"), other("y", "極め")], [
      ex("e1", null, [{ label: "x", sword_id: "x" }, { label: "y", sword_id: "y" }, { label: "刀 無銘 伝甲", smith_id: "a" }, { label: "槍 銘 甲", smith_id: "a" }]),
    ]);
    expect(e.rows.map((r) => r.tradition ?? false)).toEqual([true, false, true, false]);
  });
});

describe("sameSmithPicks", () => {
  const list = (exhibitions: Exhibition[], basis: "在銘" | "伝" = "在銘") => rows(own, [other("x", basis), other("y", "在銘")], exhibitions);
  const x = [{ label: "x", sword_id: "x" }];

  it("終わりの近い順に2件まで。終了日が未定・常設は最後。終わった・中止・延期の展覧会は出さない", () => {
    const all = list([
      ex("open", null, x, { permanent: true }),
      ex("late", "2027-06-13", x, { start_date: "2027-04-17" }),
      ex("soon", "2026-12-27", x),
      ex("cancelled", "2026-12-26", x, { status: "cancelled" }),
      ex("postponed", "2026-12-26", x, { status: "postponed" }),
    ]);
    expect(picks(all)).toMatchObject({ picks: [{ exhibitionId: "soon", when: { kind: "now", until: "2026-12-27" } }, { exhibitionId: "late", when: { kind: "coming", from: "2027-04-17" } }], moreSmithIds: ["a"] });
    expect(picks(all, "2026-12-28")).toMatchObject({ picks: [{ exhibitionId: "late" }, { exhibitionId: "open", when: { kind: "now", until: null, permanent: true } }], moreSmithIds: [] });
    expect(picks(all, "2027-06-14").picks.map((p) => p.exhibitionId)).toEqual(["open"]);
  });

  it("説の分かれる刀では、ほかにも展覧会のある刀匠だけを、残りとして返す", () => {
    const two: S = { ...own, attributions: [{ smith_id: "b", basis: "伝" }, { smith_id: "a", basis: "伝" }] };
    const all = rows(two, [other("x", "在銘"), other("z", "在銘", "b")], [
      ex("e1", "2026-12-27", [{ label: "z", sword_id: "z" }]),
      ex("e2", "2027-01-03", x),
      ex("e3", "2027-01-24", x),
    ]);
    expect(picks(all).moreSmithIds).toEqual(["a"]);
  });

  it("会期ではなく、その作の展示期間で見る", () => {
    const periods = [
      { id: "前期", start_date: "2026-12-01", end_date: "2027-01-10" },
      { id: "後期", start_date: "2027-01-12", end_date: "2027-02-28" },
    ];
    const first = list([ex("e", "2027-02-28", [{ label: "x", sword_id: "x", period_ids: ["前期"] }], { periods })]);
    expect(picks(first).picks[0].when).toEqual({ kind: "now", until: "2027-01-10" });
    expect(picks(first, "2027-01-11").picks).toEqual([]);
    const second = list([ex("e", "2027-02-28", [{ label: "x", sword_id: "x", period_ids: ["後期"] }], { periods })]);
    expect(picks(second).picks[0].when).toEqual({ kind: "coming", from: "2027-01-12" });
  });

  it("展示日の分からない出品しかなければ、展示日は要確認", () => {
    const e = list([ex("e", "2027-02-28", [{ label: "x", sword_id: "x", dates_unconfirmed: true }])]);
    expect(picks(e).picks[0].when).toEqual({ kind: "unconfirmed" });
  });

  it("「伝」の作しか会えないときだけ tradition。先に出る在銘の作が終われば「伝」に変わる", () => {
    expect(picks(list([ex("e", null, x)], "伝")).picks[0].makers).toEqual([{ smithId: "a", tradition: true }]);
    const periods = [
      { id: "前期", start_date: "2026-12-01", end_date: "2027-01-10" },
      { id: "後期", start_date: "2027-01-11", end_date: "2027-02-28" },
    ];
    const mixed = list([ex("e", "2027-02-28", [{ label: "y", sword_id: "y", period_ids: ["前期"] }, { label: "x", sword_id: "x", period_ids: ["後期"] }], { periods })], "伝");
    expect(picks(mixed).picks[0].makers[0].tradition).toBe(false);
    expect(picks(mixed, "2027-01-11").picks[0].makers[0].tradition).toBe(true);
  });
});
