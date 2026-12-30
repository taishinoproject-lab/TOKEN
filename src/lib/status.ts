// 状態の判定（data-model.md §9）。今日の日付（日本時間）を引数で受け取る。
// ビルド時とブラウザ側の両方で同じ関数を使う。
import { addDays, formatMonthDay, openEndLabel, type IsoDate } from "./date";
import { closedUntil, type ClosurePeriod } from "./closures";
import type { Exhibit, Exhibition } from "./schema";

export type ExhibitionStatus = "upcoming" | "ongoing" | "ended" | "cancelled" | "postponed";

type ExhibitionDates = Pick<Exhibition, "start_date" | "end_date" | "permanent" | "status">;
export type ExhibitionForStatus = Pick<Exhibition, "id" | "start_date" | "end_date" | "permanent" | "status" | "periods"> & {
  exhibits: Pick<Exhibit, "sword_id" | "period_ids" | "dates_unconfirmed">[];
  /** 会場の館の、年末年始の休館（D-079）。分かっている館だけ */
  closures?: ClosurePeriod[];
};

export interface DateRange {
  start: IsoDate;
  /** 最終日（この日を含む）。null は終了日が未定（D-012） */
  end: IsoDate | null;
  /** 常設展示（D-041）。end は null */
  permanent?: true;
}

