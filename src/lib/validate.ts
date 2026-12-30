// データの検証（data-model.md §12）。ファイルの読み込みは scripts/validate-data.ts で行い、ここでは判定だけを行う。
import type { z } from "zod";
import { daysBetween, type IsoDate } from "./date";
import {
  exhibitionSchema,
  famousSwordsSchema,
  lostSwordSchema,
  smithSchema,
  swordGroupSchema,
  swordSchema,
  venueSchema,
  type Exhibition,
  type LostSword,
  type Smith,
  type Sword,
  type SwordGroup,
  type Venue,
} from "./schema";
import { normalizeForSearch } from "./normalize";
import { exhibitionStatus } from "./status";

export type DataFile =
  | "venues.json"
  | "smiths.json"
  | "swords.json"
  | "exhibitions.json"
  | "famous-swords.json"
  | "lost-swords.json"
  | "sword-groups.json";

export interface Issue {
  file: DataFile | "data/*.json";
  /** 対象データのID（分かる場合）。IDがないときは配列の位置を "#3" のように入れる */
  target: string;
  message: string;
}

export interface ValidationResult {
  errors: Issue[];
  warnings: Issue[];
}

export interface RawData {
  venues: unknown;
  smiths: unknown;
  swords: unknown;
  exhibitions: unknown;
  /** data/famous-swords.json。省略すると確認しない（自動抽出の検証では扱わないため） */
  famousSwords?: unknown;
  /** data/lost-swords.json（D-069）。省略すると確認しない */
  lostSwords?: unknown;
  /** data/sword-groups.json（D-080）。省略すると確認しない */
  swordGroups?: unknown;
}

export const ID_PATTERN = /^[a-z0-9-]+$/;

/** 再開未定のお知らせ（D-042）で、最後に確かめた日がこの日数より古いと警告する。 */
export const OPEN_NOTICE_MAX_AGE_DAYS = 90;

/** 年末年始の休館（D-079）で、これより長い期間はエラーにする。長い休館は notices に書く */
export const CLOSURE_MAX_DAYS = 30;

/** 開催中・開催予定の展覧会で、最終確認日がこの日数より古いと警告する。 */
export const VERIFIED_AT_MAX_AGE_DAYS = 14;

/**
 * 終了日の代用の値（"9999-12-31" など）とみなす年。この年以降の日付はエラーにする（D-012）。
 * 終了日が分からないときは end_date を null にする。
 */
export const PLACEHOLDER_YEAR_MIN = 9000;

const isPlaceholderDate = (date: string): boolean => Number(date.slice(0, 4)) >= PLACEHOLDER_YEAR_MIN;

/** 出品リストのうち、sword_id も smith_id もない行の割合がこの値を超えると警告する。 */
export const UNLINKED_EXHIBIT_RATIO_THRESHOLD = 0.5;

function targetOf(item: unknown, index: number): string {
  if (item && typeof item === "object" && "id" in item && typeof item.id === "string" && item.id !== "") {
    return item.id;
  }
  return `#${index}`;
}

function parseArray<T>(
  file: DataFile,
  raw: unknown,
  schema: z.ZodType<T>,
  errors: Issue[],
): { items: T[]; rawItems: unknown[] } {
  if (!Array.isArray(raw)) {
    errors.push({ file, target: "(ファイル全体)", message: "オブジェクトの配列ではありません" });
    return { items: [], rawItems: [] };
  }
  const items: T[] = [];
  raw.forEach((item, index) => {
    const result = schema.safeParse(item);
    if (result.success) {
      items.push(result.data);
    } else {
      for (const issue of result.error.issues) {
        const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
        errors.push({ file, target: targetOf(item, index), message: `${path}${issue.message}` });
      }
    }
  });
  return { items, rawItems: raw };
}

