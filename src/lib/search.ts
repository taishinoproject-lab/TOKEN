// 検索（data-model.md §10）。
// ビルド時に buildSearchIndex で検索用のインデックス（JSON）を作り、ブラウザ側で searchIndex を呼んで検索する。
// インデックスには、正規化済みの照合用の文字列（keys）と、結果の表示に必要な項目だけを入れる。
import { MEI_UNKNOWN, bladeAndMei, catalogSwordName, smithDisplayName, swordDisplayName } from "./display-name";
import { normalizeForSearch } from "./normalize";
import type { AttributionBasis, BladeType, Designation, LostSword, LostSwordState, Smith, Source, Sword, SwordGroup } from "./schema";
import { NO_DISPLAY_DATA, type SearchDisplayData, type SearchVenue } from "./search-display";

export const SEARCH_INDEX_VERSION = 10;

export interface SmithIndexEntry {
  id: string;
  /** 流派単位の登録（D-012）。個人なら省略 */
  kind?: "school";
  name: string;
  reading: string;
  generation?: string;
  school?: string;
  /** 照合用（name、reading、aliases、search_readings の読み、school を正規化したもの） */
  keys: string[];
}

export interface SwordIndexEntry {
  id: string;
  heading: string;
  /** 号がある刀の「種別＋銘」。号がない刀は見出しが「種別＋銘」なので空にし、代わりに刀匠（attributions）を名前に添える */
  subtitle: string;
  type: BladeType;
  /** 指定。指定のない刀と、分からない刀では省略 */
  designation?: Designation;
  /** 有名な刀（famous-swords.json）。出しきれないときに、先に選ぶ */
  famous?: true;
  /** 所蔵先。展示の予定が分からない刀に、次の手がかりとして出す。不明なら省略 */
  holder?: string;
  /** 名前も銘も刀匠も同じ別の刀がある（例：2口ある庖丁正宗）。見分けられるように、所蔵先をいつも出す */
  twin?: true;
  /** smith_name は表示用の名前（流派なら「（流派）」付き） */
  attributions: { smith_id: string; smith_name: string | null; basis: AttributionBasis }[];
  /** 号・別名などの照合用（go、go_reading、aliases、search_readings を正規化したもの）。強調表示する完全一致の判定に使う（D-013） */
  goKeys: string[];
  /**
   * 別名と、その照合用（別名と、その別名のものと分かっている読みを正規化したもの。goKeys にも入っている）。
   * 別名で見つかったときに、どの別名かを示すために使う。名前と表記が違うだけの別名は入れない。ない刀では省略
   */
  aliasNames?: { name: string; keys: string[] }[];
  /** 検索でだけ使う呼び名の照合用と、その説明（D-035）。ない刀では省略 */
  termKeys?: string[];
  nameNote?: string;
  /** その他の照合用（aliases、mei、組み立てた表示名を正規化したもの） */
  keys: string[];
  /** 同順位での並び替え用 */
  sortKey: string;
}

/** 失われた刀・所在の分からない刀・言い伝えの刀（D-069）。検索の答えにだけ使う */
export interface LostIndexEntry {
  id: string;
  name: string;
  reading?: string;
  state: LostSwordState;
  text: string;
  copies?: { text: string; venue_id?: string }[];
  /** 出典（写しの情報の出典も含む）。title は、題名の括弧（（・「・『）より前だけ（「文化庁」「和樂web」など） */
  sources: { url: string; title: string }[];
  /** 出典を最後に確かめた日 */
  checked: string;
  /** 照合用（name、reading、aliases を正規化したもの） */
  keys: string[];
}

/** まとまりの呼び名（「天下五剣」など。D-080） */
export interface GroupIndexEntry {
  id: string;
  name: string;
  text: string;
  swordIds: string[];
  /** 失われた刀など（LostIndexEntry の id）。なければ省略 */
  lostIds?: string[];
  sources: LostIndexEntry["sources"];
  checked: string;
  /** 照合用（name、reading、aliases を正規化したもの） */
  keys: string[];
}

