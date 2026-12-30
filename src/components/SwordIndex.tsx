// 刀剣の目録（/swords）と、その絞り込み（D-030）・並び替え（D-031）。
// ビルド時は全件を描画し、ブラウザで今日の日付（日本時間）と URL の指定を使って描画し直す。
import { useEffect, useRef, useState } from "react";
import { formatMonthDayJa, PERMANENT_LABEL, todayJst } from "../lib/date";
import type { SwordStatus } from "../lib/status";
import {
  filterSwords,
  NO_FILTER,
  parseSwordFilter,
  parseSwordSort,
  sortByFame,
  swordFilterSearch,
  swordSortSearch,
  type SwordFilter,
  type SwordSort,
} from "../lib/sword-filter";
import { venueWithPrefecture } from "../lib/ui-format";
import type { NowExhibition, NowSword } from "./NowOnDisplay";
import Catalog, { type CatalogRow } from "./ui/Catalog";
import UnverifiedBadge from "./ui/UnverifiedBadge";

export interface IndexSword extends NowSword {
  holderText: string;
  /** 副題に続ける別名（「別名 鬼切」）。見出しの横に出す knownAs は含めない */
  alias?: string;
  /** 写真（D-047）があるか */
  hasPhoto?: boolean;
}

/** prefecture は会場の都道府県 */
export type IndexExhibition = NowExhibition & { prefecture?: string };

interface Props {
  /** 五十音順に並べた刀 */
  swords: IndexSword[];
  exhibitions: IndexExhibition[];
  buildToday: string;
  /** 「有名な刀から」の並び（刀の ID） */
  famousIds: string[];
  /** 五十音順の説明 */
  orderNote: string;
}

/** いつ見られるか。一覧では曜日を省いて「12月27日」と書き、「まで」（いま会える）と「から」（これから）で見分ける */
function DisplayDate({ status }: { status: Exclude<SwordStatus, { kind: "none" }> }) {
  if (status.kind === "announced") {
    return (
      <>
        展示日は
        <UnverifiedBadge title="出品は告知されていますが、この刀の展示日は公式ページに記載がありません" />
      </>
    );
  }
  if (status.kind !== "on_display") return <span className="from">{formatMonthDayJa(status.from)}から</span>;
  if (status.closedUntil) {
    // 緑は「いま会える」だけに使うので、これからの日付（from）と同じ色にする
    return (
      <>
        <span className="from">{formatMonthDayJa(status.closedUntil)}まで休館</span>
        <span className="note">{status.until ? `展示は${formatMonthDayJa(status.until)}まで` : status.permanent ? PERMANENT_LABEL : "会期未定"}</span>
      </>
    );
  }
  if (status.until) return <span className="until">{formatMonthDayJa(status.until)}まで</span>;
  return <span className="until">{status.permanent ? PERMANENT_LABEL : "展示中（会期未定）"}</span>;
}

/**
 * 日付と、館（都道府県）。予定の分からない刀には何も書かず、所蔵だけを見せる（同じ文が並ぶのを避ける）。
 * 展覧会の題名は、刀のページで見せる。
 */
function DisplayCell({ status, exhibition, holderText }: { status: SwordStatus; exhibition?: IndexExhibition; holderText: string }) {
  if (status.kind === "none" || !exhibition) return null;
  const { venueName, prefecture } = exhibition;
  return (
    <>
      <DisplayDate status={status} />{" "}
      {exhibition.confidence === "unverified" && status.kind !== "announced" && (
        <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />
      )}
      {venueName === holderText ? (
        // 所蔵の列がある広い画面では、同じ館名を2回出さずに「所蔵館」と書く（global.css）
        <span className="note" data-own="">
          <span className="venue-name">{venueName}</span>
          {prefecture && `（${prefecture}）`}
        </span>
      ) : (
        <span className="note">{venueWithPrefecture(venueName, prefecture)}</span>
      )}
    </>
  );
}

// 言葉は、スマホで3つが1段に収まる長さにする。detail は読み上げ用
const BUTTONS: { key: keyof SwordFilter; label: string; detail: string }[] = [
  { key: "display", label: "展示あり", detail: "展示中・予定の刀だけ" },
  { key: "designated", label: "国宝・重文", detail: "国宝・重要文化財の刀だけ" },
  { key: "photo", label: "写真あり", detail: "写真のある刀だけ" },
];

const SORTS: { key: SwordSort; label: string }[] = [
  { key: "famous", label: "有名な刀から" },
  { key: "kana", label: "五十音順" },
];

/** はじめに見せる件数。スマホで8画面ほど。残りがわずか（REST_MIN 未満）なら、区切らずに全部見せる */
const FIRST_ROWS = 60;
const REST_MIN = 10;

