// リンク切れの検出（D-029）の、ネットワークを使わない部分。
// data/*.json から URL を集め、確認の結果を分類し、Issue の本文を組み立てる。

/** URL がデータのどこに書かれているか */
export interface LinkLocation {
  /** data/ からのファイル名（例: exhibitions.json） */
  file: string;
  /** 刀剣・刀匠・展覧会・館の ID */
  id: string;
  /** 項目の場所（例: sources[0].url、official_url） */
  field: string;
}

export interface CollectedLink {
  url: string;
  locations: LinkLocation[];
}

/** URL を持つ項目の名前（`url` と、`_url` で終わるもの） */
function isUrlKey(key: string): boolean {
  return key === "url" || key.endsWith("_url");
}

function walk(value: unknown, path: string, onUrl: (field: string, url: string) => void): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => walk(item, `${path}[${i}]`, onUrl));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      const childPath = path ? `${path}.${key}` : key;
      if (isUrlKey(key) && typeof child === "string") onUrl(childPath, child);
      else walk(child, childPath, onUrl);
    }
  }
}

/**
 * data/*.json の中身から、http(s) の URL を重複なしで集める。
 * files は { ファイル名: JSON の配列 }。各要素は id を持つ。
 */
export function collectLinks(files: Record<string, unknown>): CollectedLink[] {
  const byUrl = new Map<string, LinkLocation[]>();
  for (const [file, records] of Object.entries(files)) {
    if (!Array.isArray(records)) continue;
    for (const record of records) {
      const id = typeof (record as { id?: unknown })?.id === "string" ? (record as { id: string }).id : "?";
      walk(record, "", (field, url) => {
        if (!/^https?:\/\//.test(url)) return;
        const list = byUrl.get(url) ?? [];
        list.push({ file, id, field });
        byUrl.set(url, list);
      });
    }
  }
  return [...byUrl.entries()]
    .map(([url, locations]) => ({ url, locations }))
    .sort((a, b) => a.url.localeCompare(b.url));
}

/**
 * broken: ページがなくなった（404・410、ドメインが見つからない）。Issue で知らせる
 * warning: 一時的かもしれない（403・429・5xx・タイムアウト・通信エラー）。Issue の本文に参考として載せる
 * skipped: robots.txt で禁止されているため確かめていない
 */
export type LinkStatus = "ok" | "broken" | "warning" | "skipped";

export interface CheckOutcome {
  /** 最後に受け取った HTTP の状態コード。通信エラーなら undefined */
  status?: number;
  /** 通信エラーの内容（例: ENOTFOUND、timeout） */
  error?: string;
  /** robots.txt で禁止されていた */
  disallowed?: boolean;
}

export function classify(outcome: CheckOutcome): LinkStatus {
  if (outcome.disallowed) return "skipped";
  if (outcome.status !== undefined) {
    if (outcome.status >= 200 && outcome.status < 400) return "ok";
    if (outcome.status === 404 || outcome.status === 410) return "broken";
    return "warning";
  }
  if (outcome.error && outcome.error.includes("ENOTFOUND")) return "broken";
  return "warning";
}

export interface LinkResult extends CollectedLink {
  outcome: CheckOutcome;
  status: LinkStatus;
}

export interface LinkSummary {
  total: number;
  ok: number;
  broken: number;
  warning: number;
  skipped: number;
}

export function summarize(results: readonly LinkResult[]): LinkSummary {
  const s: LinkSummary = { total: results.length, ok: 0, broken: 0, warning: 0, skipped: 0 };
  for (const r of results) s[r.status]++;
  return s;
}

function describeOutcome(o: CheckOutcome): string {
  if (o.disallowed) return "robots.txt で禁止";
  if (o.status !== undefined) return `HTTP ${o.status}`;
  return o.error ?? "通信エラー";
}

function describeLocations(locations: readonly LinkLocation[]): string {
  const shown = locations.slice(0, 5).map((l) => `\`data/${l.file}\` の \`${l.id}\`（${l.field}）`);
  const rest = locations.length > 5 ? ` ほか${locations.length - 5}か所` : "";
  return shown.join("、") + rest;
}

/** Issue の本文（Markdown）を作る */
export function buildIssueBody(results: readonly LinkResult[], date: string): string {
  const s = summarize(results);
  const lines: string[] = [];
  lines.push(`## リンクの確認（${date}）`);
  lines.push("");
  lines.push(
    "GitHub Actions が、`data/*.json` に書かれた公式ページ・出典の URL を開いて確かめました（週1回）。",
  );
  lines.push("");
  lines.push(`確認 ${s.total}件：問題なし ${s.ok} / **切れている ${s.broken}** / 一時的かもしれない ${s.warning} / 見送り ${s.skipped}`);
  lines.push("");
  const broken = results.filter((r) => r.status === "broken");
  lines.push(`### 切れているリンク（${broken.length}件）`);
  lines.push("");
  if (broken.length === 0) lines.push("なし");
  for (const r of broken) {
    lines.push(`- ${r.url} — ${describeOutcome(r.outcome)}`);
    lines.push(`  - 書かれている場所: ${describeLocations(r.locations)}`);
  }
  lines.push("");
  lines.push("**直し方**: 館の公式サイトで、同じ情報が載っている新しいページを探し、`url` を差し替える（`retrieved_at` は見た日にする）。見つからないときは、ほかの公式な出典に替えて `confidence` を `\"unverified\"` にする。`url` と `official_url` は必須の項目なので、`null` にしたり空にしたりしない（検査で失敗する）。`list_url`・`flyer_url`・`official_image_url` と、館の `guide_url`・`access_url`・`nearest_station`・`photography` は、項目ごと消してよい。手順は `docs/self-maintenance.md` の「5. 困ったとき」。");
  lines.push("");
  const warnings = results.filter((r) => r.status === "warning");
  lines.push(`<details><summary>一時的かもしれないもの（${warnings.length}件）— 次の週も出るなら確かめる</summary>`);
  lines.push("");
  for (const r of warnings) lines.push(`- ${r.url} — ${describeOutcome(r.outcome)}（${describeLocations(r.locations)}）`);
  if (warnings.length === 0) lines.push("なし");
  lines.push("");
  lines.push("</details>");
  const skipped = results.filter((r) => r.status === "skipped");
  if (skipped.length > 0) {
    lines.push("");
    lines.push(`<details><summary>robots.txt で禁止されていて確かめていないもの（${skipped.length}件）</summary>`);
    lines.push("");
    for (const r of skipped) lines.push(`- ${r.url}`);
    lines.push("");
    lines.push("</details>");
  }
  lines.push("");
  return lines.join("\n");
}
