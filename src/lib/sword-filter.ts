// 刀剣の目録（/swords）の絞り込み（D-030）。
import type { IsoDate } from "./date";
import type { Designation } from "./schema";
import { compareEndDates, swordStatus, type ExhibitionForStatus, type SwordStatus } from "./status";

export interface SwordFilter {
  /** 展示中・開催予定の刀だけ */
  display: boolean;
  /** 国宝・重要文化財の刀だけ */
  designated: boolean;
}

export const NO_FILTER: SwordFilter = { display: false, designated: false };

/** 絞り込みは URL に残す（刀のページから戻ったときに保つため）。ほかの項目は変えない */
export function parseSwordFilter(search: string): SwordFilter {
  const params = new URLSearchParams(search);
  return { display: params.get("display") === "1", designated: params.get("designated") === "1" };
}

export function swordFilterSearch(filter: SwordFilter, currentSearch: string): string {
  const params = new URLSearchParams(currentSearch);
  for (const key of ["display", "designated"] as const) {
    if (filter[key]) params.set(key, "1");
    else params.delete(key);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

const STATUS_ORDER: Record<SwordStatus["kind"], number> = {
  on_display: 0,
  coming_in_ongoing: 1,
  upcoming_exhibition: 1,
  none: 2,
};

/** いま会える刀（終わりが近い順）→ これから展示される刀（始まりが近い順） */
function compareStatus(a: SwordStatus, b: SwordStatus): number {
  if (a.kind === "on_display" && b.kind === "on_display") return compareEndDates(a.until, b.until);
  if ("from" in a && "from" in b) return a.from < b.from ? -1 : a.from > b.from ? 1 : 0;
  return STATUS_ORDER[a.kind] - STATUS_ORDER[b.kind];
}

export interface FilteredSword<S> {
  sword: S;
  status: SwordStatus;
}

/** 絞り込む。展示で絞ったときだけ会期の順に並べ替え、それ以外は渡された順（五十音順）のまま */
export function filterSwords<S extends { id: string; designation: Designation }>(
  swords: readonly S[],
  exhibitions: readonly ExhibitionForStatus[],
  filter: SwordFilter,
  today: IsoDate,
): FilteredSword<S>[] {
  const rows = swords
    .filter((s) => !filter.designated || s.designation === "国宝" || s.designation === "重要文化財")
    .map((sword) => ({ sword, status: swordStatus(sword.id, exhibitions, today) }));
  if (!filter.display) return rows;
  return rows.filter((r) => r.status.kind !== "none").sort((a, b) => compareStatus(a.status, b.status));
}
