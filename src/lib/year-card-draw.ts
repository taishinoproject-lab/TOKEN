// 「その年に会えた刀」の画像（D-037）を、端末の中の canvas に描く。サーバーには送らない（D-008）。
// 見た目はシェア用画像（src/lib/og/OgImage.tsx）と同じく案A：白木の地、二重罫、白鞘の枠に縦書きの名。
import { verticalChars } from "./vertical";
import { sayaFont } from "./saya";
import { layoutNames, NAME_LINE_HEIGHT, type YearCardContent } from "./year-card";

export const YEAR_CARD_WIDTH = 1080;
export const YEAR_CARD_HEIGHT = 1350;

// docs/design/system.md §1 の色
const C = { shiraki: "#F3EDE1", shiraki2: "#EAE2D2", washi: "#FBF8F2", sumi: "#1E1B18", usuzumi: "#5C554D", mokume: "#CFC2AB" };

const FONT = {
  fude: { weight: 400, family: '"Yuji Syuku", "Shippori Mincho", serif' },
  mincho: { weight: 600, family: '"Shippori Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif' },
  title: { weight: 800, family: '"Shippori Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif' },
  gothic: { weight: 400, family: '"Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif' },
} as const;
type FontRole = keyof typeof FONT;

const LOGO = "訪剣";
const TAGLINE = "−TOKEN−　推しの刀に、会いにゆく。";
/** 書体の読み込みを待つ最大の時間。過ぎたら、端末の書体で描く */
const FONT_TIMEOUT_MS = 10_000;

const PAD = 72;
const RIGHT = YEAR_CARD_WIDTH - PAD;
const PANEL = { x: PAD, y: 292, width: RIGHT - PAD, height: 800 };
const NAMES = { x: PANEL.x + 56, y: PANEL.y + 44, width: PANEL.width - 112, height: PANEL.height - 128 };
const REST_HEIGHT = 64;

const fontOf = (role: FontRole, size: number) => `${FONT[role].weight} ${size}px ${FONT[role].family}`;

/** 画像に出す文字の書体を読み込む。Google Fonts は文字の範囲ごとにファイルが分かれているため、使う文字を渡す */
async function loadFonts(content: YearCardContent): Promise<void> {
  const text: Record<FontRole, string> = {
    fude: "",
    mincho: `0123456789ほか${content.unit}${content.stats.map((s) => s.unit).join("")}`,
    title: LOGO + content.title,
    gothic: TAGLINE + content.stats.map((s) => s.label).join(""),
  };
  // 括弧などは縦書き用の字形に置き換わるため、置き換えたあとの文字で読み込む（長すぎる名の省略記号も含める）
  for (const name of content.names) text[sayaFont(name.text, name.isGo)] += verticalChars(`${name.text}…`).join("");
  const loading = (Object.keys(FONT) as FontRole[])
    .filter((role) => text[role] !== "")
    .map((role) => document.fonts.load(fontOf(role, 40), text[role]));
  // 読み込めない書体があっても、端末の書体で描けるようにする
  await Promise.race([Promise.allSettled(loading), new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS))]);
}

/** 横書きの文字を、字間を空けて描く（canvas の letterSpacing が使えないブラウザがあるため、1文字ずつ置く）。右端の位置を返す */
function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: { role: FontRole; size: number; color?: string; tracking?: number },
): number {
  ctx.font = fontOf(opts.role, opts.size);
  ctx.fillStyle = opts.color ?? C.sumi;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  let at = x;
  for (const char of text) {
    ctx.fillText(char, at, y);
    at += ctx.measureText(char).width + opts.size * (opts.tracking ?? 0);
  }
  return at;
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, content: YearCardContent): void {
  ctx.fillStyle = C.shiraki;
  ctx.fillRect(0, 0, YEAR_CARD_WIDTH, YEAR_CARD_HEIGHT);
  line(ctx, 36, 0, 36, YEAR_CARD_HEIGHT, C.mokume);
  line(ctx, YEAR_CARD_WIDTH - 36, 0, YEAR_CARD_WIDTH - 36, YEAR_CARD_HEIGHT, C.mokume);

  // 見出しと二重罫
  const logoEnd = drawText(ctx, LOGO, PAD, 104, { role: "title", size: 40, tracking: 0.16 });
  drawText(ctx, TAGLINE, logoEnd + 14, 102, { role: "gothic", size: 24, color: C.usuzumi, tracking: 0.08 });
  drawText(ctx, content.title, PAD, 218, { role: "title", size: 68, tracking: 0.08 });
  line(ctx, PAD, 254, RIGHT, 254, C.sumi);
  line(ctx, PAD, 260, RIGHT, 260, C.sumi);

  // 白鞘の枠（継ぎ目の線と目釘穴）
  ctx.fillStyle = C.washi;
  ctx.fillRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  ctx.strokeStyle = C.mokume;
  ctx.lineWidth = 2;
  ctx.strokeRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  const panelBottom = PANEL.y + PANEL.height;
  for (const x of [PANEL.x + 28, PANEL.x + PANEL.width - 28]) line(ctx, x, PANEL.y + 1, x, panelBottom - 1, C.shiraki2);
  ctx.strokeStyle = C.mokume;
  ctx.beginPath();
  ctx.arc(PANEL.x + PANEL.width / 2, panelBottom - 38, 11, 0, Math.PI * 2);
  ctx.stroke();

  // 刀の名（縦書き）
  const layout = layoutNames(content.names.map((n) => n.text), { ...NAMES, restHeight: REST_HEIGHT });
  const step = layout.size * NAME_LINE_HEIGHT;
  ctx.fillStyle = C.sumi;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const name of layout.placed) {
    const { text, isGo } = content.names[name.index];
    ctx.font = fontOf(sayaFont(text, isGo), layout.size);
    for (const [i, column] of name.columns.entries()) {
      let y = NAMES.y + name.y;
      for (const char of column) {
        if (char !== null) ctx.fillText(char, NAMES.x + name.xs[i], y + step / 2);
        y += char === null ? layout.size * 0.5 : step;
      }
    }
  }
  if (layout.rest > 0) {
    drawText(ctx, `ほか${layout.rest}${content.unit}`, NAMES.x, panelBottom - 72, { role: "mincho", size: 36, tracking: 0.06 });
  }

  // 数
  const cell = (RIGHT - PAD) / content.stats.length;
  for (const [i, stat] of content.stats.entries()) {
    const x = PAD + cell * i + (i === 0 ? 0 : 32);
    if (i > 0) line(ctx, PAD + cell * i, 1138, PAD + cell * i, 1270, C.mokume);
    drawText(ctx, stat.label, x, 1164, { role: "gothic", size: 28, color: C.usuzumi, tracking: 0.06 });
    const end = drawText(ctx, String(stat.value), x, 1262, { role: "mincho", size: 88 });
    drawText(ctx, stat.unit, end + 10, 1260, { role: "mincho", size: 40 });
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
