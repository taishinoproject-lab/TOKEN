import { describe, expect, it } from "vitest";
import { catalogNumber, hasDesignationMark, isLegacyPlaceholderSource, latestRetrievedAt, meiText, shortDateRange, sourceEntries, sourceNumbers, uniqueSources, venueWithPrefecture } from "./ui-format";

describe("ui-format", () => {
  it("目録の番号を2桁にそろえる", () => {
    expect(catalogNumber(0)).toBe("01");
    expect(catalogNumber(11)).toBe("12");
    expect(catalogNumber(99)).toBe("100");
  });

  it("館名に都道府県名を添える。分からなければ館名だけ", () => {
    expect(venueWithPrefecture("徳川美術館", "愛知県")).toBe("徳川美術館（愛知県）");
    expect(venueWithPrefecture("徳川美術館")).toBe("徳川美術館");
  });

  it("未指定・不明には指定の印を出さない", () => {
    expect(hasDesignationMark("国宝")).toBe(true);
    expect(hasDesignationMark("未指定")).toBe(false);
    expect(hasDesignationMark("不明")).toBe(false);
    expect(hasDesignationMark(null)).toBe(false);
  });

  it("銘の種類が「銘」なら銘文だけ、それ以外は前に付ける", () => {
    expect(meiText({ mei: "三条", mei_kind: "銘" })).toBe("三条");
    expect(meiText({ mei: "正宗磨上／本阿弥（花押）", mei_kind: "金象嵌銘" })).toBe("金象嵌銘 正宗磨上／本阿弥（花押）");
    expect(meiText({ mei: "無銘", mei_kind: "無銘" })).toBe("無銘");
    expect(meiText({ mei: "安綱" })).toBe("安綱");
  });

  it("出典の取得日のいちばん新しい日", () => {
    expect(latestRetrievedAt([{ retrieved_at: "2026-10-01" }, { retrieved_at: "2026-10-07" }, { retrieved_at: "2026-09-30" }])).toBe(
      "2026-10-07",
    );
    expect(latestRetrievedAt([])).toBeUndefined();
  });

  it("同じURLと名前の出典を1つにまとめ、新しい取得日を残す", () => {
    const result = uniqueSources([
      { url: "https://a.example/", title: "A", retrieved_at: "2026-10-01" },
      { url: "https://b.example/", retrieved_at: "2026-10-01" },
      { url: "https://a.example/", title: "A", retrieved_at: "2026-10-07" },
      { url: "https://a.example/", title: "別名", retrieved_at: "2026-10-01" },
    ]);
    expect(result).toEqual([
      { url: "https://a.example/", title: "A", retrieved_at: "2026-10-07" },
      { url: "https://b.example/", retrieved_at: "2026-10-01" },
      { url: "https://a.example/", title: "別名", retrieved_at: "2026-10-01" },
    ]);
  });
});

describe("isLegacyPlaceholderSource", () => {
  it("旧データ由来の仮の題名の出典だけを対象にする", () => {
    expect(isLegacyPlaceholderSource({ title: "旧データ（src/data）に記載のURL。内容は今回未確認" })).toBe(true);
    expect(isLegacyPlaceholderSource({ title: "旧データ（legacy/src/data/swords.ts の sword_19）で designation が「特別重要刀剣」。" })).toBe(true);
    expect(isLegacyPlaceholderSource({ title: "東京国立博物館 展示情報" })).toBe(false);
    expect(isLegacyPlaceholderSource({})).toBe(false);
  });
});

describe("sourceNumbers（D-051）", () => {
  it("出典の欄と同じ番号を、小さい順に返す（仮の出典と重複は数えない）", () => {
    const sources = [
      { url: "https://old.example/", title: "旧データ（src/data）に記載のURL。内容は今回未確認", retrieved_at: "2026-10-07" },
      { url: "https://a.example/", title: "A", retrieved_at: "2026-10-07" },
      { url: "https://a.example/", title: "A", retrieved_at: "2026-10-01" },
      { url: "https://b.example/", title: "B", retrieved_at: "2026-10-07" },
    ];
    expect(sourceNumbers(sources, ["https://b.example/", "https://a.example/"])).toEqual([1, 2]);
    expect(sourceNumbers(sources, ["https://old.example/"])).toEqual([]);
  });
});

describe("shortDateRange（ボタンの中の期間）", () => {
  it("今日と同じ年は書かず、終わりの年は始まりと違うときだけ書く", () => {
    expect(shortDateRange("2026-10-20", "2026-12-27", "2026-12-23")).toBe("10月20日〜12月27日");
    expect(shortDateRange("2027-01-05", "2027-02-28", "2026-12-23")).toBe("2027年1月5日〜2月28日");
    expect(shortDateRange("2026-12-20", "2027-02-03", "2026-12-23")).toBe("12月20日〜2027年2月3日");
    expect(shortDateRange("2026-12-20", "2027-02-03", "2027-01-10")).toBe("2026年12月20日〜2027年2月3日");
  });

  it("終了日が未定なら、そう書く（D-012）", () => {
    expect(shortDateRange("2027-01-05", null, "2026-12-23")).toBe("2027年1月5日〜 会期未定（公式サイトで確認）");
  });
});

describe("sourceEntries（出典の欄の1行ずつ）", () => {
  const guide = { url: "https://m.example/guide", title: "解説", retrieved_at: "2026-11-16" };
  const list = { url: "https://m.example/list", title: "展示予定", retrieved_at: "2026-11-16" };
  const sword = { sharedLabel: "刀の情報", confidence: "confirmed" as const, sources: [{ url: "https://old.example/", title: "旧データ（src/data）に記載のURL。内容は今回未確認", retrieved_at: "2026-10-07" }, { url: "https://a.example/", title: "A", retrieved_at: "2026-10-07" }, guide] };
  const period = (target: string, sources = [list, guide]) => ({ label: "展示情報", target, confidence: "confirmed" as const, sources });

  it("期ごとに繰り返す同じ出典を1つにまとめ、どの情報の出典かを残す", () => {
    expect(sourceEntries([sword, period("第Ⅱ期"), period("第Ⅲ期")]).map((e) => [e.source.title, e.label])).toEqual([
      ["A", undefined],
      ["解説", "刀の情報、展示情報（第Ⅱ期、第Ⅲ期）"],
      ["展示予定", "展示情報（第Ⅱ期、第Ⅲ期）"],
    ]);
  });

  it("先頭の対象の番号は、本文の中の番号（sourceNumbers）と同じ", () => {
    const entries = sourceEntries([sword, period("第Ⅱ期"), period("第Ⅲ期")]);
    for (const url of ["https://a.example/", guide.url]) {
      expect(sourceNumbers(sword.sources, [url])).toEqual([entries.findIndex((e) => e.source.url === url) + 1]);
    }
  });

  it("取得日が違えば新しいほうにする。題名が違えばまとめない", () => {
    const newer = { ...guide, retrieved_at: "2026-12-22" };
    expect(sourceEntries([sword, period("第Ⅱ期", [newer])])[1].source.retrieved_at).toBe("2026-12-22");
    expect(sourceEntries([sword, period("第Ⅱ期", [{ ...guide, title: "別の題名" }])])).toHaveLength(3);
  });

  it("未確認の情報の出典は、確認済みのものとまとめない", () => {
    const entries = sourceEntries([sword, { ...period("第Ⅱ期", [guide]), confidence: "unverified" }]);
    expect(entries.map((e) => [e.source.title, e.label, e.unverified])).toEqual([
      ["A", undefined, false],
      ["解説", undefined, false],
      ["解説", "展示情報（第Ⅱ期）", true],
    ]);
  });
});
