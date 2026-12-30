import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ComingSwordsView, ExhibitionEntranceView, PhotoSwordsView, type PhotoSword } from "./TopSwords";
import { ExhibitionIndexView, type IndexExhibition } from "./ExhibitionIndex";
import { ExhibitionInfoView, type ExhibitionInfoData } from "./ExhibitionInfo";
import ExhibitionStatusLabel from "./ExhibitionStatusLabel";
import { NOW_LIMIT, NowOnDisplayView, type NowExhibition, type NowSword } from "./NowOnDisplay";
import { VenueListView } from "./map/VenueList";
import VenueGuide from "./venue-guide/VenueGuide";
import { VenueNoticesView } from "./VenueNotices";
import { GroupSection, WordsSection, LostAnswer, LostNames, NotFound, PrefectureSection, SwordItem, VenueLinks, VenueSection } from "./Search";
import { SwordIndexView } from "./SwordIndex";
import { SwordExhibitView, type SwordExhibitionView } from "./SwordExhibit";
import { SwordLeadView } from "./SwordLead";

const base = {
  room: "本館13室",
  admission: "一般 1,000円",
  official_url: "https://example.com/ex",
  verified_at: "2026-10-07",
  venue: { name: "東京国立博物館", href: "/venues/tnm" },
};

const exhibitions: SwordExhibitionView[] = [
  {
    ...base,
    id: "now",
    title: "名刀展",
    start_date: "2026-09-01",
    end_date: "2026-10-25",
    periods: [
      { id: "前期", start_date: "2026-09-01", end_date: "2026-10-05" },
      { id: "後期", start_date: "2026-10-06", end_date: "2026-10-25" },
    ],
    exhibits: [{ sword_id: "s", period_ids: ["後期"] }],
    confidence: "confirmed",
  },
  {
    ...base,
    id: "next",
    title: "特別展",
    start_date: "2027-02-03",
    end_date: "2027-03-14",
    periods: [],
    exhibits: [{ sword_id: "s" }],
    confidence: "unverified",
    admission: undefined,
  },
];

const holder = { text: "東京国立博物館", href: "/venues/tnm" };
const render = (today: string, list = exhibitions) =>
  renderToStaticMarkup(<SwordExhibitView swordId="s" holder={holder} exhibitions={list} today={today} />);

const text = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]*>/g, " ").replace(/ +/g, " ").trim();
const lead = (today: string, list = exhibitions) =>
  renderToStaticMarkup(<SwordLeadView swordId="s" exhibitions={list} today={today} />);

describe("SwordLeadView（刀のページの先頭の結論。D-058）", () => {
  const inPrefecture = exhibitions.map((e) => ({ ...e, venue: { name: "東京国立博物館", prefecture: "東京都" } }));

  it("いま会える刀：状態・終わりの日・館を、この順に出す", () => {
    expect(text(lead("2026-10-07", inPrefecture))).toBe(
      "いま会えます 10月25日（日）まで 東京国立博物館（東京都） 休館日のある館があります。 お出かけ前に 展覧会の公式ページ をご確認ください。",
    );
  });

  it("これから会える刀：始まりの日を出す。来年なら年を付け、未確認なら要確認と出す", () => {
    expect(text(lead("2026-09-10", inPrefecture))).toBe("次に会える 10月6日（火）から 東京国立博物館（東京都）");
    expect(text(lead("2026-11-01", inPrefecture))).toBe("次に会える 要確認 2027年2月3日（水）から 東京国立博物館（東京都）");
  });

  it("予定がない刀：会えないとは言い切らず、見つかっていないと書く", () => {
    for (const out of [lead("2027-04-01"), lead("2026-10-07", [])]) {
      expect(out).toContain('data-status="none"');
      expect(text(out)).toBe("展示の予定は見つかっていません 公式サイトで発表が確認できたら載せます。");
    }
  });

  it("終了日が未定（D-012）、常設展示（D-041）", () => {
    const open = { ...inPrefecture[1], start_date: "2026-07-01", end_date: null, confidence: "confirmed" as const };
    expect(text(lead("2026-10-07", [open]))).toContain("いま会えます 会期未定（公式サイトで確認）");
    expect(text(lead("2026-10-07", [{ ...open, permanent: true }]))).toContain("いま会えます 常設展示");
  });
});

describe("SwordExhibitView（刀剣詳細の展示欄）", () => {
  it("いま会える刀：会場・展覧会・この刀の展示・観覧料・次に会える展示を出し、先頭の結論は繰り返さない", () => {
    const out = render("2026-10-07");
    expect(out).toContain('data-status="on_display"');
    expect(out).toContain("本館13室");
    expect(out).toContain("2026年9月1日（火）〜10月25日（日）");
    expect(out).toContain("後期（10月6日〜10月25日）");
    expect(out).toContain("一般 1,000円");
    expect(out).toContain("展示情報の最終確認日：2026年10月7日");
    expect(text(out)).toMatch(/次に会える 2027年2月3日（水）から 要確認 3月14日（日）まで 特別展/);
    expect(out).not.toContain("いま会えます");
    expect(out).not.toContain("前回の公開");
    // 「次に会える」に出した展覧会は、「ほかの展示の予定」では繰り返さない
    expect(out).not.toContain("ほかの展示の予定");
    expect(out.match(/特別展/g)).toHaveLength(1);
  });

  it("次より後の展示は「ほかの展示の予定」に出す", () => {
    const later = { ...exhibitions[1], id: "later", title: "春の展示", start_date: "2027-04-01", end_date: "2027-05-30" };
    const out = render("2026-10-07", [...exhibitions, later]);
    expect(out).toContain("ほかの展示の予定");
    expect(out.match(/春の展示/g)).toHaveLength(1);
  });

  it("展覧会は開催中だが、この刀はこれから：展示される期間を書く", () => {
    const out = render("2026-09-10");
    expect(out).toContain('data-status="coming_in_ongoing"');
    expect(out).toContain("後期（10月6日〜10月25日）");
  });

  it("開催予定：未確認の展示情報には要確認の注意欄を出す。観覧料と、会期と同じ展示期間は、行を出さない", () => {
    const out = render("2026-11-01");
    expect(out).toContain('data-status="upcoming_exhibition"');
    expect(out).toContain('class="warn"');
    expect(out).toContain("要確認");
    expect(out).not.toContain("観覧料");
    expect(out).not.toContain("この刀の展示</th>");
  });

  it("予定がない刀：所蔵先と、前回の公開（終わった展示のうち最も新しいもの）を出す", () => {
    const out = render("2027-04-01");
    expect(out).toContain('data-status="none"');
    expect(out).toContain('<a href="/venues/tnm">東京国立博物館</a>');
    expect(text(out)).toMatch(/前回の公開 2027年3月14日まで 特別展/);
  });

  it("予定がないときは、所蔵館の展示案内へのリンクを出す", () => {
    const view = (today: string) =>
      renderToStaticMarkup(
        <SwordExhibitView
          swordId="s"
          holder={{ ...holder, prefecture: "東京都", infoUrl: "https://example.com/list" }}
          exhibitions={exhibitions}
          today={today}
        />,
      );
    expect(view("2027-04-01")).toContain("所蔵先の展示案内を見る");
    expect(view("2027-04-01")).toContain("（東京都）");
    expect(view("2026-10-07")).not.toContain("所蔵先の展示案内を見る");
  });

  it("公開についての案内（D-056）は、予定がないときだけ、出典の番号を付けて出す", () => {
    const view = (today: string, list = exhibitions) =>
      renderToStaticMarkup(
        <SwordExhibitView
          swordId="s"
          holder={holder}
          accessNote={{ text: "常設展示はありません。", refs: [2, 4] }}
          exhibitions={list}
          today={today}
        />,
      );
    // 予定がない（終わった展示だけ・展示の登録なし）
    for (const out of [view("2027-04-01"), view("2026-10-07", [])]) {
      expect(out).toContain("常設展示はありません。");
      expect(out).toContain('href="#src-2" aria-label="出典2"');
      expect(out).toContain('href="#src-4" aria-label="出典4"');
    }
    // 展示中（次の予定がない場合も含む）・これから展示・開催予定・出品予定（展示日は要確認）
    const announced = [{ ...exhibitions[1], exhibits: [{ sword_id: "s", dates_unconfirmed: true as const }] }];
    for (const out of [view("2026-10-07"), view("2026-10-07", [exhibitions[0]]), view("2026-09-10"), view("2026-11-01"), view("2026-11-01", announced)]) {
      expect(out).not.toContain("常設展示はありません。");
    }
    // 案内のない刀
    expect(render("2027-04-01")).not.toContain('class="ref"');
  });
});

