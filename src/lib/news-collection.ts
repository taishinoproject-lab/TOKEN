// 新しく載せた展示（D-039）のデータを content collections から作る。ビルド時だけに使う。
import { getCollection } from "astro:content";
import famous from "../../data/famous-swords.json";
import type { IsoDate } from "./date";
import { toNewsExhibitions, type NewsExhibition } from "./news";

export async function loadNews(buildToday: IsoDate): Promise<NewsExhibition[]> {
  const [exhibitions, venues, swords, smiths] = await Promise.all([
    getCollection("exhibitions"),
    getCollection("venues"),
    getCollection("swords"),
    getCollection("smiths"),
  ]);
  return toNewsExhibitions(
    exhibitions.map((e) => e.data),
    venues.map((e) => e.data),
    swords.map((e) => e.data),
    smiths.map((e) => e.data),
    famous.sword_ids,
    buildToday,
  );
}
