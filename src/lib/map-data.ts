// 地図と、その下の館の一覧に渡すデータの組み立て（T-206）。
// ビルド時に必要な項目だけに絞って埋め込み（toMapData）、ブラウザで今日の日付を使ってピンを決め直す（mapPins）。
import { daysBetween, formatDotDate, OPEN_END_LABEL, weekdayJa, type IsoDate } from "./date";
import { findPrefecture, PREFECTURES, prefectureOrder, REGIONS, type Prefecture, type Region } from "./regions";
import type { Exhibition, Venue } from "./schema";
import { compareEndDates, exhibitionStatus } from "./status";

/** 地図に埋め込む館の項目。 */
export interface MapVenue {
  id: string;
  name: string;
  /** 都道府県名。館名だけでは場所が分からないので、館名に添える */
  prefecture: string;
  lat: number;
  lng: number;
  /** 館の情報が未確認（confidence: "unverified"）。ピンの説明に「位置は要確認」と出す。 */
  unverified: boolean;
}

/** 地図に埋め込む展覧会の項目。 */
export type MapExhibition = Pick<Exhibition, "id" | "title" | "venue_id" | "start_date" | "end_date" | "permanent" | "status"> & {
  /** 展覧会の情報が未確認（confidence: "unverified"）のときだけ true */
  unverified?: true;
};

export interface MapData {
  venues: MapVenue[];
  exhibitions: MapExhibition[];
}

export type PinStatus = "ongoing" | "upcoming";

export type PinExhibition = Omit<MapExhibition, "status"> & { status: PinStatus };

export interface MapPin {
  venue: MapVenue;
  /** 開催中の展覧会が1つでもあれば "ongoing"、なければ "upcoming"。 */
  status: PinStatus;
  /** 開催中（終了日の近い順。常設展示は後ろ）、開催予定（開始日の早い順）の順。status は今日の日付で判定した状態。 */
  exhibitions: PinExhibition[];
}

export function toMapVenue(venue: Pick<Venue, "id" | "name" | "prefecture" | "lat" | "lng" | "confidence">): MapVenue {
  return {
    id: venue.id,
    name: venue.name,
    prefecture: venue.prefecture,
    lat: venue.lat,
    lng: venue.lng,
    unverified: venue.confidence === "unverified",
  };
}

/**
 * ビルド時に、全国地図へ埋め込むデータを作る。
 * ビルドした日（buildToday）の時点で開催中・開催予定の展覧会と、その会場の館だけを残す。
 * ビルド時点で終了・中止・延期のものは、ブラウザで判定し直しても表示されないため、埋め込まない。
 */
export function toMapData(
  venues: readonly Venue[],
  exhibitions: readonly Exhibition[],
  buildToday: IsoDate,
): MapData {
  const venueIds = new Set(venues.map((v) => v.id));
  const mapExhibitions: MapExhibition[] = exhibitions
    .filter((ex) => venueIds.has(ex.venue_id))
    .filter((ex) => {
      const s = exhibitionStatus(ex, buildToday);
      return s === "ongoing" || s === "upcoming";
    })
    .map((ex) => ({
      id: ex.id,
      title: ex.title,
      venue_id: ex.venue_id,
      start_date: ex.start_date,
      end_date: ex.end_date,
      permanent: ex.permanent,
      ...(ex.status ? { status: ex.status } : {}),
      ...(ex.confidence === "unverified" ? { unverified: true as const } : {}),
    }));
  const usedVenueIds = new Set(mapExhibitions.map((ex) => ex.venue_id));
  return {
    venues: venues.filter((v) => usedVenueIds.has(v.id)).map(toMapVenue),
    exhibitions: mapExhibitions,
  };
}

const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** 開催中は終了日の近い順、開催予定は開始日の早い順。画面に出す日付の順にそろう（/exhibitions と同じ） */
function compareByShownDate(a: PinExhibition, b: PinExhibition): number {
  if (a.status !== b.status) return a.status === "ongoing" ? -1 : 1;
  return a.status === "ongoing" ? compareEndDates(a.end_date, b.end_date) : compareText(a.start_date, b.start_date);
}

/** 今日の日付で、開催中・開催予定の展覧会がある館のピンを作る。 */
export function mapPins(data: MapData, today: IsoDate): MapPin[] {
  const byVenue = new Map<string, MapPin["exhibitions"]>();
  for (const ex of data.exhibitions) {
    const s = exhibitionStatus(ex, today);
    if (s !== "ongoing" && s !== "upcoming") continue;
    const list = byVenue.get(ex.venue_id) ?? [];
    list.push({ ...ex, status: s });
    byVenue.set(ex.venue_id, list);
  }

  const pins: MapPin[] = [];
  for (const venue of data.venues) {
    const list = byVenue.get(venue.id);
    if (!list) continue;
    list.sort((a, b) => compareByShownDate(a, b) || compareText(a.id, b.id));
    pins.push({
      venue,
      status: list.some((ex) => ex.status === "ongoing") ? "ongoing" : "upcoming",
      exhibitions: list,
    });
  }
  return pins;
}

