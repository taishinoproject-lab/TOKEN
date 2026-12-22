// 新しく載せた展示の RSS（D-039）。ビルド時に静的に出力する（D-008）。
import type { APIRoute } from "astro";
import { todayJst } from "../lib/date";
import { buildFeed } from "../lib/feed";
import { newsItems } from "../lib/news";
import { loadNews } from "../lib/news-collection";

export const GET: APIRoute = async ({ site }) => {
  const today = todayJst();
  const body = buildFeed(newsItems(await loadNews(today), today), site);
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
};
