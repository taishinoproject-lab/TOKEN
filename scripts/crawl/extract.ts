// npm run crawl:extract -- --out <結果のJSON> [--check-connection]
// 巡回（crawl:fetch）のあとに実行する。変化のあったページの本文から、Gemini API で展覧会の候補を取り出し、
// 機械の照合に通った新しい展覧会だけを data/exhibitions.json に追加する（D-027、docs/crawler-runbook.md §11）。
// 既存の展覧会は書き換えず、会期の違いは --out の結果にだけ書く。GEMINI_API_KEY が未設定なら何もしない（正常終了）。
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { todayJst } from "../../src/lib/date.ts";
import type { Exhibition } from "../../src/lib/schema.ts";
import { readManifest, type ChangesReport } from "./crawl.ts";
import { runExtract } from "./extract-run.ts";

const root = resolve(import.meta.dirname, "..", "..");
const { values } = parseArgs({ options: { out: { type: "string" }, "check-connection": { type: "boolean", default: false } } });
if (!values.out) throw new Error("--out を指定してください");

const readJson = (path: string): unknown => JSON.parse(readFileSync(resolve(root, path), "utf-8"));
const snapshotDir = resolve(root, "crawl", "snapshots");
const referenceDir = resolve(root, "crawl", "references");
const venues = readJson("data/venues.json") as { id: string; name: string }[];

const { result, exhibitions } = await runExtract(
  {
    env: { GEMINI_API_KEY: process.env.GEMINI_API_KEY, GEMINI_MODEL: process.env.GEMINI_MODEL },
    report: readJson("crawl/changes.json") as ChangesReport,
    data: {
      venues,
      smiths: readJson("data/smiths.json"),
      swords: readJson("data/swords.json"),
      exhibitions: readJson("data/exhibitions.json") as Exhibition[],
    },
    venueNames: Object.fromEntries(venues.map((v) => [v.id, v.name])),
    manifest: { entries: [...readManifest(snapshotDir).entries, ...readManifest(referenceDir).entries] },
    readSnapshot: (file) => {
      const path = [resolve(snapshotDir, file), resolve(referenceDir, file)].find((p) => existsSync(p));
      return path ? readFileSync(path, "utf-8") : undefined;
    },
    today: todayJst(),
    checkConnection: values["check-connection"],
  },
  { fetch, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), now: () => Date.now(), log: (m) => console.log(m) },
);

// 結果を先に書く（データだけが変わって、PR の本文に何も出ない状態を避ける）
writeFileSync(values.out, `${JSON.stringify(result, null, 2)}\n`);
if (exhibitions) writeFileSync(resolve(root, "data", "exhibitions.json"), `${JSON.stringify(exhibitions, null, 2)}\n`);

console.log(
  `抽出の結果（${result.status}）: API ${result.api_calls}回 / 追加 ${result.added.length}件 / 会期の変更の候補 ${result.changes.length}件 / 見送り ${result.dropped.length}件 / 読めなかったページ ${result.unread.length}件`,
);
