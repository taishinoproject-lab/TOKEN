// 検索のテスト（data-model.md §10.3 の例）。
// ここで使う刀剣・刀匠は、テスト用の架空データ（fixture）であり、史実を表すものではない。
import { describe, expect, it } from "vitest";
import smithsData from "../../data/smiths.json";
import swordsData from "../../data/swords.json";
import type { LostSword, Smith, Sword } from "./schema";
import { MatchLevel, attributionLabels, buildSearchIndex, matchVenues, searchIndex, suggestNames } from "./search";

type SmithFixture = Pick<Smith, "id" | "kind" | "name" | "reading" | "aliases" | "search_readings" | "generation" | "school">;
type SwordFixture = Pick<
  Sword,
  "id" | "go" | "go_reading" | "aliases" | "search_readings" | "blade_type" | "mei" | "mei_kind" | "attributions" | "holder_text" | "search_terms" | "name_note"
> &
  Partial<Pick<Sword, "sources">>;

const smith = (id: string, name: string, reading: string, extra: Partial<SmithFixture> = {}): SmithFixture => ({
  id,
  name,
  reading,
  aliases: [],
  ...extra,
});

const sword = (id: string, fields: Partial<SwordFixture>): SwordFixture => ({
  id,
  go: null,
  go_reading: null,
  aliases: [],
  blade_type: "太刀",
  mei: "無銘",
  mei_kind: "銘",
  attributions: [],
  holder_text: "不明",
  ...fields,
});

const smiths: SmithFixture[] = [
  smith("fx-masamune", "正宗", "まさむね", { aliases: ["相州正宗"], school: "相州伝" }),
  smith("fx-sadamune", "貞宗", "さだむね", { school: "相州伝" }),
  smith("fx-nobufusa", "信房", "のぶふさ"),
  smith("fx-yasutsuna", "安綱", "やすつな"),
  smith("fx-kunihiro", "国広", "くにひろ"),
  smith("fx-muramasa", "村正", "むらまさ"),
];

const swords: SwordFixture[] = [
  sword("fx-hocho", {
    go: "庖丁正宗",
    go_reading: "ほうちょうまさむね",
    blade_type: "短刀",
    mei: "無銘",
    mei_kind: "無銘",
    attributions: [{ smith_id: "fx-masamune", basis: "極め" }],
  }),
  sword("fx-fudo", {
    go: "不動正宗",
    go_reading: "ふどうまさむね",
    blade_type: "短刀",
    mei: "正宗",
    attributions: [{ smith_id: "fx-masamune", basis: "在銘" }],
  }),
  sword("fx-den-masamune", {
    blade_type: "刀",
    mei: "無銘",
    mei_kind: "無銘",
    attributions: [{ smith_id: "fx-masamune", basis: "伝" }],
  }),
  // 号に「正宗」を含むが、正宗に帰属しない刀（架空）
  sword("fx-other-masamune", {
    go: "架空正宗",
    go_reading: "かくうまさむね",
    blade_type: "刀",
    mei: "村正",
    attributions: [{ smith_id: "fx-muramasa", basis: "在銘" }],
  }),
  sword("fx-nobufusa-1", {
    mei: "信房作",
    attributions: [{ smith_id: "fx-nobufusa", basis: "在銘" }],
  }),
  sword("fx-nobufusa-2", {
    go: "架空丸",
    go_reading: "かくうまる",
    mei: "信房",
    attributions: [{ smith_id: "fx-nobufusa", basis: "在銘" }],
  }),
  sword("fx-onikirimaru", {
    go: "鬼切丸",
    go_reading: "おにきりまる",
    aliases: ["髭切"],
    search_readings: [{ reading: "ひげきり", source_url: "https://example.com/yomi", source_text: "髭切（ひげきり）", retrieved_at: "2026-12-23" }],
    mei: "安綱",
    attributions: [{ smith_id: "fx-yasutsuna", basis: "伝" }],
  }),
  sword("fx-kunihiro-1", {
    blade_type: "脇指",
    mei: "國廣",
    attributions: [{ smith_id: "fx-kunihiro", basis: "在銘" }],
  }),
];

const index = buildSearchIndex(swords, smiths);
const ids = (hits: { sword: { id: string } }[]) => hits.map((h) => h.sword.id);

