// ページの URL から、そのページのシェア用画像（T-208）の URL を決める。
// 刀剣・刀匠・展覧会のページだけに画像がある（src/pages/og/）。共通レイアウトで使う。

import type { OgKind } from "./card";

const PAGE_WITH_IMAGE = /^\/(swords|smiths|exhibitions)\/([a-z0-9-]+)\/?$/;

/** 画像のあるページなら、その種類とID */
export function ogPage(pathname: string): { kind: OgKind; id: string } | null {
  const match = PAGE_WITH_IMAGE.exec(pathname);
  return match ? { kind: match[1] as OgKind, id: match[2] } : null;
}

/** シェア用画像のパス（例：/swords/mikazuki-munechika → /og/swords/mikazuki-munechika.png）。画像のないページは null */
export function ogImagePath(pathname: string): string | null {
  const page = ogPage(pathname);
  return page ? `/og/${page.kind}/${page.id}.png` : null;
}

/** 個別の画像がないページ（トップ、一覧など）に付ける、サイト共通の画像 */
export const SITE_OG_IMAGE = "/og/site.png";

/**
 * 画像の見た目を変えたら、数字を上げる。SNS は画像を URL ごとに覚えているため、同じ URL のままだと前の画像が出続ける。
 */
const OG_VERSION = 2;

/**
 * OGP に入れる URL。OGP の URL は絶対 URL である必要があるため、公開先（astro.config.mjs の site）から組み立てる。
 * 公開先がないときは、og:url は入れず、画像はサイト内のパスのままにする。
 */
export function ogUrls(pathname: string, site: URL | undefined): { url: string | null; image: string } {
  const imagePath = `${ogImagePath(pathname) ?? SITE_OG_IMAGE}?v=${OG_VERSION}`;
  if (!site) return { url: null, image: imagePath };
  return {
    url: new URL(pathname, site).href,
    image: new URL(imagePath, site).href,
  };
}
