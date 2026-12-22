// 館の閉室・休館のお知らせ（D-033）。館ページ、刀剣ページの展示欄、展覧会の一覧で使う。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って判定し直す。
import { useEffect, useState } from "react";
import { formatFullDate, todayJst } from "../lib/date";
import { activeNotices, noticePeriodText } from "../lib/notices";
import type { Notice } from "../lib/schema";
import { latestRetrievedAt } from "../lib/ui-format";

export interface VenueNoticeGroup {
  /** 館の名前を添えるとき（展覧会の一覧、刀剣ページ） */
  venue?: { name: string; href?: string };
  notices: Notice[];
}

interface Props {
  groups: VenueNoticeGroup[];
  heading?: string;
  /** 展覧会の一覧で使う、小さい表示 */
  compact?: boolean;
}

export function VenueNoticesView({ groups, heading = "お知らせ", compact, today }: Props & { today: string }) {
  const items = groups.flatMap(({ venue, notices }) =>
    activeNotices(notices, today).map((notice) => ({ venue, notice })),
  );
  if (items.length === 0) return null;
  return (
    <div className="notice" data-compact={compact || undefined} role="note">
      <p className="notice-h">{heading}</p>
      <ul>
        {items.map(({ venue, notice }, i) => {
          const checked = latestRetrievedAt(notice.sources);
          return (
            <li key={i}>
              <p>
                {venue && (
                  <>
                    {venue.href ? <a href={venue.href}>{venue.name}</a> : venue.name}
                    {"："}
                  </>
                )}
                {notice.text}
              </p>
              <p className="notice-meta">
                <span>期間：{noticePeriodText(notice, today)}</span>
                <a href={notice.sources[0].url} rel="noopener noreferrer" target="_blank">
                  公式ページ ↗
                </a>
                {checked && <span>最終確認日：{formatFullDate(checked)}</span>}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function VenueNotices({ buildToday, ...rest }: Props & { buildToday: string }) {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return <VenueNoticesView {...rest} today={today} />;
}
