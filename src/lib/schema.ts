// data/*.json の型定義（data-model.md §3〜§7）。
// Astro の content collections（src/content.config.ts）と、検証スクリプト（scripts/validate-data.ts）の両方から使う。
import { z } from "zod";

const isValidIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const isoDateSchema = z
  .string()
  .refine(isValidIsoDate, { error: "日付は YYYY-MM-DD の形式で、実在する日付にしてください" });

const httpUrl = z.url({
  protocol: /^https?$/,
  error: (issue) => (issue.input === undefined ? "必須の URL がありません" : "http(s) の URL を指定してください"),
});

// IDの書式の判定は検証スクリプトで行う（エラーの文言をそろえるため）。ここでは空文字だけを拒否する。
const idSchema = z.string().min(1, { error: "id がありません" });

// 動作確認用のサンプルデータの印。本番データでは使わない。
const sampleFlag = { _sample: z.literal(true).optional() };

export const sourceSchema = z.strictObject({
  url: httpUrl,
  title: z.string().optional(),
  retrieved_at: isoDateSchema,
  quote: z.string().optional(),
});

export const confidenceSchema = z.enum(["confirmed", "unverified"]);

// 館の閉室・休館のお知らせ（D-033）。再開の時期が決まっていなければ、end_date は null（D-042）。
export const noticeSchema = z.strictObject({
  text: z.string().min(1),
  start_date: isoDateSchema,
  end_date: isoDateSchema.nullable(),
  sources: z.array(sourceSchema).min(1, { error: "お知らせには出典（sources）が1件以上必要です" }),
});

// 館の年末年始の休館（D-079）。毎週の休館日や、そのほかの臨時の休館は入れない。
export const closureSchema = z.strictObject({
  start_date: isoDateSchema,
  end_date: isoDateSchema,
  source: sourceSchema,
});

// 館の実用情報（D-040）の短い文。公式ページの記載に基づくので、出典は必須。
export const sourcedTextSchema = z.strictObject({
  text: z.string().trim().min(1),
  source: sourceSchema,
});

export const venueSchema = z.strictObject({
  id: idSchema,
  name: z.string().min(1),
  short_name: z.string().min(1),
  prefecture: z.string().min(1),
  city: z.string().min(1),
  address: z.string().optional(),
  lat: z.number({ error: "緯度（lat）がありません" }).min(-90).max(90),
  lng: z.number({ error: "経度（lng）がありません" }).min(-180).max(180),
  official_url: httpUrl,
  exhibitions_page_url: httpUrl.optional(),
  // 館の実用情報（D-040）。休館日・開館時間・料金は写さず、公式ページへのリンクにする
  guide_url: httpUrl.optional(),
  access_url: httpUrl.optional(),
  nearest_station: sourcedTextSchema.optional(),
  photography: sourcedTextSchema.optional(),
  crawl: z
    .strictObject({
      enabled: z.boolean(),
      notes: z.string().optional(),
    })
    .optional(),
  notices: z.array(noticeSchema).optional(),
  closures: z.array(closureSchema).optional(),
  verified_at: isoDateSchema,
  sources: z.array(sourceSchema),
  confidence: confidenceSchema,
  ...sampleFlag,
});

// 刀匠の登録の単位（D-012）。個人を特定できない作の帰属先として、流派単位の登録を認める。省略時は個人。
export const smithKindSchema = z.enum(["person", "school"]);

/** 検索でだけ使う、刀匠の呼び名の読み（D-070。例:「加州清光」の「かしゅうきよみつ」）。画面には出さない。根拠の決まりは刀の読み（D-055）と同じ */
export const smithSearchReadingSchema = z.strictObject({
  reading: z.string().regex(/^[ぁ-ゖー]+$/, { error: "検索用の読みは、ひらがなだけで書いてください" }),
  /** 読みを確かめたページ */
  source_url: httpUrl,
  /** そのページでの読みの表記（例:「加州清光 カシュウキヨミツ」） */
  source_text: z.string().min(1),
  retrieved_at: isoDateSchema,
});

