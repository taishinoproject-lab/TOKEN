// sources[].quote の照合（T-302、data-model.md §8）。
// 引用が、出典URLのスナップショット（crawl/snapshots/）の本文に実在するかを調べる。
import type { Manifest } from "./snapshot.ts";
import { containsQuote, normalizeForMatch } from "./text.ts";

export const MIN_QUOTE_LENGTH = 6;

export interface QuoteIssue {
  file: string;
  id: string;
  url: string;
  quote?: string;
  message: string;
}

export interface QuoteCheckResult {
  checked: number;
  errors: QuoteIssue[];
  warnings: QuoteIssue[];
}

interface SourceLike {
  url?: unknown;
  quote?: unknown;
}

interface RecordLike {
  id?: unknown;
  venue_id?: unknown;
  confidence?: unknown;
  sources?: unknown;
  /** 館のお知らせ（D-033）。出典の引用も照合する */
  notices?: unknown;
  /** 館の年末年始の休館（D-079）。出典の引用も照合する */
  closures?: unknown;
  /** 館の最寄り駅・撮影の案内（D-040）。出典の引用も照合する */
  nearest_station?: unknown;
  photography?: unknown;
}

export interface DataFileInput {
  /** "exhibitions.json" など */
  file: string;
  records: unknown;
}

export interface VerifyOptions {
  /** 自動収集の対象館。これらの館の confirmed の展覧会に引用がなければ警告する */
  crawledVenueIds?: string[];
  /** 今日の日付。渡すと、終了日を過ぎたお知らせ・休館の引用は、照合できなくても警告にする */
  today?: string;
}

export function verifyQuotes(
  files: DataFileInput[],
  manifest: Manifest,
  readSnapshot: (file: string) => string | undefined,
  options: VerifyOptions = {},
): QuoteCheckResult {
  const result: QuoteCheckResult = { checked: 0, errors: [], warnings: [] };
  const byUrl = new Map(manifest.entries.map((e) => [e.url, e]));
  const textCache = new Map<string, string | undefined>();
  const crawled = new Set(options.crawledVenueIds ?? []);

  const textOf = (file: string) => {
    if (!textCache.has(file)) textCache.set(file, readSnapshot(file));
    return textCache.get(file);
  };

  for (const { file, records } of files) {
    if (!Array.isArray(records)) continue;
    for (const raw of records as RecordLike[]) {
      const id = typeof raw.id === "string" ? raw.id : "(id なし)";
      const toSources = (value: unknown) => (Array.isArray(value) ? (value as SourceLike[]) : []);
      const notices = Array.isArray(raw.notices) ? (raw.notices as { end_date?: unknown; sources?: unknown }[]) : [];
      const closures = Array.isArray(raw.closures) ? (raw.closures as { end_date?: unknown; source?: SourceLike }[]) : [];
      const guideSources = [raw.nearest_station, raw.photography].flatMap((v) => {
        const source = (v as { source?: SourceLike } | undefined)?.source;
        return source ? [source] : [];
      });
      const sources = [
        ...[...toSources(raw.sources), ...guideSources].map((source) => ({ source, expired: false })),
        ...[...notices, ...closures.map((c) => ({ end_date: c.end_date, sources: c.source ? [c.source] : [] }))].flatMap((n) => {
          const expired = options.today !== undefined && typeof n.end_date === "string" && n.end_date < options.today;
          return toSources(n.sources).map((source) => ({ source, expired }));
        }),
      ];
      let quoted = 0;

      for (const { source, expired } of sources) {
        // 終了したお知らせは画面に出ないので、公式ページから記載が消えても失敗にしない
        const failures = expired ? result.warnings : result.errors;
        if (typeof source.quote !== "string") continue;
        const url = typeof source.url === "string" ? source.url : "";
        const quote = source.quote;
        const issue = { file, id, url, quote };
        result.checked++;
        quoted++;

        if (normalizeForMatch(quote).length < MIN_QUOTE_LENGTH) {
          failures.push({ ...issue, message: `引用が短すぎます（空白を除いて${MIN_QUOTE_LENGTH}文字以上にしてください）` });
          continue;
        }
        const entry = byUrl.get(url);
        if (!entry) {
          failures.push({ ...issue, message: "この URL のスナップショットがありません（crawl/targets.json に登録して crawl:fetch を実行してください）" });
          continue;
        }
        const text = textOf(entry.file);
        if (text === undefined) {
          failures.push({ ...issue, message: `スナップショットのファイルがありません: crawl/snapshots/${entry.file}` });
          continue;
        }
        if (!containsQuote(text, quote)) {
          failures.push({ ...issue, message: `引用が本文に見つかりません（crawl/snapshots/${entry.file}）` });
        }
      }

      if (
        file === "exhibitions.json" &&
        typeof raw.venue_id === "string" &&
        crawled.has(raw.venue_id) &&
        raw.confidence === "confirmed" &&
        quoted === 0
      ) {
        result.warnings.push({ file, id, url: "", message: "自動収集の対象館の展覧会ですが、照合できる引用（quote）がありません" });
      }
    }
  }
  return result;
}

/** 照合できない引用を、before から追加・変更した項目のものと、変わっていない項目のものに分ける */
export function splitByChanged(
  errors: QuoteIssue[],
  before: DataFileInput[],
  after: DataFileInput[],
): { changed: QuoteIssue[]; unchanged: QuoteIssue[] } {
  const index = (files: DataFileInput[]) =>
    new Map(
      files.flatMap(({ file, records }) =>
        Array.isArray(records) ? (records as RecordLike[]).map((r) => [`${file}#${String(r.id)}`, JSON.stringify(r)] as const) : [],
      ),
    );
  const [b, a] = [index(before), index(after)];
  const same = (e: QuoteIssue) => b.has(`${e.file}#${e.id}`) && b.get(`${e.file}#${e.id}`) === a.get(`${e.file}#${e.id}`);
  return { changed: errors.filter((e) => !same(e)), unchanged: errors.filter(same) };
}

export function formatQuoteIssue(issue: QuoteIssue): string {
  const lines = [`  - ${issue.file} ${issue.id}: ${issue.message}`];
  if (issue.url) lines.push(`      URL: ${issue.url}`);
  if (issue.quote !== undefined) lines.push(`      引用: ${issue.quote}`);
  return lines.join("\n");
}
