// 刀剣の事実確認に使う、次の2種類のページの取り込み（D-026）。
// - 文化庁「文化遺産オンライン」の詳細ページ
// - 徳川美術館の公式サイトの、作品ごとのページ（「作品展示期間」の欄があり、出品の根拠にもなる）
// どちらも文章の無断転用はできないため、解説や作風の説明などの文章は保存せず、
// 名称・作者・時代・寸法・銘文・所有者・指定年月日などの事実の行だけを取り出す。
import { decodeEntities, htmlToText } from "./text.ts";

const BUNKA_URL = /^https:\/\/online\.bunka\.go\.jp\/heritages\/detail\/\d+$/;
const TOKUGAWA_URL = /^https:\/\/www\.tokugawa-art-museum\.jp\/collections\/[^/?#]+\/$/;

/** 取り込みの対象にするページか。ほかのサイトを足すときは、先に decisions.md で決める */
export function isReferenceUrl(url: string): boolean {
  return BUNKA_URL.test(url) || TOKUGAWA_URL.test(url);
}

/** 1行がこの長さを超えたら、事実の行ではなく説明文とみなす */
const MAX_FACT_LENGTH = 200;

function sectionAfter(html: string, marker: RegExp): string {
  const m = marker.exec(html);
  if (!m) return "";
  const rest = html.slice(m.index + m[0].length);
  const end = rest.search(/<\/section\s*>/i);
  return end < 0 ? rest : rest.slice(0, end);
}

// 文章（句点のある行・長い行）は保存しない
const isFact = (line: string) => line.length > 0 && !line.includes("。") && line.length <= MAX_FACT_LENGTH;

/** ページの HTML から、事実の行だけを取り出す。 */
export function extractReferenceFacts(url: string, html: string): string {
  const facts = TOKUGAWA_URL.test(url) ? tokugawaFacts(html) : bunkaFacts(html);
  return `${facts.join("\n")}\n`;
}

const READ_ERROR = "「概要」の欄を読み取れませんでした（ページの構成が変わった可能性があります）";

/** 徳川美術館: 見出し「概要」から、一覧へ戻るリンクの前まで（作品名・指定・時代・サイズ・作品展示期間など）。 */
function tokugawaFacts(html: string): string[] {
  const lines = htmlToText(html).split("\n");
  const start = lines.indexOf("概要");
  const end = lines.findIndex((line, i) => i > start && /^(Back\b|サイトマップを開く)/.test(line));
  if (start < 0 || end < 0) throw new Error(READ_ERROR);
  // 英訳の行と、ゲームとのコラボの特設サイトへのリンク（D-009）は残さない
  return lines.slice(start + 1, end).filter((l) => isFact(l) && !/^[\x20-\x7e“”"ūōāŌ]+$/u.test(l) && !/コラボ|↗/.test(l));
}

/** 文化遺産オンライン: 「概要」の欄と、所蔵館のページへのリンク。 */
function bunkaFacts(html: string): string[] {
  const overview = sectionAfter(html, /<h2\b[^>]*class="g-h_el"[^>]*>\s*概要\s*<\/h2>/i);
  const facts = htmlToText(overview)
    .split("\n")
    .map((line) => line.trim())
    .filter(isFact);
  if (facts.length === 0) throw new Error(READ_ERROR);

  // 所蔵館のページ（ColBase など）への個別のリンク。列品番号で刀を1口に特定するために使う
  const links = sectionAfter(html, /<div\b[^>]*id="relevantLinks"[^>]*>/i);
  const anchor = /<a\b[^>]*href="(https?:\/\/(?:colbase\.nich|kunishitei\.bunka)\.go\.jp\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const [, href, label] of links.matchAll(anchor)) {
    facts.push(`所蔵館のウェブサイト: ${htmlToText(label).trim()} ${decodeEntities(href)}`);
  }
  return facts;
}
