// 刀の基礎知識（D-038）の、刀の略図の座標を計算する。
// 特定の刀や既存の図の写しではなく、部分の名前を示すために、数式だけで組み立てた線画。
// 切先を上、刃を左に向けた向きで作る。切先と棟区（むねまち）を結ぶ線（刃長）は、垂直な直線になる。

export interface Point {
  x: number;
  y: number;
}

export interface BladeOptions {
  /** 切先と棟区を結ぶ線の x 座標 */
  x: number;
  /** 切先の y 座標 */
  top: number;
  /** 刃長 */
  length: number;
  /** 反り（切先と棟区を結ぶ線から棟までの、いちばん深いところの距離） */
  sori: number;
  /** 元（手元側）の幅 */
  width: number;
  /** 茎の長さ */
  tang: number;
}

const STEPS = 80;
/** 切先の部分の長さ（刃長に対する割合） */
const KISSAKI = 0.1;

const range = (from: number, to: number, steps = STEPS): number[] =>
  Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);
const round = (n: number) => Math.round(n * 10) / 10;
export const toPath = (points: readonly Point[]): string =>
  points.map((p, i) => `${i === 0 ? "M" : "L"}${round(p.x)} ${round(p.y)}`).join("");

/** t は、切先が 0、棟区が 1。茎の部分は 1 より大きい。 */
export function bladeFigure({ x, top, length, sori, width, tang }: BladeOptions) {
  const y = (t: number) => top + length * t;
  const mune = (t: number): Point => ({ x: x - sori * 4 * t * (1 - t), y: y(t) });
  const bodyWidth = (t: number) => width * (0.76 + 0.24 * t);
  const widthAt = (t: number) => (t >= KISSAKI ? bodyWidth(t) : bodyWidth(KISSAKI) * (t / KISSAKI) ** 0.62);
  const ha = (t: number): Point => ({ x: mune(t).x - widthAt(t), y: y(t) });
  const shinogi = (t: number): Point => ({ x: mune(t).x - bodyWidth(t) * 0.32, y: y(t) });
  // 刃文は、大小の波を重ねただけの、架空の形
  const hamon = (t: number): Point => {
    const wave = Math.sin(t * 58) * 0.045 + Math.sin(t * 23 + 1) * 0.035;
    return { x: ha(t).x + Math.min(widthAt(t), bodyWidth(t) * (0.27 + (t > KISSAKI ? wave : 0))), y: y(t) };
  };

  // 茎：棟区・刃区で一段細くなり、先へ向かって少しずつ細くなる
  const tangEnd = 1 + tang / length;
  const tangT = range(1, tangEnd, 20);
  const tangMune = tangT.map((t) => ({ x: mune(t).x - width * 0.08, y: y(t) }));
  const tangHa = tangT.map((t) => ({ x: mune(t).x - width * (0.82 - 0.2 * ((t - 1) / (tangEnd - 1))), y: y(t) }));
  const tangCenter = (ratio: number): Point => {
    const i = Math.round(ratio * 20);
    return { x: (tangMune[i]!.x + tangHa[i]!.x) / 2, y: tangMune[i]!.y };
  };
  const tip = { x: round((tangMune.at(-1)!.x + tangHa.at(-1)!.x) / 2), y: round(y(tangEnd) + width * 0.16) };

  const body = range(0, 1);
  const hamonLine = range(0.02, 1, 240).map(hamon);
  return {
    /** 刀身の輪郭（切先から、棟、区、刃の順） */
    blade: `${toPath([...body.map(mune), ...body.map(ha).reverse()])}Z`,
    /** 刃文から刃先までの、白く見える部分 */
    haArea: `${toPath([...hamonLine, ...range(0.02, 1).map(ha).reverse()])}Z`,
    hamon: toPath(hamonLine),
    /** 鎬の筋（横手から茎まで）と、切先の中の小鎬 */
    shinogi: toPath([mune(0.006), ...range(KISSAKI, 1).map(shinogi)]),
    yokote: toPath([ha(KISSAKI), shinogi(KISSAKI)]),
    tang: `${toPath([...tangMune, tip, ...tangHa.reverse()])}Z`,
    chord: toPath([mune(0), mune(1)]),
    at: { mune, ha, shinogi, hamon, tangCenter },
  };
}
