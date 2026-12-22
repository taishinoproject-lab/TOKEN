// シェア用画像（T-208、OGP）に載せる文字の組み立て。画像の描画（render.ts）からは切り離し、ここで単体テストする。
// 会期や「展示中」のような、時間がたつと古くなる情報は入れない（SNS などに画像が残り続けるため）。
import type { Exhibition, Smith, Sword, Venue } from "../schema";
import { attributedSmithName, bladeAndMei, smithDisplayName } from "../display-name";
import { hasDesignationMark } from "../ui-format";

export type OgKind = "swords" | "smiths" | "exhibitions";

export interface OgPhoto {
  /** src/assets/swords/ のファイル名 */
  file: string;
  /** 写真のそばに出す出典。利用条件で決められた書き方（D-047） */
  credit: string;
}

export interface OgCard {
  /** 地の色。刀は黒（写真の地とつながる）、刀匠と展覧会は白。サイトのページと同じ */
  tone: "dark" | "light";
  /** 見出しの上の小さな言葉（「刀匠」「展覧会」など） */
  kicker: string | null;
  /** 細く大きく出す文字（号、号がなければ種別＋銘、刀匠名、展覧会名）。改行の位置を決めるときは \n を入れる */
  title: string;
  /** 見出しのすぐ下の1行（種別＋銘、読みなど） */
  sub: string | null;
  /** 補足の行（上から順に。1行目は太く） */
  lines: string[];
  /** 刀の写真。利用条件を確かめた写真がある刀だけ */
  photo: OgPhoto | null;
  /** 情報が未確認（confidence: "unverified"）なら「要確認」と出す */
  unverified: boolean;
}

/** 写真の出典の表記。画像に入れるときに縮小と明るさの調整をするので、いつも加工したことを書く */
export function photoOf(image: Sword["image"]): OgPhoto | null {
  return image ? { file: image.file, credit: `${image.credit}を加工して作成` } : null;
}

/** 個別の画像がないページに付ける、サイト共通の画像の内容。写真はトップページと同じ刀を渡す */
export function siteCard(photo: OgPhoto | null): OgCard {
  return {
    tone: "dark",
    kicker: null,
    title: "推しの刀に、\n会いにゆく。",
    sub: "日本刀が、いま・どこで・いつまで見られるか。",
    lines: [],
    photo,
    unverified: false,
  };
}

type SmithFields = Pick<Smith, "id" | "name" | "kind">;

/** 所蔵の行。「個人蔵」のようにすでに「蔵」を含むものはそのまま、所蔵者が不明なら出さない */
export function holderLine(holderText: string): string | null {
  const text = holderText.trim();
  if (text === "" || text === "不明") return null;
  return text.includes("蔵") ? text : `${text} 蔵`;
}

/** 刀剣の刀匠と指定の行（例：「三条宗近 作　国宝」）。在銘の刀匠だけなら「作」を付ける */
export function swordSmithLine(sword: Pick<Sword, "attributions" | "designation">, smiths: readonly SmithFields[]): string | null {
  const byId = new Map(smiths.map((s) => [s.id, s]));
  const named = sword.attributions
    .map((a) => {
      const smith = byId.get(a.smith_id);
      return smith ? { name: attributedSmithName(smithDisplayName(smith), a.basis), basis: a.basis } : null;
    })
    .filter((n) => n !== null);
  const names = named.map((n) => n.name).join("・");
  const smithPart = names && named.every((n) => n.basis === "在銘") ? `${names} 作` : names;
  const parts = [smithPart, hasDesignationMark(sword.designation) ? sword.designation : ""].filter(Boolean);
  return parts.length > 0 ? parts.join("　") : null;
}

export function swordCard(sword: Sword, smiths: readonly SmithFields[]): OgCard {
  const go = sword.go?.trim() || null;
  const bladeMei = bladeAndMei(sword);
  return {
    tone: "dark",
    kicker: null,
    // 号がない刀は、刀のページと同じく、種別＋銘を大きく出す
    title: go ?? bladeMei,
    sub: go ? bladeMei : null,
    lines: [swordSmithLine(sword, smiths), holderLine(sword.holder_text)].filter((l): l is string => l !== null),
    photo: photoOf(sword.image),
    unverified: sword.confidence === "unverified",
  };
}

export function smithCard(smith: Smith): OgCard {
  const school = smith.school && smith.school !== smith.name ? smith.school : null;
  const lines = [
    [smith.province, school].filter(Boolean).join("　"),
    [smith.era, smith.generation].filter(Boolean).join("　"),
  ].filter((l) => l !== "");
  return {
    tone: "light",
    kicker: smith.kind === "school" ? "流派" : "刀匠",
    title: smith.name,
    sub: smith.reading,
    lines,
    photo: null,
    unverified: smith.confidence === "unverified",
  };
}

export function exhibitionCard(
  ex: Exhibition,
  venue: Pick<Venue, "name" | "prefecture" | "city"> | undefined,
  swords: readonly Pick<Sword, "id" | "go">[],
): OgCard {
  // 出品される刀のうち、号のあるものを3振りまで挙げる（同じ刀は1回だけ）
  const goNames = [
    ...new Set(
      ex.exhibits
        .map((e) => swords.find((s) => s.id === e.sword_id)?.go?.trim())
        .filter((g): g is string => Boolean(g)),
    ),
  ];
  const lines = [
    venue ? `${venue.name}（${venue.prefecture}${venue.city}）` : "",
    goNames.length > 0 ? `出品　${goNames.slice(0, 3).join("・")}${goNames.length > 3 ? " ほか" : ""}` : "",
  ].filter((l) => l !== "");
  return {
    tone: "light",
    kicker: "展覧会",
    title: ex.title,
    sub: null,
    lines,
    photo: null,
    unverified: ex.confidence === "unverified",
  };
}

/**
 * ページの説明文（meta description と og:description）の既定値。ページ側で説明文を渡していないときに使う。
 * 刀剣のページは、ページ側で説明文を渡している。
 */
export function defaultDescription(kind: OgKind, card: OgCard): string | null {
  switch (kind) {
    case "smiths":
      return `${card.kicker ?? "刀匠"} ${card.title}${card.sub ? `（${card.sub}）` : ""}の作品と、その作が出品される展覧会。`;
    case "exhibitions":
      return `${card.title}の会期と出品リスト。${card.lines[0] ? `会場は${card.lines[0]}。` : ""}`;
    case "swords":
      return null;
  }
}

// ---------- 見出しの大きさ ----------

/** 文字の幅（全角を1とする）。半角の英数字は、およそ0.6 */
export function textWidth(text: string): number {
  return [...text].reduce((w, c) => w + (/[\u0020-\u007e]/.test(c) ? 0.6 : 1), 0);
}

/**
 * 見出しの大きさ。1行に収まるいちばん大きい字にし、小さくなりすぎるときは2行、3行に分ける。
 * 行を分けると、語の切れ目で折れて右が余るので、少し余裕を見る。
 */
export function titleSize(title: string, opts: { width: number; max: number; min: number }): number {
  const longest = Math.max(...title.split("\n").map(textWidth), 1);
  const oneLine = Math.floor(opts.width / longest);
  if (oneLine >= opts.max * 0.7) return Math.min(opts.max, oneLine);
  const twoLines = Math.floor((opts.width * 2 * 0.85) / longest);
  if (twoLines >= opts.min) return Math.min(Math.round(opts.max * 0.7), twoLines);
  return Math.max(opts.min, Math.min(oneLine, opts.max));
}
