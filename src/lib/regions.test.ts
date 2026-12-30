import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PREFECTURES, REGIONS, findPrefecture, matchArea, matchPrefecture, prefectureOrder } from "./regions";

describe("regions", () => {
  it("47都道府県がそろい、名前と slug が重ならない", () => {
    expect(PREFECTURES).toHaveLength(47);
    expect(new Set(PREFECTURES.map((p) => p.name)).size).toBe(47);
    expect(new Set(PREFECTURES.map((p) => p.slug)).size).toBe(47);
  });

  it("どの都道府県も、8地方のどれかに属する", () => {
    const regions = new Set(REGIONS.map((r) => r.slug));
    expect(regions.size).toBe(8);
    for (const p of PREFECTURES) expect(regions.has(p.region)).toBe(true);
  });

  it("検索語が都道府県名と完全に一致したときだけ、都道府県とみなす", () => {
    const cases = { 京都: "京都府", 京都府: "京都府", 東京: "東京都", 東京都: "東京都", 福岡県: "福岡県", 大阪: "大阪府", 北海道: "北海道" };
    for (const [query, name] of Object.entries(cases)) expect(matchPrefecture(query)?.name, query).toBe(name);
    expect(matchPrefecture(" 福岡　県 ")?.name).toBe("福岡県");
    for (const query of ["", "福", "福岡一文字", "福岡市", "北海", "京", "県", "東京府"]) expect(matchPrefecture(query), query).toBeUndefined();
    // 省いた形どうしも重ならない
    for (const p of PREFECTURES) expect(matchPrefecture(p.name.replace(/[都府県]$/, ""))?.name).toBe(p.name);
  });

  it("検索で使う地方の呼び名（D-080）：完全に一致したときだけ。含める県は、すべて一覧にある", () => {
    expect(matchArea("関西")?.prefectures).toEqual(["滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県"]);
    expect(matchArea("近畿地方")?.prefectures).toHaveLength(7);
    expect(matchArea("九州")?.prefectures).not.toContain("沖縄県");
    expect(matchArea("東海")?.prefectures).toEqual(["岐阜県", "静岡県", "愛知県", "三重県"]);
    // 範囲のはっきりしないもの、国の名前とも読めるもの、銘の一部は、地方とみなさない
    for (const query of ["", "首都圏", "中国", "九州日向住国広作", "東", "京都"]) expect(matchArea(query), query).toBeUndefined();
    for (const name of ["東北", "関東", "中部", "北陸", "甲信越", "東海", "近畿", "関西", "中国地方", "四国", "九州", "九州・沖縄"]) {
      for (const p of matchArea(name)?.prefectures ?? ["なし"]) expect(findPrefecture(p), `${name} ${p}`).toBeDefined();
    }
  });

  it("都道府県コードの順に並べられる", () => {
    expect(prefectureOrder("北海道")).toBe(0);
    expect(prefectureOrder("東京都")).toBeLessThan(prefectureOrder("愛知県"));
    expect(prefectureOrder("存在しない県")).toBe(47);
  });

  it("data/venues.json の都道府県が、すべて一覧にある", () => {
    const venues = JSON.parse(readFileSync("data/venues.json", "utf-8")) as { id: string; prefecture: string }[];
    for (const v of venues) expect(findPrefecture(v.prefecture), v.id).toBeDefined();
  });
});
