// 刀の基礎知識（/guide）の用語集（D-073）。中身は data/glossary.json。
// 刀のページの「見どころ」の文に出てくる用語を、ここの説明へのリンクにする（D-074）。
import { z } from "zod";
import data from "../../data/glossary.json";

const photoSchema = z.strictObject({
  sword_id: z.string(),
  rotate180: z.boolean(),
  x: z.int(),
  y: z.int(),
  width: z.int(),
  angle: z.number(),
  /** 切り出した所で、白として扱う明るさ（0〜255）。暗い写真では小さくする */
  white: z.int().optional(),
});
/** 登録していない刀の写真。公式の解説がその用語を挙げ、利用条件を確かめたものだけ（D-076） */
const outsideSchema = z.strictObject({
  title: z.string(),
  holder: z.string(),
  url: z.url(),
  license: z.enum(["colbase", "public-domain"]),
});
const termSchema = z.strictObject({
  id: z.string().regex(/^[a-z]+(-[a-z]+)*$/),
  name: z.string(),
  reading: z.string().regex(/^[ぁ-ん]+$/),
  text: z.string(),
  /** 刀のページでリンクにする言葉。「鞘」「柄」のように、ふつうの言葉と紛れるものは空にする */
  match: z.array(z.string().min(1)),
  photo: photoSchema.optional(),
  outside: outsideSchema.optional(),
  /** 計算で描いた略図がある（scripts/glossary/hada.ts） */
  figure: z.literal(true).optional(),
  /** 写真の代わりに案内する、例の刀 */
  example: z.string().optional(),
});
const groupSchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  lead: z.string(),
  note: z.string().optional(),
  sources: z.array(z.string()).min(1),
  terms: z.array(termSchema).min(1),
});

export type GlossaryTerm = z.infer<typeof termSchema>;
export const GLOSSARY_GROUPS = z.array(groupSchema).parse(data.groups);
export type GlossaryGroupId = "hamon" | "hataraki" | "jihada" | "jimon" | "horimono" | "tosogu";
export const GLOSSARY: readonly GlossaryTerm[] = GLOSSARY_GROUPS.flatMap((g) => g.terms);

/** 用語の説明の場所（/guide の中の ID）。刀のページからリンクするので、変えない */
export const glossaryAnchor = (id: string): string => `word-${id}`;

export const glossaryHref = (id: string): string => `/guide#${glossaryAnchor(id)}`;

/** 文を、用語とそれ以外に分けたもの。termId があれば、その用語の説明へのリンクにする */
export interface TextPart {
  text: string;
  termId?: string;
}

// 「片落ち互の目」が「互の目」に分かれないように、長い言葉から先に当てる
const MATCHES = GLOSSARY.flatMap((t) => t.match.map((word) => ({ word, id: t.id }))).sort((a, b) => b.word.length - a.word.length);
const PATTERN = new RegExp(MATCHES.map(({ word }) => word).join("|"), "g");
/** リンクにするのは言葉だけ。「（足・葉）」の括弧や中黒は含めない */
const EDGE = /^[（・]+|[）・]+$/g;

/**
 * 見どころの文から、用語集の言葉を拾う（D-074）。
 * linked には、同じページでリンク済みの用語を渡す。用語ごとに、はじめの1回だけをリンクにする。
 */
export function splitTerms(text: string, linked: Set<string>): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  PATTERN.lastIndex = 0;
  for (let m = PATTERN.exec(text); m; m = PATTERN.exec(text)) {
    const word = m[0].replace(EDGE, "");
    const start = m.index + m[0].indexOf(word);
    // 「（足・葉）」のように、隣の用語が同じ記号を使えるようにする
    PATTERN.lastIndex = start + word.length;
    const { id } = MATCHES.find((x) => x.word === m[0])!;
    if (linked.has(id)) continue;
    linked.add(id);
    if (start > end) parts.push({ text: text.slice(end, start) });
    parts.push({ text: word, termId: id });
    end = start + word.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}
