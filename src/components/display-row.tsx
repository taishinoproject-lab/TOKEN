// トップの「いま会える刀」「これから会える刀」の行と、館の書き方。
import type { ReactNode } from "react";
import { quoteTitle } from "../lib/quote-title";
import type { NowExhibition, NowSword } from "./NowOnDisplay";
import type { CatalogRow } from "./ui/Catalog";
import UnverifiedBadge from "./ui/UnverifiedBadge";

/** 「徳川美術館（愛知県）」 */
export const venueWithPrefecture = (ex: NowExhibition): string => `${ex.venueName}${ex.prefecture ? `（${ex.prefecture}）` : ""}`;

/** 掲示の形（Catalog の tiles）の1行。左に刀、右に館と展覧会、端に日付 */
export function displayRow(sword: NowSword, ex: NowExhibition, date: ReactNode): CatalogRow {
  return {
    key: sword.id,
    heading: sword.heading,
    subtitle: sword.subtitle,
    href: `/swords/${sword.id}`,
    designation: sword.designation,
    nbthkRank: sword.nbthkRank,
    smiths: sword.smiths,
    venue: (
      <>
        {venueWithPrefecture(ex)}
        {ex.room && ` ${ex.room}`}
        <a className="note" href={`/exhibitions/${ex.id}`}>
          {quoteTitle(ex.title)}
        </a>
      </>
    ),
    display: (
      <>
        {date}{" "}
        {ex.confidence === "unverified" && <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />}
      </>
    ),
  };
}