describe("searchIndex（data-model.md §10.3 の例）", () => {
  it("脇差：「脇指」で登録した刀が見つかる（表記ゆれ）", () => {
    for (const word of ["脇差", "脇指", "脇差し", "わきざし"]) {
      expect(ids(searchIndex(index, word).swords)).toEqual(["fx-kunihiro-1"]);
    }
  });

  it("庖丁正宗：号が完全一致した1振りを最上位に強調する", () => {
    const r = searchIndex(index, "庖丁正宗");
    expect(r.featured?.sword.id).toBe("fx-hocho");
    expect(r.featured?.level).toBe(MatchLevel.Exact);
    expect(ids(r.swords)).not.toContain("fx-hocho");
    expect(r.smiths).toEqual([]);
  });

  it("号の読みで検索しても、カタカナでも、その刀が強調される", () => {
    expect(searchIndex(index, "ほうちょうまさむね").featured?.sword.id).toBe("fx-hocho");
    expect(searchIndex(index, "ホウチョウマサムネ").featured?.sword.id).toBe("fx-hocho");
  });

  it("正宗：①刀匠「正宗」→ ②正宗に帰属する刀（在銘・極め・伝の順）→ ③号に「正宗」を含むその他の刀", () => {
    const r = searchIndex(index, "正宗");
    expect(r.featured).toBeNull();
    expect(r.smithsFirst).toBe(true);
    expect(r.smiths[0]).toMatchObject({ smith: { id: "fx-masamune" }, level: MatchLevel.Exact });
    expect(ids(r.swords)).toEqual(["fx-fudo", "fx-hocho", "fx-den-masamune", "fx-other-masamune"]);
    expect(r.swords.slice(0, 3).every((h) => h.viaSmith)).toBe(true);
    expect(r.swords[3]).toMatchObject({ viaSmith: false, level: MatchLevel.Partial });
    // 帰属の区別を添える
    expect(attributionLabels(r.swords[0].sword)).toEqual(["正宗（在銘）"]);
    expect(attributionLabels(r.swords[1].sword)).toEqual(["正宗（極め）"]);
    expect(attributionLabels(r.swords[2].sword)).toEqual(["正宗（伝）"]);
  });

  it("信房：①刀匠「信房」→ ②その刀匠の刀（号のない刀も含む）", () => {
    const r = searchIndex(index, "信房");
    expect(r.smiths.map((h) => h.smith.id)).toEqual(["fx-nobufusa"]);
    expect(r.smithsFirst).toBe(true);
    expect(ids(r.swords).sort()).toEqual(["fx-nobufusa-1", "fx-nobufusa-2"]);
    const noGo = r.swords.find((h) => h.sword.id === "fx-nobufusa-1");
    expect(noGo?.sword.heading).toBe("太刀 銘 信房作");
    expect(noGo?.level).toBe(MatchLevel.Exact);
  });

  it("髭切：別名が完全一致した刀（鬼切丸）を強調表示する", () => {
    const r = searchIndex(index, "髭切");
    expect(r.featured?.sword.id).toBe("fx-onikirimaru");
    expect(r.featured?.level).toBe(MatchLevel.Exact);
    expect(r.featured?.sword.heading).toBe("鬼切丸");
    expect(r.swords).toEqual([]);
  });

  it("検索用の読みの根拠は、検索用のデータに入れない（D-055）", () => {
    expect(JSON.stringify(index)).not.toContain("example.com/yomi");
  });

  it("別名の読み（ひげきり）でも、カタカナでも、その刀が強調される", () => {
    for (const query of ["ひげきり", "ヒゲキリ"]) {
      const r = searchIndex(index, query);
      expect(r.featured).toMatchObject({ sword: { id: "fx-onikirimaru" }, level: MatchLevel.Exact, viaTerm: false });
      expect(r.swords).toEqual([]);
    }
  });
});

