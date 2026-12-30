import { describe, expect, it } from "vitest";
import { buildIssueBody, classify, collectLinks, summarize, type LinkResult } from "./links-lib.ts";

describe("collectLinks", () => {
  it("館のお知らせの出典も集める", () => {
    const links = collectLinks({
      "venues.json": [{ id: "v", notices: [{ sources: [{ url: "https://example.com/n" }] }] }],
    });
    expect(links[0].locations[0].field).toBe("notices[0].sources[0].url");
  });

  it("館の年末年始の休館の出典も集める", () => {
    const links = collectLinks({ "venues.json": [{ id: "v", closures: [{ source: { url: "https://example.com/c" } }] }] });
    expect(links[0].locations[0].field).toBe("closures[0].source.url");
  });

  it("館の実用情報（利用案内・アクセス・最寄り駅・撮影の出典）も集める", () => {
    const links = collectLinks({
      "venues.json": [
        {
          id: "v",
          guide_url: "https://example.com/1",
          access_url: "https://example.com/2",
          nearest_station: { text: "A駅", source: { url: "https://example.com/3" } },
          photography: { text: "可", source: { url: "https://example.com/4" } },
        },
      ],
    });
    expect(links.map((l) => l.locations[0].field)).toEqual([
      "guide_url",
      "access_url",
      "nearest_station.source.url",
      "photography.source.url",
    ]);
  });

  it("url と _url で終わる項目を集め、同じ URL はまとめる", () => {
    const links = collectLinks({
      "exhibitions.json": [
        {
          id: "ex-1",
          official_url: "https://a.example/ex",
          list_url: "https://a.example/list.pdf",
          sources: [
            { url: "https://a.example/ex", title: "t", retrieved_at: "2026-12-22" },
            { url: "https://b.example/s", title: "t", retrieved_at: "2026-12-22" },
          ],
          exhibits: [{ label: "https://not-a-url-field.example/" }],
        },
      ],
      "venues.json": [{ id: "v-1", official_url: "https://a.example/ex", sources: [] }],
    });
    expect(links.map((l) => l.url)).toEqual([
      "https://a.example/ex",
      "https://a.example/list.pdf",
      "https://b.example/s",
    ]);
    expect(links[0].locations).toEqual([
      { file: "exhibitions.json", id: "ex-1", field: "official_url" },
      { file: "exhibitions.json", id: "ex-1", field: "sources[0].url" },
      { file: "venues.json", id: "v-1", field: "official_url" },
    ]);
  });

  it("http(s) でない値は無視する", () => {
    expect(collectLinks({ "swords.json": [{ id: "s", official_image_url: "mailto:x@example.com" }] })).toEqual([]);
  });
});

describe("classify", () => {
  it("2xx・3xx は問題なし", () => {
    expect(classify({ status: 200 })).toBe("ok");
    expect(classify({ status: 301 })).toBe("ok");
  });
  it("404・410 とドメインが見つからないときは切れている", () => {
    expect(classify({ status: 404 })).toBe("broken");
    expect(classify({ status: 410 })).toBe("broken");
    expect(classify({ error: "ENOTFOUND" })).toBe("broken");
  });
  it("403・429・5xx・タイムアウトは一時的かもしれない扱い", () => {
    expect(classify({ status: 403 })).toBe("warning");
    expect(classify({ status: 429 })).toBe("warning");
    expect(classify({ status: 503 })).toBe("warning");
    expect(classify({ error: "timeout" })).toBe("warning");
  });
  it("robots.txt で禁止なら見送り", () => {
    expect(classify({ disallowed: true })).toBe("skipped");
  });
});

describe("buildIssueBody", () => {
  const results: LinkResult[] = [
    {
      url: "https://a.example/gone",
      locations: [{ file: "exhibitions.json", id: "ex-1", field: "sources[0].url" }],
      outcome: { status: 404 },
      status: "broken",
    },
    {
      url: "https://b.example/slow",
      locations: [{ file: "venues.json", id: "v-1", field: "official_url" }],
      outcome: { error: "timeout" },
      status: "warning",
    },
    { url: "https://c.example/", locations: [{ file: "venues.json", id: "v-2", field: "official_url" }], outcome: { status: 200 }, status: "ok" },
  ];

  it("切れたリンクと、書かれている場所を載せる", () => {
    const body = buildIssueBody(results, "2026-12-22");
    expect(body).toContain("確認 3件：問題なし 1 / **切れている 1** / 一時的かもしれない 1 / 見送り 0");
    expect(body).toContain("- https://a.example/gone — HTTP 404");
    expect(body).toContain("`data/exhibitions.json` の `ex-1`（sources[0].url）");
    expect(body).toContain("https://b.example/slow — timeout");
    expect(body).not.toContain("https://c.example/");
  });

  it("集計", () => {
    expect(summarize(results)).toEqual({ total: 3, ok: 1, broken: 1, warning: 1, skipped: 0 });
  });
});