function checkIds(file: DataFile, rawItems: unknown[], errors: Issue[]): void {
  const seen = new Set<string>();
  rawItems.forEach((item, index) => {
    const id = targetOf(item, index);
    if (id.startsWith("#")) return; // id がないことはスキーマのエラーとして報告済み
    if (!ID_PATTERN.test(id)) {
      errors.push({ file, target: id, message: "IDに英小文字・数字・ハイフン以外の文字が含まれています" });
    }
    if (seen.has(id)) {
      errors.push({ file, target: id, message: "IDが重複しています" });
    }
    seen.add(id);
  });
}

function checkRef(
  ids: ReadonlySet<string>,
  value: string | undefined,
  issue: Omit<Issue, "message">,
  label: string,
  errors: Issue[],
): void {
  if (value !== undefined && !ids.has(value)) {
    errors.push({ ...issue, message: `${label} "${value}" が存在しません` });
  }
}

function checkConfirmedSources(
  file: DataFile,
  item: { id: string; confidence: string; sources: unknown[] },
  errors: Issue[],
  warnings: Issue[],
): void {
  if (item.confidence === "confirmed" && item.sources.length === 0) {
    errors.push({ file, target: item.id, message: 'confidence が "confirmed" なのに sources が空です' });
  }
  if (item.confidence === "unverified") {
    warnings.push({ file, target: item.id, message: '未確認のデータです（confidence: "unverified"）' });
  }
}

/** 開館時間・料金と思われる数字（「9時30分」「10:00」「500円」）。「徒歩5分」は当てはまらない */
const HOURS_OR_FEE_PATTERN = /[0-9０-９]\s*(?:時(?!間)|[:：][0-9０-９]{2}|円)/;

/** 館の実用情報（D-040）には、変わりやすい開館時間・料金を写さない */
function checkVenueGuide(venue: Venue, warnings: Issue[]): void {
  for (const field of ["nearest_station", "photography"] as const) {
    const text = venue[field]?.text;
    if (text !== undefined && HOURS_OR_FEE_PATTERN.test(text)) {
      warnings.push({
        file: "venues.json",
        target: venue.id,
        message: `${field} に、時刻か料金と思われる数字があります。変わりやすいので書かず、guide_url のリンクに任せてください`,
      });
    }
  }
}

/** 年末年始の休館（D-079） */
function checkClosures(venue: Venue, today: IsoDate, errors: Issue[], warnings: Issue[]): void {
  const closures = venue.closures ?? [];
  closures.forEach((closure, i) => {
    const at = { file: "venues.json" as const, target: `${venue.id} の年末年始の休館 #${i}` };
    const { start_date, end_date } = closure;
    if (start_date > end_date) {
      errors.push({ ...at, message: `開始日（${start_date}）が終了日（${end_date}）より後です` });
      return;
    }
    if (daysBetween(start_date, end_date) + 1 > CLOSURE_MAX_DAYS) {
      errors.push({ ...at, message: `期間（${start_date}〜${end_date}）が${CLOSURE_MAX_DAYS}日を超えています。長い休館は notices に書いてください（D-079）` });
    }
    if (closures.slice(0, i).some((c) => c.start_date <= end_date && start_date <= c.end_date)) {
      errors.push({ ...at, message: `期間（${start_date}〜${end_date}）が、同じ館のほかの休館と重なっています` });
    }
    if (end_date < today) {
      warnings.push({ ...at, message: `終了日（${end_date}）を過ぎた休館です。画面には出ないので、消してかまいません` });
    }
  });
}

function checkFamousSwords(raw: unknown, swordIds: ReadonlySet<string>, errors: Issue[]): void {
  const file = "famous-swords.json" as const;
  const result = famousSwordsSchema.safeParse(raw);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      errors.push({ file, target: "(ファイル全体)", message: `${path}${issue.message}` });
    }
    return;
  }
  const seen = new Set<string>();
  for (const id of result.data.sword_ids) {
    const at = { file, target: id };
    checkRef(swordIds, id, at, "sword_ids の刀剣", errors);
    if (seen.has(id)) errors.push({ ...at, message: "sword_ids に同じIDが重複しています" });
    seen.add(id);
  }
}

