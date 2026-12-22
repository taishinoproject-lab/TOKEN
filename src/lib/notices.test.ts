import { describe, expect, it } from "vitest";
import { activeNotices, noticePeriodText } from "./notices";
import type { Notice } from "./schema";

const notice = (start_date: string, end_date: string): Notice => ({
  text: "閉室します。",
  start_date,
  end_date,
  sources: [{ url: "https://example.com/n", retrieved_at: "2026-12-22" }],
});

describe("館のお知らせ", () => {
  it("終了日の当日までは出し、翌日からは出さない", () => {
    const list = [notice("2026-12-14", "2027-04-25")];
    expect(activeNotices(list, "2027-04-25")).toHaveLength(1);
    expect(activeNotices(list, "2027-04-26")).toHaveLength(0);
  });

  it("開始前のものも、開始日の早い順で出す", () => {
    const list = [notice("2027-02-01", "2027-03-01"), notice("2027-01-01", "2027-03-01")];
    expect(activeNotices(list, "2026-12-22").map((n) => n.start_date)).toEqual(["2027-01-01", "2027-02-01"]);
  });

  it("開始前は「から」を付けて表示する", () => {
    const n = notice("2027-01-05", "2027-02-01");
    expect(noticePeriodText(n, "2027-01-04")).toBe("2027年1月5日から（2027年2月1日まで）");
    expect(noticePeriodText(n, "2027-01-05")).toBe("2027年1月5日〜2027年2月1日");
  });
});