describe("NowOnDisplayView（いま会える刀）", () => {
  const swords: NowSword[] = [
    { id: "s", heading: "三日月宗近", subtitle: "太刀 銘 三条", designation: "国宝", smiths: [{ name: "三条宗近", basis: "在銘" }] },
    { id: "t", heading: "童子切安綱", subtitle: "太刀 銘 安綱", designation: "国宝", smiths: [] },
  ];
  const nowExhibitions: NowExhibition[] = [
    { ...exhibitions[0], venueName: "東京国立博物館", exhibits: [...exhibitions[0].exhibits, { sword_id: "t", period_ids: ["前期"] }] },
  ];

  it("今日の日付で、展示中の刀だけを目録に出す", () => {
    const out = renderToStaticMarkup(<NowOnDisplayView famousIds={[]} swords={swords} exhibitions={nowExhibitions} today="2026-10-07" />);
    expect(out).toContain("10月7日現在、1件を展示中");
    expect(out).toContain("三日月宗近");
    expect(out).not.toContain("童子切安綱");
    // 展覧会名は、刀のページで見せる（D-062）
    expect(out).not.toContain("名刀展");
  });

  it("展示中の刀がなければ、そう書く", () => {
    const out = renderToStaticMarkup(<NowOnDisplayView famousIds={[]} swords={swords} exhibitions={nowExhibitions} today="2027-01-01" />);
    expect(out).toContain("0件");
    expect(out).toContain("今日、展示されている刀は登録されていません。");
  });
});

describe("トップの刀の欄（残り日数・これから会える刀・写真で見る刀）", () => {
  const sword = (id: string, heading: string): NowSword => ({ id, heading, subtitle: "太刀", designation: "重要文化財", smiths: [] });
  const show = (id: string, start_date: string, end_date: string | null, ids: string[], over: Partial<NowExhibition> = {}): NowExhibition => ({
    id,
    title: `${id}展`,
    start_date,
    end_date,
    periods: [],
    exhibits: ids.map((sword_id) => ({ sword_id })),
    venueName: `${id}館`,
    prefecture: "愛知県",
    confidence: "confirmed",
    ...over,
  });
  const swords = [sword("now", "今丸"), sword("next", "次丸"), sword("none", "無丸")];
  const list = [show("A", "2026-12-01", "2026-12-27", ["now"]), show("B", "2027-01-08", "2027-03-18", ["next", "now"], { room: "展示室1" })];

  it("いま会える刀：30日以内に終わる刀にだけ残りの日数を付け、館に都道府県を添える", () => {
    const now = (today: string) => renderToStaticMarkup(<NowOnDisplayView famousIds={[]} swords={swords} exhibitions={list} today={today} />);
    expect(now("2026-12-23")).toContain('<span class="remaining">あと4日</span>');
    expect(now("2026-12-26")).toContain("明日まで");
    expect(now("2026-12-27")).toContain("本日まで");
    expect(now("2026-12-23")).toMatch(/A館(<!-- -->)?（愛知県）/);
    expect(now("2027-01-08")).not.toContain("remaining");
  });

  it("いま会える刀：5件までは全部を出し、すべて見るリンクは出さない", () => {
    const ids = Array.from({ length: NOW_LIMIT }, (_, i) => `s${i}`);
    const out = renderToStaticMarkup(
      <NowOnDisplayView famousIds={[]} swords={ids.map((id) => sword(id, id))} exhibitions={[show("C", "2026-12-01", "2027-03-01", ids)]} today="2026-12-23" />,
    );
    expect(out.match(/class="c-name"/g)).toHaveLength(5);
    expect(out).toContain("12月23日現在、5件を展示中");
    expect(out).not.toContain("すべて見る");
  });

  it("いま会える刀：5件を超えたら、有名な刀を先に5件と、全体の件数を書いたリンクを出す", () => {
    const ids = Array.from({ length: 7 }, (_, i) => `s${i}`);
    const shows = [show("C", "2026-12-01", "2027-03-01", ids.slice(0, 6)), show("L", "2026-12-01", "2027-04-01", ["s6"])];
    const out = renderToStaticMarkup(
      <NowOnDisplayView famousIds={["s6"]} swords={ids.map((id) => sword(id, `${id}丸`))} exhibitions={shows} today="2026-12-23" />,
    ).replaceAll("<!-- -->", "");
    expect(out.match(/class="c-name"/g)).toHaveLength(NOW_LIMIT);
    // 有名な刀は、終わりが遠くても入り、並びは終わりが近い順のまま
    expect(out.indexOf("s6丸")).toBeGreaterThan(out.indexOf("s3丸"));
    expect(out).not.toContain("s4丸");
    expect(out).toContain("7件を展示中。有名な刀を中心に、終わりが近い順");
    expect(out).toContain('<a href="/swords?display=1">いま会える刀をすべて見る（7件）</a>');
  });

  it("いま会える刀：常設展示の刀は、有名な刀でも、期限のある刀で5件に足りないときだけ出す（D-062）", () => {
    const view = (dated: number) => {
      const ids = Array.from({ length: dated }, (_, i) => `s${i}`);
      const shows = [show("P", "2026-01-01", null, ["p"], { permanent: true }), show("C", "2026-12-01", "2027-03-01", ids)];
      return renderToStaticMarkup(
        <NowOnDisplayView famousIds={["p"]} swords={["p", ...ids].map((id) => sword(id, `${id}丸`))} exhibitions={shows} today="2026-12-23" />,
      ).replaceAll("<!-- -->", "");
    };
    expect(view(5)).not.toContain("p丸");
    expect(view(5)).toContain("いま会える刀をすべて見る（6件）");
    expect(view(3).indexOf("p丸")).toBeGreaterThan(view(3).indexOf("s2丸"));
  });

  it("これから会える刀：始まりの日と館を出し、いま会える刀は出さない", () => {
    const out = renderToStaticMarkup(<ComingSwordsView famousIds={[]} swords={swords} exhibitions={list} today="2026-12-23" />);
    expect(out).toContain("次丸");
    expect(out).toContain("1月8日（金）から");
    expect(out).toMatch(/B館(<!-- -->)?（愛知県）/);
    expect(out).not.toContain("B展");
    expect(out).toContain('href="/swords?display=1"');
    expect(out).not.toContain("今丸");
    expect(out).not.toContain("無丸");
  });

  it("これから会える刀：3件まで。なければ、そう書く", () => {
    const ids = Array.from({ length: 8 }, (_, i) => `s${i}`);
    const view = (today: string) =>
      renderToStaticMarkup(
        <ComingSwordsView famousIds={[]} swords={ids.map((id) => sword(id, id))} exhibitions={[show("C", "2027-02-01", "2027-03-01", ids)]} today={today} />,
      );
    expect(view("2026-12-23").match(/class="c-name"/g)).toHaveLength(3);
    expect(view("2027-02-01")).toContain("これから展示が始まる刀は、登録されていません。");
  });

  it("写真で見る刀：会える日の分かっている刀を先に出し、予定のない刀には日付を書かない", () => {
    const photos: PhotoSword[] = ["none", "now", "next"].map((id) => ({
      id,
      heading: `${id}丸`,
      subtitle: "",
      designation: "国宝",
      holderText: "A館",
      intro: id === "now" ? "号の由来。" : undefined,
      image: { src: `/${id}.webp`, srcSet: "", width: 640, height: 60 },
    }));
    const out = renderToStaticMarkup(<PhotoSwordsView photos={photos} photoTotal={35} exhibitions={list} today="2026-12-23" />);
    expect(out.indexOf("now丸")).toBeLessThan(out.indexOf("next丸"));
    expect(out.indexOf("next丸")).toBeLessThan(out.indexOf("none丸"));
    expect(out).toContain("12月27日（日）まで　A館（愛知県）");
    expect(out).toContain("1月8日（金）から　B館（愛知県）");
    expect(out.match(/class="when"/g)).toHaveLength(2);
    expect(out.match(/class="intro"/g)).toHaveLength(1);
  });

  it("展覧会への入口：開催中・開催予定の件数を、今日の日付で数える", () => {
    const text = (today: string) => renderToStaticMarkup(<ExhibitionEntranceView exhibitions={list} today={today} />).replaceAll("<!-- -->", "");
    expect(text("2026-12-23")).toContain('<a href="/exhibitions">展覧会から探す（開催中・開催予定 2件）</a>');
    expect(text("2026-12-28")).toContain("1件");
  });
});

