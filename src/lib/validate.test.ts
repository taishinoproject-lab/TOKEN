import { describe, expect, it } from "vitest";
import type { Exhibit } from "./schema";
import { validateData, type RawData } from "./validate";

const today = "2026-10-07";

function validData() {
  return {
    venues: [
      {
        id: "museum-a",
        name: "A館",
        short_name: "A",
        prefecture: "東京都",
        city: "台東区",
        lat: 35.7,
        lng: 139.7,
        official_url: "https://example.com/a",
        verified_at: today,
        sources: [{ url: "https://example.com/a", retrieved_at: today }],
        confidence: "confirmed",
      },
    ],
    smiths: [
      {
        id: "smith-a",
        name: "甲",
        reading: "こう",
        aliases: [],
        sources: [{ url: "https://example.com/s", retrieved_at: today }],
        confidence: "confirmed",
      },
    ],
    swords: [
      {
        id: "sword-a",
        go: "見本丸",
        go_reading: "みほんまる",
        aliases: [],
        blade_type: "太刀",
        mei: "甲",
        mei_kind: "銘",
        attributions: [{ smith_id: "smith-a", basis: "在銘" }],
        designation: "未指定",
        holder_venue_id: "museum-a",
        holder_text: "A館",
        sources: [{ url: "https://example.com/w", retrieved_at: today }],
        confidence: "confirmed",
      },
    ],
    exhibitions: [
      {
        id: "2026-museum-a-ten",
        title: "名刀展",
        venue_id: "museum-a",
        start_date: "2026-09-01",
        end_date: "2026-12-20",
        official_url: "https://example.com/ten",
        periods: [
          { id: "前期", start_date: "2026-09-01", end_date: "2026-10-31" },
          { id: "後期", start_date: "2026-11-01", end_date: "2026-12-20" },
        ],
        exhibits: [{ label: "太刀 銘 甲", sword_id: "sword-a", period_ids: ["前期"] }] as Exhibit[],
        sources: [{ url: "https://example.com/ten", retrieved_at: today }],
        verified_at: today,
        added_at: today as string | undefined,
        confidence: "confirmed",
      },
    ],
  };
}

type Data = ReturnType<typeof validData>;

function run(mutate: (d: Data) => void) {
  const data = validData();
  mutate(data);
  return validateData(data as RawData, today);
}

const messages = (issues: { message: string }[]) => issues.map((i) => i.message);

