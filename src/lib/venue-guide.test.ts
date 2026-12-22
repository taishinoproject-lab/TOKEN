import { describe, expect, it } from "vitest";
import { venueGuideView } from "./venue-guide";

const source = (url: string, retrieved_at: string) => ({ url, title: "館の案内", retrieved_at });

describe("venueGuideView（館の「行く前に」の欄）", () => {
  it("実用情報が1つもなければ null", () => {
    expect(venueGuideView({ verified_at: "2026-12-01" })).toBeNull();
  });

  it("利用案内とアクセスが同じページなら、ボタンを1つにまとめる", () => {
    const url = "https://example.com/guide";
    expect(venueGuideView({ guide_url: url, access_url: url, verified_at: "2026-12-01" })?.links).toEqual([
      { href: url, label: "利用案内・アクセス" },
    ]);
    expect(
      venueGuideView({ guide_url: url, access_url: "https://example.com/access", verified_at: "2026-12-01" })?.links,
    ).toHaveLength(2);
  });

  it("最終確認日は出典を見た日のうち新しいもの。出典がなければ館の最終確認日", () => {
    const view = venueGuideView({
      nearest_station: { text: "A駅から徒歩5分", source: source("https://example.com/a", "2026-12-20") },
      photography: { text: "撮影できます。", source: source("https://example.com/b", "2026-12-22") },
      verified_at: "2026-12-01",
    });
    expect(view?.checkedAt).toBe("2026-12-22");
    expect(view?.sources).toHaveLength(2);
    expect(venueGuideView({ guide_url: "https://example.com/g", verified_at: "2026-12-01" })?.checkedAt).toBe("2026-12-01");
  });

  it("同じページの出典は1つにまとめる", () => {
    const s = source("https://example.com/a", "2026-12-22");
    const view = venueGuideView({
      nearest_station: { text: "A駅", source: s },
      photography: { text: "撮影できます。", source: s },
      verified_at: "2026-12-01",
    });
    expect(view?.sources).toHaveLength(1);
  });
});
