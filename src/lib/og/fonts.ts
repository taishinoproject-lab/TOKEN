// シェア用画像（T-208）に使う書体。サイトと同じ Noto Sans JP を、npm のパッケージ（@fontsource/noto-sans-jp）から読む。
// ページで使う可変の書体（woff2）は satori が読めないため、太さごとに分かれた woff を使う。
// 書体は SIL Open Font License 1.1。画像の中の文字の形として使うだけで、このファイルは公開するサイトには入らない。
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

/** 大きな見出し（200）、本文（400）、小さな見出しとロゴ（700）。サイトの文字の太さに合わせる */
export const OG_WEIGHTS = [200, 400, 700] as const;

export interface LoadedOgFont {
  name: string;
  data: Buffer;
  weight: (typeof OG_WEIGHTS)[number];
  style: "normal";
}

const DIR = resolve(process.cwd(), "node_modules/@fontsource/noto-sans-jp/files");

const read = (subset: string, weight: number) => readFile(resolve(DIR, `noto-sans-jp-${subset}-${weight}-normal.woff`));

export function loadOgFonts(): Promise<LoadedOgFont[]> {
  return Promise.all(
    OG_WEIGHTS.flatMap((weight) =>
      ["latin", "japanese"].map(async (subset) => ({
        name: `noto-${subset}`,
        weight,
        style: "normal" as const,
        data: await read(subset, weight),
      })),
    ),
  );
}

/** 「U+25a1,U+3000-3010」の形の範囲に、その文字が入っているか */
export function inUnicodeRange(char: string, range: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return range.split(",").some((part) => {
    const [from, to = from] = part.trim().replace(/^U\+/i, "").split("-").map((h) => Number.parseInt(h, 16));
    return code >= from && code <= to;
  });
}

let rangesPromise: Promise<[string, string][]> | null = null;

/** 上の書体にない字（「刁」など）が出たときに、その字を含む分割ファイルを探して足す。どこにもない字は警告を出す */
export async function loadExtraFonts(text: string): Promise<LoadedOgFont[]> {
  rangesPromise ??= readFile(resolve(DIR, "../unicode.json"), "utf8").then((json) =>
    Object.entries(JSON.parse(json) as Record<string, string>).filter(([key]) => key.startsWith("[")),
  );
  const ranges = await rangesPromise;
  const subsets = new Set<string>();
  for (const char of text) {
    const key = ranges.find(([, range]) => inUnicodeRange(char, range))?.[0];
    if (key) subsets.add(key.slice(1, -1));
    else console.warn(`シェア用画像の書体にない字があります: ${char}`);
  }
  return Promise.all(
    [...subsets].flatMap((subset) =>
      OG_WEIGHTS.map(async (weight) => ({
        name: `noto-extra-${subset}`,
        weight,
        style: "normal" as const,
        data: await read(subset, weight),
      })),
    ),
  );
}
