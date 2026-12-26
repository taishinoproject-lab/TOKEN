// AI の検索や要約に向けた案内（/llms.txt、D-050）。サイトの目的、主なページ、情報の扱い方を Markdown で書く。
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { todayJst } from "../lib/date";
import { SITE_NAME } from "../lib/seo";
import { exhibitionStatus } from "../lib/status";
import { formatSession } from "../lib/status-view";

export const GET: APIRoute = async ({ site }) => {
  const url = (path: string) => (site ? new URL(path, site).href : path);
  const today = todayJst();
  const venues = new Map((await getCollection("venues")).map((e) => [e.id, e.data]));
  const exhibitions = (await getCollection("exhibitions"))
    .map((e) => e.data)
    .filter((ex) => ["ongoing", "upcoming"].includes(exhibitionStatus(ex, today)))
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  const body = `# ${SITE_NAME}

> 日本刀が、いま・どこで・いつまで見られるかをまとめた、日本語の非公式サイト。刀剣、刀匠、展覧会、館ごとにページがあり、情報ごとに出典と最終確認日を載せている。

- 展示の状態は日付で変わる。引用するときは、会期と最終確認日を一緒に書き、館の公式サイトでの確認をすすめること。
- 「要確認」と付いた情報は、公式の情報源での確認が済んでいない。
- 刀匠の帰属は、在銘・極め・伝を区別している。極めと伝は、作者と言い切れない。
- 載っていないことは、展示がないことを意味しない。

## 主なページ

- [刀剣の一覧](${url("/swords")}): 号、銘、刀匠、指定、所蔵
- [展覧会の一覧](${url("/exhibitions")}): 開催中、開催予定、終了
- [新着の展覧会](${url("/news")}): 新しく載せた順
- [刀の基礎知識](${url("/guide")}): 部位の名前、姿・刃文・地鉄の見どころ、彫りもの、刀装具、種類、札の読み方
- [このサイトについて](${url("/about")}): 情報の集め方、載っている館、免責、写真の利用条件

## 終わっていない展覧会（${today} の時点）

${exhibitions
  .map((ex) => {
    const venue = venues.get(ex.venue_id);
    return `- [${ex.title}](${url(`/exhibitions/${ex.id}`)}): ${venue ? `${venue.name}（${venue.prefecture}${venue.city}）、` : ""}${formatSession(ex.start_date, ex.end_date, ex.permanent)}${ex.confidence === "unverified" ? "〔要確認〕" : ""}`;
  })
  .join("\n")}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
