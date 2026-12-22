// 新しく載せた展示（D-039）。/news の一覧（載せた日ごと）と、トップの小さな欄（直近3件）。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って判定し直す。
import { useEffect, useState } from "react";
import { daysBetween, formatFullDate, formatMonthDayJa, todayJst } from "../../lib/date";
import {
  groupByAddedDate,
  NEWS_TOP_OPTIONS,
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
  /** page：/news の一覧、top：トップの小さな欄 */
  variant: "page" | "top";
}

/** 左の日付は、展覧会の一覧と同じく、開催中なら終了日、開催予定なら開始日にする */
function toListItem({ exhibition: ex, status, swords }: NewsItem, today: string, showAdded: boolean): ExListItem {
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
      ...(showAdded ? [`${formatMonthDayJa(ex.added_at)}に掲載`] : []),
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
      <p className="gothic mt-6 text-sm">
        最近、新しく載せた展示はありません。<a href="/exhibitions">展覧会の一覧</a>をご覧ください。
      </p>
    );
  }
  return (
    <div className="news">
      {groups.map(({ date, items }) => (
        <section key={date} className="mt-6" aria-labelledby={`news-${date}`} data-added={date}>
          <h2 id={`news-${date}`} className="cap">
            {formatFullDate(date)}
            <span>{items.length}件</span>
          </h2>
          <ExList items={items.map((item) => toListItem(item, today, false))} />
        </section>
      ))}
    </div>
  );
}

/** 新着がないときは、見出しも含めて何も出さない */
export function NewsTopView({ exhibitions, today }: { exhibitions: NewsExhibition[]; today: string }) {
  const items = newsItems(exhibitions, today, NEWS_TOP_OPTIONS);
  if (items.length === 0) return null;
  return (
    <section className="sec news" aria-labelledby="h-news">
      <div className="wrap">
        <div className="sec-h">
          <h2 id="h-news">新しく載せた展示</h2>
          <span className="aside">直近の{items.length}件</span>
        </div>
        <ExList items={items.map((item) => toListItem(item, today, true))} />
        <p className="news-more">
          <a href="/news">新しく載せた展示をすべて見る</a>
        </p>
      </div>
    </section>
  );
}

export default function NewsList({ exhibitions, buildToday, variant }: Props) {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  const View = variant === "top" ? NewsTopView : NewsPageView;
  return <View exhibitions={exhibitions} today={today} />;
}
