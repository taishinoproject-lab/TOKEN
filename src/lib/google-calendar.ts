// Google カレンダーへのリンクを作る（D-043）。
// Android では .ics の購読リンク（webcal:）を開けず、Google カレンダーのアプリからは URL での購読もできないため、
// 予定を1件ずつ追加するリンクを主に使う。購読のリンクは、パソコンのブラウザ用。
import { addDays, type IsoDate } from "./date";
import { formatIcsDate, type IcsEvent } from "./ics";

/** 予定の内容が入った、Google カレンダーの登録画面の URL。終日の予定の終わりは、最終日の翌日で渡す。 */
export function googleEventUrl(event: Pick<IcsEvent, "start" | "end" | "summary" | "description" | "location">): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.summary,
    dates: `${formatIcsDate(event.start)}/${formatIcsDate(addDays(event.end, 1))}`,
    details: event.description,
  });
  if (event.location) params.set("location", event.location);
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** .ics の URL を、Google カレンダー（パソコンのブラウザ）で購読する画面の URL。公開先の絶対 URL を渡す。 */
export function googleSubscribeUrl(icsUrl: string): string {
  const webcal = icsUrl.replace(/^https?:/, "webcal:");
  return `https://calendar.google.com/calendar/r?${new URLSearchParams({ cid: webcal })}`;
}

/** まだ終わっていない予定だけを残す（終わった会期を追加するボタンを出さないため）。 */
export function upcomingEvents<T extends { end: IsoDate }>(events: readonly T[], today: IsoDate): T[] {
  return events.filter((e) => e.end >= today);
}
