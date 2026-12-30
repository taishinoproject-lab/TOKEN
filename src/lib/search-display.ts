// 検索結果に添える「会えるかどうか」の1行（data-model.md §10.4）。
// 判定は status.ts の swordStatus をそのまま使い、刀のページやトップの「いま会える刀」と同じ結果にする。
// 判定に必要な項目だけを /search-index.json に入れ、ブラウザで今日の日付（日本時間）を使って判定する。
import { closedUntil, venueClosures } from "./closures";
import { addDays, displayPeriodLabel, formatMonthDayWeek, monthRange, untilLabel, type IsoDate, type YearMonth } from "./date";
import type { Exhibition, Venue } from "./schema";
import { datedRanges, exhibitionStatus, swordStatus, type DateRange, type ExhibitionForStatus, type SwordStatus } from "./status";
import { compareStatus } from "./sword-filter";

export interface SearchExhibition extends ExhibitionForStatus {
  venue_id: string;
  /** 未確認（confidence: "unverified"）の展覧会だけに付ける */
  unverified?: true;
}

export interface SearchVenue extends Pick<Venue, "id" | "name" | "prefecture"> {
  /** 短い名前（「東博」）。館の名前で探すときに使う（§10.6）。name と同じなら省略 */
  short_name?: string;
}

export interface SearchDisplayData {
  exhibitions: SearchExhibition[];
  /** 登録されているすべての館（館の名前や都道府県名で探したときに出す） */
  venues: SearchVenue[];
}

export const NO_DISPLAY_DATA: SearchDisplayData = { exhibitions: [], venues: [] };

type ExhibitionSource = Pick<
  Exhibition,
  "id" | "venue_id" | "start_date" | "end_date" | "permanent" | "status" | "periods" | "exhibits" | "confidence"
>;

/**
 * 検索用のインデックスに入れる、展覧会と館のデータ。
 * ビルドの時点で開催中・開催予定で、刀剣データに結び付いた出品物がある展覧会だけにする。館はすべて入れる。
 * 展示期間の区分は、刀の行が使っているものだけを残す。
 */
export function toSearchDisplay(
  exhibitions: readonly ExhibitionSource[],
  venues: readonly (SearchVenue & Pick<Venue, "closures">)[],
  buildToday: IsoDate,
): SearchDisplayData {
  const list = exhibitions.flatMap((ex): SearchExhibition[] => {
    const status = exhibitionStatus(ex, buildToday);
    const exhibits = ex.exhibits.filter((e) => e.sword_id);
    if ((status !== "ongoing" && status !== "upcoming") || exhibits.length === 0) return [];
    const usedPeriods = new Set(exhibits.flatMap((e) => e.period_ids ?? []));
    return [
      {
        id: ex.id,
        venue_id: ex.venue_id,
        start_date: ex.start_date,
        end_date: ex.end_date,
        ...(ex.permanent ? { permanent: true as const } : {}),
        periods: ex.periods.filter((p) => usedPeriods.has(p.id)),
        exhibits: exhibits.map((e) => ({
          sword_id: e.sword_id,
          ...(e.period_ids ? { period_ids: e.period_ids } : {}),
          ...(e.dates_unconfirmed ? { dates_unconfirmed: true as const } : {}),
        })),
        ...venueClosures(venues.find((v) => v.id === ex.venue_id), buildToday),
        ...(ex.confidence === "unverified" ? { unverified: true as const } : {}),
      },
    ];
  });
  return {
    exhibitions: list,
    venues: venues.map(({ id, name, short_name, prefecture }) => ({
      id,
      name,
      ...(short_name && short_name !== name ? { short_name } : {}),
      prefecture,
    })),
  };
}

export interface SwordDisplayLine {
  /** closed：展示中だが、会場が年末年始の休館中（D-079） */
  kind: SwordStatus["kind"] | "closed";
  /** 最初に出す言葉（「いま会えます」「1月8日（金）から」など） */
  lead: string;
  /** 会場。予定がなければ null */
  venue: SearchVenue | null;
  /** 会場の後に出す言葉（いま会える刀の「12月27日（日）まで」「常設展示」、休館中の「展示は1月31日（日）まで」）。なければ null */
  tail: string | null;
  /** 展示情報が未確認なので「要確認」を付ける */
  unverified: boolean;
}

function lineTexts(status: SwordStatus): Pick<SwordDisplayLine, "lead" | "tail"> {
  switch (status.kind) {
    case "on_display":
      if (status.closedUntil) {
        return { lead: `${formatMonthDayWeek(status.closedUntil)}まで休館`, tail: displayPeriodLabel(status.until, status.permanent) };
      }
      return {
        lead: "いま会えます",
        tail: untilLabel(status.until, status.permanent),
      };
    case "coming_in_ongoing":
    case "upcoming_exhibition":
      return { lead: `${formatMonthDayWeek(status.from)}から`, tail: null };
    case "announced":
      return { lead: "出品予定（展示日は要確認）", tail: null };
    case "none":
      return { lead: "展示の予定は見つかっていません", tail: null };
  }
}

