// アイコンを public/favicon.svg から作り直す。形を変えたら `npm run icons` で実行する。
// 角は OS が丸めるので、画像は四角のままにする。
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const svg = await readFile("public/favicon.svg");

/** scale: 絵を縮めて、まわりに黒い余白を足す割合（1 はそのまま） */
async function png(size: number, scale = 1): Promise<Buffer> {
  const inner = Math.round(size * scale);
  const pad = Math.floor((size - inner) / 2);
  const image = await sharp(svg, { density: (72 * inner) / 64 }).resize(inner, inner).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 3, background: "#000000" } })
    .composite([{ input: image, left: pad, top: pad }])
    .png()
    .toBuffer();
}

/** PNG をそのまま入れた .ico（SVG に対応していないブラウザと、検索結果のアイコン用） */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

await writeFile("public/favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(size) })))));
await writeFile("public/icons/apple-touch-icon.png", await png(180, 0.86));
await writeFile("public/icons/icon-192.png", await png(192, 0.86));
await writeFile("public/icons/icon-512.png", await png(512, 0.86));
// Android は、まわりを円などに切り抜く。中央の80%に収める
await writeFile("public/icons/maskable-512.png", await png(512, 0.68));
