// 検索窓（data-model.md §10）。ビルド時に生成した /search-index.json を読み込み、ブラウザ側で検索する。
// 都道府県名を入れたときは、その県で会える刀と館を先に出す（§10.5）。館の名前を入れたときは、その館で会える刀と館のページを出す（§10.6）。
// 月・地方・指定・まとまりの呼び名と、2語以上での絞り込みは、search-words.ts で判定する（§10.9）。
// 見た目は案A（墨の枠の検索窓）。号・別名の完全一致で1振りに決まる刀は、最上位に強調表示する（D-013）。
import { useDeferredValue, useEffect, useId, useState, type MouseEvent, type SubmitEvent } from "react";
import { formatFullDate, todayJst, type IsoDate } from "../lib/date";
import { smithDisplayName } from "../lib/display-name";
import { matchArea, matchPrefecture, type SearchArea } from "../lib/regions";
import {
  SEARCH_INDEX_VERSION,
  matchVenues,
  searchIndex,
  suggestNames,
  MatchLevel,
  type GroupIndexEntry,
  type LostHit,
  type SearchIndex,
  type SmithHit,
  type SwordHit,
  type SwordIndexEntry,
} from "../lib/search";
import {
  NO_DISPLAY_DATA,
  searchPrefectures,
  swordDisplayLine,
  swordsAtVenues,
  type DisplayedSword,
  type PrefectureResult,
  type SearchVenue,
  type SwordDisplayLine,
} from "../lib/search-display";
import { exampleMonth, groupMembers, matchGroup, pickShown, searchOneWord, searchWords, type WordsResult } from "../lib/search-words";
import { footerLinks } from "../lib/site-links";
import { venueWithPrefecture } from "../lib/ui-format";
import AttributionMark from "./ui/AttributionMark";
import UnverifiedBadge from "./ui/UnverifiedBadge";

const MAX_RESULTS = 30;
/** 名前の一部が一致した館を並べる数 */
const MAX_VENUES = 10;
/** 失われた刀などの答えを、説明まで出す数。これより多ければ、残りは名前だけを最後に添える */
const MAX_LOST_ANSWERS = 3;

/** 検索窓の下に出す入力例。押すと検索語に入る。月は、開いた日に近い月にする */
const examples = (today: IsoDate) => ["三日月宗近", "天下五剣", "京都", exampleMonth(today), "国宝 短刀"];

/** 情報提供のフォーム。フッターにあるものと同じ */
const REPORT_URL = footerLinks.find((link) => link.label.startsWith("展示情報の提供"))?.url;

type LoadState = { kind: "idle" } | { kind: "loading" } | { kind: "ready"; index: SearchIndex } | { kind: "error" };

/** 刀匠の名前。帰属の区別（在銘・極め・伝）を必ず付ける */
function smithsWithBasis({ attributions }: SwordIndexEntry) {
  return attributions.map((a, i) => (
    <span key={a.smith_id}>
      {i > 0 && "・"}
      {a.smith_name ?? a.smith_id}
      <AttributionMark basis={a.basis} variant="bracket" />
    </span>
  ));
}

/**
 * 名前の横の短い添え書き。号がある刀は「種別＋銘」（長い銘は末尾を省く）、号がない刀は刀匠。
 * 別名で見つかった刀には、その別名を先に添える（強調表示では札に出すので、alias を渡さない）。
 */
function SwordSub({ sword, alias }: { sword: SwordIndexEntry; alias?: string }) {
  const aliasText = alias ? `別名 ${alias}` : "";
  if (sword.subtitle) {
    return <span className="search-sub search-mei">{[aliasText, sword.subtitle].filter(Boolean).join("　")}</span>;
  }
  if (!aliasText && sword.attributions.length === 0) return null;
  return (
    <span className="search-sub">
      {aliasText && `${aliasText}　`}
      {smithsWithBasis(sword)}
    </span>
  );
}

/** 刀匠名で探して見つかった刀に、出てきた理由として添える。号がない刀は、名前の横に刀匠を出しているので添えない */
function SmithLine({ hit }: { hit: SwordHit }) {
  if (!hit.viaSmith || !hit.sword.subtitle) return null;
  return <span className="search-meta">刀匠：{smithsWithBasis(hit.sword)}</span>;
}

