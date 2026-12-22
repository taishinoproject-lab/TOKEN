// 新しく載せた展示の RSS 2.0（/feed.xml、D-039）を組み立てる。
import { weekdayJa, type IsoDate } from "./date";
import { swordNamesText, type NewsItem } from "./news";
import { formatSession } from "./status-view";

export const FEED_PATH = "/feed.xml";
export const FEED_TITLE = "訪剣 −TOKEN−　新しく載せた展示";
const FEED_DESCRIPTION = "新しく載せた、刀剣の展覧会のお知らせ。";

// XML 1.0 で使えない文字（タブ・改行以外の制御文字、対になっていないサロゲート、U+FFFE・U+FFFF）
const INVALID_XML_CHARS = /[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu;

/** XML の文字データと属性値のエスケープ。XML で使えない文字は除く。 */
export function escapeXml(value: string): string {
  return value
    .replace(INVALID_XML_CHARS, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const DAYS: Record<string, string> = { 日: "Sun", 月: "Mon", 火: "Tue", 水: "Wed", 木: "Thu", 金: "Fri", 土: "Sat" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** その日の0時（日本時間）を RFC 822 の形式にする。"2026-12-21" → "Mon, 21 Dec 2026 00:00:00 +0900" */
export function rfc822Jst(date: IsoDate): string {
  const [y, m, d] = date.split("-");
  return `${DAYS[weekdayJa(date)]}, ${d} ${MONTHS[Number(m) - 1]} ${y} 00:00:00 +0900`;
}

/** 公開先のURLや題名が変わっても変わらない識別子。変えると、購読している人に同じ知らせがもう一度届く */
export function feedGuid(exhibitionId: string): string {
  return `houken-token:exhibition:${exhibitionId}`;
}

/** 説明。RSS の description は HTML として読まれるので、行ごとにエスケープして <br> でつなぐ */
function itemDescription({ exhibition: ex, status, swords }: NewsItem): string {
  const names = swordNamesText(swords);
  return [
    `会場：${ex.venueName}${ex.area ? `（${ex.area}）` : ""}`,
    `会期：${formatSession(ex.start_date, ex.end_date, ex.permanent)}${status === "postponed" ? "　※延期" : ""}`,
    ...(names ? [`主な刀：${names}`] : []),
    ...(ex.confidence === "unverified" ? ["要確認：会期などは、館の公式サイトで確かめてください"] : []),
  ]
    .map(escapeXml)
    .join("<br>");
}

/**
 * RSS 2.0 の本文。リンクは絶対URLが必要なので、公開先（astro.config.mjs の site）から組み立てる。
 * 公開先が未設定のとき（手元でのビルドなど）は、.ics と同じく展覧会のURLを入れず、必須の channel の link だけをサイト内のパスにする。
 */
export function buildFeed(items: readonly NewsItem[], site: URL | undefined): string {
  const url = (path: string) => (site ? new URL(path, site).href : null);
  const self = url(FEED_PATH);
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "<channel>",
    `<title>${escapeXml(FEED_TITLE)}</title>`,
    `<link>${escapeXml(url("/news") ?? "/news")}</link>`,
    `<description>${escapeXml(FEED_DESCRIPTION)}</description>`,
    "<language>ja</language>",
    ...(self ? [`<atom:link href="${escapeXml(self)}" rel="self" type="application/rss+xml"/>`] : []),
    ...items.flatMap((item) => {
      const link = url(`/exhibitions/${item.exhibition.id}`);
      return [
        "<item>",
        `<title>${escapeXml(item.exhibition.title)}</title>`,
        ...(link ? [`<link>${escapeXml(link)}</link>`] : []),
        `<guid isPermaLink="false">${escapeXml(feedGuid(item.exhibition.id))}</guid>`,
        `<pubDate>${rfc822Jst(item.exhibition.added_at)}</pubDate>`,
        `<description>${escapeXml(itemDescription(item))}</description>`,
        "</item>",
      ];
    }),
    "</channel>",
    "</rss>",
  ];
  return `${lines.join("\n")}\n`;
}
