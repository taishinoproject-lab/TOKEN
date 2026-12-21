// 自動抽出（D-027）で使う、本文からの会期の読み取り。
// AI が答えた日付を信用せず、引用の中の数字から決定的に計算し直すために使う。
// 入力はすべて normalizeForMatch（空白なし・NFKC・波ダッシュとハイフンを統一）を通した文字列。
import { weekdayJa, type IsoDate } from "../../src/lib/date.ts";

export interface FoundRange {
  /** 正規化した本文の中での位置 */
  index: number;
  end: number;
  /** 開始日に年が書かれていれば、西暦の開始日と終了日。書かれていなければ undefined */
  dates?: { start: IsoDate; end: IsoDate };
  /** 使えない理由（年がない、実在しない日付、曜日が合わない） */
  problem?: string;
}

const ERA_BASE: Record<string, number> = { 令和: 2018, 平成: 1988, 昭和: 1925 };

/** 令和8年 → 2026。「元年」は1年とする */
export function eraToYear(era: string, year: string): number {
  return ERA_BASE[era] + (year === "元" ? 1 : Number(year));
}

const DATE_RE = new RegExp(
  [
    // 2026年10月24日 / 令和8年10月24日 / 令和8年(2026年)10月24日
    String.raw`(?:(?<!\d)(\d{4})年(?:[(](?:令和|平成)(?:\d{1,2}|元)年?[)])?|(令和|平成|昭和)(\d{1,2}|元)年(?:[(]\d{4}年?[)])?)(\d{1,2})月(\d{1,2})日`,
    // 10月24日
    String.raw`(?<!\d)(\d{1,2})月(\d{1,2})日`,
    // 2026/10/24、2026.10.24
    String.raw`(?<![\d./])(\d{4})([./])(\d{1,2})\9(\d{1,2})(?!\d)`,
    // 10/24
    String.raw`(?<![\d./])(\d{1,2})/(\d{1,2})(?![\d/])`,
  ].join("|"),
  "g",
);
// 「(土)」「(月・祝)」「(土曜日)」「Sat」と、㊏ を正規化した「土」（後ろに期間の記号が続く場合だけ）
const WEEK_RE = /^(?:[(]([月火水木金土日])(?:曜日?)?[^()~]{0,8}[)]|([月火水木金土日])(?=曜|~|-)(?:曜日?)?|(Mon|Tue|Wed|Thu|Fri|Sat|Sun))/i;
const SEPARATOR_RE = /^(?:~|-|から|より)/;

const ENGLISH_WEEKDAYS: Record<string, string> = { sun: "日", mon: "月", tue: "火", wed: "水", thu: "木", fri: "金", sat: "土" };

interface DateToken {
  index: number;
  end: number;
  year?: number;
  month: number;
  day: number;
  weekday?: string;
}

function readDates(text: string): DateToken[] {
  const out: DateToken[] = [];
  for (const m of text.matchAll(DATE_RE)) {
    const [, y1, era, eraYear, m1, d1, m2, d2, y3, _sep, m3, d3, m4, d4] = m;
    const year = y1 ? Number(y1) : era ? eraToYear(era, eraYear) : y3 ? Number(y3) : undefined;
    const token: DateToken = {
      index: m.index,
      end: m.index + m[0].length,
      ...(year === undefined ? {} : { year }),
      month: Number(m1 ?? m2 ?? m3 ?? m4),
      day: Number(d1 ?? d2 ?? d3 ?? d4),
    };
    const w = WEEK_RE.exec(text.slice(token.end, token.end + 16));
    if (w && w[0]) {
      token.end += w[0].length;
      token.weekday = w[1] ?? w[2] ?? ENGLISH_WEEKDAYS[w[3].toLowerCase()];
    }
    out.push(token);
  }
  return out;
}

function toIso(year: number, month: number, day: number): IsoDate | undefined {
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : undefined;
}

function resolveRange(from: DateToken, to: DateToken): Pick<FoundRange, "dates" | "problem"> {
  if (from.year === undefined) return { problem: "引用の開始日に年が書かれていない" };
  const start = toIso(from.year, from.month, from.day);
  // 終了日の年が省略されていれば開始日と同じ年とし、開始日より前になる場合だけ翌年とする（runbook §3.4）
  let end = toIso(to.year ?? from.year, to.month, to.day);
  if (start && end && to.year === undefined && end < start) end = toIso(from.year + 1, to.month, to.day);
  if (!start || !end) return { problem: "引用の日付が実在しない" };
  for (const [token, iso] of [[from, start], [to, end]] as const) {
    if (token.weekday && weekdayJa(iso) !== token.weekday) {
      return { problem: `引用の曜日（${token.month}月${token.day}日＝${token.weekday}）が ${iso} の曜日（${weekdayJa(iso)}）と合わない` };
    }
  }
  return { dates: { start, end } };
}

/** 「開始日 ～ 終了日」の形の期間をすべて取り出す */
export function findRanges(normalized: string): FoundRange[] {
  const tokens = readDates(normalized);
  const out: FoundRange[] = [];
  for (let i = 0; i + 1 < tokens.length; i++) {
    const [from, to] = [tokens[i], tokens[i + 1]];
    const between = normalized.slice(from.end, to.index);
    const sep = SEPARATOR_RE.exec(between);
    // 「2027.04.17 (土)2027.06.13 (日)」のように、区切りの記号がなく、年と曜日のある日付が隣り合う書き方も期間とみなす
    const adjacent = between === "" && from.year !== undefined && to.year !== undefined && from.weekday !== undefined;
    if (!adjacent && (!sep || sep[0].length !== between.length)) continue;
    out.push({ index: from.index, end: to.end, ...resolveRange(from, to) });
    i++;
  }
  return out;
}

/** 2つの期間が重なるか（終了日 null は「ずっと続く」とみなす） */
export function rangesOverlap(
  a: { start: IsoDate; end: IsoDate | null },
  b: { start: IsoDate; end: IsoDate | null },
): boolean {
  return (b.end === null || a.start <= b.end) && (a.end === null || b.start <= a.end);
}