export interface SearchIndex {
  version: typeof SEARCH_INDEX_VERSION;
  smiths: SmithIndexEntry[];
  swords: SwordIndexEntry[];
  lost: LostIndexEntry[];
  groups: GroupIndexEntry[];
  /** 会えるかどうかの判定に使う、開催中・開催予定の展覧会と、すべての館（search-display.ts） */
  display: SearchDisplayData;
}

/** 所蔵先が分からないことを表すデータ上の値。画面には出さない。 */
const HOLDER_UNKNOWN = "不明";

/** 一致の度合い。小さいほど上位。 */
export const MatchLevel = {
  Exact: 0,
  Prefix: 1,
  Partial: 2,
} as const;
export type MatchLevel = (typeof MatchLevel)[keyof typeof MatchLevel];

export interface SmithHit {
  smith: SmithIndexEntry;
  level: MatchLevel;
}

export interface SwordHit {
  sword: SwordIndexEntry;
  level: MatchLevel;
  /** 検索語に一致した刀匠に帰属しているために、この順位になった */
  viaSmith: boolean;
  /** 検索でだけ使う呼び名（D-035）で見つかった。nameNote を添えて表示する */
  viaTerm: boolean;
  /** 名前ではなく別名で見つかったときの、その別名（例：「ひげきり」で見つかった鬼切丸の「髭切」） */
  alias?: string;
}

export interface LostHit {
  lost: LostIndexEntry;
  level: MatchLevel;
}

export interface SearchResult {
  /** 正規化した検索語 */
  query: string;
  /** 号の完全一致で刀剣が1件だけのとき、その刀（swords には含めない） */
  featured: SwordHit | null;
  smiths: SmithHit[];
  swords: SwordHit[];
  /** 刀匠の結果を刀剣の結果より先に出すか（同順位では刀匠が上） */
  smithsFirst: boolean;
  /** 失われた刀など（D-069）のうち、登録済みの刀・刀匠より上の順位で一致したもの。答えとして先頭に出す */
  lostAnswers: LostHit[];
  /** 登録済みの刀・刀匠と同じか、下の順位で一致した、失われた刀など（「藤四郎」など）。名前だけを最後に添える */
  lostOthers: LostHit[];
}

const uniqueNonEmpty = (values: readonly (string | null | undefined)[]): string[] => [
  ...new Set(values.filter((v): v is string => Boolean(v)).map(normalizeForSearch).filter((v) => v.length > 0)),
];

type SmithForIndex = Pick<Smith, "id" | "kind" | "name" | "reading" | "aliases" | "search_readings" | "generation" | "school">;
type SwordForIndex = Pick<Sword, "id" | "go" | "go_reading" | "formal_name" | "aliases" | "search_readings" | "blade_type" | "mei" | "mei_kind" | "attributions" | "holder_text" | "search_terms" | "name_note"> &
  Partial<Pick<Sword, "sources" | "designation">>;

/**
 * 検索用の読み（D-055）が、どの別名の読みなのかを返す。データに書いてあって確かに分かるときだけで、
 * 字の読み方などからは推測しない。分からなければ undefined（検索では見つかるが、別名は示さない）。
 */
