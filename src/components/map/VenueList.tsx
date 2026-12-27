// 地図の下の「館の一覧」（/map）。場所から探すための一覧なので、地方ごとに分け、館名と県名を先に見せる。
// 地方を押すと、その下に都道府県が出て、どちらでも絞り込める（D-077）。
// 会期の書き方は、展覧会の一覧（/exhibitions）にそろえる（D-057）。
// ビルド時の日付で描画したあと、ブラウザで今日の日付（日本時間）を使って分け直す。
import { useEffect, useMemo, useState } from "react";
import { todayJst, type IsoDate } from "../../lib/date";
import {
  areaFilterSearch,
  mapPins,
  parseAreaFilter,
  pinsByPrefecture,
  pinsByRegion,
  sessionLines,
  type AreaFilter,
  type MapData,
  type MapPin,
  type PinExhibition,
} from "../../lib/map-data";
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
  const regions = useMemo(() => pinsByRegion(mapPins(data, today)), [data, today]);
  const total = regions.reduce((n, r) => n + r.pins.length, 0);
  // 会期が終わって館がなくなった地方・都道府県が URL に残っていたら、選んでいないものとして扱う
  const region = regions.find((r) => r.region.slug === filter.region);
  const prefectures = region ? pinsByPrefecture(region.pins) : [];
  const prefecture = prefectures.find((p) => p.prefecture.slug === filter.prefecture);
  const groups = prefecture
    ? [{ slug: prefecture.prefecture.slug, name: prefecture.prefecture.name, pins: prefecture.pins }]
    : (region ? [region] : regions).map((r) => ({ slug: r.region.slug, name: r.region.name, pins: r.pins }));
  return (
    <section className="map-list" aria-labelledby="h-map-venues">
      <div className="sec-h">
        <h2 id="h-map-venues">館の一覧</h2>
        <span className="aside">{total}館</span>
      </div>
      {total === 0 && <p className="empty">開催中・開催予定の展覧会はありません。</p>}
      {regions.length > 1 && (
        <div className="map-areas" role="group" aria-label="地方で絞り込む">
          <button type="button" aria-pressed={!region} onClick={() => onFilter?.({})}>
            <span>すべて</span>
          </button>
          {regions.map((r) => (
            <button
              key={r.region.slug}
              type="button"
              aria-pressed={r === region}
              // 県まで選んでいるときは地方に戻し、地方だけのときは絞り込みを外す
              onClick={() => onFilter?.(r === region && !prefecture ? {} : { region: r.region.slug })}
            >
              <span>{shortRegionName(r.region)}</span> <small>{r.pins.length}</small>
            </button>
          ))}
        </div>
      )}
      {region && (
        <div className="map-areas map-prefs" role="group" aria-label={`${region.region.name}の都道府県で絞り込む`}>
          {prefectures.map((p) => (
            <button
              key={p.prefecture.slug}
              type="button"
              aria-pressed={p === prefecture}
              onClick={() =>
                onFilter?.({ region: region.region.slug, ...(p === prefecture ? {} : { prefecture: p.prefecture.slug }) })
              }
            >
              <span>{p.prefecture.name}</span> <small>{p.pins.length}</small>
            </button>
          ))}
        </div>
      )}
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
  const [filter, setFilter] = useState<AreaFilter>({});
  useEffect(() => {
    setToday(todayJst());
    setFilter(parseAreaFilter(window.location.search));
  }, []);
  const onFilter = (next: AreaFilter) => {
    setFilter(next);
    // 館や展覧会のページから戻ったときも、絞り込みを残す
    const { pathname, search, hash } = window.location;
    window.history.replaceState(window.history.state, "", pathname + areaFilterSearch(next, search) + hash);
  };
  return <VenueListView data={data} today={today} filter={filter} onFilter={onFilter} />;
}
