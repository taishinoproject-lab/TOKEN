// @ts-check
// サイトで使う書体（Inter と Noto Sans JP）を、ビルドの最後に、サイトに出てくる字だけの小さなファイルに作り直す（D-046）。
// もとの書体は npm の @fontsource-variable/*。字の形・太さ・詰めの情報はそのまま残し、使わない字だけを抜く。
//
// - 使う字は、できあがったページから毎回集める。データが増えて新しい字が出ても、人が直す所はない。
// - どのページでも使う字と、そうでない字を別のファイルに分ける。ブラウザは unicode-range を見て、そのページに要るファイルだけを読む。
// - サイトに出てこない字（検索窓に入れた字など）は、端末の書体で出る。訪剣帖だけは、メモを書くので、もとの書体も読む（visits.astro）。
// - npm run dev では作り直さず、もとの書体をそのまま使う。
//
// astro.config.mjs から読むため、TypeScript ではなく .mjs にしている（lastmod.mjs と同じ）。
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
// @ts-expect-error 型の定義が付いていない部品
import subsetFont from "subset-font";

const require = createRequire(import.meta.url);

/** もとの書体。global.css の --font-sans に書いた名前で使う */
export const FONT_PACKAGES = ["@fontsource-variable/inter", "@fontsource-variable/noto-sans-jp"];

/** キーボードからそのまま打てる英数字と記号。ページに出てこなくても入れておく（空白は、行の高さを決めるのにも使われる） */
const ASCII = Array.from({ length: 0x7f - 0x20 }, (_, i) => String.fromCharCode(0x20 + i));

/** 縦書きの情報など、このサイトの表示に使わない部分。ファイルごとに付くので、抜くと全体で1割ほど小さくなる */
const UNUSED_TABLES = ["vhea", "vmtx", "BASE", "STAT"];

/**
 * もとの書体の分割ファイル1つ
 * @typedef {{ family: string, weight: string, file: string, ranges: [number, number][] }} Face
 */

/**
 * もとの書体の CSS から、分割ファイルと、それぞれが受け持つ字の範囲を読む
 * @param {string} css
 * @param {string} dir CSS のある場所
 * @returns {Face[]}
 */
export function parseFaces(css, dir) {
  return [...css.matchAll(/@font-face\s*\{(.*?)\}/gs)].map(([, body]) => {
    const pick = (/** @type {RegExp} */ re) => {
      const found = re.exec(body)?.[1];
      if (!found) throw new Error(`書体の CSS の形が、想定と違います: ${body.slice(0, 200)}`);
      return found;
    };
    return {
      family: pick(/font-family:\s*'([^']+)'/),
      weight: pick(/font-weight:\s*([^;]+);/),
      file: join(dir, pick(/url\(([^)]+)\)/)),
      ranges: pick(/unicode-range:\s*([^;]+);/)
        .split(",")
        .map((part) => {
          const [from, to = from] = part.trim().slice(2).split("-").map((h) => Number.parseInt(h, 16));
          return [from, to];
        }),
    };
  });
}

/** @param {string} html */
const decode = (html) =>
  html
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replaceAll("&nbsp;", "\u00a0");

/** ページを開いたときに画面に出る字（タグ・スクリプト・CSS を除く） @param {string} html */
export const visibleChars = (html) =>
  new Set(decode(html.slice(html.indexOf("<body")).replace(/<(script|style)\b.*?<\/\1>/gs, "").replace(/<[^>]*>/g, "")));

/**
 * 漢字を、ページでの使われ方で組に分ける。小さい番号ほど、多くのページで使う
 * @param {{ path: string, chars: Set<string> }[]} pages path は "index.html" や "swords/index.html"
 * @returns {(char: string) => number}
 */
export function tierOf(pages) {
  const count = new Map();
  const top = new Set();
  const lists = new Set();
  for (const { path, chars } of pages) {
    const depth = path.replace(/(index)?\.html$/, "").split("/").filter(Boolean).length;
    for (const char of chars) {
      count.set(char, (count.get(char) ?? 0) + 1);
      if (depth === 0) top.add(char);
      if (depth === 1) lists.add(char);
    }
  }
  return (char) => {
    if (!/\p{Script=Han}/u.test(char)) return 0; // かな・英数字・記号は、となりの字との詰めがあるので、1つのファイルのままにする
    if (top.has(char) || (count.get(char) ?? 0) >= pages.length / 4) return 0; // トップと、4分の1以上のページで使う字
    if (lists.has(char)) return 1; // 目録・展覧会・基礎知識など、一覧のページで使う字
    return count.has(char) ? 2 : 3; // 刀や展覧会ごとのページだけで使う字／操作したあとに出るかもしれない字
  };
}

/** @param {string[]} chars */
function unicodeRange(chars) {
  const codes = chars.map((c) => c.codePointAt(0) ?? 0).sort((a, b) => a - b);
  /** @type {[number, number][]} */
  const ranges = [];
  for (const code of codes) {
    const last = ranges.at(-1);
    if (last && last[1] === code - 1) last[1] = code;
    else ranges.push([code, code]);
  }
  return ranges.map(([a, b]) => `U+${a.toString(16)}${a === b ? "" : `-${b.toString(16)}`}`).join(",");
}