export const smithSchema = z.strictObject({
  id: idSchema,
  kind: smithKindSchema.optional(),
  name: z.string().min(1),
  reading: z.string().min(1),
  aliases: z.array(z.string()),
  // 検索でだけ使う、姓や受領名まで入れた呼び名の読み（D-070）。画面に出す読みは reading に入れる
  search_readings: z.array(smithSearchReadingSchema).min(1).optional(),
  generation: z.string().optional(),
  school: z.string().optional(),
  province: z.string().optional(),
  era: z.string().optional(),
  description: z.string().optional(),
  teacher_ids: z.array(z.string()).optional(),
  sources: z.array(sourceSchema),
  confidence: confidenceSchema,
  ...sampleFlag,
});

export const bladeTypeSchema = z.enum([
  "太刀",
  "刀",
  "脇指",
  "短刀",
  "大太刀",
  "薙刀",
  "槍",
  "剣",
  "その他",
]);

export const designationSchema = z.enum(["国宝", "重要文化財", "重要美術品", "御物", "未指定", "不明"]);

// 日本美術刀剣保存協会の認定（D-012）。国の指定（designation）とは別に持つ。
export const nbthkRankSchema = z.enum(["特別重要刀剣", "重要刀剣", "特別保存刀剣", "保存刀剣"]);

export const attributionBasisSchema = z.enum(["在銘", "極め", "伝"]);

// 刀の写真（D-047）。利用条件を確かめた画像だけを載せる。ファイルは src/assets/swords/ に置く。
export const swordImageSchema = z.strictObject({
  // src/assets/swords/ の中のファイル名
  file: z.string().regex(/^[a-z0-9][a-z0-9-]*\.(jpg|png|webp)$/, { error: "画像のファイル名は、英小文字・数字・ハイフンと、拡張子 jpg・png・webp にしてください" }),
  // 画像を載せている公式のページ
  source_url: httpUrl,
  // 画面に出す出典の表記（利用条件で決められた書き方）
  credit: z.string().min(1),
  // 利用条件の名前と、その条件を定めたページ
  license: z.string().min(1),
  license_url: httpUrl,
  // 切り抜きなどの加工をしたときは、その内容（利用条件で、加工したことの記載が求められるため）
  edited: z.string().min(1).optional(),
  retrieved_at: isoDateSchema,
});
export type SwordImage = z.infer<typeof swordImageSchema>;

// 刀の読み物（D-051）。source_urls は、同じ刀の sources にある URL で書く
const sourceUrls = z.array(httpUrl).min(1);
/** 会場での見どころ。順につなげると1つの短い文章になる（D-075）。出典は文ごとに持つ */
export const highlightSchema = z.strictObject({
  text: z.string().min(1).max(90),
  source_urls: sourceUrls,
});
/** 言い伝え・持ち主との話。史実と分けて「〜と伝わる」と書く */
export const episodeSchema = z.strictObject({ text: z.string().min(1).max(200), source_urls: sourceUrls });
/** 昔からの呼ばれ方（title。「天下五剣」など）か、出来ばえの評価（praise。2つ以上のサイトの出典が必要） */
export const reputationSchema = z.strictObject({
  kind: z.enum(["title", "praise"]),
  text: z.string().min(1).max(60),
  source_urls: sourceUrls,
});

/** 公開についての短い案内（D-056）。展示の予定がないときだけ、「次に会える」の行に出す */
export const accessNoteSchema = z.strictObject({
  text: z.string().trim().min(1).max(60, { error: "公開についての案内（access_note）は60字までにしてください（D-056）" }),
  source_urls: sourceUrls,
});

/**
 * 検索でだけ使う読み（D-055）。画面には出さない。
 * 根拠は、画面に出る sources に混ぜず、読みごとに持つ（刀剣の専門サイトなども根拠にしてよいため）
 */
