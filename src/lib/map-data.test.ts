import { describe, expect, it } from "vitest";
import { areaFilterSearch, groupNearby, mapPins, parseAreaFilter, pinsByPrefecture, pinsByRegion, sessionLines, toMapData, toMapVenue } from "./map-data";
import type { Exhibition, Venue } from "./schema";

const venue = (id: string, confidence: Venue["confidence"] = "confirmed"): Venue => ({
  id,
  name: `${id}館`,
  short_name: id,
  prefecture: "東京都",
  city: "台東区",
  lat: 35.7,
  lng: 139.7,
  official_url: `https://example.com/${id}`,
  verified_at: "2026-10-01",
  sources: [],
  confidence,
});

const exhibition = (
  id: string,
  venueId: string,
  start: string,
  end: string | null,
  status?: Exhibition["status"],
): Exhibition => ({
  id,
  title: `${id}展`,
  venue_id: venueId,
  start_date: start,
  end_date: end,
  ...(status ? { status } : {}),
  official_url: `https://example.com/${id}`,
  periods: [],
  exhibits: [{ label: "太刀 銘 安綱", sword_id: "doujikiri" }],
  sources: [],
  verified_at: "2026-10-01",
  confidence: "confirmed",
});

const venues = [venue("a"), venue("b", "unverified"), venue("c"), venue("d")];
const exhibitions = [
  exhibition("a-past", "a", "2026-01-01", "2026-03-01"),
  exhibition("a-now", "a", "2026-10-01", "2026-11-30"),
  exhibition("a-next", "a", "2026-12-05", "2027-01-31"),
  exhibition("b-next", "b", "2026-11-01", "2026-12-20"),
  exhibition("c-past", "c", "2026-01-01", "2026-03-01"),
  exhibition("d-cancelled", "d", "2026-10-01", "2026-11-30", "cancelled"),
  exhibition("x-unknown-venue", "x", "2026-10-01", "2026-11-30"),
];
const buildToday = "2026-10-07";

describe("toMapVenue", () => {
  it("必要な項目だけを残し、unverified を真偽値にする", () => {
    expect(toMapVenue(venue("b", "unverified"))).toEqual({
      id: "b",
      name: "b館",
      prefecture: "東京都",
      lat: 35.7,
      lng: 139.7,
      unverified: true,
    });
    expect(toMapVenue(venue("a")).unverified).toBe(false);
  });
});

describe("toMapData", () => {
  const data = toMapData(venues, exhibitions, buildToday);

  it("ビルド時点で開催中・開催予定の展覧会だけを残す", () => {
    expect(data.exhibitions.map((ex) => ex.id)).toEqual(["a-now", "a-next", "b-next"]);
  });

  it("展覧会の項目を絞る（出品リストや出典は埋め込まない）", () => {
    expect(data.exhibitions[0]).toEqual({
      id: "a-now",
      title: "a-now展",
      venue_id: "a",
      start_date: "2026-10-01",
      end_date: "2026-11-30",
    });
  });

  it("残った展覧会の会場の館だけを残す", () => {
    expect(data.venues.map((v) => v.id)).toEqual(["a", "b"]);
  });
});

describe("mapPins", () => {
  const data = toMapData(venues, exhibitions, buildToday);

  it("開催中の展覧会がある館は ongoing、開催予定だけの館は upcoming", () => {
    const pins = mapPins(data, buildToday);
    expect(pins.map((p) => [p.venue.id, p.status])).toEqual([
      ["a", "ongoing"],
      ["b", "upcoming"],
    ]);
  });

  it("ピンの展覧会は、開催中（終わりが近い順）を先に、開催予定（始まりが早い順）を後に並べる", () => {
    const [pinA] = mapPins(data, buildToday);
    expect(pinA.exhibitions.map((ex) => [ex.id, ex.status])).toEqual([
      ["a-now", "ongoing"],
      ["a-next", "upcoming"],
    ]);
  });

  it("ブラウザ側の今日の日付で判定し直す（ビルド後に終了・開始したものを反映する）", () => {
    const pins = mapPins(data, "2026-12-10");
    expect(pins.map((p) => [p.venue.id, p.status, p.exhibitions.map((ex) => ex.id)])).toEqual([
      ["a", "ongoing", ["a-next"]],
      ["b", "ongoing", ["b-next"]],
    ]);
  });

  it("すべて終了した館のピンは出さない", () => {
    expect(mapPins(data, "2027-02-01")).toEqual([]);
  });

  it("中止・延期の展覧会はピンにしない", () => {
    const pins = mapPins(
      {
        venues: [toMapVenue(venue("d"))],
        exhibitions: [
          { id: "d1", title: "d1", venue_id: "d", start_date: "2026-10-01", end_date: "2026-11-30", status: "postponed" },
        ],
      },
      buildToday,
    );
    expect(pins).toEqual([]);
  });
});