/** @param {string | Buffer} data */
const hash = (data) => createHash("sha256").update(data).digest("base64url").slice(0, 8);

/**
 * 使う字だけの書体と、それを読む CSS を作る
 * @param {Set<string>} chars 使う字のすべて
 * @param {(char: string) => number} tier 字の組
 */
export async function buildFonts(chars, tier) {
  /** @type {{ name: string, data: Buffer, chars: string[] }[]} */
  const files = [];
  const css = [];
  const visible = [...chars].filter((c) => !/\p{C}/u.test(c)).sort(); // 改行など、形のない字は除く
  /** どの書体にもない字。端末の書体で出る */
  const missing = new Set(visible);
  for (const pkg of FONT_PACKAGES) {
    const cssPath = require.resolve(`${pkg}/wght.css`);
    const faces = parseFaces(await readFile(cssPath, "utf8"), dirname(cssPath));
    const covers = (/** @type {Face} */ face, /** @type {string} */ char) => {
      const code = char.codePointAt(0) ?? 0;
      return face.ranges.some(([from, to]) => code >= from && code <= to);
    };
    /** @type {Map<string, { face: Face, chars: string[] }>} 分割ファイルと組ごとの字 */
    const groups = new Map();
    for (const char of visible) {
      if (pkg !== FONT_PACKAGES[0] && ASCII.includes(char)) continue; // 英数字は、先に書いてある Inter で出る
      // 範囲が重なる字は、先に書いてある細かい分割を使う（最後の英字用の分割は、「※」のように字形のない字まで範囲に含めているため）
      const face = faces.find((f) => covers(f, char));
      if (!face) continue;
      missing.delete(char);
      const key = `${face.file} ${tier(char)}`;
      const group = groups.get(key) ?? { face, chars: [] };
      group.chars.push(char);
      groups.set(key, group);
    }
    for (const { face, chars: own } of groups.values()) {
      const data = await subsetFont(await readFile(face.file), own.join(""), { targetFormat: "woff2", dropTables: UNUSED_TABLES });
      const name = `font.${hash(data)}.woff2`;
      files.push({ name, data, chars: own });
      css.push(
        `@font-face{font-family:"${face.family}";font-display:swap;font-weight:${face.weight};src:url(${name}) format("woff2");unicode-range:${unicodeRange(own)}}`,
      );
    }
  }
  return { files, css: css.join("\n"), missing: [...missing] };
}

/** もとの書体の著作権とライセンスの文書。書体を配るときに、一緒に置く決まりになっている（SIL Open Font License 1.1 の 2） */
async function licenses() {
  const texts = await Promise.all(FONT_PACKAGES.map(async (pkg) => `${pkg}\n\n${await readFile(join(dirname(require.resolve(`${pkg}/wght.css`)), "LICENSE"), "utf8")}`));
  return `このサイトの書体は、次の書体から、使う字だけを抜き出したものです。\n\n${texts.join("\n\n\n")}`;
}

/** @returns {import("astro").AstroIntegration} */
export default function siteFonts() {
  return {
    name: "site-fonts",
    hooks: {
      "astro:config:setup": ({ command, injectScript }) => {
        if (command === "dev") injectScript("page-ssr", FONT_PACKAGES.map((pkg) => `import "${pkg}/wght.css";`).join("\n"));
      },
      "astro:build:done": async ({ dir, logger }) => {
        const start = Date.now();
        const dist = fileURLToPath(dir);
        const paths = (await readdir(dist, { recursive: true })).map((p) => p.replaceAll("\\", "/"));
        const chars = new Set(ASCII);
        const pages = [];
        for (const path of paths.filter((p) => /\.(html|js|css|json)$/.test(p))) {
          const text = await readFile(join(dist, path), "utf8");
          for (const char of path.endsWith(".html") ? decode(text) : text) chars.add(char);
          if (path.endsWith(".html")) pages.push({ path, html: text, chars: visibleChars(text) });
        }
        const { files, css, missing } = await buildFonts(chars, tierOf(pages));

        const sheet = `/* 著作権とライセンス: /_astro/fonts-license.txt */\n${css}\n`;
        const sheetName = `fonts.${hash(sheet)}.css`;
        await mkdir(join(dist, "_astro"), { recursive: true });
        for (const file of files) await writeFile(join(dist, "_astro", file.name), file.data);
        await writeFile(join(dist, "_astro", sheetName), sheet);
        await writeFile(join(dist, "_astro", "fonts-license.txt"), await licenses());
        for (const { path, html } of pages) {
          if (!html.includes("</head>")) throw new Error(`書体の CSS を入れる場所がありません: ${path}`);
          await writeFile(join(dist, path), html.replace("</head>", `<link rel="stylesheet" href="/_astro/${sheetName}"></head>`));
        }

        const kb = Math.round(files.reduce((sum, f) => sum + f.data.length, 0) / 1024);
        logger.info(`書体を作りました: ${files.length}ファイル、合わせて ${kb}KB（${((Date.now() - start) / 1000).toFixed(1)}秒）`);
        if (missing.length > 0) logger.info(`もとの書体にないので、端末の書体で出る字: ${missing.join(" ")}`);
      },
    },
  };
}