export interface PinRegion {
  region: Region;
  pins: MapPin[];
}

/**
 * 館を地方ごとに分ける。地方も、その中の都道府県も、北から南の順。館のない地方は返さない。
 * 同じ都道府県の中は、開催中の館を先に、日付の近い順にする。
 * （館の都道府県が必ずどこかの地方に入ることは、regions.test.ts で確かめている）
 */
export function pinsByRegion(pins: readonly MapPin[]): PinRegion[] {
  const sorted = [...pins].sort(
    (a, b) =>
      prefectureOrder(a.venue.prefecture) - prefectureOrder(b.venue.prefecture) ||
      compareByShownDate(a.exhibitions[0], b.exhibitions[0]) ||
      compareText(a.venue.id, b.venue.id),
  );
  return REGIONS.map((region) => ({
    region,
    pins: sorted.filter((pin) => findPrefecture(pin.venue.prefecture)?.region === region.slug),
  })).filter((g) => g.pins.length > 0);
}

export interface PinPrefecture {
  prefecture: Prefecture;
  pins: MapPin[];
}

/** 1つの地方の館を、都道府県ごとに分ける。北から南の順。館のない都道府県は返さない。館の順は変えない */
export function pinsByPrefecture(pins: readonly MapPin[]): PinPrefecture[] {
  return PREFECTURES.map((prefecture) => ({
    prefecture,
    pins: pins.filter((pin) => pin.venue.prefecture === prefecture.name),
  })).filter((g) => g.pins.length > 0);
}

/** 館の一覧の絞り込み（D-077）。値は regions.ts の slug。都道府県だけを選ぶことはなく、必ず地方と組にする */
export interface AreaFilter {
  region?: string;
  prefecture?: string;
}

/** URL の「?pref=nagano」「?area=chubu」を読む。知らない値は無視する */
export function parseAreaFilter(search: string): AreaFilter {
  const params = new URLSearchParams(search);
  const prefecture = PREFECTURES.find((p) => p.slug === params.get("pref"));
  if (prefecture) return { region: prefecture.region, prefecture: prefecture.slug };
  const region = REGIONS.find((r) => r.slug === params.get("area"));
  return region ? { region: region.slug } : {};
}

/** 絞り込みを URL に書く。都道府県が決まれば地方も決まるので、どちらか1つだけを書く。ほかの項目は変えない */
export function areaFilterSearch(filter: AreaFilter, currentSearch: string): string {
  const params = new URLSearchParams(currentSearch);
  params.delete("area");
  params.delete("pref");
  if (filter.prefecture) params.set("pref", filter.prefecture);
  else if (filter.region) params.set("area", filter.region);
  const text = params.toString();
  return text ? `?${text}` : "";
}

/**
 * 会期を、/exhibitions の一覧と同じ考え方で書く（D-057）。開催中は終わりの日、開催予定は始まりの日と終わりの日。
 * 1年以上離れた日付は、月日だけでは年を取り違えるので、年を添える。
 */
export function sessionLines(
  ex: Pick<PinExhibition, "start_date" | "end_date" | "permanent" | "status">,
  today: IsoDate,
): { lines: string[]; note?: string } {
  if (ex.permanent) return { lines: ["常設"], note: "見られない日もあります" };
  const day = (date: IsoDate, suffix: string) => {
    const year = Math.abs(daysBetween(today, date)) >= 365 ? `${date.slice(0, 4)}年` : "";
    return `${year}${formatDotDate(date)}（${weekdayJa(date)}）${suffix}`;
  };
  if (ex.end_date === null) return { lines: [day(ex.start_date, "から")], note: OPEN_END_LABEL };
  const until = day(ex.end_date, "まで");
  return { lines: ex.status === "ongoing" ? [until] : [day(ex.start_date, "から"), until] };
}

export interface NearbyGroup<T> {
  /** 組の真ん中（画面の上の位置。px） */
  x: number;
  y: number;
  items: T[];
}

/**
 * 画面の上で近すぎて押し分けられないピンを、1つの組にまとめる。
 * いちばん近い2組から順にまとめ、どの組どうしも distance 以上離れるまでくり返す。
 */
export function groupNearby<T>(points: readonly { x: number; y: number; item: T }[], distance: number): NearbyGroup<T>[] {
  const groups: NearbyGroup<T>[] = points.map(({ x, y, item }) => ({ x, y, items: [item] }));
  for (;;) {
    let nearest: { i: number; j: number; d: number } | undefined;
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const d = Math.hypot(groups[i].x - groups[j].x, groups[i].y - groups[j].y);
        if (d < distance && (!nearest || d < nearest.d)) nearest = { i, j, d };
      }
    }
    if (!nearest) return groups;
    const [b] = groups.splice(nearest.j, 1);
    const a = groups[nearest.i];
    const n = a.items.length + b.items.length;
    groups[nearest.i] = {
      x: (a.x * a.items.length + b.x * b.items.length) / n,
      y: (a.y * a.items.length + b.y * b.items.length) / n,
      items: [...a.items, ...b.items],
    };
  }
}
