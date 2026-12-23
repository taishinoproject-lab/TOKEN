// 刀剣の目録（/swords）と、その絞り込み（D-030）・並び替え（D-031）。
// ビルド時は全件を描画し、ブラウザで今日の日付（日本時間）と URL の指定を使って描画し直す。
import { useEffect, useState } from "react";
import { formatMonthDayWeek, OPEN_END_LABEL, openEndLabel, todayJst } from "../lib/date";
import { quoteTitle } from "../lib/quote-title";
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
import type { NowExhibition, NowSword } from "./NowOnDisplay";
import Catalog, { type CatalogRow } from "./ui/Catalog";
import UnverifiedBadge from "./ui/UnverifiedBadge";

export interface IndexSword extends NowSword {
  holderText: string;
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

/** 展示日の分からない刀に添える会期。開催中は終わり、開催前は始まりを出す */
function announcedSession({ start, end, ongoing }: Extract<SwordStatus, { kind: "announced" }>): string {
  if (!ongoing) return `${formatMonthDayWeek(start)}から`;
  return end === null ? OPEN_END_LABEL : `${formatMonthDayWeek(end)}まで`;
}

/** 会期・館（都道府県）・展覧会。所蔵先は、展示する館と違うときだけ添える（同じ館名を2回出さない） */
function DisplayCell({ status, exhibition, holderText }: { status: SwordStatus; exhibition?: IndexExhibition; holderText: string }) {
  if (status.kind === "none" || !exhibition) return "—";
  return (
    <>
      {status.kind === "announced" ? (
        <>
          展示日は要確認<span className="note">会期は{announcedSession(status)}</span>
        </>
      ) : status.kind === "on_display" ? (
        <span className="until">{status.until === null ? openEndLabel(status.permanent) : `${formatMonthDayWeek(status.until)}まで`}</span>
      ) : (
        `${formatMonthDayWeek(status.from)}から`
      )}{" "}
      {exhibition.confidence === "unverified" && (
        <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />
      )}
      <span className="note">
        {exhibition.venueName}
        {exhibition.prefecture && `（${exhibition.prefecture}）`} <a href={`/exhibitions/${exhibition.id}`}>{quoteTitle(exhibition.title)}</a>
      </span>
      {holderText !== exhibition.venueName && <span className="note holder">所蔵：{holderText}</span>}
    </>
  );
}

const BUTTONS: { key: keyof SwordFilter; label: string }[] = [
  { key: "display", label: "展示中・予定だけ" },
  { key: "designated", label: "国宝・重要文化財だけ" },
  { key: "photo", label: "写真のある刀だけ" },
];

const SORTS: { key: SwordSort; label: string }[] = [
  { key: "famous", label: "有名な刀から" },
  { key: "kana", label: "五十音順" },
];

export function SwordIndexView({
  swords,
  exhibitions,
  today,
  famousIds,
  orderNote,
  filter,
  sort,
  onToggle,
  onSort,
}: Omit<Props, "buildToday"> & {
  today: string;
  filter: SwordFilter;
  sort: SwordSort;
  onToggle?: (key: keyof SwordFilter) => void;
  onSort?: (sort: SwordSort) => void;
}) {
  const exhibitionById = new Map(exhibitions.map((e) => [e.id, e]));
  const sorted = sort === "famous" ? sortByFame(swords, famousIds) : swords;
  const items = filterSwords(sorted, exhibitions, filter, today);
  const rows: CatalogRow[] = items.map(({ sword, status }) => ({
    key: sword.id,
    heading: sword.heading,
    subtitle: sword.subtitle,
    href: `/swords/${sword.id}`,
    designation: sword.designation,
    nbthkRank: sword.nbthkRank,
    smiths: sword.smiths,
    venue: sword.holderText,
    display: filter.display && (
      <DisplayCell
        status={status}
        holderText={sword.holderText}
        exhibition={status.kind === "none" ? undefined : exhibitionById.get(status.exhibitionId)}
      />
    ),
  }));
  const order = filter.display
    ? "展示中（終わりが近い順）→ 開催予定（始まりが近い順）→ 出品予定（展示日は要確認）"
    : sort === "famous"
      ? "有名な刀から（運営者の選定。ほかの刀は後ろに五十音順）"
      : orderNote;

  return (
    <>
      <div className="filters" role="group" aria-label="目録の絞り込み">
        {BUTTONS.map(({ key, label }) => (
          <button key={key} type="button" aria-pressed={filter[key] === true} onClick={() => onToggle?.(key)}>
            {label}
          </button>
        ))}
      </div>
      {/* 展示で絞っている間は会期の順になるので、並び順は選べない */}
      <fieldset className="sorts" disabled={filter.display}>
        <legend>並び順</legend>
        {SORTS.map(({ key, label }) => (
          <label key={key}>
            <input type="radio" name="sword-sort" value={key} checked={sort === key} onChange={() => onSort?.(key)} />
            {label}
          </label>
        ))}
      </fieldset>
      <p className="filters-note" aria-live="polite">
        {items.length === swords.length ? `${swords.length}件` : `${swords.length}件のうち${items.length}件`} ／ {order}
      </p>
      {rows.length > 0 ? (
        <Catalog
          rows={rows}
          columns={filter.display ? { venue: false } : { venue: "所蔵", display: false }}
          caption="刀剣の目録"
        />
      ) : (
        <p className="note-line">当てはまる刀はありません。絞り込みを外すと、すべての刀を表示します。</p>
      )}
    </>
  );
}

export default function SwordIndex({ buildToday, ...props }: Props) {
  const [today, setToday] = useState(buildToday);
  const [filter, setFilter] = useState(NO_FILTER);
  const [sort, setSort] = useState<SwordSort>("famous");
  useEffect(() => {
    setToday(todayJst());
    setSort(parseSwordSort(window.location.search));
    setFilter(parseSwordFilter(window.location.search));
  }, []);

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

  return <SwordIndexView {...props} today={today} filter={filter} sort={sort} onToggle={onToggle} onSort={onSort} />;
}
