// 見直しの予定表（crawl/watch.json、D-052）の型・検証・「今日見るもの」の判定と文章。
// ファイルの読み込みは due.ts と scripts/validate-data.ts で行い、ここでは判定だけを行う。
import { z } from "zod";
import { formatMonthDayWeek, type IsoDate } from "../../src/lib/date.ts";
import { isoDateSchema } from "../../src/lib/schema.ts";
import { swordStatus, type ExhibitionForStatus } from "../../src/lib/status.ts";

/** 分類。意味と使い分けは docs/research-playbook.md §2 */
export const WATCH_KINDS = ["自動", "時期", "発表待ち", "当分見ない", "ブラウザ"] as const;

export const watchItemSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/, { error: "英小文字・数字・ハイフンだけにしてください" }),
  kind: z.enum(WATCH_KINDS, { error: `kind は ${WATCH_KINDS.join("・")} のどれかにしてください` }),
  /** 館・所蔵者などの名前（画面には出ない） */
  place: z.string().min(1),
  /** data/venues.json の館ID。「自動」では必須（crawl/targets.json にある館だけ） */
  venue_id: z.string().optional(),
  /** 見るページ。決まったページがなければ null にして、todo に探し方を書く */
  url: z.url({ protocol: /^https?$/ }).nullable(),
  sword_ids: z.array(z.string()),
  /** 次に見る日。「自動」だけ null */
  next_check: isoDateSchema.nullable(),
  /** 見終わったあと、次に見るまでの月数。1回で終わるものと「自動」は null */
  interval_months: z.number().int().min(1).max(24).nullable(),
  /** その日に見ること */
  todo: z.string().min(1),
  /** この日・この間隔にした理由 */
  why: z.string().min(1),
  /** 理由の根拠。公式のページに書かれているか、過去の実績などからの推定か */
  basis: z.enum(["公式", "推定"]),
  last_checked: isoDateSchema,
  last_result: z.string().min(1),
});

export const watchFileSchema = z.strictObject({
  $comment: z.string().optional(),
  items: z.array(watchItemSchema),
});

export type WatchItem = z.infer<typeof watchItemSchema>;

export interface WatchIssue {
  target: string;
  message: string;
}

export interface WatchRefs {
  swordIds: ReadonlySet<string>;
  venueIds: ReadonlySet<string>;
  /** 自動巡回の対象の館ID（crawl/targets.json） */
  crawledVenueIds: ReadonlySet<string>;
}

/** 次の予定（展示中・開催予定・出品予定）がなく、予定表にも載っていない有名な刀 */
export function uncoveredFamousSwords(
  famousIds: readonly string[],
  items: readonly WatchItem[],
  exhibitions: readonly ExhibitionForStatus[],
  today: IsoDate,
): string[] {
  const covered = new Set(items.flatMap((i) => i.sword_ids));
  return famousIds.filter((id) => !covered.has(id) && swordStatus(id, exhibitions, today).kind === "none");
}

/** 予定表の検証。形・日付・IDの誤りを返す（1つでもあればビルドを止める） */
export function checkWatch(raw: unknown, refs: WatchRefs): { items: WatchItem[]; errors: WatchIssue[] } {
  const parsed = watchFileSchema.safeParse(raw);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => {
      const index = issue.path[0] === "items" ? issue.path[1] : undefined;
      const item = typeof index === "number" ? (raw as { items: { id?: unknown }[] }).items[index] : undefined;
      const target = index === undefined ? "(ファイル全体)" : typeof item?.id === "string" ? item.id : `#${String(index)}`;
      return { target, message: `${issue.path.slice(index === undefined ? 0 : 2).join(".")}: ${issue.message}` };
    });
    return { items: [], errors };
  }

  const { items } = parsed.data;
  const errors: WatchIssue[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const add = (message: string) => errors.push({ target: item.id, message });
    if (seen.has(item.id)) add("IDが重複しています");
    seen.add(item.id);
    for (const id of item.sword_ids) if (!refs.swordIds.has(id)) add(`sword_ids の刀剣 "${id}" が存在しません`);
    if (item.venue_id !== undefined && !refs.venueIds.has(item.venue_id)) add(`venue_id の館 "${item.venue_id}" が存在しません`);

    if (item.kind === "自動") {
      if (item.next_check !== null) add("「自動」の next_check は null にしてください（人が見る日を決めるなら、ほかの分類にする）");
      if (item.venue_id === undefined || !refs.crawledVenueIds.has(item.venue_id)) {
        add("「自動」なのに、館が毎週の巡回（crawl/targets.json）に入っていません。ほかの分類に変えて、next_check を入れてください");
      }
    } else if (item.next_check === null) {
      add(`「${item.kind}」には next_check（次に見る日）が必要です`);
    } else if (item.next_check <= item.last_checked) {
      add(`next_check（${item.next_check}）が last_checked（${item.last_checked}）より後になっていません。次に見る日を書き換えてください`);
    }
  }
  return { items, errors };
}