export function SwordIndexView({
  swords,
  exhibitions,
  today,
  famousIds,
  orderNote,
  filter,
  sort,
  showAll = false,
  onToggle,
  onSort,
  onShowAll,
}: Omit<Props, "buildToday"> & {
  today: string;
  filter: SwordFilter;
  sort: SwordSort;
  onToggle?: (key: keyof SwordFilter) => void;
  onSort?: (sort: SwordSort) => void;
  /** 区切らずに、すべての行を見せる */
  showAll?: boolean;
  onShowAll?: () => void;
}) {
  const exhibitionById = new Map(exhibitions.map((e) => [e.id, e]));
  const sorted = sort === "famous" ? sortByFame(swords, famousIds) : swords;
  const items = filterSwords(sorted, exhibitions, filter, today);
  // 展示・写真で絞ったときは、もう短くなっているので区切らない
  const cut = !showAll && !filter.display && !filter.photo && items.length >= FIRST_ROWS + REST_MIN;
  const rows: CatalogRow[] = items.map(({ sword, status }, i) => ({
    key: sword.id,
    rest: cut && i >= FIRST_ROWS,
    heading: sword.heading,
    knownAs: sword.knownAs,
    subtitle: sword.subtitle,
    alias: sword.alias,
    href: `/swords/${sword.id}`,
    designation: sword.designation,
    nbthkRank: sword.nbthkRank,
    smiths: sword.smiths,
    venue: sword.holderText,
    keepVenue: status.kind === "none",
    display: (
      <DisplayCell
        status={status}
        holderText={sword.holderText}
        exhibition={status.kind === "none" ? undefined : exhibitionById.get(status.exhibitionId)}
      />
    ),
  }));
  // 並びの説明と、日付のない刀の意味は、一覧の下に短く置く
  const legend = filter.display
    ? "展示中は終わりが近い順、予定は始まりが近い順です。"
    : `日付のない刀は、分かっている展示の予定がありません。${sort === "famous" ? "「有名な刀から」は、運営者の選定です。" : orderNote}`;

  return (
    <>
      <div className="filters" role="group" aria-label="目録の絞り込み">
        {BUTTONS.map(({ key, label, detail }) => (
          <button
            key={key}
            type="button"
            aria-label={`${label}（${detail}）`}
            aria-pressed={filter[key] === true}
            onClick={() => onToggle?.(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="sorts">
        <p className="filters-note" aria-live="polite">
          {items.length}件
        </p>
        {/* 展示で絞っている間は会期の順になるので、並び順は選べない */}
        {!filter.display && (
          <span className="sort">
            <select aria-label="並び順" value={sort} onChange={(e) => onSort?.(e.target.value as SwordSort)}>
              {SORTS.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </span>
        )}
      </div>
      {rows.length > 0 ? (
        <>
          <Catalog rows={rows} columns={{ venue: "所蔵" }} caption="刀剣の目録" layout="index" />
          {cut && (
            <div className="actions show-all">
              <button type="button" className="btn" onClick={onShowAll}>
                すべて表示する（{items.length}件）
              </button>
            </div>
          )}
          <p className="legend">{legend}</p>
        </>
      ) : (
        <p className="note-line">当てはまる刀はありません。絞り込みを外すと、すべての刀を表示します。</p>
      )}
    </>
  );
}

/** 「すべて表示する」を押したことを、ブラウザの履歴に覚えておく名前（src/pages/swords/index.astro でも使う） */
const SHOW_ALL_KEY = "showAllSwords";

export default function SwordIndex({ buildToday, ...props }: Props) {
  const [today, setToday] = useState(buildToday);
  const [filter, setFilter] = useState(NO_FILTER);
  const [sort, setSort] = useState<SwordSort>("famous");
  const [ready, setReady] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setToday(todayJst());
    setSort(parseSwordSort(window.location.search));
    setFilter(parseSwordFilter(window.location.search));
    setShowAll(window.history.state?.[SHOW_ALL_KEY] === true);
    setReady(true);
  }, []);
  // URL の指定どおりに並べ直したら、隠しておいた一覧を見せる（src/pages/swords/index.astro）
  useEffect(() => {
    if (ready) document.querySelector("[data-pending]")?.removeAttribute("data-pending");
  }, [ready]);

  const replaceSearch = (toSearch: (current: string) => string) => {
    const { pathname, search, hash } = window.location;
    window.history.replaceState(window.history.state, "", pathname + toSearch(search) + hash);
  };
  const onToggle = (key: keyof SwordFilter) => {
    const next = { ...filter, [key]: !filter[key] };
    setFilter(next);
    replaceSearch((search) => swordFilterSearch(next, search));
  };
  const onSort = (next: SwordSort) => {
    setSort(next);
    replaceSearch((search) => swordSortSearch(next, search));
  };

  const onShowAll = () => {
    // 刀のページから戻ったときも、全件を見せたままにする
    window.history.replaceState({ ...window.history.state, [SHOW_ALL_KEY]: true }, "");
    const next = listRef.current?.querySelector<HTMLAnchorElement>("tr[data-rest] a.name");
    setShowAll(true);
    // 押したボタンは消えるので、焦点を、続きの1件目に移す
    requestAnimationFrame(() => next?.focus({ preventScroll: true }));
  };

  return (
    <div ref={listRef}>
      <SwordIndexView
        {...props}
        today={today}
        filter={filter}
        sort={sort}
        showAll={showAll}
        onToggle={onToggle}
        onSort={onSort}
        onShowAll={onShowAll}
      />
    </div>
  );
}
