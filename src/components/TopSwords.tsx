// トップの、導入部より下の刀の欄（いま会える刀・これから会える刀・写真で見る刀）と、展覧会への入口。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って判定し直す。
// どの欄も同じ刀・同じ展覧会のデータを使うので、1つの部品にまとめて、ページに1度だけ渡す。
import { useEffect, useState, type ReactNode } from "react";
import { formatMonthDayWeek, todayJst, untilLabel } from "../lib/date";
import type { Designation, Exhibition } from "../lib/schema";
import { exhibitionStatus } from "../lib/status";
import { comingToDisplay, famousFirstPicks, photoPicks, type PhotoDisplay } from "../lib/top-page";
import { venueWithPrefecture } from "../lib/ui-format";
import { displayRow } from "./display-row";
import { NowOnDisplayView, type NowExhibition, type NowSword } from "./NowOnDisplay";
import Catalog from "./ui/Catalog";
import DesignationMark from "./ui/DesignationMark";
import KnownAs from "./ui/KnownAs";

/** 「これから会える刀」の最大件数（D-062） */
const COMING_LIMIT = 3;
/** 「写真で見る刀」の件数（D-054） */
export const PHOTO_LIMIT = 3;

export interface PhotoSword {
  id: string;
  heading: string;
  /** 見出しの横に添える、よく知られた別名（D-065） */
  knownAs?: string;
  subtitle: string;
  designation: Designation;
  holderText: string;
  /** どんな刀かを伝える1行（号の由来か、見どころ） */
  intro?: string;
  image: { src: string; srcSet: string; width: number; height: number };
}

type ExhibitionDates = Pick<Exhibition, "start_date" | "end_date" | "permanent" | "status">;

interface Props {
  /** 展示の予定がある刀。有名な刀から順に並べて渡す（同じ日の中の並びになる） */
  swords: NowSword[];
  /** 有名な刀（data/famous-swords.json）のうち、swords にあるもの。「いま会える刀」「これから会える刀」で先に選ぶ */
  famousIds: string[];
  /** 刀が結び付いている、開催中・開催予定の展覧会 */
  exhibitions: NowExhibition[];
  /** 写真のある刀のうち、欄に出る可能性のあるもの。有名な刀から順に並べて渡す */
  photos: PhotoSword[];
  /** 写真のある刀の総数 */
  photoTotal: number;
  /** すべての開催中・開催予定の展覧会（刀が結び付いていないものも含む）。件数を数えるために使う */
  allExhibitions: ExhibitionDates[];
  buildToday: string;
  /** 展覧会への入口の下に続ける注記（収録範囲など） */
  children?: ReactNode;
}

export function ComingSwordsView({ swords, famousIds, exhibitions, today }: Pick<Props, "swords" | "famousIds" | "exhibitions"> & { today: string }) {
  const swordById = new Map(swords.map((s) => [s.id, s]));
  const exhibitionById = new Map(exhibitions.map((e) => [e.id, e]));
  const coming = comingToDisplay(
    swords.map((s) => s.id),
    exhibitions,
    today,
  );
  const rows = famousFirstPicks(coming, new Set(famousIds), COMING_LIMIT).flatMap((item) => {
    const sword = swordById.get(item.swordId);
    const ex = exhibitionById.get(item.exhibitionId);
    return sword && ex ? [displayRow(sword, ex, <span className="from">{formatMonthDayWeek(item.from)}から</span>)] : [];
  });

  return (
    <>
      <div className="sec-h">
        <h2 id="h-coming">これから会える刀</h2>
        <span className="aside">有名な刀を中心に、始まりが近い順</span>
      </div>
      {rows.length === 0 ? (
        <p className="empty">これから展示が始まる刀は、登録されていません。</p>
      ) : (
        <Catalog rows={rows} caption="これから会える刀の目録" layout="tiles" />
      )}
      <p className="more">
        <a href="/swords?display=1">展示中・予定の刀をすべて見る</a>
      </p>
    </>
  );
}

