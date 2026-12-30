// トップの「いま会える刀」（T-207）。目録の形式（docs/design/system.md §9）で、今日展示されている刀を並べる。
// 有名な刀を先に5件まで選んで（会場が年末年始の休館中の刀は除く。D-079）、終わりが近い順に並べ（D-054、D-062）、30日以内に終わる刀には「あと○日」を添える（D-020）。日付の判定し直しは TopSwords.tsx で行う。
import { formatMonthDayJa, untilLabel } from "../lib/date";
import type { Confidence, Designation, NbthkRank } from "../lib/schema";
import type { ExhibitionForStatus } from "../lib/status";
import { closedDayText } from "../lib/status-view";
import { nowOnDisplay, nowPicks, remainingText } from "../lib/top-page";
import Catalog, { type CatalogRow, type CatalogSmith } from "./ui/Catalog";
import ClosedDayNote from "./ClosedDayNote";
import { displayRow } from "./display-row";

/** 「いま会える刀」の最大件数（D-062）。超える分は、刀剣の目録で見せる */
export const NOW_LIMIT = 5;

export interface NowSword {
  id: string;
  heading: string;
  /** 見出しの横に添える、よく知られた別名（D-065） */
  knownAs?: string;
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
  /** 有名な刀（data/famous-swords.json）。5件を超えるときに、先に選ぶ */
  famousIds: readonly string[];
  exhibitions: NowExhibition[];
  today: string;
}

export function NowOnDisplayView({ swords, famousIds, exhibitions, today }: Props) {
  const swordById = new Map(swords.map((s) => [s.id, s]));
  const exhibitionById = new Map(exhibitions.map((e) => [e.id, e]));
  const items = nowOnDisplay(
    swords.map((s) => s.id),
    exhibitions,
    today,
  ).filter((item) => swordById.has(item.swordId) && exhibitionById.has(item.exhibitionId));
  const limited = items.length > NOW_LIMIT;

  const rows: CatalogRow[] = nowPicks(items, new Set(famousIds), NOW_LIMIT).flatMap((item) => {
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
          {formatMonthDayJa(today)}現在、{items.length}件を展示中。{limited && "有名な刀を中心に、"}終わりが近い順
        </span>
      </div>
      {items.length === 0 ? (
        <p className="empty">今日、展示されている刀は登録されていません。</p>
      ) : (
        <>
          <ClosedDayNote
            texts={[
              closedDayText(today),
              ...(items.some((i) => i.closedUntil) ? ["休館中と分かった館の刀は、下に入れていません。"] : []),
            ]}
          />
          {rows.length > 0 && <Catalog rows={rows} caption="いま会える刀の目録" layout="tiles" />}
        </>
      )}
      {rows.length < items.length && (
        <p className="more">
          <a href="/swords?display=1">いま会える刀をすべて見る（{items.length}件）</a>
        </p>
      )}
    </>
  );
}
