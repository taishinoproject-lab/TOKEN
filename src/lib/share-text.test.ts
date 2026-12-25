import { describe, expect, it } from "vitest";
import { exhibitionShareText, swordShareText, xPostUrl, type ExhibitionShareInput, type SwordShareExhibition } from "./share-text";

const ex = (over: Partial<SwordShareExhibition> = {}): SwordShareExhibition => ({
  id: "ex1",
  title: "名刀展",
  venueName: "北野天満宮",
  start_date: "2027-01-08",
  end_date: "2027-03-18",
  status: undefined,
  confidence: "confirmed",
  periods: [],
  exhibits: [{ sword_id: "onikirimaru" }],
  ...over,
});
const text = (exhibitions: SwordShareExhibition[], today: string, holder: string | null = "北野天満宮 蔵") =>
  swordShareText({ swordId: "onikirimaru", name: "鬼切丸", holder, exhibitions }, today);

describe("swordShareText", () => {
  it("展示中は、会場と最終日を書く（年が違えば年も付ける）", () => {
    expect(text([ex()], "2027-03-18")).toBe("鬼切丸は、北野天満宮で3月18日まで展示。");
    expect(text([ex({ start_date: "2026-12-01" })], "2026-12-22")).toBe("鬼切丸は、北野天満宮で2027年3月18日まで展示。");
  });

  it("前期だけの刀は、会期ではなく、その刀の展示の最終日を書く", () => {
    const periods = [
      { id: "前期", start_date: "2027-01-08", end_date: "2027-02-07" },
      { id: "後期", start_date: "2027-02-09", end_date: "2027-03-18" },
    ];
    const first = ex({ periods, exhibits: [{ sword_id: "onikirimaru", period_ids: ["前期"] }] });
    expect(text([first], "2027-02-01")).toBe("鬼切丸は、北野天満宮で2月7日まで展示。");
    expect(text([first], "2027-02-10")).toContain("展示の予定は載っていません");
    const second = ex({ periods, exhibits: [{ sword_id: "onikirimaru", period_ids: ["後期"] }] });
    expect(text([second], "2027-02-01")).toBe("鬼切丸は、北野天満宮で2月9日から展示予定。");
  });

  it("終了日が未定なら、日付を書かずに未定と書く", () => {
    expect(text([ex({ end_date: null })], "2027-02-01")).toBe(
      "鬼切丸は、北野天満宮で展示中。終了日は未定です。日程は公式サイトでご確認ください。",
    );
  });

  it("別名を添えた名前（D-065）では、所蔵のかっこを続けない", () => {
    const input = { swordId: "onikirimaru", name: "鬼切丸（髭切）", holder: "北野天満宮 蔵" };
    expect(swordShareText({ ...input, exhibitions: [ex()] }, "2027-01-08")).toBe("鬼切丸（髭切）は、北野天満宮で3月18日まで展示。");
    expect(swordShareText({ ...input, exhibitions: [] }, "2026-12-25")).toBe(
      "鬼切丸（髭切）。北野天満宮 蔵。展示の予定は載っていません（2026年12月25日の時点）。",
    );
  });

  it("開催前は「から展示予定」", () => {
    expect(text([ex()], "2026-12-22")).toBe("鬼切丸は、北野天満宮で2027年1月8日から展示予定。");
  });

  it("展示日が分からない出品は、展示中とも展示期間とも書かない", () => {
    const announced = ex({ exhibits: [{ sword_id: "onikirimaru", dates_unconfirmed: true }] });
    for (const today of ["2026-12-22", "2027-02-01"]) {
      expect(text([announced], today)).toBe(
        "鬼切丸は、北野天満宮の「名刀展」に出品予定（展示日は要確認）。公式サイトでご確認ください。",
      );
    }
  });

  it("予定なし・終了・中止では、予定が載っていないことを、いつの時点かと一緒に書く", () => {
    const none = "鬼切丸（北野天満宮 蔵）。展示の予定は載っていません（2027年4月1日の時点）。";
    expect(text([], "2027-04-01")).toBe(none);
    expect(text([ex()], "2027-04-01")).toBe(none);
    expect(text([ex({ status: "cancelled", end_date: "2027-05-01" })], "2027-04-01")).toBe(none);
    expect(text([], "2027-04-01", null)).toBe("鬼切丸。展示の予定は載っていません（2027年4月1日の時点）。");
  });

  it("未確認の展示情報には、公式サイトでの確認を促す", () => {
    expect(text([ex({ confidence: "unverified" })], "2027-02-01")).toBe(
      "鬼切丸は、北野天満宮で3月18日まで展示。日程は公式サイトでご確認ください。",
    );
  });
});

describe("exhibitionShareText", () => {
  const input: ExhibitionShareInput = {
    title: "名刀展",
    venueName: "北野天満宮",
    start_date: "2027-01-08",
    end_date: "2027-03-18",
    status: undefined,
    confidence: "confirmed",
  };

  it("開催中・開催予定・終了", () => {
    expect(exhibitionShareText(input, "2027-03-18")).toBe("「名刀展」は、北野天満宮で3月18日まで開催中。");
    expect(exhibitionShareText(input, "2026-12-22")).toBe("「名刀展」は、北野天満宮で2027年1月8日から3月18日まで開催予定。");
    expect(exhibitionShareText(input, "2027-03-19")).toBe("「名刀展」は、3月18日に会期を終了しました（会場：北野天満宮）。");
  });

  it("終了日が未定・中止・延期・未確認", () => {
    expect(exhibitionShareText({ ...input, end_date: null }, "2027-02-01")).toContain("開催中。終了日は未定です。");
    expect(exhibitionShareText({ ...input, end_date: null }, "2026-12-22")).toContain("2027年1月8日から開催予定。終了日は未定です。");
    expect(exhibitionShareText({ ...input, status: "cancelled" }, "2027-02-01")).toContain("中止になりました");
    expect(exhibitionShareText({ ...input, status: "postponed" }, "2027-02-01")).toContain("延期になりました");
    expect(exhibitionShareText({ ...input, confidence: "unverified" }, "2027-02-01")).toBe(
      "「名刀展」は、北野天満宮で3月18日まで開催中。日程は公式サイトでご確認ください。",
    );
  });

  it("かぎ括弧を含む題名は、二重に囲まない", () => {
    expect(exhibitionShareText({ ...input, title: "特別展「名刀」" }, "2027-02-01")).toMatch(/^特別展「名刀」は、/);
  });
});

describe("xPostUrl", () => {
  it("本文とURLをエンコードして渡す", () => {
    const url = new URL(xPostUrl("A&B「刀」", "https://example.com/swords/a?b=1"));
    expect(url.origin + url.pathname).toBe("https://x.com/intent/post");
    expect(url.searchParams.get("text")).toBe("A&B「刀」");
    expect(url.searchParams.get("url")).toBe("https://example.com/swords/a?b=1");
  });
});
