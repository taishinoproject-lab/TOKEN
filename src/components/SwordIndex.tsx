// 刀剣の目録（/swords）と、その絞り込み（D-030）。
// ビルド時は全件を描画し、ブラウザで今日の日付（日本時間）と URL の指定を使って描画し直す。
import { useEffect, useState } from "react";
import { formatMonthDayWeek, OPEN_END_LABEL, todayJst } from "../lib/date";
import { quoteTitle } from "../lib/quote-title";
import type { SwordStatus } from "../lib/status";
import { filterSwords, NO_FILTER, parseSwordFilter, swordFilterSearch, type SwordFilter } from "../lib/sword-filter";
import type { NowExhibition, NowSword } from "./NowOnDisplay";
import Catalog, { type CatalogRow } from "./ui/Catalog";
import UnverifiedBadge from "./ui/UnverifiedBadge";

export interface IndexSword extends NowSword {
  holderText: string;
}

interface Props {
  /** 五十音順に並べた刀 */
  swords: IndexSword[];
  exhibitions: NowExhibition[];
  buildToday: string;
  /** 絞り込んでいないときの並び順の説明 */
  orderNote: string;
}

function DisplayCell({ status, exhibition }: { status: SwordStatus; exhibition?: NowExhibition }) {
  if (status.kind === "none" || !exhibition) return "—";
  return (
    <>
      {status.kind === "on_display" ? (
        <span className="until">{status.until === null ? OPEN_END_LABEL : `${formatMonthDayWeek(status.until)}まで`}</span>
      ) : (
        `${formatMonthDayWeek(status.from)}から`
      )}{" "}
      {exhibition.confidence === "unverified" && (
        <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />
      )}
      <span className="note">
        {exhibition.venueName} <a href={`/exhibitions/${exhibition.id}`}>{quoteTitle(exhibition.title)}</a>
      </span>
    </>
  );
}

const BUTTONS: { key: keyof SwordFilter; label: string }[] = [
  { key: "display", label: "展示中・予定だけ" },
  { key: "designated", label: "国宝・重要文化財だけ" },
];

export function SwordIndexView({
  swords,
  exhibitions,
  today,
  orderNote,
  filter,
  onToggle,
}: Omit<Props, "buildToday"> & { today: string; filter: SwordFilter; onToggle?: (key: keyof SwordFilter) => void }) {
  const exhibitionById = new Map(exhibitions.map((e) => [e.id, e]));
  const items = filterSwords(swords, exhibitions, filter, today);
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
        exhibition={status.kind === "none" ? undefined : exhibitionById.get(status.exhibitionId)}
      />
    ),
  }));
  const order = filter.display ? "展示中（終わりが近い順）→ 開催予定（始まりが近い順）" : orderNote;

  return (
    <>
      <div className="filters" role="group" aria-label="目録の絞り込み">
        {BUTTONS.map(({ key, label }) => (
          <button key={key} type="button" aria-pressed={filter[key]} onClick={() => onToggle?.(key)}>
            {label}
          </button>
        ))}
      </div>
      <p className="filters-note" aria-live="polite">
        {items.length === swords.length ? `${swords.length}件` : `${swords.length}件のうち${items.length}件`} ／ {order}
      </p>
      {rows.length > 0 ? (
        <Catalog
          rows={rows}
          columns={{ venue: "所蔵", display: filter.display ? "展示" : false }}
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
  useEffect(() => {
    setToday(todayJst());
    setFilter(parseSwordFilter(window.location.search));
  }, []);

  const onToggle = (key: keyof SwordFilter) => {
    const next = { ...filter, [key]: !filter[key] };
    setFilter(next);
    const { pathname, search, hash } = window.location;
    window.history.replaceState(window.history.state, "", pathname + swordFilterSearch(next, search) + hash);
  };

  return <SwordIndexView {...props} today={today} filter={filter} onToggle={onToggle} />;
}
