// 刀のページの先頭に出す結論（いま会えるか、次はいつどこで会えるか）。黒い舞台（.stage）の中で使う。
// 状態・日付・館を、いつも同じ順に出す。くわしいこと（展覧会、展示室、観覧料など）は、下の「展示」の欄（SwordExhibit.tsx）にある。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って判定し直す。
import { useEffect, useState } from "react";
import { dateWithYear, displayPeriodLabel, todayJst, untilLabel } from "../lib/date";
import { swordStatus } from "../lib/status";
import { closedDayText, formatSession } from "../lib/status-view";
import { venueWithPrefecture } from "../lib/ui-format";
import type { SwordExhibitionView } from "./SwordExhibit";
import ClosedDayNote from "./ClosedDayNote";
import StatusBadge from "./ui/StatusBadge";
import UnverifiedBadge from "./ui/UnverifiedBadge";

interface Props {
  swordId: string;
  exhibitions: SwordExhibitionView[];
  buildToday: string;
}

export function SwordLeadView({ swordId, exhibitions, today }: Omit<Props, "buildToday"> & { today: string }) {
  const status = swordStatus(swordId, exhibitions, today);
  if (status.kind === "none") {
    return (
      <div className="sword-lead" data-status="none">
        <p className="when">展示の予定は見つかっていません</p>
        <p className="where">公式サイトで発表が確認できたら載せます。</p>
      </div>
    );
  }
  const ex = exhibitions.find((e) => e.id === status.exhibitionId);
  const onDisplay = status.kind === "on_display";
  // 会場が今日、年末年始の休館中なら、休館の最終日（D-079）
  const closed = status.kind === "on_display" ? status.closedUntil : undefined;
  return (
    <div className="sword-lead" data-status={closed ? "closed" : status.kind}>
      <p>
        <StatusBadge tone={onDisplay && !closed ? "ok" : "soon"}>
          {closed ? "年末年始の休館中" : onDisplay ? "いま会えます" : status.kind === "announced" ? "出品予定" : "次に会える"}
        </StatusBadge>
        {ex?.confidence === "unverified" && <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />}
      </p>
      <p className="when">
        {closed ? (
          `${dateWithYear(closed, today)}まで休館`
        ) : onDisplay ? (
          untilLabel(status.until, status.permanent)
        ) : status.kind === "announced" ? (
          <>
            展示日は<UnverifiedBadge title="出品は告知されていますが、この刀の展示日は公式ページに記載がありません" />
          </>
        ) : (
          `${dateWithYear(status.from, today)}から`
        )}
      </p>
      {ex?.venue && (
        <p className="where">
          {venueWithPrefecture(ex.venue.name, ex.venue.prefecture)}
          {status.kind === "on_display" && closed && <span className="session">{displayPeriodLabel(status.until, status.permanent)}</span>}
          {status.kind === "announced" && <span className="session">会期 {formatSession(ex.start_date, ex.end_date, ex.permanent)}</span>}
        </p>
      )}
      {onDisplay && ex && (
        <ClosedDayNote
          texts={closed ? [] : [closedDayText(today)]}
          link={ex.venue?.guide_url ? { label: "公式の利用案内", href: ex.venue.guide_url } : { label: "展覧会の公式ページ", href: ex.official_url }}
        />
      )}
    </div>
  );
}

export default function SwordLead({ buildToday, ...rest }: Props) {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return <SwordLeadView {...rest} today={today} />;
}