describe("validateData（data-model.md §12）", () => {
  it("正しいデータではエラーも警告も出ない", () => {
    expect(validateData(validData(), today)).toEqual({ errors: [], warnings: [] });
  });

  describe("エラー", () => {
    it("IDの重複", () => {
      const { errors } = run((d) => d.smiths.push({ ...d.smiths[0] }));
      expect(errors).toContainEqual(expect.objectContaining({ file: "smiths.json", target: "smith-a", message: "IDが重複しています" }));
    });

    it("IDの書式違反", () => {
      const { errors } = run((d) => {
        d.venues[0].id = "Museum_A";
        d.swords[0].holder_venue_id = "Museum_A";
        d.exhibitions[0].venue_id = "Museum_A";
      });
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain("英小文字・数字・ハイフン以外");
    });

    it("読み物（D-051）：根拠は sources にある URL だけ。評価には2つ以上のサイトの出典が必要", () => {
      const reading = (kind: "title" | "praise", urls: string[]) =>
        run((d) => {
          d.swords[0].sources.push({ url: "https://example.com/w2", retrieved_at: today }, { url: "https://example.org/z", retrieved_at: today });
          Object.assign(d.swords[0], { reputation: { kind, text: "名刀と評される。", source_urls: urls } });
        });
      expect(messages(reading("title", ["https://example.net/none"]).errors).join()).toContain("sources にありません");
      expect(messages(reading("praise", ["https://example.com/w", "https://example.com/w2"]).errors).join()).toContain("2つ以上のサイト");
      expect(messages(reading("praise", ["https://example.com/w", "https://example.org/z"]).errors)).toEqual([]);
      expect(messages(reading("title", ["https://example.com/w"]).errors)).toEqual([]);
    });

    it("公開についての案内（D-056）：60字まで。根拠は sources にある URL だけで、1つ以上必要", () => {
      const note = (text: string, urls: string[]) =>
        messages(run((d) => Object.assign(d.swords[0], { access_note: { text, source_urls: urls } })).errors);
      expect(note("常設展示はありません。", ["https://example.com/w"])).toEqual([]);
      expect(note("あ".repeat(60), ["https://example.com/w"])).toEqual([]);
      expect(note("あ".repeat(61), ["https://example.com/w"]).join()).toContain("60字まで");
      expect(note("常設展示はありません。", ["https://example.net/none"]).join()).toContain("sources にありません（D-056）");
      expect(note("常設展示はありません。", [])).toHaveLength(1);
      expect(note(" ", ["https://example.com/w"])).toHaveLength(1);
    });

    it("参照切れ（venue_id・smith_id・sword_id・period_ids・teacher_ids・holder_venue_id）", () => {
      const { errors } = run((d) => {
        d.exhibitions[0].venue_id = "no-venue";
        d.swords[0].attributions[0].smith_id = "no-smith";
        d.swords[0].holder_venue_id = "no-venue";
        Object.assign(d.smiths[0], { teacher_ids: ["no-teacher"] });
        d.exhibitions[0].exhibits.push({ label: "x", sword_id: "no-sword", period_ids: ["中期"] });
        d.exhibitions[0].exhibits.push({ label: "y", smith_id: "no-smith" });
      });
      const msgs = messages(errors);
      expect(msgs).toContain('venue_id の館 "no-venue" が存在しません');
      expect(msgs).toContain('attributions の刀匠 "no-smith" が存在しません');
      expect(msgs).toContain('holder_venue_id の館 "no-venue" が存在しません');
      expect(msgs).toContain('teacher_ids の刀匠 "no-teacher" が存在しません');
      expect(msgs).toContain('sword_id の刀剣 "no-sword" が存在しません');
      expect(msgs).toContain('period_ids の展示期間 "中期" が存在しません');
      expect(msgs).toContain('smith_id の刀匠 "no-smith" が存在しません');
      expect(errors).toHaveLength(7);
    });

    it("famous-swords.json の存在しないIDと重複", () => {
      const { errors } = run((d) => Object.assign(d, { famousSwords: { sword_ids: ["sword-a", "no-sword", "sword-a"] } }));
      expect(errors).toEqual([
        { file: "famous-swords.json", target: "no-sword", message: 'sword_ids の刀剣 "no-sword" が存在しません' },
        { file: "famous-swords.json", target: "sword-a", message: "sword_ids に同じIDが重複しています" },
      ]);
    });

    it("famous-swords.json の形の誤り", () => {
      const { errors } = run((d) => Object.assign(d, { famousSwords: ["sword-a"] }));
      expect(errors).toEqual([expect.objectContaining({ file: "famous-swords.json" })]);
    });

    it("会期の日付の逆転", () => {
      const { errors } = run((d) => {
        d.exhibitions[0].start_date = "2026-12-21";
      });
      expect(messages(errors)).toContain("会期の開始日（2026-12-21）が終了日（2026-12-20）より後です");
    });

    it("展示期間の日付の逆転", () => {
      const { errors } = run((d) => {
        d.exhibitions[0].periods[0] = { id: "前期", start_date: "2026-10-31", end_date: "2026-10-01" };
      });
      expect(messages(errors)).toContain("展示期間「前期」の開始日（2026-10-31）が終了日（2026-10-01）より後です");
    });

    it("展示期間が会期の外にはみ出している", () => {
      const { errors } = run((d) => {
        d.exhibitions[0].periods[1].end_date = "2026-12-25";
      });
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain("展示期間「後期」（2026-11-01〜2026-12-25）が会期（2026-09-01〜2026-12-20）の外にはみ出しています");
    });

    it("館に lat / lng がない", () => {
      const { errors } = run((d) => {
        delete (d.venues[0] as Partial<Data["venues"][0]>).lat;
      });
      expect(errors).toEqual([{ file: "venues.json", target: "museum-a", message: "lat: 緯度（lat）がありません" }]);
    });

    it("展覧会に official_url がない", () => {
      const { errors } = run((d) => {
        delete (d.exhibitions[0] as Partial<Data["exhibitions"][0]>).official_url;
      });
      expect(errors).toEqual([
        { file: "exhibitions.json", target: "2026-museum-a-ten", message: "official_url: 必須の URL がありません" },
      ]);
    });

    it('confidence: "confirmed" なのに sources が空', () => {
      const { errors } = run((d) => {
        d.swords[0].sources = [];
      });
      expect(messages(errors)).toContain('confidence が "confirmed" なのに sources が空です');
    });

    it("定義にない項目や、存在しない日付はエラーにする", () => {
      const { errors } = run((d) => {
        Object.assign(d.swords[0], { media_appearance: "x" });
        d.exhibitions[0].verified_at = "2026-02-30";
      });
      expect(errors).toHaveLength(2);
    });

    it("載せた日（added_at）が未来の日付。今日ならよい", () => {
      const { errors } = run((d) => (d.exhibitions[0].added_at = "2026-10-08"));
      expect(errors).toEqual([
        {
          file: "exhibitions.json",
          target: "2026-museum-a-ten",
          message: "サイトに載せた日（added_at: 2026-10-08）が未来の日付です",
        },
      ]);
      expect(run((d) => (d.exhibitions[0].added_at = today)).errors).toEqual([]);
    });

    it("_sample: true は許容する", () => {
      const { errors, warnings } = run((d) => {
        Object.assign(d.swords[0], { _sample: true });
      });
      expect(errors).toEqual([]);
      expect(messages(warnings)[0]).toContain("サンプルデータ");
    });

    it("ファイルが配列でない", () => {
      const { errors } = run((d) => {
        (d as unknown as { venues: unknown }).venues = {};
      });
      expect(messages(errors)).toContain("オブジェクトの配列ではありません");
    });
  });

  describe("終了日が未定の展覧会（D-012）", () => {
    const openEnded = (d: Data) => Object.assign(d.exhibitions[0], { end_date: null });

    it("end_date: null は受け付け、日付の逆転・はみ出しの判定をしない。未定であることを警告する", () => {
      const { errors, warnings } = run((d) => {
        openEnded(d);
        d.exhibitions[0].periods[1].end_date = "2027-06-30";
      });
      expect(errors).toEqual([]);
      expect(warnings).toEqual([
        {
          file: "exhibitions.json",
          target: "2026-museum-a-ten",
          message: "会期の終了日が未定です（end_date: null）。公式サイトで確認してください",
        },
      ]);
    });

    it("展示期間が会期の開始日より前なら、終了日が未定でもエラー", () => {
      const { errors } = run((d) => {
        openEnded(d);
        d.exhibitions[0].periods[0].start_date = "2026-08-01";
      });
      expect(messages(errors)).toContain(
        "展示期間「前期」（2026-08-01〜2026-10-31）が会期（2026-09-01〜終了日未定）の外にはみ出しています",
      );
    });

    it("開催中なら、終了日が未定でも verified_at の古さを警告する", () => {
      const { warnings } = run((d) => {
        openEnded(d);
        d.exhibitions[0].verified_at = "2026-09-01";
      });
      expect(messages(warnings)).toContain("開催中・開催予定の展覧会ですが、最終確認日（2026-09-01）が14日より前です");
    });

    it("end_date の省略はエラー（未定なら null と明示する）", () => {
      const { errors } = run((d) => {
        delete (d.exhibitions[0] as Partial<Data["exhibitions"][0]>).end_date;
      });
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toMatch(/^end_date: /);
    });

    it("9999-12-31 のような代用の値はエラー", () => {
      const { errors } = run((d) => {
        d.exhibitions[0].end_date = "9999-12-31";
      });
      expect(messages(errors)).toEqual([
        "会期の終了日（9999-12-31）は代用の値と思われます。終了日が分からない場合は、会期の end_date を null にしてください",
      ]);
    });
  });

  describe("刀剣の認定・流派単位の刀匠（D-012）", () => {
    it("nbthk_rank は4つの値だけを受け付ける", () => {
      expect(run((d) => Object.assign(d.swords[0], { nbthk_rank: "特別重要刀剣" })).errors).toEqual([]);
      expect(run((d) => Object.assign(d.swords[0], { nbthk_rank: "保存刀剣" })).errors).toEqual([]);
      const { errors } = run((d) => Object.assign(d.swords[0], { nbthk_rank: "国宝" }));
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toMatch(/^nbthk_rank: /);
    });

    it("刀匠の kind は person か school", () => {
      expect(run((d) => Object.assign(d.smiths[0], { kind: "school" })).errors).toEqual([]);
      expect(run((d) => Object.assign(d.smiths[0], { kind: "person" })).errors).toEqual([]);
      const { errors } = run((d) => Object.assign(d.smiths[0], { kind: "group" }));
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toMatch(/^kind: /);
    });
  });

  describe("警告", () => {
    it("開催中・開催予定の展覧会で verified_at が14日より古い", () => {
      expect(run((d) => (d.exhibitions[0].verified_at = "2026-09-23")).warnings).toEqual([]);
      const { errors, warnings } = run((d) => (d.exhibitions[0].verified_at = "2026-09-22"));
      expect(errors).toEqual([]);
      expect(messages(warnings)).toEqual(["開催中・開催予定の展覧会ですが、最終確認日（2026-09-22）が14日より前です"]);
    });

    it("開催中・開催予定の展覧会に added_at がない（エラーにはしない）", () => {
      const { errors, warnings } = run((d) => (d.exhibitions[0].added_at = undefined));
      expect(errors).toEqual([]);
      expect(warnings).toEqual([expect.objectContaining({ message: expect.stringContaining("added_at") })]);
    });

    it("終了した展覧会では、added_at がなくても警告しない", () => {
      const { errors, warnings } = run((d) => {
        d.exhibitions[0].added_at = undefined;
        d.exhibitions[0].end_date = "2026-10-06";
        d.exhibitions[0].periods = [];
        d.exhibitions[0].exhibits = [];
      });
      expect(errors).toEqual([]);
      expect(warnings).toEqual([]);
    });

    it("終了した展覧会では verified_at の古さを警告しない", () => {
      const { warnings } = run((d) => {
        d.exhibitions[0].verified_at = "2026-01-01";
        d.exhibitions[0].start_date = "2026-01-01";
        d.exhibitions[0].end_date = "2026-01-31";
        d.exhibitions[0].periods = [];
        d.exhibitions[0].exhibits[0].period_ids = [];
      });
      expect(warnings).toEqual([]);
    });

    it("出品リストの半分を超える行が、刀剣にも刀匠にもリンクしていない", () => {
      const { warnings } = run((d) => {
        d.exhibitions[0].exhibits.push({ label: "刀装具" });
        d.exhibitions[0].exhibits.push({ label: "新作日本刀" });
      });
      expect(messages(warnings)).toEqual(["出品リスト3件のうち2件が、刀剣にも刀匠にもリンクしていません"]);
    });

    it('confidence: "unverified" のデータ', () => {
      const { errors, warnings } = run((d) => {
        d.smiths[0].confidence = "unverified";
        d.smiths[0].sources = [];
      });
      expect(errors).toEqual([]);
      expect(warnings).toEqual([{ file: "smiths.json", target: "smith-a", message: '未確認のデータです（confidence: "unverified"）' }]);
    });
  });

  describe("展示日の分からない出品（D-032）", () => {
    it("sword_id があり period_ids がなければ通る", () => {
      const { errors } = run((d) => {
        d.exhibitions[0].exhibits = [{ label: "太刀", sword_id: "sword-a", dates_unconfirmed: true }];
      });
      expect(errors).toEqual([]);
    });

    it("sword_id がない行はエラー", () => {
      const { errors } = run((d) => {
        d.exhibitions[0].exhibits = [{ label: "太刀", dates_unconfirmed: true }];
      });
      expect(messages(errors)).toEqual(["dates_unconfirmed を付けるには sword_id が必要です"]);
    });

    it("period_ids と同時に付けた行はエラー", () => {
      const { errors } = run((d) => {
        d.exhibitions[0].exhibits = [
          { label: "太刀", sword_id: "sword-a", period_ids: ["前期"], dates_unconfirmed: true },
        ];
      });
      expect(messages(errors)).toEqual(["dates_unconfirmed と period_ids は同時に付けられません"]);
    });

    it("true 以外は指定できない", () => {
      const { errors } = run((d) => {
        d.exhibitions[0].exhibits = [{ label: "太刀", sword_id: "sword-a", dates_unconfirmed: false } as unknown as Exhibit];
      });
      expect(errors).toHaveLength(1);
    });
  });
});