describe("ExhibitionIndexView（展覧会の一覧）", () => {
  const list: IndexExhibition[] = [
    { id: "on", title: "開催中の展", start_date: "2026-09-01", end_date: "2026-10-10", venueText: "館A", confidence: "confirmed" },
    { id: "open", title: "会期未定の展", start_date: "2026-07-02", end_date: null, venueText: "館B", confidence: "unverified" },
    { id: "up", title: "これからの展", start_date: "2026-10-24", end_date: "2026-12-20", venueText: "館C", confidence: "confirmed", notes: ["出品：太刀"] },
    { id: "old", title: "終わった展", start_date: "2026-01-01", end_date: "2026-02-01", venueText: "館D", confidence: "confirmed" },
    { id: "older", title: "前に終わった展", start_date: "2025-01-01", end_date: "2025-02-01", venueText: "館E", confidence: "confirmed" },
  ];

  it("開催中・開催予定・終了に分け、開催予定は開始日を「から」で出す", () => {
    const out = renderToStaticMarkup(<ExhibitionIndexView exhibitions={list} today="2026-10-07" endedLimit={1} />);
    expect(out.indexOf("開催中の展")).toBeLessThan(out.indexOf("これからの展"));
    expect(out.indexOf("これからの展")).toBeLessThan(out.indexOf("終わった展"));
    expect(out).toContain("<b>10.24</b><small>（土）から</small>");
    expect(out).toContain("出品：太刀");
    expect(out).not.toContain("前に終わった展");
    expect(out).not.toContain("あと");
  });

  it("終了日が近い開催中の展覧会は朱、終了日が未定なら開始日と会期未定を出す", () => {
    const out = renderToStaticMarkup(<ExhibitionIndexView exhibitions={list} today="2026-10-07" groups={["ongoing"]} />);
    expect(out).toContain('<div class="date" data-soon=""><b>10.10</b>');
    expect(out).toContain("<b>7.02</b><small>（木）から</small>");
    expect(out).toContain("会期未定（公式サイトで確認）");
    expect(out).not.toContain("これからの展");
  });

  describe("短い形（/exhibitions）", () => {
    const brief = (exhibitions: IndexExhibition[], today = "2026-10-07") =>
      renderToStaticMarkup(<ExhibitionIndexView exhibitions={exhibitions} today={today} endedLimit={1} brief />);
    const names = ["膝丸", "髭切", "鬼丸国綱", "大典太"];
    const famous = {
      periods: [],
      exhibits: names.map((id) => ({ sword_id: id })),
      famousSwords: names.map((id) => ({ id, name: id })),
    };

    it("会期の行を出さない。会期未定・延期・要確認・常設は、短い言葉で示す", () => {
      const out = brief([
        ...list,
        { id: "late", title: "延びた展", start_date: "2026-11-01", end_date: "2026-11-30", status: "postponed", venueText: "館F", confidence: "confirmed" },
        { id: "always", title: "いつもの展示", start_date: "2026-01-01", end_date: null, permanent: true, venueText: "館G", confidence: "confirmed" },
      ]);
      expect(out).not.toMatch(/\d+年\d+月/);
      expect(out).toMatch(/会期未定の展<\/a> <span[^>]*>会期未定<\/span><span class="kakunin"[^>]*>要確認/);
      expect(out).toMatch(/延びた展<\/a> <span[^>]*>延期<\/span>/);
      expect(out).toContain("<b>常設</b>");
      expect(out.match(/会期未定</g)).toHaveLength(1);
      expect(out.match(/見られない日もあります/g)).toHaveLength(1);
      expect(out.match(/下の線は残りの日数/g)).toHaveLength(1);
      expect(out.replaceAll("<!-- -->", "")).toContain("<summary>終了した展覧会（直近の1件）</summary>");
    });

    it("開催中・開催予定は、はじめに5件だけ見せる。残りも HTML に入れ、開いた区分は全部見せる（D-062）", () => {
      const many = Array.from({ length: 8 }, (_, i) => ({ ...list[0], id: `on${i}`, title: `展${i}` }));
      const out = brief(many).replaceAll("<!-- -->", "");
      expect(out.match(/data-rest=""/g)).toHaveLength(3);
      expect(out).toContain("展7");
      expect(out).toContain("開催中をすべて表示する（8件）");
      // 残りがわずかなら、区切らない
      expect(brief(many.slice(0, 7))).not.toContain("data-rest");
      const open = renderToStaticMarkup(<ExhibitionIndexView exhibitions={many} today="2026-10-07" brief opened={["ongoing"]} />);
      expect(open).not.toContain("data-rest");
      expect(open).not.toContain("すべて表示する");
      // 館や刀匠のページの形では、区切らない
      expect(renderToStaticMarkup(<ExhibitionIndexView exhibitions={many} today="2026-10-07" />)).not.toContain("data-rest");
    });

    it("開催予定は、左の日付の下に終わりの日も出す。延期と会期未定には出さない", () => {
      const out = brief([
        list[2],
        { id: "late", title: "延びた展", start_date: "2026-11-01", end_date: "2026-11-30", status: "postponed", venueText: "館F", confidence: "confirmed" },
        { id: "open-up", title: "終わりが未定の展", start_date: "2026-11-03", end_date: null, venueText: "館H", confidence: "confirmed" },
      ]);
      expect(out).toContain('<b>10.24</b><small>（土）から</small><small class="until"><span>12.20（日）まで</span></small>');
      expect(out.match(/class="until"/g)).toHaveLength(1);
      expect(out).toMatch(/終わりが未定の展<\/a> <span[^>]*>会期未定<\/span>/);
    });

    it("1年以上先の日付には、年を添える", () => {
      const out = brief([
        { ...list[0], end_date: "2028-03-31" },
        { ...list[2], end_date: "2027-10-07" },
        { ...list[2], id: "near", end_date: "2027-10-06" },
      ]);
      expect(out).toContain("<b>3.31</b><small>2028年（金）まで</small>");
      expect(out).toContain('<small class="until"><span>2027年</span><span>10.07（木）まで</span></small>');
      expect(out).toContain('<small class="until"><span>10.06（水）まで</span></small>');
    });

    it("会える有名な刀を3つまで出し、残りは「ほか」。終わった展覧会と、刀のない展覧会には出さない", () => {
      const out = brief([{ ...list[0], famous }, { ...list[3], famous }, list[2]]);
      expect(out.match(/会える有名な刀：/g)).toHaveLength(1);
      expect(out).toContain("会える有名な刀：膝丸、髭切、鬼丸国綱 ほか</span>");
    });

    it("ほかのページの形では、会期の行を出し、刀の行は出さない", () => {
      const out = renderToStaticMarkup(<ExhibitionIndexView exhibitions={[{ ...list[0], famous }]} today="2026-10-07" />);
      expect(out).toContain("2026年9月1日（火）〜10月10日（土）");
      expect(out).not.toContain("会える有名な刀");
    });

    it("地方・県で絞り込める。件数に終了したものは入れず、当てはまるもののない区分は出さない（D-078）", () => {
      const at = (id: string, prefecture: string, base = list[0]) => ({ ...base, id, title: `${id}の展`, prefecture });
      const many = Array.from({ length: 8 }, (_, i) => at(`愛知${i}`, "愛知県"));
      const all = [...many, at("長野", "長野県", list[2]), at("東京", "東京都"), at("岐阜", "岐阜県", list[3])];
      const render = (area = {}) =>
        renderToStaticMarkup(<ExhibitionIndexView exhibitions={all} today="2026-10-07" brief area={area} />).replaceAll("<!-- -->", "");
      expect(render()).toContain("<span>中部</span> <small>9</small>");
      expect(render()).toContain("すべて表示する");
      const chubu = render({ region: "chubu" });
      expect(chubu).toContain("<span>長野県</span> <small>1</small>");
      expect(chubu).not.toContain("<span>岐阜県</span>");
      expect(chubu).toContain("岐阜の展");
      expect(chubu).not.toContain("東京の展");
      expect(chubu).not.toContain("data-rest");
      const nagano = render({ region: "chubu", prefecture: "nagano" });
      expect(nagano).toContain("長野の展");
      expect(nagano).not.toContain('data-group="ongoing"');
      expect(nagano).not.toContain("愛知0の展");
      // 館や刀匠のページの形には、絞り込みを付けない
      expect(renderToStaticMarkup(<ExhibitionIndexView exhibitions={all} today="2026-10-07" />)).not.toContain('class="areas"');
    });

    it("ほかのページの形では、開催予定の左の日付は始まりの日だけ（終わりの日は会期の行にある）", () => {
      const out = renderToStaticMarkup(<ExhibitionIndexView exhibitions={[list[2]]} today="2026-10-07" />);
      expect(out).toContain("<b>10.24</b><small>（土）から</small></div>");
    });
  });
});

