// 展覧会ページの展示情報の表（案Bの .exhibit。docs/design/system.md §4.1）。
// 行：会場／展示期間の区分（登録があるときだけ）／観覧料。表の下に最終確認日か、要確認の注意欄。
// 状態と会期は、ページの見出しの下に1回だけ出すので、表には入れない（ExhibitionStatusLabel.tsx）。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って、利用案内のリンクを出すかを判定し直す。
import { useEffect, useState } from "react";
import { formatFullDate, formatMonthDayJa, todayJst } from "../lib/date";
import type { Confidence, Exhibition } from "../lib/schema";
import { exhibitionStatus } from "../lib/status";
import ExhibitTable, { type InfoRow } from "./ui/ExhibitTable";
import HoursLink from "./venue-guide/HoursLink";
import Warn from "./ui/Warn";

export interface ExhibitionInfoData extends Pick<Exhibition, "start_date" | "end_date" | "permanent" | "status" | "periods"> {
  venue: { name: string; href?: string; address?: string; guide_url?: string } | null;
  room?: string;
  admission?: string;
  official_url: string;
  verified_at: string;
  confidence: Confidence;
}

interface Props {
  exhibition: ExhibitionInfoData;
  buildToday: string;
}

export function ExhibitionInfoView({ exhibition: ex, today }: { exhibition: ExhibitionInfoData; today: string }) {
  const status = exhibitionStatus(ex, today);
  const rows: InfoRow[] = [
    {
      label: "会場",
      value: ex.venue ? (
        <>
          {ex.venue.href ? <a href={ex.venue.href}>{ex.venue.name}</a> : ex.venue.name}
          {ex.room && (
            <>
              {"　"}
              <span className="inline-block">{ex.room}</span>
            </>
          )}
          {ex.venue.address && <span className="sub">{ex.venue.address}</span>}
        </>
      ) : (
        (ex.room ?? "—")
      ),
    },
  ];
  if (ex.periods.length > 0) {
    rows.push({
      label: "展示期間の区分",
      value: (
        <ul className="m-0 list-none p-0">
          {ex.periods.map((p) => (
            <li key={p.id}>
              <b className="font-semibold">{p.id}</b>　{formatMonthDayJa(p.start_date)}〜{formatMonthDayJa(p.end_date)}
            </li>
          ))}
        </ul>
      ),
    });
  }
  if (ex.admission) rows.push({ label: "観覧料", value: ex.admission });

  return (
    <div data-status={status}>
      <ExhibitTable rows={rows} caption="展示情報" />
      {ex.venue?.guide_url && (status === "ongoing" || status === "upcoming") && <HoursLink href={ex.venue.guide_url} />}
      {ex.confidence === "unverified" ? (
        <Warn>
          この展覧会の情報は、公式サイトでの確認がまだ済んでいません。お出かけ前に
          <a href={ex.official_url} rel="noopener noreferrer" target="_blank">
            展覧会の公式ページ
          </a>
          をご確認ください。（最終確認日：{formatFullDate(ex.verified_at)}）
        </Warn>
      ) : (
        <p className="note-line">
          最終確認日：{formatFullDate(ex.verified_at)}。{ex.periods.length === 0 ? "展示替えの有無は、" : "お出かけ前に"}
          <a href={ex.official_url} rel="noopener noreferrer" target="_blank">
            展覧会の公式ページ
          </a>
          {ex.periods.length === 0 ? "でご確認ください。" : "もご確認ください。"}
        </p>
      )}
    </div>
  );
}

export default function ExhibitionInfo({ exhibition, buildToday }: Props) {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return <ExhibitionInfoView exhibition={exhibition} today={today} />;
}
