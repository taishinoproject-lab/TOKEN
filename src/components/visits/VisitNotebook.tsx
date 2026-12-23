// 訪剣帖（T-210）。訪れた展覧会の記録を、この端末のブラウザ（localStorage）にだけ保存する（D-008）。
// 写真の機能は持たない（D-003）。記録があれば、一覧（新しい順）→ 記録の追加（畳む）→ 年ごとの画像の順。
// 記録がまだなければ、追加の欄だけを開いて見せる。追加は、展覧会を選ぶと、続きの欄（訪問日・会えた刀・ひとこと）が出る。
// 年ごとの「会えた刀」の画像は YearCard.tsx（D-037）。
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { formatDateRange, formatFullDate, PERMANENT_LABEL, todayJst, type IsoDate } from "../../lib/date";
import {
  addVisit,
  createVisit,
  NOTE_MAX_LENGTH,
  newVisitId,
  removeVisit,
  searchExhibitionOptions,
  validateVisitInput,
  type VisitExhibitionOption,
} from "../../lib/visits";
import { useVisits, type VisitsState } from "./useVisits";
import YearCard from "./YearCard";
import "./notebook.css";

interface Props {
  exhibitions: VisitExhibitionOption[];
  buildToday: IsoDate;
}

/** 検索結果として一度に並べる件数 */
const OPTIONS_SHOWN = 5;

export default function VisitNotebook(props: Props) {
  return <NotebookView {...props} {...useVisits()} />;
}