function aliasOfReading(sword: SwordForIndex, reading: NonNullable<Sword["search_readings"]>[number]): string | undefined {
  // 1. 読みの根拠の表記に、呼び名も書いてある（例：「大倶利伽羅 おおくりから」）。号の一部と重なるときは、長いほうの呼び名とみる
  const written = [sword.go ?? "", ...sword.aliases]
    .filter((name) => name !== "" && reading.source_text.includes(name))
    .filter((name, _, all) => !all.some((other) => other !== name && other.includes(name)));
  if (written.length > 0) return written.length === 1 ? sword.aliases.find((a) => a === written[0]) : undefined;
  // 2. 同じページの出典の題名に、何の読みかを書いてある（例：「別名「髭切」の読み「ひげきり」」）
  const titles = (sword.sources ?? []).filter((s) => s.url === reading.source_url).map((s) => s.title);
  const noted = sword.aliases.filter((a) => titles.some((t) => t?.includes(`別名「${a}」の読み`)));
  if (noted.length > 0) return noted.length === 1 ? noted[0] : undefined;
  // 3. 呼び名が別名1つしかない（呼び名のない刀の読みには identified_by が付く）
  return !sword.go && !sword.search_terms && !reading.identified_by && sword.aliases.length === 1 ? sword.aliases[0] : undefined;
}

/** 別名ごとの照合用。names は、別名ではない名前（号・銘・表示名）の照合用 */
function aliasNamesOf(sword: SwordForIndex, names: readonly string[]): SwordIndexEntry["aliasNames"] {
  const seen = new Set(names);
  const list = sword.aliases.flatMap((name) => {
    const [key] = uniqueNonEmpty([name]);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    const readings = (sword.search_readings ?? []).filter((r) => aliasOfReading(sword, r) === name).map((r) => r.reading);
    return [{ name, keys: uniqueNonEmpty([name, ...readings]) }];
  });
  return list.length > 0 ? list : undefined;
}

/** 検索結果に出す、短い出典。長い題名は、だれのページかが分かる先頭だけにする。同じページは1つにまとめる */
function shortSources(sources: readonly Source[]): LostIndexEntry["sources"] {
  const byUrl = new Map<string, string>();
  for (const { url, title } of sources) {
    if (!byUrl.has(url)) byUrl.set(url, title?.split(/[（「『]/)[0].trim() || new URL(url).hostname);
  }
  return [...byUrl].map(([url, title]) => ({ url, title }));
}

/** 出典を確かめた日。1つでも古い出典があれば、その日にする（新しく確かめたように見せないため） */
const oldestCheck = (sources: readonly Source[]): string => sources.map((s) => s.retrieved_at).sort()[0];

function lostIndexEntry(lost: LostSword): LostIndexEntry {
  const sources = [...lost.sources, ...(lost.copies ?? []).flatMap((c) => c.sources)];
  return {
    id: lost.id,
    name: lost.name,
    ...(lost.reading ? { reading: lost.reading } : {}),
    state: lost.state,
    text: lost.text,
    ...(lost.copies ? { copies: lost.copies.map(({ text, venue_id }) => ({ text, ...(venue_id ? { venue_id } : {}) })) } : {}),
    sources: shortSources(sources),
    checked: oldestCheck(sources),
    keys: uniqueNonEmpty([lost.name, lost.reading, ...lost.aliases]),
  };
}

function groupIndexEntry(group: SwordGroup): GroupIndexEntry {
  return {
    id: group.id,
    name: group.name,
    text: group.text,
    swordIds: group.sword_ids,
    ...(group.lost_sword_ids ? { lostIds: group.lost_sword_ids } : {}),
    sources: shortSources(group.sources),
    checked: oldestCheck(group.sources),
    keys: uniqueNonEmpty([group.name, group.reading, ...group.aliases]),
  };
}

