// 月・地方・指定・まとまりの呼び名と、2語以上の検索（data-model.md §10.9、D-080）。
// 前半は架空のデータ、後半は実際のデータで確かめる（展示の予定は変わるので、日付で変わる件数は書かない）。
import { describe, expect, it } from "vitest";
import exhibitionsData from "../../data/exhibitions.json";
import lostData from "../../data/lost-swords.json";
import smithsData from "../../data/smiths.json";
import groupsData from "../../data/sword-groups.json";
import swordsData from "../../data/swords.json";
import venuesData from "../../data/venues.json";
import type { Exhibition, LostSword, Smith, Sword, SwordGroup, Venue } from "./schema";
import { buildSearchIndex, searchIndex } from "./search";
import { toSearchDisplay } from "./search-display";
import { exampleMonth, groupMembers, matchDesignation, matchGroup, matchMonth, pickShown, searchOneWord, searchWords } from "./search-words";

const TODAY = "2026-12-30";
const source = { url: "https://example.com/", title: "架空の目録", retrieved_at: TODAY };

const sword = (id: string, go: string | null, over: Partial<Sword> = {}): Sword => ({
  id, go, go_reading: null, aliases: [], blade_type: "太刀", mei: "甲", mei_kind: "銘", attributions: [], designation: "未指定", holder_text: "個人蔵", sources: [source], confidence: "confirmed", ...over,
});
const swords = [
  sword("now", "架空丸", { designation: "国宝" }),
  sword("first", "前期丸", { designation: "重要文化財", attributions: [{ smith_id: "maker", basis: "在銘" }] }),
  sword("second", "後期丸", { blade_type: "短刀", designation: "国宝" }),
  sword("closed", "休館丸", { blade_type: "脇指" }),
  sword("unknown", "未定丸", { blade_type: "短刀" }),
  sword("always", "常設丸", { blade_type: "大太刀" }),
  sword("held", "所蔵丸", { holder_text: "架空神社（みやこ美術館に寄託）", attributions: [{ smith_id: "maker", basis: "極め" }] }),
  sword("none", "予定なし丸", { designation: "御物" }),
];
const smiths = [{ id: "maker", name: "架空国", reading: "かくうくに", aliases: [], sources: [source], confidence: "confirmed" }] as Smith[];
const closure = { start_date: "2026-12-28", end_date: "2027-01-05", source };
const venues = [
  { id: "kyoto", name: "みやこ美術館", short_name: "みや美", prefecture: "京都府" },
  { id: "nara", name: "なら博物館", short_name: "なら博", prefecture: "奈良県" },
  { id: "tokyo", name: "えど博物館", short_name: "えど博", prefecture: "東京都", closures: [closure] },
] as Venue[];
const show = (id: string, venue_id: string, start_date: string, end_date: string | null, sword_ids: string[], over: object = {}) =>
  ({ id, venue_id, start_date, end_date, periods: [], confidence: "confirmed", exhibits: sword_ids.map((sword_id) => ({ label: sword_id, sword_id })), ...over }) as unknown as Exhibition;
const exhibitions = [
  show("a", "nara", "2026-12-01", "2027-01-20", ["now"]),
  show("b", "kyoto", "2027-01-08", "2027-03-20", [], {
    periods: [
      { id: "前期", start_date: "2027-01-08", end_date: "2027-02-14" },
      { id: "後期", start_date: "2027-02-16", end_date: "2027-03-20" },
    ],
    exhibits: [
      { label: "f", sword_id: "first", period_ids: ["前期"] },
      { label: "s", sword_id: "second", period_ids: ["後期"] },
    ],
  }),
  show("c", "tokyo", "2026-12-01", "2027-01-31", ["closed"]),
  show("d", "kyoto", "2027-01-08", "2027-03-20", [], { exhibits: [{ label: "u", sword_id: "unknown", dates_unconfirmed: true }] }),
  show("e", "nara", "2026-12-01", null, ["always"], { permanent: true }),
];
const lost = [{ id: "gone", name: "焼失丸", reading: null, aliases: [], state: "失われた", text: "焼けた。", sources: [source] }] as LostSword[];
const groups = [{ id: "g", name: "架空三剣", reading: "かくうさんけん", aliases: [], text: "名刀。", sword_ids: ["now", "none"], lost_sword_ids: ["gone"], sources: [source] }] as SwordGroup[];
const index = buildSearchIndex(swords, smiths, toSearchDisplay(exhibitions, venues, TODAY), lost, groups);

const one = (query: string, today = TODAY) => searchOneWord(index, query, today);
const words = (query: string, today = TODAY) => searchWords(index, query, today);
const ids = (r: { swords: { hit: { sword: { id: string } } }[] } | null) => r?.swords.map((s) => s.hit.sword.id);

