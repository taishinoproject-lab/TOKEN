// 展示の予定がない刀のページに出す、同じ刀匠の「別の」作に会える展覧会（D-067）。
// 出品の行の絞り込み（sameSmithRows）はビルド時に、いつ会えるか（sameSmithPicks）はブラウザで今日の日付（日本時間）を使って決める。
import type { IsoDate } from "./date";
import { smithExhibitions } from "./listing";
import type { BladeType, Exhibit, Exhibition, Smith, Sword } from "./schema";
import { compareEndDates, exhibitDisplayRanges, exhibitionStatus, mergeRanges } from "./status";

type SwordFields = Pick<Sword, "id" | "attributions" | "blade_type" | "mei" | "mei_kind" | "designation">;

/** 種別を、館によって呼び分けが揺れるもの（脇指と短刀など）でまとめた組。分からなければ null */
function bladeGroup(text: string): string | null {
  // 直しの刀は、もとの種別で登録されていることがある
  if (/直し/.test(text)) return null;
  if (/[槍鎗]/.test(text)) return "槍";
  if (/薙刀/.test(text)) return "薙刀";
  if (/太刀/.test(text)) return "太刀";
  if (/短刀|脇[指差]/.test(text)) return "短刀・脇指";
  if (/刀/.test(text)) return "刀";
  if (/剣/.test(text)) return "剣";
  return null;
}

const DESIGNATIONS = ["国宝", "重要文化財", "重要美術品"] as const;

/**
 * 刀のデータに結び付いていない出品（題名だけの行）が、この刀とは別の1口だと言い切れるか。
 * 種別・指定・銘の有無のどれかが食い違うか、何口もまとめた行のときだけ true。
 * 同じかもしれない行（「国宝 一文字吉房の太刀」と、国宝の太刀 岡田切など）は false にして、「別の作」とは書かない。
 */
export function isClearlyAnotherWork(label: string, sword: Pick<SwordFields, "blade_type" | "mei" | "mei_kind" | "designation">): boolean {
  if (Number(/(\d+)口/.exec(label)?.[1] ?? 1) >= 2) return true;
  const designation = DESIGNATIONS.find((d) => label.startsWith(d));
  if (designation && sword.designation !== "不明" && designation !== sword.designation) return true;
  // 銘の中の字を種別と取り違えないように、銘より前だけを見る
  const labelGroup = bladeGroup(label.split("銘")[0]);
  const ownGroup = bladeGroup(sword.blade_type satisfies BladeType);
  if (labelGroup && ownGroup && labelGroup !== ownGroup) return true;
  const unsigned = sword.mei === "無銘" || sword.mei_kind === "無銘";
  const signed = sword.mei_kind === "銘" && !unsigned && sword.mei !== "不明";
  return label.includes("無銘") ? signed : unsigned && /(^|\s)銘/.test(label);
}

