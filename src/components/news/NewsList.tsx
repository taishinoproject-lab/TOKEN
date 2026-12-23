// 新しく載せた展示（D-039）。/news の一覧（載せた日ごと）。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って判定し直す。
import { useEffect, useState } from "react";
import { daysBetween, formatFullDate, todayJst } from "../../lib/date";
import {
  groupByAddedDate,
  newsItems,
  swordNamesText,
  type NewsExhibition,
  type NewsItem,
} from "../../lib/news";
import { exhibitionStatusView, formatSession } from "../../lib/status-view";
import { ENDING_SOON_EMPHASIS_DAYS } from "../../lib/top-page";
import ExList, { type ExListItem } from "../ui/ExList";
import StatusBadge from "../ui/StatusBadge";
import "./news.css";

interface Props {
  exhibitions: NewsExhibition[];
  buildToday: string;
}

/** 左の日付は、展覧会の一覧と同じく、開催中なら終了日、開催予定なら開始日にする */
function toListItem({ exhibition: ex, status, swords }: NewsItem, today: string): ExListItem {
  const view = exhibitionStatusView(status);
  const names = swordNamesText(swords);
  const end = status === "ongoing" ? ex.end_date : null;
  return {
    key: ex.id,
    end: end ?? ex.start_date,
    dateLabel: ex.permanent ? "常設" : undefined,
    dateSuffix: end ? "まで" : "から",
    emphasis: end !== null && daysBetween(today, end) <= ENDING_SOON_EMPHASIS_DAYS,
    title: ex.title,
    href: `/exhibitions/${ex.id}`,
    venue: `${ex.venueName}　${ex.area}`,
    notes: [
      formatSession(ex.start_date, ex.end_date, ex.permanent),
      ...(names ? [`会える有名な刀：${names}`] : []),
    ],
    badge: (
      <StatusBadge tone={view.tone} size="sm">
        {view.badge}
      </StatusBadge>
    ),
    unverified: ex.confidence === "unverified",
  };
}

export function NewsPageView({ exhibitions, today }: { exhibitions: NewsExhibition[]; today: string }) {
  const groups = groupByAddedDate(newsItems(exhibitions, today));
  if (groups.length === 0) {
    return (
      <p className="empty">
        最近、新しく載った展覧会はありません。<a href="/exhibitions">展覧会の一覧</a>をご覧ください。
      </p>
    );
  }
  return (
    <div className="news">
      {groups.map(({ date, items }) => (
        <section key={date} aria-labelledby={`news-${date}`} data-added={date}>
          <h2 id={`news-${date}`} className="cap news-date">
            {formatFullDate(date)}
            <span>{items.length}件</span>
          </h2>
          <ExList items={items.map((item) => toListItem(item, today))} />
        </section>
      ))}
    </div>
  );
}

export default function NewsList({ exhibitions, buildToday }: Props) {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return <NewsPageView exhibitions={exhibitions} today={today} />;
}