export function NotebookView({
  exhibitions,
  buildToday,
  visits,
  ready,
  available,
  hadInvalid,
  save,
}: Props & VisitsState & { save: (next: VisitsState["visits"]) => boolean }) {
  const [query, setQuery] = useState("");
  const [exhibitionId, setExhibitionId] = useState("");
  const [swordIds, setSwordIds] = useState<string[]>([]);
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [adding, setAdding] = useState(false);
  const ids = useId();
  // 押したものが画面から消えるときに、焦点を移す先
  const focusRef = useRef<"list" | "chosen" | "search" | null>(null);
  const listRef = useRef<HTMLHeadingElement>(null);
  const chosenRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const target = { list: listRef, chosen: chosenRef, search: searchRef }[focusRef.current ?? "list"];
    if (focusRef.current) target.current?.focus();
    focusRef.current = null;
  });
  // 未来の日付を選べないように、ブラウザで今日の日付を使う（ビルドした日ではない）
  const today = ready ? todayJst() : buildToday;

  const matches = useMemo(() => searchExhibitionOptions(exhibitions, query, today), [exhibitions, query, today]);
  const shown = matches.slice(0, OPTIONS_SHOWN);
  const selected = exhibitions.find((e) => e.id === exhibitionId);

  /** 展覧会を選び直したら、選んでいた刀は外す（出品リストが変わるため） */
  const chooseExhibition = (id: string) => {
    setExhibitionId(id);
    setSwordIds([]);
    setErrors([]);
    focusRef.current = id === "" ? "search" : "chosen";
  };

  const onSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessage("");
    const input = { exhibitionId, date, note, swordIds };
    const found = validateVisitInput(input, exhibitions, todayJst());
    if (found.length > 0 || !selected) {
      setErrors(found);
      return;
    }
    const next = addVisit(visits, createVisit(input, selected, new Date(), newVisitId()));
    if (!save(next)) {
      setErrors(["保存できませんでした。ブラウザの設定で、サイトのデータの保存が無効になっていないか確認してください。"]);
      return;
    }
    setErrors([]);
    setNote("");
    chooseExhibition("");
    setQuery("");
    setAdding(false);
    focusRef.current = "list";
    setMessage(`「${selected.title}」の記録を保存しました。`);
  };

  const onDelete = (id: string, title: string) => {
    if (!window.confirm(`「${title}」の記録を削除します。よろしいですか。`)) return;
    if (!save(removeVisit(visits, id))) {
      setMessage("削除できませんでした。");
      return;
    }
    setMessage(`「${title}」の記録を削除しました。`);
    // 最後の1件を消すと記録の見出しもなくなるので、追加の欄に移す
    focusRef.current = visits.length > 1 ? "list" : selected ? "chosen" : "search";
  };

  // 記録を読み込むまでは、並びが決まらない。高さだけを取っておく（visits.astro の読み込み中と同じ）
  if (!ready) {
    return (
      <section className="sec notebook min-h-svh" data-first aria-label="訪剣帖">
        <p className="note-line">訪剣帖を読み込んでいます…</p>
      </section>
    );
  }

  const form = (
    <form className="nb-form" onSubmit={onSubmit} noValidate>
      <fieldset disabled={!available}>
        <legend className="sr-only">記録を追加</legend>
        {selected ? (
          <>
            <p className="nb-label">展覧会</p>
            <div className="nb-chosen">
              <p>
                <span className="t">{selected.title}</span>
                <span className="v">{optionNote(selected)}</span>
              </p>
              <button type="button" className="nb-delete" ref={chosenRef} onClick={() => chooseExhibition("")}>
                選び直す
              </button>
            </div>

            <label className="nb-label" htmlFor={`${ids}-date`}>
              訪問日
            </label>
            <input
              id={`${ids}-date`}
              className="nb-input tnum"
              type="date"
              value={date}
              max={today}
              onChange={(e) => setDate(e.target.value)}
              required
            />

            {/* 刀のページがある刀が出品リストになければ、選ぶものがないので出さない */}
            {selected.swords.length > 0 && (
              <div role="group" aria-labelledby={`${ids}-swords`}>
                <p id={`${ids}-swords`} className="nb-label">
                  会えた刀<small>（任意・いくつでも）</small>
                </p>
                <div className="nb-options nb-swords">
                  {selected.swords.map((s) => {
                    const checked = swordIds.includes(s.id);
                    return (
                      <label key={s.id} className="nb-option" data-checked={checked || undefined}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setSwordIds(checked ? swordIds.filter((id) => id !== s.id) : [...swordIds, s.id])}
                        />
                        <span>
                          <span className="t">{s.heading}</span>
                          {s.sub && <span className="v">{s.sub}</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <label className="nb-label" htmlFor={`${ids}-note`}>
              ひとこと<small>（任意・{NOTE_MAX_LENGTH}文字まで）</small>
            </label>
            <textarea
              id={`${ids}-note`}
              className="nb-input"
              rows={3}
              maxLength={NOTE_MAX_LENGTH}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例：初めて生で見た。地鉄の美しさに見入った。"
            />

            {errors.length > 0 && (
              <ul className="nb-errors" role="alert">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}
            <button type="submit" className="btn nb-submit" data-primary>
              記録を保存する
            </button>
          </>
        ) : (
          <>
            <label className="nb-label" htmlFor={`${ids}-q`}>
              訪れた展覧会を選ぶ
            </label>
            <div className="search-box">
              <input
                id={`${ids}-q`}
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                // 展覧会を選ぶ前に Enter を押しても、保存の操作にしない
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                placeholder="展覧会名・館名で探す"
                autoComplete="off"
                aria-describedby={`${ids}-count`}
              />
            </div>
            <ul className="nb-options" aria-label="展覧会">
              {shown.map((ex) => (
                <li key={ex.id}>
                  <button type="button" className="nb-option" onClick={() => chooseExhibition(ex.id)}>
                    <span className="t">{ex.title}</span>
                    <span className="v">{optionNote(ex)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p id={`${ids}-count`} className="nb-hint" aria-live="polite">
              {matches.length === 0
                ? "当てはまる展覧会はありません。"
                : matches.length > OPTIONS_SHOWN && `ほかに${matches.length - OPTIONS_SHOWN}件あります。展覧会名や館名を入れると探せます。`}
            </p>
          </>
        )}
      </fieldset>
    </form>
  );

  return (
    <section className="sec notebook" data-first aria-label="訪剣帖">
      {!available && (
        <Notice>
          このブラウザでは記録を保存できません。プライベートブラウズを使っているか、サイトのデータの保存が無効になっている可能性があります。
        </Notice>
      )}
      {hadInvalid && <Notice>読み込めなかった記録がありました。読み込めた記録だけを表示しています。</Notice>}
      <p className="nb-message" role="status">
        {message}
      </p>

      {visits.length > 0 ? (
        <>
          <h2 className="cap" ref={listRef} tabIndex={-1}>
            記録<span>{visits.length}件</span>
          </h2>
          <ul className="nb-list">
            {visits.map((v) => (
              <li key={v.id}>
                <div className="date tnum">
                  <b>{formatFullDate(v.date)}</b>
                </div>
                <div className="body">
                  <a className="t" href={`/exhibitions/${v.exhibitionId}`}>
                    {v.exhibitionTitle}
                  </a>
                  <a className="v" href={`/venues/${v.venueId}`}>
                    {v.venueName}
                  </a>
                  {v.swords && (
                    <p className="s">
                      <span>会えた刀</span>
                      {v.swords.map((s) => (
                        <a key={s.id} href={`/swords/${s.id}`}>
                          {s.heading}
                        </a>
                      ))}
                    </p>
                  )}
                  {v.note && <p className="n">{v.note}</p>}
                </div>
                <button type="button" className="nb-delete" onClick={() => onDelete(v.id, v.exhibitionTitle)}>
                  削除<span className="sr-only">（{v.exhibitionTitle}、{formatFullDate(v.date)}）</span>
                </button>
              </li>
            ))}
          </ul>
          <details className="nb-add" open={adding} onToggle={(e) => setAdding(e.currentTarget.open)}>
            <summary>記録を追加</summary>
            {form}
          </details>
          <YearCard visits={visits} />
        </>
      ) : (
        <>
          <h2 className="cap">記録を追加</h2>
          {form}
        </>
      )}

      <p className="note-line">
        {visits.length === 0 && "記録すると、その年に会えた刀を1枚の画像にできます。"}
        ブラウザのデータを消すと、記録も消えます。別の端末やブラウザとは共有されません。
      </p>
    </section>
  );
}

const optionNote = (ex: VisitExhibitionOption) =>
  `${ex.venueName}　${ex.permanent ? PERMANENT_LABEL : formatDateRange(ex.start_date, ex.end_date)}`;

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="warn" role="note">
      <p>{children}</p>
    </div>
  );
}
