// 月・地方・指定・まとまりの呼び名で探す、2語以上で絞り込む（data-model.md §10.9、D-080）。
// 名前での検索（search.ts）は変えず、ここでは検索語を条件に分けて、当てはまる刀と会えるかどうかの1行を作る。
import { monthRange, type IsoDate, type YearMonth } from "./date";
import { normalizeForSearch } from "./normalize";
import { matchArea, matchPrefecture, type SearchArea } from "./regions";
import type { BladeType, Designation } from "./schema";
import { matchVenues, searchIndex, type GroupIndexEntry, type LostHit, type SearchIndex, type SearchResult, type SwordHit, type SwordIndexEntry } from "./search";
import { announcedInMonth, displayInMonth, displayLine, type SearchDisplayData, type SearchVenue, type SwordDisplayLine } from "./search-display";
import { swordStatus, type SwordStatus } from "./status";
import { compareStatus } from "./sword-filter";

/** 検索語の「1月」「2027年3月」。年がなければ、今日を含む、いちばん近いその月にする。月でなければ null */
export function matchMonth(rawQuery: string, today: IsoDate): (YearMonth & { yearGiven: boolean }) | null {
  const m = normalizeForSearch(rawQuery).match(/^(?:(\d{4})年)?(\d{1,2})(?:月|がつ)$/);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  const [thisYear, thisMonth] = today.split("-").map(Number);
  return { year: m[1] ? Number(m[1]) : thisYear + (month < thisMonth ? 1 : 0), month, yearGiven: Boolean(m[1]) };
}

/** 見出しに出す月。年を書いて探したときと、半年より先の月には、年を付ける（「3月」が来年の3月だと分かるように） */
function monthLabel({ year, month, yearGiven }: YearMonth & { yearGiven: boolean }, today: IsoDate): string {
  const [thisYear, thisMonth] = today.split("-").map(Number);
  const ahead = (year - thisYear) * 12 + month - thisMonth;
  return `${yearGiven || ahead > 6 ? `${year}年` : ""}${month}月`;
}

/** 入力例に出す月。月末が近ければ、次の月にする */
export function exampleMonth(today: IsoDate): string {
  const [, month, day] = today.split("-").map(Number);
  return `${day > 20 ? (month % 12) + 1 : month}月`;
}

const byKey = <T>(entries: readonly (readonly [T, readonly string[]])[]) =>
  new Map(entries.flatMap(([value, words]) => words.map((w) => [normalizeForSearch(w), value] as const)));

const DESIGNATIONS = byKey<Designation>([
  ["国宝", ["国宝", "こくほう"]],
  ["重要文化財", ["重要文化財", "重文", "じゅうようぶんかざい", "じゅうぶん"]],
  ["重要美術品", ["重要美術品", "重美", "じゅうようびじゅつひん"]],
  ["御物", ["御物", "ぎょぶつ"]],
]);

/** 検索語が指定の名前（「国宝」「重文」）なら、その指定 */
export const matchDesignation = (query: string): Designation | undefined => DESIGNATIONS.get(normalizeForSearch(query));

/** 種別。2語以上のときだけ、絞り込みに使う（1語のときは、これまでどおり名前として探す） */
const BLADE_TYPES = byKey<BladeType>([
  ["太刀", ["太刀", "たち"]],
  ["刀", ["刀", "打刀", "かたな", "うちがたな"]],
  ["脇指", ["脇差", "わきざし"]],
  ["短刀", ["短刀", "たんとう"]],
  ["大太刀", ["大太刀", "おおたち"]],
  ["薙刀", ["薙刀", "なぎなた"]],
  ["槍", ["槍", "鎗", "やり"]],
  ["剣", ["剣"]],
]);
/** 登録は「脇指」だが、いま広く使われる「脇差」で見出しに出す */
const typeLabel = (type: BladeType): string => (type === "脇指" ? "脇差" : type);

/** まとまりの呼び名（「天下五剣」）。partial なら、途中まで（「天下五」「三名槍」）でも、1つに決まれば返す */
export function matchGroup(groups: readonly GroupIndexEntry[], rawQuery: string, partial = false): GroupIndexEntry | undefined {
  const query = normalizeForSearch(rawQuery);
  if (query === "") return undefined;
  const exact = groups.find((g) => g.keys.includes(query));
  if (exact || !partial || query.length < 2) return exact;
  const hits = groups.filter((g) => g.keys.some((key) => key.includes(query)));
  return hits.length === 1 ? hits[0] : undefined;
}