describe("searchIndex（表記ゆれと順位）", () => {
  it("旧字体で検索しても見つかる（「國廣」で「国広」）", () => {
    const r = searchIndex(index, "國廣");
    expect(r.smiths.map((h) => h.smith.id)).toEqual(["fx-kunihiro"]);
    expect(r.smiths[0].level).toBe(MatchLevel.Exact);
    expect(ids(r.swords)).toEqual(["fx-kunihiro-1"]);
  });

  it("データ側が旧字体でも、新字体で検索して見つかる（銘「國廣」を「国広」で）", () => {
    const r = searchIndex(index, "国広");
    expect(ids(r.swords)).toEqual(["fx-kunihiro-1"]);
  });

  it("完全一致 ＞ 前方一致 ＞ 部分一致", () => {
    // 「まさ」は 正宗（まさむね）に前方一致、村正（むらまさ）に部分一致
    const r = searchIndex(index, "まさ");
    expect(r.smiths.map((h) => [h.smith.id, h.level])).toEqual([
      ["fx-masamune", MatchLevel.Prefix],
      ["fx-muramasa", MatchLevel.Partial],
    ]);
  });

  it("同じ順位では刀匠を刀剣より上に出す", () => {
    // 「村正」は刀匠の名前にも、刀の銘にも完全一致する
    const r = searchIndex(index, "村正");
    expect(r.smiths[0].level).toBe(MatchLevel.Exact);
    expect(r.swords[0].level).toBe(MatchLevel.Exact);
    expect(r.smithsFirst).toBe(true);
  });

  it("刀剣のほうが上位の一致なら、刀剣を先に出す", () => {
    // 「架空丸」は号に完全一致し、刀匠には一致しない
    const r = searchIndex(index, "架空丸");
    expect(r.featured?.sword.id).toBe("fx-nobufusa-2");
    expect(r.smiths).toEqual([]);
    expect(r.smithsFirst).toBe(false);
  });

  it("号の完全一致が2件以上あるときは強調しない", () => {
    const dup = buildSearchIndex(
      [sword("a", { go: "同名", go_reading: "どうめい" }), sword("b", { go: "同名", go_reading: "どうめい" })],
      [],
    );
    const r = searchIndex(dup, "同名");
    expect(r.featured).toBeNull();
    expect(ids(r.swords)).toEqual(["a", "b"]);
  });

  it("流派名でも刀匠が見つかる", () => {
    const r = searchIndex(index, "相州");
    expect(r.smiths.map((h) => h.smith.id).sort()).toEqual(["fx-masamune", "fx-sadamune"]);
  });

  it("空の検索語・空白だけの検索語では何も返さない", () => {
    for (const q of ["", "  ", "　"]) {
      const r = searchIndex(index, q);
      expect(r.smiths).toEqual([]);
      expect(r.swords).toEqual([]);
      expect(r.featured).toBeNull();
    }
  });

  it("インデックスは JSON にしても同じ結果になる", () => {
    const roundTrip = JSON.parse(JSON.stringify(index));
    expect(searchIndex(roundTrip, "正宗")).toEqual(searchIndex(index, "正宗"));
  });
});

describe("刀匠の検索用の読み（D-070）", () => {
  const evidence = { source_url: "https://example.com/smith-yomi", source_text: "架州国広（かしゅうくにひろ）", retrieved_at: "2026-12-25" };
  const list = [
    ...smiths.filter((s) => s.id !== "fx-kunihiro"),
    smith("fx-kunihiro", "国広", "くにひろ", { aliases: ["架州国広"], search_readings: [{ reading: "かしゅうくにひろ", ...evidence }] }),
    smith("fx-kunihiro-2", "国広", "くにひろ", { aliases: ["別国国広"] }),
  ];
  const built = buildSearchIndex(swords, list);

  it("姓まで入れたかな・姓だけのかな・カタカナで、刀匠を先に、その作を続けて出す。1口を強調しない", () => {
    for (const query of ["かしゅうくにひろ", "かしゅう", "カシュウクニヒロ"]) {
      const r = searchIndex(built, query);
      expect(r.smiths.map((h) => h.smith.id), query).toEqual(["fx-kunihiro"]);
      expect(r.smithsFirst, query).toBe(true);
      expect(r.featured, query).toBeNull();
      expect(ids(r.swords), query).toEqual(["fx-kunihiro-1"]);
    }
  });

  it("名だけのかなでは、同じ名前の刀匠がどちらも見つかる", () => {
    expect(searchIndex(built, "くにひろ").smiths.map((h) => h.smith.id).sort()).toEqual(["fx-kunihiro", "fx-kunihiro-2"]);
  });

  it("読みの根拠は、検索用のデータに入れない", () => {
    expect(JSON.stringify(built)).not.toContain("example.com/smith-yomi");
  });

  it("刀匠名と、刀1口の名前の両方に完全一致するときは、その刀を強調せず、刀剣の先頭に置く", () => {
    const named = sword("fx-named", { go: "架州国広", attributions: [{ smith_id: "fx-kunihiro", basis: "伝" }] });
    const r = searchIndex(buildSearchIndex([...swords, named], list), "架州国広");
    expect(r.featured).toBeNull();
    expect(r.smithsFirst).toBe(true);
    expect(ids(r.swords)).toEqual(["fx-named", "fx-kunihiro-1"]);
  });
});

