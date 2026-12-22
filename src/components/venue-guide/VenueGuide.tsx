// 館のページの「行く前に」の欄（D-040）。利用案内・アクセスの公式ページ、最寄り駅、撮影の案内。
// 開館時間・休館日・料金は変わりやすいので、数字は出さずに公式ページへ案内する。
import { formatFullDate } from "../../lib/date";
import { PHOTOGRAPHY_NOTE, venueGuideView, type VenueForGuide } from "../../lib/venue-guide";
import ExhibitTable, { type InfoRow } from "../ui/ExhibitTable";
import "./guide.css";

export default function VenueGuide({ venue }: { venue: VenueForGuide }) {
  const guide = venueGuideView(venue);
  if (!guide) return null;
  const rows: InfoRow[] = [];
  if (guide.station) rows.push({ label: "最寄り駅", value: guide.station });
  if (guide.photography) {
    rows.push({
      label: "撮影",
      value: (
        <>
          {guide.photography}
          <span className="sub">{PHOTOGRAPHY_NOTE}</span>
        </>
      ),
    });
  }
  return (
    <section className="sec venue-guide" aria-labelledby="h-guide">
      <div className="sec-h">
        <h2 id="h-guide">行く前に</h2>
        <span className="aside">公式ページで確認してください</span>
      </div>
      {guide.links.length > 0 && (
        <div className="actions">
          {guide.links.map((l) => (
            <a key={l.label} className="btn" href={l.href} rel="noopener noreferrer" target="_blank">
              {l.label} ↗<small>{new URL(l.href).hostname}（外部サイト）</small>
            </a>
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <div className="venue-guide-table">
          <ExhibitTable rows={rows} caption="最寄り駅と撮影の案内" />
        </div>
      )}
      <p className="note-line">
        最終確認日：{formatFullDate(guide.checkedAt)}
        {guide.sources.length > 0 && (
          <>
            。出典：
            {guide.sources.map((s, i) => (
              <span key={s.url + (s.title ?? "")}>
                {i > 0 && "、"}
                <a href={s.url} rel="noopener noreferrer" target="_blank">
                  {s.title ?? s.url}
                </a>
              </span>
            ))}
          </>
        )}
      </p>
    </section>
  );
}
