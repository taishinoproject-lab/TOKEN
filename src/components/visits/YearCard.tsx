// その年に会えた刀を、文字だけの画像にして保存・共有する（D-037）。
// 画像は端末の中の canvas で作り、サーバーには送らない（D-008）。
import { useEffect, useId, useMemo, useState } from "react";
import type { Visit } from "../../lib/visits";
import { visitYears, yearCardContent, yearSummary } from "../../lib/year-card";
import { renderYearCard, YEAR_CARD_HEIGHT, YEAR_CARD_WIDTH } from "../../lib/year-card-draw";
import "./year-card.css";

interface CardImage {
  /** どの内容から作った画像か。記録や年が変わったら、古い画像は出さない */
  key: string;
  url: string;
  file: File;
  canShare: boolean;
}

function canShareFile(file: File): boolean {
  try {
    return typeof navigator.share === "function" && navigator.canShare?.({ files: [file] }) === true;
  } catch {
    return false;
  }
}

export default function YearCard({ visits }: { visits: Visit[] }) {
  const ids = useId();
  const years = useMemo(() => visitYears(visits), [visits]);
  const [chosen, setChosen] = useState("");
  const year = years.includes(chosen) ? chosen : years[0];
  const content = useMemo(() => yearCardContent(yearSummary(visits, year)), [visits, year]);
  const key = JSON.stringify(content);
  const hasSwords = content.unit === "口";

  const [image, setImage] = useState<CardImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const current = image?.key === key ? image : null;

  // 使わなくなった画像のメモリを解放する
  useEffect(() => () => void (image && URL.revokeObjectURL(image.url)), [image]);

  const onMake = async () => {
    setBusy(true);
    setMessage("");
    try {
      const file = new File([await renderYearCard(content)], `token-${year}.png`, { type: "image/png" });
      setImage({ key, url: URL.createObjectURL(file), file, canShare: canShareFile(file) });
      setMessage("画像を作りました。");
    } catch {
      setMessage("画像を作れませんでした。ブラウザを新しくするか、別のブラウザでお試しください。");
    } finally {
      setBusy(false);
    }
  };

  const onShare = async (file: File) => {
    setMessage("");
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // 利用者が共有をやめたとき（AbortError）は何もしない
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage("共有の画面を開けませんでした。「画像を保存」をお使いください。");
    }
  };

  return (
    <div className="yc">
      <h3 className="cap">
        会えた刀の画像<span>その年の記録を、文字だけの画像にします</span>
      </h3>
      <p className="note-line">画像は、この端末の中で作ります。サーバーには送りません。</p>
      {!hasSwords && (
        <p className="yc-empty">
          {year}年の記録には、会えた刀がまだありません。記録を追加するときに「この展覧会で会えた刀」を選ぶと、画像に刀の名が入ります。いまは、訪れた館の名で画像を作れます。
        </p>
      )}
      <div className="yc-form">
        <label htmlFor={`${ids}-year`}>年</label>
        <select id={`${ids}-year`} value={year} onChange={(e) => setChosen(e.target.value)}>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}年
            </option>
          ))}
        </select>
        <button type="button" disabled={busy} onClick={onMake}>
          {busy ? "作っています…" : "画像を作る"}
        </button>
      </div>
      <p className="nb-message" role="status">
        {message}
      </p>
      {current && (
        <div className="yc-result">
          <img
            src={current.url}
            width={YEAR_CARD_WIDTH}
            height={YEAR_CARD_HEIGHT}
            alt={`${content.title}（${content.stats.map((s) => `${s.label} ${s.value}${s.unit}`).join("、")}）`}
          />
          <div className="yc-actions">
            {current.canShare && (
              <button type="button" className="btn" data-primary onClick={() => onShare(current.file)}>
                画像を共有
              </button>
            )}
            <a className="btn" data-primary={current.canShare ? undefined : true} href={current.url} download={current.file.name}>
              画像を保存
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
