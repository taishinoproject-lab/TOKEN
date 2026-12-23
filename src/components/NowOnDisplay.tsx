// トップの「いま会える刀」（T-207）。目録の形式（docs/design/system.md §9）で、今日展示されている刀を並べる。
// 終わりが近い順に10件まで並べ（D-054）、30日以内に終わる刀には「あと○日」を添える（D-020）。日付の判定し直しは TopSwords.tsx で行う。
import { formatMonthDayJa, untilLabel } from "../lib/date";
import type { Confidence, Designation, NbthkRank } from "../lib/schema";
import type { ExhibitionForStatus } from "../lib/status";
import { nowOnDisplay, remainingText } from "../lib/top-page";
import Catalog, { type CatalogRow, type CatalogSmith } from "./ui/Catalog";
import { displayRow } from "./display-row";

/** 「いま会える刀」の最大件数（D-054）。超える分は、刀剣の目録で見せる */
export const NOW_LIMIT = 10;

export interface NowSword {
  id: string;
  heading: string;
  subtitle: string;
  designation: Designation;
  nbthkRank?: NbthkRank;
  smiths: CatalogSmith[];
}

export interface NowExhibition extends ExhibitionForStatus {
  title: string;
  venueName: string;
  prefecture?: string;
  room?: string;
  confidence: Confidence;
}

interface Props {
  swords: NowSword[];
  exhibitions: NowExhibition[];
  today: string;
}

export function NowOnDisplayView({ swords, exhibitions, today }: Props) {
  const swordById = new Map(swords.map((s) => [s.id, s]));
  const exhibitionById = new Map(exhibitions.map((e) => [e.id, e]));
  const items = nowOnDisplay(
    swords.map((s) => s.id),
    exhibitions,
    today,
  );

  const rows: CatalogRow[] = items.flatMap((item) => {
    const sword = swordById.get(item.swordId);
    const ex = exhibitionById.get(item.exhibitionId);
    if (!sword || !ex) return [];
    const remaining = remainingText(item.until, today);
    return [
      displayRow(
        sword,
        ex,
        <>
          <span className="until">{untilLabel(item.until, item.permanent)}</span>{" "}
          {remaining && <span className="remaining">{remaining}</span>}
        </>,
      ),
    ];
  });

  return (
    <>
      <div className="sec-h">
        <h2 id="h-now">いま会える刀</h2>
        <span className="aside">
          {formatMonthDayJa(today)}現在、{rows.length}件を展示中。終わりが近い順
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="empty">今日、展示されている刀は登録されていません。</p>
      ) : (
        <Catalog rows={rows.slice(0, NOW_LIMIT)} caption="いま会える刀の目録" layout="tiles" />
      )}
      {rows.length > NOW_LIMIT && (
        <p className="more">
          <a href="/swords?display=1">いま会える刀をすべて見る（{rows.length}件）</a>
        </p>
      )}
    </>
  );
}
