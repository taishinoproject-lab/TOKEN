// 「その年に会えた刀」の画像（D-037）に載せる内容の組み立てと、刀の名の並べ方。
// 描画（year-card-draw.ts）からは切り離し、ここで単体テストする。画像は文字だけで組み、刀の写真は使わない（D-003）。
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

export interface YearCardContent {
  title: string;
  /** 並べる名（刀、または館） */
  names: string[];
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
        names: swords.map((s) => s.heading),
        unit: "口",
        stats: [{ label: "会えた刀", value: swords.length, unit: "口" }, ...visited],
      }
    : {
        title: `${year}年に訪れた館`,
        names: venues,
        unit: "館",
        stats: visited,
      };
}

// ---------- 名の並べ方（横書き、上から下へ。1列に入りきらなければ列を増やす） ----------

/** 1行の高さ（文字の大きさに対する比）。行の間に細い線を引く */
export const NAME_ROW_HEIGHT = 1.8;
/** 列の間（px） */
export const NAME_COLUMN_GAP = 48;
const SIZE_MAX = 84;
/** スマホの画面（幅 375px）で読める大きさの下限 */
const SIZE_MIN = 32;
const SIZE_STEP = 4;
const COLUMNS_MAX = 2;

export interface NameLayout {
  size: number;
  columns: number;
  /** 並べる名。長すぎる名は「…」で切る */
  placed: { text: string; x: number; y: number; width: number }[];
  /** 入りきらなかった数 */
  rest: number;
}

/**
 * 名を枠に並べる。すべて入るうちで、いちばん大きな文字にする。
 * 最小の文字でも入りきらなければ、最後の1つ分を「ほか○口」のために空けて、入る分だけを並べる。
 * @param measure 文字の大きさを1としたときの、名の幅
 */
export function layoutNames(
  names: readonly string[],
  box: { width: number; height: number },
  measure: (text: string) => number,
): NameLayout {
  const widest = Math.max(0, ...names.map(measure));
  const columnWidth = (columns: number) => (box.width - NAME_COLUMN_GAP * (columns - 1)) / columns;
  const rowsOf = (size: number) => Math.floor(box.height / (size * NAME_ROW_HEIGHT));

  const place = (size: number, columns: number, count: number): NameLayout => {
    const width = columnWidth(columns);
    const rows = rowsOf(size);
    return {
      size,
      columns,
      placed: names.slice(0, count).map((name, i) => ({
        text: cutToWidth(name, width / size, measure),
        x: Math.floor(i / rows) * (width + NAME_COLUMN_GAP),
        y: (i % rows) * size * NAME_ROW_HEIGHT,
        width,
      })),
      rest: names.length - count,
    };
  };

  for (let size = SIZE_MAX; size >= SIZE_MIN; size -= SIZE_STEP) {
    for (let columns = 1; columns <= COLUMNS_MAX; columns++) {
      if (names.length <= rowsOf(size) * columns && widest * size <= columnWidth(columns)) return place(size, columns, names.length);
    }
  }
  // 名が長いか、数が多い。最小の文字で並べ、長い名は切る
  for (let columns = 1; columns <= COLUMNS_MAX; columns++) {
    if (names.length <= rowsOf(SIZE_MIN) * columns) return place(SIZE_MIN, columns, names.length);
  }
  return place(SIZE_MIN, COLUMNS_MAX, rowsOf(SIZE_MIN) * COLUMNS_MAX - 1);
}

function cutToWidth(text: string, width: number, measure: (text: string) => number): string {
  if (measure(text) <= width) return text;
  const chars = [...text];
  while (chars.length > 1 && measure(`${chars.join("")}…`) > width) chars.pop();
  return `${chars.join("")}…`;
}