describe("matchVenues（館の名前で探す。D-068）", () => {
  const venue = (id: string, name: string, short_name?: string) => ({ id, name, ...(short_name ? { short_name } : {}), prefecture: "福岡県" });
  const list = [
    venue("nat-a", "東架空国立博物館", "東博"),
    venue("nat-b", "西架空国立博物館", "西博"),
    venue("city", "架空市博物館"),
    venue("branch", "架空市博物館 分館"),
    venue("shrine", "架空神社 宝物館", "架空神社"),
  ];
  const run = (query: string) => {
    const r = matchVenues(list, query);
    return r && { venue: r.venue?.id ?? null, others: r.others.map((v) => v.id), exact: r.exact };
  };

  it("名前・短い名前の完全一致で、その1館にする（空白・表記ゆれは無視する）", () => {
    for (const [query, id] of [["東架空国立博物館", "nat-a"], ["東博", "nat-a"], ["架空市博物館", "city"], ["架空神社　宝物館", "shrine"], ["架空神社", "shrine"]]) {
      expect(run(query), query).toEqual({ venue: id, others: [], exact: true });
    }
  });

  it("一部の一致は、1館ならその館、2館以上なら名前を並べる", () => {
    expect(run("東架")).toEqual({ venue: "nat-a", others: [], exact: false });
    expect(run("館分館")).toEqual({ venue: "branch", others: [], exact: false });
    expect(run("国立博物館")).toEqual({ venue: null, others: ["nat-a", "nat-b"], exact: false });
  });

  it("1文字・名前の途中の2文字・空・館の名前ではない語では、何も出さない", () => {
    for (const query of ["東", "分館", "", "　", "正宗", "東博で"]) expect(run(query), query).toBeNull();
  });
});

describe("suggestNames（近い名前の候補。D-068）", () => {
  const names: [go: string, reading: string][] = [
    ["架空三日月", "かくうみかづき"],
    ["雪月花丸", "せつげっかまる"],
    ["東藤四郎", "ひがしとうしろう"],
    ["西藤四郎", "にしのとうしろう"],
    ["長々名乗国広", "ながながなのりくにひろ"],
  ];
  const venue = { id: "v", name: "架空市立博物館", prefecture: "福岡県" };
  const built = buildSearchIndex(
    [...swords, ...names.map(([go, go_reading], i) => sword(`near-${i}`, { go, go_reading }))],
    [...smiths, smith("fx-kiyo", "清架", "きよか", { aliases: ["架州清架"], search_readings: [{ reading: "かしゅうきよか", source_url: "https://example.com/", source_text: "架州清架", retrieved_at: "2026-12-25" }] })],
    { exhibitions: [], venues: [venue] },
  );
  const suggest = (query: string) => {
    const r = searchIndex(built, query);
    expect([r.featured, ...r.smiths, ...r.swords].filter(Boolean), `${query} は0件のはず`).toEqual([]);
    return suggestNames(built, query);
  };

  it.each([
    ["かくうみかずき", "同じ音の書き分け（ず・づ）"],
    ["かくうみかつき", "濁点の抜け"],
    ["かくみかづき", "1字の抜け"],
    ["かくうみかづきい", "1字の余り"],
    ["かくうかみづき", "隣どうしの逆転"],
    ["かくうみかず", "途中まで"],
  ])("「%s」（%s）で、名前を漢字で出す", (query) => {
    expect(suggest(query)).toEqual(["架空三日月"]);
  });

  it("漢字の1字ちがい、別名、館の名前でも出す", () => {
    expect(suggest("雪月火丸")).toEqual(["雪月花丸"]);
    expect(suggest("ひげきい")).toEqual(["髭切"]);
    expect(suggest("架空私立博物館")).toEqual(["架空市立博物館"]);
  });

  it("刀匠は、検索し直して見つかる呼び名で出す", () => {
    expect(suggest("かしゅうきよが")).toEqual(["かしゅうきよか"]);
    expect(searchIndex(built, "かしゅうきよか").smiths.map((h) => h.smith.id)).toEqual(["fx-kiyo"]);
    expect(suggest("のぶふき")).toEqual(["信房"]);
  });

  it("遠い名前は出さない：3字以下の1字ちがい、9字以下の2字ちがい、10字以上の3字ちがい", () => {
    expect(suggest("髭丸")).toEqual([]);
    expect(suggest("北東藤四朗")).toEqual([]);
    // 「〜とうしろう」のように後ろが同じでも、前がちがえば別の刀
    expect(suggest("みなみとうしろう")).toEqual([]);
    expect(suggest("きたのとうしろう")).toEqual([]);
    expect(suggest("ながなかなのりくにひら")).toEqual(["長々名乗国広"]);
    expect(suggest("なかなかなのりくにひら")).toEqual([]);
  });

  it("3件まで。1つの刀からは1つだけ", () => {
    const many = Array.from({ length: 5 }, (_, i) => sword(`m${i}`, { go: `架空丸${"一二三四五"[i]}号`, go_reading: `かくうまる${"あいうえお"[i]}`, aliases: [`架空丸${"一二三四五"[i]}合`] }));
    expect(suggestNames(buildSearchIndex(many, []), "架空丸六号")).toEqual(["架空丸一号", "架空丸三号", "架空丸二号"]);
  });
});