describe("館のお知らせ（D-033）", () => {
  const source = { url: "https://example.com/n", retrieved_at: today };
  const run = (notice: Record<string, unknown>) => {
    const data = validData();
    (data.venues[0] as Record<string, unknown>).notices = [
      { text: "閉室します。", start_date: "2026-10-01", end_date: "2026-12-31", sources: [source], ...notice },
    ];
    return validateData(data as RawData, today);
  };
  const messages = (issues: { message: string }[]) => issues.map((i) => i.message).join("\n");

  it("正しいお知らせはエラーにも警告にもならない", () => {
    expect(run({})).toEqual({ errors: [], warnings: [] });
  });

  it("開始日が終了日より後、出典なし、終了日なしはエラー", () => {
    expect(messages(run({ start_date: "2027-01-01" }).errors)).toContain("より後です");
    expect(messages(run({ sources: [] }).errors)).toContain("1件以上");
    expect(run({ end_date: undefined }).errors.length).toBeGreaterThan(0);
  });

  it("終了日を過ぎたら、消してよいと警告する（終了日の当日は警告しない）", () => {
    expect(run({ end_date: today }).warnings).toEqual([]);
    expect(messages(run({ start_date: "2026-09-01", end_date: "2026-10-06" }).warnings)).toContain("消してかまいません");
  });
});

