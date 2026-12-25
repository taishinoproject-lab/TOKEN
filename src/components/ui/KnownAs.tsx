// 見出しの横に添える、よく知られた別名（D-065）。「鬼切丸（髭切）」の「（髭切）」。
// 入りきらないときは、別名の途中ではなく、名前と別名の間で折り返す（global.css の .known-as）。
export default function KnownAs({ name }: { name?: string }) {
  return name ? <span className="known-as">（{name}）</span> : null;
}