describe("失われた刀など（D-069）", () => {
  const source = (n: number, title?: string, retrieved_at = "2026-12-25") => ({ url: `https://example.com/lost-${n}`, ...(title ? { title } : {}), retrieved_at });
  const lost = (id: string, name: string, reading: string | null, extra: Partial<LostSword> = {}): LostSword => ({
    id, name, reading, aliases: [], state: "失われた", text: "架空の城で焼けたと伝わる。", sources: [source(1)], ...extra,
  });
  const lostSwords = [
    lost("lost-yakumo", "八雲藤四郎", "やくもとうしろう", {
      aliases: ["八雲"],
      copies: [{ text: "架空博物館に写しがある。", venue_id: "v", sources: [source(2, "架空博物館", "2026-12-20"), source(1)] }],
      sources: [source(1, "架空文庫「架空の目録（焼失の部）」")],
    }),
    lost("lost-maboroshi", "幻正宗", "まぼろしまさむね", { state: "所在が分からない" }),
  ];
  const go = (id: string, name: string, reading: string) => sword(id, { go: name, go_reading: reading });
  const built = buildSearchIndex([...swords, go("fx-toshiro", "架空藤四郎", "かくうとうしろう")], smiths, undefined, lostSwords);
  const lostIds = (query: string) => {
    const r = searchIndex(built, query);
    return { answers: r.lostAnswers.map((h) => h.lost.id), others: r.lostOthers.map((h) => h.lost.id) };
  };

  it("名前・読み・別名・途中までで、答えとして先頭に出す", () => {
    for (const query of ["八雲藤四郎", "やくもとうしろう", "ヤクモ", "八雲", "やくもとう"]) {
      expect(lostIds(query), query).toEqual({ answers: ["lost-yakumo"], others: [] });
    }
  });

  it("登録済みの刀・刀匠も同じくらい当たるときは、答えにせず、最後に添える分に回す", () => {
    expect(lostIds("藤四郎")).toEqual({ answers: [], others: ["lost-yakumo"] });
    expect(ids(searchIndex(built, "藤四郎").swords)).toEqual(["fx-toshiro"]);
    expect(lostIds("正宗")).toEqual({ answers: [], others: ["lost-maboroshi"] });
    expect(searchIndex(built, "正宗").smithsFirst).toBe(true);
  });

  it("関係のない検索語と、空の検索語では出さない", () => {
    for (const query of ["鬼切丸", ""]) expect(lostIds(query), query).toEqual({ answers: [], others: [] });
  });

  it("刀剣の件数には入れない。出典は短い題名にして、写しの出典とまとめる。確かめた日は、いちばん古い日にする", () => {
    expect(built.swords.some((s) => s.id.startsWith("lost-"))).toBe(false);
    expect(built.lost[0]).toMatchObject({
      sources: [{ url: "https://example.com/lost-1", title: "架空文庫" }, { url: "https://example.com/lost-2", title: "架空博物館" }],
      copies: [{ text: "架空博物館に写しがある。", venue_id: "v" }],
      checked: "2026-12-20",
    });
    expect(built.lost[1].sources).toEqual([{ url: "https://example.com/lost-1", title: "example.com" }]);
  });

  it("近い名前の候補にも入る", () => {
    expect(suggestNames(built, "やぐもとうしろう")).toEqual(["八雲藤四郎"]);
  });
});

