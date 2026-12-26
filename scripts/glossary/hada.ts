// 地鉄の肌の略図。木目は、年輪の層を斜めに切った断面なので、なめらかな起伏に沿って明暗をくり返すと描ける。
// 線の濃さにもむらを付けて、鍛えた鉄の肌の、出たり消えたりする見え方に近づける。
type Field = (x: number, y: number) => number;

function hash(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** なめらかな乱数の面（-1〜1） */
function noise(x: number, y: number, seed: number): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(x - ix), smooth(y - iy)];
  return mix(mix(hash(ix, iy, seed), hash(ix + 1, iy, seed), u), mix(hash(ix, iy + 1, seed), hash(ix + 1, iy + 1, seed), u), v) * 2 - 1;
}

/** 起伏。値が1進むごとに、木目の線が1本入る */
export const HADA_FIGURES = {
  masame: (x, y) => y / 9.5 + 0.9 * noise(x / 330, y / 60, 5) + 0.18 * noise(x / 80, y / 12, 11),
  nashiji: () => 0,
} satisfies Record<string, Field>;

const [DARK, LIGHT] = [44, 196];

/** 上から、鎬地、肌の見える平地、刃。灰色1色の画素で返す */
export function hadaPixels(id: keyof typeof HADA_FIGURES, width: number, height: number): Buffer {
  const top = Math.round(height * 0.12);
  const bottom = Math.round(height * 0.82);
  const f: Field = HADA_FIGURES[id];
  const out = Buffer.alloc(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const grit = (hash(x, y, 77) - 0.5) * 9;
      let v: number;
      if (y < top) v = 27 + grit * 0.4;
      else if (y < top + 2) v = 150;
      else if (id === "nashiji") {
        const speck = 0.55 * noise(x / 2.6, y / 2.1, 41) + 0.45 * noise(x / 5.2, y / 3.6, 17);
        v = 66 + 74 * Math.max(0, speck) ** 1.3 + 6 * noise(x / 60, y / 24, 9) + grit;
      } else {
        const py = y - top;
        const phase = f(x, py);
        const ridge = (0.5 + 0.5 * Math.cos(2 * Math.PI * phase)) ** 3.2;
        const strength = 0.62 + 0.38 * noise(x / 70, py / 22, 53);
        v = mix(DARK + 12, LIGHT, ridge * strength) + grit;
      }
      // 刃との境は、くっきりした線ではなく、少しぼかす
      const edge = Math.min(1, Math.max(0, (y - bottom + 7) / 14));
      v = mix(v, 214 + grit * 0.4, smooth(edge));
      out[y * width + x] = Math.max(0, Math.min(255, Math.round(v)));
    }
  }
  return out;
}
