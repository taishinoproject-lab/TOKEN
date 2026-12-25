// 刀剣詳細の「展示」欄（data-model.md §9、docs/design/system.md §4.1）。
// 展示情報の表（会場・展覧会・この刀の展示・観覧料・次に会える・前回の公開）と、要確認の注意欄。
// いつ・どこで会えるかの結論は、ページの先頭（SwordLead.tsx、D-058）に出す。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って判定し直す。
import { Fragment, useEffect, useState } from "react";
import { dateWithYear, formatFullDate, todayJst, untilLabel } from "../lib/date";
import type { Confidence } from "../lib/schema";
import { sameSmithPicks } from "../lib/same-smith";
import { exhibitionStatus, lastDisplay, nextDisplay, swordStatus, type ExhibitionForStatus } from "../lib/status";
import { exhibitPeriodText, exhibitionStatusView, formatSession } from "../lib/status-view";
import ExhibitTable, { type InfoRow } from "./ui/ExhibitTable";
import SameSmith, { type SameSmithData } from "./SameSmith";
import HoursLink from "./venue-guide/HoursLink";
import StatusBadge from "./ui/StatusBadge";
import UnverifiedBadge from "./ui/UnverifiedBadge";
import Warn from "./ui/Warn";
import { VenueNoticesView, type VenueNoticeGroup } from "./VenueNotices";

export interface SwordExhibitionView extends ExhibitionForStatus {
  title: string;
  venue: { name: string; href?: string; prefecture?: string; guide_url?: string } | null;
  room?: string;
  admission?: string;
  official_url: string;
  verified_at: string;
  confidence: Confidence;
}

interface Props {
  swordId: string;
  /** 所蔵先。infoUrl は、所蔵館の展示案内のページ（なければ公式サイト） */
  holder: { text: string; href?: string; prefecture?: string; infoUrl?: string };
  /** 所蔵館の閉室・休館のお知らせ（D-033）。展示の予定がないときに出す */
  holderNotices?: VenueNoticeGroup;
  /** 公開についての短い案内（D-056）。展示の予定がないときに出す。refs は、出典の欄の番号 */
  accessNote?: { text: string; refs: number[] };
  /** 同じ刀匠の別の作に会える展覧会（D-067）。展示の予定がないときに出す */
  sameSmith?: SameSmithData;
  /** この刀が出品される展覧会（exhibits はこの刀の行だけ） */
  exhibitions: SwordExhibitionView[];
  /** ビルド時の今日の日付（日本時間） */
  buildToday: string;
}

const exhibitionHref = (id: string) => `/exhibitions/${id}`;

function LinkOrText({ text, href }: { text: string; href?: string }) {
  return href ? <a href={href}>{text}</a> : <>{text}</>;
}

/** 会場。館名（館のページへのリンク）・都道府県・展示室 */
function Place({ exhibition }: { exhibition: SwordExhibitionView }) {
  const { venue, room } = exhibition;
  if (!venue && !room) return null;
  return (
    <span className="place">
      {venue && <LinkOrText text={venue.name} href={venue.href} />}
      {venue?.prefecture && `（${venue.prefecture}）`}
      {room && <span className="sub">{room}</span>}
    </span>
  );
}

/** 公開についての案内。文の終わりの番号は、SourceRefs.astro と同じ形（React の中では .astro の部品を使えないため） */
function AccessNote({ text, refs }: { text: string; refs: number[] }) {
  return (
    <span className="block">
      {text}
      {refs.map((n) => (
        <Fragment key={n}>
          {"\u2060"}
          <a className="ref" href={`#src-${n}`} aria-label={`出典${n}`}>
            {n}
          </a>
        </Fragment>
      ))}
    </span>
  );
}

