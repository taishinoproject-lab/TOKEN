import { describe, expect, it } from "vitest";
import { areaFilterSearch, areaOptions, availableArea, inArea, parseAreaFilter } from "./area-filter";

describe("地方と都道府県の絞り込み（D-077、D-078）", () => {
  const options = areaOptions(["愛知県", "東京都", "長野県", "愛知県"]);

  it("北から順に並べて数える。0件の地方・県は出さない", () => {
    expect(options.map((o) => [o.region.slug, o.count, o.prefectures.map((p) => [p.prefecture.name, p.count])])).toEqual([
      ["kanto", 1, [["東京都", 1]]],
      ["chubu", 3, [["長野県", 1], ["愛知県", 2]]],
    ]);
  });
  it("0件の所が指定されていたら、選んでいないものとして扱う", () => {
    expect(availableArea(options, { region: "shikoku" })).toEqual({});
    expect(availableArea(options, { region: "chubu", prefecture: "gifu" })).toEqual({ region: "chubu" });
    expect(availableArea(options, { region: "chubu", prefecture: "nagano" })).toEqual({ region: "chubu", prefecture: "nagano" });
  });
  it("場所の分からないものは、絞り込んだときには出さない", () => {
    expect(inArea("長野県", { region: "chubu" })).toBe(true);
    expect(inArea("愛知県", { region: "chubu", prefecture: "nagano" })).toBe(false);
    expect(inArea(undefined, { region: "chubu" })).toBe(false);
    expect(inArea(undefined, {})).toBe(true);
  });
  it("県を選ぶと、地方も決まる。知らない値は無視する", () => {
    expect(parseAreaFilter("?pref=nagano")).toEqual({ region: "chubu", prefecture: "nagano" });
    expect(parseAreaFilter("?area=chubu")).toEqual({ region: "chubu" });
    expect(parseAreaFilter("?area=x&pref=y")).toEqual({});
  });
  it("書いた URL から、同じ絞り込みに戻る。ほかの項目は残す", () => {
    for (const filter of [{}, { region: "chubu" }, { region: "chubu", prefecture: "nagano" }]) {
      expect(parseAreaFilter(areaFilterSearch(filter, "?area=kanto"))).toEqual(filter);
    }
    expect(areaFilterSearch({}, "?pref=nagano&a=1")).toBe("?a=1");
  });
});
