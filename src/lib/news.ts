// 新しく載せた展示の一覧（D-039）。/news と /feed.xml で使う。
// 今日の日付（日本時間）を引数で受け取り、ビルド時とブラウザ側の両方で同じ関数を使う。
import { daysBetween, formatMonthDayJa, type IsoDate } from "./date";
import { catalogSwordName } from "./display-name";
import type { Exhibit, Exhibition, Smith, Sword, Venue } from "./schema";
import { compareEndDates, exhibitionStatus, swordStatus, type ExhibitionStatus } from "./status";

export interface NewsOptions {
  /** 載せた日から何日以内のものを出すか */
  withinDays: number;
  /** 最大件数 */
  limit: number;
}

export const NEWS_DEFAULTS: NewsOptions = { withinDays: 60, limit: 30 };

/** 一覧に出す展覧会。ブラウザに渡すので、必要な項目だけを持つ */
export interface NewsExhibition
  extends Pick<Exhibition, "id" | "title" | "start_date" | "end_date" | "permanent" | "status" | "periods" | "confidence"> {
  added_at: IsoDate;
  venueName: string;
  /** 都道府県と市区町村 */
  area: string;
  exhibits: FamousExhibits["exhibits"];
  famousSwords: FamousExhibits["famousSwords"];
}

/** 展覧会に出品される有名な刀。/news と展覧会の一覧（/exhibitions）で、同じ選び方・同じ順にする */
export interface FamousExhibits {
  /** 有名な刀（famous-swords.json）の出品の行だけ */
  exhibits: Pick<Exhibit, "sword_id" | "period_ids" | "dates_unconfirmed">[];
  /** 出品される有名な刀。famous-swords.json の順 */
  famousSwords: { id: string; name: string }[];
}

export interface NewsItem {
  exhibition: NewsExhibition;
  status: ExhibitionStatus;
  /** これから会える有名な刀の名（展示日が展覧会の会期と違うときは、日付を添える） */
  swords: string[];
}

export function famousExhibits(
  ex: Pick<Exhibition, "exhibits">,
  swordById: ReadonlyMap<string, Sword>,
  smiths: readonly Smith[],
  famousIds: readonly string[],
): FamousExhibits {
  const shown = new Set(ex.exhibits.map((e) => e.sword_id));
  const famousSwords = famousIds.flatMap((id) => {
    const sword = shown.has(id) ? swordById.get(id) : undefined;
    return sword ? [{ id, name: catalogSwordName(sword, smiths).heading }] : [];
  });
  const famousInExhibition = new Set(famousSwords.map((s) => s.id));
  return {
    exhibits: ex.exhibits
      .filter((e) => e.sword_id !== undefined && famousInExhibition.has(e.sword_id))
      .map((e) => ({ sword_id: e.sword_id, period_ids: e.period_ids, dates_unconfirmed: e.dates_unconfirmed })),
    famousSwords,
  };
}

/** データを一覧用の形にする。載せた日がないものと、ビルドの時点で古いもの・終わったものは渡さない。 */
export function toNewsExhibitions(
  exhibitions: readonly Exhibition[],
  venues: readonly Venue[],
  swords: readonly Sword[],
  smiths: readonly Smith[],
  famousIds: readonly string[],
  buildToday: IsoDate,
): NewsExhibition[] {
  const venueById = new Map(venues.map((v) => [v.id, v]));
  const swordById = new Map(swords.map((s) => [s.id, s]));
  return exhibitions.flatMap((ex) => {
    if (ex.added_at === undefined || !isListed(ex, ex.added_at, buildToday, NEWS_DEFAULTS.withinDays)) return [];
    const venue = venueById.get(ex.venue_id);
    return [
      {
        id: ex.id,
        title: ex.title,
        start_date: ex.start_date,
        end_date: ex.end_date,
        permanent: ex.permanent,
        status: ex.status,
        periods: ex.periods,
        confidence: ex.confidence,
        added_at: ex.added_at,
        venueName: venue ? `${venue.name}${ex.room ? ` ${ex.room}` : ""}` : ex.venue_id,
        area: venue ? `${venue.prefecture}${venue.city}` : "",
        ...famousExhibits(ex, swordById, smiths, famousIds),
      },
    ];
  });
}

