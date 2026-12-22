// 推しの刀の登録を読み書きするフック。別のタブでの変更は storage イベントで反映する。
import { useCallback, useEffect, useState } from "react";
import { loadOshi, OSHI_CHANGED_EVENT, OSHI_STORAGE_KEY, toggleOshi, type ToggleResult } from "../../lib/oshi";
import { browserStorage } from "../../lib/visits";

export interface OshiState {
  ids: string[];
  /** 読み込みが済んだか（サーバーで作ったHTMLの時点では、登録はまだ読めない） */
  ready: boolean;
  /** localStorage が使えるか */
  available: boolean;
}

export function useOshi() {
  const [state, setState] = useState<OshiState>({ ids: [], ready: false, available: true });

  useEffect(() => {
    const reload = () => setState({ ...loadOshi(browserStorage()), ready: true });
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === OSHI_STORAGE_KEY) reload();
    };
    reload();
    window.addEventListener(OSHI_CHANGED_EVENT, reload);
    window.addEventListener("storage", onStorage);
    // 「戻る」で画面が復元されたときにも読み直す
    window.addEventListener("pageshow", reload);
    return () => {
      window.removeEventListener(OSHI_CHANGED_EVENT, reload);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", reload);
    };
  }, []);

  const toggle = useCallback((swordId: string): ToggleResult => {
    const result = toggleOshi(browserStorage(), swordId);
    if (result === "ok") window.dispatchEvent(new Event(OSHI_CHANGED_EVENT));
    return result;
  }, []);

  return { ...state, toggle };
}
