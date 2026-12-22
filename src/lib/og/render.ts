// シェア用画像（T-208、OGP）を 1200×630 の PNG に描画する。satori で SVG にし、resvg で PNG にする。
import { Resvg } from "@resvg/resvg-js";
import { createElement } from "react";
import satori from "satori";
import type { OgCard } from "./card";
import { loadExtraFonts, type LoadedOgFont } from "./fonts";
import OgImage from "./OgImage";
import { loadPhoto, OG_HEIGHT, OG_WIDTH, photoWidth } from "./photo";

export async function renderOgPng(card: OgCard, fonts: LoadedOgFont[], isSite = false): Promise<Buffer> {
  const photo = card.photo ? await loadPhoto(card.photo.file, photoWidth(isSite)) : null;
  const svg = await satori(createElement(OgImage, { card, photo, isSite }), {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts,
    loadAdditionalAsset: (_code, segment) => loadExtraFonts(segment),
  });
  return new Resvg(svg, { fitTo: { mode: "width", value: OG_WIDTH } }).render().asPng();
}