describe("月で探す", () => {
  it("年がなければ、今日を含む、いちばん近いその月。全角・年つき・かなも読む", () => {
    expect(matchMonth("1月", TODAY)).toMatchObject({ year: 2027, month: 1 });
    expect(matchMonth("１２月", TODAY)).toMatchObject({ year: 2026, month: 12 });
    expect(matchMonth("３月", "2027-04-20")).toMatchObject({ year: 2028, month: 3 });
    expect(matchMonth("4月", "2027-04-20")).toMatchObject({ year: 2027, month: 4 });
    expect(matchMonth("2027年 3月", TODAY)).toMatchObject({ year: 2027, month: 3, yearGiven: true });
    expect(matchMonth("3がつ", TODAY)).toMatchObject({ month: 3 });
    for (const query of ["", "0月", "13月", "三日月", "1月3日", "1"]) expect(matchMonth(query, TODAY), query).toBeNull();
  });

  it("その月に1日でも会える刀。前期・後期は、その刀の展示期間で判定する。常設展示は最後", () => {
    expect(ids(one("1月"))).toEqual(["now", "closed", "first", "always"]);
    expect(ids(one("2月"))).toEqual(["first", "second", "always"]);
    expect(ids(one("3月"))).toEqual(["second", "always"]);
  });

  it("見出し：年を書いたときと、半年より先の月には、年を付ける", () => {
    expect(one("1月")?.title).toBe("1月に会える刀");
    expect(one("2027年1月")?.title).toBe("2027年1月に会える刀");
    expect(one("3月", "2027-04-20")?.title).toBe("2028年3月に会える刀");
  });

  it("展示日の分からない刀は数えず、入れなかった数だけを返す", () => {
    expect(one("1月")?.unconfirmed).toBe(1);
    expect(one("12月")?.unconfirmed).toBe(0);
  });

  it("その月の残りがすべて年末年始の休館（D-079）なら、会える刀に入れない", () => {
    expect(ids(one("12月"))).toEqual(["now", "always"]);
  });

  it("これから始まる刀には、始まりと終わりの日を出す", () => {
    expect(one("3月")?.swords[0].line).toMatchObject({ lead: "2月16日（火）から", tail: "3月20日（土）まで" });
    expect(one("1月")?.swords[0].line).toMatchObject({ lead: "いま会えます", tail: "1月20日（水）まで" });
  });

  it("過ぎた月は、過ぎたと分かるようにする", () => {
    expect(one("2026年11月")).toMatchObject({ past: true, swords: [] });
    expect(one("12月")?.past).toBe(false);
  });

  it("入力例の月は、月末が近ければ次の月", () => {
    expect([exampleMonth("2026-12-30"), exampleMonth("2027-04-20"), exampleMonth("2027-04-21")]).toEqual(["1月", "4月", "5月"]);
  });
});

describe("出しきれないとき", () => {
  it("予定のある刀を先に、その中では有名な刀を先に選ぶ。並びは変えない", () => {
    const row = (id: string, kind: "on_display" | "none", famous?: true) => ({
      sword: { ...index.swords[0], id, ...(famous ? { famous } : {}) },
      line: { kind, lead: "", venue: null, tail: null, unverified: false },
    });
    const rows = [row("a", "on_display"), row("b", "on_display"), row("c", "on_display", true), row("d", "none"), row("e", "none", true)];
    const picked = (limit: number) => pickShown(rows, limit).map((r) => r.sword.id).join("");
    expect([picked(1), picked(2), picked(4), picked(5)]).toEqual(["c", "ac", "abce", "abcde"]);
  });
});

describe("指定で探す", () => {
  it("略した名前・かなでも同じ指定になる。会える刀を先に出す", () => {
    expect(matchDesignation("重文")).toBe("重要文化財");
    expect(matchDesignation("こくほう")).toBe("国宝");
    expect(matchDesignation("国宝展")).toBeUndefined();
    expect(one("国宝")).toMatchObject({ title: "国宝", catalog: true });
    expect(ids(one("国宝"))).toEqual(["now", "second"]);
    expect(one("御物")).toMatchObject({ title: "御物", catalog: false });
  });
});

