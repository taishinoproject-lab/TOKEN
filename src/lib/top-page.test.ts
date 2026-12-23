import { describe, expect, it } from "vitest";
import { comingToDisplay, famousFirstPicks, nowOnDisplay, photoPicks, remainingDaysLabel, remainingText } from "./top-page";

const exhibitions = [
  {
    id: "a",
    start_date: "2026-09-01",
    end_date: "2026-10-25",
    periods: [
      { id: "前期", start_date: "2026-09-01", end_date: "2026-10-05" },
      { id: "後期", start_date: "2026-10-06", end_date: "2026-10-25" },
    ],
    exhibits: [{ sword_id: "s-zenki", period_ids: ["前期"] }, { sword_id: "s-koki", period_ids: ["後期"] }, { sword_id: "s-all" }],
  },
  {
    id: "b",
    start_date: "2026-10-01",
    end_date: "2026-10-12",
    periods: [],
    exhibits: [{ sword_id: "s-short" }],
  },
  {
    id: "open",
    start_date: "2026-07-01",
    end_date: null,
    periods: [],
    exhibits: [{ sword_id: "s-open" }],
  },
  {
    id: "future",
    start_date: "2026-12-01",
    end_date: "2027-01-31",
    periods: [],
    exhibits: [{ sword_id: "s-future" }],
  },
];

describe("nowOnDisplay", () => {
  it("今日展示されている刀だけを、終了日の近い順（未定は最後）に並べる", () => {
    const ids = ["s-open", "s-zenki", "s-koki", "s-all", "s-short", "s-future", "s-none"];
    expect(nowOnDisplay(ids, exhibitions, "2026-10-07")).toEqual([
      { swordId: "s-short", exhibitionId: "b", until: "2026-10-12" },
      { swordId: "s-koki", exhibitionId: "a", until: "2026-10-25" },
      { swordId: "s-all", exhibitionId: "a", until: "2026-10-25" },
      { swordId: "s-open", exhibitionId: "open", until: null },
    ]);
  });

  it("日付が変わると結果も変わる（前期の刀は前期の間だけ）", () => {
    expect(nowOnDisplay(["s-zenki"], exhibitions, "2026-10-05")).toEqual([
      { swordId: "s-zenki", exhibitionId: "a", until: "2026-10-05" },
    ]);
    expect(nowOnDisplay(["s-zenki"], exhibitions, "2026-10-06")).toEqual([]);
  });
});

describe("nowOnDisplay の常設展示", () => {
  it("会期未定の後ろ、いちばん最後に並べる", () => {
    const permanent = { id: "p", start_date: "2026-01-01", end_date: null, permanent: true as const, periods: [], exhibits: [{ sword_id: "s-perm" }] };
    expect(nowOnDisplay(["s-perm", "s-open", "s-short"], [permanent, ...exhibitions], "2026-10-07")).toEqual([
      { swordId: "s-short", exhibitionId: "b", until: "2026-10-12" },
      { swordId: "s-open", exhibitionId: "open", until: null },
      { swordId: "s-perm", exhibitionId: "p", until: null, permanent: true },
    ]);
  });
});

