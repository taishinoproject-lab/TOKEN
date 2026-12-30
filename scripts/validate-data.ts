// data/*.json を検証する（data-model.md §12）。
// エラーがあれば終了コード 1 で終わり、ビルドを止める。警告は一覧を表示するだけ。
//   npm run validate
//   npx tsx scripts/validate-data.ts <データのディレクトリ> <予定表のファイル>   （テスト用。省略時は data/ と crawl/watch.json）
// 見直しの予定表（crawl/watch.json、D-052）も、ここで一緒に確かめる。
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { todayJst } from "../src/lib/date.ts";
import type { ExhibitionForStatus } from "../src/lib/status.ts";
import { formatIssue, validateData, type RawData } from "../src/lib/validate.ts";
import { loadCrawlConfig } from "./crawl/targets.ts";
import { checkWatch, uncoveredFamousSwords } from "./watch/watch-lib.ts";

const root = resolve(import.meta.dirname, "..");
const dataDir = resolve(process.argv[2] ?? resolve(root, "data"));
const watchPath = resolve(process.argv[3] ?? resolve(root, "crawl", "watch.json"));

function readJson(file: string, path = resolve(dataDir, file)): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf-8"));
  } catch (error) {
    console.error(`✖ ${file} を読み込めませんでした: ${(error as Error).message}`);
    process.exit(1);
  }
}

const raw: RawData = {
  venues: readJson("venues.json"),
  smiths: readJson("smiths.json"),
  swords: readJson("swords.json"),
  exhibitions: readJson("exhibitions.json"),
  famousSwords: readJson("famous-swords.json"),
  lostSwords: readJson("lost-swords.json"),
  swordGroups: readJson("sword-groups.json"),
};

const today = todayJst();
const { errors, warnings } = validateData(raw, today);

const watchFile = "crawl/watch.json";
const ids = (items: unknown) => new Set((items as { id: string }[]).map((x) => x.id));
const watchRaw = readJson(watchFile, watchPath);
const watchErrors: string[] = [];
const watchWarnings: string[] = [];
// data/ に誤りがあると参照を正しく確かめられないので、先に data/ を直してもらう
if (errors.length === 0) {
  const watch = checkWatch(watchRaw, {
    swordIds: ids(raw.swords),
    venueIds: ids(raw.venues),
    crawledVenueIds: new Set(loadCrawlConfig(resolve(root, "crawl", "targets.json")).targets.map((t) => t.venue_id)),
  });
  watchErrors.push(...watch.errors.map((e) => `  ${watchFile} [${e.target}] ${e.message}`));
  if (watch.errors.length === 0) {
    const famous = (raw.famousSwords as { sword_ids: string[] }).sword_ids;
    for (const id of uncoveredFamousSwords(famous, watch.items, raw.exhibitions as ExhibitionForStatus[], today)) {
      watchWarnings.push(`  ${watchFile} [${id}] 次の予定のない有名な刀が、見直しの予定表に載っていません`);
    }
  }
}
const errorLines = [...errors.map(formatIssue), ...watchErrors];
const warningLines = [...warnings.map(formatIssue), ...watchWarnings];

console.log(`データ検証（基準日: ${today}・日本時間）`);

if (warningLines.length > 0) {
  console.warn(`\n⚠ 警告 ${warningLines.length}件`);
  for (const line of warningLines) console.warn(line);
}

if (errorLines.length > 0) {
  console.error(`\n✖ エラー ${errorLines.length}件`);
  for (const line of errorLines) console.error(line);
  console.error("\nデータにエラーがあるため、検証に失敗しました。");
  process.exit(1);
}

console.log(`\n✔ エラーはありません（警告 ${warningLines.length}件）`);
