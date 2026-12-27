// 地図の下の「館の一覧」（/map）。場所から探すための一覧なので、地方ごとに分け、館名と県名を先に見せる。
// 地方を押すと、その下に都道府県が出て、どちらでも絞り込める（D-077）。
// 会期の書き方は、展覧会の一覧（/exhibitions）にそろえる（D-057）。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って分け直す。
import { useEffect, useMemo, useState } from "react";
import { todayJst, type IsoDate } from "../../lib/date";
import { areaOptions, availableArea, inArea, type AreaFilter } from "../../lib/area-filter";
import { mapPins, pinsByRegion, sessionLines, type MapData, type MapPin, type PinExhibition } from "../../lib/map-data";
import { PREFECTURES } from "../../lib/regions";
import { exhibitionStatusView } from "../../lib/status-view";
import AreaFilterButtons from "../ui/AreaFilter";
import { useAreaFilter } from "../ui/useAreaFilter";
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

function VenueRow({ pin: { venue, exhibitions }, today, showPrefecture }: { pin: MapPin; today: IsoDate; showPrefecture: boolean }) {
  return (
    <li>
      <h4>
        <a href={`/venues/${venue.id}`}>{venue.name}</a>
        {showPrefecture && <span className="pref">（{venue.prefecture}）</span>}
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

export function VenueListView({
  data,
  today,
  filter = {},
  onFilter,
}: {
  data: MapData;
  today: IsoDate;
  filter?: AreaFilter;
  onFilter?: (filter: AreaFilter) => void;
}) {
  const pins = useMemo(() => mapPins(data, today), [data, today]);
  const options = useMemo(() => areaOptions(pins.map((pin) => pin.venue.prefecture)), [pins]);
  const area = availableArea(options, filter);
  const prefecture = PREFECTURES.find((p) => p.slug === area.prefecture);
  const groups = pinsByRegion(pins.filter((pin) => inArea(pin.venue.prefecture, area))).map((r) => ({
    slug: prefecture?.slug ?? r.region.slug,
    name: prefecture?.name ?? r.region.name,
    pins: r.pins,
  }));
  return (
    <section className="map-list" aria-labelledby="h-map-venues">
      <div className="sec-h">
        <h2 id="h-map-venues">館の一覧</h2>
        <span className="aside">{pins.length}館</span>
      </div>
      {pins.length === 0 && <p className="empty">開催中・開催予定の展覧会はありません。</p>}
      <AreaFilterButtons options={options} filter={area} onFilter={onFilter} />
      {groups.map(({ slug, name, pins }) => (
        <section key={slug} aria-labelledby={`h-area-${slug}`}>
          <h3 id={`h-area-${slug}`} className="cap">
            {name}
            <span>{pins.length}館</span>
          </h3>
          <ul className="map-venues">
            {pins.map((pin) => (
              <VenueRow key={pin.venue.id} pin={pin} today={today} showPrefecture={!prefecture} />
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}

export default function VenueList({ data, buildToday }: Props) {
  const [today, setToday] = useState(buildToday);
  const [filter, onFilter] = useAreaFilter();
  useEffect(() => {
    setToday(todayJst());
  }, []);
  return <VenueListView data={data} today={today} filter={filter} onFilter={onFilter} />;
}
