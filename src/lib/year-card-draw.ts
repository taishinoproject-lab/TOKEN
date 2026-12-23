// 「その年に会えた刀」の画像（D-037）を、端末の中の canvas に描く。サーバーには送らない（D-008）。
// 見た目は、刀のページやシェア用画像（src/lib/og/OgImage.tsx）と同じ組み方：黒い地、細く大きな見出し、細い線。
import { layoutNames, NAME_ROW_HEIGHT, type YearCardContent } from "./year-card";

export const YEAR_CARD_WIDTH = 1080;
export const YEAR_CARD_HEIGHT = 1350;

// 黒い舞台（.stage）の色。docs/design/system.md §1
const C = { bg: "#000000", ink: "#ffffff", ink2: "#999999", line: "#333333" };

const LOGO = "訪剣";
/** 書体の読み込みを待つ最大の時間。過ぎたら、端末の書体で描く */
const FONT_TIMEOUT_MS = 10_000;

const PAD = 72;
const RIGHT = YEAR_CARD_WIDTH - PAD;
const NAMES = { x: PAD, y: 316, width: RIGHT - PAD, height: 790 };

type Weight = 200 | 400 | 700;
/** サイトの書体（global.css の --font-sans）をそのまま使う */
const fontOf = (weight: Weight, size: number) => `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;

/** 画像に出す文字の書体を読み込む。書体は文字の範囲ごとにファイルが分かれているため、使う文字を渡す */
async function loadFonts(content: YearCardContent): Promise<void> {
  const labels = content.stats.map((s) => s.label + s.unit).join("");
  const text: Record<Weight, string> = {
    200: `0123456789${content.title}`,
    400: `0123456789ほか…${labels}${content.names.join("")}`,
    700: LOGO,
  };
  const loading = ([200, 400, 700] as const).map((weight) => document.fonts.load(fontOf(weight, 40), text[weight]));
  // 読み込めない書体があっても、端末の書体で描けるようにする
  await Promise.race([Promise.allSettled(loading), new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS))]);
}

/** 文字を描き、右端の位置を返す */
function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: { weight: Weight; size: number; color?: string },
): number {
  ctx.font = fontOf(opts.weight, opts.size);
  ctx.fillStyle = opts.color ?? C.ink;
  ctx.fillText(text, x, y);
  return x + ctx.measureText(text).width;
}

function rule(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, Math.round(y), width, 2);
}

function draw(ctx: CanvasRenderingContext2D, content: YearCardContent): void {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, YEAR_CARD_WIDTH, YEAR_CARD_HEIGHT);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  drawText(ctx, LOGO, PAD, 108, { weight: 700, size: 38 });
  drawText(ctx, content.title, PAD - 4, 254, { weight: 200, size: 100 });
  rule(ctx, PAD, NAMES.y - 4, RIGHT - PAD, C.ink);

  // 刀の名。1行ごとに細い線で区切る
  ctx.font = fontOf(400, 100);
  const layout = layoutNames(content.names, NAMES, (text) => ctx.measureText(text).width / 100);
  const row = layout.size * NAME_ROW_HEIGHT;
  const cells = layout.placed.map((p) => ({ ...p, color: C.ink }));
  if (layout.rest > 0) {
    // 「ほか○口」は、最後の1つ分の場所に入れる
    const last = layout.placed[layout.placed.length - 1];
    cells.push({ ...last, text: `ほか${layout.rest}${content.unit}`, y: last.y + row, color: C.ink2 });
  }
  for (const { text, x, y, width, color } of cells) {
    drawText(ctx, text, NAMES.x + x, NAMES.y + y + row / 2 + layout.size * 0.36, { weight: 400, size: layout.size, color });
    rule(ctx, NAMES.x + x, NAMES.y + y + row - 2, width, C.line);
  }

  // 数
  const cell = (RIGHT - PAD) / 3;
  for (const [i, stat] of content.stats.entries()) {
    const x = PAD + cell * i;
    drawText(ctx, stat.label, x, 1172, { weight: 400, size: 28, color: C.ink2 });
    const end = drawText(ctx, String(stat.value), x - 4, 1278, { weight: 200, size: 104 });
    drawText(ctx, stat.unit, end + 8, 1276, { weight: 400, size: 32 });
  }
}

/** 画像（PNG）を作る。canvas が使えないなどで作れなければ、例外を出す */
export async function renderYearCard(content: YearCardContent): Promise<Blob> {
  await loadFonts(content);
  const canvas = document.createElement("canvas");
  canvas.width = YEAR_CARD_WIDTH;
  canvas.height = YEAR_CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas を使えません");
  draw(ctx, content);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("画像を作れませんでした"))), "image/png");
  });
}
