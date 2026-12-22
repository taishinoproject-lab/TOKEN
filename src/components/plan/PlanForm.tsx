// 遠征の計画（/plan、D-036）の条件。行く日と、地方・都道府県を選ぶ。
import { useEffect, useState } from "react";
import { formatMonthDay, type IsoDate } from "../../lib/date";
import {
  areasWithoutVenues,
  isRegionSelected,
  selectWholeRegion,
  togglePrefecture,
  toggleRegion,
  tripPresets,
  type PlanCondition,
  type Trip,
} from "../../lib/plan";
import { PREFECTURES, REGIONS } from "../../lib/regions";
import { isIsoDate } from "../../lib/visits";

interface DateFieldProps {
  label: string;
  value: IsoDate;
  min: IsoDate;
  onChange: (date: IsoDate) => void;
}

/** 日付の入力欄。入力の途中の値や、min より前の日付は、条件に反映しない */
function DateField({ label, value, min, onChange }: DateFieldProps) {
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setDraft(value);
    setInvalid(false);
  }, [value]);
  const isValid = (v: string) => isIsoDate(v) && v >= min;
  return (
    <label className="plan-date">
      {label}
      <input
        type="date"
        value={draft}
        min={min}
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          if (!isValid(e.target.value)) return;
          setInvalid(false);
          onChange(e.target.value);
        }}
        onBlur={() => setInvalid(!isValid(draft))}
      />
      {invalid && (
        <span className="plan-error" role="alert">
          {formatMonthDay(min)}以降の日付を選んでください。
        </span>
      )}
    </label>
  );
}

const sameTrip = (a: Trip, b: Trip) => a.from === b.from && a.to === b.to;

interface Props {
  condition: PlanCondition;
  today: IsoDate;
  /** 載っている館がある都道府県。読み込みが済むまでは null */
  prefectures: readonly string[] | null;
  onChange: (next: PlanCondition) => void;
}

export default function PlanForm({ condition, today, prefectures, onChange }: Props) {
  const { trip, areas } = condition;
  const [range, setRange] = useState(trip.from !== trip.to);
  const setTrip = (next: Trip) => onChange({ trip: next, areas });
  const setAreas = (next: string[]) => onChange({ trip, areas: next });
  const missing = prefectures ? areasWithoutVenues(areas, prefectures) : [];

  // 選んだ地方のうち、載っている館が2つ以上の都道府県にあるものだけ、都道府県でも絞れるようにする
  const choices = REGIONS.filter((r) => isRegionSelected(areas, r.slug)).flatMap((region) => {
    const list = PREFECTURES.filter(
      (p) => p.region === region.slug && (prefectures?.includes(p.name) || areas.includes(p.slug)),
    );
    return list.length > 1 || list.some((p) => p.slug !== region.slug && areas.includes(p.slug)) ? [{ region, list }] : [];
  });

  return (
    <form className="plan-form" onSubmit={(e) => e.preventDefault()}>
      <fieldset>
        <legend className="cap">行く日</legend>
        <div className="filters" role="group" aria-label="すぐ選べる日">
          {tripPresets(today).map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={sameTrip(p.trip, trip)}
              onClick={() => {
                setRange(p.trip.from !== p.trip.to);
                setTrip(p.trip);
              }}
            >
              {p.label}
              <small>
                {formatMonthDay(p.trip.from)}
                {p.trip.to !== p.trip.from && `〜${formatMonthDay(p.trip.to)}`}
              </small>
            </button>
          ))}
        </div>
        <div className="sorts" role="radiogroup" aria-label="日数">
          <label>
            <input
              type="radio"
              name="plan-days"
              checked={!range}
              onChange={() => {
                setRange(false);
                setTrip({ from: trip.from, to: trip.from });
              }}
            />
            1日だけ
          </label>
          <label>
            <input type="radio" name="plan-days" checked={range} onChange={() => setRange(true)} />
            何日から何日まで
          </label>
        </div>
        <div className="plan-dates">
          <DateField
            label={range ? "何日から" : "行く日"}
            value={trip.from}
            min={today}
            onChange={(from) => setTrip({ from, to: !range || trip.to < from ? from : trip.to })}
          />
          {range && (
            <DateField label="何日まで" value={trip.to} min={trip.from} onChange={(to) => setTrip({ from: trip.from, to })} />
          )}
        </div>
      </fieldset>

      <fieldset>
        <legend className="cap">
          行く地域<span>地方は、いくつでも選べます</span>
        </legend>
        <div className="filters" role="group" aria-label="地方">
          <button type="button" aria-pressed={areas.length === 0} onClick={() => setAreas([])}>
            全国
          </button>
          {REGIONS.map((r) => (
            <button
              key={r.slug}
              type="button"
              aria-pressed={isRegionSelected(areas, r.slug)}
              onClick={() => setAreas(toggleRegion(areas, r.slug))}
            >
              {r.name.replace(/地方$/, "")}
            </button>
          ))}
        </div>
        {choices.map(({ region, list }) => (
          <div key={region.slug} className="plan-prefs" role="group" aria-label={`${region.name}の都道府県`}>
            <p>{region.name}の中で絞る</p>
            <div className="filters">
              <button
                type="button"
                aria-pressed={areas.includes(region.slug)}
                onClick={() => setAreas(selectWholeRegion(areas, region.slug))}
              >
                すべて
              </button>
              {list.map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  aria-pressed={areas.includes(p.slug)}
                  onClick={() => setAreas(togglePrefecture(areas, p.slug))}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        ))}
        {choices.length > 0 && <p className="note-line">載っている館がある都道府県だけを出しています。</p>}
        {missing.length > 0 && (
          <p className="plan-note" role="status">
            {missing.join("、")}には、このサイトに載っている館がまだありません。
          </p>
        )}
      </fieldset>
    </form>
  );
}