describe("流派単位の刀匠（D-012）", () => {
  const schoolIndex = buildSearchIndex(
    [sword("fx-ichi", { mei: "一", attributions: [{ smith_id: "fx-ichimonji", basis: "在銘" }] })],
    [smith("fx-ichimonji", "架空一文字派", "かくういちもんじは", { kind: "school", school: "架空一文字派" }), ...smiths],
  );

  it("インデックスに kind: \"school\" を入れ、個人には入れない", () => {
    expect(schoolIndex.smiths.find((s) => s.id === "fx-ichimonji")?.kind).toBe("school");
    expect(schoolIndex.smiths.find((s) => s.id === "fx-masamune")).not.toHaveProperty("kind");
  });

  it("刀剣の結果の刀匠名に「（流派）」を付ける", () => {
    const result = searchIndex(schoolIndex, "架空一文字");
    expect(result.smiths.map((h) => h.smith.id)).toEqual(["fx-ichimonji"]);
    expect(result.swords.map((h) => attributionLabels(h.sword))).toEqual([["架空一文字派（流派）（在銘）"]]);
  });

  it("名前も銘も同じ別の刀には印（twin）を付け、所蔵先で見分けられる。不明の所蔵先は入れない", () => {
    const go = { go: "庖丁正宗", go_reading: "ほうちょうまさむね" };
    const twins = buildSearchIndex(
      [
        sword("twin-a", { ...go, holder_text: "架空美術館" }),
        sword("twin-b", { ...go, holder_text: "架空文庫" }),
        sword("unknown", {}),
        sword("unknown-2", {}),
        sword("single", { go: "架空丸", holder_text: "架空美術館" }),
      ],
      [],
    );
    const r = searchIndex(twins, "庖丁正宗");
    expect(r.featured).toBeNull();
    expect(r.swords.map((h) => h.sword.holder).sort()).toEqual(["架空文庫", "架空美術館"]);
    const of = (id: string) => twins.swords.find((x) => x.id === id);
    expect(of("twin-a")).toHaveProperty("twin", true);
    expect(of("single")).toHaveProperty("holder", "架空美術館");
    expect(of("single")).not.toHaveProperty("twin");
    for (const id of ["unknown", "unknown-2"]) expect(of(id)).not.toHaveProperty("holder");
  });
});

describe("検索でだけ使う呼び名（D-035）", () => {
  const list = [
    ...swords,
    sword("fx-term", { mei: "本作架空", aliases: ["本作架空"], search_terms: ["架空切長義"], name_note: "所蔵館の呼び名は「本作架空」です。" }),
  ];
  const index = buildSearchIndex(list, smiths);

  it("完全一致なら先頭に出し、呼び名で見つかったことと説明を渡す", () => {
    const r = searchIndex(index, "架空切長義");
    expect(r.featured).toMatchObject({ viaTerm: true, sword: { id: "fx-term", nameNote: "所蔵館の呼び名は「本作架空」です。" } });
  });

  it("別名で見つかったときは、呼び名の扱いにしない", () => {
    expect(searchIndex(index, "本作架空").featured).toMatchObject({ viaTerm: false, sword: { id: "fx-term" } });
  });
});

