// 検索用のインデックス（data-model.md §10）。ビルド時に /search-index.json として出力する。
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import famous from "../../data/famous-swords.json";
import lostSwordsData from "../../data/lost-swords.json";
import swordGroupsData from "../../data/sword-groups.json";
import { todayJst } from "../lib/date";
import { lostSwordSchema, swordGroupSchema } from "../lib/schema";
import { buildSearchIndex } from "../lib/search";
import { toSearchDisplay } from "../lib/search-display";

export const GET: APIRoute = async () => {
  const swords = (await getCollection("swords")).map((e) => e.data);
  const smiths = (await getCollection("smiths")).map((e) => e.data);
  const exhibitions = (await getCollection("exhibitions")).map((e) => e.data);
  const venues = (await getCollection("venues")).map((e) => e.data);
  const display = toSearchDisplay(exhibitions, venues, todayJst());
  // 失われた刀など（D-069）と、まとまりの呼び名（D-080）は検索でだけ使うので、content collection にはしない
  const lostSwords = lostSwordSchema.array().parse(lostSwordsData);
  const groups = swordGroupSchema.array().parse(swordGroupsData);
  return new Response(JSON.stringify(buildSearchIndex(swords, smiths, display, lostSwords, groups, famous.sword_ids)), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
