// 縦書きの組み方。訪剣帖の「会えた刀の画像」（year-card-draw.ts）で使う。

/**
 * 縦に並べるときに形を変える文字。canvas は縦書きに対応していないため、
 * 1文字ずつ縦に積む。そのとき、括弧や長音は縦書き用の字形に置き換える。
 */
const VERTICAL_FORMS: Record<string, string> = {
  "（": "︵",
  "）": "︶",
  "(": "︵",
  ")": "︶",
  "「": "﹁",
  "」": "﹂",
  "『": "﹃",
  "』": "﹄",
  "【": "︻",
  "】": "︼",
  "〔": "︹",
  "〕": "︺",
  "ー": "︱",
  "－": "︱",
  "—": "︱",
  "―": "︱",
  "…": "︙",
  "、": "︑",
  "。": "︒",
  "〜": "︴",
  "～": "︴",
};

/** 縦に並べる1文字ずつの配列。空白は null（少し間を空ける）。 */
export function verticalChars(text: string): (string | null)[] {
  const out: (string | null)[] = [];
  for (const char of text.trim()) {
    if (/\s/u.test(char)) {
      if (out.length > 0 && out[out.length - 1] !== null) out.push(null);
      continue;
    }
    out.push(VERTICAL_FORMS[char] ?? char);
  }
  return out;
}

/** 1列の高さ（px）。空白は文字の半分の高さで数える */
export function columnHeight(column: readonly (string | null)[], size: number, lineHeight: number): number {
  return column.reduce((h, c) => h + (c === null ? size * 0.5 : size * lineHeight), 0);
}

/** 文字の並びを n 列に分ける。空白の位置で区切れるならそこで、区切れなければ文字数で等分する。 */
export function splitColumns(chars: readonly (string | null)[], n: number): (string | null)[][] {
  if (n <= 1) return [trimNulls([...chars])];
  const words: (string | null)[][] = [];
  let current: (string | null)[] = [];
  for (const c of chars) {
    if (c === null) {
      if (current.length > 0) words.push(current);
      current = [];
    } else current.push(c);
  }
  if (current.length > 0) words.push(current);

  const total = chars.filter((c) => c !== null).length;
  const target = Math.ceil(total / n);
  // 空白で区切った語を、1列が target 文字を超えないように詰める
  const columns: (string | null)[][] = [];
  let col: (string | null)[] = [];
  let count = 0;
  for (const word of words) {
    if (count > 0 && count + word.length > target) {
      columns.push(col);
      col = [];
      count = 0;
    }
    if (col.length > 0) col.push(null);
    col.push(...word);
    count += word.length;
  }
  if (col.length > 0) columns.push(col);
  if (columns.length <= n && columns.every((c) => c.filter((x) => x !== null).length <= target)) {
    return columns.map(trimNulls);
  }
  // 1語が長すぎるときは、空白を無視して文字数で等分する
  const flat = chars.filter((c): c is string => c !== null);
  const result: (string | null)[][] = [];
  for (let i = 0; i < flat.length; i += target) result.push(flat.slice(i, i + target));
  return result;
}

function trimNulls(column: (string | null)[]): (string | null)[] {
  let start = 0;
  let end = column.length;
  while (start < end && column[start] === null) start++;
  while (end > start && column[end - 1] === null) end--;
  return column.slice(start, end);
}