export function buildSearchIndex(
  swords: readonly SwordForIndex[],
  smiths: readonly SmithForIndex[],
  display: SearchDisplayData = NO_DISPLAY_DATA,
  lostSwords: readonly LostSword[] = [],
  groups: readonly SwordGroup[] = [],
  famousIds: readonly string[] = [],
): SearchIndex {
  const famous = new Set(famousIds);
  const smithNameById = new Map(smiths.map((s) => [s.id, smithDisplayName(s)]));
  // 号がない刀は、目録と同じく銘の先頭だけを見出しにする（銘の全文は照合にだけ使う）
  const looks = swords.map((sw) => {
    const name = catalogSwordName(sw, smiths);
    // 刀匠は名前で比べる（同じ名前の別の刀匠〔古備前と古青江の正恒など〕は、画面では見分けられないため）
    const by = sw.attributions.map((a) => [smithNameById.get(a.smith_id), a.basis]);
    return { ...name, key: JSON.stringify([name.heading, name.subtitle, by]) };
  });
  const lookCount = new Map<string, number>();
  for (const { key } of looks) lookCount.set(key, (lookCount.get(key) ?? 0) + 1);
  return {
    version: SEARCH_INDEX_VERSION,
    smiths: smiths.map((s) => ({
      id: s.id,
      ...(s.kind === "school" ? { kind: "school" as const } : {}),
      name: s.name,
      reading: s.reading,
      ...(s.generation ? { generation: s.generation } : {}),
      ...(s.school ? { school: s.school } : {}),
      keys: uniqueNonEmpty([s.name, s.reading, ...s.aliases, ...(s.search_readings ?? []).map((r) => r.reading), s.school]),
    })),
    swords: swords.map((sw, i) => {
      const name = swordDisplayName(sw, smiths);
      const { heading, subtitle, key: look } = looks[i];
      const holder = sw.holder_text.trim();
      const names = [sw.mei === MEI_UNKNOWN ? "" : sw.mei, name.heading, bladeAndMei(sw)];
      const aliasNames = aliasNamesOf(sw, uniqueNonEmpty([sw.go, sw.go_reading, ...names]));
      return {
        id: sw.id,
        heading,
        subtitle,
        type: sw.blade_type,
        ...(sw.designation && sw.designation !== "未指定" && sw.designation !== "不明" ? { designation: sw.designation } : {}),
        ...(famous.has(sw.id) ? { famous: true as const } : {}),
        ...(holder && holder !== HOLDER_UNKNOWN ? { holder } : {}),
        ...((lookCount.get(look) ?? 0) > 1 ? { twin: true as const } : {}),
        attributions: sw.attributions.map((a) => ({
          smith_id: a.smith_id,
          smith_name: smithNameById.get(a.smith_id) ?? null,
          basis: a.basis,
        })),
        goKeys: uniqueNonEmpty([sw.go, sw.go_reading, sw.formal_name, ...sw.aliases, ...(sw.search_readings ?? []).map((r) => r.reading)]),
        ...(aliasNames ? { aliasNames } : {}),
        ...(sw.search_terms ? { termKeys: uniqueNonEmpty(sw.search_terms) } : {}),
        ...(sw.name_note ? { nameNote: sw.name_note } : {}),
        keys: uniqueNonEmpty([...sw.aliases, ...names]),
        sortKey: normalizeForSearch(sw.go_reading ?? name.heading),
      };
    }),
    lost: lostSwords.map(lostIndexEntry),
    groups: groups.map(groupIndexEntry),
    display,
  };
}

function matchLevel(keys: readonly string[], query: string): MatchLevel | null {
  let best: MatchLevel | null = null;
  for (const key of keys) {
    let level: MatchLevel | null = null;
    if (key === query) level = MatchLevel.Exact;
    else if (key.startsWith(query)) level = MatchLevel.Prefix;
    else if (key.includes(query)) level = MatchLevel.Partial;
    if (level !== null && (best === null || level < best)) best = level;
    if (best === MatchLevel.Exact) break;
  }
  return best;
}

/**
 * 見つかった理由が別名のときに、その別名を返す。
 * 名前（号・銘とその読み）でも同じ順位で見つかるときと、別名より上の順位で見つかる理由がほかにあるときは返さない。
 */
function matchedAlias(sword: SwordIndexEntry, query: string, level: MatchLevel): string | undefined {
  const hit = sword.aliasNames?.find((a) => matchLevel(a.keys, query) === level);
  if (!hit) return undefined;
  const aliasKeys = new Set(sword.aliasNames?.flatMap((a) => a.keys));
  const byName = matchLevel([...sword.goKeys, ...sword.keys].filter((key) => !aliasKeys.has(key)), query);
  return byName === level ? undefined : hit.name;
}

