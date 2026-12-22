import { describe, expect, it } from "vitest";
import { buildFeed, escapeXml, feedGuid, rfc822Jst } from "./feed";
import type { NewsItem } from "./news";

const site = new URL("https://example.com");
const item = (over: Partial<NewsItem["exhibition"]> = {}, rest: Partial<NewsItem> = {}): NewsItem => ({
  exhibition: {
    id: "2027-museum-a-ten",
    title: "名刀展",
    start_date: "2027-01-09",
    end_date: "2027-02-28",
    periods: [],
    confidence: "confirmed",
    added_at: "2026-12-21",
    venueName: "A館",
    area: "東京都台東区",
    exhibits: [],
    famousSwords: [],
    ...over,
  },
  status: "upcoming",
  swords: [],
  ...rest,
});

const unescapeXml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const field = (xml: string, name: string) => {
  const body = xml.slice(xml.indexOf("<item>"));
  return unescapeXml(new RegExp(`<${name}[^>]*>([^<]*)</${name}>`).exec(body)?.[1] ?? "（なし）");
};

describe("escapeXml", () => {
  it("特殊文字を実体参照にする。すでに実体参照に見える文字も、そのまま読めるようにする", () => {
    expect(escapeXml(`<a href="x">A & B's</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;A &amp; B&apos;s&lt;/a&gt;");
    expect(escapeXml("&amp;")).toBe("&amp;amp;");
    expect(escapeXml("]]>")).toBe("]]&gt;");
  });

  it("XML で使えない文字だけを除く", () => {
    expect(escapeXml("刀\u0000\u0008\u000b\u001f\ufffe剣\ud800")).toBe("刀剣");
    expect(escapeXml("行1\n行2\t𠮷")).toBe("行1\n行2\t𠮷");
  });
});

describe("rfc822Jst", () => {
  it("日本時間の0時として書く", () => {
    expect(rfc822Jst("2026-12-21")).toBe("Mon, 21 Dec 2026 00:00:00 +0900");
    expect(rfc822Jst("2027-01-03")).toBe("Sun, 03 Jan 2027 00:00:00 +0900");
    expect(new Date(rfc822Jst("2027-01-03")).toISOString()).toBe("2027-01-02T15:00:00.000Z");
  });
});

describe("buildFeed", () => {
  it("題名・絶対URL・guid・pubDate・説明を出す", () => {
    const xml = buildFeed([item({}, { swords: ["甲丸", "乙丸"] })], site);
    expect(field(xml, "title")).toBe("名刀展");
    expect(field(xml, "link")).toBe("https://example.com/exhibitions/2027-museum-a-ten");
    expect(xml).toContain('<guid isPermaLink="false">houken-token:exhibition:2027-museum-a-ten</guid>');
    expect(field(xml, "pubDate")).toBe("Mon, 21 Dec 2026 00:00:00 +0900");
    expect(field(xml, "description")).toBe(
      "会場：A館（東京都台東区）<br>会期：2027年1月9日（土）〜2月28日（日）<br>主な刀：甲丸、乙丸",
    );
    expect(xml).toContain('<atom:link href="https://example.com/feed.xml" rel="self" type="application/rss+xml"/>');
  });

  it("題名の特殊文字で XML が壊れない。説明は HTML としても壊れない", () => {
    const xml = buildFeed([item({ title: `<刀> & "剣"`, venueName: "A&B館" })], site);
    expect(xml).toContain("<title>&lt;刀&gt; &amp; &quot;剣&quot;</title>");
    expect(field(xml, "title")).toBe(`<刀> & "剣"`);
    expect(field(xml, "description")).toContain("会場：A&amp;B館（");
  });

  it("未確認のものと延期のものは、そのことを書く", () => {
    const text = field(buildFeed([item({ confidence: "unverified" }, { status: "postponed" })], site), "description");
    expect(text).toContain("※延期");
    expect(text).toContain("要確認：");
  });

  it("guid は、公開先・題名・会期が変わっても変わらない", () => {
    const a = field(buildFeed([item()], site), "guid");
    const b = field(buildFeed([item({ title: "改題", start_date: "2027-02-01" })], new URL("https://example.jp")), "guid");
    expect(a).toBe(feedGuid("2027-museum-a-ten"));
    expect(b).toBe(a);
  });

  it("公開先が未設定なら、展覧会のURLを入れない。0件でも出力できる", () => {
    const xml = buildFeed([item()], undefined);
    expect(xml).not.toContain("/exhibitions/");
    expect(xml).not.toContain("atom:link");
    expect(buildFeed([], site)).not.toContain("<item>");
  });
});
