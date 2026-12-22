import { describe, expect, it } from "vitest";
import {
  areasText,
  areasWithoutVenues,
  inAreas,
  normalizeAreas,
  parsePlanSearch,
  periodView,
  planResult,
  planSearch,
  selectWholeRegion,
  togglePrefecture,
  toggleRegion,
  toPlanIndex,
  tripPresets,
  tripText,
  venueGuideLink,
  type PlanExhibition,
  type PlanIndex,
  type PlanVenue,
  type Trip,
} from "./plan";
import type { Exhibition, Venue } from "./schema";

const venue = (id: string, prefecture: string, extra: Partial<PlanVenue> = {}): PlanVenue => ({
  id,
  name: `${id}館`,
  prefecture,
  city: "市",
  official_url: `https://example.com/${id}`,
  ...extra,
});

const exhibition = (id: string, venue_id: string, extra: Partial<PlanExhibition> = {}): PlanExhibition => ({
  id,
  title: `${id}展`,
  venue_id,
  start_date: "2027-01-10",
  end_date: "2027-03-10",
  periods: [],
  exhibits: [],
  official_url: `https://example.com/${id}`,
  verified_at: "2026-12-22",
  ...extra,
});

const PERIODS = [
  { id: "前期", start_date: "2027-01-10", end_date: "2027-02-07" },
  { id: "後期", start_date: "2027-02-10", end_date: "2027-03-10" },
];

const sword = (id: string) => ({ id, heading: id, subtitle: "" });

const makeIndex = (venues: PlanVenue[], exhibitions: PlanExhibition[], swordIds: string[]): PlanIndex => ({
  venues,
  prefectures: [...new Set(venues.map((v) => v.prefecture))],
  exhibitions,
  swords: swordIds.map(sword),
});

const day = (date: string): Trip => ({ from: date, to: date });
const days = (from: string, to: string): Trip => ({ from, to });

describe("planResult：会期と展示期間の境目", () => {
  const index = makeIndex(
    [venue("a", "東京都")],
    [
      exhibition("x", "a", {
        periods: PERIODS,
        exhibits: [
          { sword_id: "all" },
          { sword_id: "first", period_ids: ["前期"] },
          { sword_id: "second", period_ids: ["後期"] },
          { sword_id: "both", period_ids: ["前期", "後期"] },
        ],
      }),
    ],
    ["all", "first", "second", "both"],
  );
  const run = (trip: Trip) => planResult(index, { trip, areas: [] }, []);
  const swordsOn = (trip: Trip) => run(trip).venues[0]?.exhibitions[0]?.swords.map((s) => s.sword.id);

  it("会期の初日と最終日は含み、前日と翌日は含まない", () => {
    expect(run(day("2027-01-09")).venues).toEqual([]);
    expect(run(day("2027-01-10")).exhibitionCount).toBe(1);
    expect(run(day("2027-03-10")).exhibitionCount).toBe(1);
    expect(run(day("2027-03-11")).venues).toEqual([]);
  });

  it("期間の端が会期に1日だけ重なる場合も含む", () => {
    expect(run(days("2027-01-05", "2027-01-10")).exhibitionCount).toBe(1);
    expect(run(days("2027-01-05", "2027-01-09")).exhibitionCount).toBe(0);
    expect(run(days("2027-03-10", "2027-03-15")).exhibitionCount).toBe(1);
  });

  it("前期・後期の刀を、その日に展示されているものだけにする", () => {
    expect(swordsOn(day("2027-02-07"))).toEqual(["all", "first", "both"]);
    expect(swordsOn(day("2027-02-10"))).toEqual(["all", "second", "both"]);
    expect(swordsOn(days("2027-02-07", "2027-02-10"))).toEqual(["all", "first", "second", "both"]);
  });

  it("展示されない刀の数と、次に展示が始まる日を出す", () => {
    expect(run(day("2027-02-07")).venues[0].exhibitions[0].off).toEqual({ count: 1, next: "2027-02-10" });
    expect(run(day("2027-02-10")).venues[0].exhibitions[0].off).toEqual({ count: 1, next: null });
  });

  it("前期と後期の間の日は、展覧会は出し、区分のある刀は会える刀に入れない", () => {
    const [ex] = run(days("2027-02-08", "2027-02-09")).venues[0].exhibitions;
    expect(ex.betweenPeriods).toBe(true);
    expect(ex.swords.map((s) => s.sword.id)).toEqual(["all"]);
    expect(ex.off).toEqual({ count: 3, next: "2027-02-10" });
    expect(run(days("2027-02-08", "2027-02-10")).venues[0].exhibitions[0].betweenPeriods).toBe(false);
  });

  it("会期の一部だけが区分になっているとき、区分の前の日を「間」とみなさない", () => {
    const partial = makeIndex([venue("a", "東京都")], [exhibition("x", "a", { periods: [PERIODS[1]] })], []);
    expect(planResult(partial, { trip: day("2027-01-20"), areas: [] }, []).venues[0].exhibitions[0].betweenPeriods).toBe(false);
  });
});

