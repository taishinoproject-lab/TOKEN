// トップの「推しの刀」用のデータ（D-034）。ビルド時に /oshi-index.json として出力し、登録がある人のブラウザだけが読み込む。
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { todayJst } from "../lib/date";
import { catalogSwordName, smithNames } from "../lib/display-name";
import { toNowExhibitions } from "../lib/now-exhibitions";
import type { OshiIndex } from "../lib/oshi";

export const GET: APIRoute = async () => {
  const swords = (await getCollection("swords")).map((e) => e.data);
  const smiths = (await getCollection("smiths")).map((e) => e.data);
  const venues = (await getCollection("venues")).map((e) => e.data);
  const exhibitions = (await getCollection("exhibitions")).map((e) => e.data);
  const index: OshiIndex = {
    swords: swords.map((s) => {
      const name = catalogSwordName(s);
      // 号がない刀は副題が空になるので、刀匠名を出す
      return { id: s.id, heading: name.heading, subtitle: name.subtitle || smithNames(s, smiths), holder: s.holder_text };
    }),
    exhibitions: toNowExhibitions(exhibitions, venues, todayJst()),
  };
  return new Response(JSON.stringify(index), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
