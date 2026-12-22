// シェア用画像（T-208、OGP）の見た目。satori に渡す部品（描画は render.ts）。
// サイトと同じ組み方にする（docs/design/system.md §10）：細く大きな見出し、小さく太いロゴ、箱を使わない。
// 刀は黒い地に写真、刀匠と展覧会は白い地に文字だけ。
import type { ReactNode } from "react";
import { titleSize, type OgCard } from "./card";
import { OG_HEIGHT, OG_WIDTH, PAD, INNER, type LoadedPhoto } from "./photo";

// src/styles/global.css の色と同じ
const TONES = {
  dark: { bg: "#000000", ink: "#ffffff", ink2: "#999999", alert: "#ff5a4d" },
  light: { bg: "#ffffff", ink: "#000000", ink2: "#666666", alert: "#c8200e" },
} as const;

/** 空白は1つにまとめる。書体にないローマ数字（Ⅱ）は、英字（II）にする */
const tidy = (text: string) => text.replace(/[ \u3000]+/g, " ").replace(/[\u2160-\u217f]/g, (c) => c.normalize("NFKC"));

export default function OgImage({ card, photo, isSite }: { card: OgCard; photo: LoadedPhoto | null; isSite: boolean }): ReactNode {
  const c = TONES[card.tone];
  const title = tidy(card.title);
  const size = titleSize(title, { width: INNER, max: isSite ? 124 : 144, min: photo ? 56 : 64 });
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: OG_WIDTH,
        height: OG_HEIGHT,
        padding: `52px ${PAD}px 56px`,
        background: c.bg,
        color: c.ink,
        fontFamily: "noto-latin, noto-japanese",
        fontWeight: 400,
      }}
    >
      {photo && (
        <img
          src={photo.src}
          width={photo.width}
          height={photo.height}
          style={{
            position: "absolute",
            left: (OG_WIDTH - photo.width) / 2,
            // 写真の高さは刀ごとに違うので、中心の高さをそろえる
            top: (isSite ? 520 : 490) - photo.height / 2,
          }}
        />
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28, lineHeight: 1 }}>
        <div style={{ fontWeight: 700, letterSpacing: "0.06em" }}>訪剣</div>
        {card.unverified && <div style={{ fontSize: 24, fontWeight: 700, color: c.alert }}>要確認</div>}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flexGrow: 1,
          // 写真があれば上に、文字だけなら下に寄せる
          justifyContent: photo ? "flex-start" : "flex-end",
          marginTop: photo ? (isSite ? 36 : 28) : 0,
        }}
      >
        {card.kicker && <div style={{ fontSize: 28, color: c.ink2, marginBottom: 12 }}>{card.kicker}</div>}
        <div
          style={{
            display: "block",
            fontWeight: 200,
            fontSize: size,
            lineHeight: 1.22,
            // 全角の字は左に余白を持つので、ロゴと左端がそろうように少し戻す
            marginLeft: -size * 0.05,
            whiteSpace: "pre-wrap",
            wordBreak: "auto-phrase",
            lineClamp: photo ? 2 : 4,
          }}
        >
          {title}
        </div>
        {card.sub && (
          <div style={{ display: "block", fontSize: 28, lineHeight: 1.5, color: c.ink2, marginTop: 10, lineClamp: photo ? 1 : 2, whiteSpace: "pre-wrap" }}>
            {tidy(card.sub)}
          </div>
        )}
        {card.lines.length > 0 && (
          <div
            style={{
              display: "flex",
              flexDirection: photo ? "row" : "column",
              gap: photo ? 32 : 6,
              marginTop: photo ? 8 : 24,
              fontSize: 28,
              lineHeight: 1.5,
            }}
          >
            {card.lines.map((line, i) => (
              <div key={i} style={i === 0 ? { fontWeight: 700, whiteSpace: "pre-wrap" } : { color: c.ink2, whiteSpace: "pre-wrap" }}>
                {tidy(line)}
              </div>
            ))}
          </div>
        )}
      </div>

      {card.photo && (
        <div style={{ position: "absolute", left: PAD, bottom: 24, fontSize: 15, lineHeight: 1, color: c.ink2 }}>
          {card.photo.credit}
        </div>
      )}
    </div>
  );
}
