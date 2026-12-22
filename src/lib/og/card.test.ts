import { describe, expect, it } from "vitest";
import type { Exhibition, Smith, Sword } from "../schema";
import {
  defaultDescription,
  exhibitionCard,
  holderLine,
  smithCard,
  swordCard,
  swordSmithLine,
  titleSize,
  type OgCard,
} from "./card";

const smiths: Smith[] = [
  { id: "sanjo-munechika", name: "三条宗近", reading: "さんじょうむねちか", aliases: [], sources: [], confidence: "confirmed" },
  { id: "sadamune", name: "貞宗", reading: "さだむね", aliases: [], sources: [], confidence: "confirmed" },
  {
    id: "fukuoka-ichimonji",
    kind: "school",
    name: "福岡一文字派",
    reading: "ふくおかいちもんじは",
    aliases: [],
    school: "福岡一文字派",
    province: "備前国",
    era: "鎌倉時代",
    sources: [],
    confidence: "unverified",
  },
];

const cardText = (card: OgCard) => [card.kicker, card.title, card.sub, ...card.lines].join("");

const baseSword: Sword = {
  id: "mikazuki-munechika",
  go: "三日月宗近",
  go_reading: "みかづきむねちか",
  aliases: [],
  blade_type: "太刀",
  mei: "三条",
  mei_kind: "銘",
  attributions: [{ smith_id: "sanjo-munechika", basis: "在銘" }],
  designation: "国宝",
  holder_text: "東京国立博物館",
  sources: [],
  confidence: "confirmed",
};

describe("holderLine", () => {
  it("所蔵者に「蔵」を付ける。すでに含むもの・不明は付けない", () => {
    expect(holderLine("東京国立博物館")).toBe("東京国立博物館 蔵");
    expect(holderLine("個人蔵（刀剣博物館寄託）")).toBe("個人蔵（刀剣博物館寄託）");
    expect(holderLine("不明")).toBeNull();
  });
});

describe("swordSmithLine", () => {
  it("在銘の刀匠には「作」を付け、指定を添える", () => {
    expect(swordSmithLine(baseSword, smiths)).toBe("三条宗近 作　国宝");
  });

  it("極めの刀匠には「作」を付けない。未指定は出さない", () => {
    expect(
      swordSmithLine({ attributions: [{ smith_id: "sadamune", basis: "極め" }], designation: "未指定" }, smiths),
    ).toBe("貞宗（極め）");
  });

  it("刀匠も指定もなければ null", () => {
    expect(swordSmithLine({ attributions: [], designation: "不明" }, smiths)).toBeNull();
  });
});

describe("swordCard", () => {
  it("号のある刀：号を大きく、下に種別＋銘", () => {
    expect(swordCard(baseSword, smiths)).toEqual({
      tone: "dark",
      kicker: null,
      title: "三日月宗近",
      sub: "太刀 銘 三条",
      lines: ["三条宗近 作　国宝", "東京国立博物館 蔵"],
      photo: null,
      unverified: false,
    });
  });

  it("号のない刀：種別＋銘を大きく出す", () => {
    const card = swordCard({ ...baseSword, go: null, go_reading: null }, smiths);
    expect(card).toMatchObject({ title: "太刀 銘 三条", sub: null });
  });

  it("写真のある刀：出典と、加工したことを書く", () => {
    const image = {
      file: "a.jpg",
      source_url: "https://example.com/",
      credit: "出典：ColBase（https://colbase.nich.go.jp/）",
      license: "x",
      license_url: "https://example.com/term",
      retrieved_at: "2026-12-22",
    };
    expect(swordCard({ ...baseSword, image }, smiths).photo).toEqual({
      file: "a.jpg",
      credit: "出典：ColBase（https://colbase.nich.go.jp/）を加工して作成",
    });
  });

  it("会期や展示の状態は入れない", () => {
    expect(cardText(swordCard(baseSword, smiths))).not.toMatch(/展示中|まで|会期/);
  });
});

describe("smithCard", () => {
  it("流派の登録は「流派」と出し、国・時代を添える。未確認なら要確認", () => {
    expect(smithCard(smiths[2])).toMatchObject({
      kicker: "流派",
      title: "福岡一文字派",
      sub: "ふくおかいちもんじは",
      lines: ["備前国", "鎌倉時代"],
      unverified: true,
    });
  });
});

describe("exhibitionCard", () => {
  const ex: Exhibition = {
    id: "2026-test",
    title: "東博コレクション展 刀剣",
    venue_id: "tnm",
    start_date: "2026-08-04",
    end_date: "2026-10-25",
    official_url: "https://example.com/",
    periods: [],
    exhibits: [
      { label: "a", sword_id: "a" },
      { label: "b", sword_id: "b" },
      { label: "b2", sword_id: "b" },
      { label: "c", sword_id: "c" },
      { label: "d", sword_id: "d" },
      { label: "e", sword_id: "e" },
    ],
    sources: [],
    verified_at: "2026-10-01",
    confidence: "confirmed",
  };
  const swords = [
    { id: "a", go: "三日月宗近" },
    { id: "b", go: "童子切安綱" },
    { id: "c", go: null },
    { id: "d", go: "大包平" },
    { id: "e", go: "厚藤四郎" },
  ];
  const venue = { name: "東京国立博物館", prefecture: "東京都", city: "台東区" };

  it("展覧会名と館、号のある出品を3振りまで出す。会期は入れない", () => {
    const card = exhibitionCard(ex, venue, swords);
    expect(card.title).toBe("東博コレクション展 刀剣");
    expect(card.lines).toEqual(["東京国立博物館（東京都台東区）", "出品　三日月宗近・童子切安綱・大包平 ほか"]);
    expect(cardText(card)).not.toMatch(/2026|10月/);
  });

  it("説明文の既定値", () => {
    expect(defaultDescription("exhibitions", exhibitionCard(ex, venue, swords))).toBe(
      "東博コレクション展 刀剣の会期と出品リスト。会場は東京国立博物館（東京都台東区）。",
    );
    expect(defaultDescription("smiths", smithCard(smiths[2]))).toBe(
      "流派 福岡一文字派（ふくおかいちもんじは）の作品と、その作が出品される展覧会。",
    );
    expect(defaultDescription("swords", swordCard(baseSword, smiths))).toBeNull();
  });
});

describe("titleSize", () => {
  const opts = { width: 1000, max: 120, min: 50 };

  it("短い見出しは最大の大きさ、少し長ければ1行に収まる大きさ", () => {
    expect(titleSize("三日月宗近", opts)).toBe(120);
    expect(titleSize("一二三四五六七八九十", opts)).toBe(100);
  });

  it("1行に収まらなければ、折り返す前提で小さくし、最小より小さくしない", () => {
    expect(titleSize("一".repeat(20), opts)).toBe(84);
    expect(titleSize("一".repeat(80), opts)).toBe(50);
  });
});
