// シェア用画像に入れる刀の写真。src/assets/swords/ の写真を、画像で使う幅に縮めて読む。
import { resolve } from "node:path";
import sharp from "sharp";

/** シェア用画像の大きさと、左右の余白 */
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const PAD = 64;
export const INNER = OG_WIDTH - PAD * 2;

/** 写真の幅。サイト共通の画像だけ、左右の端からはみ出させて大きく見せる */
export const photoWidth = (isSite: boolean): number => (isSite ? 1500 : INNER);

export interface LoadedPhoto {
  src: string;
  width: number;
  height: number;
}

export async function loadPhoto(file: string, width: number): Promise<LoadedPhoto> {
  const { data, info } = await sharp(resolve(process.cwd(), "src/assets/swords", file))
    .resize({ width })
    // 小さく出ても刀身が見えるように、トップページの写真（.hero）と同じくらい明るくする
    .modulate({ brightness: 1.18 })
    .jpeg({ quality: 90 })
    .toBuffer({ resolveWithObject: true });
  return { src: `data:image/jpeg;base64,${data.toString("base64")}`, width: info.width, height: info.height };
}
