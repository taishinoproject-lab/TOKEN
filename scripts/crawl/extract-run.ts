// 自動抽出（D-027）の1回分の流れ。ネットワークとファイルの読み書きは引数で受け取る（単体テストではモックを渡す）。
import type { IsoDate } from "../../src/lib/date.ts";
import type { Exhibition } from "../../src/lib/schema.ts";
import type { RawData } from "../../src/lib/validate.ts";
import { changedPages, type VenueNames } from "./actions-lib.ts";
import type { ChangesReport } from "./crawl.ts";
import { Collector, buildPrompt, emptyResult, findStaleQuotes, mentionsSword, parseCandidates, selectPageText, type ExtractResult } from "./extract-lib.ts";
import { DEFAULT_GEMINI_MODEL, GeminiClient, GeminiError, type GeminiDeps, type GeminiLimits } from "./gemini.ts";
import type { Manifest } from "./snapshot.ts";

export interface ExtractInput {
  env: { GEMINI_API_KEY?: string; GEMINI_MODEL?: string };
  report: ChangesReport;
  data: RawData & { exhibitions: Exhibition[] };
  venueNames: VenueNames;
  /** スナップショットの一覧（出典の照合用に、crawl/references/ も含める） */
  manifest: Manifest;
  readSnapshot: (file: string) => string | undefined;
  today: IsoDate;
  /** 読むページがないときに、接続の確認のために1回だけ呼ぶ */
  checkConnection?: boolean;
  limits?: GeminiLimits;
}

const CONNECTION_TEST_TEXT = "年間スケジュール\n刀剣展「接続の確認」\n2030年1月1日～1月31日\n日本刀を展示します。";

/** 抽出の結果と、追加後の展覧会の配列（追加がなければ undefined）を返す。API の失敗では例外を投げない */
export async function runExtract(input: ExtractInput, deps: GeminiDeps): Promise<{ result: ExtractResult; exhibitions?: Exhibition[] }> {
  const { report, data, manifest, readSnapshot, today } = input;
  const model = input.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const apiKey = input.env.GEMINI_API_KEY?.trim() ?? "";
  const result = emptyResult("no_pages", model);
  result.stale_quotes = findStaleQuotes(
    (["exhibitions", "venues", "smiths", "swords"] as const).map((k) => ({ file: `${k}.json`, records: data[k] })),
    manifest,
    readSnapshot,
  );
  if (!apiKey) {
    deps.log("GEMINI_API_KEY が未設定のため、抽出は見送ります");
    return { result: { ...result, status: "no_key" } };
  }

  const client = new GeminiClient(model, apiKey, deps, input.limits);
  const collector = new Collector({ data, manifest, readSnapshot, today });
  // 刀剣に触れていないページ（アクセス、料金など）は、API を呼ばずに飛ばす
  const pages = changedPages(report).flatMap((p) => {
    const text = p.file ? readSnapshot(p.file) : undefined;
    return text !== undefined && mentionsSword(text) ? [{ page: p, text }] : [];
  });

  if (pages.length === 0 && input.checkConnection) {
    try {
      parseCandidates(await client.generate(buildPrompt({ venueName: "接続の確認", date: today, text: CONNECTION_TEST_TEXT })));
      result.connection = "成功（Gemini API に接続でき、決めた形式の応答が返った）";
    } catch (error) {
      result.connection = `失敗: ${(error as Error).message}`;
    }
    deps.log(`接続の確認: ${result.connection}`);
  }

  let stopped: string | undefined;
  for (const { page, text } of pages) {
    const at = { venue_id: page.venue_id, url: page.url };
    if (stopped) {
      result.unread.push({ ...at, reason: stopped });
      continue;
    }
    const venueName = input.venueNames[page.venue_id] ?? page.venue_id;
    const selected = selectPageText(text, page.added);
    deps.log(`抽出: ${page.url}`);
    try {
      const answer = await client.generate(buildPrompt({ venueName, date: today, text: selected.text }));
      collector.addPage({ ...at, venueName, text, retrieved_at: report.date }, answer);
      result.pages_read++;
      if (selected.truncated) result.unread.push({ ...at, reason: "ページが長いため、一部だけを読んだ" });
    } catch (error) {
      const reason = (error as Error).message;
      deps.log(`  失敗: ${reason}`);
      result.unread.push({ ...at, reason });
      if (error instanceof GeminiError && error.stop) stopped = reason;
    }
  }

  result.api_calls = client.calls;
  result.added = collector.additions.map((e) => ({
    id: e.id,
    venue_id: e.venue_id,
    title: e.title,
    start_date: e.start_date,
    end_date: e.end_date as IsoDate,
    url: e.official_url,
    quote: e.sources[0].quote ?? "",
  }));
  result.changes = collector.changes;
  result.dropped = collector.dropped();
  result.ignored = collector.ignored;
  if (pages.length > 0) result.status = result.pages_read === 0 ? "failed" : result.unread.length > 0 ? "partial" : "ok";
  return {
    result,
    ...(collector.additions.length > 0 ? { exhibitions: [...data.exhibitions, ...collector.additions] } : {}),
  };
}
