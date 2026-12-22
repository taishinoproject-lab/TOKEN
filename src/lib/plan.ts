// 遠征の計画（/plan、D-036）：行く日（または期間）と地域から、会える刀と開催中の展覧会を館ごとにまとめる。
// 日付はすべて日本時間の "YYYY-MM-DD"。今日の日付は引数で受け取り、ブラウザで判定する。
import { addDays, formatMonthDayWeek, openEndLabel, type IsoDate } from "./date";
import { findPrefecture, findRegion, PREFECTURES, prefectureOrder, REGIONS } from "./regions";
import type { Exhibit, Exhibition, Notice, Venue } from "./schema";
import { exhibitDisplayRanges, exhibitionStatus, mergeRanges, type DateRange } from "./status";
import { sortByFame } from "./sword-filter";
import { isIsoDate } from "./visits";

// ---------- 画面に渡すデータ（/plan-index.json） ----------

export interface PlanVenue {
  id: string;
  name: string;
  prefecture: string;
  city: string;
  official_url: string;
  /** 利用案内のページ（D-040）。館のデータにあれば、公式サイトの代わりに案内する */
  guide_url?: string;
  notices?: Notice[];
}

export interface PlanExhibition
  extends Pick<Exhibition, "id" | "title" | "venue_id" | "room" | "start_date" | "end_date" | "permanent" | "status" | "periods"> {
  official_url: string;
  verified_at: IsoDate;
  /** 公式の情報源で確認していない（confidence: "unverified"） */
  unverified?: true;
  /** 刀剣データに結び付いた出品物だけ */
  exhibits: Pick<Exhibit, "sword_id" | "period_ids" | "dates_unconfirmed">[];
}

export interface PlanSword {
  id: string;
  heading: string;
  subtitle: string;
}

export interface PlanIndex {
  /** 開催中・開催予定の展覧会か、終わっていないお知らせがある館 */
  venues: PlanVenue[];
  /** 載っている館が1つでもある都道府県（地域のボタンを出すため） */
  prefectures: string[];
  /** ビルドの時点で終わっていない展覧会（中止・延期を除く） */
  exhibitions: PlanExhibition[];
  /** 上の展覧会に出る刀。並び順は、有名な刀（famous-swords.json）が先 */
  swords: PlanSword[];
}

/** ビルド時に、画面で使う項目だけのデータを作る。swords は五十音順に並べて渡す。 */
export function toPlanIndex(
  data: {
    venues: readonly (Venue & { guide_url?: string })[];
    exhibitions: readonly Exhibition[];
    swords: readonly PlanSword[];
    famousIds: readonly string[];
  },
  buildToday: IsoDate,
): PlanIndex {
  const exhibitions = data.exhibitions
    .filter((ex) => {
      const status = exhibitionStatus(ex, buildToday);
      return status === "ongoing" || status === "upcoming";
    })
    .map((ex): PlanExhibition => ({
      id: ex.id,
      title: ex.title,
      venue_id: ex.venue_id,
      room: ex.room,
      start_date: ex.start_date,
      end_date: ex.end_date,
      permanent: ex.permanent,
      periods: ex.periods,
      exhibits: ex.exhibits
        .filter((e) => e.sword_id)
        .map((e) => ({ sword_id: e.sword_id, period_ids: e.period_ids, dates_unconfirmed: e.dates_unconfirmed })),
      official_url: ex.official_url,
      verified_at: ex.verified_at,
      unverified: ex.confidence === "unverified" ? true : undefined,
    }));
  const venueIds = new Set(exhibitions.map((ex) => ex.venue_id));
  const swordIds = new Set(exhibitions.flatMap((ex) => ex.exhibits.map((e) => e.sword_id)));
  const venues = data.venues.flatMap((v): PlanVenue[] => {
    const notices = (v.notices ?? [])
      .filter((n) => n.end_date === null || buildToday <= n.end_date)
      .map((n) => ({ ...n, sources: n.sources.map((s) => ({ url: s.url, retrieved_at: s.retrieved_at })) }));
    if (!venueIds.has(v.id) && notices.length === 0) return [];
    return [
      {
        id: v.id,
        name: v.name,
        prefecture: v.prefecture,
        city: v.city,
        official_url: v.official_url,
        guide_url: v.guide_url,
        notices: notices.length > 0 ? notices : undefined,
      },
    ];
  });
  return {
    venues,
    prefectures: [...new Set(data.venues.map((v) => v.prefecture))].sort((a, b) => prefectureOrder(a) - prefectureOrder(b)),
    exhibitions,
    swords: sortByFame(
      data.swords.filter((s) => swordIds.has(s.id)),
      data.famousIds,
    ).map(({ id, heading, subtitle }) => ({ id, heading, subtitle })),
  };
}

