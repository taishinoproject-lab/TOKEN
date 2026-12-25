// 刀剣の表示名の組み立て（data-model.md §6.1）。表示名はデータとして持たず、ここで組み立てる。
import type { AttributionBasis, Smith, Sword } from "./schema";

export interface SwordDisplayName {
  /** 見出し。号、国の指定などの名称（formal_name）、「種別＋銘」の順に選ぶ。無銘なら、鑑定や言い伝えの刀匠を添える（D-063） */
  heading: string;
  /** 副題。号か名称があれば「種別＋銘」、なければ刀匠名 */
  subtitle: string;
}

type SwordNameFields = Pick<Sword, "go" | "formal_name" | "blade_type" | "mei" | "mei_kind" | "attributions">;
type SmithNameFields = Pick<Smith, "id" | "name" | "kind">;

/** 刀匠の表示名。流派単位の登録（kind: "school"、D-012）は「福岡一文字派（流派）」のように示す。 */
export function smithDisplayName(smith: Pick<Smith, "name" | "kind">): string {
  return smith.kind === "school" ? `${smith.name}（流派）` : smith.name;
}

/** 銘が分からないことを表すデータ上の値。画面には出さない。 */
export const MEI_UNKNOWN = "不明";

/** 「太刀 銘 三条」「刀 無銘」のような、種別＋銘の文字列。銘が不明なら種別だけ。 */
export function bladeAndMei(sword: Pick<Sword, "blade_type" | "mei" | "mei_kind">): string {
  const mei = sword.mei.trim();
  if (mei === "無銘" || sword.mei_kind === "無銘") {
    return `${sword.blade_type} 無銘`;
  }
  // 銘が分からない刀（データでは mei: "不明"）は、種別だけを出す。「槍 不明」のようには表示しない。
  if (mei === MEI_UNKNOWN) {
    return sword.blade_type;
  }
  const parts = [sword.blade_type, sword.mei_kind, mei].filter((p): p is string => Boolean(p && p.trim()));
  return parts.join(" ");
}

/** 帰属の根拠を添えた刀匠名。在銘はそのまま、極めは「（極め）」、伝は「伝 」を付ける。 */
export function attributedSmithName(name: string, basis: AttributionBasis): string {
  switch (basis) {
    case "在銘":
      return name;
    case "極め":
      return `${name}（極め）`;
    case "伝":
      return `伝 ${name}`;
  }
}

/** 帰属する刀匠名を並べた文字列。刀匠が見つからないIDは飛ばす。 */
export function smithNames(sword: Pick<Sword, "attributions">, smiths: readonly SmithNameFields[]): string {
  const byId = new Map(smiths.map((s) => [s.id, s]));
  return sword.attributions
    .map((a) => {
      const smith = byId.get(a.smith_id);
      return smith ? attributedSmithName(smithDisplayName(smith), a.basis) : null;
    })
    .filter((n): n is string => n !== null)
    .join("・");
}

const isUnsigned = (sword: Pick<Sword, "mei" | "mei_kind">) => sword.mei.trim() === "無銘" || sword.mei_kind === "無銘";

/** 号か、号ではないが広く使われる名称（国の指定の名称など） */
const properName = (sword: Pick<Sword, "go" | "formal_name">) => sword.go?.trim() || sword.formal_name?.trim() || null;

/**
 * 号のない刀の「種別＋銘」。無銘の刀は、「刀 無銘」だけでは見分けられないので、
 * 文化庁や館の書き方にならい、鑑定なら「刀 無銘 正宗」、言い伝えなら「刀 無銘 伝正宗」のように刀匠を添える（D-063）。
 */
function bladeMeiAndMaker(sword: SwordNameFields, smiths: readonly SmithNameFields[]): string {
  const base = bladeAndMei(sword);
  if (!isUnsigned(sword)) return base;
  const makers = sword.attributions.flatMap((a) => {
    const smith = smiths.find((s) => s.id === a.smith_id);
    return smith ? [a.basis === "伝" ? `伝${smith.name}` : smith.name] : [];
  });
  return makers.length > 0 ? `${base} ${makers.join("・")}` : base;
}

export function swordDisplayName(sword: SwordNameFields, smiths: readonly SmithNameFields[]): SwordDisplayName {
  const proper = properName(sword);
  if (proper) return { heading: proper, subtitle: bladeAndMei(sword) };
  const heading = bladeMeiAndMaker(sword, smiths);
  // 「伝正宗」まで見出しに出した刀は、副題で同じことをくり返さない。鑑定の刀匠は、「（極め）」と添えるために残す
  const repeated = isUnsigned(sword) && sword.attributions.every((a) => a.basis === "伝");
  return { heading, subtitle: repeated ? "" : smithNames(sword, smiths) };
}

/** 目録の見出しに出す銘の最大の文字数（省略記号を含む） */
export const CATALOG_MEI_MAX = 12;

/**
 * 目録の見出しに出す、銘の先頭の部分。銘の全文は刀剣詳細で表示する。
 * 1. 最初の区切り（「／」または空白）より前だけを残す。区切りは、表と裏、行や面の変わり目を表すため。
 * 2. 残りが CATALOG_MEI_MAX 文字を超えるなら、先頭から CATALOG_MEI_MAX − 1 文字にして「…」を付ける。
 * 3. 1 で後ろを落としたときも「…」を付け、続きがあることを示す。
 */
export function meiHead(mei: string): string {
  const full = mei.trim();
  const head = full.split(/[／/\s]/u)[0] || full;
  const chars = [...head];
  if (chars.length > CATALOG_MEI_MAX) return `${chars.slice(0, CATALOG_MEI_MAX - 1).join("")}…`;
  return head.length < full.length ? `${head}…` : head;
}

/**
 * 目録（一覧）での刀の名前。号か名称があれば、それと「種別＋銘」（銘は全文）。
 * なければ「種別＋銘の先頭の部分」（meiHead）だけにして、見出しが何行にもならないようにする。無銘の刀は、詳細と同じ見出しにする。
 * 刀匠は目録の刀匠の列に出すので、号がない刀の副題は空にする。
 */
export function catalogSwordName(sword: SwordNameFields, smiths: readonly SmithNameFields[]): SwordDisplayName {
  const proper = properName(sword);
  if (proper) return { heading: proper, subtitle: bladeAndMei(sword) };
  return { heading: bladeMeiAndMaker({ ...sword, mei: meiHead(sword.mei) }, smiths), subtitle: "" };
}

/**
 * 見出しの文字列に、よく知られた別名を添える:「鬼切丸（髭切）」（D-065）。題名（title）と共有の文で使う。
 * 画面の見出しでは、別名の途中で折り返さないように KnownAs.tsx を使う。
 * swordDisplayName・catalogSwordName には入れない（検索の結果と、目録の並び順を変えないため）。
 */
export const withKnownAs = (heading: string, knownAs?: string): string => (knownAs ? `${heading}（${knownAs}）` : heading);