describe("館の年末年始の休館（D-079）", () => {
  const source = { url: "https://example.com/n", retrieved_at: today };
  const run = (...closures: Record<string, unknown>[]) => {
    const data = validData();
    (data.venues[0] as Record<string, unknown>).closures = closures.map((c) => ({ start_date: "2026-12-28", end_date: "2027-01-04", source, ...c }));
    const { errors, warnings } = validateData(data as RawData, today);
    return { errors: errors.map((e) => e.message).join("\n"), warnings: warnings.map((w) => w.message).join("\n") };
  };

  it("正しい期間はエラーにも警告にもならない。30日まで書ける", () => {
    expect(run({}, { start_date: "2027-01-05", end_date: "2027-02-03" })).toEqual({ errors: "", warnings: "" });
  });

  it("開始日が終了日より後、出典なし、期間の重なり、30日を超える期間はエラー", () => {
    expect(run({ end_date: "2026-12-27" }).errors).toContain("より後です");
    expect(run({ source: undefined }).errors).not.toBe("");
    expect(run({}, { start_date: "2027-01-04", end_date: "2027-01-05" }).errors).toContain("重なっています");
    expect(run({ end_date: "2027-01-27" }).errors).toContain("30日を超えています");
  });

  it("終了日を過ぎたら、消してよいと警告する", () => {
    expect(run({ start_date: "2026-10-01", end_date: today }).warnings).toBe("");
    expect(run({ start_date: "2026-10-01", end_date: "2026-10-06" })).toMatchObject({ errors: "", warnings: expect.stringContaining("消してかまいません") });
  });
});

