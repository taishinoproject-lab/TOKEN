// 「いま会えます」は会期だけで判定し、休館日を知らない。そのことを伝える注意の1行（D-066）。
// 刀のページの先頭（SwordLead.tsx）と、トップの「いま会える刀」（NowOnDisplay.tsx）に、1回ずつ出す。
import type { IsoDate } from "../lib/date";
import { closedDayText } from "../lib/status-view";

interface Props {
  today: IsoDate;
  /** 館の利用案内。なければ展覧会の公式ページ。館を決められない所（トップ）では省く */
  link?: { label: string; href: string };
}

export default function ClosedDayNote({ today, link }: Props) {
  return (
    <p className="closed-day">
      <span>{closedDayText(today)}</span>
      <span>
        お出かけ前に
        {link ? (
          <a href={link.href} rel="noopener noreferrer" target="_blank">
            {link.label}
          </a>
        ) : (
          "館の公式の案内"
        )}
        をご確認ください。
      </span>
    </p>
  );
}
