import { describe, expect, it } from "vitest";
import { extractReferenceFacts, isReferenceUrl } from "./references-lib.ts";

const BUNKA = "https://online.bunka.go.jp/heritages/detail/1";
const TOKUGAWA = "https://www.tokugawa-art-museum.jp/collections/sample/";

const page = (facts: string, links = "") => `
<html><body><nav><p>作品一覧</p></nav>
<section><div><h2 class="g-h_el">概要</h2></div><div>${facts}</div></section>
<section><h2><button><span class="g-h_el">解説</span></button></h2>
<div id="description"><p>これは保存しない解説</p></div></section>
<section><div id="relevantLinks">${links}</div></section></body></html>`;

describe("extractReferenceFacts", () => {
  it("事実の行だけを取り出し、解説と説明文は残さない", () => {
    const text = extractReferenceFacts(
      BUNKA,
      page("<p>太刀〈銘見本／〉</p><p>鎬造、庵棟。刃文は直刃。</p><p>刃長70.0　反り2.0　（㎝）</p><p>重文指定年月日:19330123<BR/>国宝指定年月日:</p>"),
    );
    expect(text).toBe("太刀〈銘見本／〉\n刃長70.0 反り2.0 （㎝）\n重文指定年月日:19330123\n国宝指定年月日:\n");
  });

  it("所蔵館のページへのリンク（列品番号）を残す", () => {
    const text = extractReferenceFacts(
      BUNKA,
      page(
        "<p>刀（見本）</p>",
        '<a href="https://example.com/x">別のサイト</a><a href="https://colbase.nich.go.jp/collection_items/tnm/F-1?locale=ja"><span>東京国立博物館</span></a>',
      ),
    );
    expect(text).toBe(
      "刀（見本）\n所蔵館のウェブサイト: 東京国立博物館 https://colbase.nich.go.jp/collection_items/tnm/F-1?locale=ja\n",
    );
  });

  it("概要の欄がなければエラーにする", () => {
    expect(() => extractReferenceFacts(BUNKA, "<html><body><p>エラー</p></body></html>")).toThrow("概要");
  });

  it("徳川美術館の作品ページは、解説・英訳・コラボの案内を除いて、展示期間まで残す", () => {
    const html = `<html><body><p>これは保存しない解説です。</p><h2>概要</h2><dl><dt>作品名</dt><dd>刀　無銘 見本</dd><dd>"Katana" Long Sword.</dd>
      <dt>サイズ</dt><dd>刃長71.8cm 反り1.5cm</dd></dl><p>特別展</p><p>見本の展覧会</p>
      <p>作品展示期間：2027年4月17日（土） ～ 6月13日（日）</p><p>○○コラボ 特設サイト</p><a>Back</a><p>サイトマップを開く</p></body></html>`;
    expect(extractReferenceFacts(TOKUGAWA, html)).toBe(
      "作品名\n刀 無銘 見本\nサイズ\n刃長71.8cm 反り1.5cm\n特別展\n見本の展覧会\n作品展示期間：2027年4月17日（土） ～ 6月13日（日）\n",
    );
  });
});

describe("isReferenceUrl", () => {
  it("決めたサイトの、作品ごとのページだけを認める", () => {
    expect(isReferenceUrl(BUNKA)).toBe(true);
    expect(isReferenceUrl(TOKUGAWA)).toBe(true);
    expect(isReferenceUrl("https://online.bunka.go.jp/heritages/search/title:刀")).toBe(false);
    expect(isReferenceUrl("https://www.tokugawa-art-museum.jp/exhibitions/")).toBe(false);
    expect(isReferenceUrl("https://example.com/heritages/detail/1")).toBe(false);
  });
});