const basisRank: Record<AttributionBasis, number> = { 在銘: 0, 極め: 1, 伝: 2 };

const compareStrings = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * 検索する（data-model.md §10.3）。
 * - 順位は 完全一致 ＞ 前方一致 ＞ 部分一致。
 * - 刀匠に一致したときは、その刀匠に帰属する刀剣も、刀匠と同じ順位で結果に入れる。
 *   同じ順位の中では、一致した刀匠に帰属する刀剣を先に、在銘 ＞ 極め ＞ 伝 の順に並べる。
 * - 号または別名（それぞれの読みを含む）の完全一致で刀剣が1件だけのときは、その刀を featured にする（D-013）。
 *   検索でだけ使う呼び名（D-035）の完全一致も同じ扱いにし、viaTerm で区別する。
 *   ただし、刀匠名にも完全一致するとき（「堀川国広」）は、どの1口を探しているか決められないので featured にせず、刀剣の先頭に置く（D-070）。
 */
export function searchIndex(index: SearchIndex, rawQuery: string): SearchResult {
  const query = normalizeForSearch(rawQuery);
  if (query.length === 0) {
    return { query, featured: null, smiths: [], swords: [], smithsFirst: true, lostAnswers: [], lostOthers: [] };
  }

  const smithHits: SmithHit[] = [];
  const smithLevelById = new Map<string, MatchLevel>();
  for (const smith of index.smiths) {
    const level = matchLevel(smith.keys, query);
    if (level === null) continue;
    smithHits.push({ smith, level });
    smithLevelById.set(smith.id, level);
  }
  smithHits.sort((a, b) => a.level - b.level || compareStrings(a.smith.reading, b.smith.reading));

  type Ranked = SwordHit & { basis: number; goExact: boolean };
  const ranked: Ranked[] = [];
  for (const sword of index.swords) {
    const direct = matchLevel([...sword.goKeys, ...sword.keys], query);
    const term = matchLevel(sword.termKeys ?? [], query);
    let via: MatchLevel | null = null;
    let basis = Number.POSITIVE_INFINITY;
    for (const a of sword.attributions) {
      const level = smithLevelById.get(a.smith_id);
      if (level === undefined) continue;
      if (via === null || level < via) {
        via = level;
        basis = basisRank[a.basis];
      } else if (level === via) {
        basis = Math.min(basis, basisRank[a.basis]);
      }
    }
    if (direct === null && via === null && term === null) continue;
    const others = Math.min(direct ?? Number.POSITIVE_INFINITY, via ?? Number.POSITIVE_INFINITY);
    const level = Math.min(others, term ?? Number.POSITIVE_INFINITY) as MatchLevel;
    // 号・銘・刀匠名でも同じ順位で見つかるなら、呼び名の説明は出さない
    const viaTerm = term !== null && term < others;
    const viaSmith = via !== null && via === level;
    // 刀匠名でも同じ順位で見つかるなら、刀匠を示すので、別名は出さない
    const alias = viaSmith || viaTerm ? undefined : matchedAlias(sword, query, level);
    ranked.push({
      sword,
      level,
      viaSmith,
      viaTerm,
      ...(alias ? { alias } : {}),
      basis: viaSmith ? basis : Number.POSITIVE_INFINITY,
      goExact: sword.goKeys.includes(query) || (sword.termKeys?.includes(query) ?? false),
    });
  }
  ranked.sort(
    (a, b) =>
      a.level - b.level ||
      Number(b.goExact) - Number(a.goExact) ||
      Number(b.viaSmith) - Number(a.viaSmith) ||
      a.basis - b.basis ||
      compareStrings(a.sword.sortKey, b.sword.sortKey),
  );

  const goExact = ranked.filter((r) => r.goExact);
  const smithExact = smithHits[0]?.level === MatchLevel.Exact;
  const featuredRanked = goExact.length === 1 && !smithExact ? goExact[0] : null;
  const toHit = ({ sword, level, viaSmith, viaTerm, alias }: Ranked): SwordHit => ({ sword, level, viaSmith, viaTerm, ...(alias ? { alias } : {}) });
  const featured = featuredRanked ? toHit(featuredRanked) : null;
  const swordHits = ranked.filter((r) => r !== featuredRanked).map(toHit);

  const bestSmith = smithHits[0]?.level ?? Number.POSITIVE_INFINITY;
  const bestSword = Math.min(featured?.level ?? Number.POSITIVE_INFINITY, swordHits[0]?.level ?? Number.POSITIVE_INFINITY);

  const lostHits = index.lost
    .map((lost) => ({ lost, level: matchLevel(lost.keys, query) }))
    .filter((h): h is LostHit => h.level !== null)
    .sort((a, b) => a.level - b.level || compareStrings(a.lost.reading ?? a.lost.name, b.lost.reading ?? b.lost.name));
  const isAnswer = (h: LostHit) => h.level < Math.min(bestSmith, bestSword);

  return {
    query,
    featured,
    smiths: smithHits,
    swords: swordHits,
    smithsFirst: bestSmith <= bestSword,
    lostAnswers: lostHits.filter(isAnswer),
    lostOthers: lostHits.filter((h) => !isAnswer(h)),
  };
}