type Condition =
  | { kind: "month"; label: string; month: YearMonth }
  | { kind: "place"; label: string; venues: SearchVenue[]; area?: SearchArea }
  | { kind: "venue"; label: string; venues: SearchVenue[] }
  | { kind: "designation"; label: string; value: Designation }
  | { kind: "type"; label: string; value: BladeType }
  | { kind: "group"; label: string; group: GroupIndexEntry }
  | { kind: "name"; label: string; hits: SwordHit[]; featured: SwordHit | null; lost: LostHit[] };

type OfKind<K extends Condition["kind"]> = Extract<Condition, { kind: K }>;

const allHits = (r: SearchResult): SwordHit[] => [...(r.featured ? [r.featured] : []), ...r.swords];

/** 1語を条件にする。何にも当たらなければ null。venueFirst なら、館の名前の一部（「米沢」）を、刀・刀匠の名前より先に見る */
function toCondition(index: SearchIndex, word: string, today: IsoDate, venueFirst = false): Condition | null {
  const { venues } = index.display;
  const month = matchMonth(word, today);
  if (month) return { kind: "month", label: monthLabel(month, today), month };
  const designation = matchDesignation(word);
  if (designation) return { kind: "designation", label: designation, value: designation };
  const type = BLADE_TYPES.get(normalizeForSearch(word));
  if (type) return { kind: "type", label: typeLabel(type), value: type };
  const group = matchGroup(index.groups, word);
  if (group) return { kind: "group", label: group.name, group };
  const prefecture = matchPrefecture(word);
  if (prefecture) return { kind: "place", label: prefecture.name, venues: venues.filter((v) => v.prefecture === prefecture.name) };
  const area = matchArea(word);
  if (area) return { kind: "place", label: area.name, venues: venues.filter((v) => area.prefectures.includes(v.prefecture)), area };
  const venue = matchVenues(venues, word);
  const venueCondition: Condition | null = venue && { kind: "venue", label: venue.venue?.name ?? word, venues: venue.venue ? [venue.venue] : venue.others };
  if (venueCondition && (venue?.exact || venueFirst)) return venueCondition;

  const result = searchIndex(index, word);
  const hits = allHits(result);
  if (hits.length > 0 || result.lostAnswers.length > 0) {
    return { kind: "name", label: word, hits, featured: result.featured, lost: result.lostAnswers };
  }
  return venueCondition;
}

/** 空白で分ける。続けて書くと、刀・刀匠・館の名前などにちょうど一致する語（「福岡 一文字」「2027年 1月」）は、1語にまとめる */
function splitWords(index: SearchIndex, rawQuery: string, today: IsoDate): string[] {
  const parts = rawQuery.normalize("NFKC").trim().split(/\s+/).filter(Boolean);
  const names = new Set([...index.swords.flatMap((s) => [...s.goKeys, ...(s.termKeys ?? [])]), ...index.smiths.flatMap((s) => s.keys), ...index.lost.flatMap((l) => l.keys)]);
  const isOne = (joined: string) =>
    names.has(normalizeForSearch(joined)) || matchMonth(joined, today) !== null || matchGroup(index.groups, joined) !== undefined || matchVenues(index.display.venues, joined)?.exact === true;
  const words: string[] = [];
  for (let i = 0; i < parts.length; ) {
    let end = parts.length;
    while (end > i + 1 && !isOne(parts.slice(i, end).join(""))) end--;
    words.push(parts.slice(i, end).join(""));
    i = end;
  }
  return words;
}

export interface WordsResult {
  /** 見出し（「京都府で1月に会える刀」「国宝・短刀」） */
  title: string;
  swords: { hit: SwordHit; line: SwordDisplayLine }[];
  /** 失われた刀など（「蛍丸 1月」の蛍丸） */
  lost: LostHit[];
  /** 見出しに書いてある場所。刀の行では繰り返さない */
  place?: "prefecture" | "venue";
  /** 地方の呼び名と、含めた県 */
  areas: SearchArea[];
  /** 過ぎた月（「2026年3月」）で探した */
  past: boolean;
  /** 月で探したときに、展示日が分からないため入れなかった刀の数 */
  unconfirmed: number;
}

/** 当てはまるものに絞る。同じ種類の条件どうしで両立しないとき（「京都 大阪」「1月 2月」）は、どれかに当てはまるものにする */
function narrow<T>(sets: readonly (readonly T[])[]): T[] {
  const [first = [], ...rest] = sets;
  const all = first.filter((item) => rest.every((set) => set.includes(item)));
  return all.length > 0 ? all : [...new Set(sets.flat())];
}

