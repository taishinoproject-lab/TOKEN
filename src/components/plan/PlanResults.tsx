// 遠征の計画（/plan、D-036）の結果。館ごとに、展覧会と、行く日に会える刀を並べる。
import { formatFullDate, formatMonthDayWeek, type IsoDate } from "../../lib/date";
import {
  periodView,
  venueGuideLink,
  type PlanExhibitionResult,
  type PlanResult,
  type PlanSword,
  type PlanVenueResult,
  type Trip,
} from "../../lib/plan";
import { formatSession } from "../../lib/status-view";
import UnverifiedBadge from "../ui/UnverifiedBadge";
import { VenueNoticesView } from "../VenueNotices";

function SwordName({ sword, oshi }: { sword: PlanSword; oshi: boolean }) {
  return (
    <div className="who">
      {oshi && <span className="plan-oshi">推しの刀</span>}
      <a className="name" href={`/swords/${sword.id}`}>
        {sword.heading}
      </a>
      {sword.subtitle && <span className="sub">{sword.subtitle}</span>}
    </div>
  );
}

function OffNote({ off, day }: { off: PlanExhibitionResult["off"]; day: string }) {
  return (
    <p className="plan-note">
      このサイトに登録されている刀{off.count}口は、{day}には展示されません。
      {off.next && `次に展示が始まるのは${formatMonthDayWeek(off.next)}です。`}
    </p>
  );
}

function ExhibitionBlock({ result, trip }: { result: PlanExhibitionResult; trip: Trip }) {
  const { exhibition: ex, swords, announced, off, betweenPeriods } = result;
  const single = trip.from === trip.to;
  const day = single ? "この日" : "この期間";
  const session = periodView([{ start: ex.start_date, end: ex.end_date, permanent: ex.permanent }], trip);
  return (
    <article className="plan-ex">
      <h4>
        <a href={`/exhibitions/${ex.id}`}>{ex.title}</a>{" "}
        {ex.unverified && <UnverifiedBadge title="この展示情報は、公式サイトでの確認がまだ済んでいません" />}
      </h4>
      <p className="session">
        会期：{formatSession(ex.start_date, ex.end_date, ex.permanent)}
        {ex.room && ` ／ ${ex.room}`}
      </p>
      {!single && (
        <p className="session">
          開催：<b>{session.text}</b>
        </p>
      )}
      {betweenPeriods && (
        <p className="plan-note">
          {day}は、展示期間の区切りの間です。展示替えで見られないことがあるので、公式ページで確認してください。
        </p>
      )}
      {swords.length > 0 && (
        <>
          <h5>{day}に会える刀</h5>
          <ul className="plan-swords">
            {swords.map(({ sword, oshi, ranges }) => {
              const period = periodView(ranges, trip);
              return (
                <li key={sword.id}>
                  <SwordName sword={sword} oshi={oshi} />
                  <p className="when" data-partial={period.partial || undefined}>
                    <b>{period.text}</b>
                    {period.detail && <span>{period.detail}</span>}
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {announced.length > 0 && (
        <>
          <h5>出品予定・展示日は要確認</h5>
          <ul className="plan-swords">
            {announced.map(({ sword, oshi }) => (
              <li key={sword.id}>
                <SwordName sword={sword} oshi={oshi} />
              </li>
            ))}
          </ul>
          <p className="plan-note">展示替えがあります。{day}に見られるかは、公式ページで確認してください。</p>
        </>
      )}
      {off.count > 0 && <OffNote off={off} day={day} />}
      {swords.length === 0 && announced.length === 0 && off.count === 0 && (
        <p className="plan-note">会える刀の登録はありません。出品される刀は、公式ページで確認してください。</p>
      )}
      <p className="plan-links">
        <a href={ex.official_url} rel="noopener noreferrer" target="_blank">
          展覧会の公式ページ ↗
        </a>
        <span>最終確認日：{formatFullDate(ex.verified_at)}</span>
      </p>
    </article>
  );
}

function VenueBlock({ result, trip, today }: { result: PlanVenueResult; trip: Trip; today: IsoDate }) {
  const { venue, oshi, notices, exhibitions } = result;
  const guide = venueGuideLink(venue);
  const headingId = `plan-${venue.id}`;
  return (
    <section className="plan-venue" aria-labelledby={headingId} data-oshi={oshi ?? undefined}>
      <div className="plan-venue-h">
        {oshi && (
          <p className="plan-oshi">{oshi === "meet" ? "推しの刀に会えます" : "推しの刀が出品予定（展示日は要確認）"}</p>
        )}
        <h3 id={headingId}>{venue.name}</h3>
        <p className="place">
          {venue.prefecture}
          {venue.city}
        </p>
        <p className="plan-links">
          <a href={`/venues/${venue.id}#h-map`}>地図（館のページ）</a>
          <a href={guide.href} rel="noopener noreferrer" target="_blank">
            {guide.label} ↗
          </a>
        </p>
        <p className="plan-note">休館日は公式サイトで確認してください。</p>
      </div>
      <div className="plan-venue-b">
        {notices.length > 0 && <VenueNoticesView groups={[{ notices }]} today={today} compact />}
        {exhibitions.map((ex) => (
          <ExhibitionBlock key={ex.exhibition.id} result={ex} trip={trip} />
        ))}
      </div>
    </section>
  );
}

interface Props {
  result: PlanResult;
  trip: Trip;
  today: IsoDate;
}

export default function PlanResults({ result, trip, today }: Props) {
  const { venues, noticeVenues } = result;
  return (
    <>
      {venues.length === 0 && (
        <p className="plan-empty">
          この条件に合う展覧会は登録されていません。日付や地域を変えて、お試しください。
        </p>
      )}
      {venues.map((v) => (
        <VenueBlock key={v.venue.id} result={v} trip={trip} today={today} />
      ))}
      <VenueNoticesView
        heading="閉室・休館のお知らせ"
        groups={noticeVenues.map(({ venue, notices }) => ({
          venue: { name: venue.name, href: `/venues/${venue.id}` },
          notices,
        }))}
        today={today}
      />
    </>
  );
}