export interface VenueMatch {
  /** 名前（短い名前を含む）が完全一致した館。なければ、1館だけに一部一致した館。会える刀も出す */
  venue: SearchVenue | null;
  /** 一部一致した館が2館以上あるとき（「国立博物館」など）。名前だけを並べる */
  others: SearchVenue[];
  exact: boolean;
}

/**
 * 館の名前の一部だけで当てるときに要る、検索語の長さ。
 * 短い語は、関係のない館に当たってしまうため（「山城」で「福山城博物館」、「せん」で「センター」）。
 */
const VENUE_PREFIX_MIN_LENGTH = 2;
const VENUE_PARTIAL_MIN_LENGTH = 3;

/** 館の名前で探す（data-model.md §10.6）。どの館にも当たらなければ null */
export function matchVenues(venues: readonly SearchVenue[], rawQuery: string): VenueMatch | null {
  const query = normalizeForSearch(rawQuery);
  if (query.length === 0) return null;
  const hits = venues
    .map((venue) => ({ venue, level: matchLevel(uniqueNonEmpty([venue.name, venue.short_name]), query) }))
    .filter((h): h is { venue: SearchVenue; level: MatchLevel } => h.level !== null)
    .sort((a, b) => a.level - b.level);
  const exact = hits.filter((h) => h.level === MatchLevel.Exact);
  if (exact.length === 1) return { venue: exact[0].venue, others: [], exact: true };
  const partial = hits
    .filter((h) => query.length >= (h.level === MatchLevel.Partial ? VENUE_PARTIAL_MIN_LENGTH : VENUE_PREFIX_MIN_LENGTH))
    .map((h) => h.venue);
  if (partial.length === 0) return null;
  return partial.length === 1 ? { venue: partial[0], others: [], exact: false } : { venue: null, others: partial, exact: false };
}

/** 近い名前の候補を出す数 */
export const MAX_SUGGESTIONS = 3;

/** 同じ音の書き分け（ず・づ、じ・ぢ、お・を、とう・とお）をそろえる。打ちまちがいが多いため */
const foldKana = (text: string): string =>
  text
    .replace(/づ/g, "ず")
    .replace(/ぢ/g, "じ")
    .replace(/を/g, "お")
    .replace(/([おこそとのほもよろごぞどぼぽょ])お/g, "$1う");

