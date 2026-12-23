// 共通部品（src/components/ui/）で使う、表示用の小さな関数。
import { formatDateRange, formatFullDate, formatMonthDayJa, type IsoDate } from "./date";
import type { Confidence, Designation, Source, Sword } from "./schema";

/** 目録の番号。01、02 … のように2桁にそろえる（index は 0 から） */
export function catalogNumber(index: number): string {
  return String(index + 1).padStart(2, "0");
}

/** 館名に都道府県名を添える。「徳川美術館（愛知県）」。都道府県が分からなければ館名だけ */
export function venueWithPrefecture(name: string, prefecture?: string): string {
  return prefecture ? `${name}（${prefecture}）` : name;
}

/** 指定の印を出すか。「未指定」「不明」は出さない */
export function hasDesignationMark(designation: Designation | null | undefined): designation is Designation {
  return Boolean(designation) && designation !== "未指定" && designation !== "不明";
}

/** ボタンの中に入れる、短い期間。今日と同じ年は書かず、終わりの年は始まりと違うときだけ書く。「10月20日〜12月27日」「2027年1月5日〜2月28日」 */
export function shortDateRange(start: IsoDate, end: IsoDate | null, today: IsoDate): string {
  const sameYear = (a: IsoDate, b: IsoDate) => a.slice(0, 4) === b.slice(0, 4);
  return formatDateRange(start, end, (date) => (sameYear(date, date === start ? today : start) ? formatMonthDayJa(date) : formatFullDate(date)));
}

/** 出典の取得日のうち、いちばん新しい日 */
export function latestRetrievedAt(sources: readonly Pick<Source, "retrieved_at">[]): string | undefined {
  return sources.reduce<string | undefined>((latest, s) => (!latest || s.retrieved_at > latest ? s.retrieved_at : latest), undefined);
}

/** 作品データの銘の欄。銘の種類が「銘」以外（金象嵌銘・朱銘など）なら前に付ける */
export function meiText(sword: Pick<Sword, "mei" | "mei_kind">): string {
  const kind = sword.mei_kind?.trim();
  return kind && kind !== "銘" && kind !== sword.mei ? `${kind} ${sword.mei}` : sword.mei;
}

/** 旧データから機械的に移した出典に付けた、仮の題名の先頭（docs/migration-notes.md）。「旧データ（src/data）に記載のURL…」と「旧データ（legacy/src/data/swords.ts の …）で…」の両方に当てはまる。 */
export const LEGACY_SOURCE_TITLE_PREFIX = "旧データ（";

/**
 * 旧データ由来で、内容を確認していない出典かどうか。
 * この出典は画面に出さない（題名が作業用の文言で、リンク先の内容も確認できていないため）。
 * データには残し、公式ページで確認できたものから、題名を付け直して表示に戻す。
 */
export function isLegacyPlaceholderSource(source: Pick<Source, "title">): boolean {
  return source.title?.startsWith(LEGACY_SOURCE_TITLE_PREFIX) ?? false;
}

/**
 * 同じ出典（URLと名前が同じもの）を1つにまとめる。自動収集では、引用ごとに同じページが何度も入るため。
 * 取得日は新しいほうを残す。
 */
export function uniqueSources<T extends Pick<Source, "url" | "title" | "retrieved_at">>(sources: readonly T[]): T[] {
  const byKey = new Map<string, T>();
  for (const s of sources) {
    const key = `${s.url}\u0000${s.title ?? ""}`;
    const prev = byKey.get(key);
    if (!prev || s.retrieved_at > prev.retrieved_at) byKey.set(key, s);
  }
  return [...byKey.values()];
}

/** 出典の欄に出す出典（仮の URL を除き、同じものを1つにまとめる） */
export function listedSources<T extends Pick<Source, "url" | "title" | "retrieved_at">>(sources: readonly T[]): T[] {
  return uniqueSources(sources.filter((s) => !isLegacyPlaceholderSource(s)));
}

/** 読み物の根拠（D-051）が、出典の欄の何番目か。1から数え、小さい順に返す。 */
export function sourceNumbers(sources: readonly Pick<Source, "url" | "title" | "retrieved_at">[], urls: readonly string[]): number[] {
  const listed = listedSources(sources);
  return urls.map((u) => listed.findIndex((s) => s.url === u) + 1).filter((n) => n > 0).sort((a, b) => a - b);
}

/** 出典の欄に渡す、情報ごとの出典 */
export interface SourceGroup {
  /** 「展示情報」など、出典の対象。省略すると、出典の前に何も書かない */
  label?: string;
  /** 対象の名前（展覧会の題名など）。label のあとの括弧に入れる */
  target?: string;
  /** label のない対象が、ほかの対象と同じ出典を使うときにだけ書く名前 */
  sharedLabel?: string;
  sources: Source[];
  confidence?: Confidence;
}

export interface SourceEntry {
  source: Source;
  /** 「展示情報（A展、B展）」。対象が2種類以上なら「、」でつなぐ */
  label?: string;
  unverified: boolean;
}

/**
 * 出典の欄の1行ずつ。同じ出典（URLと題名が同じもの）は、情報をまたいで1つにまとめ、どの情報の出典かを label に残す。
 * 1つの展覧会が期ごとに分かれていると、同じページが期の数だけ並ぶため。
 * - 順番は、最初に出てきた所のまま。先頭の対象の番号は sourceNumbers（本文の中の番号）と同じになる
 * - 未確認の情報の出典は、確認済みのものとまとめない（どちらが未確認か分からなくなるため）
 */
export function sourceEntries(groups: readonly SourceGroup[]): SourceEntry[] {
  const rows = new Map<string, { source: Source; unverified: boolean; from: SourceGroup[] }>();
  for (const group of groups) {
    const unverified = group.confidence === "unverified";
    for (const source of listedSources(group.sources)) {
      const key = `${unverified}\u0000${source.url}\u0000${source.title ?? ""}`;
      const row = rows.get(key);
      if (!row) {
        rows.set(key, { source, unverified, from: [group] });
      } else {
        row.from.push(group);
        if (source.retrieved_at > row.source.retrieved_at) row.source = source;
      }
    }
  }
  return [...rows.values()].map(({ source, unverified, from }) => ({ source, unverified, label: sourceLabel(from) }));
}

function sourceLabel(from: readonly SourceGroup[]): string | undefined {
  const targets = new Map<string, Set<string>>();
  for (const { label, target, sharedLabel } of from) {
    const name = label ?? (from.length > 1 ? sharedLabel : undefined);
    if (!name) continue;
    const names = targets.get(name) ?? new Set();
    if (target) names.add(target);
    targets.set(name, names);
  }
  return [...targets].map(([name, names]) => (names.size > 0 ? `${name}（${[...names].join("、")}）` : name)).join("、") || undefined;
}