/** 刀の状態を、検索結果の1行にする */
export function displayLine(status: SwordStatus, data: SearchDisplayData): SwordDisplayLine {
  const ex = status.kind === "none" ? undefined : data.exhibitions.find((e) => e.id === status.exhibitionId);
  return {
    kind: status.kind === "on_display" && status.closedUntil ? "closed" : status.kind,
    ...lineTexts(status),
    venue: data.venues.find((v) => v.id === ex?.venue_id) ?? null,
    unverified: ex?.unverified === true,
  };
}

/** 検索結果の刀に添える1行。today は日本時間の今日 */
export function swordDisplayLine(swordId: string, data: SearchDisplayData, today: IsoDate): SwordDisplayLine {
  return displayLine(swordStatus(swordId, data.exhibitions, today), data);
}

export interface DisplayedSword<S> {
  sword: S;
  line: SwordDisplayLine;
}

export interface PrefectureResult<S> {
  swords: DisplayedSword<S>[];
  venues: SearchVenue[];
}

/**
 * それらの館で、いま・これから会える刀（data-model.md §10.5・§10.6）。
 * 判定にはその館の展覧会だけを使う（いま別の館で展示中でも、このあとここに来る刀を出すため）。
 * 並びは目録の「展示中・予定だけ」と同じ：展示中（終わりが近い順）→ 開催予定（始まりが近い順）→ 展示日の分からない出品。
 */
export function swordsAtVenues<S extends { id: string; sortKey: string }>(
  venues: readonly SearchVenue[],
  swords: readonly S[],
  data: SearchDisplayData,
  today: IsoDate,
): DisplayedSword<S>[] {
  const venueIds = new Set(venues.map((v) => v.id));
  const exhibitions = data.exhibitions.filter((ex) => venueIds.has(ex.venue_id));
  return swords
    .map((sword) => ({ sword, status: swordStatus(sword.id, exhibitions, today) }))
    .filter(({ status }) => status.kind !== "none")
    .sort((a, b) => compareStatus(a.status, b.status) || (a.sword.sortKey < b.sword.sortKey ? -1 : a.sword.sortKey > b.sword.sortKey ? 1 : 0))
    .map(({ sword, status }) => ({ sword, line: displayLine(status, data) }));
}

/** その都道府県（地方なら、その中の都道府県）で会える刀と、館（data-model.md §10.5） */
export function searchPrefectures<S extends { id: string; sortKey: string }>(
  prefectures: readonly string[],
  swords: readonly S[],
  data: SearchDisplayData,
  today: IsoDate,
): PrefectureResult<S> {
  const venues = data.venues.filter((v) => prefectures.includes(v.prefecture));
  return { venues, swords: swordsAtVenues(venues, swords, data, today) };
}

/** 期間の中に、今日以降で、年末年始の休館（D-079）でない日が1日でもあるか */
function hasOpenDay(range: DateRange, from: IsoDate, to: IsoDate, closures: ExhibitionForStatus["closures"]): boolean {
  let day = range.start > from ? range.start : from;
  const last = range.end !== null && range.end < to ? range.end : to;
  while (day <= last) {
    const closed = closedUntil(closures, day);
    if (!closed) return true;
    day = addDays(closed, 1);
  }
  return false;
}

export interface MonthDisplay {
  status: SwordStatus;
  line: SwordDisplayLine;
}

/**
 * その月のうち、今日以降に1日でも会える刀の、その展示（data-model.md §10.9）。なければ null。
 * 展示日の分からない出品（D-032）は入れない。候補が2つ以上あれば、いま展示中のもの、始まりが早いものの順に選ぶ。
 * これから始まる展示にも、行く日を決められるように、終わりの日を添える。
 */
export function displayInMonth(swordId: string, data: SearchDisplayData, month: YearMonth, today: IsoDate): MonthDisplay | null {
  const { start, end } = monthRange(month);
  const from = start > today ? start : today;
  const [best] = datedRanges(swordId, data.exhibitions)
    .flatMap((range): { status: SwordStatus; tail: string | null }[] => {
      const ex = data.exhibitions.find((e) => e.id === range.exhibitionId);
      if (!ex || !hasOpenDay(range, from, end, ex.closures)) return [];
      const { exhibitionId } = range;
      if (range.start > today) return [{ status: { kind: "upcoming_exhibition", exhibitionId, from: range.start }, tail: untilLabel(range.end) }];
      const closed = closedUntil(ex.closures, today);
      const status: SwordStatus = {
        kind: "on_display",
        exhibitionId,
        until: range.end,
        ...(range.permanent ? { permanent: true as const } : {}),
        ...(closed ? { closedUntil: closed } : {}),
      };
      return [{ status, tail: null }];
    })
    .sort((a, b) => compareStatus(a.status, b.status));
  if (!best) return null;
  const line = displayLine(best.status, data);
  return { status: best.status, line: best.tail ? { ...line, tail: best.tail } : line };
}

/** 展示日の分からない出品（D-032）で、会期がその月にかかるものがあるか */
export function announcedInMonth(swordId: string, data: SearchDisplayData, month: YearMonth, today: IsoDate): boolean {
  const { start, end } = monthRange(month);
  const from = start > today ? start : today;
  return data.exhibitions.some(
    (ex) =>
      !ex.status &&
      ex.start_date <= end &&
      (ex.end_date === null || ex.end_date >= from) &&
      from <= end &&
      ex.exhibits.some((e) => e.sword_id === swordId && e.dates_unconfirmed),
  );
}
