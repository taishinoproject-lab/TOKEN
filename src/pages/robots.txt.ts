// 検索エンジン向けの案内（/robots.txt）。サイトマップの場所を伝える。
import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) =>
  new Response(["User-agent: *", "Allow: /", ...(site ? [`Sitemap: ${new URL("/sitemap-index.xml", site).href}`] : [])].join("\n") + "\n");
