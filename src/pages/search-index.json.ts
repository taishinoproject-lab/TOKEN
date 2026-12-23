// 検索用のインデックス（data-model.md §10）。ビルド時に /search-index.json として出力する。
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { todayJst } from "../lib/date";
import { buildSearchIndex } from "../lib/search";
import { toSearchDisplay } from "../lib/search-display";

export const GET: APIRoute = async () => {
  const swords = (await getCollection("swords")).map((e) => e.data);
  const smiths = (await getCollection("smiths")).map((e) => e.data);
  const exhibitions = (await getCollection("exhibitions")).map((e) => e.data);
  const venues = (await getCollection("venues")).map((e) => e.data);
  const display = toSearchDisplay(exhibitions, venues, todayJst());
  return new Response(JSON.stringify(buildSearchIndex(swords, smiths, display)), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