describe("ExhibitionInfoView（展覧会の展示情報）", () => {
  const info: ExhibitionInfoData = {
    start_date: "2027-01-24",
    end_date: "2027-03-22",
    periods: [
      { id: "前期", start_date: "2027-01-24", end_date: "2027-02-21" },
      { id: "後期", start_date: "2027-02-23", end_date: "2027-03-22" },
    ],
    venue: { name: "ふくやま美術館", href: "/venues/x" },
    official_url: "https://example.com/",
    verified_at: "2026-10-07",
    confidence: "confirmed",
  };

  it("展示期間の区分を出す。見出しの下に出す状態と会期は、くり返さない", () => {
    const out = renderToStaticMarkup(<ExhibitionInfoView exhibition={info} today="2026-10-07" />);
    expect(out).toContain('data-status="upcoming"');
    expect(out).toContain("<b class=\"font-semibold\">後期</b>　2月23日〜3月22日");
    expect(out).not.toMatch(/>状態<|>会期<|2027年/);
    expect(out).not.toContain("要確認");
    expect(out).not.toContain("展示替え");
  });

  it("区分の登録がなければ行を出さず、展示替えの確認を最終確認日の文にまとめる", () => {
    const out = renderToStaticMarkup(<ExhibitionInfoView exhibition={{ ...info, periods: [] }} today="2027-02-01" />);
    expect(out).not.toContain("展示期間の区分");
    expect(out).toMatch(/最終確認日：.*2026年10月7日.*展示替えの有無は、<a[^>]*>展覧会の公式ページ<\/a>でご確認ください。/);
  });

  it("未確認の情報には注意欄を出す", () => {
    const out = renderToStaticMarkup(<ExhibitionInfoView exhibition={{ ...info, confidence: "unverified", periods: [] }} today="2027-02-01" />);
    expect(out).toContain('data-status="ongoing"');
    expect(out).toContain('class="warn"');
  });
});

describe("ExhibitionStatusLabel（展覧会のページの見出しの下の状態）", () => {
  it("開催予定・開催中・終了・延期・中止を、どれも言葉で出す", () => {
    const text = (today: string, status?: "postponed" | "cancelled") =>
      renderToStaticMarkup(
        <ExhibitionStatusLabel exhibition={{ start_date: "2027-01-24", end_date: "2027-03-22", status }} buildToday={today} />,
      ).replace(/<[^>]*>/g, "");
    expect(text("2027-01-23")).toBe("開催予定");
    expect(text("2027-01-24")).toBe("開催中");
    expect(text("2027-03-23")).toBe("終了");
    expect(text("2027-02-01", "postponed")).toBe("延期");
    expect(text("2027-02-01", "cancelled")).toBe("中止");
  });
});

describe("SwordIndexView", () => {
  const swords = [
    { id: "s", heading: "三日月宗近", subtitle: "太刀 銘 三条", designation: "国宝" as const, smiths: [], holderText: "東京国立博物館" },
    { id: "t", heading: "雷切丸", subtitle: "脇指 無銘", designation: "不明" as const, smiths: [], holderText: "立花家史料館" },
  ];
  const exhibitions = [
    {
      id: "x",
      start_date: "2026-12-22",
      end_date: "2027-01-27",
      periods: [],
      exhibits: [{ sword_id: "t" }],
      title: "名刀展",
      venueName: "館X",
      prefecture: "福岡県",
      confidence: "confirmed" as const,
    },
  ];
  const render = (filter: { display: boolean; designated: boolean }, today = "2026-12-22", sort: "famous" | "kana" = "famous") =>
    renderToStaticMarkup(
      <SwordIndexView
        swords={swords}
        exhibitions={exhibitions}
        today={today}
        famousIds={["t"]}
        orderNote="号のない刀は後ろです。"
        filter={filter}
        sort={sort}
      />,
    );

  const none = { display: false, designated: false };

  it("「有名な刀から」は指定の順、「五十音順」は渡された順。説明は一覧の下に置く", () => {
    const famous = render(none);
    expect(famous.indexOf("雷切丸")).toBeLessThan(famous.indexOf("三日月宗近"));
    expect(famous.indexOf("「有名な刀から」は、運営者の選定です。")).toBeGreaterThan(famous.indexOf("</table>"));
    const kana = render(none, "2026-12-22", "kana");
    expect(kana.indexOf("三日月宗近")).toBeLessThan(kana.indexOf("雷切丸"));
    expect(kana.indexOf("号のない刀は後ろです。")).toBeGreaterThan(kana.indexOf("</table>"));
  });

  it("件数が多いときは、はじめの60件だけを見せて「すべて表示する」を出す。残りの刀へのリンクも HTML には入れる", () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ ...swords[0], id: `n${i}`, heading: `架空丸${i}` }));
    const view = (count: number, showAll = false) =>
      renderToStaticMarkup(
        <SwordIndexView
          swords={many.slice(0, count)}
          exhibitions={[]}
          today="2026-12-22"
          famousIds={[]}
          orderNote=""
          filter={none}
          sort="kana"
          showAll={showAll}
        />,
      );
    const cut = view(80);
    expect(cut.match(/<tr data-rest="">/g)).toHaveLength(20);
    expect(cut).toMatch(/すべて表示する（(<!-- -->)?80(<!-- -->)?件）/);
    expect(cut).toContain('href="/swords/n79"');
    // 残りがわずかなとき、押したあとは、区切らない
    for (const out of [view(69), view(80, true)]) {
      expect(out).not.toContain("data-rest");
      expect(out).not.toContain("すべて表示する");
    }
  });

  it("絞り込まなくても、展示のある刀にだけ日付と館を出す。展覧会の題名は出さない", () => {
    const out = render(none);
    expect(out).toContain("三日月宗近");
    expect(out).toContain('<span class="until">1月27日まで</span>');
    expect(out).toContain("館X（福岡県）");
    expect(out).not.toContain("名刀展");
    // 予定の分からない刀には何も書かず、意味を一覧の下に1回だけ書く
    expect(out.match(/<td class="c-display" data-label="展示"><\/td>/g)).toHaveLength(1);
    expect(out.match(/日付のない刀は、分かっている展示の予定がありません。/g)).toHaveLength(1);
  });

  it("これから始まる刀は「から」と書き、緑（until）にしない", () => {
    const out = render(none, "2026-12-01");
    expect(out).toContain('<span class="from">12月22日から</span>');
    expect(out).not.toContain('class="until"');
  });

  it("展示で絞ると、展示のある刀だけを同じ形で出し、並び順は選べない", () => {
    const out = render({ display: true, designated: false });
    expect(out).not.toContain("三日月宗近");
    expect(out).toContain("1月27日まで");
    expect(out).toContain("1件");
    expect(out).toContain("展示中は終わりが近い順");
    expect(out).not.toContain("<select");
    expect(render(none)).toContain('<select aria-label="並び順">');
  });

  it("絞り込みの短い言葉には、読み上げ用に元の言葉を添える", () => {
    expect(render(none)).toContain('aria-label="展示あり（展示中・予定の刀だけ）" aria-pressed="false">展示あり</button>');
  });

  const one = (sword: Partial<(typeof swords)[number]> & { alias?: string }) =>
    renderToStaticMarkup(
      <SwordIndexView
        swords={[{ ...swords[1], ...sword }]}
        exhibitions={exhibitions}
        today="2026-12-22"
        famousIds={[]}
        orderNote=""
        filter={none}
        sort="famous"
      />,
    );

  it("展示する館が所蔵先と同じなら、広い画面で館名を2回出さないための印を付ける", () => {
    expect(one({ holderText: "館X" })).toContain('<span class="note" data-own=""><span class="venue-name">館X</span>（福岡県）</span>');
    expect(one({})).toContain('<span class="note">館X（福岡県）</span>');
  });

  it("別名は、長い銘を省いても残せるように、銘と分ける", () => {
    expect(one({ alias: "別名 千鳥" })).toContain(
      '<small data-alias=""><span class="sub">脇指 無銘</span> <span class="alias">別名 千鳥</span></small>',
    );
  });

  it("スマホの3段目は、展示があれば日付と館、なければ「所蔵」を付けた所蔵先にする", () => {
    const out = render(none);
    expect(out).toContain('<td class="c-venue" data-label="所蔵" data-keep="">東京国立博物館</td>');
    expect(out).toContain('<td class="c-venue" data-label="所蔵">立花家史料館</td>');
  });

  it("当てはまる刀がないとき", () => {
    expect(render({ display: true, designated: true })).toContain("当てはまる刀はありません");
  });
});

