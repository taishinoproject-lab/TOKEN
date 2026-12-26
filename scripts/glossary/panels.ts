// 刀の基礎知識の、名前つきの写真と、姿の見比べの写真を作る（D-076）。切り出す所は src/lib/guide-photos.ts。
// 拵の写真は、ColBase の「沃懸地葵紋蒔絵螺鈿打刀」（F-19985-2）を縮めたもの（scripts/glossary/koshirae/）。
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { GUIDE_PHOTOS, SUGATA, type GuidePhoto } from "../../src/lib/guide-photos";

const dir = (path: string) => new URL(path, import.meta.url).pathname;
const swords = JSON.parse(readFileSync(new URL("../../data/swords.json", import.meta.url), "utf8")) as {
  id: string;
  blade_length_cm?: number;
  image?: { file: string };
}[];
const swordOf = (id: string) => {
  const sword = swords.find((s) => s.id === id);
  if (!sword?.image) throw new Error(`写真のない刀です: ${id}`);
  return { ...sword, file: dir("../../src/assets/swords/") + sword.image.file };
};

export async function buildPanels(): Promise<void> {
  for (const [id, photo] of Object.entries(GUIDE_PHOTOS) as [string, GuidePhoto][]) {
    const file = "sword" in photo.source ? swordOf(photo.source.sword).file : dir(`./koshirae/${photo.source.koshirae}.jpg`);
    const { width: w, height: h } = await sharp(file).metadata();
    const [x, y, bw, bh] = photo.box;
    const pad = { left: Math.max(0, -x), top: Math.max(0, -y), right: Math.max(0, x + bw - w), bottom: Math.max(0, y + bh - h) };
    const wide = await sharp(file)
      .extend({ ...pad, ...(photo.fill === "black" ? { background: "#000" } : { extendWith: "copy" as const }) })
      .png()
      .toBuffer();
    await sharp(wide)
      .extract({ left: x + pad.left, top: y + pad.top, width: bw, height: bh })
      .resize({ width: photo.units * 4, kernel: "lanczos3" })
      .jpeg({ quality: 84, mozjpeg: true })
      .toFile(dir(`../../src/assets/guide/${id}.jpg`));
  }
  // 姿の見比べ。どちらも、1cm が同じ大きさになるように縮める
  const [WIDTH, HEIGHT, CM] = [1675, 230, 124];
  for (const { sword: id, mune, tip } of SUGATA) {
    const { file, blade_length_cm: length } = swordOf(id);
    if (!length) throw new Error(`刃長のない刀です: ${id}`);
    const { width: w } = await sharp(file).metadata();
    const scale = ((WIDTH / CM) * length) / (tip - mune);
    const blade = sharp(await sharp(file).trim({ background: "#000", threshold: 24 }).png().toBuffer());
    const { width: tw, height: th } = await blade.metadata();
    const resized = await blade.resize({ width: Math.round(tw * scale), kernel: "lanczos3" }).png().toBuffer();
    if (w * scale > WIDTH * 1.1) throw new Error(`幅に入りません: ${id}`);
    await sharp({ create: { width: WIDTH, height: HEIGHT, channels: 3, background: "#000" } })
      .composite([{ input: resized, left: Math.round((WIDTH - tw * scale) / 2), top: Math.round((HEIGHT - th * scale) / 2) }])
      .jpeg({ quality: 84, mozjpeg: true })
      .toFile(dir(`../../src/assets/guide/sugata-${id}.jpg`));
  }
}
