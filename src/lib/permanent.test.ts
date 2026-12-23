// 常設展示（D-041）と、再開未定のお知らせ（D-042）の扱い。
import { describe, expect, it } from "vitest";
import { swordCalendarEvents } from "./ics";
import { groupExhibitions } from "./listing";
import { activeNotices, noticePeriodText } from "./notices";
import { swordStatus } from "./status";
import { formatSession, swordStatusView } from "./status-view";
import { nowOnDisplay, remainingText } from "./top-page";

const permanent = {
  id: "p",
  start_date: "2026-12-22",
  end_date: null,
  permanent: true as const,
  periods: [],
  exhibits: [{ sword_id: "s" }],
};

describe("常設展示", () => {
  it("いま会える刀に数え、「会期未定」ではなく「常設展示」と表示する", () => {
    const status = swordStatus("s", [permanent], "2027-06-01");
    expect(status).toMatchObject({ kind: "on_display", until: null, permanent: true });
    expect(swordStatusView(status)).toMatchObject({ badge: "いま会えます", detail: "常設展示" });
    expect(nowOnDisplay(["s"], [permanent], "2027-06-01")).toHaveLength(1);
    expect(formatSession(permanent.start_date, null, true)).toContain("常設展示");
    expect(formatSession(permanent.start_date, null, true)).not.toContain("2026年");
  });

  it("一覧では、開催中と分けて出す。残りの日数は出さない", () => {
    const groups = groupExhibitions([permanent], "2027-06-01");
    expect(groups.permanent).toHaveLength(1);
    expect(groups.ongoing).toHaveLength(0);
    expect(remainingText(permanent.end_date, "2027-06-01")).toBeNull();
  });

  it("カレンダーの予定にはしない", () => {
    const exhibitions = [{ ...permanent, title: "常設", venue_id: "v", official_url: "https://example.com/", confidence: "confirmed" as const }];
    expect(swordCalendarEvents({ sword: { id: "s", heading: "架空丸" }, exhibitions, venues: [], dtstamp: new Date(0) })).toEqual([]);
  });
});

describe("再開未定のお知らせ", () => {
  it("終了日がなければ出し続け、「再開の時期は未定」と書く", () => {
    const notice = { text: "休館しています。", start_date: "2026-12-01", end_date: null, sources: [] };
    expect(activeNotices([notice], "2028-01-01")).toHaveLength(1);
    expect(noticePeriodText(notice, "2027-01-01")).toBe("2026年12月1日から（再開の時期は未定）");
  });
});