/** 休館日を確かめるための公式ページ。利用案内のページがあれば、そちらを出す */
export function venueGuideLink(venue: Pick<PlanVenue, "official_url" | "guide_url">): { href: string; label: string } {
  return venue.guide_url
    ? { href: venue.guide_url, label: "館の利用案内" }
    : { href: venue.official_url, label: "館の公式サイト" };
}

// ---------- 行く日 ----------

/** 行く日。1日だけなら from と to が同じ */
export interface Trip {
  from: IsoDate;
  to: IsoDate;
}

export interface TripPreset {
  key: string;
  label: string;
  trip: Trip;
}

const weekday = (date: IsoDate): number => new Date(`${date}T00:00:00Z`).getUTCDay();

/**
 * すぐ選べる日。週末は土曜・日曜。
 * 今日が土曜なら今週末は今日から、日曜なら今日だけ（過ぎた日は含めない）。
 */
export function tripPresets(today: IsoDate): TripPreset[] {
  const sunday = addDays(today, (7 - weekday(today)) % 7);
  const saturday = addDays(sunday, -1);
  const [y, m] = today.split("-").map(Number);
  const firstOf = (offset: number) => new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 10);
  return [
    { key: "today", label: "今日", trip: { from: today, to: today } },
    { key: "weekend", label: "今週末", trip: { from: saturday < today ? today : saturday, to: sunday } },
    { key: "next-weekend", label: "来週末", trip: { from: addDays(saturday, 7), to: addDays(sunday, 7) } },
    { key: "next-month", label: "来月", trip: { from: firstOf(1), to: addDays(firstOf(2), -1) } },
  ];
}

// ---------- 地域 ----------
// 選んだ地域は、地方か都道府県の slug の配列で持つ。空なら全国。
// 地方の slug があれば、その地方のすべて。都道府県の slug があれば、その地方の中ではその都道府県だけ。
// 「北海道」は地方と都道府県の slug が同じで、地方として扱う。

const regionPrefectures = (region: string) => PREFECTURES.filter((p) => p.region === region);

/** 重複をなくし、都道府県コードの順にそろえる。地方のすべてを選んでいれば、その中の都道府県は落とす */
export function normalizeAreas(slugs: readonly string[]): string[] {
  const set = new Set(slugs);
  return REGIONS.flatMap((r) =>
    set.has(r.slug)
      ? [r.slug]
      : regionPrefectures(r.slug)
          .filter((p) => set.has(p.slug))
          .map((p) => p.slug),
  );
}

export function isRegionSelected(areas: readonly string[], region: string): boolean {
  return areas.includes(region) || regionPrefectures(region).some((p) => areas.includes(p.slug));
}

/** 地方を選ぶ・外す。外すときは、その中の都道府県も外す */
export function toggleRegion(areas: readonly string[], region: string): string[] {
  if (!isRegionSelected(areas, region)) return normalizeAreas([...areas, region]);
  return selectWholeRegion(areas, region).filter((slug) => slug !== region);
}

