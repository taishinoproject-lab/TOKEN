// 館の実用情報（D-040）の「行く前に」の欄に出す内容を組み立てる。
import type { Source, Venue } from "./schema";
import { latestRetrievedAt, uniqueSources } from "./ui-format";

/** 撮影の案内に必ず添える文（D-040） */
export const PHOTOGRAPHY_NOTE = "展覧会や作品によって違います。会場の案内に従ってください。";

export type VenueForGuide = Pick<Venue, "guide_url" | "access_url" | "nearest_station" | "photography" | "verified_at">;

export interface VenueGuideView {
  /** 公式ページへのボタン。利用案内とアクセスが同じページなら1つにまとめる */
  links: { href: string; label: string }[];
  station?: string;
  photography?: string;
  sources: Source[];
  /** 最寄り駅・撮影の出典を見た日のうち新しいもの。出典がなければ館の最終確認日 */
  checkedAt: string;
}

/** 欄に出すものが1つもなければ null */
export function venueGuideView(venue: VenueForGuide): VenueGuideView | null {
  const { guide_url, access_url, nearest_station, photography } = venue;
  if (!guide_url && !access_url && !nearest_station && !photography) return null;
  const links: VenueGuideView["links"] = [];
  if (guide_url && guide_url === access_url) {
    links.push({ href: guide_url, label: "利用案内・アクセス" });
  } else {
    if (guide_url) links.push({ href: guide_url, label: "利用案内（開館時間・休館日・料金）" });
    if (access_url) links.push({ href: access_url, label: "アクセス" });
  }
  const sources = uniqueSources([nearest_station, photography].flatMap((v) => (v ? [v.source] : [])));
  return {
    links,
    station: nearest_station?.text,
    photography: photography?.text,
    sources,
    checkedAt: latestRetrievedAt(sources) ?? venue.verified_at,
  };
}