function isListed(
  ex: Pick<Exhibition, "start_date" | "end_date" | "permanent" | "status">,
  addedAt: IsoDate,
  today: IsoDate,
  withinDays: number,
): boolean {
  const status = exhibitionStatus(ex, today);
  // 中止は、展覧会の一覧（groupExhibitions）と同じく終了の扱いにする
  return status !== "ended" && status !== "cancelled" && daysBetween(addedAt, today) <= withinDays;
}

/** これから会える有名な刀の名。前期で展示を終えた刀などは含めない（判定は data-model.md §9）。 */
export function meetableSwords(
  ex: FamousExhibits & Pick<Exhibition, "id" | "start_date" | "end_date" | "permanent" | "status" | "periods">,
  today: IsoDate,
): string[] {
  return ex.famousSwords.flatMap(({ id, name }) => {
    const status = swordStatus(id, [ex], today);
    switch (status.kind) {
      case "on_display":
        return [status.until === null || status.until === ex.end_date ? name : `${name}（${formatMonthDayJa(status.until)}まで）`];
      case "coming_in_ongoing":
      case "upcoming_exhibition":
        return [status.from === ex.start_date ? name : `${name}（${formatMonthDayJa(status.from)}から）`];
      case "announced":
        return [`${name}（展示日は要確認）`];
      case "none":
        return [];
    }
  });
}

const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const STATUS_ORDER: readonly ExhibitionStatus[] = ["ongoing", "upcoming", "postponed"];

/**
 * 載せた日の新しい順。同じ日の中は、会える有名な刀がある展覧会を先にし、
 * 開催中（終わりが近い順）、開催予定（始まりが近い順）、延期の順に並べる。
 */
export function newsItems(
  exhibitions: readonly NewsExhibition[],
  today: IsoDate,
  options: NewsOptions = NEWS_DEFAULTS,
): NewsItem[] {
  return exhibitions
    .filter((ex) => isListed(ex, ex.added_at, today, options.withinDays))
    .map((exhibition) => ({
      exhibition,
      status: exhibitionStatus(exhibition, today),
      swords: meetableSwords(exhibition, today),
    }))
    .sort((a, b) => {
      const [x, y] = [a.exhibition, b.exhibition];
      return (
        compareText(y.added_at, x.added_at) ||
        Number(b.swords.length > 0) - Number(a.swords.length > 0) ||
        STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
        (a.status === "ongoing" ? compareEndDates(x.end_date, y.end_date) : compareText(x.start_date, y.start_date)) ||
        compareText(x.id, y.id)
      );
    })
    .slice(0, options.limit);
}

/** 載せた日ごとにまとめる。items は newsItems の結果（新しい順）。 */
export function groupByAddedDate(items: readonly NewsItem[]): { date: IsoDate; items: NewsItem[] }[] {
  const groups: { date: IsoDate; items: NewsItem[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last?.date === item.exhibition.added_at) last.items.push(item);
    else groups.push({ date: item.exhibition.added_at, items: [item] });
  }
  return groups;
}

/** 1つの展覧会に並べる刀の名の数。これを超えた分は「ほか○口」にする */
export const NEWS_SWORDS_MAX = 5;

/** 「日本号、へし切長谷部 ほか2口」。刀がなければ null */
export function swordNamesText(names: readonly string[], max: number = NEWS_SWORDS_MAX): string | null {
  if (names.length === 0) return null;
  const rest = names.length - max;
  return `${names.slice(0, max).join("、")}${rest > 0 ? ` ほか${rest}口` : ""}`;
}

/** 展覧会の一覧（/exhibitions）で、1行に並べる刀の名の数 */
export const INDEX_SWORDS_MAX = 3;

/** 「日本号、へし切長谷部、安宅切 ほか」。ひと目で読めるように、残りの数は書かない。刀がなければ null */
export function shortSwordNamesText(names: readonly string[], max: number = INDEX_SWORDS_MAX): string | null {
  if (names.length === 0) return null;
  return `${names.slice(0, max).join("、")}${names.length > max ? " ほか" : ""}`;
}