/** 地方の中の都道府県の絞り込みを外し、その地方のすべてにする */
export function selectWholeRegion(areas: readonly string[], region: string): string[] {
  return normalizeAreas([...areas, region]);
}

/** 都道府県を選ぶ・外す。その地方で選んだ都道府県がなくなったら、地方のすべてに戻す */
export function togglePrefecture(areas: readonly string[], prefecture: string): string[] {
  const region = PREFECTURES.find((p) => p.slug === prefecture)?.region;
  if (region === undefined) return [...areas];
  const rest = areas.filter((slug) => slug !== region && slug !== prefecture);
  if (!areas.includes(prefecture)) return normalizeAreas([...rest, prefecture]);
  return isRegionSelected(rest, region) ? normalizeAreas(rest) : normalizeAreas([...rest, region]);
}

/** prefecture は「東京都」などの名前 */
export function inAreas(areas: readonly string[], prefecture: string): boolean {
  if (areas.length === 0) return true;
  const p = findPrefecture(prefecture);
  return p !== undefined && (areas.includes(p.region) || areas.includes(p.slug));
}

const areaName = (slug: string): string =>
  findRegion(slug)?.name ?? PREFECTURES.find((p) => p.slug === slug)?.name ?? slug;

export function areasText(areas: readonly string[]): string {
  return areas.length === 0 ? "全国" : areas.map(areaName).join("、");
}

/** 選んだ地域のうち、載っている館が1つもないものの名前 */
export function areasWithoutVenues(areas: readonly string[], prefectures: readonly string[]): string[] {
  return areas.filter((slug) => !prefectures.some((name) => inAreas([slug], name))).map(areaName);
}

// ---------- URL ----------

export interface PlanCondition {
  trip: Trip;
  areas: string[];
}

export interface ParsedPlan extends PlanCondition {
  /** URL の日付が過ぎていたので、今日からに直した */
  adjusted: boolean;
}

/** ?from=2027-01-10&to=2027-01-12&area=kanto,niigata を読む。読めない値は初期値（今日・全国）にする */
export function parsePlanSearch(search: string, today: IsoDate): ParsedPlan {
  const params = new URLSearchParams(search);
  const date = (key: string): IsoDate | null => {
    const value = params.get(key);
    return isIsoDate(value) ? value : null;
  };
  const rawFrom = date("from") ?? today;
  const rawTo = date("to") ?? rawFrom;
  const from = rawFrom < today ? today : rawFrom;
  const to = rawTo < from ? from : rawTo;
  return { trip: { from, to }, areas: normalizeAreas((params.get("area") ?? "").split(",")), adjusted: rawFrom < today };
}

/** 条件を URL の「?」以降にする。いつ開いても同じ結果になるように、今日を選んでいても日付を書く */
export function planSearch({ trip, areas }: PlanCondition): string {
  const parts = [`from=${trip.from}`];
  if (trip.to !== trip.from) parts.push(`to=${trip.to}`);
  if (areas.length > 0) parts.push(`area=${areas.join(",")}`);
  return `?${parts.join("&")}`;
}

// ---------- 結果 ----------

/** 期間が、行く日と1日でも重なるか（両端の日を含む） */
export function overlapsTrip(range: DateRange, trip: Trip): boolean {
  return range.start <= trip.to && (range.end === null || trip.from <= range.end);
}

export interface PlanSwordRow {
  sword: PlanSword;
  oshi: boolean;
  /** 行く日と重なる展示期間（切り詰めない）。展示替えで途切れるときは2つ以上になる */
  ranges: DateRange[];
}

export interface PlanAnnouncedRow {
  sword: PlanSword;
  oshi: boolean;
}

