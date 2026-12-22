// 刀剣詳細の「推しの刀に登録」ボタン（D-034）。
// サーバーで作ったHTMLでは押せない状態にし、読み込みのあとも位置がずれないように大きさをそろえる。
import { useState } from "react";
import { OSHI_MAX } from "../../lib/oshi";
import { useOshi } from "./useOshi";

export default function OshiButton({ swordId }: { swordId: string }) {
  const { ids, ready, available, toggle } = useOshi();
  const [error, setError] = useState("");
  const registered = ids.includes(swordId);

  const onClick = () => {
    const result = toggle(swordId);
    if (result === "full") setError(`登録できるのは${OSHI_MAX}口までです。`);
    else if (result === "failed") setError("保存できませんでした。");
    else setError("");
  };

  return (
    <div className="oshi-toggle">
      <button type="button" aria-pressed={registered} disabled={!ready || !available} onClick={onClick}>
        {registered ? "推しの刀に登録済み" : "推しの刀に登録"}
      </button>
      <p role="status">{available ? error : "このブラウザでは保存できないため、登録できません。"}</p>
    </div>
  );
}
