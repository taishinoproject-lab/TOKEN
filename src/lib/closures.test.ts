import { describe, expect, it } from "vitest";
import { closedUntil, venueClosures } from "./closures";
import { swordStatus } from "./status";
import { nowOnDisplay, nowPicks } from "./top-page";

const closures = [
  { start_date: "2026-12-28", end_date: "2026-12-31" },
  { start_date: "2027-01-02", end_date: "2027-01-03" },
];

describe("年末年始の休館（D-079）", () => {
  it("最初の日と最後の日を含めて休館中とし、休館の最終日を返す", () => {
    expect(closedUntil(closures, "2026-12-27")).toBeNull();
    expect(closedUntil(closures, "2026-12-28")).toBe("2026-12-31");
    expect(closedUntil(closures, "2026-12-31")).toBe("2026-12-31");
    expect(closedUntil(closures, "2027-01-01")).toBeNull();
    expect(closedUntil(closures, "2027-01-03")).toBe("2027-01-03");
    expect(closedUntil(undefined, "2026-12-30")).toBeNull();
  });

  it("画面には、終わっていない期間の日付だけを渡す", () => {
    const source = { url: "https://example.com/", retrieved_at: "2026-12-30" };
    const venue = { closures: closures.map((c) => ({ ...c, source })) };
    expect(venueClosures(venue, "2027-01-01")).toEqual({ closures: [closures[1]] });
    expect(venueClosures(venue, "2027-01-04")).toEqual({});
    expect(venueClosures(undefined, "2026-12-30")).toEqual({});
  });

  const show = (id: string, end_date: string | null, closed: boolean, ids = ["s"]) => ({
    id,
    start_date: "2026-12-01",
    end_date,
    periods: [],
    exhibits: ids.map((sword_id) => ({ sword_id })),
    ...(closed ? { closures } : {}),
  });

  it("刀の状態：休館中だけ、休館の最終日が付く", () => {
    const list = [show("a", "2027-01-31", true)];
    expect(swordStatus("s", list, "2026-12-30")).toEqual({ kind: "on_display", exhibitionId: "a", until: "2027-01-31", closedUntil: "2026-12-31" });
    expect(swordStatus("s", list, "2027-01-01")).toEqual({ kind: "on_display", exhibitionId: "a", until: "2027-01-31" });
  });

  it("刀の状態：休館中でない別の会場があれば、終わりが早くてもそちらを選ぶ（渡す順によらない）", () => {
    const list = [show("closed", null, true), show("open", "2027-01-10", false)];
    for (const exs of [list, list.toReversed()]) {
      expect(swordStatus("s", exs, "2026-12-30")).toEqual({ kind: "on_display", exhibitionId: "open", until: "2027-01-10" });
      expect(swordStatus("s", exs, "2027-01-01")).toMatchObject({ exhibitionId: "closed" });
    }
  });

  it("トップの5件：休館中の刀は有名でも選ばず、足りない分は常設の刀で埋める。全体の件数は変えない", () => {
    const list = [show("closed", "2027-01-03", true, ["x"]), show("open", "2027-01-10", false, ["y"]), { ...show("p", null, false, ["z"]), permanent: true as const }];
    const items = nowOnDisplay(["x", "y", "z"], list, "2026-12-30");
    expect(items).toHaveLength(3);
    expect(nowPicks(items, new Set(["x"]), 2).map((i) => i.swordId)).toEqual(["y", "z"]);
  });
});