describe("別名で見つかったときに、どの別名かを示す", () => {
  const url = "https://example.com/yomi";
  const reading = (kana: string, source_text = kana, source_url = url) => ({ reading: kana, source_url, source_text, retrieved_at: "2026-12-23" });
  const source = (title: string) => ({ url, title, retrieved_at: "2026-12-23" });
  const alias = (fields: Partial<SwordFixture>, query: string) => {
    const r = searchIndex(buildSearchIndex([sword("fx", fields)], smiths), query);
    return (r.featured ?? r.swords[0]).alias;
  };
  const go = { go: "鬼切丸", go_reading: "おにきりまる", aliases: ["髭切", "鬼切"] };

  it("別名そのもの・別名の一部で見つかったとき", () => {
    expect(alias(go, "髭切")).toBe("髭切");
    expect(alias(go, "髭")).toBe("髭切");
    expect(alias(go, "鬼切")).toBe("鬼切");
  });

  it("名前（号・銘とその読み）でも同じように見つかるとき、号の表記が違うだけのときは出さない", () => {
    for (const query of ["鬼切丸", "鬼", "おにきりまる", "切"]) expect(alias(go, query), query).toBeUndefined();
    expect(alias({ go: "小龍景光", aliases: ["小竜景光"] }, "小竜景光")).toBeUndefined();
    expect(alias({ go: "庖丁正宗", aliases: ["包丁正宗"] }, "包丁正宗")).toBeUndefined();
  });

  it("刀匠名でも同じように見つかるときは、刀匠を示すので出さない", () => {
    const fields = { aliases: ["架空正宗"], attributions: [{ smith_id: "fx-masamune", basis: "極め" as const }] };
    expect(alias(fields, "正宗")).toBeUndefined();
    expect(alias(fields, "架空正宗")).toBe("架空正宗");
  });

  it("かな：読みの根拠の表記に、別名が書いてあるとき", () => {
    expect(alias({ ...go, search_readings: [reading("ひげきり", "髭切（ひげきり）")] }, "ひげきり")).toBe("髭切");
    // 号と重なるときは、長いほうの呼び名とみる
    const odenta = { go: "大典太", go_reading: "おおでんた", aliases: ["大典太光世"] };
    expect(alias({ ...odenta, search_readings: [reading("おおでんたみつよ", "「大典太光世」（おおでんたみつよ）")] }, "おおでんたみつよ")).toBe("大典太光世");
    // 号の読みなら、別名は出さない
    expect(alias({ ...go, search_readings: [reading("おにぎりまる", "鬼切丸 おにぎりまる")] }, "おにぎりまる")).toBeUndefined();
  });

  it("かな：同じページの出典の題名に、別名の読みだと書いてあるとき", () => {
    const search_readings = [reading("ひげきり")];
    expect(alias({ ...go, search_readings, sources: [source("架空の案内（別名「髭切」の読み「ひげきり」）")] }, "ヒゲキリ")).toBe("髭切");
  });

  it("かな：号のない刀で、呼び名が別名1つだけのとき", () => {
    expect(alias({ aliases: ["菊一文字"], search_readings: [reading("きくいちもんじ")] }, "きくいちもんじ")).toBe("菊一文字");
  });

  it("かな：どの別名の読みか、データから確かに分からないときは出さない", () => {
    const search_readings = [reading("ひげきり")];
    // 書いていない／別のページの題名にある／どちらの別名の読みとも書いてある
    expect(alias({ ...go, search_readings }, "ひげきり")).toBeUndefined();
    expect(alias({ ...go, search_readings: [reading("ひげきり", "ひげきり", "https://example.com/other")], sources: [source("別名「髭切」の読み")] }, "ひげきり")).toBeUndefined();
    expect(alias({ ...go, search_readings, sources: [source("別名「髭切」の読み、別名「鬼切」の読み")] }, "ひげきり")).toBeUndefined();
    expect(alias({ go: "膝丸", aliases: ["薄緑"], search_readings: [reading("うすみどり")] }, "うすみどり")).toBeUndefined();
    expect(alias({ aliases: ["本作架空"], search_terms: ["架空切"], search_readings: [reading("ほんさくかくう")] }, "ほんさくかくう")).toBeUndefined();
  });
});

