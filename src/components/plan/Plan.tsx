// 遠征の計画（/plan、D-036）。行く日と地域を選ぶと、会える刀と開催中の展覧会を館ごとに出す。
// 条件は URL に残す。推しの刀（D-034）は、この端末の中で並べ替えに使うだけで、URL には入れない。
import { useEffect, useMemo, useState } from "react";
import { todayJst } from "../../lib/date";
import {
  areasText,
  parsePlanSearch,
  planResult,
  planSearch,
  tripText,
  type PlanCondition,
  type PlanIndex,
} from "../../lib/plan";
import { useOshi } from "../oshi/useOshi";
import PlanForm from "./PlanForm";
import PlanResults from "./PlanResults";
import "./plan.css";

async function fetchIndex(): Promise<PlanIndex> {
  const res = await fetch("/plan-index.json");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as PlanIndex;
  if (!Array.isArray(data?.venues) || !Array.isArray(data?.exhibitions)) throw new Error("形式が違います");
  return data;
}

function writeUrl(condition: PlanCondition): void {
  const { pathname, hash } = window.location;
  window.history.replaceState(window.history.state, "", pathname + planSearch(condition) + hash);
}

function CopyUrl({ condition }: { condition: PlanCondition }) {
  const [message, setMessage] = useState("");
  useEffect(() => setMessage(""), [condition]);
  const onClick = async () => {
    // 初期の条件のままでも、日付の入った URL にしてからコピーする
    writeUrl(condition);
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("コピーしました。");
    } catch {
      setMessage("コピーできませんでした。ブラウザのアドレス欄の URL をコピーしてください。");
    }
  };
  return (
    <p className="plan-copy">
      <button type="button" onClick={onClick}>
        この条件の URL をコピー
      </button>
      <span role="status">{message}</span>
    </p>
  );
}

/** ブラウザだけで描画する（client:only）。URL と端末内の登録から始めるため */
export default function Plan() {
  const [today] = useState(() => todayJst());
  const [initial] = useState(() => parsePlanSearch(window.location.search, today));
  const [condition, setCondition] = useState<PlanCondition>({ trip: initial.trip, areas: initial.areas });
  const [adjusted, setAdjusted] = useState(initial.adjusted);
  const [index, setIndex] = useState<PlanIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const { ids } = useOshi();

  useEffect(() => {
    if (index || failed) return;
    let cancelled = false;
    fetchIndex().then(
      (data) => !cancelled && setIndex(data),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [index, failed]);

  const result = useMemo(() => index && planResult(index, condition, ids), [index, condition, ids]);
  const onChange = (next: PlanCondition) => {
    setAdjusted(false);
    setCondition(next);
    writeUrl(next);
  };

  return (
    <div className="plan">
      <PlanForm condition={condition} today={today} prefectures={index?.prefectures ?? null} onChange={onChange} />
      {adjusted && (
        <p className="plan-note" role="status">
          URL の日付が過ぎていたため、今日からの日付に直しました。
        </p>
      )}
      <section className="sec" aria-labelledby="h-plan-result">
        <div className="sec-h">
          <h2 id="h-plan-result">会える刀と展覧会</h2>
        </div>
        <p className="plan-summary" role="status">
          <b>{tripText(condition.trip)}</b> ／ {areasText(condition.areas)}
          {result && (
            <span>
              会える刀 {result.swordCount}口 ・ 展覧会 {result.exhibitionCount}件（{result.venues.length}館）
            </span>
          )}
        </p>
        <CopyUrl condition={condition} />
        {result ? (
          <PlanResults result={result} trip={condition.trip} today={today} />
        ) : failed ? (
          <div className="plan-empty" role="alert">
            展示の情報を読み込めませんでした。通信の状態を確かめて、もう一度お試しください。
            <button type="button" onClick={() => setFailed(false)}>
              再読み込み
            </button>
          </div>
        ) : (
          <p className="plan-empty">展示の情報を読み込んでいます…</p>
        )}
        <p className="note-line">
          先の日付ほど、まだ登録されていない展示があります。お出かけの前に、会期・展示替え・休館日を公式サイトで確認してください。
          {ids.length === 0 && "刀のページで「推しの刀に登録」を押すと、その刀がある館を先に出します。"}
        </p>
      </section>
    </div>
  );
}