/**
 * 近いとみなす、ちがいの字数。短い語は、1字ちがうと別の名前になるので出さない。
 * 2字のちがいは10字から。8字で認めると「ひらのとうしろう」に、別の刀の信濃藤四郎を出してしまう。
 */
function allowedDistance(length: number): number {
  if (length < 4) return 0;
  return length < 10 ? 1 : 2;
}

/**
 * 検索語と名前の、ちがいの字数（入れ替え・抜け・余り・隣どうしの逆転を、それぞれ1字と数える）。
 * whole は名前の全体と、head は名前の先頭の部分（「みかずき」と「三日月宗近」の読みのはじめ）と比べたもの。
 */
function nameDistance(a: string, b: string): { whole: number; head: number } {
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    [before, prev] = [prev, row];
  }
  return { whole: prev[b.length], head: Math.min(...prev) };
}

/** 候補に出す名前と、その照合用。name は、そのまま検索語にすると見つかるもの。owner は、どの刀・刀匠・館・失われた刀の名前か */
function* suggestibleNames(index: SearchIndex): Generator<{ owner: object; name: string; key: string }> {
  for (const sword of index.swords) {
    const aliasKeys = new Set<string>();
    for (const alias of sword.aliasNames ?? []) {
      for (const key of alias.keys) {
        aliasKeys.add(key);
        yield { owner: sword, name: alias.name, key };
      }
    }
    // 号のない刀は、見出しが「種別＋銘」なので、照合に使った呼び名をそのまま出す
    for (const key of sword.goKeys) if (!aliasKeys.has(key)) yield { owner: sword, name: sword.subtitle ? sword.heading : key, key };
    for (const key of sword.termKeys ?? []) yield { owner: sword, name: key, key };
  }
  for (const smith of index.smiths) {
    const names = new Set([smith.name, smith.reading].map(normalizeForSearch));
    for (const key of smith.keys) yield { owner: smith, name: names.has(key) ? smith.name : key, key };
  }
  for (const lost of index.lost) for (const key of lost.keys) yield { owner: lost, name: lost.name, key };
  for (const venue of index.display.venues) yield { owner: venue, name: venue.name, key: normalizeForSearch(venue.name) };
}

/**
 * 何も見つからなかったときの、近い名前の候補（data-model.md §10.7）。近い順に3件まで。遠いものは出さない。
 * 長い名前の途中まで（「みかずき」）でも近ければ出す。
 */
export function suggestNames(index: SearchIndex, rawQuery: string): string[] {
  const query = foldKana(normalizeForSearch(rawQuery));
  if (query.length < 2) return [];
  const limit = allowedDistance(query.length);
  // 1つの刀・刀匠・館からは、いちばん近い名前だけを出す
  const best = new Map<object, { name: string; score: number }>();
  for (const { owner, name, key: rawKey } of suggestibleNames(index)) {
    const key = foldKana(rawKey);
    if (key.length < query.length - limit) continue;
    const { whole, head } = nameDistance(query, key);
    if (Math.min(whole, head) > limit) continue;
    // 同じ字数のちがいなら、名前の全体が近いものを先にする
    const score = Math.min(whole, head + 0.5);
    if (score < (best.get(owner)?.score ?? Number.POSITIVE_INFINITY)) best.set(owner, { name, score });
  }
  const sorted = [...best.values()].sort((a, b) => a.score - b.score || a.name.length - b.name.length || compareStrings(a.name, b.name));
  return [...new Set(sorted.map((c) => c.name))].slice(0, MAX_SUGGESTIONS);
}

/** 刀剣の結果に添える、帰属の区別付きの刀匠名（例：「正宗（在銘）」「正宗（極め）」「安綱（伝）」）。 */
export function attributionLabels(sword: SwordIndexEntry): string[] {
  return sword.attributions.map((a) => `${a.smith_name ?? a.smith_id}（${a.basis}）`);
}
