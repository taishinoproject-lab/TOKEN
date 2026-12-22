// npm run links:check [-- --out-md <file> --out-json <file>]
// data/*.json に書かれた公式ページ・出典の URL を開いて、リンク切れを探す（D-029）。
// 週1回、GitHub Actions（.github/workflows/link-check.yml）が実行し、切れたリンクがあれば Issue で知らせる。
// 巡回（crawl:fetch）と同じ User-Agent と間隔を使い、robots.txt で禁止された URL は開かない。
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { todayJst } from "../../src/lib/date.ts";
import { isAllowed, policyFromResponse, type RobotsPolicy } from "../crawl/robots.ts";
import { loadCrawlConfig } from "../crawl/targets.ts";
import {
  buildIssueBody,
  classify,
  collectLinks,
  summarize,
  type CheckOutcome,
  type CollectedLink,
  type LinkResult,
} from "./links-lib.ts";

const root = resolve(import.meta.dirname, "..", "..");
const { values } = parseArgs({
  options: { "out-md": { type: "string" }, "out-json": { type: "string" } },
});
const { user_agent, request_interval_ms } = loadCrawlConfig(resolve(root, "crawl", "targets.json"));
const headers = { "User-Agent": user_agent, "Accept-Language": "ja" };
const TIMEOUT_MS = 30_000;
const RETRY_DELAY_MS = 10_000;
/** 同時に確かめるホストの数（1つのホストには、間隔を空けて1件ずつ要求する） */
const HOST_CONCURRENCY = 6;

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

const files: Record<string, unknown> = {};
for (const file of ["venues.json", "smiths.json", "swords.json", "exhibitions.json"]) {
  files[file] = JSON.parse(readFileSync(resolve(root, "data", file), "utf-8"));
}
const links = collectLinks(files);

function errorText(e: unknown): string {
  const err = e as { name?: string; message?: string; cause?: { code?: string } };
  if (err?.name === "TimeoutError" || err?.name === "AbortError") return "timeout";
  return err?.cause?.code ?? err?.message ?? String(e);
}

async function open(url: string): Promise<CheckOutcome> {
  try {
    const res = await fetch(url, { headers, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
    // 本文は使わないので読み捨てる
    await res.body?.cancel().catch(() => {});
    return { status: res.status, finalUrl: res.url };
  } catch (e) {
    return { error: errorText(e) };
  }
}

async function robotsFor(origin: string): Promise<RobotsPolicy> {
  try {
    const res = await fetch(`${origin}/robots.txt`, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return policyFromResponse(res.status, await res.text(), user_agent);
  } catch {
    return policyFromResponse(undefined, "", user_agent);
  }
}

/** 1つのホストの URL を、間隔を空けて順に確かめる */
async function checkHost(origin: string, group: CollectedLink[]): Promise<LinkResult[]> {
  const policy = await robotsFor(origin);
  const interval = Math.max(request_interval_ms, (policy.crawlDelaySeconds ?? 0) * 1000);
  const out: LinkResult[] = [];
  let first = true;
  for (const link of group) {
    const { pathname, search } = new URL(link.url);
    let outcome: CheckOutcome;
    if (!isAllowed(policy, pathname + search)) {
      outcome = { disallowed: true };
    } else {
      if (!first) await sleep(interval);
      first = false;
      outcome = await open(link.url);
      // 一時的な失敗（5xx・429・タイムアウト・通信エラー）は、少し待って1回だけ試し直す
      if (classify(outcome) === "warning") {
        await sleep(Math.max(RETRY_DELAY_MS, interval));
        outcome = await open(link.url);
      }
    }
    out.push({ ...link, outcome, status: classify(outcome) });
  }
  return out;
}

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
      results.push(...(await checkHost(origin, group)));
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
