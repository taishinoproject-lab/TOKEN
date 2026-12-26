// 刀の基礎知識（/guide）の、名前つきの写真（D-076）。
// 切り出す所と、名前を付ける所を、ここだけに書く。画像は npm run glossary で src/assets/guide/ に作る。
// - 座標は、もとの写真のピクセル。名前の文字の位置だけは、できあがりの図の目盛り（幅は units）で書く。
// - box は写真の外にはみ出してよい。はみ出した所は、背景の色で埋める。

export interface PhotoLabel {
  text: string;
  reading: string;
  /** 指す所（もとの写真のピクセル） */
  to: [number, number];
  /** 文字の位置（図の目盛り）。y は名前の文字の下の線 */
  at: [number, number];
  anchor?: "start" | "middle" | "end";
}
export interface GuidePhoto {
  /** 刀剣のID（src/assets/swords/ の写真）か、拵の写真（scripts/glossary/koshirae/） */
  source: { sword: string } | { koshirae: string };
  /** 切り出す所: 左、上、幅、高さ */
  box: [number, number, number, number];
  units: number;
  /** 背景。black は黒で、copy は写真の端の色をのばして埋める */
  fill: "black" | "copy";
  alt: string;
  labels: PhotoLabel[];
}

export const GUIDE_PHOTOS = {
  "blade-whole": {
    source: { sword: "daihannya-nagamitsu" },
    box: [0, -330, 2745, 1130],
    units: 335,
    fill: "black",
    alt: "大般若長光の刀身の全体。右の端が切先、左の端の黒っぽい部分が茎。切先と、手元の棟の角を結ぶ点線の長さが刃長、点線から棟までのいちばん深い所が反り。",
    labels: [
      { text: "刃長", reading: "はちょう", to: [960, 184], at: [117, 24], anchor: "middle" },
      { text: "反り", reading: "そり", to: [1500, 200], at: [200, 24], anchor: "middle" },
      { text: "切先", reading: "きっさき", to: [2660, 165], at: [331, 116], anchor: "end" },
      { text: "刃", reading: "は", to: [1700, 325], at: [207, 116], anchor: "middle" },
      { text: "茎", reading: "なかご", to: [200, 215], at: [24, 116], anchor: "middle" },
    ],
  },
  "blade-tip": {
    source: { sword: "daihannya-nagamitsu" },
    box: [2325, 18, 420, 330],
    units: 335,
    fill: "black",
    alt: "大般若長光の切先のあたり。上の縁が棟、その下の溝が棒樋、明るい筋の下の縁が鎬。刃に沿った白い波形が刃文で、鎬との間の黒い部分が地鉄。切先との境の線が横手。",
    labels: [
      { text: "棟", reading: "むね", to: [2375, 172], at: [30, 40], anchor: "middle" },
      { text: "棒樋", reading: "ぼうひ", to: [2440, 172], at: [92, 40], anchor: "middle" },
      { text: "鎬", reading: "しのぎ", to: [2520, 176], at: [156, 40], anchor: "middle" },
      { text: "横手", reading: "よこて", to: [2624, 172], at: [231, 40], anchor: "middle" },
      { text: "切先", reading: "きっさき", to: [2688, 128], at: [303, 40], anchor: "middle" },
      { text: "地鉄", reading: "じがね", to: [2400, 209], at: [60, 236], anchor: "middle" },
      { text: "刃文", reading: "はもん", to: [2493, 198], at: [135, 236], anchor: "middle" },
      { text: "帽子", reading: "ぼうし", to: [2672, 168], at: [272, 236], anchor: "middle" },
    ],
  },
  "blade-tang": {
    source: { sword: "daihannya-nagamitsu" },
    box: [20, 40, 580, 380],
    units: 335,
    fill: "black",
    alt: "大般若長光の茎のあたり。まん中に目釘孔が2つあり、右の孔のすぐ右に「長光」の銘がある。刃との境の段は、上が棟区、下が刃区。",
    labels: [
      { text: "茎", reading: "なかご", to: [120, 165], at: [52, 30], anchor: "middle" },
      { text: "銘", reading: "めい", to: [362, 208], at: [197, 30], anchor: "middle" },
      { text: "棟区", reading: "むねまち", to: [502, 203], at: [283, 30], anchor: "middle" },
      { text: "目釘孔", reading: "めくぎあな", to: [217, 212], at: [96, 190], anchor: "middle" },
      { text: "刃区", reading: "はまち", to: [490, 297], at: [268, 200], anchor: "middle" },
    ],
  },
  "koshirae-whole": {
    source: { koshirae: "whole" },
    box: [90, -120, 1840, 660],
    units: 335,
    fill: "copy",
    alt: "金色の鞘に葵の紋を散らした打刀の外装の全体。左が手で握る柄、右が刀身を入れる鞘。",
    labels: [
      { text: "柄", reading: "つか", to: [320, 215], at: [42, 24], anchor: "middle" },
      { text: "鐔", reading: "つば", to: [545, 170], at: [83, 24], anchor: "middle" },
      { text: "鞘", reading: "さや", to: [1200, 190], at: [202, 24], anchor: "middle" },
      { text: "下緒", reading: "さげお", to: [1180, 455], at: [150, 92], anchor: "middle" },
    ],
  },
  "koshirae-hilt": {
    source: { koshirae: "hilt" },
    box: [140, -20, 1860, 850],
    units: 335,
    fill: "copy",
    alt: "同じ外装の、柄と鐔のあたり。柄の先の金具が頭、鐔の手前の金具が縁、柄のまん中の飾りが目貫。鞘のみぞに笄が入り、右の丸い金具が栗形。",
    labels: [
      { text: "頭", reading: "かしら", to: [180, 345], at: [18, 28], anchor: "middle" },
      { text: "目貫", reading: "めぬき", to: [890, 352], at: [132, 28], anchor: "middle" },
      { text: "鐔", reading: "つば", to: [1314, 200], at: [212, 28], anchor: "middle" },
      { text: "栗形", reading: "くりがた", to: [1740, 270], at: [292, 28], anchor: "middle" },
      { text: "柄", reading: "つか", to: [560, 440], at: [76, 134], anchor: "middle" },
      { text: "縁", reading: "ふち", to: [1264, 420], at: [194, 134], anchor: "middle" },
      { text: "笄", reading: "こうがい", to: [1470, 350], at: [250, 134], anchor: "middle" },
    ],
  },
  tsuba: {
    source: { koshirae: "parts" },
    box: [130, 40, 1160, 1060],
    units: 160,
    fill: "copy",
    alt: "鐔を正面から見たところ。黒い地に、金の葵の紋が5つ。まん中に、刀身を通す縦長の孔がある。",
    labels: [{ text: "鐔", reading: "つば", to: [420, 830], at: [18, 137], anchor: "middle" }],
  },
  kozuka: {
    source: { koshirae: "parts" },
    box: [60, 1000, 1160, 1060],
    units: 160,
    fill: "copy",
    alt: "上が小柄、下が笄。小柄の右には、小刀の刃がのびる。笄の左の端は、耳かきのような形。",
    labels: [
      { text: "小柄", reading: "こづか", to: [500, 1250], at: [100, 25], anchor: "middle" },
      { text: "笄", reading: "こうがい", to: [500, 1735], at: [100, 134], anchor: "middle" },
    ],
  },
} as const satisfies Record<string, GuidePhoto>;

export type GuidePhotoId = keyof typeof GUIDE_PHOTOS;

/** 姿を見比べる刀。棟の区から切先までの写真上の長さと刃長から、同じ縮尺にそろえる */
export const SUGATA = [
  { sword: "mikazuki-munechika", era: "平安時代", mune: 553, tip: 2795, note: "細身で、切先は小さい" },
  { sword: "osafune-kanemitsu-otachi-1", era: "南北朝時代", mune: 680, tip: 2962, note: "幅が広く、切先も大きい" },
] as const;
