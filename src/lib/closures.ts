// 館の年末年始の休館（D-079）の判定。ビルド時とブラウザ側の両方で使う。毎週の休館日は扱わない（D-036・D-040）。
import type { IsoDate } from "./date";
import type { Venue } from "./schema";

/** 休館の期間（最初の日と最後の日を含む） */
export interface ClosurePeriod {
  start_date: IsoDate;
  end_date: IsoDate;
}

/** 今日が休館中なら、休館の最終日。休館中でない（または、休みを調べていない）なら null */
export function closedUntil(closures: readonly ClosurePeriod[] | undefined, today: IsoDate): IsoDate | null {
  return closures?.find((c) => c.start_date <= today && today <= c.end_date)?.end_date ?? null;
}

/** 画面に渡す、館の休館の期間。出典と、ビルドの時点で終わった分は渡さない。なければ項目ごと省く */
export function venueClosures(venue: Pick<Venue, "closures"> | undefined, buildToday: IsoDate): { closures?: ClosurePeriod[] } {
  const closures = (venue?.closures ?? [])
    .filter((c) => buildToday <= c.end_date)
    .map(({ start_date, end_date }) => ({ start_date, end_date }));
  return closures.length > 0 ? { closures } : {};
}
