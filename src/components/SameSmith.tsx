// 展示の予定がない刀のページの「展示」の欄に出す、同じ刀匠の別の作に会える展覧会（D-067）。
// この刀に会えると誤解させないように、必ず「この刀とは別の」と書く。
import { dateWithYear, untilLabel, type IsoDate } from "../lib/date";
import type { SameSmithExhibition, SameSmithPick } from "../lib/same-smith";
import type { AttributionBasis } from "../lib/schema";
import UnverifiedBadge from "./ui/UnverifiedBadge";

export interface SameSmithData {
  /** この刀が帰属する刀匠（流派だけの登録は除く） */
  smiths: { id: string; name: string; basis: AttributionBasis }[];
  exhibitions: (SameSmithExhibition & { venueName: string; prefecture?: string })[];
}

function When({ when, today }: { when: SameSmithPick["when"]; today: IsoDate }) {
  if (when.kind === "unconfirmed") {
    return (
      <>
        展示日は
        <UnverifiedBadge title="出品は告知されていますが、展示日は公式ページに記載がありません" />
      </>
    );
  }
  if (when.kind === "coming") return `${dateWithYear(when.from, today)}から`;
  return when.until === null ? untilLabel(null, when.permanent) : `${dateWithYear(when.until, today)}まで`;
}

export default function SameSmith({ data: { smiths, exhibitions }, picks, moreSmithIds, today }: { data: SameSmithData; picks: SameSmithPick[]; moreSmithIds: string[]; today: IsoDate }) {
  const nameOf = (id: string) => smiths.find((s) => s.id === id)?.name ?? "";
  const makersText = (makers: SameSmithPick["makers"]) => makers.map((m) => `${m.tradition ? "伝" : ""}${nameOf(m.smithId)}`).join("と");
  // どの展覧会も同じ書き方（どれも「吉光」、どれも「伝吉光」）なら、前置きに1回だけ書く。違うときは展覧会ごとに添える
  const texts = picks.map((p) => makersText(p.makers));
  const same = new Set(texts).size === 1;
  const shown = smiths.filter((s) => picks.some((p) => p.makers.some((m) => m.smithId === s.id)));
  return (
    <>
      {/* 言葉の途中で折り返さないように、まとまりごとに分ける */}
      <span className="inline-block">この刀とは別の、</span>
      <span className="inline-block">{same ? texts[0] : shown.map((s) => s.name).join("か")}の作に会える展覧会</span>
      {picks.map((pick, i) => {
        const ex = exhibitions.find((e) => e.id === pick.exhibitionId);
        if (!ex) return null;
        return (
          <span className="other-work" key={ex.id}>
            <a href={`/exhibitions/${ex.id}`}>{ex.venueName}</a>
            {ex.prefecture && <span className="inline-block">（{ex.prefecture}）</span>}
            <span className="sub">
              <When when={pick.when} today={today} />
              {!same && `　${texts[i]}の作`}
              {ex.confidence === "unverified" && (
                <>
                  {" "}
                  <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />
                </>
              )}
            </span>
          </span>
        );
      })}
      {smiths
        .filter((s) => moreSmithIds.includes(s.id))
        .map((s) => (
          <span className="other-work" key={s.id}>
            <a href={`/smiths/${s.id}#h-exhibitions`}>{s.name}のほかの展覧会を見る</a>
          </span>
        ))}
    </>
  );
}
