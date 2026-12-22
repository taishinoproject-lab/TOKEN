// 館の閉室・休館のお知らせ（D-033）の判定と表示の文言。ビルド時とブラウザ側の両方で使う。
import { formatFullDate, type IsoDate } from "./date";
import type { Notice } from "./schema";

/** 終了日を過ぎていないお知らせを、開始日の早い順に返す。開始前のものも含む。 */
export function activeNotices(notices: readonly Notice[], today: IsoDate): Notice[] {
  return notices
    .filter((n) => n.end_date === null || today <= n.end_date)
    .sort((a, b) => (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : 0));
}

/** 期間の表示。開始前は「○年○月○日から」と分かる形にする。 */
export function noticePeriodText(notice: Pick<Notice, "start_date" | "end_date">, today: IsoDate): string {
  const start = formatFullDate(notice.start_date);
  if (notice.end_date === null) return `${start}から（再開の時期は未定）`;
  const end = formatFullDate(notice.end_date);
  return today < notice.start_date ? `${start}から（${end}まで）` : `${start}〜${end}`;
}
