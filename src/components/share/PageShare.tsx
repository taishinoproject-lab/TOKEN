// 刀・展覧会のページの共有のボタン（D-037）。本文は、ブラウザの今日の日付（日本時間）で状態を判定して作る。
import { useEffect, useState } from "react";
import { todayJst } from "../../lib/date";
import { exhibitionShareText, swordShareText, type ExhibitionShareInput, type SwordShareInput } from "../../lib/share-text";
import ShareButtons from "./ShareButtons";

interface PageProps {
  /** 共有するページのURL（公開先が未設定ならサイト内のパス） */
  url: string;
  /** ビルド時の今日の日付（日本時間） */
  buildToday: string;
}

function useToday(buildToday: string): string {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return today;
}

export function SwordShare({ sword, url, buildToday }: PageProps & { sword: SwordShareInput }) {
  return <ShareButtons title={sword.name} text={swordShareText(sword, useToday(buildToday))} url={url} />;
}

export function ExhibitionShare({ exhibition, url, buildToday }: PageProps & { exhibition: ExhibitionShareInput }) {
  return <ShareButtons title={exhibition.title} text={exhibitionShareText(exhibition, useToday(buildToday))} url={url} />;
}
