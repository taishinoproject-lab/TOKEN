// 目録（一覧）。案Bの .cat の形式を、案Aの色と書体で使う（docs/design/system.md §4.2）。
// 列：No.／指定／名称（号を大きく、その下に種別と銘）／刀匠〔帰属〕／会場／展示。
// スマホ（767px 以下）では、CSS で2段組のカードに組み替える（項目名は data-label から行頭に付ける）。
// 値のない欄は空にする。スマホでは、空の欄の行ごと出さない。
// トップの「いま会える刀」「これから会える刀」、刀剣の目録、刀匠ページの作品一覧、展覧会ページの出品リストで使う。
import type { ReactNode } from "react";
import type { AttributionBasis, Designation, NbthkRank } from "../../lib/schema";
import { catalogNumber } from "../../lib/ui-format";
import AttributionMark from "./AttributionMark";
import DesignationMark from "./DesignationMark";
import KnownAs from "./KnownAs";

export interface CatalogSmith {
  name: string;
  href?: string;
  basis?: AttributionBasis;
}

export interface CatalogRow {
  key: string;
  /** 名称の大きな文字（号、号がなければ種別＋銘） */
  heading: string;
  /** 名称の横に添える、よく知られた別名（D-065） */
  knownAs?: string;
  /** 名称の下の小さな文字（種別と銘など） */
  subtitle?: string;
  /** subtitle に続ける別名。index のスマホでは、長い銘のほうを省いて、別名を残す */
  alias?: string;
  /** 名称のリンク先。刀剣データがない出品物は省略する */
  href?: string;
  designation?: Designation | null;
  nbthkRank?: NbthkRank;
  smiths?: CatalogSmith[];
  /** 会場の列（所蔵などに変えるときは columns.venue で項目名を変える） */
  venue?: ReactNode;
  /** index のスマホで、展示の代わりに会場（所蔵）の行を出す。展示の予定が分からない刀に使う */
  keepVenue?: boolean;
  /** 展示の列 */
  display?: ReactNode;
  /** 展示の列の下に添える注記（出品物の備考など） */
  displayNote?: string;
  /** 「すべて表示」を押すまで隠しておく行。JavaScript が動かない環境では、はじめから見える（global.css） */
  rest?: boolean;
}

export interface CatalogColumns {
  /** 列の項目名。false にすると列を出さない */
  designation?: string | false;
  smith?: string | false;
  venue?: string | false;
  display?: string | false;
}

const DEFAULT_COLUMNS: Required<CatalogColumns> = {
  designation: "指定",
  smith: "刀匠",
  venue: "会場",
  display: "展示",
};

interface Props {
  rows: CatalogRow[];
  columns?: CatalogColumns;
  /** 表の説明（読み上げ用） */
  caption?: string;
  /**
   * tiles：1件を1枚のカードにして並べる（トップの「いま会える刀」「これから会える刀」）。
   * index：刀剣の目録。スマホでは、名前・副題・どこにあるか（会える日と館、なければ所蔵）の3段にそろえる。
   * 既定は表
   */
  layout?: "table" | "tiles" | "index";
}

function SmithList({ smiths }: { smiths: CatalogSmith[] }) {
  return (
    <>
      {smiths.map((s, i) => (
        <span key={`${s.name}-${i}`}>
          {i > 0 && "・"}
          {s.href ? <a href={s.href}>{s.name}</a> : s.name}
          {s.basis && <AttributionMark basis={s.basis} variant="bracket" />}
        </span>
      ))}
    </>
  );
}

export default function Catalog({ rows, columns, caption, layout = "table" }: Props) {
  const cols = { ...DEFAULT_COLUMNS, ...columns };
  // どの行にも刀匠がない表では、空の列を出さない
  if (!rows.some((row) => row.smiths && row.smiths.length > 0)) cols.smith = false;
  return (
    <table className="cat" data-layout={layout === "table" ? undefined : layout}>
      {caption && <caption className="sr-only">{caption}</caption>}
      <thead>
        <tr>
          <th scope="col">No.</th>
          {cols.designation && <th scope="col">{cols.designation}</th>}
          <th scope="col">名称</th>
          {cols.smith && <th scope="col">{cols.smith}〔帰属〕</th>}
          {cols.venue && <th scope="col">{cols.venue}</th>}
          {cols.display && <th scope="col">{cols.display}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={row.key} data-rest={row.rest ? "" : undefined}>
            <td className="c-no">{catalogNumber(i)}</td>
            {cols.designation && (
              <td className="c-desig">
                <DesignationMark designation={row.designation} nbthkRank={row.nbthkRank} />
              </td>
            )}
            <td className="c-name">
              {row.href ? (
                <a className="name" href={row.href}>
                  {row.heading}
                  <KnownAs name={row.knownAs} />
                </a>
              ) : (
                <span className="name">{row.heading}</span>
              )}
              {row.alias ? (
                <small data-alias="">
                  {row.subtitle && <span className="sub">{row.subtitle}</span>}{" "}
                  <span className="alias">{row.alias}</span>
                </small>
              ) : (
                row.subtitle && <small>{row.subtitle}</small>
              )}
            </td>
            {cols.smith && (
              <td className="c-smith" data-label={cols.smith}>
                {row.smiths && row.smiths.length > 0 && <SmithList smiths={row.smiths} />}
              </td>
            )}
            {cols.venue && (
              <td className="c-venue" data-label={cols.venue} data-keep={row.keepVenue ? "" : undefined}>
                {row.venue}
              </td>
            )}
            {cols.display && (
              <td className="c-display" data-label={cols.display}>
                {row.display}
                {row.displayNote && <span className="note">{row.displayNote}</span>}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