describe("終了日が未定の展覧会（D-012）", () => {
  const openVenues = [venue("e"), venue("f")];
  const openExhibitions = [exhibition("e-open", "e", "2026-07-02", null), exhibition("f-open-next", "f", "2026-12-01", null)];

  it("ビルド時点で開始済みなら開催中として埋め込み、end_date は null のまま渡す", () => {
    const data = toMapData(openVenues, openExhibitions, buildToday);
    expect(data.exhibitions.map((ex) => [ex.id, ex.end_date])).toEqual([
      ["e-open", null],
      ["f-open-next", null],
    ]);
    expect(data.venues.map((v) => v.id)).toEqual(["e", "f"]);
  });

  it("いつまでも終了にならず、開始前は開催予定のピンになる", () => {
    const data = toMapData(openVenues, openExhibitions, buildToday);
    expect(mapPins(data, buildToday).map((p) => [p.venue.id, p.status])).toEqual([
      ["e", "ongoing"],
      ["f", "upcoming"],
    ]);
    expect(mapPins(data, "2030-01-01").map((p) => [p.venue.id, p.status])).toEqual([
      ["e", "ongoing"],
      ["f", "ongoing"],
    ]);
  });
});

describe("pinsByRegion（館の一覧の地方ごとの欄）", () => {
  const at = (id: string, prefecture: string): Venue => ({ ...venue(id), prefecture });
  const list = [at("kyoto", "京都府"), at("tokyo-late", "東京都"), at("tokyo-now", "東京都"), at("miyagi", "宮城県"), at("okinawa", "沖縄県")];
  const data = toMapData(
    list,
    [
      exhibition("k", "kyoto", "2026-10-01", "2026-12-31"),
      exhibition("t1", "tokyo-late", "2026-11-01", "2026-12-31"),
      exhibition("t2", "tokyo-now", "2026-10-01", "2026-12-31"),
      exhibition("m", "miyagi", "2026-11-01", "2026-12-31"),
      exhibition("o", "okinawa", "2026-10-01", "2026-12-31"),
    ],
    buildToday,
  );

  it("北から南の順に分け、館のない地方は出さない。同じ県の中は開催中を先にする", () => {
    const groups = pinsByRegion(mapPins(data, buildToday));
    expect(groups.map((g) => [g.region.name, g.pins.map((p) => p.venue.id)])).toEqual([
      ["東北地方", ["miyagi"]],
      ["関東地方", ["tokyo-now", "tokyo-late"]],
      ["近畿地方", ["kyoto"]],
      ["九州・沖縄地方", ["okinawa"]],
    ]);
  });

  it("分けたあとも、館の数は変わらない", () => {
    const pins = mapPins(data, buildToday);
    expect(pinsByRegion(pins).flatMap((g) => g.pins)).toHaveLength(pins.length);
  });

  it("地方の中を、都道府県ごとに北から順に分ける。館のない県は出さず、館の数は変わらない", () => {
    const chubu = [at("aichi1", "愛知県"), at("nagano", "長野県"), at("aichi2", "愛知県")];
    const pins = mapPins(toMapData(chubu, chubu.map((v) => exhibition(`x-${v.id}`, v.id, "2026-10-01", "2026-12-31")), buildToday), buildToday);
    const groups = pinsByPrefecture(pinsByRegion(pins)[0].pins);
    expect(groups.map((g) => [g.prefecture.name, g.pins.map((p) => p.venue.id)])).toEqual([
      ["長野県", ["nagano"]],
      ["愛知県", ["aichi1", "aichi2"]],
    ]);
  });
});

describe("館の一覧の絞り込みと URL", () => {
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

describe("sessionLines（一覧と吹き出しの会期）", () => {
  const base = { start_date: "2026-10-01", end_date: "2026-11-30" };
  it("開催中は終わりの日、開催予定は始まりの日と終わりの日", () => {
    expect(sessionLines({ ...base, status: "ongoing" }, buildToday).lines).toEqual(["11.30（月）まで"]);
    expect(sessionLines({ ...base, start_date: "2026-11-01", status: "upcoming" }, buildToday).lines).toEqual(["11.01（日）から", "11.30（月）まで"]);
  });
  it("1年以上先の日付には年を添える。会期未定と常設展示は、その意味を書く", () => {
    expect(sessionLines({ ...base, end_date: "2028-03-31", status: "ongoing" }, buildToday).lines).toEqual(["2028年3.31（金）まで"]);
    expect(sessionLines({ ...base, end_date: null, status: "ongoing" }, buildToday)).toEqual({ lines: ["10.01（木）から"], note: "会期未定（公式サイトで確認）" });
    expect(sessionLines({ ...base, end_date: null, permanent: true, status: "ongoing" }, buildToday)).toEqual({ lines: ["常設"], note: "見られない日もあります" });
  });
});

describe("groupNearby（近すぎるピンをまとめる）", () => {
  const points = [0, 10, 100, 125, 300].map((x) => ({ x, y: 0, item: x }));
  it("distance より近いものだけをまとめ、真ん中に置く。1つも減らさない", () => {
    const groups = groupNearby(points, 28);
    expect(groups.map((g) => [g.x, g.items])).toEqual([
      [5, [0, 10]],
      [112.5, [100, 125]],
      [300, [300]],
    ]);
  });
  it("まとめたあとの組どうしは、distance 以上離れている", () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ x: (i * 37) % 200, y: (i * 53) % 150, item: i }));
    const groups = groupNearby(many, 28);
    expect(groups.flatMap((g) => g.items)).toHaveLength(40);
    for (const a of groups) for (const b of groups) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(28);
  });
});