/** 終了日を比べる。null（未定）はどの日付よりも後として扱う。 */
export function compareEndDates(a: IsoDate | null, b: IsoDate | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

/** 終了日が未定の展覧会は、開始日を過ぎたら開催中として扱う（終了の判定ができないため）。 */
export function exhibitionStatus(exhibition: ExhibitionDates, today: IsoDate): ExhibitionStatus {
  if (exhibition.status) return exhibition.status;
  if (today < exhibition.start_date) return "upcoming";
  if (exhibition.end_date !== null && today > exhibition.end_date) return "ended";
  return "ongoing";
}

export const exhibitionStatusLabel: Record<ExhibitionStatus, string> = {
  upcoming: "開催予定",
  ongoing: "開催中",
  ended: "終了",
  cancelled: "中止",
  postponed: "延期",
};

/** 隣り合う（または重なる）期間をつなげる。前期・後期の両方に出る刀は、1つの連続した期間として扱う。 */
export function mergeRanges(ranges: readonly DateRange[]): DateRange[] {
  const sorted = [...ranges].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const merged: DateRange[] = [];
  for (const r of sorted) {
    const last = merged.at(-1);
    if (last && (last.end === null || r.start <= addDays(last.end, 1))) {
      if (compareEndDates(r.end, last.end) > 0) last.end = r.end;
    } else {
      merged.push({ ...r });
    }
  }
  return merged;
}

/**
 * 出品物が展示される期間。period_ids が省略または空なら会期全体。
 * 存在しない period_id は無視する（検証スクリプトでエラーになる）。
 */
export function exhibitDisplayRanges(
  exhibition: Pick<Exhibition, "start_date" | "end_date" | "permanent" | "periods">,
  exhibit: Pick<Exhibit, "period_ids">,
): DateRange[] {
  if (!exhibit.period_ids || exhibit.period_ids.length === 0) {
    return [{ start: exhibition.start_date, end: exhibition.end_date, ...(exhibition.permanent ? { permanent: true as const } : {}) }];
  }
  const ranges = exhibit.period_ids
    .map((pid) => exhibition.periods.find((p) => p.id === pid))
    .filter((p): p is Exhibition["periods"][number] => p !== undefined)
    .map((p) => ({ start: p.start_date, end: p.end_date }));
  return mergeRanges(ranges);
}

export type SwordStatus =
  /** 1. 今日、展示されている。until が null なら終了日は未定。closedUntil は、会場が今日、年末年始の休館中のときだけ付く、休館の最終日（D-079） */
  | { kind: "on_display"; exhibitionId: string; until: IsoDate | null; permanent?: true; closedUntil?: IsoDate }
  /** 2. 展覧会は開催中だが、この刀の展示はこれから */
  | { kind: "coming_in_ongoing"; exhibitionId: string; from: IsoDate }
  /** 3. 開催予定の展覧会に出品される */
  | { kind: "upcoming_exhibition"; exhibitionId: string; from: IsoDate }
  /** 4. 出品は告知されているが、展示日が分からない（D-032）。start・end は展覧会の会期 */
  | { kind: "announced"; exhibitionId: string; start: IsoDate; end: IsoDate | null; ongoing: boolean }
  /** 5. どれでもない（所蔵先を表示する） */
  | { kind: "none" };

/**
 * 刀剣ページでの状態（§9 の判定順）。
 * 同じ順位の候補が複数あるときは、1 は休館中でない会場（D-079）、終了日が遅いもの（未定は最も遅いとみなす）の順に優先し、2・3 は開始日が早いものを選ぶ。
 * 4 は開催中を優先し、同じなら会期の開始日が早いものを選ぶ。展示日の分からない行（dates_unconfirmed）は、1〜3 の判定に使わない。
 */
export function swordStatus(
  swordId: string,
  exhibitions: readonly ExhibitionForStatus[],
  today: IsoDate,
): SwordStatus {
  let onDisplay: Extract<SwordStatus, { kind: "on_display" }> | null = null;
  let coming: Extract<SwordStatus, { kind: "coming_in_ongoing" }> | null = null;
  let upcoming: Extract<SwordStatus, { kind: "upcoming_exhibition" }> | null = null;
  let announced: Extract<SwordStatus, { kind: "announced" }> | null = null;

  for (const ex of exhibitions) {
    const exStatus = exhibitionStatus(ex, today);
    if (exStatus !== "ongoing" && exStatus !== "upcoming") continue;

    const rows = ex.exhibits.filter((e) => e.sword_id === swordId);
    if (rows.some((e) => e.dates_unconfirmed)) {
      const ongoing = exStatus === "ongoing";
      if (
        !announced ||
        (ongoing && !announced.ongoing) ||
        (ongoing === announced.ongoing && ex.start_date < announced.start)
      ) {
        announced = { kind: "announced", exhibitionId: ex.id, start: ex.start_date, end: ex.end_date, ongoing };
      }
    }

    const closed = closedUntil(ex.closures, today);
    const ranges = mergeRanges(rows.filter((e) => !e.dates_unconfirmed).flatMap((e) => exhibitDisplayRanges(ex, e)));
    for (const r of ranges) {
      if (r.start <= today && (r.end === null || today <= r.end)) {
        const better =
          !onDisplay ||
          (Boolean(onDisplay.closedUntil) === Boolean(closed) ? compareEndDates(r.end, onDisplay.until) > 0 : !closed);
        if (better) {
          onDisplay = {
            kind: "on_display",
            exhibitionId: ex.id,
            until: r.end,
            ...(r.permanent ? { permanent: true as const } : {}),
            ...(closed ? { closedUntil: closed } : {}),
          };
        }
      } else if (r.start > today) {
        if (exStatus === "ongoing") {
          if (!coming || r.start < coming.from) {
            coming = { kind: "coming_in_ongoing", exhibitionId: ex.id, from: r.start };
          }
        } else if (!upcoming || r.start < upcoming.from) {
          upcoming = { kind: "upcoming_exhibition", exhibitionId: ex.id, from: r.start };
        }
      }
    }
  }

  return onDisplay ?? coming ?? upcoming ?? announced ?? { kind: "none" };
}

/** 中止・延期でない展覧会での、この刀の展示期間（展示日の分からない行は除く） */
export function datedRanges(swordId: string, exhibitions: readonly ExhibitionForStatus[]): (DateRange & { exhibitionId: string })[] {
  return exhibitions
    .filter((ex) => !ex.status)
    .flatMap((ex) =>
      mergeRanges(
        ex.exhibits.filter((e) => e.sword_id === swordId && !e.dates_unconfirmed).flatMap((e) => exhibitDisplayRanges(ex, e)),
      ).map((r) => ({ ...r, exhibitionId: ex.id })),
    );
}

/** 今日より後に始まる展示のうち、最も早いもの（D-045）。いま展示されている刀の「次」に使う。 */
export function nextDisplay(
  swordId: string,
  exhibitions: readonly ExhibitionForStatus[],
  today: IsoDate,
): { exhibitionId: string; from: IsoDate; until: IsoDate | null } | null {
  let next: { exhibitionId: string; from: IsoDate; until: IsoDate | null } | null = null;
  for (const r of datedRanges(swordId, exhibitions)) {
    if (r.start > today && (!next || r.start < next.from)) next = { exhibitionId: r.exhibitionId, from: r.start, until: r.end };
  }
  return next;
}

/** 終わった展示のうち、最も新しいもの（D-045）。予定のない刀の「前回の公開」に使う。 */
export function lastDisplay(
  swordId: string,
  exhibitions: readonly ExhibitionForStatus[],
  today: IsoDate,
): { exhibitionId: string; until: IsoDate } | null {
  let last: { exhibitionId: string; until: IsoDate } | null = null;
  for (const r of datedRanges(swordId, exhibitions)) {
    if (r.end !== null && r.end < today && (!last || r.end > last.until)) last = { exhibitionId: r.exhibitionId, until: r.end };
  }
  return last;
}

/** 刀剣の状態を、画面に出す一文にする。 */
export function swordStatusText(status: SwordStatus, holderText: string): string {
  switch (status.kind) {
    case "on_display":
      return status.until === null
        ? `いま会えます・${openEndLabel(status.permanent)}`
        : `いま会えます（${formatMonthDay(status.until)}まで）`;
    case "coming_in_ongoing":
      return `${formatMonthDay(status.from)}から展示`;
    case "upcoming_exhibition":
      return `開催予定（${formatMonthDay(status.from)}から展示）`;
    case "announced":
      return "出品予定（展示日は要確認）";
    case "none":
      return `所蔵：${holderText}`;
  }
}
