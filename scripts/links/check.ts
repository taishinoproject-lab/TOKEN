// npm run links:check [-- --out-md <file> --out-json <file>]
// data/*.json に書かれた公式ページ・出典の URL を開いて、リンク切れを探す（D-029）。
// 週1回、GitHub Actions（.github/workflows/link-check.yml）が実行し、切れたリンクがあれば Issue で知らせる。
// 巡回（crawl:fetch）と同じ User-Agent と間隔を使い、robots.txt で禁止された URL は開かない。
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { todayJst } from "../../src/lib/date.ts";
import { loadCrawlConfig } from "../crawl/targets.ts";
import { checkHost } from "./check-host.ts";
import { buildIssueBody, collectLinks, summarize, type CollectedLink, type LinkResult } from "./links-lib.ts";

const root = resolve(import.meta.dirname, "..", "..");
const { values } = parseArgs({
  options: { "out-md": { type: "string" }, "out-json": { type: "string" } },
});
const { user_agent, request_interval_ms } = loadCrawlConfig(resolve(root, "crawl", "targets.json"));
/** 同時に確かめるホストの数（1つのホストには、間隔を空けて1件ずつ要求する） */
const HOST_CONCURRENCY = 6;

const options = {
  fetch,
  sleep: (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
  userAgent: user_agent,
  intervalMs: request_interval_ms,
};

const files: Record<string, unknown> = {};
for (const file of ["venues.json", "smiths.json", "swords.json", "exhibitions.json", "lost-swords.json", "sword-groups.json"]) {
  files[file] = JSON.parse(readFileSync(resolve(root, "data", file), "utf-8"));
}
const links = collectLinks(files);

const groups = new Map<string, CollectedLink[]>();
for (const link of links) {
  const origin = new URL(link.url).origin;
  const list = groups.get(origin) ?? [];
  list.push(link);
  groups.set(origin, list);
}
console.log(`URL ${links.length}件（ホスト ${groups.size}件）を確かめます`);

const queue = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
const results: LinkResult[] = [];
await Promise.all(
  Array.from({ length: HOST_CONCURRENCY }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [origin, group] = next;
      results.push(...(await checkHost(origin, group, options)));
      console.log(`  ${origin}（${group.length}件）`);
    }
  }),
);
results.sort((a, b) => a.url.localeCompare(b.url));

const s = summarize(results);
console.log(`問題なし ${s.ok} / 切れている ${s.broken} / 一時的かもしれない ${s.warning} / 見送り ${s.skipped}`);
for (const r of results.filter((x) => x.status === "broken")) {
  console.log(`✖ ${r.url}（${r.outcome.status ?? r.outcome.error}）`);
}

const date = todayJst(new Date());
if (values["out-md"]) writeFileSync(values["out-md"], buildIssueBody(results, date));
if (values["out-json"]) writeFileSync(values["out-json"], `${JSON.stringify({ date, summary: s, results }, null, 2)}\n`);
if (process.env.GITHUB_OUTPUT) {
  writeFileSync(process.env.GITHUB_OUTPUT, `broken=${s.broken}\nwarning=${s.warning}\n`, { flag: "a" });
}
