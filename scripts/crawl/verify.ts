// npm run crawl:verify [-- [--only-changed <git の参照>] <データのディレクトリ> <スナップショットのディレクトリ>]
// data/*.json の sources[].quote が、crawl/snapshots/ の本文に実在するかを照合する。
// 照合できない引用が1件でもあれば、終了コード 1 で終わる。ネットワークには接続しない。
// --only-changed を付けると、その参照から追加・変更した項目の引用だけを失敗の条件にし、ほかは警告にする。
// 自動抽出の検証で使う（会期が終わった展覧会の引用は、公式ページの更新で照合できなくなるのがふつうのため。runbook §9.5）。
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { todayJst } from "../../src/lib/date.ts";
import { readManifest } from "./crawl.ts";
import { loadCrawlConfig } from "./targets.ts";
import { formatQuoteIssue, splitByChanged, verifyQuotes } from "./verify-quotes.ts";

const root = resolve(import.meta.dirname, "..", "..");
const { values, positionals } = parseArgs({ options: { "only-changed": { type: "string" } }, allowPositionals: true });
const dataDir = positionals[0] ? resolve(positionals[0]) : resolve(root, "data");
const snapshotDir = positionals[1] ? resolve(positionals[1]) : resolve(root, "crawl", "snapshots");

// 作品ごとの公的なページの、事実の行（D-026）。ファイルの場所は crawl/references/
const referenceDir = resolve(root, "crawl", "references");

const files = ["exhibitions.json", "venues.json", "smiths.json", "swords.json"].map((file) => ({
  file,
  records: JSON.parse(readFileSync(resolve(dataDir, file), "utf-8")) as unknown,
}));

const config = loadCrawlConfig(resolve(root, "crawl", "targets.json"));
const result = verifyQuotes(
  files,
  { entries: [...readManifest(snapshotDir).entries, ...readManifest(referenceDir).entries] },
  (file) => {
    const path = [resolve(snapshotDir, file), resolve(referenceDir, file)].find((p) => existsSync(p));
    return path ? readFileSync(path, "utf-8") : undefined;
  },
  { crawledVenueIds: [...new Set(config.targets.map((t) => t.venue_id))], today: todayJst() },
);

const baseRef = values["only-changed"];
if (baseRef) {
  const before = files.map(({ file }) => ({
    file,
    records: JSON.parse(
      execFileSync("git", ["show", `${baseRef}:data/${file}`], { cwd: root, encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 }),
    ) as unknown,
  }));
  const split = splitByChanged(result.errors, before, files);
  result.errors = split.changed;
  result.warnings.push(...split.unchanged);
}

console.log(`引用の照合: ${result.checked}件`);
if (result.warnings.length > 0) {
  console.warn(`\n⚠ 警告 ${result.warnings.length}件`);
  for (const w of result.warnings) console.warn(formatQuoteIssue(w));
}
if (result.errors.length > 0) {
  console.error(`\n✖ 照合できない引用 ${result.errors.length}件`);
  for (const e of result.errors) console.error(formatQuoteIssue(e));
  console.error("\n照合できない項目は採用しないでください（docs/crawler-runbook.md）。");
  process.exit(1);
}
console.log(`\n✔ すべての引用を本文で確認しました（警告 ${result.warnings.length}件）`);
