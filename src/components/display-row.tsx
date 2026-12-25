// トップの「いま会える刀」「これから会える刀」の行。展示室と展覧会名は、刀のページで見せる（D-062）。
import type { ReactNode } from "react";
import { venueWithPrefecture } from "../lib/ui-format";
import type { NowExhibition, NowSword } from "./NowOnDisplay";
import type { CatalogRow } from "./ui/Catalog";
import UnverifiedBadge from "./ui/UnverifiedBadge";

/** 掲示の形（Catalog の tiles）の1行。左に刀、右に館、端に日付 */
export function displayRow(sword: NowSword, ex: NowExhibition, date: ReactNode): CatalogRow {
  return {
    key: sword.id,
    heading: sword.heading,
    knownAs: sword.knownAs,
    subtitle: sword.subtitle,
    href: `/swords/${sword.id}`,
    designation: sword.designation,
    nbthkRank: sword.nbthkRank,
    smiths: sword.smiths,
    venue: (
      <>
        {venueWithPrefecture(ex.venueName, ex.prefecture)}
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
