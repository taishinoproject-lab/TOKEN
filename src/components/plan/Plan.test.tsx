import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { planResult, type PlanCondition, type PlanIndex } from "../../lib/plan";
import PlanForm from "./PlanForm";
import PlanResults from "./PlanResults";

const today = "2026-12-22";
const index: PlanIndex = {
  venues: [{ id: "v", name: "見本美術館", prefecture: "東京都", city: "台東区", official_url: "https://example.com/v" }],
  prefectures: ["東京都", "群馬県"],
  exhibitions: [
    {
      id: "x",
      title: "名刀展",
      venue_id: "v",
      start_date: "2026-12-01",
      end_date: "2027-01-31",
      periods: [{ id: "前期", start_date: "2026-12-01", end_date: "2027-01-10" }],
      exhibits: [{ sword_id: "a", period_ids: ["前期"] }, { sword_id: "b", dates_unconfirmed: true }],
      official_url: "https://example.com/x",
      verified_at: "2026-12-20",
    },
  ],
  swords: [
    { id: "a", heading: "甲丸", subtitle: "太刀 銘 甲" },
    { id: "b", heading: "乙丸", subtitle: "刀 無銘" },
  ],
};
const render = (condition: PlanCondition, oshi: string[] = []) =>
  renderToStaticMarkup(<PlanResults result={planResult(index, condition, oshi)} trip={condition.trip} today={today} />);

describe("PlanResults", () => {
  it("館・展覧会・会える刀と、展示日の分からない刀を分けて出す", () => {
    const out = render({ trip: { from: "2027-01-09", to: "2027-01-12" }, areas: [] }, ["a"]);
    expect(out).toContain('href="/venues/v#h-map"');
    expect(out).toContain('href="https://example.com/x"');
    expect(out).toContain("推しの刀に会えます");
    expect(out).toContain("1月10日（日）まで");
    expect(out).toContain("期間中ずっと");
    expect(out.indexOf("甲丸")).toBeLessThan(out.indexOf("出品予定・展示日は要確認"));
    expect(out.indexOf("出品予定・展示日は要確認")).toBeLessThan(out.indexOf("乙丸"));
    expect(out).toContain("休館日は公式サイトで確認してください");
    expect(out).toContain("最終確認日：2026年12月20日");
  });

  it("合う展覧会がなければ、その旨を出す", () => {
    expect(render({ trip: { from: "2027-03-01", to: "2027-03-01" }, areas: [] })).toContain("この条件に合う展覧会は登録されていません");
  });
});

describe("PlanForm", () => {
  const form = (areas: string[]) =>
    renderToStaticMarkup(
      <PlanForm condition={{ trip: { from: today, to: today }, areas }} today={today} prefectures={index.prefectures} onChange={() => {}} />,
    );

  it("過去の日付は選べない", () => {
    expect(form([])).toContain(`min="${today}"`);
  });

  it("選んだ地方の中の、館がある都道府県だけを出す。館のない地方はその旨を出す", () => {
    const out = form(["kanto", "hokkaido"]);
    expect(out).toContain("群馬県");
    expect(out).not.toContain("埼玉県");
    expect(out).toContain("北海道地方には、このサイトに載っている館がまだありません");
  });
});
