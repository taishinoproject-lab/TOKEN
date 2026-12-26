// 用語集（data/glossary.json）の画像を作る。
//   npm run glossary
// - 写真: 登録済みの刀の写真（src/assets/swords/、D-047）から、用語の見える所を切り出して拡大する。形は変えない。
//   変えるのは、向き、傾き、色（白黒にする）、明るさと濃淡だけ。
// - 肌の略図: 木目を、なめらかな起伏に沿った明暗として計算で描く。実在の刀や、既存の図の写しではない。
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { GLOSSARY } from "../../src/lib/glossary";
import { HADA_FIGURES, hadaPixels } from "./hada";
import { buildPanels } from "./panels";

const SWORDS = new URL("../../src/assets/swords/", import.meta.url).pathname;
const OUT = new URL("../../src/assets/glossary/", import.meta.url).pathname;
const swords = JSON.parse(readFileSync(new URL("../../data/swords.json", import.meta.url), "utf8")) as { id: string; image?: { file: string } }[];
/** できあがりの大きさ（3:1） */
const [WIDTH, HEIGHT] = [900, 300];

for (const term of GLOSSARY) {
  const p = term.photo;
  if (!p) continue;
  const file = swords.find((s) => s.id === p.sword_id)?.image?.file;
  if (!file) throw new Error(`写真のない刀です: ${p.sword_id}`);
  const upright = sharp(await sharp(SWORDS + file).rotate(p.rotate180 ? 180 : 0).png().toBuffer());
  const { width: w, height: h } = await upright.metadata();
  // 切り出す所より大きく取り、傾きを直してから、まん中を切り出す。写真の外は黒で埋める
  const height = p.width / 3;
  const half = Math.ceil(p.width * 0.6);
  const pad = half + 10;
  const big = await sharp(await upright.extend({ top: pad, bottom: pad, left: pad, right: pad, background: "#000" }).png().toBuffer())
    .extract({ left: p.x + pad - half, top: p.y + pad - half, width: half * 2, height: half * 2 })
    .png()
    .toBuffer();
  if (p.x > w || p.y > h) throw new Error(`切り出す所が、写真の外です: ${term.id}`);
  const turned = sharp(await sharp(big).rotate(p.angle, { background: "#000" }).png().toBuffer());
  const size = (await turned.metadata()).width;
  const crop = await turned
    .extract({ left: Math.round((size - p.width) / 2), top: Math.round((size - height) / 2), width: p.width, height: Math.round(height) })
    .png()
    .toBuffer();
  // 棟や溝の強い光に引きずられないように、明るさの上限は用語ごとに決める（white）
  const white = p.white ?? 230;
  await sharp(crop)
    .resize(WIDTH, HEIGHT, { kernel: "lanczos3", fit: "fill" })
    .grayscale()
    .linear(255 / (white - 18), (-18 * 255) / (white - 18))
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(`${OUT}${term.id}.jpg`);
}

for (const id of Object.keys(HADA_FIGURES) as (keyof typeof HADA_FIGURES)[]) {
  await sharp(hadaPixels(id, WIDTH, HEIGHT), { raw: { width: WIDTH, height: HEIGHT, channels: 1 } }).jpeg({ quality: 86, mozjpeg: true }).toFile(`${OUT}${id}.jpg`);
}
await buildPanels();
console.log("用語集の画像を作りました:", OUT);
