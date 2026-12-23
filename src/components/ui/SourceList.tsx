// 出典と最終確認日の欄。見えるのは件数と最終確認日だけにして、出典の一覧は畳んでおく（押すと開く）。
// 本文の中の番号（#src-3）を押したときに開く処理は、番号を使う刀のページ（pages/swords/[id].astro）にある。
import { formatFullDate } from "../../lib/date";
import { sourceEntries, type SourceGroup } from "../../lib/ui-format";
import UnverifiedBadge from "./UnverifiedBadge";

interface Props {
  groups: SourceGroup[];
  /** 最終確認日（展覧会・館の verified_at など） */
  verifiedAt?: string;
  heading?: string;
}

export default function SourceList({ groups, verifiedAt, heading = "出典" }: Props) {
  const items = sourceEntries(groups);
  const unverified = groups.some((g) => g.confidence === "unverified");
  const checked = verifiedAt && <span className="checked">最終確認日：{formatFullDate(verifiedAt)}</span>;
  const note = unverified && <p>〔要確認〕の付いた情報は、公式の情報源での確認がまだ済んでいません。</p>;
  return (
    <section className="sources" aria-label={heading}>
      {items.length === 0 ? (
        <>
          <h2>{heading}</h2>
          <p>出典は登録されていません。</p>
          {note}
          {checked}
        </>
      ) : (
        <details>
          <summary>
            <h2>
              {heading}（{items.length}件）
            </h2>
            {unverified && <UnverifiedBadge />}
            {checked}
          </summary>
          <ol>
            {items.map(({ source, label, unverified: itemUnverified }, i) => (
              <li key={i} id={`src-${i + 1}`}>
                {label && `${label}：`}
                <a href={source.url} rel="noopener noreferrer" target="_blank">
                  {source.title ?? source.url}
                </a>
                （取得 {formatFullDate(source.retrieved_at)}）{itemUnverified && <UnverifiedBadge />}
              </li>
            ))}
          </ol>
          {note}
        </details>
      )}
    </section>
  );
}