describe("検索でだけ使う読み（D-055）", () => {
  const run = (fields: Record<string, unknown>) => {
    const data = validData();
    Object.assign(data.swords[0], fields);
    return validateData(data as RawData, today).errors.map((e) => e.message).join("\n");
  };
  const yomi = (reading: string, extra: Record<string, unknown> = {}) => ({
    reading,
    source_url: "https://example.com/yomi",
    source_text: `架空切（${reading}）`,
    retrieved_at: "2026-10-01",
    ...extra,
  });

  it("号か別名があり、ひらがなの読みと根拠があれば通る", () => {
    expect(run({ go: null, go_reading: null, aliases: ["架空切"], search_readings: [yomi("かくうぎり")] })).toBe("");
    expect(run({ go: "架空切", go_reading: null, aliases: [], search_readings: [yomi("かくうぎり")] })).toBe("");
  });

  it("号ではない名称（formal_name）は、号がなく、無銘か銘の分からない刀だけに付ける（D-063）", () => {
    const unsigned = { go: null, go_reading: null, aliases: [], mei: "無銘", mei_kind: "無銘", formal_name: "架空文太刀" };
    expect(run(unsigned)).toBe("");
    expect(run({ ...unsigned, go: "架空切" })).toContain("formal_name");
    expect(run({ ...unsigned, mei: "架空", mei_kind: "銘" })).toContain("formal_name");
    expect(run({ ...unsigned, aliases: ["架空文太刀"] })).toContain("aliases");
  });

  it("号も別名もない刀には、検索用の呼び名か、その刀を指すと分かる根拠が必要", () => {
    const nameless = { go: null, go_reading: null, aliases: [] };
    const identified_by = { text: "架空家に伝わった、架空美術館の刀。", source_url: "https://example.com/sword" };
    expect(run({ ...nameless, search_readings: [yomi("かくうぎり")] })).toContain("identified_by");
    expect(run({ ...nameless, search_readings: [yomi("かくうぎり", { identified_by })] })).toBe("");
    expect(run({ ...nameless, search_readings: [yomi("かくうぎり", { identified_by: { text: "根拠のページなし" } })] })).not.toBe("");
    expect(run({ ...nameless, search_terms: ["架空切"], name_note: "所蔵館の呼び名は「架空」です。", search_readings: [yomi("かくうぎり")] })).toBe("");
  });

  it("ひらがな以外が混じる、空の配列、根拠がないものはエラー", () => {
    expect(run({ go: "架空切", search_readings: [yomi("カクウ切")] })).toContain("ひらがなだけ");
    expect(run({ go: "架空切", search_readings: [] })).not.toBe("");
    expect(run({ go: "架空切", search_readings: [yomi("かくうきり", { source_url: undefined })] })).not.toBe("");
  });

  it("go_reading やほかの読みと同じものはエラー", () => {
    expect(run({ go: "架空切", go_reading: "かくうぎり", search_readings: [yomi("かくうぎり")] })).toContain("重なっています");
    expect(run({ go: "架空切", go_reading: null, search_readings: [yomi("かくうぎり"), yomi("かくうぎり")] })).toContain("重なっています");
  });
});