/** 所蔵先（「○○神社（△△館に寄託）」なども含む）が、その館か */
function heldAt(sword: SwordIndexEntry, venues: readonly SearchVenue[]): boolean {
  const holder = normalizeForSearch(sword.holder ?? "");
  if (holder.length < 3) return false;
  return venues.some((v) => [v.name, v.short_name ?? v.name].map(normalizeForSearch).some((name) => holder.includes(name) || name.startsWith(holder)));
}

const plainHit = (sword: SwordIndexEntry): SwordHit => ({ sword, level: 0, viaSmith: false, viaTerm: false });
const compareKeys = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function evaluate(index: SearchIndex, conditions: readonly Condition[], today: IsoDate): WordsResult {
  const of = <K extends Condition["kind"]>(kind: K) => conditions.filter((c): c is OfKind<K> => c.kind === kind);
  const [months, places, venues, designations, types, groups, names] = [of("month"), of("place"), of("venue"), of("designation"), of("type"), of("group"), of("name")];

  // 1. 名前・まとまり・種別・指定で絞る
  const idsOf = (hits: readonly SwordHit[]) => hits.map((h) => h.sword.id);
  const sharedIds = names.length > 0 ? names.map((n) => new Set(idsOf(n.hits))).reduce((a, b) => new Set([...a].filter((id) => b.has(id)))) : null;
  // どの刀も両方の名前には当てはまらないとき（「膝丸 髭切」）は、それぞれの刀を、書いた順に並べる
  const eachName = names.length > 1 && sharedIds?.size === 0;
  const nameHits = eachName ? names.flatMap((n) => (n.featured ? [n.featured] : n.hits)) : (names[0]?.hits ?? []).filter((h) => sharedIds?.has(h.sword.id));
  const hits = [...new Map((names.length > 0 ? nameHits : index.swords.map(plainHit)).map((h) => [h.sword.id, h])).values()].filter(
    ({ sword }) =>
      (groups.length === 0 || groups.some((g) => g.group.swordIds.includes(sword.id))) &&
      (types.length === 0 || types.some((t) => t.value === sword.type)) &&
      (designations.length === 0 || designations.some((d) => d.value === sword.designation)),
  );

  // 2. 場所と月で絞り、会えるかどうかの1行を付ける。判定には、その場所の展覧会だけを使う
  const sites = [...(places.length > 0 ? [narrow(places.map((p) => p.venues))] : []), ...(venues.length > 0 ? [narrow(venues.map((v) => v.venues))] : [])];
  const siteIds = sites.length > 0 ? new Set((sites.length === 1 ? sites[0] : sites[0].filter((v) => sites[1].includes(v))).map((v) => v.id)) : null;
  const local: SearchDisplayData = siteIds ? { ...index.display, exhibitions: index.display.exhibitions.filter((ex) => siteIds.has(ex.venue_id)) } : index.display;
  // 館の名前だけで場所を決めたとき（「正宗 徳川美術館」）は、展示の予定がない所蔵の刀も出す
  const withHeld = venues.length > 0 && places.length === 0 && months.length === 0;

  const find = (sword: SwordIndexEntry): { status: SwordStatus; line: SwordDisplayLine } | null => {
    if (months.length > 0) {
      const found = months.flatMap(({ month }) => displayInMonth(sword.id, local, month, today) ?? []);
      return found.sort((a, b) => compareStatus(a.status, b.status))[0] ?? null;
    }
    const status = swordStatus(sword.id, local.exhibitions, today);
    if (status.kind !== "none" || !siteIds) return { status, line: displayLine(status, local) };
    if (!withHeld || !heldAt(sword, venues.flatMap((v) => v.venues))) return null;
    const elsewhere = swordStatus(sword.id, index.display.exhibitions, today);
    return { status: elsewhere, line: displayLine(elsewhere, index.display) };
  };
  const found = hits.flatMap((hit) => {
    const r = find(hit.sword);
    return r ? [{ hit, ...r }] : [];
  });
  // 月で探したときは、いつでも会える常設展示を最後にする（D-062 と同じ考え方）
  const last = (s: SwordStatus) => Number(months.length > 0 && s.kind === "on_display" && s.permanent === true);
  if (!eachName) {
    found.sort((a, b) => last(a.status) - last(b.status) || compareStatus(a.status, b.status) || compareKeys(a.hit.sword.sortKey, b.hit.sword.sortKey));
  }
  const shown = new Set(found.map((f) => f.hit.sword.id));
  const unconfirmed = hits.filter(({ sword }) => !shown.has(sword.id) && months.some(({ month }) => announcedInMonth(sword.id, local, month, today))).length;

  // 3. 見出し
  const labels = (list: readonly Condition[]) => [...new Set(list.map((c) => c.label))].join("・");
  const isVisit = (c: Condition) => c.kind === "month" || c.kind === "place" || c.kind === "venue";
  const what = labels(conditions.filter((c) => !isVisit(c)));
  const where = labels([...places, ...venues]);
  const visit = `${where && `${where}で`}${months.length > 0 ? `${labels(months)}に` : ""}会える刀`;
  const title = withHeld ? [where, what].filter(Boolean).join("・") : months.length > 0 || places.length > 0 ? [visit, what].filter(Boolean).join("：") : what;

  const oneVenue = venues.length === 1 && venues[0].venues.length === 1 && !withHeld;
  const onePrefecture = places.length === 1 && !places[0].area;
  return {
    title,
    swords: found.map(({ hit, line }) => ({ hit, line })),
    lost: [...new Map(names.flatMap((n) => n.lost).map((l) => [l.lost.id, l])).values()],
    ...(oneVenue ? { place: "venue" as const } : onePrefecture ? { place: "prefecture" as const } : {}),
    areas: places.flatMap((p) => p.area ?? []),
    past: months.length > 0 && months.every(({ month }) => monthRange(month).end < today),
    unconfirmed,
  };
}

