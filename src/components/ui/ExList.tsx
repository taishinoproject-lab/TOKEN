// 展覧会の一覧（案Bの .ex-list）。左に日付を大きく、右に展覧会名と会場。
// 終了日が近いもの（emphasis）は日付を朱にする（docs/design/system.md §4.2）。
// 既定は開催中の展覧会の形（終了日＋「まで」）。開催予定の一覧などでは dateSuffix で「から」などに変える。
import type { CSSProperties, ReactNode } from "react";
import { formatDotDate, weekdayJa } from "../../lib/date";
import UnverifiedBadge from "./UnverifiedBadge";

export interface ExListItem {
  key: string;
  /** 左に大きく出す日付（既定では終了日） */
  end: string;
  /** 日付の代わりに大きく出す言葉（常設展示の「常設」。D-041）。あるときは日付を出さない */
  dateLabel?: string;
  /** 日付の下の曜日に続ける言葉。既定は「まで」 */
  dateSuffix?: string;
  /** 曜日の前に添える年（「2028年」）。月日だけでは、どの年か分からないとき */
  dateYear?: string;
  /** 日付の下にもう1段添える、いつまでか（「3.18（木）まで」）。左に始まりの日を出すとき */
  until?: string;
  /** until の前に添える年（「2027年」）。幅が足りないときは、年のあとで折り返す */
  untilYear?: string;
  emphasis?: boolean;
  /** 会期の残りの日数。あると、行の下の線の長さで残りを示す（30日で端まで。D-046） */
  daysLeft?: number;
  title: string;
  href: string;
  /** 会場（館名と所在地など） */
  venue: string;
  /** 会場の下に添える行（会期、出品物など） */
  notes?: string[];
  /** 会える有名な刀の名（短い一覧で使う）。補足ではなく本文の色で出す */
  swords?: string;
  /** 展覧会名の後ろに付ける札（延期・中止など） */
  badge?: ReactNode;
  unverified?: boolean;
}

interface Props {
  items: ExListItem[];
  /** 展覧会の一覧（/exhibitions）で使う、題名・会場・会える刀だけの短い形 */
  brief?: boolean;
  /** はじめに見せる件数。残りは HTML に入れたまま隠す */
  first?: number;
}

export default function ExList({ items, brief, first }: Props) {
  return (
    <ul className="ex-list" data-brief={brief || undefined}>
      {items.map((item, i) => (
        <li
          key={item.key}
          data-days={item.daysLeft}
          data-rest={first !== undefined && i >= first ? "" : undefined}
          style={item.daysLeft === undefined ? undefined : ({ "--left": Math.max(0, Math.min(30, item.daysLeft)) } as CSSProperties)}
        >
          <div className="date" data-soon={item.emphasis ? "" : undefined}>
            {item.dateLabel ? (
              <b>{item.dateLabel}</b>
            ) : (
              <>
                <b>{formatDotDate(item.end)}</b>
                <small>
                  {item.dateYear}（{weekdayJa(item.end)}）{item.dateSuffix ?? "まで"}
                </small>
                {item.until && (
                  <small className="until">
                    {item.untilYear && <span>{item.untilYear}</span>}
                    <span>{item.until}</span>
                  </small>
                )}
              </>
            )}
          </div>
          <div className="t">
            <a href={item.href}>{item.title}</a> {item.badge}
            {item.unverified && <UnverifiedBadge />}
          </div>
          <div className="v">
            {item.venue}
            {item.notes?.map((note) => (
              <span key={note} className="block">
                {note}
              </span>
            ))}
            {item.swords && <span className="swords">会える有名な刀：{item.swords}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}
