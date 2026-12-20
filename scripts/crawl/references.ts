// npm run crawl:references [-- --refresh]
// data/*.json の出典のうち、引用（quote）のある、作品ごとの公的なページ（文化遺産オンライン、徳川美術館）を取得し、
// 事実の行だけを crawl/references/ に保存する（D-026）。crawl:verify がここを引用の照合元に使う。
// 取得済みのページは飛ばす。--refresh を付けると取り直す。週1回の巡回（crawl:fetch）では実行しない。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { todayJst } from "../../src/lib/date.ts";
import { readManifest } from "./crawl.ts";
import { extractReferenceFacts, isReferenceUrl } from "./references-lib.ts";
import { isAllowed, policyFromResponse, type RobotsPolicy } from "./robots.ts";
import { sha256, snapshotFileName, type ManifestEntry } from "./snapshot.ts";
import { loadCrawlConfig } from "./targets.ts";

const root = resolve(import.meta.dirname, "..", "..");
const outDir = resolve(root, "crawl", "references");
const { values } = parseArgs({ options: { refresh: { type: "boolean", default: false } } });
const { user_agent, request_interval_ms } = loadCrawlConfig(resolve(root, "crawl", "targets.json"));
const headers = { "User-Agent": user_agent, "Accept-Language": "ja" };
const TIMEOUT_MS = 30_000;

const urls = new Set<string>();
for (const file of ["swords.json", "smiths.json", "exhibitions.json", "venues.json"]) {
  const records = JSON.parse(readFileSync(resolve(root, "data", file), "utf-8")) as {
    sources: { url: string; quote?: string }[];
  }[];
  for (const r of records) for (const s of r.sources) if (s.quote && isReferenceUrl(s.url)) urls.add(s.url);
}

const entries = new Map<string, ManifestEntry>(readManifest(outDir).entries.map((e) => [e.url, e]));
const todo = [...urls].filter((u) => values.refresh || !entries.has(u) || !existsSync(resolve(outDir, entries.get(u)!.file)));
console.log(`作品ごとのページ: 出典 ${urls.size}件、取得する ${todo.length}件`);

let failed = 0;
if (todo.length > 0) {
  mkdirSync(outDir, { recursive: true });
  const policies = new Map<string, RobotsPolicy>();
  const policyFor = async (origin: string): Promise<RobotsPolicy> => {
    let policy = policies.get(origin);
    if (!policy) {
      const res = await fetch(`${origin}/robots.txt`, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
      policy = policyFromResponse(res.status, await res.text(), user_agent);
      policies.set(origin, policy);
    }
    return policy;
  };

  for (const url of todo) {
    const { origin, pathname } = new URL(url);
    try {
      const policy = await policyFor(origin);
      if (!isAllowed(policy, pathname)) throw new Error("robots.txt で禁止されています");
      const interval = Math.max(request_interval_ms, (policy.crawlDelaySeconds ?? 0) * 1000);
      await new Promise((done) => setTimeout(done, interval));
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = extractReferenceFacts(url, await res.text());
      const file = snapshotFileName(url);
      const hash = sha256(text);
      const today = todayJst(new Date());
      const old = entries.get(url);
      writeFileSync(resolve(outDir, file), text);
      entries.set(url, {
        venue_id: "reference",
        url,
        type: "html",
        file,
        changed_at: old?.sha256 === hash ? old.changed_at : today,
        fetched_at: today,
        sha256: hash,
      });
      console.log(`取得: ${url} ${text.split("\n")[0]}`);
    } catch (error) {
      console.error(`✖ 失敗: ${url}: ${(error as Error).message}`);
      failed++;
    }
  }
  const sorted = [...entries.values()].sort((a, b) => a.url.localeCompare(b.url));
  writeFileSync(resolve(outDir, "manifest.json"), `${JSON.stringify({ entries: sorted }, null, 2)}\n`);
}
if (failed > 0) process.exitCode = 1;