describe("公開データでの検索", () => {
  const real = buildSearchIndex(swordsData as unknown as SwordFixture[], smithsData as unknown as SmithFixture[]);

  // 検索窓の例に「髭切」を出し、「かなでも探せます」と案内しているため、実データでも確かめる
  it.each([
    ["ひげきり", "onikirimaru"],
    ["うすみどり", "hizamaru"],
    ["そうざさもんじ", "yoshimoto-samonji"],
    ["ほんさくながよし", "chogi-katana-2"],
    ["きくいちもんじ", "kiku-ichimonji-tachi-1"],
    ["たろうだち", "tarotachi"],
    ["じろうだち", "jirotachi"],
    ["てんこうまる", "tenkomaru"],
    ["きょうごくまさむね", "kyogoku-masamune"],
    // 専門サイトなどで確かめた、検索用の読み（D-055）
    ["にっかりあおえ", "nikkari-aoe"],
    ["ニッカリアオエ", "nikkari-aoe"],
    ["おおでんたみつよ", "odenta"],
    ["おおてんたみつよ", "odenta"],
    ["まえだとうしろう", "maeda-toshiro"],
    ["ごけかねみつ", "goke-kanemitsu"],
    ["どうよいちもんじ", "doyo-ichimonji"],
    ["あつしとうしろう", "atsu-toshiro"],
    ["そはやのつるぎ", "sohaya-no-tsuruki"],
    ["さよさもんじ", "sayo-samonji"],
    ["よしもとさもんじ", "yoshimoto-samonji"],
    ["そうさんさもんじ", "yoshimoto-samonji"],
    ["おおくりから", "okurikara-hiromitsu"],
    ["たろうたち", "tarotachi"],
    ["じろうたち", "jirotachi"],
    ["ちゃたんなきり", "chatan-nakiri"],
    ["ちがねまる", "jiganemaru"],
    ["かしわだち", "kashiwatachi"],
    ["きつねがさきためつぐ", "kitsunegasaki"],
    // 号も別名もない刀。どの1口を指すかを確かめたものだけ（identified_by）
    ["むつのかみよしゆき", "mutsunokami-yoshiyuki-katana-1"],
    ["いずみのかみかねさだ", "aizu-kanesada-katana-1"],
    ["こびぜんのぶふさ", "nobufusa-tachi-1"],
    ["さぶろうくにむね", "bizen-kunimune-tachi-3"],
  ])("「%s」で %s を強調表示する", (query, id) => {
    expect(searchIndex(real, query).featured?.sword.id).toBe(id);
  });

  it.each([
    ["髭切", "髭切"],
    ["ひげきり", "髭切"],
    ["うすみどり", "薄緑"],
    ["そうざさもんじ", "宗三左文字"],
    ["そうさんさもんじ", "宗三左文字"],
    ["おおでんたみつよ", "大典太光世"],
    ["おおくりから", "大倶利伽羅"],
    ["きくいちもんじ", "菊一文字"],
    ["さんちょうもう", "さんちょうもう"],
    // 号そのもの、号の読みちがい、表記ちがい
    ["鬼切丸", undefined],
    ["へしきり", undefined],
    ["よしもとさもんじ", undefined],
    ["にっかりあおえ", undefined],
    ["小竜景光", undefined],
  ])("「%s」で見つかった刀に添える別名は %s", (query, alias) => {
    const r = searchIndex(real, query);
    expect((r.featured ?? r.swords[0]).alias).toBe(alias);
  });

  // 刀匠の作が何口もあり、どの1口か決まらない呼び名（D-070）。姓つきのかな・姓だけのかなで、刀匠を先に出す
  it.each([
    ["kashu-kiyomitsu", ["かしゅうきよみつ", "かしゅう", "加州清光"]],
    ["yamato-no-kami-yasusada", ["やまとのかみやすさだ", "やまとのかみ", "大和守安定"]],
    ["horikawa-kunihiro", ["ほりかわくにひろ", "ほりかわ", "堀川国広"]],
    ["nagasone-kotetsu", ["ながそねこてつ", "ながそね", "長曽祢虎徹"]],
    ["suishinshi-masahide", ["すいしんしまさひで", "すいしんし", "水心子正秀"]],
    ["minamoto-kiyomaro", ["みなもときよまろ", "みなもとのきよまろ", "みなもと", "源清麿"]],
    ["taikei-naotane", ["たいけいなおたね", "たいけい", "大慶直胤"]],
    ["hizen-tadahiro", ["ひぜんただひろ", "ひぜん", "肥前忠広"]],
    ["nankai-taro-choson", ["なんかいたろうちょうそん", "なんかいたろうともたか", "なんかいたろう", "南海太郎朝尊"]],
    ["magoroku-kanemoto", ["まごろくかねもと", "まごろく", "孫六兼元"]],
    ["naminohira-yukiyasu", ["なみのひらゆきやす", "なみのひら", "波平行安"]],
  ])("刀匠 %s を、%j で先頭に出し、1口を強調しない", (id, queries) => {
    for (const query of queries) {
      const r = searchIndex(real, query);
      expect(r.smiths[0]?.smith.id, query).toBe(id);
      expect(r.smithsFirst, query).toBe(true);
      expect(r.featured, query).toBeNull();
      expect(r.swords[0].viaSmith, query).toBe(true);
    }
  });

  it("名前の横の添え書きが同じ刀には、見分けるための印（twin）と所蔵先が入っている", () => {
    const groups = new Map<string, typeof real.swords>();
    for (const s of real.swords) {
      const look = JSON.stringify([s.heading, s.subtitle, attributionLabels(s)]);
      groups.set(look, [...(groups.get(look) ?? []), s]);
    }
    for (const [look, list] of groups) {
      for (const s of list) {
        expect(s.twin === true, look).toBe(list.length > 1);
        if (list.length > 1) expect(s.holder, look).toBeTruthy();
      }
    }
  });

  it("検索用の読み（search_readings）は、すべてその刀を返す。2口以上に当たる読みは強調表示しない", () => {
    const readings = (swordsData as unknown as SwordFixture[]).flatMap((s) => (s.search_readings ?? []).map((r) => ({ id: s.id, query: r.reading })));
    expect(readings.length).toBeGreaterThan(0);
    for (const { id, query } of readings) {
      const owners = real.swords.filter((s) => s.goKeys.includes(query)).map((s) => s.id);
      const r = searchIndex(real, query);
      expect(owners, query).toContain(id);
      if (owners.length === 1) {
        expect(r.featured?.sword.id, query).toBe(id);
      } else {
        expect(r.featured, query).toBeNull();
        expect(ids(r.swords), query).toContain(id);
      }
    }
  });
});