export interface OneWordResult extends WordsResult {
  kind: "month" | "designation";
  /** 目録の絞り込み（国宝・重要文化財）に入る指定か */
  catalog: boolean;
}

/** 1語の月か指定（「1月」「国宝」）で探した結果。どちらでもなければ null */
export function searchOneWord(index: SearchIndex, rawQuery: string, today: IsoDate): OneWordResult | null {
  const condition = matchMonth(rawQuery, today) || matchDesignation(rawQuery) ? toCondition(index, rawQuery, today) : null;
  if (condition?.kind !== "month" && condition?.kind !== "designation") return null;
  const catalog = condition.kind === "designation" && (condition.value === "国宝" || condition.value === "重要文化財");
  return { kind: condition.kind, catalog, ...evaluate(index, [condition], today) };
}

export interface WordsMatch extends WordsResult {
  /** 種別・指定・月・場所など、名前ではない語がある */
  hasFilter: boolean;
  empty: boolean;
}

/**
 * 空白で区切った2語以上で絞り込む。1語でも何にも当たらない語があれば null。
 * 空白を除いた全体が名前などに一致するときは、呼び出す側で、そちらを先に使う。
 */
export function searchWords(index: SearchIndex, rawQuery: string, today: IsoDate): WordsMatch | null {
  const words = splitWords(index, rawQuery, today);
  if (words.length < 2) return null;
  const run = (venueFirst: boolean): WordsMatch | null => {
    const conditions = words.map((word) => toCondition(index, word, today, venueFirst));
    if (!conditions.every((c) => c !== null)) return null;
    const result = evaluate(index, conditions, today);
    return {
      ...result,
      hasFilter: conditions.some((c) => c.kind !== "name"),
      empty: result.swords.length === 0 && result.lost.length === 0 && result.unconfirmed === 0,
    };
  };
  const result = run(false);
  if (!result || result.swords.length > 0 || result.lost.length > 0) return result;
  // 名前としては当てはまる刀がなければ、館の名前の一部として探し直す（「米沢 1月」）
  const byVenue = run(true);
  return byVenue && (byVenue.swords.length > 0 || byVenue.unconfirmed > result.unconfirmed) ? byVenue : result;
}

/**
 * 出しきれないときに、出す刀を選ぶ。会える刀・予定のある刀が先で、その中では有名な刀を先に選ぶ（D-054 と同じ考え方）。
 * 並びは、選んだあとも、渡された順のまま
 */
export function pickShown<T extends { sword: SwordIndexEntry; line: SwordDisplayLine }>(rows: readonly T[], limit: number): T[] {
  if (rows.length <= limit) return [...rows];
  const rank = ({ sword, line }: T) => (line.kind === "none" ? 2 : 0) + (sword.famous ? 0 : 1);
  const chosen = new Set([...rows].sort((a, b) => rank(a) - rank(b)).slice(0, limit));
  return rows.filter((row) => chosen.has(row));
}

/** まとまりの呼び名に入る刀と、失われた刀など。データに書いた順 */
export function groupMembers(index: SearchIndex, group: GroupIndexEntry, today: IsoDate) {
  const swordById = new Map(index.swords.map((s) => [s.id, s]));
  return {
    swords: group.swordIds.flatMap((id) => {
      const sword = swordById.get(id);
      return sword ? [{ hit: plainHit(sword), line: displayLine(swordStatus(id, index.display.exhibitions, today), index.display) }] : [];
    }),
    lost: (group.lostIds ?? []).flatMap((id) => index.lost.filter((l) => l.id === id)),
  };
}
