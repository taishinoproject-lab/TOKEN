// 検索用の正規化（data-model.md §10.2）。検索語とデータの両方にかけてから照合する。
import { toShinjitai } from "./kanji-variants";

/** カタカナ（ァ〜ヶ、ヽヾ）をひらがなに変換する。長音記号「ー」はそのまま残す。 */
export function katakanaToHiragana(text: string): string {
  return text.replace(/[ァ-ヶヽヾ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * 検索用に文字列を正規化する。
 * 1. NFKC 正規化（全角英数・半角カナなどをそろえる）
 * 2. 空白を除く
 * 3. カタカナ → ひらがな
 * 4. 旧字体・異体字 → 新字体
 * 5. 英字を小文字にそろえる
 * 6. 号の送り仮名と「斬」をそろえる（童子切り・童子斬→童子切、一期一振り→一期一振）。「庖丁」は「包丁」にそろえる
 * 7. 「脇指」は、いま広く使われる「脇差」にそろえる（脇差し・脇指し・わきざしも同じ）
 */
export function normalizeForSearch(text: string): string {
  const nfkc = text.normalize("NFKC").replace(/\s+/g, "");
  return toShinjitai(katakanaToHiragana(nfkc))
    .toLowerCase()
    .replace(/[切斬]り?/g, "切")
    .replace(/振り/g, "振")
    .replace(/庖丁/g, "包丁")
    .replace(/脇[指差]し?|わきざし/g, "脇差");
}
