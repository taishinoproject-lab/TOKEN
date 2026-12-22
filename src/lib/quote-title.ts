/** 展覧会の題名をかぎ括弧で囲む。「特別展「刀剣と…」」のように二重になる題名は、囲まずにそのまま出す */
export function quoteTitle(title: string): string {
  return title.includes("「") ? title : `「${title}」`;
}
