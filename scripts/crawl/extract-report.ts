// 自動抽出（D-027）の結果を、PR の本文と実行の概要に出す部分。
// 題名と引用は外部のページや AI が書いた文字列なので、必ずコードの表記で囲み、リンクや @ の通知として働かないようにする。
import type { ExtractResult } from "./extract-lib.ts";

export interface ExtractOutcome {
  /** 抽出の段が途中で止まって、結果がなければ省略 */
  result?: ExtractResult;
  /** 検証に通らず、data/ の変更を取り消した */
  discarded: boolean;
}

const MAX_ITEMS = 30;
const MAX_TEXT = 300;

/** 外部の文字列を、1行のコードの表記にする */
export function code(text: string, max = MAX_TEXT): string {
  const s = text.replace(/`/g, "'").replace(/\s+/g, " ").trim();
  return `\`${(s.length > max ? `${s.slice(0, max)}…` : s) || "（なし）"}\``;
}

function period(start: string, end: string | null): string {
  return `${start} 〜 ${end ?? "未定"}`;
}

function list<T>(items: T[], render: (item: T) => string[]): string[] {
  const out = items.slice(0, MAX_ITEMS).flatMap(render);
  return items.length > MAX_ITEMS ? [...out, `- ほか ${items.length - MAX_ITEMS}件（実行ログの件数を参照）`] : out;
}

function statusLine(r: ExtractResult): string {
  const detail = `モデル ${code(r.model)}、API の呼び出し ${r.api_calls}回、読んだページ ${r.pages_read}`;
  switch (r.status) {
    case "no_key":
      return "抽出は見送りました（Secrets に `GEMINI_API_KEY` が登録されていません）。";
    case "no_pages":
      return r.connection ? `読む必要のあるページはありませんでした。接続の確認: ${code(r.connection)}` : "読む必要のあるページ（刀剣に触れていて、本文が変わったページ）はありませんでした。";
    case "ok":
      return `対象のページをすべて読みました（${detail}）。`;
    case "partial":
      return `一部のページを読めませんでした（${detail}）。`;
    case "failed":
      return `抽出に失敗しました（${detail}）。データは変わっていません。`;
  }
}

export function buildExtractSection(outcome: ExtractOutcome, names: Record<string, string> = {}): string[] {
  const r = outcome.result;
  const venue = (id: string) => names[id] ?? id;
  const lines = ["### 自動抽出の結果", ""];
  if (!r) return [...lines, "抽出の段が途中で止まりました。データは変わっていません。実行ログを確認してください。", ""];
  lines.push(statusLine(r), "");

  if (outcome.discarded) {
    lines.push("**検証に通らなかったため、データへの追加はすべて取り消しました。** 下の「追加しようとした展覧会」は、このPRには入っていません。", "");
  }
  if (r.status === "ok" || r.status === "partial") {
    lines.push(`#### ${outcome.discarded ? "追加しようとした展覧会" : "自動で追加した展覧会"}（${r.added.length}件）`, "");
    if (r.added.length === 0) lines.push("なし");
    lines.push(
      ...list(r.added, (a) => [
        `- [ ] **${venue(a.venue_id)}** ${code(a.title)}`,
        `  - 会期: ${period(a.start_date, a.end_date)}`,
        `  - 本文の引用: ${code(a.quote)}`,
        `  - 公式ページ: <${a.url}>`,
        `  - ID: \`${a.id}\``,
      ]),
      "",
      `#### 会期の変更の候補（${r.changes.length}件）`,
      "",
      r.changes.length === 0 ? "なし" : "**データは変えていません。** 同じ題名の別の会期の展覧会である可能性もあるので、公式ページで確かめてください。",
      "",
      ...list(r.changes, (c) => [
        `- [ ] **${venue(c.venue_id)}** ${code(c.title)}（\`${c.id}\`）`,
        `  - いまのデータ: ${period(c.current.start, c.current.end)}`,
        `  - ページの記載: ${period(c.proposed.start, c.proposed.end)}（題名 ${code(c.page_title)}）`,
        `  - 本文の引用: ${code(c.quote)}`,
        `  - 公式ページ: <${c.url}>`,
      ]),
      "",
      `#### 照合で落ちたもの（${r.dropped.length}件）`,
      "",
      r.dropped.length === 0 ? "なし" : "AI が挙げたものの、機械で確かめられなかったため、**採用していません**。下の会期と引用は、正しいとは限りません。",
      "",
      ...list(r.dropped, (d) => [
        `- **${venue(d.venue_id)}** ${code(d.title)}${d.claimed ? `（AI の答え: ${code(d.claimed)}）` : ""}`,
        `  - 理由: ${d.reason}`,
        ...(d.quote ? [`  - AI が示した引用: ${code(d.quote)}`] : []),
        `  - 公式ページ: <${d.url}>`,
      ]),
      "",
      `数だけの報告: 登録済みと同じ ${r.ignored.same}件 / 会期が終わっている ${r.ignored.ended}件 / 刀剣が主題でない ${r.ignored.not_sword}件 / コラボ企画 ${r.ignored.collab}件`,
      "",
    );
  }
  if (r.unread.length > 0) {
    lines.push(
      `#### AI が読めなかったページ（${r.unread.length}件）`,
      "",
      "このPRをマージすると、来週の巡回では「変化なし」になります。**マージの前に、次のページを見て、刀剣の展覧会が増えていないか確かめてください。**",
      "",
      ...list(r.unread, (p) => [`- ${venue(p.venue_id)} <${p.url}>：${p.reason}`]),
      "",
    );
  }
  if (r.stale_quotes.length > 0) {
    lines.push(
      `#### 本文から消えた、登録済みの引用（${r.stale_quotes.length}件）`,
      "",
      "公式ページの本文が変わり、以前の引用が見つからなくなったものです。終わった展覧会なら問題ありません。**開催中・これからの展覧会なら、会期の変更や中止がないか、公式ページで確かめてください。**",
      "",
      ...list(r.stale_quotes, (q) => [`- \`${q.id}\` ${code(q.quote, 100)} <${q.url}>`]),
      "",
    );
  }
  return lines;
}