describe("planResult：会期未定・中止・延期・展示日未定", () => {
  it("終了日が未定の展覧会は、開始日から先はずっと出す", () => {
    const index = makeIndex([venue("a", "東京都")], [exhibition("x", "a", { end_date: null, exhibits: [{ sword_id: "s" }] })], ["s"]);
    expect(planResult(index, { trip: day("2027-01-09"), areas: [] }, []).venues).toEqual([]);
    const result = planResult(index, { trip: day("2028-01-01"), areas: [] }, []);
    expect(result.venues[0].exhibitions[0].swords[0].ranges).toEqual([{ start: "2027-01-10", end: null }]);
  });

  it("中止・延期の展覧会は出さない", () => {
    const index = makeIndex(
      [venue("a", "東京都")],
      [exhibition("x", "a", { status: "cancelled" }), exhibition("y", "a", { status: "postponed" })],
      [],
    );
    expect(planResult(index, { trip: days("2027-01-01", "2027-02-01"), areas: [] }, []).venues).toEqual([]);
  });

  it("展示日の分からない刀は、会える刀に数えず分ける。日程の分かる行があればそちらを使う", () => {
    const index = makeIndex(
      [venue("a", "東京都")],
      [
        exhibition("x", "a", {
          periods: PERIODS,
          exhibits: [
            { sword_id: "unknown", dates_unconfirmed: true },
            { sword_id: "dated", dates_unconfirmed: true },
            { sword_id: "dated", period_ids: ["前期"] },
          ],
        }),
      ],
      ["unknown", "dated"],
    );
    const result = planResult(index, { trip: day("2027-01-20"), areas: [] }, []);
    expect(result.swordCount).toBe(1);
    expect(result.venues[0].exhibitions[0].swords.map((s) => s.sword.id)).toEqual(["dated"]);
    expect(result.venues[0].exhibitions[0].announced.map((s) => s.sword.id)).toEqual(["unknown"]);
  });
});