/** 所蔵先。展示の予定が分からない刀には、次の手がかりとして出す。見分けの付かない刀（twin）には、いつも出す */
function HolderLine({ sword, line }: { sword: SwordIndexEntry; line: SwordDisplayLine }) {
  if (!sword.holder || (line.kind !== "none" && !sword.twin)) return null;
  return <span className="search-meta">所蔵：{sword.holder}</span>;
}

/** 見出しに書いてある場所。都道府県名か館名が見出しにあれば、刀の行では繰り返さない */
type HeadingPlace = "prefecture" | "venue";

/** いま会えるか、いつ会えるか。色だけに頼らず、必ず言葉でも書く */
function DisplayLine({ line, place }: { line: SwordDisplayLine; place?: HeadingPlace }) {
  const { kind, lead, venue, tail, unverified } = line;
  return (
    <span className="search-display" data-kind={kind}>
      <span className="search-lead">{lead}</span>
      {venue && place !== "venue" && (
        <>
          {" "}
          <span>{place === "prefecture" ? venue.name : venueWithPrefecture(venue.name, venue.prefecture)}</span>
        </>
      )}
      {tail && (
        <>
          {" "}
          <span>{tail}</span>
        </>
      )}
      {unverified && (
        <>
          {" "}
          <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />
        </>
      )}
    </span>
  );
}

/** 検索でだけ使う呼び名（D-035）で見つかったときに添える、所蔵館での呼び名などの説明 */
function NameNote({ hit }: { hit: SwordHit }) {
  return hit.viaTerm && hit.sword.nameNote ? <span className="search-meta">{hit.sword.nameNote}</span> : null;
}

interface SwordItemProps {
  hit: SwordHit;
  line: SwordDisplayLine;
  featured?: boolean;
  place?: HeadingPlace;
}

/** 検索結果の刀。どの刀も、名前と添え書き、会えるかどうか（予定がなければ所蔵先も）の順にそろえる。刀匠などは刀のページにある */
export function SwordItem({ hit, line, featured = false, place }: SwordItemProps) {
  const { sword, alias, viaTerm } = hit;
  if (featured) {
    const label = viaTerm ? "この呼び名で探されることのある刀" : alias ? `別名 ${alias}` : "名前が一致した刀";
    return (
      <li className="search-featured">
        <p className="search-featured-label">{label}</p>
        <a href={`/swords/${sword.id}`} className="search-featured-name">
          {sword.heading}
        </a>
        <SwordSub sword={sword} />
        <DisplayLine line={line} />
        <HolderLine sword={sword} line={line} />
        <SmithLine hit={hit} />
        <NameNote hit={hit} />
      </li>
    );
  }
  return (
    <li>
      <div className="search-row">
        <a href={`/swords/${sword.id}`} className="search-name">
          {sword.heading}
        </a>
        <SwordSub sword={sword} alias={alias} />
      </div>
      <DisplayLine line={line} place={place} />
      <HolderLine sword={sword} line={line} />
      <SmithLine hit={hit} />
      <NameNote hit={hit} />
    </li>
  );
}

/** 地方の呼び名に含めた県（「関西：滋賀・京都・…」）。呼び名の範囲は人によってちがうので、いつも出す */
const areaNote = ({ name, prefectures }: SearchArea) => (
  <p key={name} className="search-note">
    {name}：{prefectures.map((p) => p.replace(/[都府県]$/, "")).join("・")}
  </p>
);

/** 「○○で会える刀」の見出しと一覧。○○は、都道府県・地方の名前か館名 */
function DisplayedSwords({ name, swords, place, area }: { name: string; swords: DisplayedSword<SwordIndexEntry>[]; place?: HeadingPlace; area?: SearchArea }) {
  return (
    <>
      <h3>
        {name}で会える刀{swords.length > 0 && `（${swords.length}件）`}
      </h3>
      {area && areaNote(area)}
      {swords.length > 0 ? (
        <ul>
          {(area ? pickShown(swords, MAX_RESULTS) : swords.slice(0, MAX_RESULTS)).map(({ sword, line }) => (
            <SwordItem key={sword.id} hit={{ sword, level: 0, viaSmith: false, viaTerm: false }} line={line} place={place} />
          ))}
        </ul>
      ) : (
        <p className="search-note">{name}で会える刀は、いまのところ見つかっていません。</p>
      )}
      {swords.length > MAX_RESULTS && <p className="search-note">ほか {swords.length - MAX_RESULTS} 件</p>}
    </>
  );
}

