// トップページの「いま会える刀」「これから会える刀」「写真で見る刀」の抽出（data-model.md §11、T-207）。
// 今日の日付（日本時間）を引数で受け取り、ビルド時とブラウザ側の両方で同じ関数を使う。
import { compareEndDates, nextDisplay, swordStatus, type ExhibitionForStatus } from "./status";
import { daysBetween, type IsoDate } from "./date";

export interface NowOnDisplayItem {
  swordId: string;
  exhibitionId: string;
  /** この刀の展示の最終日。null は未定（D-012） */
  until: IsoDate | null;
  /** 常設展示（D-041）。until は null */
  permanent?: true;
  /** 会場が今日、年末年始の休館中なら、休館の最終日（D-079） */
  closedUntil?: IsoDate;
}

/**
 * 今日、展示されている刀（刀剣詳細の「いま会えます」と同じ判定。会場が年末年始の休館中の刀も含む）。
 * 終了日の近い順 → 終了日が未定のもの → 常設展示の順に並べる。同じ終了日なら swordIds の順。
 */
export function nowOnDisplay(
  swordIds: readonly string[],
  exhibitions: readonly ExhibitionForStatus[],
  today: IsoDate,
): NowOnDisplayItem[] {
  const items: NowOnDisplayItem[] = [];
  for (const swordId of swordIds) {
    const related = exhibitions.filter((ex) => ex.exhibits.some((e) => e.sword_id === swordId));
    if (related.length === 0) continue;
    const status = swordStatus(swordId, related, today);
    if (status.kind === "on_display") {
      items.push({
        swordId,
        exhibitionId: status.exhibitionId,
        until: status.until,
        ...(status.permanent ? { permanent: true as const } : {}),
        ...(status.closedUntil ? { closedUntil: status.closedUntil } : {}),
      });
    }
  }
  // Array.prototype.sort は安定なので、同じ終了日なら元の順を保つ
  return items.sort((a, b) => compareEndDates(a.until, b.until) || Number(a.permanent ?? false) - Number(b.permanent ?? false));
}

/** 今日より後に展示が始まる刀 */
export interface ComingItem {
  swordId: string;
  exhibitionId: string;
  /** この刀の展示の初日 */
  from: IsoDate;
}

/**
 * これから会える刀。始まりの近い順に並べ、同じ日なら swordIds の順。
 * いま展示されている刀は「いま会える刀」に出るので含めない。同じ刀は、いちばん早い展示だけを出す。
 * 展示日の分からない出品（D-032）は、始まりの日が分からないので含めない。
 */
export function comingToDisplay(
  swordIds: readonly string[],
  exhibitions: readonly ExhibitionForStatus[],
  today: IsoDate,
): ComingItem[] {
  return swordIds
    .flatMap((swordId) => {
      const next = nextDisplay(swordId, exhibitions, today);
      if (!next || swordStatus(swordId, exhibitions, today).kind === "on_display") return [];
      return [{ swordId, ...next }];
    })
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

/**
 * 「いま会える刀」「これから会える刀」に出す分を選ぶ（D-054）。同じ展覧会の刀だけで枠が埋まらないように、
 * 有名な刀を先に選び、足りない分をほかの刀で埋める。並びは、選んだあとも、渡された順（日付の近い順）のまま。
 */
export function famousFirstPicks<T extends { swordId: string }>(items: readonly T[], famousIds: ReadonlySet<string>, limit: number): T[] {
  const chosen = new Set(
    [...items.filter((i) => famousIds.has(i.swordId)), ...items.filter((i) => !famousIds.has(i.swordId))].slice(0, limit),
  );
  return items.filter((i) => chosen.has(i));
}

/**
 * 「いま会える刀」に出す分を選ぶ。期限のある刀を先に選び、常設展示の刀（D-041）は、それで足りないときだけ足す（D-062）。
 * 会場が年末年始の休館中の刀は、選ばない（D-079）。
 */
export function nowPicks<T extends { swordId: string; permanent?: true; closedUntil?: IsoDate }>(
  items: readonly T[],
  famousIds: ReadonlySet<string>,
  limit: number,
): T[] {
  const open = items.filter((i) => !i.closedUntil);
  const dated = famousFirstPicks(open.filter((i) => !i.permanent), famousIds, limit);
  return [...dated, ...famousFirstPicks(open.filter((i) => i.permanent), famousIds, limit - dated.length)];
}

/** 写真の下に出す、いま会える期限か、次に会える日。どちらもなければ null */
export type PhotoDisplay = ({ kind: "now" } & NowOnDisplayItem) | ({ kind: "coming" } & ComingItem) | null;

export interface PhotoPick {
  swordId: string;
  display: PhotoDisplay;
}

/**
 * 「写真で見る刀」に出す刀（D-047）。会える日の分かっている刀を先にし（展示中 → 始まりの近い順）、
 * 残りは swordIds の順（有名な刀から）に並べる。
 */
export function photoPicks(
  swordIds: readonly string[],
  exhibitions: readonly ExhibitionForStatus[],
  today: IsoDate,
  limit: number,
): PhotoPick[] {
  const dated: PhotoPick[] = [
    ...nowOnDisplay(swordIds, exhibitions, today).map((d) => ({ swordId: d.swordId, display: { kind: "now" as const, ...d } })),
    ...comingToDisplay(swordIds, exhibitions, today).map((d) => ({ swordId: d.swordId, display: { kind: "coming" as const, ...d } })),
  ];
  const datedIds = new Set(dated.map((d) => d.swordId));
  const rest = swordIds.filter((id) => !datedIds.has(id)).map((swordId) => ({ swordId, display: null }));
  return [...dated, ...rest].slice(0, limit);
}

/** 終了日の数字を朱にする日数（今日から○日以内に終わる。docs/design/system.md §4.2） */
export const ENDING_SOON_EMPHASIS_DAYS = 5;

/** 「あと○日」を出す日数（今日から○日以内に終わる。D-020） */
export const REMAINING_WITHIN_DAYS = 30;

/**
 * 終了日までの残り日数の表示（D-020）。0日は「本日まで」、1日は「明日まで」、それ以外は「あと○日」。
 */
export function remainingDaysLabel(daysLeft: number): string {
  if (daysLeft <= 0) return "本日まで";
  if (daysLeft === 1) return "明日まで";
  return `あと${daysLeft}日`;
}

/** 展示の最終日が30日以内に迫っていれば「あと○日」など。まだ先か、最終日が未定なら null */
export function remainingText(until: IsoDate | null, today: IsoDate): string | null {
  if (until === null) return null;
  const daysLeft = daysBetween(today, until);
  return daysLeft <= REMAINING_WITHIN_DAYS ? remainingDaysLabel(daysLeft) : null;
}