export interface PlanExhibitionResult {
  exhibition: PlanExhibition;
  /** 行く日に会える刀 */
  swords: PlanSwordRow[];
  /** 出品は告知されているが、展示日の分からない刀（D-032） */
  announced: PlanAnnouncedRow[];
  /** 登録はあるが、行く日には展示されない刀。next は、次に展示が始まる日のうち最も早い日（なければ null） */
  off: { count: number; next: IsoDate | null };
  /** 行く日のすべてが、前期と後期などの間（展示期間の区切りの間）に入っている */
  betweenPeriods: boolean;
}

export interface PlanVenueResult {
  venue: PlanVenue;
  /** 推しの刀があるか。meet＝会える、announced＝出品予定（展示日は要確認）だけ */
  oshi: "meet" | "announced" | null;
  notices: Notice[];
  exhibitions: PlanExhibitionResult[];
}

export interface PlanResult {
  venues: PlanVenueResult[];
  /** 展覧会はないが、行く日にお知らせ（閉室・休館）が重なる館 */
  noticeVenues: { venue: PlanVenue; notices: Notice[] }[];
  swordCount: number;
  exhibitionCount: number;
}

function planExhibition(
  exhibition: PlanExhibition,
  trip: Trip,
  sortedSwords: readonly PlanAnnouncedRow[],
): PlanExhibitionResult {
  const result: PlanExhibitionResult = {
    exhibition,
    swords: [],
    announced: [],
    off: { count: 0, next: null },
    betweenPeriods:
      exhibition.periods.some((p) => p.end_date < trip.from) &&
      exhibition.periods.some((p) => trip.to < p.start_date) &&
      !exhibition.periods.some((p) => overlapsTrip({ start: p.start_date, end: p.end_date }, trip)),
  };
  for (const row of sortedSwords) {
    const exhibits = exhibition.exhibits.filter((e) => e.sword_id === row.sword.id);
    if (exhibits.length === 0) continue;
    // 同じ刀に展示日の分かる行があれば、その行で判定する（data-model.md §9）
    const dated = exhibits.filter((e) => !e.dates_unconfirmed);
    if (dated.length === 0) {
      result.announced.push(row);
      continue;
    }
    const all = mergeRanges(dated.flatMap((e) => exhibitDisplayRanges(exhibition, e)));
    const ranges = all.filter((r) => overlapsTrip(r, trip));
    if (ranges.length > 0) {
      result.swords.push({ ...row, ranges });
      continue;
    }
    const next = all.find((r) => trip.to < r.start)?.start ?? null;
    result.off.count += 1;
    if (next !== null && (result.off.next === null || next < result.off.next)) result.off.next = next;
  }
  return result;
}

const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** 推しの刀に会える → 推しの刀が出品予定 → 会える刀がある → 出品予定の刀がある → 展覧会だけ */
function rank(exhibitions: readonly PlanExhibitionResult[]): number {
  if (exhibitions.some((e) => e.swords.some((s) => s.oshi))) return 0;
  if (exhibitions.some((e) => e.announced.some((s) => s.oshi))) return 1;
  if (exhibitions.some((e) => e.swords.length > 0)) return 2;
  if (exhibitions.some((e) => e.announced.length > 0)) return 3;
  return 4;
}

/**
 * 行く日と地域に合う展覧会を、館ごとにまとめる。中止・延期の展覧会は出さない。
 * 刀は、推しの刀（登録した順）→ index.swords の順（有名な刀が先）。
 * 館は rank の順で、同じなら都道府県コードの順。同じ館の展覧会も rank の順で、同じなら始まりの早い順。
 */