describe("失われた刀など（data/lost-swords.json、D-069）", () => {
  const source = { url: "https://example.com/lost", title: "架空の目録", retrieved_at: "2026-10-01" };
  const run = (...items: object[]) => {
    const lostSwords = items.map((extra, i) => ({ id: `lost-${i}`, name: "架空切", reading: null, aliases: [], state: "失われた", text: "焼けたと伝わる。", sources: [source], ...extra }));
    const result = validateData({ ...validData(), lostSwords } as RawData, today);
    const only = (list: typeof result.errors) => list.filter((e) => e.file === "lost-swords.json").map((e) => e.message).join("\n");
    return { errors: only(result.errors), warnings: only(result.warnings) };
  };

  it("空の配列と、正しい形は通る", () => {
    expect(run()).toEqual({ errors: "", warnings: "" });
    expect(run({ reading: "かくうぎり", text: "あ".repeat(60), copies: [{ text: "写しがある。", venue_id: "museum-a", sources: [source] }] })).toEqual({ errors: "", warnings: "" });
  });

  it.each([
    ["60字を超える説明", { text: "あ".repeat(61) }, "60字まで"],
    ["出典がない", { sources: [] }, "出典（sources）が1件以上"],
    ["決まっていない状態", { state: "不明" }, "state"],
    ["「写し」と書いていない写しの文", { copies: [{ text: "復元がある。", sources: [source] }] }, "必ず「写し」と"],
    ["出典のない写し", { copies: [{ text: "写しがある。", sources: [] }] }, "写しの情報には出典"],
    ["存在しない館", { copies: [{ text: "写しがある。", venue_id: "no", sources: [source] }] }, 'copies の館 "no" が存在しません'],
  ])("%sはエラー", (_, extra, message) => {
    expect(run(extra).errors).toContain(message);
  });

  it("ID の重複はエラー", () => {
    expect(run({ id: "same" }, { id: "same" }).errors).toContain("IDが重複");
  });

  it("名前か別名が、登録済みの刀の号と重なったら警告（表記ゆれも見る）", () => {
    for (const extra of [{ name: "見本丸" }, { aliases: ["見本 丸"] }]) {
      const { errors, warnings } = run(extra);
      expect(errors).toBe("");
      expect(warnings).toContain("登録済みの刀（sword-a）");
    }
  });
});

