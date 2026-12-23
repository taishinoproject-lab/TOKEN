// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import { lastmodOf } from "./src/lib/lastmod.mjs";
import siteFonts from "./src/lib/site-fonts.mjs";
import tailwindcss from "@tailwindcss/vite";

// 公開先のURL。カレンダー購読のリンク、.ics、シェア用画像、RSS、サイトマップに絶対URLとして入る。
// 独自ドメインに変えるときは、ここを直すか、環境変数 SITE_URL を設定する（docs/deploy.md）。
const site = process.env.SITE_URL || "https://token-eight-coral.vercel.app";

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site,
  output: "static",
  // URL の終わりに / を付けない。canonical、サイトマップ、サイト内のリンクを同じ形にそろえる（D-050。vercel.json も同じ設定）
  trailingSlash: "never",
  integrations: [react(), sitemap({ serialize: (item) => ({ ...item, lastmod: lastmodOf(new URL(item.url).pathname) }) }), siteFonts()],
  vite: {
    plugins: [tailwindcss()],
  },
});
