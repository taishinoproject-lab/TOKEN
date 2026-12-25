import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  formatDateRange,
  formatDotDate,
  formatFullDate,
  formatMonthDay,
  formatMonthDayJa,
  formatMonthDayWeek,
  isYearEndSeason,
  todayJst,
  weekdayJa,
} from "./date";

describe("todayJst", () => {
  it("UTC で前日の15時以降は、日本時間では翌日になる", () => {
    expect(todayJst(new Date("2026-10-06T14:59:59Z"))).toBe("2026-10-06");
    expect(todayJst(new Date("2026-10-06T15:00:00Z"))).toBe("2026-10-07");
  });

  it("年をまたぐ境界も日本時間で判定する", () => {
    expect(todayJst(new Date("2026-12-31T15:00:00Z"))).toBe("2027-01-01");
  });
});

describe("日付の計算と表示", () => {
  it("addDays は月末・年末をまたげる", () => {
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("daysBetween は b − a の日数を返す", () => {
    expect(daysBetween("2026-10-01", "2026-10-15")).toBe(14);
    expect(daysBetween("2026-10-15", "2026-10-01")).toBe(-14);
  });

  it("表示用の書式", () => {
    expect(formatMonthDay("2026-01-05")).toBe("1/5");
    expect(formatFullDate("2026-01-05")).toBe("2026年1月5日");
  });
});

describe("formatDateRange", () => {
  it("終了日があれば「開始〜終了」", () => {
    expect(formatDateRange("2026-10-01", "2026-11-30")).toBe("2026年10月1日〜2026年11月30日");
    expect(formatDateRange("2026-10-01", "2026-11-30", (d) => d)).toBe("2026-10-01〜2026-11-30");
  });

  it("終了日が未定（null）なら「会期未定（公式サイトで確認）」と出し、9999 などは出さない", () => {
    expect(formatDateRange("2026-07-02", null)).toBe("2026年7月2日〜 会期未定（公式サイトで確認）");
  });
});

describe("曜日と月日の表示", () => {
  it("曜日", () => {
    expect(weekdayJa("2026-10-07")).toBe("水");
    expect(weekdayJa("2026-10-25")).toBe("日");
  });
  it("月日の書式", () => {
    expect(formatMonthDayJa("2026-01-05")).toBe("1月5日");
    expect(formatMonthDayWeek("2026-10-25")).toBe("10月25日（日）");
    expect(formatDotDate("2026-10-05")).toBe("10.05");
  });
});

describe("isYearEndSeason（年末年始の休みを知らせる時期。D-066）", () => {
  it("12月21日から1月7日まで。年が変わっても同じ", () => {
    for (const year of [2026, 2027, 2031]) {
      expect(isYearEndSeason(`${year}-12-20`)).toBe(false);
      expect(isYearEndSeason(`${year}-12-21`)).toBe(true);
      expect(isYearEndSeason(`${year}-12-31`)).toBe(true);
      expect(isYearEndSeason(`${year + 1}-01-01`)).toBe(true);
      expect(isYearEndSeason(`${year + 1}-01-07`)).toBe(true);
      expect(isYearEndSeason(`${year + 1}-01-08`)).toBe(false);
      expect(isYearEndSeason(`${year}-07-01`)).toBe(false);
    }
  });

  it("日本時間の日付で切り替わる", () => {
    expect(isYearEndSeason(todayJst(new Date("2026-12-20T14:59:59Z")))).toBe(false);
    expect(isYearEndSeason(todayJst(new Date("2026-12-20T15:00:00Z")))).toBe(true);
    expect(isYearEndSeason(todayJst(new Date("2027-01-07T15:00:00Z")))).toBe(false);
  });
});
