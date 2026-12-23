// 刀剣の目録（/swords）の絞り込み（D-030）と並び替え（D-031）。
import type { IsoDate } from "./date";
import type { Designation } from "./schema";
import { compareEndDates, swordStatus, type ExhibitionForStatus, type SwordStatus } from "./status";

export interface SwordFilter {
  /** 展示中・開催予定の刀だけ */
  display: boolean;
  /** 国宝・重要文化財の刀だけ */
  designated: boolean;
  /** 写真（D-047）のある刀だけ */
  photo?: boolean;
}

export const NO_FILTER: SwordFilter = { display: false, designated: false };

/** 絞り込みは URL に残す（刀のページから戻ったときに保つため）。ほかの項目は変えない */
export function parseSwordFilter(search: string): SwordFilter {
  const params = new URLSearchParams(search);
  return {
    display: params.get("display") === "1",
    designated: params.get("designated") === "1",
    ...(params.get("photo") === "1" ? { photo: true } : {}),
  };
}

export function swordFilterSearch(filter: SwordFilter, currentSearch: string): string {
  const params = new URLSearchParams(currentSearch);
  for (const key of ["display", "designated", "photo"] as const) {
    if (filter[key]) params.set(key, "1");
    else params.delete(key);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** 目録の並び。初期は「有名な刀から」 */
export type SwordSort = "famous" | "kana";

export function parseSwordSort(search: string): SwordSort {
  return new URLSearchParams(search).get("sort") === "kana" ? "kana" : "famous";
}

/** 初期の並びは URL に書かない。ほかの項目は変えない */
export function swordSortSearch(sort: SwordSort, currentSearch: string): string {
  const params = new URLSearchParams(currentSearch);
  if (sort === "kana") params.set("sort", sort);
  else params.delete("sort");
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** famousIds の順に並べ、載っていない刀は渡された順（五十音順）のまま後ろに続ける */
export function sortByFame<S extends { id: string }>(swords: readonly S[], famousIds: readonly string[]): S[] {
  const rank = new Map(famousIds.map((id, i) => [id, i]));
  const rankOf = (s: S) => rank.get(s.id) ?? famousIds.length;
  // Array.prototype.sort は安定
  return [...swords].sort((a, b) => rankOf(a) - rankOf(b));
}

const STATUS_ORDER: Record<SwordStatus["kind"], number> = {
  on_display: 0,
  coming_in_ongoing: 1,
  upcoming_exhibition: 1,
  announced: 2,
  none: 3,
};

/**
 * いま会える刀（終わりが近い順）→ これから展示される刀（始まりが近い順）→ 展示日の分からない刀（D-032）。
 * 展示日の分からない刀は、開催中（会期の終わりが近い順）→ 開催予定（会期の始まりが近い順）
 */
export function compareStatus(a: SwordStatus, b: SwordStatus): number {
  if (a.kind === "on_display" && b.kind === "on_display") return compareEndDates(a.until, b.until);
  if (a.kind === "announced" && b.kind === "announced") {
    if (a.ongoing !== b.ongoing) return a.ongoing ? -1 : 1;
    if (a.ongoing) return compareEndDates(a.end, b.end);
    return a.start < b.start ? -1 : a.start > b.start ? 1 : 0;
  }
  if ("from" in a && "from" in b) return a.from < b.from ? -1 : a.from > b.from ? 1 : 0;
  return STATUS_ORDER[a.kind] - STATUS_ORDER[b.kind];
}

export interface FilteredSword<S> {
  sword: S;
  status: SwordStatus;
}

/** 絞り込む。展示で絞ったときだけ会期の順に並べ替え、それ以外は渡された順のまま */
export function filterSwords<S extends { id: string; designation: Designation; hasPhoto?: boolean }>(
  swords: readonly S[],
  exhibitions: readonly ExhibitionForStatus[],
  filter: SwordFilter,
  today: IsoDate,
): FilteredSword<S>[] {
  const rows = swords
    .filter((s) => !filter.designated || s.designation === "国宝" || s.designation === "重要文化財")
    .filter((s) => !filter.photo || s.hasPhoto === true)
    .map((sword) => ({ sword, status: swordStatus(sword.id, exhibitions, today) }));
  if (!filter.display) return rows;
  return rows.filter((r) => r.status.kind !== "none").sort((a, b) => compareStatus(a.status, b.status));
}
