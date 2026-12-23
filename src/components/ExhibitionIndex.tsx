// 展覧会の一覧を、開催中・開催予定・終了に分けて並べる（案Bの .ex-list。docs/design/system.md §4.2）。
// 展覧会の一覧（/exhibitions）、館ページ、刀匠ページで使う。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って分け直す。
// 「あと○日」の表示は未決定のため出さない（system.md §5）。
import { useEffect, useState } from "react";
import { daysBetween, todayJst } from "../lib/date";
import { groupExhibitions, type ExhibitionGroupKey } from "../lib/listing";
import { meetableSwords, shortSwordNamesText, type FamousExhibits } from "../lib/news";
import type { Confidence, Exhibition } from "../lib/schema";
import { exhibitionStatusView, formatSession } from "../lib/status-view";
import { ENDING_SOON_EMPHASIS_DAYS } from "../lib/top-page";
import type { ExhibitionStatus } from "../lib/status";
import ExList, { type ExListItem } from "./ui/ExList";
import StatusBadge from "./ui/StatusBadge";

export interface IndexExhibition extends Pick<Exhibition, "id" | "start_date" | "end_date" | "permanent" | "status"> {
  title: string;
  /** 「刀剣博物館　東京都墨田区」のような会場の表示 */
  venueText: string;
  confidence: Confidence;
  /** 会期の下に添える行（刀匠ページでの出品物など） */
  notes?: string[];
  /** 「会える刀」の行に使う、有名な刀の出品（brief のとき。有名な刀がなければ省く） */
  famous?: FamousExhibits & Pick<Exhibition, "periods">;
}

interface Props {
  exhibitions: IndexExhibition[];
  buildToday: string;
  /** 出す区分。既定は4つすべて。常設展示は、あるときだけ見出しごと出す */
  groups?: ExhibitionGroupKey[];
  /** 終了した展覧会を何件まで出すか（終了日の新しい順）。省略時はすべて */
  endedLimit?: number;
  /** 見出しの段。すぐ上の見出しがページの見出し（h1）なら 2 */
  headingLevel?: 2 | 3;
  /** 区分の見出しの id の接頭辞（同じページに2つ置くとき用） */
  idPrefix?: string;
  /**
   * 展覧会の一覧（/exhibitions）の短い形。1件を、題名・会場・会える刀の3段までにする。
   * 会期は左の日付と重なるので出さない（全体は展覧会のページにある）。
   */
  brief?: boolean;
}

const GROUP_LABELS: Record<ExhibitionGroupKey, string> = {
  ongoing: "開催中",
  permanent: "常設展示",
  upcoming: "開催予定",
  ended: "終了",
};

/**
 * 短い形で、見出しの横に添える言葉。会期の行をなくした分、行の下の線の意味と、
 * 常設展示でも見られない日があること（D-041）を、区分ごとに1回だけ書く。
 */
const BRIEF_ASIDE: Partial<Record<ExhibitionGroupKey, string>> = {
  ongoing: "下の線は残りの日数",
  permanent: "見られない日もあります",
};

function groupAside(key: ExhibitionGroupKey, count: number, brief: boolean, limited: boolean): string {
  if (!brief) return `${count}件${limited ? "（終了日の新しいものから）" : ""}`;
  if (limited) return `直近の${count}件`;
  const note = count > 0 ? BRIEF_ASIDE[key] : undefined;
  return note ? `${note}　${count}件` : `${count}件`;
}

/** 題名の後ろに付ける札。会期未定（D-012）は、会期の行がない短い形のときだけ札で示す */
function badgeOf(ex: IndexExhibition, status: ExhibitionStatus, brief: boolean) {
  if (status === "postponed" || status === "cancelled") {
    const view = exhibitionStatusView(status);
    return (
      <StatusBadge tone={view.tone} size="sm">
        {view.badge}
      </StatusBadge>
    );
  }
  if (brief && ex.end_date === null && !ex.permanent) {
    return (
      <StatusBadge tone="hold" size="sm">
        会期未定
      </StatusBadge>
    );
  }
  return undefined;
}

function toItem(ex: IndexExhibition, status: ExhibitionStatus, group: ExhibitionGroupKey, today: string, brief: boolean): ExListItem {
  const base = {
    key: ex.id,
    title: ex.title,
    href: `/exhibitions/${ex.id}`,
    venue: ex.venueText,
    notes: brief ? ex.notes : [formatSession(ex.start_date, ex.end_date, ex.permanent), ...(ex.notes ?? [])],
    swords: (brief && ex.famous && shortSwordNamesText(meetableSwords({ ...ex, ...ex.famous }, today))) || undefined,
    badge: badgeOf(ex, status, brief),
    unverified: ex.confidence === "unverified",
  };
  if (group === "permanent") return { ...base, end: ex.start_date, dateLabel: "常設" };
  if (group === "ongoing") {
    // 終了日が未定（D-012）なら開始日を出す。会期の行か札に「会期未定」が入る
    if (ex.end_date === null) return { ...base, end: ex.start_date, dateSuffix: "から" };
    const daysLeft = daysBetween(today, ex.end_date);
    return { ...base, end: ex.end_date, emphasis: daysLeft <= ENDING_SOON_EMPHASIS_DAYS, daysLeft };
  }
  if (group === "upcoming") return { ...base, end: ex.start_date, dateSuffix: "から" };
  return { ...base, end: ex.end_date ?? ex.start_date, dateSuffix: ex.end_date ? "まで" : "から" };
}

export function ExhibitionIndexView({
  exhibitions,
  today,
  groups = ["ongoing", "permanent", "upcoming", "ended"],
  endedLimit,
  idPrefix = "ex",
  headingLevel = 3,
  brief = false,
}: Omit<Props, "buildToday"> & { today: string }) {
  const grouped = groupExhibitions(exhibitions, today, { endedLimit });
  return (
    <>
      {groups.map((key) => {
        const list = grouped[key];
        if (key === "permanent" && list.length === 0) return null;
        const Heading = headingLevel === 2 ? "h2" : "h3";
        const headingId = `${idPrefix}-${key}`;
        return (
          <section key={key} className="ex-group" aria-labelledby={headingId} data-group={key}>
            <Heading id={headingId} className="cap">
              {GROUP_LABELS[key]}
              <span>{groupAside(key, list.length, brief, key === "ended" && endedLimit !== undefined)}</span>
            </Heading>
            {list.length === 0 ? (
              <p className="empty">{GROUP_LABELS[key]}の展覧会は登録されていません。</p>
            ) : (
              <ExList items={list.map(({ exhibition, status }) => toItem(exhibition, status, key, today, brief))} brief={brief} />
            )}
          </section>
        );
      })}
    </>
  );
}

export default function ExhibitionIndex({ buildToday, ...rest }: Props) {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return <ExhibitionIndexView {...rest} today={today} />;
}