export const searchReadingSchema = z.strictObject({
  reading: z.string().regex(/^[ぁ-ゖー]+$/, { error: "検索用の読みは、ひらがなだけで書いてください" }),
  /** 読みを確かめたページ */
  source_url: httpUrl,
  /** そのページでの読みの表記（例:「髭切（ひげきり）」「Sōza Samonji」） */
  source_text: z.string().min(1),
  retrieved_at: isoDateSchema,
  /** 号・別名などの呼び名を持たない刀に付けるときに必要。読みがこの1口を指すと分かる根拠と、それを確かめた公的なページ */
  identified_by: z.strictObject({ text: z.string().min(1), source_url: httpUrl }).optional(),
});

export const swordSchema = z.strictObject({
  id: idSchema,
  go: z.string().min(1).nullable(),
  go_reading: z.string().min(1).nullable(),
  // 号ではないが、国の指定や所蔵館が使っている名称（例: 沃懸地獅子文毛抜形太刀）。号がない刀の見出しに使う（D-063）
  formal_name: z.string().min(1).optional(),
  aliases: z.array(z.string()),
  // aliases のうち、見出しの横に「鬼切丸（髭切）」と添える1つ（D-065）。号より知られていて、読む人の助けになるものだけ
  known_as: z.string().min(1).optional(),
  // 検索でだけ使う、号・別名などの読み（D-055）。画面に出す号の読みは go_reading に入れる
  search_readings: z.array(searchReadingSchema).min(1).optional(),
  // 検索でだけ使う呼び名（D-035）。号・別名としては画面に出さない。name_note が必要
  search_terms: z.array(z.string().min(1)).min(1).optional(),
  // 呼び名についての短い説明。根拠は sources に入れる
  name_note: z.string().min(1).optional(),
  blade_type: bladeTypeSchema,
  mei: z.string().min(1),
  mei_kind: z.string().optional(),
  attributions: z.array(
    z.strictObject({
      smith_id: z.string(),
      basis: attributionBasisSchema,
    }),
  ),
  designation: designationSchema,
  nbthk_rank: nbthkRankSchema.optional(),
  era: z.string().optional(),
  blade_length_cm: z.number().positive().optional(),
  sori_cm: z.number().nonnegative().optional(),
  holder_venue_id: z.string().optional(),
  holder_text: z.string().min(1),
  story: z.string().optional(),
  provenance: z.string().optional(),
  highlights: z.array(highlightSchema).min(1).max(6).optional(),
  episodes: z.array(episodeSchema).min(1).max(2).optional(),
  reputation: reputationSchema.optional(),
  access_note: accessNoteSchema.optional(),
  official_image_url: httpUrl.optional(),
  image: swordImageSchema.optional(),
  sources: z.array(sourceSchema),
  confidence: confidenceSchema,
  ...sampleFlag,
});

export const periodSchema = z.strictObject({
  id: z.string().min(1),
  start_date: isoDateSchema,
  end_date: isoDateSchema,
});

export const exhibitSchema = z.strictObject({
  label: z.string().min(1),
  sword_id: z.string().optional(),
  smith_id: z.string().optional(),
  period_ids: z.array(z.string()).optional(),
  // 出品は告知されているが、展示日が分からない（D-032）。sword_id が必要で、period_ids とは併用できない
  dates_unconfirmed: z.literal(true).optional(),
  note: z.string().optional(),
});

export const exhibitionSchema = z.strictObject({
  id: idSchema,
  title: z.string().min(1),
  venue_id: z.string(),
  room: z.string().optional(),
  start_date: isoDateSchema,
  // 終了日が分からない展示は null（D-012）。"9999-12-31" のような代用の値は使わない
  end_date: isoDateSchema.nullable(),
  // 期限のない常設展示（D-041）。end_date は null、start_date は公式ページで常設と確かめた日（画面には出さない）
  permanent: z.literal(true).optional(),
  status: z.enum(["cancelled", "postponed"]).optional(),
  official_url: httpUrl,
  flyer_url: httpUrl.optional(),
  list_url: httpUrl.optional(),
  admission: z.string().optional(),
  periods: z.array(periodSchema),
  exhibits: z.array(exhibitSchema),
  sources: z.array(sourceSchema),
  verified_at: isoDateSchema,
  // このサイトに載せた日（日本時間。D-039）。新着の一覧（/news）と RSS（/feed.xml）に使う。あとから変えない
  added_at: isoDateSchema.optional(),
  confidence: confidenceSchema,
  ...sampleFlag,
});