describe("SwordItem（検索結果の刀）", () => {
  const hit = {
    sword: {
      id: "s",
      heading: "架空丸",
      subtitle: "太刀 銘 架空",
      type: "太刀" as const,
      attributions: [{ smith_id: "a", smith_name: "架空", basis: "極め" as const }],
      goKeys: [],
      keys: [],
      sortKey: "",
    },
    level: 0 as const,
    viaSmith: false,
    viaTerm: false,
  };
  const venue = { id: "a", name: "架空博物館", prefecture: "福岡県" };
  const text = (html: string) => html.replace(/<[^>]*>/g, "");

  it("一覧でも強調表示でも、会えるかどうかの1行を出す", () => {
    const line = { kind: "on_display" as const, lead: "いま会えます", venue, tail: "12月27日（日）まで", unverified: false };
    for (const featured of [false, true]) {
      const out = renderToStaticMarkup(<SwordItem hit={hit} line={line} featured={featured} />);
      expect(text(out)).toContain("いま会えます 架空博物館（福岡県） 12月27日（日）まで");
      expect(out).toContain('data-kind="on_display"');
      expect(out).not.toContain("要確認");
    }
  });

  it("未確認の展示には「要確認」を付ける", () => {
    const line = { kind: "upcoming_exhibition" as const, lead: "1月8日（金）から", venue, tail: null, unverified: true };
    expect(text(renderToStaticMarkup(<SwordItem hit={hit} line={line} />))).toContain("1月8日（金）から 架空博物館（福岡県） 要確認");
  });

  it("予定がなければ、館を出さない", () => {
    const line = { kind: "none" as const, lead: "展示の予定は見つかっていません", venue: null, tail: null, unverified: false };
    expect(text(renderToStaticMarkup(<SwordItem hit={hit} line={line} />))).toBe("架空丸太刀 銘 架空展示の予定は見つかっていません");
  });

  const none = { kind: "none" as const, lead: "予定なし", venue: null, tail: null, unverified: false };
  const show = (over: Partial<typeof hit> & { alias?: string }, featured = false) =>
    text(renderToStaticMarkup(<SwordItem hit={{ ...hit, ...over }} line={none} featured={featured} />));

  it("刀匠は、刀匠名で探して見つかったときだけ、帰属の区別を付けて出す", () => {
    expect(show({})).not.toContain("刀匠");
    expect(show({ viaSmith: true })).toBe("架空丸太刀 銘 架空予定なし刀匠：架空〔極め〕");
  });

  it("号がない刀は、名前の横に刀匠を出す（刀匠名で探しても、行を足さない）", () => {
    const sword = { ...hit.sword, heading: "刀 無銘", subtitle: "" };
    for (const viaSmith of [false, true]) expect(show({ sword, viaSmith })).toBe("刀 無銘架空〔極め〕予定なし");
    expect(show({ sword: { ...sword, attributions: [] } })).toBe("刀 無銘予定なし");
  });

  it("別名で見つかったときは、強調表示では札に、一覧では名前の横に、その別名を出す", () => {
    expect(show({}, true)).toContain("名前が一致した刀架空丸");
    expect(show({ alias: "髭架空" }, true)).toBe("別名 髭架空架空丸太刀 銘 架空予定なし");
    expect(show({ alias: "髭架空" })).toBe("架空丸別名 髭架空　太刀 銘 架空予定なし");
  });

  it("所蔵先は、予定の分からない刀にだけ出す。見分けの付かない刀には、予定があっても出す", () => {
    const sword = { ...hit.sword, holder: "架空寺" } as typeof hit.sword;
    expect(show({ sword })).toBe("架空丸太刀 銘 架空予定なし所蔵：架空寺");
    const soon = { kind: "upcoming_exhibition" as const, lead: "1月8日（金）から", venue, tail: null, unverified: false };
    const at = (over: object) => text(renderToStaticMarkup(<SwordItem hit={{ ...hit, sword: { ...sword, ...over } }} line={soon} />));
    expect(at({})).not.toContain("所蔵");
    expect(at({ twin: true })).toContain("所蔵：架空寺");
  });
});

describe("PrefectureSection（都道府県名で探した結果）", () => {
  const venue = { id: "a", name: "架空博物館", prefecture: "福岡県" };
  const render = (result: Parameters<typeof PrefectureSection>[0]["result"]) =>
    renderToStaticMarkup(<PrefectureSection name="福岡県" result={result} />);

  it("会える刀と、館のページへのリンクを出す", () => {
    const sword = { id: "s", heading: "架空丸", subtitle: "太刀", type: "太刀" as const, attributions: [], goKeys: [], keys: [], sortKey: "" };
    const line = { kind: "on_display" as const, lead: "いま会えます", venue, tail: "12月27日（日）まで", unverified: false };
    const out = render({ swords: [{ sword, line }], venues: [venue] });
    expect(out.replace(/<[^>]*>/g, "")).toContain("福岡県で会える刀（1件）");
    expect(out).toContain('href="/swords/s"');
    expect(out).toContain('<a href="/venues/a">架空博物館</a>');
    // 都道府県名は見出しにあるので、刀の行では繰り返さない
    expect(out).not.toContain("（福岡県）");
  });

  it("会える刀や館がなければ、そう書く", () => {
    const text = (html: string) => html.replace(/<[^>]*>/g, "");
    expect(text(render({ swords: [], venues: [venue] }))).toContain("福岡県で会える刀は、いまのところ見つかっていません。福岡県の館：架空博物館");
    expect(text(render({ swords: [], venues: [] }))).toContain("福岡県の館は、まだ登録がありません。");
  });
});

describe("館の名前で探した結果（D-068）", () => {
  const venue = { id: "a", name: "架空博物館", prefecture: "福岡県" };
  const text = (html: string) => html.replace(/<!-- -->|<[^>]*>/g, "");

  it("会える刀と、館のページへのリンクを出す。館名は見出しにあるので、刀の行では繰り返さない", () => {
    const sword = { id: "s", heading: "架空丸", subtitle: "太刀", type: "太刀" as const, attributions: [], goKeys: [], keys: [], sortKey: "" };
    const line = { kind: "on_display" as const, lead: "いま会えます", venue, tail: "12月27日（日）まで", unverified: false };
    const out = renderToStaticMarkup(<VenueSection venue={venue} swords={[{ sword, line }]} />);
    expect(text(out)).toBe("館（1件）架空博物館福岡県架空博物館で会える刀（1件）架空丸太刀いま会えます 12月27日（日）まで");
    expect(out).toContain('href="/swords/s"');
    expect(out).toContain('href="/venues/a"');
  });

  it("会える刀がなくても、館のページへのリンクは出す", () => {
    const out = renderToStaticMarkup(<VenueSection venue={venue} swords={[]} />);
    expect(out).toContain('href="/venues/a"');
    expect(text(out)).toContain("架空博物館で会える刀は、いまのところ見つかっていません。");
  });

  it("名前の一部が一致した館は、リンクだけを10館まで並べる", () => {
    const venues = Array.from({ length: 12 }, (_, i) => ({ ...venue, id: `v${i}`, name: `架空館${i}` }));
    const out = renderToStaticMarkup(<VenueLinks venues={venues} />);
    expect(text(out)).toContain("館（12件）");
    expect(out.match(/<a /g)).toHaveLength(10);
    expect(text(out)).toContain("ほか 2 件");
  });
});