describe("planResult：並び・地域・お知らせ", () => {
  const notice = {
    text: "閉室します。",
    start_date: "2027-01-15",
    end_date: "2027-01-31",
    sources: [{ url: "https://example.com/n", retrieved_at: "2026-12-22" }],
  };
  const index = makeIndex(
    [
      venue("fukuoka", "福岡県"),
      venue("kyoto", "京都府"),
      venue("osaka", "大阪府"),
      venue("tokyo", "東京都"),
      venue("nagano", "長野県", { notices: [notice] }),
    ],
    [
      exhibition("e-tokyo", "tokyo"),
      exhibition("e-osaka", "osaka", { exhibits: [{ sword_id: "oshi1", dates_unconfirmed: true }] }),
      exhibition("e-kyoto", "kyoto", { exhibits: [{ sword_id: "famous" }, { sword_id: "plain" }] }),
      exhibition("e-fukuoka-a", "fukuoka", { start_date: "2027-01-01" }),
      exhibition("e-fukuoka-b", "fukuoka", {
        exhibits: [{ sword_id: "plain" }, { sword_id: "oshi2" }, { sword_id: "famous" }],
      }),
    ],
    ["famous", "oshi1", "oshi2", "plain"],
  );
  const run = (trip: Trip, areas: string[] = [], oshi: string[] = []) => planResult(index, { trip, areas }, oshi);

  it("推しの刀に会える館 → 出品予定の館 → 会える刀がある館 → 展覧会だけの館の順", () => {
    const result = run(day("2027-01-10"), [], ["oshi2", "oshi1"]);
    expect(result.venues.map((v) => [v.venue.id, v.oshi])).toEqual([
      ["fukuoka", "meet"],
      ["osaka", "announced"],
      ["kyoto", null],
      ["tokyo", null],
    ]);
    expect(result.venues[0].exhibitions.map((e) => e.exhibition.id)).toEqual(["e-fukuoka-b", "e-fukuoka-a"]);
    expect(result.venues[0].exhibitions[0].swords.map((s) => [s.sword.id, s.oshi])).toEqual([
      ["oshi2", true],
      ["famous", false],
      ["plain", false],
    ]);
  });

  it("推しの刀がなければ、会える刀がある館を都道府県の順に並べる。同じ刀は1口と数える", () => {
    const result = run(day("2027-01-10"));
    expect(result.venues.map((v) => v.venue.id)).toEqual(["kyoto", "fukuoka", "osaka", "tokyo"]);
    expect(result.swordCount).toBe(3);
    expect(result.exhibitionCount).toBe(5);
  });

  it("地方と都道府県で絞る", () => {
    expect(run(day("2027-01-10"), ["kinki"]).venues.map((v) => v.venue.id)).toEqual(["kyoto", "osaka"]);
    expect(run(day("2027-01-10"), ["kanto", "osaka"]).venues.map((v) => v.venue.id)).toEqual(["osaka", "tokyo"]);
    expect(run(day("2027-01-10"), ["hokkaido"]).venues).toEqual([]);
  });

  it("お知らせは、期間に重なるときだけ出す（展覧会がない館も）", () => {
    expect(run(day("2027-01-14")).noticeVenues).toEqual([]);
    expect(run(days("2027-01-14", "2027-01-15")).noticeVenues.map((n) => n.venue.id)).toEqual(["nagano"]);
    expect(run(day("2027-01-31")).noticeVenues).toHaveLength(1);
    expect(run(day("2027-02-01")).noticeVenues).toEqual([]);
    expect(run(day("2027-01-20"), ["kanto"]).noticeVenues).toEqual([]);
  });
});

describe("periodView", () => {
  const range = [{ start: "2027-01-10", end: "2027-02-28" }];
  it("1日だけ：終わりの日を出し、最終日はその旨を添える", () => {
    expect(periodView(range, day("2027-01-10"))).toEqual({ partial: false, text: "2月28日（日）まで", detail: null });
    expect(periodView(range, day("2027-02-28")).detail).toBe("この日が最終日");
  });

  it("期間：ずっとか、一部の日だけかを分ける", () => {
    expect(periodView(range, days("2027-01-10", "2027-02-28"))).toEqual({
      partial: false,
      text: "期間中ずっと",
      detail: "2月28日（日）まで",
    });
    expect(periodView(range, days("2027-01-09", "2027-01-12"))).toEqual({ partial: true, text: "1月10日（日）から", detail: "2月28日（日）まで" });
    expect(periodView(range, days("2027-02-27", "2027-03-01")).text).toBe("2月28日（日）まで");
    expect(periodView(range, days("2027-01-01", "2027-03-01")).text).toBe("1月10日（日）〜2月28日（日）");
    expect(periodView([{ start: "2027-01-10", end: "2027-01-10" }], days("2027-01-09", "2027-01-11")).text).toBe("1月10日（日）だけ");
  });

  it("展示替えで途切れるときは、両方の期間を出す", () => {
    const split = [
      { start: "2027-01-10", end: "2027-02-07" },
      { start: "2027-02-10", end: "2027-03-10" },
    ];
    expect(periodView(split, days("2027-02-06", "2027-02-11"))).toMatchObject({
      partial: true,
      text: "2月7日（日）まで、2月10日（水）から",
      detail: "3月10日（水）まで",
    });
  });

  it("終了日が未定なら、公式サイトでの確認を添える", () => {
    const open = [{ start: "2027-01-10", end: null }];
    expect(periodView(open, day("2027-01-10")).text).toBe("会期未定（公式サイトで確認）");
    expect(periodView(open, days("2027-01-10", "2027-01-11")).detail).toBe("会期未定（公式サイトで確認）");
    expect(periodView(open, days("2027-01-09", "2027-01-11"))).toEqual({
      partial: true,
      text: "1月10日（日）から",
      detail: "会期未定（公式サイトで確認）",
    });
  });
});

