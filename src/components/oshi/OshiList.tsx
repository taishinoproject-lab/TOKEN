// トップの「推しの刀」（D-034）。登録した刀の、今日の展示の状態をまとめて表示する。
// 刀と展覧会のデータ（/oshi-index.json）は、登録があるときだけ読み込む。
import { useEffect, useState } from "react";
import { todayJst } from "../../lib/date";
import { oshiRows, type OshiIndex } from "../../lib/oshi";
import { quoteTitle } from "../../lib/quote-title";
import StatusBadge from "../ui/StatusBadge";
import UnverifiedBadge from "../ui/UnverifiedBadge";
import { useOshi } from "./useOshi";

async function fetchIndex(): Promise<OshiIndex> {
  const res = await fetch("/oshi-index.json");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as OshiIndex;
  if (!Array.isArray(data?.swords) || !Array.isArray(data?.exhibitions)) throw new Error("形式が違います");
  return data;
}

export default function OshiList() {
  const { ids, ready, available } = useOshi();
  const [index, setIndex] = useState<OshiIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const needed = ids.length > 0 && index === null;

  useEffect(() => {
    if (!needed || failed) return;
    let cancelled = false;
    fetchIndex().then(
      (data) => !cancelled && setIndex(data),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [needed, failed]);

  const rows = index ? oshiRows(ids, index, todayJst()) : [];
  // 登録がないとき（データにないIDだけのときを含む）は、案内だけを出す
  const empty = ids.length === 0 || (index !== null && rows.length === 0);

  return (
    <>
      <div className="sec-h">
        <h2 id="h-oshi">推しの刀</h2>
        {rows.length > 0 && <span className="aside">登録した刀 ／ {rows.length}件</span>}
      </div>
      {empty ? (
        <p className="oshi-message">
          刀のページで「推しの刀に登録」を押すと、展示の状態をここでまとめて確認できます。
          {ready && !available && "このブラウザでは保存できないため、登録できません。"}
        </p>
      ) : index === null ? (
        failed ? (
          <p className="oshi-message" role="alert">
            展示の状態を読み込めませんでした。通信の状態を確かめて、もう一度お試しください。
            <button type="button" onClick={() => setFailed(false)}>
              再読み込み
            </button>
          </p>
        ) : (
          <p className="oshi-message" role="status">
            読み込んでいます…
          </p>
        )
      ) : (
        <ul className="oshi-list">
          {rows.map(({ sword, view, exhibition }) => (
            <li key={sword.id}>
              <p className="state">
                <StatusBadge tone={view.tone} size="sm">
                  {view.badge}
                </StatusBadge>
                {view.detail && <span className="detail">{view.detail}</span>}
              </p>
              <p>
                <a className="name" href={`/swords/${sword.id}`}>
                  {sword.heading}
                </a>
                <span className="sub">{sword.subtitle}</span>
              </p>
              <p className="place">
                {exhibition ? (
                  <>
                    {exhibition.venueName}
                    {exhibition.room && ` ${exhibition.room}`}　{quoteTitle(exhibition.title)}{" "}
                    {exhibition.confidence === "unverified" && (
                      <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />
                    )}
                  </>
                ) : (
                  sword.holder
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="note-line">登録は、この端末のブラウザの中にだけ保存し、サーバーには送りません。</p>
    </>
  );
}
