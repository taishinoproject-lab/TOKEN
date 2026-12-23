import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { NewsExhibition } from "../../lib/news";
import { NewsPageView } from "./NewsList";

const news = (id: string, over: Partial<NewsExhibition> = {}): NewsExhibition => ({
  id,
  title: `${id}展`,
  start_date: "2026-12-01",
  end_date: "2026-12-27",
  periods: [],
  confidence: "confirmed",
  added_at: "2026-12-21",
  venueName: "A館",
  area: "東京都台東区",
  exhibits: [{ sword_id: "s" }],
  famousSwords: [{ id: "s", name: "見本丸" }],
  ...over,
});
const page = (list: NewsExhibition[], today: string) => renderToStaticMarkup(<NewsPageView exhibitions={list} today={today} />);

describe("NewsPageView（/news の一覧）", () => {
  it("載せた日の見出しの下に、展覧会名・館・都道府県・会期・状態・刀を出す", () => {
    const out = page([news("a"), news("b", { added_at: "2026-12-18", confidence: "unverified" })], "2026-12-22");
    expect(out.indexOf("2026年12月21日")).toBeLessThan(out.indexOf("2026年12月18日"));
    expect(out).toContain('href="/exhibitions/a"');
    expect(out).toContain("A館　東京都台東区");
    expect(out).toContain("2026年12月1日（火）〜12月27日（日）");
    expect(out).toContain("開催中");
    expect(out).toContain("会える有名な刀：見本丸");
    expect(out.match(/要確認/g)).toHaveLength(1);
  });

  it("開催予定は開始日を「から」で出す", () => {
    const out = page([news("a")], "2026-11-30");
    expect(out).toContain("開催予定");
    expect(out).toContain("12.01");
    expect(out).toContain("から");
  });

  it("新着がなければ、展覧会の一覧を案内する", () => {
    expect(page([news("a")], "2026-12-28")).toContain('href="/exhibitions"');
  });
});
