// npm run watch:due [-- --date <YYYY-MM-DD> --within <日数> --out-md <file>]
// 見直しの予定表（crawl/watch.json、D-052）から、今日までに見るものだけを出す。
//   --date    今日の代わりに使う日付（例: 来月の予定を先に見る）
//   --within  今日から何日先までを含めるか（既定は 0。毎週月曜の自動実行では 6＝その週の日曜まで）
// GitHub Actions（.github/workflows/watch.yml）が毎週月曜に実行し、あれば Issue で知らせる。AI は使わない。
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { addDays, todayJst } from "../../src/lib/date.ts";
import { isoDateSchema } from "../../src/lib/schema.ts";
import type { ExhibitionForStatus } from "../../src/lib/status.ts";
import { buildDueMarkdown, dueItems, uncoveredFamousSwords, watchFileSchema } from "./watch-lib.ts";

const root = resolve(import.meta.dirname, "..", "..");
const { values } = parseArgs({
  options: {
    date: { type: "string" },
    within: { type: "string", default: "0" },
    "out-md": { type: "string" },
  },
});
const today = isoDateSchema.parse(values.date ?? todayJst());
const within = Number(values.within);
if (!Number.isInteger(within) || within < 0) throw new Error("--within には 0 以上の整数を指定してください");

const readJson = (...path: string[]): unknown => JSON.parse(readFileSync(resolve(root, ...path), "utf-8"));
const { items } = watchFileSchema.parse(readJson("crawl", "watch.json"));
const swords = readJson("data", "swords.json") as { id: string; go: string | null; formal_name?: string; mei: string }[];
const exhibitions = readJson("data", "exhibitions.json") as ExhibitionForStatus[];
const famous = readJson("data", "famous-swords.json") as { sword_ids: string[] };

const due = dueItems(items, addDays(today, within));
const uncovered = uncoveredFamousSwords(famous.sword_ids, items, exhibitions, today);
const markdown = buildDueMarkdown({
  today,
  items: due,
  uncovered,
  swordNames: new Map(swords.map((s) => [s.id, s.go ?? s.formal_name ?? `銘 ${s.mei}`])),
});

console.log(markdown || `${today} に見るものはありません。`);
if (values["out-md"]) writeFileSync(values["out-md"], markdown);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `due=${due.length + uncovered.length}\n`);