describe("2語以上で絞り込む", () => {
  it("場所・月・種別・指定・名前の、すべてに当てはまる刀。全角の空白でも、順番が逆でも同じ", () => {
    expect(words("京都 1月")).toMatchObject({ title: "京都府で1月に会える刀", place: "prefecture", unconfirmed: 1 });
    expect(ids(words("京都 1月"))).toEqual(["first"]);
    expect(ids(words("2月　京都"))).toEqual(["first", "second"]);
    expect(ids(words("関西 1月"))).toEqual(["now", "first", "always"]);
    expect(ids(words("短刀 国宝"))).toEqual(["second"]);
    expect(words("短刀 国宝")?.title).toBe("短刀・国宝");
    expect(ids(words("架空国 1月"))).toEqual(["first"]);
    expect(ids(words("脇差 1月"))).toEqual(["closed"]);
  });

  it("館の名前との組み合わせでは、会える刀のあとに、所蔵（寄託を含む）の刀も出す。月も書けば、会える刀だけ", () => {
    expect(ids(words("架空国 みやこ美術館"))).toEqual(["first", "held"]);
    expect(ids(words("架空国 みや美 1月"))).toEqual(["first"]);
  });

  it("どちらの名前にも当てはまる刀がなければ、それぞれの刀を書いた順に並べる。失われた刀は、答えとして返す", () => {
    expect(ids(words("予定なし丸 架空丸"))).toEqual(["none", "now"]);
    expect(words("焼失丸 架空丸")?.lost.map((l) => l.lost.id)).toEqual(["gone"]);
    expect(ids(words("焼失丸 架空丸"))).toEqual(["now"]);
  });

  it("両立しない同じ種類の条件は、どれかに当てはまるもの", () => {
    expect(ids(words("京都 奈良"))).toEqual(["now", "always", "first", "second", "unknown"]);
    expect(ids(words("国宝 御物"))).toEqual(["now", "second", "none"]);
  });

  it("当てはまる刀がなければ空。1語でも分からなければ null。1語・空白だけでも null", () => {
    expect(words("東京 3月")).toMatchObject({ empty: true, title: "東京都で3月に会える刀" });
    expect(words("京都 存在しない語")).toBeNull();
    expect(words("京都 ")).toBeNull();
    expect(words("　")).toBeNull();
  });

  it("分けて書いた名前・月は、1語にまとめる", () => {
    expect(ids(words("架空 国 国宝"))).toEqual([]);
    expect(words("2027年 1月 京都")?.title).toBe("京都府で2027年1月に会える刀");
    expect(ids(words("架空 三剣 国宝"))).toEqual(["now"]);
  });
});

describe("まとまりの呼び名で探す", () => {
  it("名前・読み。途中まででも、1つに決まれば返す", () => {
    expect(matchGroup(index.groups, "架空三剣")?.id).toBe("g");
    expect(matchGroup(index.groups, "カクウサンケン")?.id).toBe("g");
    expect(matchGroup(index.groups, "三剣")).toBeUndefined();
    expect(matchGroup(index.groups, "三剣", true)?.id).toBe("g");
    expect(matchGroup(index.groups, "", true)).toBeUndefined();
  });

  it("入る刀を、会えるかどうかを添えて返す。失われた刀は分ける", () => {
    const members = groupMembers(index, index.groups[0], TODAY);
    expect(members.swords.map((s) => [s.hit.sword.id, s.line.kind])).toEqual([["now", "on_display"], ["none", "none"]]);
    expect(members.lost.map((l) => l.id)).toEqual(["gone"]);
  });
});

describe("公開データで", () => {
  const real = buildSearchIndex(
    swordsData as unknown as Sword[],
    smithsData as unknown as Smith[],
    toSearchDisplay(exhibitionsData as unknown as Exhibition[], venuesData as unknown as Venue[], TODAY),
    lostData as unknown as LostSword[],
    groupsData as unknown as SwordGroup[],
  );

  it("天下五剣は5口、天下三名槍は3口（1口は失われた）", () => {
    const count = (query: string) => {
      const group = matchGroup(real.groups, query);
      const m = group && groupMembers(real, group, TODAY);
      return m && [m.swords.length, m.lost.length];
    };
    expect(count("天下五剣")).toEqual([5, 0]);
    expect(count("てんがごけん")).toEqual([5, 0]);
    expect(count("天下三名槍")).toEqual([2, 1]);
    expect(count("てんかさんめいそう")).toEqual([2, 1]);
  });

  it("国宝・重要文化財の件数は、データと同じ", () => {
    for (const name of ["国宝", "重要文化財", "重要美術品", "御物"]) {
      expect(searchOneWord(real, name, TODAY)?.swords.length, name).toBe((swordsData as { designation: string }[]).filter((s) => s.designation === name).length);
    }
  });

  it("「膝丸 髭切」は2口。「正宗 徳川美術館」は、どれも徳川美術館で会えるか所蔵の刀", () => {
    expect(ids(searchWords(real, "膝丸 髭切", TODAY))).toEqual(["hizamaru", "onikirimaru"]);
    const r = searchWords(real, "正宗 徳川美術館", TODAY);
    expect(r?.swords.length).toBeGreaterThan(0);
    for (const { hit, line } of r?.swords ?? []) expect(line.venue?.id === "tokugawa-art-museum" || hit.sword.holder?.includes("徳川美術館")).toBe(true);
  });

  it("山姥切長義は、ほかの語と組み合わせても、呼び名で見つかったことが分かる（D-035）", () => {
    expect(searchWords(real, "山姥切長義 刀", TODAY)?.swords[0].hit).toMatchObject({ viaTerm: true, sword: { id: "chogi-katana-2" } });
  });

  it("刀・刀匠の名前は、月・指定・まとまりの呼び名と取り違えない", () => {
    for (const s of real.swords.flatMap((x) => x.goKeys)) {
      expect(matchMonth(s, TODAY), s).toBeNull();
      expect(matchDesignation(s), s).toBeUndefined();
      expect(matchGroup(real.groups, s), s).toBeUndefined();
    }
    expect(searchIndex(real, "天下五剣").swords).toEqual([]);
  });
});