describe("comingToDisplay", () => {
  const show = (id: string, start_date: string, sword_ids: string[], over = {}) => ({
    id,
    start_date,
    end_date: "2027-12-31",
    periods: [],
    exhibits: sword_ids.map((sword_id) => ({ sword_id })),
    ...over,
  });

  it("始まりの近い順。同じ日なら渡された順（有名な刀から）", () => {
    const list = [show("late", "2027-03-01", ["c"]), show("soon", "2027-01-05", ["b", "a"])];
    expect(comingToDisplay(["a", "b", "c"], list, "2026-12-23")).toMatchObject([
      { swordId: "a", exhibitionId: "soon", from: "2027-01-05" },
      { swordId: "b", exhibitionId: "soon", from: "2027-01-05" },
      { swordId: "c", exhibitionId: "late", from: "2027-03-01" },
    ]);
  });

  it("開催中の展覧会の後期から出る刀も、その刀の展示の初日で出す", () => {
    expect(comingToDisplay(["s-zenki", "s-koki"], exhibitions, "2026-09-10")).toMatchObject([
      { swordId: "s-koki", exhibitionId: "a", from: "2026-10-06" },
    ]);
  });

  it("同じ刀は、いちばん早い展示だけを出す", () => {
    const list = [show("late", "2027-03-01", ["a"]), show("soon", "2027-01-05", ["a"])];
    expect(comingToDisplay(["a"], list, "2026-12-23")).toMatchObject([{ swordId: "a", exhibitionId: "soon", from: "2027-01-05" }]);
  });

  it("いま展示されている刀は、次の展示があっても出さない。展示が終われば出す", () => {
    const list = [show("now", "2026-12-01", ["a"], { end_date: "2026-12-27" }), show("next", "2027-01-05", ["a"])];
    expect(comingToDisplay(["a"], list, "2026-12-27")).toEqual([]);
    expect(comingToDisplay(["a"], list, "2026-12-28")).toMatchObject([{ swordId: "a", exhibitionId: "next", from: "2027-01-05" }]);
  });

  it("展示日の分からない刀（D-032）と、中止・延期の展覧会の刀は出さない", () => {
    const unknown = show("u", "2027-01-05", [], { exhibits: [{ sword_id: "a", dates_unconfirmed: true }] });
    const cancelled = show("x", "2027-01-05", ["b"], { status: "cancelled" as const });
    const postponed = show("y", "2027-01-05", ["c"], { status: "postponed" as const });
    expect(comingToDisplay(["a", "b", "c"], [unknown, cancelled, postponed], "2026-12-23")).toEqual([]);
  });
});

describe("photoPicks", () => {
  it("展示中 → 始まりの近い順 → 残りは渡された順で、件数まで出す", () => {
    const ids = ["s-none", "s-future", "s-all", "s-none2"];
    const pick = (today: string, limit: number) => photoPicks(ids, exhibitions, today, limit).map((p) => [p.swordId, p.display?.kind ?? null]);
    expect(pick("2026-10-07", 3)).toEqual([
      ["s-all", "now"],
      ["s-future", "coming"],
      ["s-none", null],
    ]);
    // 会期が終われば、有名な刀の順に戻る
    expect(pick("2027-02-01", 3)).toEqual([
      ["s-none", null],
      ["s-future", null],
      ["s-all", null],
    ]);
  });
});

describe("remainingText（D-020）", () => {
  it("30日以内に終わるときだけ出す。最終日が未定なら出さない", () => {
    expect(remainingText("2026-12-27", "2026-12-23")).toBe("あと4日");
    expect(remainingText("2026-12-27", "2026-12-27")).toBe("本日まで");
    expect(remainingText("2027-01-22", "2026-12-23")).toBe("あと30日");
    expect(remainingText("2027-01-23", "2026-12-23")).toBeNull();
    expect(remainingText(null, "2026-12-23")).toBeNull();
  });
});

describe("remainingDaysLabel（D-020）", () => {
  it("0日は「本日まで」、1日は「明日まで」、それ以外は「あと○日」", () => {
    expect(remainingDaysLabel(0)).toBe("本日まで");
    expect(remainingDaysLabel(1)).toBe("明日まで");
    expect(remainingDaysLabel(5)).toBe("あと5日");
    expect(remainingDaysLabel(30)).toBe("あと30日");
  });
});

describe("famousFirstPicks（いま会える刀・これから会える刀に出す分）", () => {
  const items = [
    { swordId: "a", exhibitionId: "x", from: "2026-12-25" },
    { swordId: "b", exhibitionId: "x", from: "2026-12-25" },
    { swordId: "famous-1", exhibitionId: "y", from: "2027-01-05" },
    { swordId: "famous-2", exhibitionId: "z", from: "2027-01-08" },
  ];
  const famous = new Set(["famous-1", "famous-2"]);

  it("有名な刀を先に選ぶ", () => {
    expect(famousFirstPicks(items, famous, 2).map((i) => i.swordId)).toEqual(["famous-1", "famous-2"]);
  });

  it("足りない分はほかの刀で埋め、並びは始まりの近い順のままにする", () => {
    expect(famousFirstPicks(items, famous, 3).map((i) => i.swordId)).toEqual(["a", "famous-1", "famous-2"]);
    expect(famousFirstPicks(items, famous, 9)).toEqual(items);
  });
});
