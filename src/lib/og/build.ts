// シェア用画像（T-208）を、ビルド時に刀剣・刀匠・展覧会の全ページぶん作るための共通処理。
import { getEntry } from "astro:content";
import { HERO_SWORD_ID } from "../site";
import { photoOf, siteCard, type OgCard, type OgKind } from "./card";
import { allOgCards } from "./collection";
import { loadOgFonts, type LoadedOgFont } from "./fonts";
import { renderOgPng } from "./render";

let fontsPromise: Promise<LoadedOgFont[]> | null = null;

/** getStaticPaths 用：その種類の全てのID */
export async function ogPaths(kind: OgKind) {
  const cards = await allOgCards();
  return [...cards[kind].keys()].map((id) => ({ params: { id } }));
}

/** 1枚の画像の応答 */
export async function ogResponse(kind: OgKind, id: string | undefined): Promise<Response> {
  const card = id ? (await allOgCards())[kind].get(id) : undefined;
  if (!card) return new Response("Not found", { status: 404 });
  return pngResponse(card);
}

/** サイト共通の画像（/og/site.png）の応答。写真はトップページの先頭と同じ刀 */
export async function siteOgResponse(): Promise<Response> {
  const hero = await getEntry("swords", HERO_SWORD_ID);
  return pngResponse(siteCard(photoOf(hero?.data.image)), true);
}

async function pngResponse(card: OgCard, isSite = false): Promise<Response> {
  fontsPromise ??= loadOgFonts();
  const png = await renderOgPng(card, await fontsPromise, isSite);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
}
