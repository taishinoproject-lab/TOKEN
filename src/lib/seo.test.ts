import { describe, expect, it } from "vitest";
import type { Exhibition, Smith, Sword, Venue } from "./schema";
import { lastmodOf } from "./lastmod.mjs";
import { breadcrumbLd, distinctTitles, exhibitionLd, pageGraph, serializeJsonLd, smithLd, swordLd, swordTitles } from "./seo";

const site = new URL("https://token.example.jp");
const smiths: Smith[] = [
  { id: "a", name: "三条宗近", reading: "さんじょうむねちか", aliases: [], sources: [], confidence: "confirmed" },
  { id: "b", name: "貞宗", reading: "さだむね", aliases: [], sources: [], confidence: "confirmed" },
];
const sword: Sword = {
  id: "mikazuki-munechika",
  go: "三日月宗近",
  go_reading: "みかづきむねちか",
  aliases: [],
  blade_type: "太刀",
  mei: "三条",
  mei_kind: "銘",
  attributions: [{ smith_id: "a", basis: "在銘" }],
  designation: "国宝",
  holder_text: "東京国立博物館",
  blade_length_cm: 80,
  sources: [],
  confidence: "confirmed",
};
const venue: Venue = {
  id: "tnm",
  name: "東京国立博物館",
  short_name: "東博",
  prefecture: "東京都",
  city: "台東区",
  address: "東京都台東区上野公園13-9",
  lat: 35.7,
  lng: 139.7,
  official_url: "https://www.tnm.jp/",
  sources: [],
  verified_at: "2026-12-22",
  confidence: "confirmed",
};
const ex: Exhibition = {
  id: "e1",
  title: "刀剣展",
  venue_id: "tnm",
  start_date: "2026-12-01",
  end_date: "2027-01-10",
  official_url: "https://example.com/",
  periods: [],
  exhibits: [{ label: "x", sword_id: "mikazuki-munechika" }],
  sources: [],
  verified_at: "2026-12-22",
  confidence: "confirmed",
};

describe("serializeJsonLd", () => {
  it("script の中で閉じタグにならない", () => {
    expect(serializeJsonLd({ name: "</script>" })).not.toContain("</script>");
  });
});

describe("distinctTitles", () => {
  it("重なった名前だけに、区別がつくまで言葉を足す", () => {
    const t = distinctTitles([
      { id: "1", name: "甲", details: ["東博"] },
      { id: "2", name: "乙", details: ["文化庁", "国宝"] },
      { id: "3", name: "乙", details: ["文化庁", "重要文化財"] },
    ]);
    expect([...t.values()]).toEqual(["甲", "乙（文化庁・国宝）", "乙（文化庁・重要文化財）"]);
  });
});

describe("swordTitles", () => {
  it("よく知られた別名（known_as、D-065）があれば添える。ほかの別名は添えない", () => {
    const known = { ...sword, id: "x", go: "鬼切丸", aliases: ["髭切", "鬼切"], known_as: "髭切" };
    expect([...swordTitles([sword, known], smiths).values()]).toEqual(["三日月宗近", "鬼切丸（髭切）"]);
  });
});

describe("exhibitionLd", () => {
  it("会期、会場、出品を入れる", () => {
    expect(exhibitionLd(ex, venue, [sword], [], site)).toMatchObject({
      "@type": "ExhibitionEvent",
      startDate: "2026-12-01",
      endDate: "2027-01-10",
      eventStatus: "https://schema.org/EventScheduled",
      location: { name: "東京国立博物館", address: { streetAddress: "上野公園13-9" } },
      workFeatured: [{ name: "三日月宗近" }],
    });
  });
  it("終了日が未定なら endDate を書かない。中止は中止と書く", () => {
    expect(exhibitionLd({ ...ex, end_date: null }, venue, [], [], site)).not.toHaveProperty("endDate");
    expect(exhibitionLd({ ...ex, status: "cancelled" }, venue, [], [], site)?.eventStatus).toBe("https://schema.org/EventCancelled");
  });
  it("未確認の展覧会と常設展示は入れない", () => {
    expect(exhibitionLd({ ...ex, confidence: "unverified" }, venue, [], [], site)).toBeNull();
    expect(exhibitionLd({ ...ex, permanent: true, end_date: null }, venue, [], [], site)).toBeNull();
  });
});

describe("swordLd", () => {
  const ld = (s: Sword) => swordLd({ sword: s, smiths, events: [], photo: null, site });
  it("在銘の刀匠だけを作者にする", () => {
    expect(ld(sword).creator).toMatchObject([{ name: "三条宗近" }]);
    expect(ld({ ...sword, attributions: [{ smith_id: "b", basis: "極め" }] })).not.toHaveProperty("creator");
  });
  it("未確認の刀は、名前だけにする", () => {
    const u = ld({ ...sword, confidence: "unverified" });
    for (const key of ["creator", "size", "description"]) expect(u).not.toHaveProperty(key);
  });
});

describe("smithLd / breadcrumbLd / pageGraph", () => {
  it("流派は人として書かない", () => {
    expect(smithLd({ ...smiths[0], kind: "school" }, site)).toBeNull();
  });
  it("パンくずの最後は、そのページの URL", () => {
    const items = breadcrumbLd([{ label: "トップ", href: "/" }, { label: "地図" }], "/map", site).itemListElement;
    expect(items).toMatchObject([{ position: 1, item: "https://token.example.jp/" }, { position: 2, item: "https://token.example.jp/map" }]);
  });
  it("主題があれば、ページと結び付ける", () => {
    const g = pageGraph({ site, path: "/x", name: "x", description: "", image: "", type: "WebPage", hasBreadcrumb: true, entities: [{ "@id": "y" }] });
    expect((g["@graph"] as object[])[1]).toMatchObject({ mainEntity: { "@id": "y" } });
  });
});

describe("lastmodOf", () => {
  it("データのあるページは日付、ないページは undefined", () => {
    expect(lastmodOf("/swords/mikazuki-munechika/")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(lastmodOf("/privacy")).toBeUndefined();
  });
});