/** 題名だけの行が「伝」の作か（「太刀 無銘 伝 三条宗近」「刀 無銘 伝長光」） */
const isTraditionLabel = (label: string): boolean => /(^|[\s（(])伝/.test(label);

export interface SameSmithRow extends Pick<Exhibit, "period_ids" | "dates_unconfirmed"> {
  smithId: string;
  /** 「伝」の作 */
  tradition?: true;
}

export interface SameSmithExhibition extends Pick<Exhibition, "id" | "start_date" | "end_date" | "permanent" | "status" | "periods" | "confidence"> {
  rows: SameSmithRow[];
}

/** この刀の刀匠（流派だけの登録は除く）の、別の作が出品される展覧会と、その行 */
export function sameSmithRows(
  sword: SwordFields,
  swords: readonly SwordFields[],
  smiths: readonly Pick<Smith, "id" | "kind">[],
  exhibitions: readonly Exhibition[],
): SameSmithExhibition[] {
  const swordById = new Map(swords.map((s) => [s.id, s]));
  const byId = new Map<string, SameSmithExhibition>();
  for (const { smith_id: smithId } of sword.attributions) {
    const smith = smiths.find((s) => s.id === smithId);
    if (!smith || smith.kind === "school") continue;
    for (const ex of smithExhibitions(smithId, swords, exhibitions)) {
      const rows = ex.exhibits.flatMap((e): SameSmithRow[] => {
        if (e.sword_id === sword.id) return [];
        const dates = {
          ...(e.period_ids?.length ? { period_ids: e.period_ids } : {}),
          ...(e.dates_unconfirmed ? { dates_unconfirmed: e.dates_unconfirmed } : {}),
        };
        const linked = e.sword_id === undefined ? undefined : swordById.get(e.sword_id);
        if (linked) {
          const basis = linked.attributions.find((a) => a.smith_id === smithId)?.basis;
          return basis ? [{ smithId, ...(basis === "伝" ? { tradition: true as const } : {}), ...dates }] : [];
        }
        if (e.smith_id !== smithId || !isClearlyAnotherWork(e.label, sword)) return [];
        return [{ smithId, ...(isTraditionLabel(e.label) ? { tradition: true as const } : {}), ...dates }];
      });
      if (rows.length === 0) continue;
      const known = byId.get(ex.id);
      if (known) known.rows.push(...rows);
      else {
        const { id, start_date, end_date, permanent, status, periods, confidence } = ex;
        byId.set(id, { id, start_date, end_date, permanent, status, periods, confidence, rows });
      }
    }
  }
  return [...byId.values()];
}

export interface SameSmithPick {
  exhibitionId: string;
  /** 出る作の刀匠。どの作も「伝」なら tradition */
  makers: { smithId: string; tradition: boolean }[];
  /** now：いま会える（until が null なら終わりは未定か常設）。coming：これから。unconfirmed：展示日は要確認 */
  when: { kind: "now"; until: IsoDate | null; permanent?: true } | { kind: "coming"; from: IsoDate } | { kind: "unconfirmed" };
}

/** 出す展覧会の最大件数（D-067） */
export const SAME_SMITH_LIMIT = 2;

/**
 * 今日か、これから、別の作に会える展覧会。会える期間の終わりの近い順に2件までと、ほかにも展覧会のある刀匠。
 * 日付は、展覧会の会期ではなく、その作の展示期間で見る（前期だけの作は、前期が終わったら出さない）。
 */
export function sameSmithPicks(exhibitions: readonly SameSmithExhibition[], today: IsoDate): { picks: SameSmithPick[]; moreSmithIds: string[] } {
  const all = exhibitions.flatMap((ex): (SameSmithPick & { end: IsoDate | null })[] => {
    const status = exhibitionStatus(ex, today);
    if (status !== "ongoing" && status !== "upcoming") return [];
    const rangesOf = (row: SameSmithRow) => exhibitDisplayRanges(ex, row).filter((r) => r.end === null || today <= r.end);
    const dated = ex.rows.filter((row) => !row.dates_unconfirmed && rangesOf(row).length > 0);
    const rows = dated.length > 0 ? dated : ex.rows.filter((row) => row.dates_unconfirmed);
    if (rows.length === 0) return [];
    const makers = [...new Set(rows.map((r) => r.smithId))].map((smithId) => ({
      smithId,
      tradition: rows.every((r) => r.smithId !== smithId || r.tradition === true),
    }));
    // いちばん早く会える期間。いま会えるなら、その終わりまで
    const next = mergeRanges(dated.flatMap(rangesOf))[0];
    if (!next) return [{ exhibitionId: ex.id, makers, when: { kind: "unconfirmed" }, end: ex.end_date }];
    const when: SameSmithPick["when"] =
      next.start <= today
        ? { kind: "now", until: next.end, ...(next.permanent ? { permanent: true as const } : {}) }
        : { kind: "coming", from: next.start };
    return [{ exhibitionId: ex.id, makers, when, end: next.end }];
  });
  all.sort((a, b) => compareEndDates(a.end, b.end) || (a.exhibitionId < b.exhibitionId ? -1 : 1));
  return {
    picks: all.slice(0, SAME_SMITH_LIMIT).map(({ exhibitionId, makers, when }) => ({ exhibitionId, makers, when })),
    moreSmithIds: [...new Set(all.slice(SAME_SMITH_LIMIT).flatMap((e) => e.makers.map((m) => m.smithId)))],
  };
}