describe("刀匠の、検索でだけ使う読み（D-070）", () => {
  const run = (search_readings: unknown) => {
    const data = validData();
    Object.assign(data.smiths[0], { reading: "かくうまさ", search_readings });
    return validateData(data as RawData, today).errors.map((e) => e.message).join("\n");
  };
  const yomi = (reading: string, extra: object = {}) => ({ reading, source_url: "https://example.com/yomi", source_text: "架州架空正", retrieved_at: "2026-10-01", ...extra });

  it("ひらがなの読みと根拠があれば通る", () => {
    expect(run([yomi("かしゅうかくうまさ")])).toBe("");
  });

  it("ひらがな以外、空の配列、根拠のないもの、reading やほかの読みとの重なりはエラー", () => {
    expect(run([yomi("カシュウ")])).toContain("ひらがなだけ");
    expect(run([])).not.toBe("");
    expect(run([yomi("かしゅう", { source_url: undefined })])).not.toBe("");
    expect(run([yomi("かくうまさ")])).toContain("重なっています");
    expect(run([yomi("かしゅう"), yomi("かしゅう")])).toContain("重なっています");
  });
});

describe("見出しの横に添える別名（D-065）", () => {
  const run = (fields: Record<string, unknown>) => {
    const data = validData();
    Object.assign(data.swords[0], { go: "架空切", aliases: ["空切", "架空丸"], ...fields });
    return validateData(data as RawData, today).errors.map((e) => e.message).join("\n");
  };

  it("その刀の aliases にある値だけを付けられる", () => {
    expect(run({ known_as: "空切" })).toBe("");
    expect(run({ known_as: "別の名" })).toContain("aliases にありません");
    expect(run({ known_as: "" })).not.toBe("");
  });

  it("検索でだけ使う呼び名（所蔵館が認めていない呼び名など）と、号と同じものは付けられない", () => {
    const search = { search_terms: ["通称切"], name_note: "所蔵館の呼び名は「架空切」です。" };
    expect(run({ ...search, known_as: "通称切" })).toContain("aliases にありません");
    expect(run({ ...search, aliases: ["通称切"], known_as: "通称切" })).toContain("search_terms");
    expect(run({ aliases: ["架空切"], known_as: "架空切" })).toContain("号と同じ");
  });

  it("見出しが銘になる刀には付けられない", () => {
    expect(run({ go: null, go_reading: null, known_as: "空切" })).toContain("formal_name");
  });
});

describe("検索でだけ使う呼び名（D-035）", () => {
  it("search_terms には name_note が必要", () => {
    const run = (extra: Record<string, unknown>) => {
      const data = validData();
      Object.assign(data.swords[0], { search_terms: ["架空切"], ...extra });
      return validateData(data as RawData, today).errors;
    };
    expect(run({}).map((e) => e.message).join()).toContain("name_note");
    expect(run({ name_note: "所蔵館の呼び名は「架空」です。" })).toEqual([]);
  });
});

describe("館の実用情報（D-040）", () => {
  const source = { url: "https://example.com/access", retrieved_at: today };
  const run = (fields: Record<string, unknown>) => {
    const data = validData();
    Object.assign(data.venues[0], fields);
    return validateData(data as RawData, today);
  };

  it("公式ページ・最寄り駅・撮影の案内を持てる", () => {
    expect(
      run({
        guide_url: "https://example.com/guide",
        access_url: "https://example.com/access",
        nearest_station: { text: "A駅 1番出口から徒歩5分。バス10分", source },
        photography: { text: "撮影できない作品があります。", source },
      }),
    ).toEqual({ errors: [], warnings: [] });
  });

  it("最寄り駅・撮影に出典がない、URL が http(s) でないときはエラー", () => {
    expect(run({ nearest_station: { text: "A駅" } }).errors.length).toBeGreaterThan(0);
    expect(run({ photography: { text: "", source } }).errors.length).toBeGreaterThan(0);
    expect(run({ guide_url: "example.com" }).errors.length).toBeGreaterThan(0);
  });

  it("時刻や料金の数字を写していたら警告する", () => {
    expect(run({ nearest_station: { text: "A駅から徒歩5分（9時30分開館）", source } }).warnings).toHaveLength(1);
    expect(run({ photography: { text: "撮影は1点500円です。", source } }).warnings).toHaveLength(1);
  });
});