/** 写真の下の1行。「4月17日（土）から　徳川美術館（愛知県）」 */
function photoWhen(display: PhotoDisplay, exhibitions: readonly NowExhibition[]): string | null {
  const ex = display && exhibitions.find((e) => e.id === display.exhibitionId);
  if (!display || !ex) return null;
  const date = display.kind === "coming" ? `${formatMonthDayWeek(display.from)}から` : untilLabel(display.until, display.permanent);
  const closed = display.kind === "now" && display.closedUntil ? `（${formatMonthDayWeek(display.closedUntil)}まで休館）` : "";
  return `${date}${closed}　${venueWithPrefecture(ex.venueName, ex.prefecture)}`;
}

export function PhotoSwordsView({
  photos,
  photoTotal,
  exhibitions,
  today,
}: Pick<Props, "photos" | "photoTotal" | "exhibitions"> & { today: string }) {
  const photoById = new Map(photos.map((p) => [p.id, p]));
  const picks = photoPicks(
    photos.map((p) => p.id),
    exhibitions,
    today,
    PHOTO_LIMIT,
  );
  return (
    <>
      <div className="sec-h">
        <h2 id="h-photos">写真で見る刀</h2>
        <span className="aside">写真のある刀は{photoTotal}件</span>
      </div>
      <ul className="photo-cards">
        {picks.map(({ swordId, display }) => {
          const photo = photoById.get(swordId);
          if (!photo) return null;
          const when = photoWhen(display, exhibitions);
          return (
            <li key={photo.id}>
              <a href={`/swords/${photo.id}`}>
                <img
                  {...photo.image}
                  alt={`${photo.heading}の刀身の全体`}
                  sizes="(min-width: 768px) 30vw, 90vw"
                  loading="lazy"
                  decoding="async"
                />
                <span className="name">
                  {photo.heading}
                  <KnownAs name={photo.knownAs} />
                </span>
                <span className="meta">
                  <DesignationMark designation={photo.designation} />
                  {[photo.subtitle, photo.holderText].filter(Boolean).join("　")}
                </span>
                {when && <span className="when">{when}</span>}
                {photo.intro && <span className="intro">{photo.intro}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** 展覧会への入口。刀が結び付いていない展覧会も、ここから見つけられるようにする */
export function ExhibitionEntranceView({ exhibitions, today }: { exhibitions: readonly ExhibitionDates[]; today: string }) {
  const count = exhibitions.filter((ex) => ["ongoing", "upcoming"].includes(exhibitionStatus(ex, today))).length;
  return (
    <p className="cap more">
      <a href="/exhibitions">展覧会から探す（開催中・開催予定 {count}件）</a>
    </p>
  );
}

export default function TopSwords({ swords, famousIds, exhibitions, photos, photoTotal, allExhibitions, buildToday, children }: Props) {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return (
    <>
      <section className="sec" aria-labelledby="h-now">
        <div className="wrap">
          <NowOnDisplayView swords={swords} famousIds={famousIds} exhibitions={exhibitions} today={today} />
        </div>
      </section>

      <section className="sec" aria-labelledby="h-coming">
        <div className="wrap">
          <ComingSwordsView swords={swords} famousIds={famousIds} exhibitions={exhibitions} today={today} />
        </div>
      </section>

      {photos.length > 0 && (
        <section className="stage photo-band" aria-labelledby="h-photos">
          <div className="wrap">
            <PhotoSwordsView photos={photos} photoTotal={photoTotal} exhibitions={exhibitions} today={today} />
            <p className="more">
              <a href="/swords?photo=1">写真のある刀をすべて見る</a>
            </p>
            <p className="photo-credit">
              写真の
              <a href="https://colbase.nich.go.jp/" rel="noopener noreferrer" target="_blank">
                出典：ColBase（https://colbase.nich.go.jp/）
              </a>
              を加工して作成。写真ごとのもとのページは、それぞれの刀のページに載せています。
            </p>
          </div>
        </section>
      )}

      <section className="sec" aria-label="展覧会と、載っている館について">
        <div className="wrap">
          <ExhibitionEntranceView exhibitions={allExhibitions} today={today} />
          {children}
        </div>
      </section>
    </>
  );
}
