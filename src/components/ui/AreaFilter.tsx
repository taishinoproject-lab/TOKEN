// 地方と都道府県の絞り込み（D-077、D-078）。地方を押すと、すぐ下に都道府県の段が出る。
// 地図の館の一覧（VenueList.tsx）と、展覧会の一覧（ExhibitionIndex.tsx）で使う。
import type { AreaFilter, AreaOption } from "../../lib/area-filter";
import { shortRegionName } from "../../lib/regions";

interface Props {
  options: readonly AreaOption[];
  /** 選んでいる場所。options にある所だけ（availableArea を通したもの） */
  filter: AreaFilter;
  onFilter?: (filter: AreaFilter) => void;
}

export default function AreaFilterButtons({ options, filter, onFilter }: Props) {
  // 1つの地方にしかなければ、選ぶ意味がない
  if (options.length < 2) return null;
  const selected = options.find((o) => o.region.slug === filter.region);
  return (
    <>
      <div className="areas" role="group" aria-label="地方で絞り込む">
        <button type="button" aria-pressed={!selected} onClick={() => onFilter?.({})}>
          <span>すべて</span>
        </button>
        {options.map((o) => (
          <button
            key={o.region.slug}
            type="button"
            aria-pressed={o === selected}
            // 県まで選んでいるときは地方に戻し、地方だけのときは絞り込みを外す
            onClick={() => onFilter?.(o === selected && !filter.prefecture ? {} : { region: o.region.slug })}
          >
            <span>{shortRegionName(o.region)}</span> <small>{o.count}</small>
          </button>
        ))}
      </div>
      {selected && (
        <div className="areas area-prefs" role="group" aria-label={`${selected.region.name}の都道府県で絞り込む`}>
          {selected.prefectures.map(({ prefecture, count }) => {
            const pressed = prefecture.slug === filter.prefecture;
            return (
              <button
                key={prefecture.slug}
                type="button"
                aria-pressed={pressed}
                onClick={() => onFilter?.({ region: selected.region.slug, ...(pressed ? {} : { prefecture: prefecture.slug }) })}
              >
                <span>{prefecture.name}</span> <small>{count}</small>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
