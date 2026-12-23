import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Visit } from "../../lib/visits";
import VisitNotebook, { NotebookView } from "./VisitNotebook";

const exhibitions = Array.from({ length: 7 }, (_, i) => ({
  id: `ex${i}`,
  title: `架空の刀剣展${i}`,
  venueId: "tnm",
  venueName: "東京国立博物館",
  start_date: "2026-08-04",
  end_date: "2026-10-25",
  swords: [],
}));
const visit: Visit = {
  id: "v",
  exhibitionId: "ex1",
  exhibitionTitle: "名刀展",
  venueId: "tnm",
  venueName: "東京国立博物館",
  date: "2026-09-10",
  note: "",
  createdAt: "2026-09-10T10:00:00.000Z",
};
const view = (visits: Visit[]) =>
  renderToStaticMarkup(
    <NotebookView exhibitions={exhibitions} buildToday="2026-10-07" visits={visits} ready available hadInvalid={false} save={() => true} />,
  );

describe("訪剣帖", () => {
  it("記録がまだなければ、展覧会を選ぶ欄だけを見せる（写真の欄はない）", () => {
    const html = view([]);
    expect(html).toContain("訪れた展覧会を選ぶ");
    expect(html.match(/class="nb-option"/g)).toHaveLength(5);
    expect(html).toContain("ほかに2件あります");
    expect(html).not.toContain("<details");
    // 続きの欄は、展覧会を選ぶまで出さない
    expect(html).not.toContain('type="date"');
    expect(html).not.toMatch(/写真|<img|type="file"/);
  });

  it("記録があれば、記録を先に見せ、追加の欄は畳む", () => {
    const html = view([visit]);
    expect(html.indexOf("名刀展")).toBeLessThan(html.indexOf("<details"));
    expect(html).toContain("<summary>記録を追加</summary>");
    expect(html.indexOf("会えた刀の画像")).toBeGreaterThan(html.indexOf("</details>"));
  });

  it("記録を読み込む前は、並びが決まらないので、中身を出さない", () => {
    const html = renderToStaticMarkup(<VisitNotebook exhibitions={exhibitions} buildToday="2026-10-07" />);
    expect(html).toContain("読み込んでいます");
    expect(html).not.toContain("架空の刀剣展");
  });
});
