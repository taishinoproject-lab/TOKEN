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
const termSchema = z.strictObject({
  id: z.string().regex(/^[a-z]+(-[a-z]+)*$/),
  name: z.string(),
  reading: z.string().regex(/^[ぁ-ん]+$/),
  text: z.string(),
  match: z.array(z.string().min(1)).min(1),
  photo: photoSchema.optional(),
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
export const GLOSSARY: readonly GlossaryTerm[] = GLOSSARY_GROUPS.flatMap((g) => g.terms);

/** 用語の説明の場所（/guide の中の ID）。刀のページからリンクするので、変えない */
export const glossaryAnchor = (id: string): string => `word-${id}`;
