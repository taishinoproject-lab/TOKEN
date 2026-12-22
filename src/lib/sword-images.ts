// 刀の写真（D-047）。data/swords.json の image.file と、src/assets/swords/ の画像を結び付ける。
// 画像は Astro が大きさと形式（AVIF・WebP）を変えて出力する。データにあるのにファイルがなければ、ビルドを止める。
import type { ImageMetadata } from "astro";
import type { SwordImage } from "./schema";

const files = import.meta.glob<{ default: ImageMetadata }>("../assets/swords/*.{jpg,png,webp}", { eager: true });

export function swordImageAsset(image: SwordImage): ImageMetadata {
  const found = files[`../assets/swords/${image.file}`];
  if (!found) throw new Error(`刀の写真のファイルがありません: src/assets/swords/${image.file}`);
  return found.default;
}
