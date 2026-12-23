// 全国地図（/map）。開催中・開催予定の展覧会がある館すべてにピンを立てる。Astro では client:only="react" で読み込む。
// ビルド時に埋め込んだデータを、ブラウザで今日の日付（日本時間）を使って判定し直す。館の一覧は VenueList.tsx。
import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { todayJst, type IsoDate } from "../../lib/date";
import { groupNearby, mapPins, sessionLines, type MapData, type MapPin, type PinExhibition } from "../../lib/map-data";
import { exhibitionStatusLabel } from "../../lib/status";
import { venueWithPrefecture } from "../../lib/ui-format";
import { visitedVenueIds } from "../../lib/visits";
import { useVisits } from "../visits/useVisits";
import { createBaseMap, el, GROUP_DISTANCE, JAPAN_CENTER, JAPAN_ZOOM, nationalPinIcon } from "./leaflet-setup";

interface Props {
  data: MapData;
}

/** 「開催中　12.27（日）まで」 */
function whenText(ex: PinExhibition, today: IsoDate): string {
  const { lines, note } = sessionLines(ex, today);
  return `${exhibitionStatusLabel[ex.status]}　${lines.join(" ")}${note ? `（${note}）` : ""}`;
}

function venueName(pin: MapPin, visited: boolean): HTMLElement {
  return el(
    "p",
    { class: "token-venue" },
    el("a", { href: `/venues/${pin.venue.id}` }, venueWithPrefecture(pin.venue.name, pin.venue.prefecture)),
    // 訪剣帖（T-210）に記録がある館
    ...(visited ? [" ", el("span", { class: "token-visited" }, "訪問済み")] : []),
    ...(pin.venue.unverified ? [" ", el("span", { class: "token-unverified" }, "位置は要確認")] : []),
  );
}

/** 館が1つのピン。その館の展覧会をすべて出す */
function venuePopup(pin: MapPin, visited: boolean, today: IsoDate): HTMLElement {
  return el(
    "div",
    {},
    venueName(pin, visited),
    el(
      "ul",
      {},
      ...pin.exhibitions.map((ex) =>
        el(
          "li",
          {},
          el("small", {}, whenText(ex, today)),
          el("a", { href: `/exhibitions/${ex.id}` }, ex.title),
          ...(ex.unverified ? [" ", el("span", { class: "token-unverified" }, "要確認")] : []),
        ),
      ),
    ),
  );
}

/** 近くの館をまとめたピン。館の名前と、いちばん先の会期だけを並べ、続きは館のページで見せる */
function groupPopup(pins: MapPin[], visited: ReadonlySet<string>, today: IsoDate): HTMLElement {
  return el(
    "div",
    {},
    el("p", { class: "token-count" }, `この近くの${pins.length}館`),
    el(
      "ul",
      {},
      ...pins.map((pin) => {
        const rest = pin.exhibitions.length - 1;
        return el(
          "li",
          {},
          venueName(pin, visited.has(pin.venue.id)),
          el("small", {}, `${whenText(pin.exhibitions[0], today)}${rest > 0 ? `　ほか${rest}件` : ""}`),
        );
      }),
    ),
  );
}

function pinLabel(pins: MapPin[], status: MapPin["status"], visited: ReadonlySet<string>): string {
  if (pins.length > 1) {
    return `近くの${pins.length}館（${status === "ongoing" ? "開催中の館あり" : exhibitionStatusLabel.upcoming}）：${pins.map((p) => p.venue.name).join("、")}`;
  }
  const { venue } = pins[0];
  return `${venue.name}（${exhibitionStatusLabel[status]}${visited.has(venue.id) ? "・訪問済み" : ""}${venue.unverified ? "・位置は要確認" : ""}）`;
}

export default function ExhibitionMap({ data }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  // ブラウザでだけ動く部品なので、はじめから今日の日付を使える
  const [today] = useState(() => todayJst());
  const pins = useMemo(() => mapPins(data, today), [data, today]);
  const { visits } = useVisits();
  const visited = useMemo(() => visitedVenueIds(visits), [visits]);

  // 地図は1回だけ作り、ピンのある範囲に合わせる
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // 沖縄や北海道に館が増えても、スマホの幅に全部が入る縮尺まで許す。
    // 縮尺を細かく刻み、海ばかりにならないように、ピンのある範囲いっぱいに合わせる
    const map = createBaseMap(container, { minZoom: 3, zoomSnap: 0.25 });
    mapRef.current = map;
    if (pins.length > 0) {
      const padding = GROUP_DISTANCE / 2 + 6;
      map.fitBounds(L.latLngBounds(pins.map((p) => [p.venue.lat, p.venue.lng])), { padding: [padding, padding], maxZoom: 12, animate: false });
    } else {
      map.setView(JAPAN_CENTER, JAPAN_ZOOM);
    }
    // ピンのない海の外まで縮めても、見るものがない
    map.setMinZoom(Math.min(JAPAN_ZOOM, map.getZoom()));
    // 吹き出しを出すと地図がずれ、低い地図ではほかのピンが見えなくなる。閉じたら、出す前の位置に戻す（自分で動かしたときは戻さない）
    let before: L.LatLng | null = null;
    let popupOpen = false;
    const forget = () => {
      before = null;
    };
    map.on("autopanstart", () => {
      before ??= map.getCenter();
    });
    map.on("zoomstart dragstart", forget);
    map.on("keydown", ({ originalEvent }) => {
      if (originalEvent.key.startsWith("Arrow")) forget();
      // Leaflet は、丸に焦点があるときに Esc を受け取らない
      if (originalEvent.key === "Escape") map.closePopup();
    });
    map.on("popupopen", () => {
      popupOpen = true;
    });
    map.on("popupclose", () => {
      popupOpen = false;
      // 続けて別のピンを押したときは、すぐ次の吹き出しが開くので、戻さずに待つ
      setTimeout(() => {
        if (popupOpen || mapRef.current !== map) return;
        if (before) map.panTo(before);
        forget();
      });
    });
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [pins]);

  // ピンは、縮尺が変わるたびに、近いものどうしをまとめ直して置く
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const layer = L.layerGroup().addTo(map);
    const draw = () => {
      layer.clearLayers();
      const points = pins.map((pin) => {
        const { x, y } = map.project([pin.venue.lat, pin.venue.lng]);
        return { x, y, item: pin };
      });
      for (const { x, y, items } of groupNearby(points, GROUP_DISTANCE)) {
        const status = items.some((pin) => pin.status === "ongoing") ? "ongoing" : "upcoming";
        const label = pinLabel(items, status, visited);
        const marker = L.marker(map.unproject([x, y]), { icon: nationalPinIcon(status, items.length), title: label })
          .bindPopup(items.length > 1 ? groupPopup(items, visited, today) : venuePopup(items[0], visited.has(items[0].venue.id), today), {
            maxWidth: 240,
            // 低い地図でも吹き出しが収まるようにし、入らない分は吹き出しの中で送る
            maxHeight: Math.max(150, map.getSize().y - 110),
            // 左上の＋−ボタンに、吹き出しの文字が隠れないようにする
            autoPanPaddingTopLeft: [50, 10],
            autoPanPaddingBottomRight: [8, 10],
          })
          .addTo(layer);
        marker.getElement()?.setAttribute("aria-label", label);
      }
    };
    draw();
    map.on("zoomend", draw);
    return () => {
      map.off("zoomend", draw);
      layer.remove();
    };
  }, [pins, visited, today]);

  return (
    <div className="token-map">
      <div ref={containerRef} className="map-box" role="region" aria-label="開催中・開催予定の展覧会がある館の地図" />
    </div>
  );
}