/** 都道府県名か地方の名前で探したときの結果。会える刀と、その県・地方の館。地方では、館は10館まで */
export function PrefectureSection({ name, result, area }: { name: string; result: PrefectureResult<SwordIndexEntry>; area?: SearchArea }) {
  const { swords, venues } = result;
  const shown = area ? venues.slice(0, MAX_VENUES) : venues;
  return (
    <section className="search-group">
      <DisplayedSwords name={name} swords={swords} place={area ? undefined : "prefecture"} area={area} />
      <p className="search-venues">
        {venues.length > 0 ? `${name}の館：` : `${name}の館は、まだ登録がありません。`}
        {shown.map((v) => (
          <a key={v.id} href={`/venues/${v.id}`}>
            {v.name}
          </a>
        ))}
        {venues.length > shown.length && `ほか ${venues.length - shown.length} 件`}
      </p>
    </section>
  );
}

/**
 * 月・指定で探した結果と、2語以上で絞り込んだ結果（§10.9）。見出しに、何で探したかを書く。
 * hint は、出しきれないときに添える、絞り込み方の例。
 */
export function WordsSection({ result, hint, catalog = false }: { result: WordsResult; hint?: string; catalog?: boolean }) {
  const { title, swords, place, areas, past, unconfirmed } = result;
  return (
    <section className="search-group">
      <h3>
        {title}
        {swords.length > 0 && `（${swords.length}件）`}
      </h3>
      {areas.map(areaNote)}
      {swords.length > 0 ? (
        <ul>
          {pickShown(swords.map((s) => ({ ...s, sword: s.hit.sword })), MAX_RESULTS).map(({ hit, line }) => (
            <SwordItem key={hit.sword.id} hit={hit} line={line} place={place} />
          ))}
        </ul>
      ) : (
        <p className="search-note">{past ? "過ぎた月の展示は出していません。" : "いまのところ見つかっていません。"}</p>
      )}
      {swords.length > MAX_RESULTS && (
        <p className="search-note">
          ほか {swords.length - MAX_RESULTS} 件。{hint ? `「${hint}」のように、言葉を足すと絞り込めます。` : "言葉を足すと絞り込めます。"}
        </p>
      )}
      {unconfirmed > 0 && <p className="search-note">展示日が分からない刀（{unconfirmed}件）は、入れていません。</p>}
      {catalog && (
        <p className="search-venues">
          <a href="/swords?designated=1">目録で、国宝と重要文化財をまとめて見る</a>
        </p>
      )}
    </section>
  );
}

/** まとまりの呼び名（「天下五剣」）で探した結果。入る刀を、会えるかどうかを添えて並べる。失われた刀は、リンクにしない */
export function GroupSection({ group, members }: { group: GroupIndexEntry; members: ReturnType<typeof groupMembers> }) {
  return (
    <section className="search-group">
      <h3>
        {group.name}（{members.swords.length + members.lost.length}口）
      </h3>
      <p className="search-note">{group.text}</p>
      <ul>
        {members.swords.map(({ hit, line }) => (
          <SwordItem key={hit.sword.id} hit={hit} line={line} />
        ))}
        {members.lost.map((lost) => (
          <li key={lost.id}>
            <span className="search-name">{lost.name}</span>
            <span className="search-sub">{lostLabel(lost)}</span>
            <span className="search-display">{lost.text}</span>
          </li>
        ))}
      </ul>
      <p className="search-note">
        <SourceLine sources={group.sources} checked={group.checked} />
      </p>
    </section>
  );
}

/** 館の名前で探したときの結果。館のページへのリンクと、その館で会える刀（多い館があるので、リンクを先に置く） */
export function VenueSection({ venue, swords }: { venue: SearchVenue; swords: DisplayedSword<SwordIndexEntry>[] }) {
  return (
    <>
      <section className="search-group">
        <h3>館（1件）</h3>
        <ul>
          <li>
            <a href={`/venues/${venue.id}`} className="search-name">
              {venue.name}
            </a>
            <span className="search-sub">{venue.prefecture}</span>
          </li>
        </ul>
      </section>
      <section className="search-group">
        <DisplayedSwords name={venue.name} swords={swords} place="venue" />
      </section>
    </>
  );
}