export function SwordExhibitView({ swordId, holder, holderNotices, accessNote, sameSmith, exhibitions, today }: Omit<Props, "buildToday"> & { today: string }) {
  const status = swordStatus(swordId, exhibitions, today);
  const byId = (id: string) => exhibitions.find((e) => e.id === id);
  const exhibition = status.kind === "none" ? undefined : byId(status.exhibitionId);
  const onDisplay = status.kind === "on_display";
  // いま展示中なら、その次の展示。そうでなければ、状態の判定で選んだ展示が「次」になる
  const following = onDisplay ? nextDisplay(swordId, exhibitions, today) : null;
  const last = status.kind === "none" ? lastDisplay(swordId, exhibitions, today) : null;

  // いつ・どこで会えるかの結論は、ページの先頭（SwordLead.tsx）にある。ここには、その続きだけを書き、同じことを繰り返さない
  const rows: InfoRow[] = [];
  if (exhibition) {
    const exhibits = status.kind === "announced" ? exhibition.exhibits.filter((e) => e.dates_unconfirmed) : exhibition.exhibits;
    rows.push(
      { label: "会場", value: <Place exhibition={exhibition} /> },
      {
        label: "展覧会",
        value: (
          <>
            <a href={exhibitionHref(exhibition.id)}>{exhibition.title}</a>
            <span className="sub">{formatSession(exhibition.start_date, exhibition.end_date, exhibition.permanent)}</span>
          </>
        ),
      },
    );
    // 会期中ずっと展示されるときは書かない（会期と同じになるため）
    if (exhibition.permanent || exhibition.periods.length > 0 || status.kind === "announced") {
      rows.push({ label: "この刀の展示", value: exhibitPeriodText(exhibition, exhibits) });
    }
    if (exhibition.admission) rows.push({ label: "観覧料", value: exhibition.admission });
  }
  if (following) {
    const ex = byId(following.exhibitionId);
    rows.push({
      label: "次に会える",
      value: (
        <>
          <b className="font-semibold">{dateWithYear(following.from, today)}から</b>
          {ex?.confidence === "unverified" && <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />}
          {following.until && <span className="sub">{untilLabel(following.until)}</span>}
          {ex && (
            <span className="sub">
              <a href={exhibitionHref(ex.id)}>{ex.title}</a>
              {ex.venue && ex.venue.name !== exhibition?.venue?.name && `　${ex.venue.name}`}
            </span>
          )}
        </>
      ),
    });
  }
  if (status.kind === "none") {
    if (holder.href) {
      rows.push({
        label: "所蔵先",
        value: (
          <>
            <a href={holder.href}>{holder.text}</a>
            {holder.prefecture && `（${holder.prefecture}）`}
          </>
        ),
      });
    }
    if (accessNote) rows.push({ label: "公開", value: <AccessNote {...accessNote} /> });
  }
  if (last) {
    const ex = byId(last.exhibitionId);
    rows.push({
      label: "前回の公開",
      value: (
        <>
          {formatFullDate(last.until)}まで
          {ex && (
            <span className="sub">
              <a href={exhibitionHref(ex.id)}>{ex.title}</a>
              {ex.venue && ex.venue.name !== holder.text && `　${ex.venue.name}`}
            </span>
          )}
        </>
      ),
    });
  }

  // この刀の話（所蔵先・公開・前回の公開）のあとに、別の刀の案内を置く
  const otherWorks = status.kind === "none" && sameSmith ? sameSmithPicks(sameSmith.exhibitions, today) : null;
  if (sameSmith && otherWorks && otherWorks.picks.length > 0) {
    rows.push({
      // この刀が「伝」なら、同じ刀匠とは言い切らない
      label: sameSmith.smiths.every((s) => s.basis === "伝") ? "伝わる刀匠" : "同じ刀匠",
      value: <SameSmith data={sameSmith} {...otherWorks} today={today} />,
    });
  }

  // 判定に使わなかった、開催中・開催予定の展覧会
  const others = exhibitions
    .filter((ex) => ex.id !== exhibition?.id && ex.id !== following?.exhibitionId)
    .map((ex) => ({ ex, exStatus: exhibitionStatus(ex, today) }))
    .filter(({ exStatus }) => exStatus === "ongoing" || exStatus === "upcoming")
    .sort((a, b) => (a.ex.start_date < b.ex.start_date ? -1 : a.ex.start_date > b.ex.start_date ? 1 : 0));

  return (
    <div data-status={status.kind}>
      {rows.length > 0 && <ExhibitTable rows={rows} caption="この刀の展示情報" />}
      {/* 展示中は、休館日の注意と利用案内へのリンクが先頭にある（ClosedDayNote.tsx）ので、くり返さない */}
      {!onDisplay && exhibition?.venue?.guide_url && <HoursLink href={exhibition.venue.guide_url} />}
      {status.kind === "none" && holder.infoUrl && (
        <div className="actions">
          <a className="btn" href={holder.infoUrl} rel="noopener noreferrer" target="_blank">
            所蔵先の展示案内を見る ↗<small>{new URL(holder.infoUrl).hostname}（外部サイト）</small>
          </a>
        </div>
      )}
      {status.kind === "none" && holderNotices && (
        <VenueNoticesView groups={[holderNotices]} heading="所蔵館のお知らせ" today={today} />
      )}
      {exhibition &&
        (exhibition.confidence === "unverified" ? (
          <Warn>
            この展示情報は、公式サイトでの確認がまだ済んでいません。{!onDisplay && "お出かけ前に"}
            <a href={exhibition.official_url} rel="noopener noreferrer" target="_blank">
              展覧会の公式ページ
            </a>
            をご確認ください。（最終確認日：{formatFullDate(exhibition.verified_at)}）
          </Warn>
        ) : onDisplay ? (
          <p className="note-line">
            展示情報の最終確認日：{formatFullDate(exhibition.verified_at)}
            <span className="inline-block">
              （
              <a href={exhibition.official_url} rel="noopener noreferrer" target="_blank">
                展覧会の公式ページ
              </a>
              ）
            </span>
          </p>
        ) : (
          <p className="note-line">
            展示情報の最終確認日：{formatFullDate(exhibition.verified_at)}。お出かけ前に
            <a href={exhibition.official_url} rel="noopener noreferrer" target="_blank">
              展覧会の公式ページ
            </a>
            もご確認ください。
          </p>
        ))}
      {others.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs text-ink-2">ほかの展示の予定</h3>
          <ul className="mt-1 text-sm">
            {others.map(({ ex, exStatus }) => {
              const exView = exhibitionStatusView(exStatus);
              return (
                <li key={ex.id} className="border-b border-line py-2">
                  <StatusBadge tone={exView.tone} size="sm">
                    {exView.badge}
                  </StatusBadge>{" "}
                  <a href={exhibitionHref(ex.id)}>{ex.title}</a>
                  {ex.venue && `（${ex.venue.name}）`}
                  <span className="block text-xs text-ink-2">{formatSession(ex.start_date, ex.end_date, ex.permanent)}</span>
                  {ex.exhibits.every((e) => e.dates_unconfirmed) && (
                    <span className="block text-xs text-ink-2">
                      出品予定（展示日は要確認。公式サイトで確認してください）
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function SwordExhibit({ buildToday, ...rest }: Props) {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return <SwordExhibitView {...rest} today={today} />;
}
