// 刀の展示状況を画面側で判定するために渡す、展覧会のデータ（トップと刀剣の目録で使う）。
import type { NowExhibition } from "../components/NowOnDisplay";
import { venueClosures } from "./closures";
import type { IsoDate } from "./date";
import type { Exhibition, Venue } from "./schema";
import { exhibitionStatus } from "./status";

/**
 * 開催中・開催予定で、刀剣データに結び付いた出品物がある展覧会だけを選ぶ。
 * ビルドの時点で終わっている展覧会は、あとで開催中に戻ることはないので渡さない。
 */
export function toNowExhibitions(
  exhibitions: readonly Exhibition[],
  venues: readonly Venue[],
  buildToday: IsoDate,
): (NowExhibition & { prefecture?: string })[] {
  const venueById = new Map(venues.map((v) => [v.id, v]));
  return exhibitions
    .filter((ex) => {
      const status = exhibitionStatus(ex, buildToday);
      return (status === "ongoing" || status === "upcoming") && ex.exhibits.some((e) => e.sword_id);
    })
    .map((ex) => ({
      id: ex.id,
      start_date: ex.start_date,
      end_date: ex.end_date,
      permanent: ex.permanent,
      status: ex.status,
      periods: ex.periods,
      exhibits: ex.exhibits
        .filter((e) => e.sword_id)
        .map((e) => ({ sword_id: e.sword_id, period_ids: e.period_ids, dates_unconfirmed: e.dates_unconfirmed })),
      title: ex.title,
      venueName: venueById.get(ex.venue_id)?.name ?? ex.venue_id,
      prefecture: venueById.get(ex.venue_id)?.prefecture,
      ...venueClosures(venueById.get(ex.venue_id), buildToday),
      room: ex.room,
      confidence: ex.confidence,
    }));
}