describe("tripPresets", () => {
  const trips = (today: string) => Object.fromEntries(tripPresets(today).map((p) => [p.key, p.trip]));
  it("平日は次の土日、来月は月の初めから終わりまで（年をまたぐ）", () => {
    expect(trips("2026-12-22")).toEqual({
      today: day("2026-12-22"),
      weekend: days("2026-12-26", "2026-12-27"),
      "next-weekend": days("2027-01-02", "2027-01-03"),
      "next-month": days("2027-01-01", "2027-01-31"),
    });
  });
  it("土曜は今日から、日曜は今日だけを今週末にする", () => {
    expect(trips("2026-12-26").weekend).toEqual(days("2026-12-26", "2026-12-27"));
    expect(trips("2026-12-27").weekend).toEqual(day("2026-12-27"));
    expect(trips("2026-12-27")["next-weekend"]).toEqual(days("2027-01-02", "2027-01-03"));
    expect(trips("2026-12-28").weekend).toEqual(days("2027-01-02", "2027-01-03"));
  });
  it("月末でも、来月を飛ばさない", () => {
    expect(trips("2027-01-31")["next-month"]).toEqual(days("2027-02-01", "2027-02-28"));
  });
});

describe("地域の選択", () => {
  it("地方のすべてを選ぶと、その中の都道府県は落とす。知らない値は無視する", () => {
    expect(normalizeAreas(["niigata", "tokyo", "kanto", "xxx", "", "niigata"])).toEqual(["kanto", "niigata"]);
    expect(normalizeAreas(["hokkaido"])).toEqual(["hokkaido"]);
  });
  it("地方を選ぶ・外す", () => {
    expect(toggleRegion([], "kinki")).toEqual(["kinki"]);
    expect(toggleRegion(["kanto", "osaka", "kyoto"], "kinki")).toEqual(["kanto"]);
    expect(toggleRegion(["hokkaido"], "hokkaido")).toEqual([]);
  });
  it("都道府県で絞り、なくなったら地方のすべてに戻す", () => {
    expect(togglePrefecture(["kinki"], "osaka")).toEqual(["osaka"]);
    expect(togglePrefecture(["osaka"], "kyoto")).toEqual(["kyoto", "osaka"]);
    expect(togglePrefecture(["osaka"], "osaka")).toEqual(["kinki"]);
    expect(selectWholeRegion(["kyoto", "osaka"], "kinki")).toEqual(["kinki"]);
  });
  it("名前と、館のない地域", () => {
    expect(areasText([])).toBe("全国");
    expect(areasText(["kanto", "niigata"])).toBe("関東地方、新潟県");
    expect(areasWithoutVenues(["hokkaido", "kanto", "aomori"], ["東京都", "宮城県"])).toEqual(["北海道地方", "青森県"]);
    expect(inAreas(["kanto"], "不明")).toBe(false);
  });
});

