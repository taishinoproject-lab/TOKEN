// 地図の下の「館の一覧」（/map）。場所から探すための一覧なので、地方ごとに分け、館名と県名を先に見せる。
// 会期の書き方は、展覧会の一覧（/exhibitions）にそろえる（D-057）。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って分け直す。
import { useEffect, useMemo, useState } from "react";
import { todayJst, type IsoDate } from "../../lib/date";
import { mapPins, pinsByRegion, sessionLines, type MapData, type MapPin, type PinExhibition } from "../../lib/map-data";
import { shortRegionName } from "../../lib/regions";
import { exhibitionStatusView } from "../../lib/status-view";
import StatusBadge from "../ui/StatusBadge";
import UnverifiedBadge from "../ui/UnverifiedBadge";

interface Props {
  data: MapData;
  buildToday: IsoDate;
}

function ExhibitionRow({ exhibition: ex, today }: { exhibition: PinExhibition; today: IsoDate }) {
  const { lines, note } = sessionLines(ex, today);
  const { tone, badge } = exhibitionStatusView(ex.status);
  return (
    <li data-status={ex.status}>
      <div className="when">
        <StatusBadge tone={tone} size="sm">
          {badge}
        </StatusBadge>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </div>
      <div className="what">
        <a href={`/exhibitions/${ex.id}`}>{ex.title}</a>
        {ex.unverified && <UnverifiedBadge />}
        {note && <small>{note}</small>}
      </div>
    </li>
  );
}

function VenueRow({ pin: { venue, exhibitions }, today }: { pin: MapPin; today: IsoDate }) {
  return (
    <li>
      <h4>
        <a href={`/venues/${venue.id}`}>{venue.name}</a>
        <span className="pref">（{venue.prefecture}）</span>
        {venue.unverified && <UnverifiedBadge title="館の位置は、出典での確認がまだ済んでいません" />}
      </h4>
      <ul>
        {exhibitions.map((ex) => (
          <ExhibitionRow key={ex.id} exhibition={ex} today={today} />
        ))}
      </ul>
    </li>
  );
}

export function VenueListView({ data, today }: { data: MapData; today: IsoDate }) {
  const regions = useMemo(() => pinsByRegion(mapPins(data, today)), [data, today]);
  const total = regions.reduce((n, r) => n + r.pins.length, 0);
  return (
    <section className="map-list" aria-labelledby="h-map-venues">
      <div className="sec-h">
        <h2 id="h-map-venues">館の一覧</h2>
        <span className="aside">{total}館</span>
      </div>
      {total === 0 && <p className="empty">開催中・開催予定の展覧会はありません。</p>}
      {regions.length > 1 && (
        <nav className="map-areas" aria-label="地方">
          {regions.map(({ region, pins }) => (
            <a key={region.slug} href={`#area-${region.slug}`}>
              {shortRegionName(region)} <small>{pins.length}</small>
            </a>
          ))}
        </nav>
      )}
      {regions.map(({ region, pins }) => (
        <section key={region.slug} id={`area-${region.slug}`} aria-labelledby={`h-area-${region.slug}`}>
          <h3 id={`h-area-${region.slug}`} className="cap">
            {region.name}
            <span>{pins.length}館</span>
          </h3>
          <ul className="map-venues">
            {pins.map((pin) => (
              <VenueRow key={pin.venue.id} pin={pin} today={today} />
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}

export default function VenueList({ data, buildToday }: Props) {
  const [today, setToday] = useState(buildToday);
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return <VenueListView data={data} today={today} />;
}
