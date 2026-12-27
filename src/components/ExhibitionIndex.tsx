// 展覧会の一覧を、開催中・開催予定・終了に分けて並べる（案Bの .ex-list。docs/design/system.md §4.2）。
// 展覧会の一覧（/exhibitions）、館ページ、刀匠ページで使う。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って分け直す。
// 「あと○日」の表示は未決定のため出さない（system.md §5）。
import { useEffect, useRef, useState } from "react";
import { areaOptions, availableArea, inArea, type AreaFilter } from "../lib/area-filter";
import { daysBetween, formatDotDate, todayJst, weekdayJa } from "../lib/date";
import { groupExhibitions, type ExhibitionGroupKey } from "../lib/listing";
import { meetableSwords, shortSwordNamesText, type FamousExhibits } from "../lib/news";
import type { Confidence, Exhibition } from "../lib/schema";
import { exhibitionStatusView, formatSession } from "../lib/status-view";
import { ENDING_SOON_EMPHASIS_DAYS } from "../lib/top-page";
import type { ExhibitionStatus } from "../lib/status";
import AreaFilterButtons from "./ui/AreaFilter";
import { useAreaFilter } from "./ui/useAreaFilter";
import ExList, { type ExListItem } from "./ui/ExList";
import StatusBadge from "./ui/StatusBadge";

export interface IndexExhibition extends Pick<Exhibition, "id" | "start_date" | "end_date" | "permanent" | "status"> {
  title: string;
  /** 「刀剣博物館　東京都墨田区」のような会場の表示 */
  venueText: string;
  /** 都道府県名。地方と都道府県での絞り込み（D-078）に使う（brief のとき） */
  prefecture?: string;
  confidence: Confidence;
  /** 会期の下に添える行（刀匠ページでの出品物など） */
  notes?: string[];
  /** 「会える有名な刀」の行に使う、有名な刀の出品（brief のとき。有名な刀がなければ省く） */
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
   * 展覧会の一覧（/exhibitions）の短い形。1件を、題名・会場・会える有名な刀の3段までにする。
   * 日付は左の1列にまとめる（開催中は終わりの日、開催予定は始まりの日と終わりの日）。会期の行は、それと重なるので出さない。
   * 区分ごとに、はじめは5件だけ見せる。終了した展覧会は畳む（D-062）。
   * 先頭に、地方と都道府県の絞り込みを置く（D-078）。
   */
  brief?: boolean;
}

/** 短い形で、区分ごとにはじめに見せる件数。残りが REST_MIN 未満なら区切らない */
const FIRST_ITEMS = 5;
const REST_MIN = 3;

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
  ongoing: "下の線は残りの日数（30日で端まで）",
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

/** 1年以上離れた日付は、月日だけでは年を取り違えるので、年を添える */
const isFar = (date: string, today: string): boolean => Math.abs(daysBetween(today, date)) >= 365;

/** 開催予定の行に添える、いつまでか。延期の展覧会は、もとの終わりの日が当てにならないので出さない */
function untilText(ex: IndexExhibition, status: ExhibitionStatus): string | undefined {
  if (ex.end_date === null || status === "postponed") return undefined;
  return `${formatDotDate(ex.end_date)}（${weekdayJa(ex.end_date)}）まで`;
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
  // 会期の行がない短い形では、左の日付だけで年まで分かるようにする
  const year = (date: string) => (brief && isFar(date, today) ? `${date.slice(0, 4)}年` : undefined);
  if (group === "permanent") return { ...base, end: ex.start_date, dateLabel: "常設" };
  if (group === "ongoing") {
    // 終了日が未定（D-012）なら開始日を出す。会期の行か札に「会期未定」が入る
    if (ex.end_date === null) return { ...base, end: ex.start_date, dateSuffix: "から", dateYear: year(ex.start_date) };
    const daysLeft = daysBetween(today, ex.end_date);
    return { ...base, end: ex.end_date, emphasis: daysLeft <= ENDING_SOON_EMPHASIS_DAYS, daysLeft, dateYear: year(ex.end_date) };
  }
  if (group === "upcoming") {
    const until = brief ? untilText(ex, status) : undefined;
    const untilYear = until && ex.end_date ? year(ex.end_date) : undefined;
    return { ...base, end: ex.start_date, dateSuffix: "から", dateYear: year(ex.start_date), until, untilYear };
  }
  const end = ex.end_date ?? ex.start_date;
  return { ...base, end, dateSuffix: ex.end_date ? "まで" : "から", dateYear: year(end) };
}

