// 共有のボタン（D-037）。端末の共有機能が使えれば「共有」、使えなければ「X に投稿」と「URL をコピー」を出す。
// 外部のプログラムは読み込まない。
import { useEffect, useState } from "react";
import { xPostUrl } from "../../lib/share-text";
import "./share.css";

interface Props {
  title: string;
  text: string;
  /** 共有するページのURL。サイト内のパスなら、開いているページから絶対URLにする */
  url: string;
}

/** wait：ブラウザの機能を確かめる前（サーバーで作ったHTML）、native：端末の共有機能、links：X とコピー */
type Mode = "wait" | "native" | "links";

export default function ShareButtons({ title, text, url }: Props) {
  const [mode, setMode] = useState<Mode>("wait");
  const [absoluteUrl, setAbsoluteUrl] = useState(url);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setAbsoluteUrl(new URL(url, window.location.href).href);
    setMode(typeof navigator.share === "function" ? "native" : "links");
  }, [url]);

  const onShare = async () => {
    setMessage("");
    try {
      await navigator.share({ title, text, url: absoluteUrl });
    } catch (error) {
      // 利用者が共有をやめたとき（AbortError）は何もしない。それ以外の失敗では、別の方法を出す
      if (error instanceof Error && error.name === "AbortError") return;
      setMode("links");
      setMessage("共有の画面を開けませんでした。ほかの方法をお使いください。");
    }
  };

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setMessage("URL をコピーしました。");
    } catch {
      setMessage("コピーできませんでした。アドレス欄の URL をお使いください。");
    }
  };

  return (
    <div className="share" role="group" aria-label="このページを共有">
      <div className="share-buttons">
        {mode === "links" ? (
          <>
            <a href={xPostUrl(text, absoluteUrl)} target="_blank" rel="noopener noreferrer">
              X に投稿<span className="sr-only">（別のタブで開きます）</span>
            </a>
            <button type="button" onClick={onCopy}>
              URL をコピー
            </button>
          </>
        ) : (
          <button type="button" disabled={mode === "wait"} onClick={onShare}>
            共有
          </button>
        )}
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
