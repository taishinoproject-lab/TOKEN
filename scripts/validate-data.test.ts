// 検証スクリプトをコマンドとして実行し、終了コードと出力を確かめる。
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const script = join(root, "scripts", "validate-data.ts");

let workDir: string | undefined;

function copyData(): string {
  workDir = mkdtempSync(join(tmpdir(), "token-validate-"));
  cpSync(join(root, "data"), workDir, { recursive: true });
  return workDir;
}

function runScript(dataDir?: string, watchPath?: string) {
  // Windows でも動くように、.bin/tsx ではなく node に tsx を読み込ませて実行する
  const args = ["--import", "tsx", script, ...(dataDir ? [dataDir] : []), ...(watchPath ? [watchPath] : [])];
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: "utf-8" });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

afterEach(() => {
  if (workDir) rmSync(workDir, { recursive: true, force: true });
  workDir = undefined;
});

describe("scripts/validate-data.ts", () => {
  it("リポジトリの data/ はエラーなしで通る", () => {
    const { status, output } = runScript();
    expect(output).toContain("エラーはありません");
    expect(status).toBe(0);
  });

  it("参照切れがあると終了コード 1 で失敗する", () => {
    const dir = copyData();
    const path = join(dir, "exhibitions.json");
    const exhibitions = JSON.parse(readFileSync(path, "utf-8"));
    exhibitions[0].venue_id = "no-such-venue";
    writeFileSync(path, JSON.stringify(exhibitions));

    const { status, output } = runScript(dir);
    expect(status).toBe(1);
    expect(output).toContain('venue_id の館 "no-such-venue" が存在しません');
  });

  it("famous-swords.json に存在しないIDがあると失敗する", () => {
    const dir = copyData();
    writeFileSync(join(dir, "famous-swords.json"), JSON.stringify({ sword_ids: ["no-such-sword"] }));
    const { status, output } = runScript(dir);
    expect(status).toBe(1);
    expect(output).toContain('sword_ids の刀剣 "no-such-sword" が存在しません');
  });

  it("JSON として読めないファイルがあると失敗する", () => {
    const dir = copyData();
    writeFileSync(join(dir, "swords.json"), "[{");
    const { status, output } = runScript(dir);
    expect(status).toBe(1);
    expect(output).toContain("swords.json を読み込めませんでした");
  });

  it("見直しの予定表に存在しないIDがあると失敗し、有名な刀が載っていないと警告する（D-052）", () => {
    const dir = copyData();
    const path = join(dir, "watch.json");
    const watch = JSON.parse(readFileSync(join(root, "crawl", "watch.json"), "utf-8"));

    writeFileSync(path, JSON.stringify({ items: [{ ...watch.items[0], sword_ids: ["no-such-sword"] }] }));
    const broken = runScript(dir, path);
    expect(broken.status).toBe(1);
    expect(broken.output).toContain('sword_ids の刀剣 "no-such-sword" が存在しません');

    writeFileSync(join(dir, "exhibitions.json"), "[]");
    writeFileSync(path, JSON.stringify({ items: [] }));
    const empty = runScript(dir, path);
    expect(empty.status).toBe(0);
    expect(empty.output).toContain("次の予定のない有名な刀が、見直しの予定表に載っていません");
  });
});