export function ExhibitionIndexView({
  exhibitions,
  today,
  groups = ["ongoing", "permanent", "upcoming", "ended"],
  endedLimit,
  idPrefix = "ex",
  headingLevel = 3,
  brief = false,
  opened = [],
  onOpen,
  area: areaProp = {},
  onArea,
}: Omit<Props, "buildToday"> & {
  today: string;
  /** 「すべて表示する」を押した区分（短い形のとき） */
  opened?: readonly ExhibitionGroupKey[];
  onOpen?: (key: ExhibitionGroupKey) => void;
  /** 選んでいる地方・都道府県（短い形のとき） */
  area?: AreaFilter;
  onArea?: (area: AreaFilter) => void;
}) {
  const all = groupExhibitions(exhibitions, today, { endedLimit });
  // 件数は、終了した展覧会を除いて数える
  const options = brief
    ? areaOptions([...all.ongoing, ...all.permanent, ...all.upcoming].flatMap(({ exhibition }) => exhibition.prefecture ?? []))
    : [];
  const area = availableArea(options, areaProp);
  const narrowed = area.region !== undefined;
  const grouped = narrowed
    ? groupExhibitions(exhibitions.filter((ex) => inArea(ex.prefecture, area)), today, { endedLimit })
    : all;
  return (
    <>
      <AreaFilterButtons options={options} filter={area} onFilter={onArea} />
      {groups.map((key) => {
        const list = grouped[key];
        // 場所で絞っているときは、当てはまるもののない区分を出さない
        if ((key === "permanent" || narrowed) && list.length === 0) return null;
        const Heading = headingLevel === 2 ? "h2" : "h3";
        const headingId = `${idPrefix}-${key}`;
        const items = list.map(({ exhibition, status }) => toItem(exhibition, status, key, today, brief));
        // 短い形では、終わった展覧会は畳んでおく
        if (brief && key === "ended") {
          if (list.length === 0) return null;
          return (
            <details key={key} className="notice ex-ended">
              <summary>終了した展覧会（直近の{list.length}件）</summary>
              <ExList items={items} brief />
            </details>
          );
        }
        // 場所で絞ったときは、もう短くなっているので区切らない
        const cut = brief && !narrowed && list.length >= FIRST_ITEMS + REST_MIN && !opened.includes(key);
        return (
          <section key={key} className="ex-group" aria-labelledby={headingId} data-group={key}>
            <Heading id={headingId} className="cap">
              {GROUP_LABELS[key]}
              <span>{groupAside(key, list.length, brief, key === "ended" && endedLimit !== undefined)}</span>
            </Heading>
            {list.length === 0 ? (
              <p className="empty">{GROUP_LABELS[key]}の展覧会は登録されていません。</p>
            ) : (
              <ExList items={items} brief={brief} first={cut ? FIRST_ITEMS : undefined} />
            )}
            {cut && (
              <div className="actions show-all">
                <button type="button" className="btn" onClick={() => onOpen?.(key)}>
                  {GROUP_LABELS[key]}をすべて表示する（{list.length}件）
                </button>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}

/** 開いた区分を、ブラウザの履歴に覚えておく名前（src/pages/exhibitions/index.astro でも使う） */
const OPENED_KEY = "openExhibitionGroups";

export default function ExhibitionIndex({ buildToday, ...rest }: Props) {
  const [today, setToday] = useState(buildToday);
  const [opened, setOpened] = useState<ExhibitionGroupKey[]>([]);
  const [area, onArea] = useAreaFilter();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setToday(todayJst());
    const saved: unknown = window.history.state?.[OPENED_KEY];
    if (Array.isArray(saved)) setOpened(saved as ExhibitionGroupKey[]);
  }, []);

  const onOpen = (key: ExhibitionGroupKey) => {
    const next = [...opened, key];
    // 展覧会のページから戻ったときも、開いたままにする
    window.history.replaceState({ ...window.history.state, [OPENED_KEY]: next }, "");
    const link = listRef.current?.querySelector<HTMLAnchorElement>(`[data-group="${key}"] li[data-rest] a`);
    setOpened(next);
    // 押したボタンは消えるので、焦点を、続きの1件目に移す
    requestAnimationFrame(() => link?.focus({ preventScroll: true }));
  };

  return (
    <div ref={listRef}>
      <ExhibitionIndexView {...rest} today={today} opened={opened} onOpen={onOpen} area={area} onArea={onArea} />
    </div>
  );
}