describe("URL", () => {
  const today = "2026-12-22";
  it("条件を書いて読み直すと、同じ条件になる", () => {
    const condition = { trip: days("2027-01-10", "2027-01-12"), areas: ["kanto", "niigata"] };
    expect(planSearch(condition)).toBe("?from=2027-01-10&to=2027-01-12&area=kanto,niigata");
    expect(parsePlanSearch(planSearch(condition), today)).toEqual({ ...condition, adjusted: false });
    expect(parsePlanSearch("?area=kanto%2Cniigata", today).areas).toEqual(["kanto", "niigata"]);
  });
  it("指定がない・読めないときは、今日・全国", () => {
    const initial = { trip: day(today), areas: [], adjusted: false };
    expect(parsePlanSearch("", today)).toEqual(initial);
    expect(parsePlanSearch("?from=2027-02-30&to=abc&area=xxx", today)).toEqual(initial);
    expect(planSearch(initial)).toBe("?from=2026-12-22");
  });
  it("過ぎた日付は今日からに直し、終わりが始まりより前なら1日だけにする", () => {
    expect(parsePlanSearch("?from=2026-12-01&to=2026-12-25", today)).toMatchObject({ trip: days(today, "2026-12-25"), adjusted: true });
    expect(parsePlanSearch("?from=2026-12-01&to=2026-12-02", today)).toMatchObject({ trip: day(today), adjusted: true });
    expect(parsePlanSearch("?from=2027-01-10&to=2027-01-05", today)).toMatchObject({ trip: day("2027-01-10"), adjusted: false });
  });
  it("日付の文言は、年をまたぐときだけ終わりの年を書く", () => {
    expect(tripText(day("2027-01-10"))).toBe("2027年1月10日（日）");
    expect(tripText(days("2027-01-10", "2027-01-12"))).toBe("2027年1月10日（日）〜1月12日（火）");
    expect(tripText(days("2026-12-31", "2027-01-01"))).toBe("2026年12月31日（木）〜2027年1月1日（金）");
  });
});

describe("toPlanIndex", () => {
  const source = { url: "https://example.com/", retrieved_at: "2026-12-01", title: "題名", quote: "引用" };
  const fullVenue = (id: string, prefecture: string, extra: Partial<Venue> = {}): Venue => ({
    ...venue(id, prefecture),
    notices: undefined,
    short_name: id,
    lat: 35,
    lng: 139,
    sources: [source],
    verified_at: "2026-12-01",
    confidence: "confirmed",
    ...extra,
  });
  const fullExhibition = (id: string, venue_id: string, extra: Partial<Exhibition> = {}): Exhibition => ({
    id,
    title: id,
    venue_id,
    start_date: "2027-01-10",
    end_date: "2027-03-10",
    periods: [],
    exhibits: [],
    official_url: "https://example.com/",
    sources: [source],
    verified_at: "2026-12-01",
    confidence: "confirmed",
    ...extra,
  });

  it("終わった展覧会と、展覧会もお知らせもない館を除き、使う刀だけを有名な刀から並べる", () => {
    const index = toPlanIndex(
      {
        venues: [
          fullVenue("a", "東京都"),
          fullVenue("b", "青森県"),
          fullVenue("c", "長野県", {
            notices: [
              { text: "閉室", start_date: "2026-12-01", end_date: "2027-01-31", sources: [source] },
              { text: "終わった", start_date: "2026-11-01", end_date: "2026-11-30", sources: [source] },
            ],
          }),
        ],
        exhibitions: [
          fullExhibition("now", "a", {
            exhibits: [{ label: "甲", sword_id: "s1", note: "備考" }, { label: "乙", sword_id: "s2" }, { label: "丙" }],
          }),
          fullExhibition("ended", "b", { start_date: "2026-01-01", end_date: "2026-12-21", exhibits: [{ label: "丁", sword_id: "s3" }] }),
          fullExhibition("cancelled", "b", { status: "cancelled" }),
        ],
        swords: ["s1", "s2", "s3", "s4"].map(sword),
        famousIds: ["s3", "s2"],
      },
      "2026-12-22",
    );
    expect(index.exhibitions.map((e) => e.id)).toEqual(["now"]);
    expect(index.exhibitions[0].exhibits.map((e) => e.sword_id)).toEqual(["s1", "s2"]);
    expect(index.venues.map((v) => v.id)).toEqual(["a", "c"]);
    expect(index.venues[1].notices?.map((n) => n.text)).toEqual(["閉室"]);
    expect(index.prefectures).toEqual(["青森県", "東京都", "長野県"]);
    expect(index.swords.map((s) => s.id)).toEqual(["s2", "s1"]);
    expect(JSON.stringify(index)).not.toContain("引用");
  });

  it("利用案内のページがあれば、公式サイトの代わりに案内する", () => {
    expect(venueGuideLink({ official_url: "https://a/" })).toEqual({ href: "https://a/", label: "館の公式サイト" });
    expect(venueGuideLink({ official_url: "https://a/", guide_url: "https://a/g" })).toEqual({ href: "https://a/g", label: "館の利用案内" });
  });
});