/** 名前の一部が一致した館。館のページへのリンクだけを並べる */
export function VenueLinks({ venues }: { venues: SearchVenue[] }) {
  return (
    <section className="search-group">
      <h3>館（{venues.length}件）</h3>
      <p className="search-venues">
        {venues.slice(0, MAX_VENUES).map((v) => (
          <a key={v.id} href={`/venues/${v.id}`}>
            {v.name}
          </a>
        ))}
        {venues.length > MAX_VENUES && `ほか ${venues.length - MAX_VENUES} 件`}
      </p>
    </section>
  );
}

const lostLabel = ({ state }: LostHit["lost"]) => (state.endsWith("刀") ? state : `${state}刀`);

/** 出典と、最後に確かめた日 */
function SourceLine({ sources, checked }: Pick<LostHit["lost"], "sources" | "checked">) {
  return (
    <span className="search-meta">
      出典（{formatFullDate(checked)}確認）：
      {sources.map(({ url, title }, i) => (
        <span key={url}>
          {i > 0 && "、"}
          <a href={url} target="_blank" rel="noopener noreferrer">
            {title} ↗
          </a>
        </span>
      ))}
    </span>
  );
}

/**
 * 失われた刀・所在の分からない刀・言い伝えの刀の答え（D-069）。刀のページはないので、名前はリンクにしない。
 * 見た目は、名前が一致した刀の強調表示にそろえる。
 */
export function LostAnswer({ lost, venues }: { lost: LostHit["lost"]; venues: SearchVenue[] }) {
  return (
    <li className="search-featured">
      <p className="search-featured-label">{lostLabel(lost)}</p>
      <strong className="search-featured-name">{lost.name}</strong>
      {lost.reading && <span className="search-sub">{lost.reading}</span>}
      <span className="search-display">{lost.text}</span>
      {lost.copies?.map((copy) => {
        const venue = venues.find((v) => v.id === copy.venue_id);
        return (
          <span key={copy.text} className="search-display">
            {copy.text}
            {venue && (
              <>
                {" "}
                <a href={`/venues/${venue.id}`}>{venueWithPrefecture(venue.name, venue.prefecture)}</a>
              </>
            )}
          </span>
        );
      })}
      <SourceLine sources={lost.sources} checked={lost.checked} />
    </li>
  );
}

/** ほかの刀も見つかった検索語（「藤四郎」など）に当たった、失われた刀など。名前だけを最後に添え、押すと答えを出す */
export function LostNames({ hits, onChoose }: { hits: LostHit[]; onChoose: NotFoundProps["onChoose"] }) {
  return (
    <section className="search-group">
      <h3>失われた刀・所在の分からない刀など（{hits.length}件）</h3>
      <p className="search-hint">
        {hits.map(({ lost }) => (
          <button key={lost.id} type="button" onClick={(e) => onChoose(lost.name, e)}>
            {lost.name}
          </button>
        ))}
      </p>
    </section>
  );
}

interface NotFoundProps {
  query: string;
  /** 近い名前の候補。押すと検索語に入る */
  suggestions: string[];
  onChoose: (name: string, e: MouseEvent<HTMLButtonElement>) => void;
}

/** 何も見つからなかったとき。近い名前と、次にできることだけを出す（載っていない理由は推測で書かない。D-068） */
export function NotFound({ query, suggestions, onChoose }: NotFoundProps) {
  return (
    <>
      <p className="search-note">「{query}」は見つかりませんでした。</p>
      {suggestions.length > 0 && (
        <p className="search-hint">
          もしかして：
          {suggestions.map((name) => (
            <button key={name} type="button" onClick={(e) => onChoose(name, e)}>
              {name}
            </button>
          ))}
        </p>
      )}
      <p className="search-venues">
        載っていない刀もあります。
        <br />
        {REPORT_URL && (
          <a href={REPORT_URL} target="_blank" rel="noopener noreferrer">
            情報を送る ↗
          </a>
        )}
        <a href="/swords">刀剣の目録を見る</a>
      </p>
    </>
  );
}

function SmithItem({ hit }: { hit: SmithHit }) {
  const { smith } = hit;
  // 流派単位の登録では、流派名は名前と重なるので出さない
  const extra = [smith.generation, smith.school !== smith.name ? smith.school : undefined].filter(Boolean).join("・");
  return (
    <li>
      <a href={`/smiths/${smith.id}`} className="search-name">
        {smithDisplayName(smith)}
      </a>
      <span className="search-sub">
        {smith.reading}
        {extra && `／${extra}`}
      </span>
    </li>
  );
}