/**
 * 失われた刀などの、検索の答え（D-069）。
 * 名前か別名が登録済みの刀と同じなら、登録済みの刀を「失われた」と案内しかねないので、警告する。
 */
function checkLostSwords(raw: unknown, swords: readonly Sword[], venueIds: ReadonlySet<string>, errors: Issue[], warnings: Issue[]): void {
  const file = "lost-swords.json" as const;
  const { items, rawItems } = parseArray<LostSword>(file, raw, lostSwordSchema, errors);
  checkIds(file, rawItems, errors);
  const registered = new Map(swords.flatMap((s) => [s.go ?? "", ...s.aliases].filter(Boolean).map((name) => [normalizeForSearch(name), s.id] as const)));
  for (const lost of items) {
    const at = { file, target: lost.id };
    for (const copy of lost.copies ?? []) checkRef(venueIds, copy.venue_id, at, "copies の館", errors);
    for (const name of [lost.name, ...lost.aliases]) {
      const swordId = registered.get(normalizeForSearch(name));
      if (swordId) warnings.push({ ...at, message: `「${name}」は、登録済みの刀（${swordId}）の号か別名と同じです。別の刀かどうかを確かめてください（D-069）` });
    }
  }
}

/** まとまりの呼び名（D-080） */
function checkSwordGroups(raw: unknown, swordIds: ReadonlySet<string>, lostIds: ReadonlySet<string>, errors: Issue[]): void {
  const file = "sword-groups.json" as const;
  const { items, rawItems } = parseArray<SwordGroup>(file, raw, swordGroupSchema, errors);
  checkIds(file, rawItems, errors);
  const seenNames = new Set<string>();
  for (const group of items) {
    const at = { file, target: group.id };
    const members = [...group.sword_ids, ...(group.lost_sword_ids ?? [])];
    for (const id of group.sword_ids) checkRef(swordIds, id, at, "sword_ids の刀剣", errors);
    for (const id of group.lost_sword_ids ?? []) checkRef(lostIds, id, at, "lost_sword_ids の失われた刀", errors);
    if (new Set(members).size < members.length) errors.push({ ...at, message: "同じ刀が2回入っています（D-080）" });
    for (const name of new Set([group.name, group.reading, ...group.aliases].map(normalizeForSearch))) {
      if (seenNames.has(name)) errors.push({ ...at, message: `「${name}」が、ほかのまとまりの呼び名と重なっています（D-080）` });
      seenNames.add(name);
    }
  }
}