describe("常設展示（D-041）と再開未定のお知らせ（D-042）", () => {
  it("常設展示に終了日や未来の開始日があるとエラー。会期未定の警告は出さない", () => {
    const run = (extra: Record<string, unknown>) => {
      const data = validData();
      Object.assign(data.exhibitions[0], { permanent: true, end_date: null, periods: [], start_date: today }, extra);
      data.exhibitions[0].exhibits = [];
      return validateData(data as RawData, today);
    };
    expect(run({}).errors).toEqual([]);
    expect(run({}).warnings.map((w) => w.message).join()).not.toContain("未定");
    expect(run({ end_date: "2099-01-01" }).errors.map((e) => e.message).join()).toContain("null");
    expect(run({ start_date: "2099-01-01" }).errors.map((e) => e.message).join()).toContain("今日以前");
  });

  it("再開未定のお知らせは、最後に確かめた日から90日を過ぎたら警告する", () => {
    const run = (retrieved_at: string) => {
      const data = validData();
      (data.venues[0] as Record<string, unknown>).notices = [
        { text: "休館しています。", start_date: "2026-01-01", end_date: null, sources: [{ url: "https://example.com/n", retrieved_at }] },
      ];
      return validateData(data as RawData, today);
    };
    expect(run(today)).toEqual({ errors: [], warnings: [] });
    expect(run("2026-01-01").warnings.map((w) => w.message).join()).toContain("90日");
  });
});

describe("まとまりの呼び名（data/sword-groups.json、D-080）", () => {
  const source = { url: "https://example.com/group", title: "架空の目録", retrieved_at: "2026-10-01" };
  const lost = { id: "lost-a", name: "架空切", reading: null, aliases: [], state: "失われた", text: "焼けたと伝わる。", sources: [source] };
  const run = (...items: object[]) => {
    const swordGroups = items.map((extra, i) => ({ id: `group-${i}`, name: `架空の剣${i}`, reading: `かくう${"あ".repeat(i + 1)}`, aliases: [], text: "名刀。", sword_ids: ["sword-a"], sources: [source], ...extra }));
    const { errors } = validateData({ ...validData(), lostSwords: [lost], swordGroups } as RawData, today);
    return errors.filter((e) => e.file === "sword-groups.json").map((e) => e.message).join("\n");
  };

  it("正しい形は通る", () => {
    expect(run({}, { lost_sword_ids: ["lost-a"] })).toBe("");
  });

  it.each([
    ["存在しない刀", { sword_ids: ["no"] }, 'sword_ids の刀剣 "no" が存在しません'],
    ["存在しない失われた刀", { lost_sword_ids: ["no"] }, 'lost_sword_ids の失われた刀 "no" が存在しません'],
    ["同じ刀が2回", { sword_ids: ["sword-a", "sword-a"] }, "同じ刀が2回"],
    ["出典がない", { sources: [] }, "出典（sources）が1件以上"],
    ["長い説明", { text: "あ".repeat(41) }, "40字まで"],
    ["ひらがなでない読み", { reading: "カクウ" }, "ひらがなだけ"],
  ])("%sはエラー", (_, extra, message) => {
    expect(run(extra)).toContain(message);
  });

  it("ID と呼び名の重複はエラー（表記ゆれも見る）", () => {
    expect(run({ id: "same" }, { id: "same" })).toContain("IDが重複");
    expect(run({ aliases: ["架空ノ剣"] }, { name: "架空の剣" })).toContain("ほかのまとまりの呼び名と重なっています");
  });
});