export default function Search({ buildToday }: { buildToday: IsoDate }) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [state, setState] = useState<LoadState>({ kind: "idle" });
  const [exampleDay, setExampleDay] = useState(buildToday);
  useEffect(() => setExampleDay(todayJst()), []);

  // 初めて入力したときにインデックスを読み込む
  useEffect(() => {
    if (state.kind !== "idle" || query.trim() === "") return;
    setState({ kind: "loading" });
    fetch("/search-index.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<SearchIndex>;
      })
      .then((index) => {
        if (index.version !== SEARCH_INDEX_VERSION) throw new Error("検索インデックスの形式が違います");
        setState({ kind: "ready", index });
      })
      .catch(() => setState({ kind: "error" }));
  }, [query, state.kind]);

  const index = state.kind === "ready" ? state.index : null;
  const result = index && deferredQuery.trim() !== "" ? searchIndex(index, deferredQuery) : null;
  // 会えるかどうかは、開いた日の日付（日本時間）で判定する
  const today = todayJst();
  const lineOf = (hit: SwordHit) => swordDisplayLine(hit.sword.id, index?.display ?? NO_DISPLAY_DATA, today);
  const total = result ? result.smiths.length + result.swords.length + (result.featured ? 1 : 0) : 0;

  const prefecture = index ? matchPrefecture(deferredQuery) : undefined;
  const area = index ? matchArea(deferredQuery) : undefined;
  const placeName = prefecture?.name ?? area?.name;
  const placeNames = prefecture ? [prefecture.name] : area?.prefectures;
  const prefectureResult = index && placeNames ? searchPrefectures(placeNames, index.swords, index.display, today) : null;

  // 失われた刀など（D-069）
  const lostAnswers = result?.lostAnswers.slice(0, MAX_LOST_ANSWERS) ?? [];
  const lostNames = result ? [...result.lostAnswers.slice(MAX_LOST_ANSWERS), ...result.lostOthers] : [];

  // 館の名前。都道府県名のときは、その県の館をすでに並べているので、完全一致のときだけにする
  const venueMatch = index ? matchVenues(index.display.venues, deferredQuery) : null;
  // 会える刀まで出すのは、館の名前だと決められるときだけ。刀や刀匠も見つかったら、館はリンクだけを後ろに置く
  const venue = venueMatch && (venueMatch.exact || (total === 0 && lostAnswers.length === 0 && !prefectureResult)) ? venueMatch.venue : null;
  const venueLinks = !venueMatch || venue || prefectureResult ? [] : venueMatch.venue ? [venueMatch.venue] : venueMatch.others;

  // 月・指定と、まとまりの呼び名（§10.9）
  const oneWord = index ? searchOneWord(index, deferredQuery, today) : null;
  const wholeFound = total > 0 || lostAnswers.length > 0 || prefectureResult !== null || venueMatch !== null || oneWord !== null;
  const group = index ? matchGroup(index.groups, deferredQuery, !wholeFound) : undefined;
  // 2語以上。空白を除いた全体で見つかれば、そちらを先に使う。ただし、銘などの途中にたまたま当たっただけで（「太刀 吉房」）、
  // 種別や場所などの条件に分けても見つかるときは、条件のほうを使う
  const onlyInside = !prefectureResult && !venueMatch && !oneWord && lostAnswers.length === 0 && [result?.featured, result?.smiths[0], result?.swords[0]].every((h) => !h || h.level === MatchLevel.Partial);
  const split = index && !group && (!wholeFound || onlyInside) ? searchWords(index, deferredQuery, today) : null;
  const words = split && !split.empty && (!wholeFound || split.hasFilter) ? split : null;
  // 条件に分けた結果を出すときは、全体で探した結果は出さない
  const whole = words ? null : result;
  const found = wholeFound || group !== undefined || words !== null;

  // 結果はその場で出るので、送信ではページを移動しない（スマホのキーボードを閉じるだけ）
  const onSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const input = e.currentTarget.querySelector("input");
    input?.blur();
  };

  // 押した入力例や候補は消えるので、キーボードで押したとき（detail が 0）は入力欄に移す。指やマウスでは移さない（スマホのキーボードが開くため）
  const choose = (name: string, e: MouseEvent<HTMLButtonElement>) => {
    setQuery(name);
    if (e.detail === 0) document.getElementById(inputId)?.focus();
  };

  const smithSection = result && result.smiths.length > 0 && (
    <section key="smiths" className="search-group">
      <h3>刀匠（{result.smiths.length}件）</h3>
      <ul>
        {result.smiths.slice(0, MAX_RESULTS).map((hit) => (
          <SmithItem key={hit.smith.id} hit={hit} />
        ))}
      </ul>
    </section>
  );
  const swordSection = result && result.swords.length > 0 && (
    <section key="swords" className="search-group">
      {/* 地方・指定で探したときは、すぐ上に別の見出しの刀が並ぶので、なぜ出ているかを書く（「国宝」で見つかる、銘に「…国宝飯…」とある刀など） */}
      <h3>
        {area || oneWord ? `名前・銘・刀匠に「${deferredQuery.trim()}」とある刀剣` : "刀剣"}（{result.swords.length}件）
      </h3>
      <ul>
        {result.swords.slice(0, MAX_RESULTS).map((hit) => (
          <SwordItem key={hit.sword.id} hit={hit} line={lineOf(hit)} />
        ))}
      </ul>
      {result.swords.length > MAX_RESULTS && (
        <p className="search-note">ほか {result.swords.length - MAX_RESULTS} 件。検索語を詳しくすると絞り込めます。</p>
      )}
    </section>
  );

  return (
    <div>
      <form className="search-box" role="search" onSubmit={onSubmit}>
        <label htmlFor={inputId} className="sr-only">
          刀の号・銘・刀匠名か、館名・都道府県名・月で探す
        </label>
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="号・銘・刀匠・県名で探す"
          autoComplete="off"
          enterKeyHint="search"
        />
        <button type="submit">探す</button>
      </form>
      {/* 検索語が入っているあいだは出さず、結果を窓のすぐ下に出す（スマホで結果がキーボードに隠れないように） */}
      {query.trim() === "" && (
        <p className="search-hint">
          例：
          {examples(exampleDay).map((ex) => (
            <button key={ex} type="button" onClick={(e) => choose(ex, e)}>
              {ex}
            </button>
          ))}
          <span>かな・館名でも。空白で区切ると絞り込めます</span>
        </p>
      )}

      <div aria-live="polite" className={found ? "search-results" : undefined}>
        {state.kind === "loading" && <p className="search-note">読み込み中…</p>}
        {state.kind === "error" && (
          <p className="search-note text-alert">検索の準備に失敗しました。ページを再読み込みしてください。</p>
        )}
        {placeName && prefectureResult && <PrefectureSection name={placeName} result={prefectureResult} area={prefecture ? undefined : area} />}
        {oneWord && (
          <WordsSection result={oneWord} hint={oneWord.kind === "month" ? `${deferredQuery.trim()} 京都` : `${deferredQuery.trim()} 短刀`} catalog={oneWord.catalog} />
        )}
        {index && group && <GroupSection group={group} members={groupMembers(index, group, today)} />}
        {index && words && words.lost.length > 0 && (
          <ul className="search-list">
            {words.lost.map(({ lost }) => (
              <LostAnswer key={lost.id} lost={lost} venues={index.display.venues} />
            ))}
          </ul>
        )}
        {words && (words.swords.length > 0 || words.unconfirmed > 0) && <WordsSection result={words} />}
        {index && venue && <VenueSection venue={venue} swords={swordsAtVenues([venue], index.swords, index.display, today)} />}
        {index && result && !found && <NotFound query={split?.title ?? deferredQuery.trim()} suggestions={split ? [] : suggestNames(index, deferredQuery)} onChoose={choose} />}
        {lostAnswers.length > 0 && (
          <ul className="search-list">
            {lostAnswers.map(({ lost }) => (
              <LostAnswer key={lost.id} lost={lost} venues={index?.display.venues ?? []} />
            ))}
          </ul>
        )}
        {whole?.featured && (
          <ul className="search-list">
            <SwordItem hit={whole.featured} line={lineOf(whole.featured)} featured />
          </ul>
        )}
        {whole && (whole.smithsFirst ? [smithSection, swordSection] : [swordSection, smithSection])}
        {lostNames.length > 0 && !words && <LostNames hits={lostNames} onChoose={choose} />}
        {venueLinks.length > 0 && <VenueLinks venues={venueLinks} />}
      </div>
    </div>
  );
}
