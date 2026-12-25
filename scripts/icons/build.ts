// アイコンを、このフォルダの元画像から作り直す（D-072）。元画像を変えたら `npm run icons` で実行する。
// 使う場所ごとに、元画像を分けている。
// - small.png    ブラウザのタブ用。小さくても見えるように、絵のまわりを詰め、線を太くしたもの
// - rounded.png  角の丸い、縁の光る形のまま。角の外は透明
// - square.png   iPhone 用。OS が角を丸めるので、縁の線を消し、四角いっぱいに広げたもの
// - maskable.png Android 用。OS が円などに切り抜くので、絵を中央の80%に収めたもの
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

function png(name: "small" | "rounded" | "square" | "maskable", size: number): Promise<Buffer> {
  return sharp(`scripts/icons/${name}.png`).resize(size, size).png().toBuffer();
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

await writeFile("public/favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png("small", size) })))));
await writeFile("public/icons/apple-touch-icon.png", await png("square", 180));
await writeFile("public/icons/icon-192.png", await png("rounded", 192));
await writeFile("public/icons/icon-512.png", await png("rounded", 512));
await writeFile("public/icons/maskable-512.png", await png("maskable", 512));
