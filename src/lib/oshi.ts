// 推しの刀（D-034）：登録した刀のIDを、ブラウザの localStorage にだけ保存する（サーバーには送らない。D-008）。
// localStorage が使えない・値が壊れているときも、画面が壊れないようにする。
import type { NowExhibition } from "../components/NowOnDisplay";
import type { IsoDate } from "./date";
import { swordStatus } from "./status";
import { swordStatusView, type StatusTone, type SwordStatusView } from "./status-view";
import type { StorageLike } from "./visits";

/** localStorage のキー。形式を変えるときは末尾の版を上げる */
export const OSHI_STORAGE_KEY = "token:oshi:v1";

/** 同じページの中の別の部品に、登録が変わったことを知らせるイベントの名前 */
export const OSHI_CHANGED_EVENT = "token:oshi-changed";

/** 登録できる刀の最大数 */
export const OSHI_MAX = 100;

const SWORD_ID = /^[a-z0-9-]+$/;

/** localStorage の文字列から、登録した刀のIDを読み出す（登録した順）。壊れた値と重複は飛ばす */
export function parseOshi(raw: string | null): string[] {
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const ids = data.filter((v): v is string => typeof v === "string" && SWORD_ID.test(v));
  return [...new Set(ids)].slice(0, OSHI_MAX);
}

export interface LoadedOshi {
  ids: string[];
  /** localStorage が使えるか */
  available: boolean;
}

export function loadOshi(storage: StorageLike | null): LoadedOshi {
  if (!storage) return { ids: [], available: false };
  try {
    return { ids: parseOshi(storage.getItem(OSHI_STORAGE_KEY)), available: true };
  } catch {
    return { ids: [], available: false };
  }
}

/** ok：保存した、full：上限に達している、failed：保存できない */
export type ToggleResult = "ok" | "full" | "failed";

/**
 * 登録していなければ足し、登録済みなら外して保存する。
 * 別のタブでの変更を消さないように、保存されている値を読み直してから書き換える。
 */
export function toggleOshi(storage: StorageLike | null, swordId: string): ToggleResult {
  const { ids, available } = loadOshi(storage);
  if (!storage || !available) return "failed";
  const registered = ids.includes(swordId);
  if (!registered && ids.length >= OSHI_MAX) return "full";
  const next = registered ? ids.filter((id) => id !== swordId) : [...ids, swordId];
  try {
    storage.setItem(OSHI_STORAGE_KEY, JSON.stringify(next));
    return "ok";
  } catch {
    return "failed";
  }
}

export interface OshiSword {
  id: string;
  heading: string;
  subtitle: string;
  holder: string;
}

/** トップの「推しの刀」が読み込むデータ（/oshi-index.json） */
export interface OshiIndex {
  swords: OshiSword[];
  /** 開催中・開催予定の展覧会 */
  exhibitions: NowExhibition[];
}

export interface OshiRow {
  sword: OshiSword;
  view: SwordStatusView;
  /** 状態の判定に使った展覧会。展示の予定がなければ null */
  exhibition: NowExhibition | null;
}

// 並び順：いま会える → これから展示 → 予定なし。表にない種類は、予定なしの前に並べる
const TONE_ORDER: Partial<Record<StatusTone, number>> = { ok: 0, soon: 1, plan: 1, hold: 3 };
const DEFAULT_ORDER = 2;

/** 日付がない（終了日が未定など）ものは、同じ順位の後ろに並べる */
const NO_DATE = "9999-99-99";

/**
 * 登録した刀を、今日の状態を付けて並べる。データにないIDは飛ばす。
 * 同じ順位の中では、終了日（これからのものは開始日）の早い順、同じなら登録した順。
 */
export function oshiRows(ids: readonly string[], index: OshiIndex, today: IsoDate): OshiRow[] {
  const swordById = new Map(index.swords.map((s) => [s.id, s]));
  return ids
    .flatMap((id) => {
      const sword = swordById.get(id);
      if (!sword) return [];
      const status = swordStatus(id, index.exhibitions, today);
      const view = swordStatusView(status);
      const exhibition =
        "exhibitionId" in status ? (index.exhibitions.find((e) => e.id === status.exhibitionId) ?? null) : null;
      const date = ("until" in status ? status.until : "from" in status ? status.from : null) ?? NO_DATE;
      return [{ row: { sword, view, exhibition }, order: TONE_ORDER[view.tone] ?? DEFAULT_ORDER, date }];
    })
    .sort((a, b) => a.order - b.order || a.date.localeCompare(b.date))
    .map(({ row }) => row);
}