/** 指定した日までに見るもの（過ぎたものも含む）を、日付の早い順に返す */
export function dueItems(items: readonly WatchItem[], until: IsoDate): (WatchItem & { next_check: IsoDate })[] {
  return items
    .filter((i): i is WatchItem & { next_check: IsoDate } => i.next_check !== null && i.next_check <= until)
    .sort((a, b) => (a.next_check === b.next_check ? 0 : a.next_check < b.next_check ? -1 : 1));
}

/** 月を足す。その月にない日は月末にする（1月31日の1か月後は2月28日） */
export function addMonths(date: IsoDate, months: number): IsoDate {
  const [y, m, d] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

export interface DueReport {
  today: IsoDate;
  items: readonly (WatchItem & { next_check: IsoDate })[];
  /** 予定も見直し日もない有名な刀のID */
  uncovered: readonly string[];
  /** 刀のID → 画面での名前 */
  swordNames: ReadonlyMap<string, string>;
}

function nextDateHint(item: WatchItem & { next_check: IsoDate }, today: IsoDate): string {
  const retry = addMonths(today, 1);
  if (item.interval_months === null) return `まだ発表がなければ \`${retry}\`。済んだら、この予定を消す`;
  // 毎年決まった時期に見るものは、見た日ではなく予定の日から数えて、時期がずれないようにする
  let next = addMonths(item.next_check, item.interval_months);
  while (next <= today) next = addMonths(next, item.interval_months);
  return next <= retry ? `\`${next}\`` : `\`${next}\`（まだ発表がなければ \`${retry}\`）`;
}

/** Issue の本文（Markdown）。見るものがなければ空文字 */
export function buildDueMarkdown({ today, items, uncovered, swordNames }: DueReport): string {
  if (items.length === 0 && uncovered.length === 0) return "";
  const name = (id: string) => swordNames.get(id) ?? id;
  const lines = [`## 今週、人が見るもの（${today}）`, ""];
  if (items.length > 0) {
    lines.push("公式ページを開いて、書いてあることだけ確かめます。見つからなくてもかまいません（日付を先に送れば、それまで出てきません）。", "");
  }
  for (const item of items) {
    const swords = item.sword_ids.length > 0 ? `（${item.sword_ids.map(name).join("・")}）` : "";
    lines.push(
      `- [ ] **${item.place}**${swords}`,
      `  - 見るページ: ${item.url ?? "決まったページなし"}`,
      `  - 見ること: ${item.todo}`,
      `  - 理由: ${item.why}${item.basis === "推定" ? "（推定）" : ""}`,
      `  - 前回: ${item.last_checked} ${item.last_result}`,
      `  - 予定の日: ${formatMonthDayWeek(item.next_check)} ／ 見たあとの \`next_check\`: ${nextDateHint(item, today)} ／ ID: \`${item.id}\``,
    );
  }
  if (items.length > 0) {
    lines.push(
      "",
      "**見終わったら**: `crawl/watch.json` を GitHub の鉛筆のボタンで開き、ID で探して、`next_check`（次に見る日）・`last_checked`（見た日）・`last_result`（結果を短く）を書き換える。展示が見つかったら、`docs/self-maintenance.md` の「4. 展覧会を手で追加する」で足す。",
    );
  }
  if (uncovered.length > 0) {
    lines.push(
      "",
      "### 次の予定も、見直す日も決まっていない有名な刀",
      "",
      ...uncovered.map((id) => `- ${name(id)}（\`${id}\`）`),
      "",
      "`crawl/watch.json` の、所蔵館の予定の `sword_ids` に ID を足す。",
    );
  }
  return `${lines.join("\n")}\n`;
}