/** 目録の「有名な刀から」の並び（data/famous-swords.json、D-031） */
export const famousSwordsSchema = z.strictObject({
  $comment: z.string().optional(),
  sword_ids: z.array(idSchema),
});

/** 失われた刀などの種類（D-069）。どれに当たるかは、出典で決める */
export const lostSwordStateSchema = z.enum(["失われた", "所在が分からない", "言い伝え・物語の中の刀"]);

/**
 * 失われた刀・所在の分からない刀・言い伝えの刀（data/lost-swords.json、D-069）。
 * 検索の答えにだけ使う。刀としては登録しないので、刀のページ・目録・サイトマップには出ない
 */
export const lostSwordSchema = z.strictObject({
  id: idSchema,
  name: z.string().min(1),
  reading: z.string().min(1).nullable(),
  aliases: z.array(z.string().min(1)),
  state: lostSwordStateSchema,
  text: z.string().trim().min(1).max(60, { error: "説明（text）は60字までにしてください（D-069）" }),
  // 写しや復元が見られる場所。本物と取り違えないよう、文に必ず「写し」と書く
  copies: z
    .array(
      z.strictObject({
        text: z.string().trim().min(1).includes("写し", { error: "copies の文には、必ず「写し」と書いてください（D-069）" }),
        venue_id: z.string().optional(),
        sources: z.array(sourceSchema).min(1, { error: "写しの情報には出典（sources）が1件以上必要です（D-069）" }),
      }),
    )
    .min(1)
    .optional(),
  sources: z.array(sourceSchema).min(1, { error: "出典（sources）が1件以上必要です（D-069）" }),
});

/**
 * まとまりの呼び名（「天下五剣」など。data/sword-groups.json、D-080）。検索の答えにだけ使う。
 * どの刀が入るかは、出典で確かめたものだけにする
 */
export const swordGroupSchema = z.strictObject({
  id: idSchema,
  name: z.string().min(1),
  reading: z.string().regex(/^[ぁ-ゖー]+$/, { error: "読みは、ひらがなだけで書いてください" }),
  aliases: z.array(z.string().min(1)),
  text: z.string().trim().min(1).max(40, { error: "説明（text）は40字までにしてください（D-080）" }),
  sword_ids: z.array(z.string()).min(1),
  // 失われた刀など。lost-swords.json の ID
  lost_sword_ids: z.array(z.string()).min(1).optional(),
  sources: z.array(sourceSchema).min(1, { error: "出典（sources）が1件以上必要です（D-080）" }),
});

export type Source = z.infer<typeof sourceSchema>;
export type Confidence = z.infer<typeof confidenceSchema>;
export type Notice = z.infer<typeof noticeSchema>;
export type SourcedText = z.infer<typeof sourcedTextSchema>;
export type Venue = z.infer<typeof venueSchema>;
export type SmithKind = z.infer<typeof smithKindSchema>;
export type Smith = z.infer<typeof smithSchema>;
export type BladeType = z.infer<typeof bladeTypeSchema>;
export type Designation = z.infer<typeof designationSchema>;
export type NbthkRank = z.infer<typeof nbthkRankSchema>;
export type AttributionBasis = z.infer<typeof attributionBasisSchema>;
export type Sword = z.infer<typeof swordSchema>;
export type Period = z.infer<typeof periodSchema>;
export type Exhibit = z.infer<typeof exhibitSchema>;
export type Exhibition = z.infer<typeof exhibitionSchema>;
export type LostSwordState = z.infer<typeof lostSwordStateSchema>;
export type LostSword = z.infer<typeof lostSwordSchema>;
export type SwordGroup = z.infer<typeof swordGroupSchema>;