export function validateData(raw: RawData, today: IsoDate): ValidationResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];

  const venues = parseArray<Venue>("venues.json", raw.venues, venueSchema, errors);
  const smiths = parseArray<Smith>("smiths.json", raw.smiths, smithSchema, errors);
  const swords = parseArray<Sword>("swords.json", raw.swords, swordSchema, errors);
  const exhibitions = parseArray<Exhibition>("exhibitions.json", raw.exhibitions, exhibitionSchema, errors);

  checkIds("venues.json", venues.rawItems, errors);
  checkIds("smiths.json", smiths.rawItems, errors);
  checkIds("swords.json", swords.rawItems, errors);
  checkIds("exhibitions.json", exhibitions.rawItems, errors);

  // 参照先の存在確認には、スキーマの検証に失敗したデータのIDも含める（参照切れの誤検出を防ぐ）。
  const idSet = (items: unknown[]) => new Set(items.map((item, i) => targetOf(item, i)).filter((id) => !id.startsWith("#")));
  const venueIds = idSet(venues.rawItems);
  const smithIds = idSet(smiths.rawItems);
  const swordIds = idSet(swords.rawItems);

  if (raw.famousSwords !== undefined) checkFamousSwords(raw.famousSwords, swordIds, errors);
  if (raw.lostSwords !== undefined) checkLostSwords(raw.lostSwords, swords.items, venueIds, errors, warnings);
  if (raw.swordGroups !== undefined) {
    const lostIds = idSet(Array.isArray(raw.lostSwords) ? raw.lostSwords : []);
    checkSwordGroups(raw.swordGroups, swordIds, lostIds, errors);
  }

  for (const venue of venues.items) {
    checkConfirmedSources("venues.json", venue, errors, warnings);
    checkVenueGuide(venue, warnings);
    checkClosures(venue, today, errors, warnings);

    (venue.notices ?? []).forEach((notice, i) => {
      const at = { file: "venues.json" as const, target: `${venue.id} のお知らせ #${i}` };
      if (notice.end_date === null) {
        // 終了日がないと自動では消えないので、最後に確かめた日から時間がたったら知らせる（D-042）
        const checked = notice.sources.map((s) => s.retrieved_at).sort().at(-1);
        if (checked && daysBetween(checked, today) > OPEN_NOTICE_MAX_AGE_DAYS) {
          warnings.push({ ...at, message: `再開未定のお知らせです。最後に確かめた日（${checked}）から${OPEN_NOTICE_MAX_AGE_DAYS}日を過ぎました。公式ページで確かめてください` });
        }
        return;
      }
      if (notice.start_date > notice.end_date) {
        errors.push({ ...at, message: `開始日（${notice.start_date}）が終了日（${notice.end_date}）より後です` });
      }
      if (isPlaceholderDate(notice.end_date)) {
        errors.push({ ...at, message: `終了日（${notice.end_date}）は代用の値と思われます。公式ページに書かれた終了日を入れてください` });
      }
      if (notice.end_date < today) {
        warnings.push({ ...at, message: `終了日（${notice.end_date}）を過ぎたお知らせです。画面には出ないので、消してかまいません` });
      }
    });
  }

  for (const smith of smiths.items) {
    const at = { file: "smiths.json" as const, target: smith.id };
    for (const teacherId of smith.teacher_ids ?? []) {
      checkRef(smithIds, teacherId, at, "teacher_ids の刀匠", errors);
    }
    // 検索でだけ使う読み（D-070）
    const knownReadings = new Set([smith.reading]);
    for (const { reading } of smith.search_readings ?? []) {
      if (knownReadings.has(reading)) {
        errors.push({ ...at, message: `search_readings の「${reading}」が、reading かほかの読みと重なっています（D-070）` });
      }
      knownReadings.add(reading);
    }
    checkConfirmedSources("smiths.json", smith, errors, warnings);
  }

  for (const sword of swords.items) {
    const at = { file: "swords.json" as const, target: sword.id };
    for (const a of sword.attributions) {
      checkRef(smithIds, a.smith_id, at, "attributions の刀匠", errors);
    }
    checkRef(venueIds, sword.holder_venue_id, at, "holder_venue_id の館", errors);
    // 号ではない名称（D-063）
    if (sword.formal_name) {
      const unsigned = sword.mei === "無銘" || sword.mei_kind === "無銘" || sword.mei === "不明";
      if (sword.go || !unsigned) errors.push({ ...at, message: "formal_name は、号がなく、無銘か銘の分からない刀だけに付けます（D-063）" });
      if (sword.aliases.includes(sword.formal_name)) errors.push({ ...at, message: `formal_name の「${sword.formal_name}」が aliases にもあります（D-063）` });
    }
    // 見出しの横に添える別名（D-065）
    if (sword.known_as !== undefined) {
      if (!sword.aliases.includes(sword.known_as)) errors.push({ ...at, message: `known_as の「${sword.known_as}」が aliases にありません（D-065）` });
      if (!sword.go && !sword.formal_name) errors.push({ ...at, message: "known_as は、号か名称（formal_name）が見出しになる刀だけに付けます（D-065）" });
      if (sword.known_as === sword.go || sword.search_terms?.includes(sword.known_as)) {
        errors.push({ ...at, message: `known_as の「${sword.known_as}」は、号と同じか、検索でだけ使う呼び名（search_terms、D-035）です（D-065）` });
      }
    }
    // 検索でだけ使う読み（D-055）
    const hasName = Boolean(sword.go) || Boolean(sword.formal_name) || sword.aliases.length > 0 || Boolean(sword.search_terms);
    const knownReadings = new Set([sword.go_reading]);
    for (const { reading, identified_by } of sword.search_readings ?? []) {
      if (!hasName && !identified_by) {
        errors.push({ ...at, message: `呼び名（go・formal_name・aliases・search_terms）のない刀の search_readings「${reading}」には、この刀を指すと分かる根拠（identified_by）が必要です（D-055）` });
      }
      if (knownReadings.has(reading)) {
        errors.push({ ...at, message: `search_readings の「${reading}」が、go_reading かほかの読みと重なっています（D-055）` });
      }
      knownReadings.add(reading);
    }
    if (sword.search_terms && !sword.name_note) {
      errors.push({ ...at, message: "search_terms を付けるには、呼び名の説明（name_note）が必要です（D-035）" });
    }
    // 読み物（D-051）：根拠の URL は sources にあるものだけ。評価（praise）には、2つ以上のサイトの出典が必要
    const sourceUrlSet = new Set(sword.sources.map((s) => s.url));
    const cited = [...(sword.highlights ?? []), ...(sword.episodes ?? []), ...(sword.reputation ? [sword.reputation] : [])];
    for (const url of new Set(cited.flatMap((c) => c.source_urls))) {
      if (!sourceUrlSet.has(url)) errors.push({ ...at, message: `読み物の source_urls "${url}" が、sources にありません（D-051）` });
    }
    // 見どころは、ひと続きの短い文章（D-075）。文ごとに「。」で終え、全体で180字まで
    const lead = (sword.highlights ?? []).map((h) => h.text);
    if (lead.some((t) => !t.endsWith("。"))) errors.push({ ...at, message: "見どころ（highlights）の文は、「。」で終えてください（D-075）" });
    if (lead.join("").length > 180) errors.push({ ...at, message: "見どころ（highlights）は、全体で180字までにしてください（D-075）" });
    // 公開についての案内（D-056）：根拠の URL は sources にあるものだけ
    for (const url of new Set(sword.access_note?.source_urls)) {
      if (!sourceUrlSet.has(url)) errors.push({ ...at, message: `公開についての案内（access_note）の source_urls "${url}" が、sources にありません（D-056）` });
    }
    if (sword.reputation?.kind === "praise" && new Set(sword.reputation.source_urls.map((u) => new URL(u).hostname)).size < 2) {
      errors.push({ ...at, message: "出来ばえの評価（reputation の praise）には、2つ以上のサイトの出典が必要です（D-051）" });
    }
    checkConfirmedSources("swords.json", sword, errors, warnings);
  }

  for (const ex of exhibitions.items) {
    const at = { file: "exhibitions.json" as const, target: ex.id };
    checkRef(venueIds, ex.venue_id, at, "venue_id の館", errors);

    if (ex.end_date !== null && ex.start_date > ex.end_date) {
      errors.push({ ...at, message: `会期の開始日（${ex.start_date}）が終了日（${ex.end_date}）より後です` });
    }
    const datesToCheck: [label: string, date: string | null][] = [
      ["会期の開始日", ex.start_date],
      ["会期の終了日", ex.end_date],
      ...ex.periods.flatMap((p): [string, string][] => [
        [`展示期間「${p.id}」の開始日`, p.start_date],
        [`展示期間「${p.id}」の終了日`, p.end_date],
      ]),
    ];
    for (const [label, date] of datesToCheck) {
      if (date !== null && isPlaceholderDate(date)) {
        errors.push({
          ...at,
          message: `${label}（${date}）は代用の値と思われます。終了日が分からない場合は、会期の end_date を null にしてください`,
        });
      }
    }
    if (ex.permanent) {
      if (ex.end_date !== null) errors.push({ ...at, message: "常設展示（permanent）では、end_date を null にしてください（D-041）" });
      if (ex.periods.length > 0) errors.push({ ...at, message: "常設展示（permanent）には、展示期間の区分（periods）を付けられません（D-041）" });
      if (ex.start_date > today) errors.push({ ...at, message: "常設展示（permanent）の start_date は、常設と確かめた日（今日以前）にしてください（D-041）" });
    } else if (ex.end_date === null) {
      warnings.push({ ...at, message: "会期の終了日が未定です（end_date: null）。公式サイトで確認してください" });
    }

    const periodIds = new Set<string>();
    for (const p of ex.periods) {
      if (periodIds.has(p.id)) {
        errors.push({ ...at, message: `展示期間のID "${p.id}" が重複しています` });
      }
      periodIds.add(p.id);
      if (p.start_date > p.end_date) {
        errors.push({ ...at, message: `展示期間「${p.id}」の開始日（${p.start_date}）が終了日（${p.end_date}）より後です` });
      }
      if (p.start_date < ex.start_date || (ex.end_date !== null && p.end_date > ex.end_date)) {
        errors.push({
          ...at,
          message: `展示期間「${p.id}」（${p.start_date}〜${p.end_date}）が会期（${ex.start_date}〜${ex.end_date ?? "終了日未定"}）の外にはみ出しています`,
        });
      }
    }

    ex.exhibits.forEach((exhibit, i) => {
      const exhibitAt = { ...at, target: `${ex.id} の出品 #${i}（${exhibit.label}）` };
      checkRef(swordIds, exhibit.sword_id, exhibitAt, "sword_id の刀剣", errors);
      checkRef(smithIds, exhibit.smith_id, exhibitAt, "smith_id の刀匠", errors);
      for (const pid of exhibit.period_ids ?? []) {
        checkRef(periodIds, pid, exhibitAt, "period_ids の展示期間", errors);
      }
      if (exhibit.dates_unconfirmed) {
        if (exhibit.sword_id === undefined) {
          errors.push({ ...exhibitAt, message: "dates_unconfirmed を付けるには sword_id が必要です" });
        }
        if (exhibit.period_ids !== undefined) {
          errors.push({ ...exhibitAt, message: "dates_unconfirmed と period_ids は同時に付けられません" });
        }
      }
    });

    checkConfirmedSources("exhibitions.json", ex, errors, warnings);

    if (ex.added_at !== undefined && ex.added_at > today) {
      errors.push({ ...at, message: `サイトに載せた日（added_at: ${ex.added_at}）が未来の日付です` });
    }

    const status = exhibitionStatus(ex, today);
    if ((status === "ongoing" || status === "upcoming") && ex.added_at === undefined) {
      warnings.push({ ...at, message: "サイトに載せた日（added_at）がありません。新着の一覧と RSS に出ません" });
    }
    if ((status === "ongoing" || status === "upcoming") && daysBetween(ex.verified_at, today) > VERIFIED_AT_MAX_AGE_DAYS) {
      warnings.push({
        ...at,
        message: `開催中・開催予定の展覧会ですが、最終確認日（${ex.verified_at}）が${VERIFIED_AT_MAX_AGE_DAYS}日より前です`,
      });
    }

    if (ex.exhibits.length > 0) {
      const unlinked = ex.exhibits.filter((e) => !e.sword_id && !e.smith_id).length;
      const ratio = unlinked / ex.exhibits.length;
      if (ratio > UNLINKED_EXHIBIT_RATIO_THRESHOLD) {
        warnings.push({
          ...at,
          message: `出品リスト${ex.exhibits.length}件のうち${unlinked}件が、刀剣にも刀匠にもリンクしていません`,
        });
      }
    }
  }

  const sampleCount = [venues, smiths, swords, exhibitions]
    .flatMap((c) => c.rawItems)
    .filter((item) => item && typeof item === "object" && "_sample" in item && item._sample === true).length;
  if (sampleCount > 0) {
    warnings.push({
      file: "data/*.json",
      target: "(全体)",
      message: `動作確認用のサンプルデータ（_sample: true）が${sampleCount}件あります。公開前に本番データに置き換えてください`,
    });
  }

  return { errors, warnings };
}

export function formatIssue(issue: Issue): string {
  return `  ${issue.file} [${issue.target}] ${issue.message}`;
}
