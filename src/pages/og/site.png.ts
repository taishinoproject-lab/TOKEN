// 個別の画像がないページに付ける、サイト共通のシェア用画像（/og/site.png、1200×630）。
import type { APIRoute } from "astro";
import { siteOgResponse } from "../../lib/og/build";

export const GET: APIRoute = () => siteOgResponse();
