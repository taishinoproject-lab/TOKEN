// 遠征の計画（/plan、D-036）用のデータ。ビルド時に /plan-index.json として出力し、/plan を開いたときに読み込む。
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import famous from "../../data/famous-swords.json";
import { todayJst } from "../lib/date";
import { catalogSwordName, smithNames } from "../lib/display-name";
import { compareSwordsForIndex } from "../lib/listing";
import { toPlanIndex } from "../lib/plan";

export const GET: APIRoute = async () => {
  const smiths = (await getCollection("smiths")).map((e) => e.data);
  const swords = (await getCollection("swords"))
    .map((e) => e.data)
    .sort((a, b) => compareSwordsForIndex(a, b, (s) => catalogSwordName(s).heading))
    .map((s) => {
      const name = catalogSwordName(s);
      // 号がない刀は副題が空になるので、刀匠名を出す
      return { id: s.id, heading: name.heading, subtitle: name.subtitle || smithNames(s, smiths) };
    });
  const index = toPlanIndex(
    {
      venues: (await getCollection("venues")).map((e) => e.data),
      exhibitions: (await getCollection("exhibitions")).map((e) => e.data),
      swords,
      famousIds: famous.sword_ids,
    },
    todayJst(),
  );
  return new Response(JSON.stringify(index), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