export function planResult(index: PlanIndex, { trip, areas }: PlanCondition, oshiIds: readonly string[]): PlanResult {
  const oshiOrder = new Map(oshiIds.map((id, i) => [id, i]));
  const sortedSwords = sortByFame(index.swords, oshiIds).map((sword) => ({ sword, oshi: oshiOrder.has(sword.id) }));

  const venues: PlanVenueResult[] = [];
  const noticeVenues: PlanResult["noticeVenues"] = [];
  for (const venue of index.venues) {
    if (!inAreas(areas, venue.prefecture)) continue;
    const notices = (venue.notices ?? []).filter((n) => overlapsTrip({ start: n.start_date, end: n.end_date }, trip));
    const exhibitions = index.exhibitions
      .filter((ex) => {
        if (ex.venue_id !== venue.id) return false;
        const status = exhibitionStatus(ex, trip.from);
        return status === "ongoing" || (status === "upcoming" && ex.start_date <= trip.to);
      })
      .map((ex) => planExhibition(ex, trip, sortedSwords))
      .sort(
        (a, b) =>
          rank([a]) - rank([b]) ||
          compareText(a.exhibition.start_date, b.exhibition.start_date) ||
          compareText(a.exhibition.id, b.exhibition.id),
      );
    if (exhibitions.length > 0) {
      const r = rank(exhibitions);
      venues.push({ venue, oshi: r === 0 ? "meet" : r === 1 ? "announced" : null, notices, exhibitions });
    } else if (notices.length > 0) {
      noticeVenues.push({ venue, notices });
    }
  }
  const byPrefecture = (a: { venue: PlanVenue }, b: { venue: PlanVenue }) =>
    prefectureOrder(a.venue.prefecture) - prefectureOrder(b.venue.prefecture);
  venues.sort((a, b) => rank(a.exhibitions) - rank(b.exhibitions) || byPrefecture(a, b));
  noticeVenues.sort(byPrefecture);

  const results = venues.flatMap((v) => v.exhibitions);
  return {
    venues,
    noticeVenues,
    swordCount: new Set(results.flatMap((e) => e.swords.map((s) => s.sword.id))).size,
    exhibitionCount: results.length,
  };
}

// ---------- 文言 ----------

export function tripText({ from, to }: Trip): string {
  const year = (d: IsoDate) => `${d.slice(0, 4)}年`;
  if (from === to) return `${year(from)}${formatMonthDayWeek(from)}`;
  return `${year(from)}${formatMonthDayWeek(from)}〜${from.slice(0, 4) === to.slice(0, 4) ? "" : year(to)}${formatMonthDayWeek(to)}`;
}

export interface PeriodView {
  /** 行く日のうち、一部の日だけ */
  partial: boolean;
  text: string;
  /** 添える文言（終わりの日など） */
  detail: string | null;
}

/**
 * 展示期間（または会期）を、行く日に合わせた文言にする。ranges は、行く日と重なるものだけを渡す。
 * - 1日だけ：「2月28日（日）まで」
 * - 期間：「期間中ずっと」か、「1月12日（火）まで」「1月11日（月）から」「1月11日（月）〜1月12日（火）」
 */
export function periodView(ranges: readonly DateRange[], trip: Trip): PeriodView {
  const whole = ranges.find((r) => r.start <= trip.from && (r.end === null || trip.to <= r.end));
  if (whole) {
    const until = whole.end === null ? openEndLabel(whole.permanent) : `${formatMonthDayWeek(whole.end)}まで`;
    return trip.from === trip.to
      ? { partial: false, text: until, detail: whole.end === trip.to ? "この日が最終日" : null }
      : { partial: false, text: "期間中ずっと", detail: until };
  }
  const text = ranges
    .map((r) => {
      const start = r.start > trip.from ? formatMonthDayWeek(r.start) : null;
      const end = r.end !== null && r.end < trip.to ? formatMonthDayWeek(r.end) : null;
      if (start !== null && end !== null) return r.start === r.end ? `${start}だけ` : `${start}〜${end}`;
      return start !== null ? `${start}から` : `${end}まで`;
    })
    .join("、");
  // 「○日から」で終わるときは、いつまでかを添える
  const last = ranges[ranges.length - 1];
  const detail = last.end === null ? openEndLabel(last.permanent) : last.end >= trip.to ? `${formatMonthDayWeek(last.end)}まで` : null;
  return { partial: true, text, detail };
}
