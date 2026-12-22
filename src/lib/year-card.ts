// 「その年に会えた刀」の画像（D-037）に載せる内容の組み立てと、刀の名の並べ方。
// 描画（year-card-draw.ts）からは切り離し、ここで単体テストする。画像は文字だけで組み、刀の写真は使わない（D-003）。
import { columnHeight, splitColumns, verticalChars } from "./vertical";
import type { Visit, VisitSword } from "./visits";

/** 記録のある年（新しい順） */
export function visitYears(visits: readonly Pick<Visit, "date">[]): string[] {
  return [...new Set(visits.map((v) => v.date.slice(0, 4)))].sort().reverse();
}

export interface YearSummary {
  year: string;
  /** 会えた刀（先に会えた順。同じ刀は1回だけ） */
  swords: VisitSword[];
  /** 訪れた館の名（先に訪れた順。同じ館は1回だけ） */
  venues: string[];
  /** 訪れた展覧会の数（同じ展覧会は1回だけ） */
  exhibitionCount: number;
}

export function yearSummary(visits: readonly Visit[], year: string): YearSummary {
  const inYear = visits
    .filter((v) => v.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const swords = new Map<string, VisitSword>();
  const venues = new Map<string, string>();
  for (const v of inYear) {
    if (!venues.has(v.venueId)) venues.set(v.venueId, v.venueName);
    for (const s of v.swords ?? []) if (!swords.has(s.id)) swords.set(s.id, s);
  }
  return {
    year,
    swords: [...swords.values()],
    venues: [...venues.values()],
    exhibitionCount: new Set(inYear.map((v) => v.exhibitionId)).size,
  };
}

export interface YearCardName {
  text: string;
  /** 筆の書体で書く候補（号）か */
  isGo: boolean;
}

export interface YearCardContent {
  title: string;
  /** 縦書きで並べる名 */
  names: YearCardName[];
  /** 入りきらない名を数えるときの単位（「ほか○口」） */
  unit: string;
  stats: { label: string; value: number; unit: string }[];
}

/** 画像に載せる内容。会えた刀の記録がない年は、訪れた館の名を並べる */
export function yearCardContent({ year, swords, venues, exhibitionCount }: YearSummary): YearCardContent {
  const visited = [
    { label: "訪れた館", value: venues.length, unit: "館" },
    { label: "展覧会", value: exhibitionCount, unit: "件" },
  ];
  return swords.length > 0
    ? {
        title: `${year}年に会えた刀`,
        names: swords.map((s) => ({ text: s.heading, isGo: s.isGo })),
        unit: "口",
        stats: [{ label: "会えた刀", value: swords.length, unit: "口" }, ...visited],
      }
    : {
        title: `${year}年に訪れた館`,
        names: venues.map((text) => ({ text, isGo: false })),
        unit: "館",
        stats: visited,
      };
}

// ---------- 刀の名の並べ方（縦書き、右から左へ。入りきらなければ下の段へ） ----------

/** 文字の送り（文字の大きさに対する比） */
export const NAME_LINE_HEIGHT = 1.12;
const SIZE_MAX = 120;
/** スマホの画面（幅 375px）で読める大きさの下限 */
const SIZE_MIN = 32;
const SIZE_STEP = 4;
const ROWS_MAX = 3;
/** この文字数までの名・語は、途中で行を分けない（号は、いちばん長いもので7文字） */
const ONE_COLUMN_CHARS = 8;
/** 名の最大の文字数。超えた分は「…」にする */
const NAME_MAX = 24;
/** 名どうしの間と、2行に分けたときの行の間（文字の大きさに対する比） */
const NAME_GAP = 0.7;
const COLUMN_GAP = 0.12;
const ROW_GAP = 0.8;

export interface PlacedName {
  /** names の何番目か */
  index: number;
  /** 右から順の行。null は空白 */
  columns: (string | null)[][];
  /** 各行の中心の横の位置 */
  xs: number[];
  /** 上端 */
  y: number;
}

export interface NameLayout {
  size: number;
  placed: PlacedName[];
  /** 入りきらなかった数 */
  rest: number;
}

function nameColumns(text: string, size: number, height: number): (string | null)[][] | null {
  const all = [...text];
  const chars = verticalChars(all.length > NAME_MAX ? `${all.slice(0, NAME_MAX - 1).join("")}…` : text);
  const fits = (columns: (string | null)[][]) => columns.every((c) => columnHeight(c, size, NAME_LINE_HEIGHT) <= height);
  if (fits([chars])) return [chars];
  // 空白の位置（「太刀 銘」と銘の間など）で2行に分ける。分けた行が収まらず、短い語だけなら、銘の途中では切らずに文字を小さくする
  const spaces = chars.flatMap((c, i) => (c === null ? [i] : []));
  const atSpace = spaces.map((i) => [chars.slice(0, i), chars.slice(i + 1)]).filter(fits).pop();
  const longestWord = Math.max(...[...spaces, chars.length].map((end, i) => end - (i === 0 ? 0 : spaces[i - 1] + 1)));
  if (chars.length <= ONE_COLUMN_CHARS || (!atSpace && longestWord <= ONE_COLUMN_CHARS)) return null;
  const two = atSpace ?? splitColumns(chars, 2);
  return fits(two) ? two : null;
}

/** 決めた大きさと段の数で、先頭から入るだけ並べる。段の高さに収まらない名があれば null */
function placeNames(names: readonly string[], size: number, rows: number, width: number, height: number): NameLayout | null {
  const rowHeight = (height - size * ROW_GAP * (rows - 1)) / rows;
  const placed: PlacedName[] = [];
  let row = 0;
  let used = 0;
  let widest = 0;
  for (const [index, name] of names.entries()) {
    const columns = nameColumns(name, size, rowHeight);
    if (!columns) return null;
    const blockWidth = size * (columns.length + COLUMN_GAP * (columns.length - 1));
    if (used > 0 && used + size * NAME_GAP + blockWidth > width) {
      row++;
      used = 0;
      if (row >= rows) break;
    }
    const start = used > 0 ? used + size * NAME_GAP : 0;
    used = start + blockWidth;
    widest = Math.max(widest, used);
    placed.push({
      index,
      columns,
      xs: columns.map((_, i) => width - start - size * (0.5 + i * (1 + COLUMN_GAP))),
      y: row * (rowHeight + size * ROW_GAP),
    });
  }
  // 全体を枠の中央に寄せる（横は、いちばん長い段に合わせる）
  const bottom = Math.max(0, ...placed.map((p) => p.y + Math.max(...p.columns.map((c) => columnHeight(c, size, NAME_LINE_HEIGHT)))));
  const dx = (width - widest) / 2;
  const dy = (height - bottom) / 2;
  return {
    size,
    placed: placed.map((p) => ({ ...p, xs: p.xs.map((x) => x - dx), y: p.y + dy })),
    rest: names.length - placed.length,
  };
}

/**
 * 名を枠に並べる。すべて入るうちで、いちばん大きな文字にする。
 * 最小の文字でも入りきらなければ、「ほか○口」の場所（restHeight）を空けて、入る分だけを並べる。
 */
export function layoutNames(
  names: readonly string[],
  box: { width: number; height: number; restHeight: number },
): NameLayout {
  for (let size = SIZE_MAX; size >= SIZE_MIN; size -= SIZE_STEP) {
    for (let rows = 1; rows <= ROWS_MAX; rows++) {
      const layout = placeNames(names, size, rows, box.width, box.height);
      if (layout?.rest === 0) return layout;
    }
  }
  let best: NameLayout = { size: SIZE_MIN, placed: [], rest: names.length };
  for (let rows = 1; rows <= ROWS_MAX; rows++) {
    const layout = placeNames(names, SIZE_MIN, rows, box.width, box.height - box.restHeight);
    if (layout && layout.rest < best.rest) best = layout;
  }
  return best;
}
