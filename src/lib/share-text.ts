// 共有の本文（D-037）。刀・展覧会の状態に合わせて一文を組み立てる。
// 投稿は後から読まれるため、日付は必ず入れ、今日と年が違う日付には年を付ける。
import { formatFullDate, formatMonthDayJa, type IsoDate } from "./date";
import { quoteTitle } from "./quote-title";
import type { Confidence, Exhibition } from "./schema";
import { exhibitionStatus, swordStatus, type ExhibitionForStatus } from "./status";

const CHECK_OFFICIAL = "日程は公式サイトでご確認ください。";

/** 基準の日と同じ年なら「3月18日」、違う年なら「2027年3月18日」 */
function shareDate(date: IsoDate, base: IsoDate): string {
  return date.slice(0, 4) === base.slice(0, 4) ? formatMonthDayJa(date) : formatFullDate(date);
}

/** 情報が未確認の展覧会には、公式サイトでの確認を促す一文を付ける */
function withCheck(text: string, confidence: Confidence): string {
  return confidence === "unverified" && !text.includes(CHECK_OFFICIAL) ? `${text}${CHECK_OFFICIAL}` : text;
}

export interface SwordShareExhibition extends ExhibitionForStatus {
  title: string;
  venueName: string;
  confidence: Confidence;
}

export interface SwordShareInput {
  swordId: string;
  /** 刀の見出し（号。号がなければ種別＋銘）。よく知られた別名があれば「鬼切丸（髭切）」（D-065） */
  name: string;
  /** 所蔵の文言（例：「北野天満宮 蔵」）。不明・未確認なら null（本文に出さない） */
  holder: string | null;
  exhibitions: readonly SwordShareExhibition[];
}

/** 刀のページの共有の本文。状態の判定は、ページの「展示」の欄と同じ（status.ts） */
export function swordShareText({ swordId, name, holder, exhibitions }: SwordShareInput, today: IsoDate): string {
  const status = swordStatus(swordId, exhibitions, today);
  const ex = status.kind === "none" ? undefined : exhibitions.find((e) => e.id === status.exhibitionId);
  if (status.kind === "none" || !ex) {
    // 「義元左文字（宗三左文字）（建勲神社 蔵）」のように、かっこを続けない
    const owned = holder ? (name.endsWith("）") ? `。${holder}` : `（${holder}）`) : "";
    return `${name}${owned}。展示の予定は載っていません（${formatFullDate(today)}の時点）。`;
  }
  switch (status.kind) {
    case "on_display":
      return withCheck(
        status.permanent
          ? `${name}は、${ex.venueName}で常設展示。見られない日もあるので、${CHECK_OFFICIAL}`
          : status.until === null
          ? `${name}は、${ex.venueName}で展示中。終了日は未定です。${CHECK_OFFICIAL}`
          : `${name}は、${ex.venueName}で${shareDate(status.until, today)}まで展示。`,
        ex.confidence,
      );
    case "coming_in_ongoing":
    case "upcoming_exhibition":
      return withCheck(`${name}は、${ex.venueName}で${shareDate(status.from, today)}から展示予定。`, ex.confidence);
    case "announced":
      return `${name}は、${ex.venueName}の${quoteTitle(ex.title)}に出品予定（展示日は要確認）。公式サイトでご確認ください。`;
  }
}

export interface ExhibitionShareInput extends Pick<Exhibition, "title" | "start_date" | "end_date" | "permanent" | "status" | "confidence"> {
  venueName: string;
}

/** 展覧会のページの共有の本文 */
export function exhibitionShareText(ex: ExhibitionShareInput, today: IsoDate): string {
  const head = `${quoteTitle(ex.title)}は、`;
  const at = `${ex.venueName}で`;
  switch (exhibitionStatus(ex, today)) {
    case "ongoing":
      return withCheck(
        ex.permanent
          ? `${head}${at}常設展示。見られない日もあるので、${CHECK_OFFICIAL}`
          : ex.end_date === null
          ? `${head}${at}開催中。終了日は未定です。${CHECK_OFFICIAL}`
          : `${head}${at}${shareDate(ex.end_date, today)}まで開催中。`,
        ex.confidence,
      );
    case "upcoming": {
      const start = shareDate(ex.start_date, today);
      return withCheck(
        ex.end_date === null
          ? `${head}${at}${start}から開催予定。終了日は未定です。${CHECK_OFFICIAL}`
          : `${head}${at}${start}から${shareDate(ex.end_date, ex.start_date)}まで開催予定。`,
        ex.confidence,
      );
    }
    case "ended":
      return ex.end_date === null
        ? `${head}会期を終了しました（会場：${ex.venueName}）。`
        : `${head}${shareDate(ex.end_date, today)}に会期を終了しました（会場：${ex.venueName}）。`;
    case "cancelled":
      return `${head}中止になりました（会場：${ex.venueName}）。`;
    case "postponed":
      return `${head}延期になりました（会場：${ex.venueName}）。${CHECK_OFFICIAL}`;
  }
}

/** X の投稿画面を開くURL。外部のプログラムは読み込まず、リンクとして開くだけにする */
export function xPostUrl(text: string, url: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}