describe("月・地方・指定・まとまりの呼び名で探した結果（D-080）", () => {
  const venue = { id: "a", name: "架空博物館", prefecture: "福岡県" };
  const text = (html: string) => html.replace(/<!-- -->|<[^>]*>/g, "");
  const line = { kind: "upcoming_exhibition" as const, lead: "1月8日（金）から", venue, tail: "3月20日（土）まで", unverified: false };
  const row = (id: string) => ({
    hit: { sword: { id, heading: "架空丸", subtitle: "太刀", type: "太刀" as const, attributions: [], goKeys: [], keys: [], sortKey: "" }, level: 0 as const, viaSmith: false, viaTerm: false },
    line,
  });
  const base = { title: "1月に会える刀", swords: [row("s")], lost: [], areas: [], past: false, unconfirmed: 0 };

  it("見出しに何の結果かと件数を書き、30件を超えたら、絞り込み方を添える", () => {
    expect(text(renderToStaticMarkup(<WordsSection result={base} />))).toBe("1月に会える刀（1件）架空丸太刀1月8日（金）から 架空博物館（福岡県） 3月20日（土）まで");
    const many = { ...base, swords: Array.from({ length: 32 }, (_, i) => row(`s${i}`)) };
    const out = renderToStaticMarkup(<WordsSection result={many} hint="1月 京都" />);
    expect(out.match(/<li>/g)).toHaveLength(30);
    expect(text(out)).toContain("ほか 2 件。「1月 京都」のように、言葉を足すと絞り込めます。");
  });

  it("会える刀がないとき、過ぎた月のとき、展示日の分からない刀があるとき", () => {
    expect(text(renderToStaticMarkup(<WordsSection result={{ ...base, swords: [], unconfirmed: 3 }} />))).toBe("1月に会える刀いまのところ見つかっていません。展示日が分からない刀（3件）は、入れていません。");
    expect(text(renderToStaticMarkup(<WordsSection result={{ ...base, swords: [], past: true }} />))).toContain("過ぎた月の展示は出していません。");
  });

  it("目録は国宝と重要文化財をまとめて絞るので、リンクに件数を書かない", () => {
    const out = renderToStaticMarkup(<WordsSection result={{ ...base, title: "国宝" }} catalog />);
    expect(out).toContain('<a href="/swords?designated=1">目録で、国宝と重要文化財をまとめて見る</a>');
  });

  it("地方：含めた県を書き、刀の行には県名を添える。館は10館まで", () => {
    const area = { name: "九州", prefectures: ["福岡県", "佐賀県"] };
    const venues = Array.from({ length: 12 }, (_, i) => ({ ...venue, id: `v${i}`, name: `架空館${i}` }));
    const out = renderToStaticMarkup(<PrefectureSection name="九州" area={area} result={{ swords: [{ sword: row("s").hit.sword, line }], venues }} />);
    expect(text(out)).toContain("九州で会える刀（1件）九州：福岡・佐賀架空丸");
    expect(text(out)).toContain("架空博物館（福岡県）");
    expect(out.match(/href="\/venues\//g)).toHaveLength(10);
    expect(text(out)).toContain("ほか 2 件");
  });

  it("まとまり：失われた刀も入れて数え、リンクにしない。出典を出す", () => {
    const lost = { id: "l", name: "焼失丸", state: "失われた" as const, text: "焼けた。", sources: [], checked: "2026-12-30", keys: [] };
    const group = { id: "g", name: "架空三剣", text: "名刀。", swordIds: ["s"], sources: [{ url: "https://example.com/", title: "架空の目録" }], checked: "2026-12-30", keys: [] };
    const out = renderToStaticMarkup(<GroupSection group={group} members={{ swords: [row("s")], lost: [lost] }} />);
    expect(text(out)).toContain("架空三剣（2口）名刀。架空丸");
    expect(text(out)).toContain("焼失丸失われた刀焼けた。出典（2026年12月30日確認）：架空の目録 ↗");
    expect(out.match(/href="\/swords\//g)).toHaveLength(1);
  });
});

describe("検索で何も見つからなかったとき（D-068）", () => {
  const render = (suggestions: string[]) => renderToStaticMarkup(<NotFound query="架空切" suggestions={suggestions} onChoose={() => {}} />);
  const text = (html: string) => html.replace(/<!-- -->|<[^>]*>/g, "");

  it("近い名前の候補、情報提供のフォーム、目録の順に出す", () => {
    const out = render(["架空丸", "架空国"]);
    expect(text(out)).toBe("「架空切」は見つかりませんでした。もしかして：架空丸架空国載っていない刀もあります。情報を送る ↗刀剣の目録を見る");
    expect(out.match(/<button/g)).toHaveLength(2);
    expect(out).toMatch(/href="https:\/\/docs\.google\.com\/forms\//);
    expect(out).toContain('href="/swords"');
  });

  it("候補がなければ、「もしかして」を出さない", () => {
    expect(text(render([]))).not.toContain("もしかして");
  });
});

describe("失われた刀などの答え（D-069）", () => {
  const text = (html: string) => html.replace(/<!-- -->|<[^>]*>/g, "");
  const lost = {
    id: "lost-a",
    name: "八雲藤四郎",
    reading: "やくもとうしろう",
    state: "失われた" as const,
    text: "架空の城で焼けたと伝わる。",
    copies: [{ text: "写しがある。", venue_id: "a" }],
    sources: [{ url: "https://example.com/1", title: "架空の目録" }, { url: "https://example.com/2", title: "架空博物館" }],
    checked: "2026-12-25",
    keys: [],
  };
  const venues = [{ id: "a", name: "架空博物館", prefecture: "福岡県" }];

  it("状態・名前・説明・写し・出典の順に出す。刀のページへのリンクは付けない", () => {
    const out = renderToStaticMarkup(<LostAnswer lost={lost} venues={venues} />);
    expect(text(out)).toBe(
      "失われた刀八雲藤四郎やくもとうしろう架空の城で焼けたと伝わる。写しがある。 架空博物館（福岡県）出典（2026年12月25日確認）：架空の目録 ↗、架空博物館 ↗",
    );
    expect(out).toContain('href="/venues/a"');
    expect(out).not.toContain("/swords/");
  });

  it("言い伝えの刀は、状態の言葉をそのまま出す", () => {
    const out = renderToStaticMarkup(<LostAnswer lost={{ ...lost, state: "言い伝え・物語の中の刀", copies: undefined }} venues={[]} />);
    expect(text(out)).toMatch(/^言い伝え・物語の中の刀八雲/);
  });

  it("ほかの刀も見つかったときは、名前だけを並べる", () => {
    const out = renderToStaticMarkup(<LostNames hits={[{ lost, level: 2 }]} onChoose={() => {}} />);
    expect(text(out)).toBe("失われた刀・所在の分からない刀など（1件）八雲藤四郎");
  });
});

describe("展示日の分からない出品の表示（D-032）", () => {
  const announced: SwordExhibitionView = {
    ...exhibitions[0],
    id: "uesugi",
    title: "郷土刀展",
    start_date: "2026-12-05",
    end_date: "2027-01-17",
    periods: [],
    exhibits: [{ sword_id: "s", dates_unconfirmed: true }],
  };

  it("刀のページ：「出品予定」と表示し、「いま会えます」とは出さない", () => {
    const out = render("2026-12-22", [announced]);
    expect(out).toContain('data-status="announced"');
    expect(text(lead("2026-12-22", [announced]))).toMatch(/^出品予定 展示日は 要確認 /);
    expect(lead("2026-12-22", [announced])).toContain("会期 ");
    expect(out).toContain("展示替えがあり、この刀の展示日は公式ページに記載がありません");
    expect(out).toContain("観覧料");
    expect(out).not.toContain("いま会えます");
    expect(out).not.toContain("全期間");
  });

  it("刀のページ：「ほかの展示の予定」でも展示日は要確認と分かる", () => {
    const out = render("2026-12-22", [announced, { ...exhibitions[1], periods: [], exhibits: [{ sword_id: "s" }] }]);
    expect(out).toContain('data-status="upcoming_exhibition"');
    expect(out).toContain("出品予定（展示日は要確認。");
  });

  const swords: (NowSword & { holderText: string })[] = [
    { id: "s", heading: "架空丸", subtitle: "刀", designation: "国宝", smiths: [], holderText: "個人蔵" },
  ];
  const list: NowExhibition[] = [{ ...announced, venueName: "館X" }];

  it("目録：展示日は要確認と館を出し、会える日付のようには書かない", () => {
    const view = (display: boolean) =>
      renderToStaticMarkup(
        <SwordIndexView
          swords={swords}
          exhibitions={list}
          today="2026-12-22"
          orderNote=""
          famousIds={[]}
          sort="famous"
          filter={{ display, designated: false }}
        />,
      );
    for (const out of [view(true), view(false)]) {
      expect(out).toMatch(/展示日は<span class="kakunin"[^>]*>要確認<\/span>/);
      expect(out).toContain("館X");
      expect(out).not.toMatch(/class="(until|from)"/);
    }
  });

  it("トップの「いま会える刀」には出さない", () => {
    const out = renderToStaticMarkup(<NowOnDisplayView famousIds={[]} swords={swords} exhibitions={list} today="2026-12-22" />);
    expect(out).not.toContain("架空丸");
  });
});

describe("館のお知らせ（D-033）", () => {
  const notices = [
    {
      text: "本館2〜3室は閉室します。",
      start_date: "2026-12-14",
      end_date: "2027-04-25",
      sources: [{ url: "https://example.com/n", retrieved_at: "2026-12-22" }],
    },
  ];
  const venue = { name: "東京国立博物館", href: "/venues/tnm" };

  it("期間中は公式ページへのリンクと最終確認日を付けて出し、終了後は出さない", () => {
    const html = renderToStaticMarkup(<VenueNoticesView groups={[{ venue, notices }]} today="2027-04-25" />);
    expect(html).toContain("https://example.com/n");
    expect(html).toContain("最終確認日：2026年12月22日");
    expect(renderToStaticMarkup(<VenueNoticesView groups={[{ venue, notices }]} today="2027-04-26" />)).toBe("");
  });

  it("展覧会の一覧では、有効なものの件数だけを見せて畳む。中身は同じ", () => {
    const old = { ...notices[0], end_date: "2026-12-20" };
    const compact = (today: string) =>
      renderToStaticMarkup(<VenueNoticesView groups={[{ venue, notices: [...notices, old] }]} heading="館のお知らせ" compact today={today} />);
    const html = compact("2026-12-22");
    expect(html).toMatch(/^<details class="notice"><summary[^>]*>館のお知らせ（(<!-- -->)?1(<!-- -->)?件）<\/summary>/);
    expect(html).toContain("期間：2026年12月14日〜2027年4月25日");
    expect(html).toContain("https://example.com/n");
    expect(html).toContain("最終確認日：2026年12月22日");
    expect(compact("2027-04-26")).toBe("");
  });

  it("刀剣ページでは、展示の予定がないときだけ所蔵館のお知らせを出す", () => {
    const render = (list: SwordExhibitionView[]) =>
      renderToStaticMarkup(
        <SwordExhibitView
          swordId="s"
          holder={{ text: "東京国立博物館" }}
          holderNotices={{ venue, notices }}
          exhibitions={list}
          today="2026-12-22"
        />,
      );
    expect(render([])).toContain("所蔵館のお知らせ");
    expect(render(exhibitions)).not.toContain("所蔵館のお知らせ");
  });
});

describe("同じ刀匠の別の作に会える展覧会（D-067）", () => {
  type Data = NonNullable<Parameters<typeof SwordExhibitView>[0]["sameSmith"]>;
  const work = (id: string, end_date: string, rows: Data["exhibitions"][number]["rows"]): Data["exhibitions"][number] => ({
    id, start_date: "2026-12-01", end_date, periods: [], status: undefined, permanent: undefined, confidence: "confirmed", rows, venueName: `${id}館`, prefecture: "高知県",
  });
  const smith = { id: "a", name: "吉行", basis: "在銘" as const };
  const view = (sameSmith: Data | undefined, today = "2026-12-25", list: SwordExhibitionView[] = []) =>
    renderToStaticMarkup(<SwordExhibitView swordId="s" holder={{ text: "館" }} sameSmith={sameSmith} exhibitions={list} today={today} />);
  const row = { smithId: "a" };

  it("予定がないときだけ、「この刀とは別の」を付けて出す", () => {
    const data: Data = { smiths: [smith], exhibitions: [work("甲", "2027-04-04", [row])] };
    expect(text(view(data))).toBe("この刀の展示情報 同じ刀匠 この刀とは別の、 吉行の作に会える展覧会 甲館 （高知県） 2027年4月4日（日）まで");
    expect(view(data)).toContain('href="/exhibitions/甲"');
    expect(view(data, "2026-10-07", exhibitions)).not.toContain("この刀とは別の");
  });

  it("該当がなければ、行も表も残さない", () => {
    const empty = '<div data-status="none"></div>';
    expect(view(undefined)).toBe(empty);
    expect(view({ smiths: [smith], exhibitions: [work("甲", "2026-12-24", [row])] })).toBe(empty);
  });

  it("2件を超えたら、残りは刀匠のページへ送る", () => {
    const three = ["甲", "乙", "丙"].map((id, i) => work(id, `2027-0${i + 1}-01`, [row]));
    expect(view({ smiths: [smith], exhibitions: three })).toContain('<a href="/smiths/a#h-exhibitions">吉行のほかの展覧会を見る</a>');
    expect(view({ smiths: [smith], exhibitions: three })).not.toContain("丙館");
    expect(view({ smiths: [smith], exhibitions: three.slice(1) })).not.toContain("ほかの展覧会");
  });

  it("「伝」の作しかなければ「伝○○」。展覧会で違うときは、それぞれに添える", () => {
    const den = work("甲", "2027-01-01", [{ ...row, tradition: true }]);
    expect(text(view({ smiths: [smith], exhibitions: [den] }))).toContain("この刀とは別の、 伝吉行の作に会える");
    const mixed = text(view({ smiths: [smith], exhibitions: [den, work("乙", "2027-02-01", [row])] }));
    expect(mixed).toContain("この刀とは別の、 吉行の作に会える");
    expect(mixed).toMatch(/甲館.*まで　伝吉行の作.*乙館.*まで　吉行の作/);
  });

  it("この刀が「伝」なら「同じ刀匠」と言い切らない。説の分かれる刀は、どちらの作かを添える", () => {
    const b = { id: "b", name: "信国", basis: "伝" as const };
    const out = text(view({ smiths: [{ ...smith, basis: "伝" }, b], exhibitions: [work("甲", "2027-01-01", [row]), work("乙", "2027-02-01", [{ smithId: "b" }])] }));
    expect(out).toContain("伝わる刀匠 この刀とは別の、 吉行か信国の作に会える展覧会");
    expect(out).toMatch(/甲館.*吉行の作 乙館.*信国の作/);
    expect(out).not.toContain("同じ刀匠");
  });
});

describe("見出しの横の別名（D-065）", () => {
  const known: NowSword = { id: "s", heading: "鬼切丸", knownAs: "髭切", subtitle: "太刀", designation: "重要文化財", smiths: [] };
  const plain: NowSword = { id: "t", heading: "膝丸", subtitle: "太刀", designation: "重要文化財", smiths: [] };
  const ex: NowExhibition = {
    id: "x", title: "展", venueName: "館A", start_date: "2027-01-08", end_date: "2027-03-18", periods: [], confidence: "confirmed",
    exhibits: [{ sword_id: "s" }, { sword_id: "t" }],
  };
  const name = '鬼切丸<span class="known-as">（髭切）</span></a>';

  it("トップ：これから会える刀・いま会える刀の名前に添える。別名を選んでいない刀には何も足さない", () => {
    const props = { swords: [known, plain], famousIds: [], exhibitions: [ex] };
    for (const html of [
      renderToStaticMarkup(<ComingSwordsView {...props} today="2026-12-25" />),
      renderToStaticMarkup(<NowOnDisplayView {...props} today="2027-01-08" />),
    ]) {
      expect(html.replace(/<!-- -->/g, "")).toContain(name);
      expect(html.match(/known-as/g)).toHaveLength(1);
    }
  });

  it("目録：名前に添える", () => {
    const html = renderToStaticMarkup(
      <SwordIndexView
        swords={[{ ...known, holderText: "北野天満宮", alias: "別名 鬼切" }]}
        exhibitions={[]}
        today="2026-12-25"
        famousIds={[]}
        orderNote=""
        filter={{ display: false, designated: false, photo: false }}
        sort="famous"
      />,
    );
    expect(html.replace(/<!-- -->/g, "")).toContain(name);
    expect(html).toContain("別名 鬼切");
  });
});

describe("休館日の注意（D-066）", () => {
  const usual = "休館日のある館があります。";
  const yearEnd = "年末年始は休む館があります。";
  const guide_url = "https://example.com/guide";
  const long: SwordExhibitionView[] = [{ ...exhibitions[0], end_date: "2027-01-31", periods: [], exhibits: [{ sword_id: "s" }] }];
  const withGuide = long.map((e) => ({ ...e, venue: { name: "館A", guide_url } }));

  it("刀のページの先頭：いま展示中のときだけ、時期に合う文を1回出す", () => {
    for (const [today, shown, hidden] of [
      ["2026-12-20", usual, yearEnd],
      ["2026-12-21", yearEnd, usual],
      ["2027-01-07", yearEnd, usual],
      ["2027-01-08", usual, yearEnd],
    ]) {
      const out = lead(today, long);
      expect(out.split(shown)).toHaveLength(2);
      expect(out).not.toContain(hidden);
    }
    const announced = [{ ...long[0], exhibits: [{ sword_id: "s", dates_unconfirmed: true as const }] }];
    for (const out of [lead("2026-08-01", long), lead("2027-02-01", long), lead("2026-12-31", announced), lead("2026-12-31", [])]) {
      expect(out).not.toContain("closed-day");
    }
  });

  it("館の利用案内へリンクし、なければ展覧会の公式ページへリンクする", () => {
    expect(lead("2026-12-31", withGuide)).toContain(`<a href="${guide_url}" rel="noopener noreferrer" target="_blank">公式の利用案内</a>`);
    expect(lead("2026-12-31", long)).toContain('<a href="https://example.com/ex" rel="noopener noreferrer" target="_blank">展覧会の公式ページ</a>');
  });

  it("展示の欄では、先頭に出した注意と利用案内へのリンクをくり返さない。公式ページへのリンクは残す", () => {
    for (const confidence of ["confirmed", "unverified"] as const) {
      const out = render("2026-12-31", withGuide.map((e) => ({ ...e, confidence })));
      expect(out).not.toContain(guide_url);
      expect(out).not.toContain("お出かけ前に");
      expect(out).toContain("https://example.com/ex");
      expect(out).toContain("最終確認日：2026年10月7日");
    }
  });

  it("トップの「いま会える刀」：欄に1回だけ出す。展示中の刀がなければ出さない", () => {
    const sword = (id: string): NowSword => ({ id, heading: id, subtitle: "", designation: "未指定", smiths: [] });
    const ex: NowExhibition = { ...long[0], venueName: "館A", exhibits: [{ sword_id: "a" }, { sword_id: "b" }] };
    const now = (today: string) =>
      renderToStaticMarkup(<NowOnDisplayView swords={[sword("a"), sword("b")]} famousIds={[]} exhibitions={[ex]} today={today} />);
    expect(now("2026-12-31").split(yearEnd)).toHaveLength(2);
    expect(now("2027-01-09").split(usual)).toHaveLength(2);
    expect(now("2027-01-09")).not.toContain(yearEnd);
    expect(now("2027-02-01")).not.toContain("closed-day");
  });
});

describe("年末年始の休館中（D-079）", () => {
  const closures = [{ start_date: "2026-12-28", end_date: "2026-12-31" }];
  const guide_url = "https://example.com/guide";
  const ex: SwordExhibitionView = { ...exhibitions[0], end_date: "2027-01-31", periods: [], exhibits: [{ sword_id: "s" }], closures };
  const closed = [{ ...ex, venue: { name: "館A", prefecture: "岡山県", guide_url } }];
  const note = "休館中と分かった館の刀は、下に入れていません。";

  it("刀のページの先頭：「いま会えます」と緑を使わず、休館の最終日・館・展示の終わりを出す", () => {
    const out = lead("2026-12-30", closed);
    expect(text(out)).toBe("年末年始の休館中 12月31日（木）まで休館 館A（岡山県） 展示は1月31日（日）まで お出かけ前に 公式の利用案内 をご確認ください。");
    expect(out).not.toContain('data-tone="ok"');
    expect(text(lead("2027-01-01", closed))).toContain("いま会えます 1月31日（日）まで");
  });

  it("刀のページの先頭：休館の最終日が来年なら、年を付ける", () => {
    expect(text(lead("2026-12-30", [{ ...closed[0], closures: [{ start_date: "2026-12-28", end_date: "2027-01-03" }] }]))).toContain("2027年1月3日（日）まで休館");
  });

  const sword = (id: string): NowSword => ({ id, heading: `${id}丸`, subtitle: "", designation: "未指定", smiths: [] });
  const shows: NowExhibition[] = [
    { ...ex, id: "closed", venueName: "館A", exhibits: [{ sword_id: "a" }] },
    { ...ex, id: "open", venueName: "館B", exhibits: [{ sword_id: "b" }], closures: undefined },
  ];
  const now = (today: string) =>
    renderToStaticMarkup(<NowOnDisplayView swords={[sword("a"), sword("b")]} famousIds={["a"]} exhibitions={shows} today={today} />).replaceAll("<!-- -->", "");

  it("トップ：休館中の刀を一覧に入れず、そのことを1回書く。件数とすべて見るリンクには数える", () => {
    const out = now("2026-12-30");
    expect(out).not.toContain("a丸");
    expect(out).toContain("b丸");
    expect(out.split(note)).toHaveLength(2);
    expect(out).toContain("2件を展示中");
    expect(out).toContain("すべて見る（2件）");
    expect(now("2027-01-01")).toContain("a丸");
    expect(now("2027-01-01")).not.toContain(note);
  });

  it("目録と写真の欄：休館の最終日を書き、目録では緑（until）を使わない", () => {
    const index = renderToStaticMarkup(
      <SwordIndexView
        swords={[{ ...sword("a"), holderText: "館A" }]}
        exhibitions={shows}
        today="2026-12-30"
        famousIds={[]}
        orderNote=""
        filter={{ display: false, designated: false }}
        sort="famous"
      />,
    );
    expect(text(index)).toContain("12月31日まで休館 展示は1月31日まで");
    expect(index).not.toContain('class="until"');
    const photo: PhotoSword = { id: "a", heading: "a丸", subtitle: "", designation: "未指定", holderText: "館A", image: { src: "/a.webp", srcSet: "", width: 640, height: 60 } };
    expect(renderToStaticMarkup(<PhotoSwordsView photos={[photo]} photoTotal={1} exhibitions={shows} today="2026-12-30" />)).toContain(
      "1月31日（日）まで（12月31日（木）まで休館）",
    );
  });
});

describe("館の実用情報（D-040）", () => {
  const link = "開館時間・休館日を確認する";
  const guide_url = "https://example.com/guide";

  it("刀のページ：これから会える会場に利用案内があるときだけ、リンクを出す（展示中は先頭に出す。D-066）", () => {
    const withGuide = exhibitions.map((e) => ({ ...e, venue: { name: "館A", guide_url } }));
    expect(render("2026-11-01", withGuide)).toContain(link);
    expect(render("2026-11-01")).not.toContain(link);
    expect(render("2026-10-07", withGuide)).not.toContain(link);
    expect(render("2027-04-01", withGuide)).not.toContain(link);
  });

  it("展覧会のページ：会期が終わったら出さない", () => {
    const info: ExhibitionInfoData = {
      start_date: "2026-10-01",
      end_date: "2026-10-31",
      periods: [],
      venue: { name: "館A", guide_url },
      official_url: "https://example.com/",
      verified_at: "2026-10-07",
      confidence: "confirmed",
    };
    expect(renderToStaticMarkup(<ExhibitionInfoView exhibition={info} today="2026-10-31" />)).toContain(link);
    expect(renderToStaticMarkup(<ExhibitionInfoView exhibition={info} today="2026-11-01" />)).not.toContain(link);
  });

  it("館のページ：撮影の案内には、必ず注意の文を添える", () => {
    const source = { url: "https://example.com/faq", title: "よくある質問", retrieved_at: "2026-12-22" };
    const html = renderToStaticMarkup(
      <VenueGuide venue={{ guide_url, photography: { text: "一部を除いて撮影できます。", source }, verified_at: "2026-10-07" }} />,
    );
    expect(html).toContain("展覧会や作品によって違います。会場の案内に従ってください");
    expect(html).toContain("最終確認日：2026年12月22日");
    expect(html).toContain("https://example.com/faq");
    expect(renderToStaticMarkup(<VenueGuide venue={{ verified_at: "2026-10-07" }} />)).toBe("");
  });
});

describe("VenueListView（地図の下の館の一覧の絞り込み。D-077）", () => {
  const venue = (id: string, prefecture: string) => ({ id, name: `${id}館`, prefecture, lat: 35, lng: 138, unverified: false });
  const venues = [venue("n", "長野県"), venue("a", "愛知県"), venue("t", "東京都")];
  const data = {
    venues,
    exhibitions: venues.map((v) => ({ id: `x-${v.id}`, title: `${v.id}展`, venue_id: v.id, start_date: "2026-12-01", end_date: "2027-01-31" })),
  };
  const render = (filter = {}) => renderToStaticMarkup(<VenueListView data={data} today="2026-12-27" filter={filter} />);
  const names = (html: string) => [...html.matchAll(/\/venues\/(\w+)"/g)].map((m) => m[1]);

  it("はじめは全館を出し、都道府県の段は出さない", () => {
    expect(names(render())).toEqual(["t", "n", "a"]);
    expect(render()).not.toContain("area-prefs");
  });
  it("地方を選ぶと、館のある県だけが下に並び、一覧もその地方だけになる", () => {
    const html = render({ region: "chubu" });
    expect(names(html)).toEqual(["n", "a"]);
    expect(html).toContain('aria-label="中部地方の都道府県で絞り込む"');
    expect(html).not.toContain("新潟県");
  });
  it("県を選ぶと、その県の館だけになる。見出しと重なる県名は、館名に添えない", () => {
    const html = render({ region: "chubu", prefecture: "nagano" });
    expect(names(html)).toEqual(["n"]);
    expect(html).not.toContain("（長野県）");
  });
  it("館のない地方・県が指定されていたら、絞り込まない", () => {
    expect(names(render({ region: "shikoku" }))).toHaveLength(3);
    expect(names(render({ region: "chubu", prefecture: "gifu" }))).toEqual(["n", "a"]);
  });
});
