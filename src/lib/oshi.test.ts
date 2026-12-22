import { describe, expect, it } from "vitest";
import { loadOshi, OSHI_MAX, OSHI_STORAGE_KEY, oshiRows, parseOshi, toggleOshi, type OshiIndex } from "./oshi";
import type { StorageLike } from "./visits";

function memoryStorage(initial?: string): StorageLike {
  const data = new Map<string, string>(initial === undefined ? [] : [[OSHI_STORAGE_KEY, initial]]);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

const brokenStorage: StorageLike = {
  getItem: () => {
    throw new Error("読めない");
  },
  setItem: () => {
    throw new Error("書けない");
  },
};

describe("parseOshi", () => {
  it("壊れた値は空にする", () => {
    for (const raw of [null, "", "{", '{"a":1}', "null", '"a"', "3"]) expect(parseOshi(raw)).toEqual([]);
  });

  it("IDでない値と重複を飛ばし、登録した順を保つ", () => {
    expect(parseOshi('["b",1,null,"a","b","",  "A B"]')).toEqual(["b", "a"]);
  });

  it("上限より多い分は捨てる", () => {
    const ids = Array.from({ length: OSHI_MAX + 5 }, (_, i) => `s${i}`);
    expect(parseOshi(JSON.stringify(ids))).toHaveLength(OSHI_MAX);
  });
});

describe("loadOshi と toggleOshi", () => {
  it("登録と解除を保存する", () => {
    const storage = memoryStorage("壊れた値");
    expect(toggleOshi(storage, "a")).toBe("ok");
    expect(toggleOshi(storage, "b")).toBe("ok");
    expect(loadOshi(storage)).toEqual({ ids: ["a", "b"], available: true });
    expect(toggleOshi(storage, "a")).toBe("ok");
    expect(loadOshi(storage).ids).toEqual(["b"]);
  });

  it("上限に達したら足さないが、外すことはできる", () => {
    const storage = memoryStorage(JSON.stringify(Array.from({ length: OSHI_MAX }, (_, i) => `s${i}`)));
    expect(toggleOshi(storage, "new")).toBe("full");
    expect(toggleOshi(storage, "s0")).toBe("ok");
    expect(toggleOshi(storage, "new")).toBe("ok");
  });

  it("保存できない環境でも例外を出さない", () => {
    expect(loadOshi(null)).toEqual({ ids: [], available: false });
    expect(loadOshi(brokenStorage)).toEqual({ ids: [], available: false });
    expect(toggleOshi(null, "a")).toBe("failed");
    expect(toggleOshi(brokenStorage, "a")).toBe("failed");
    expect(toggleOshi({ getItem: () => null, setItem: brokenStorage.setItem }, "a")).toBe("failed");
  });
});

describe("oshiRows", () => {
  const exhibition = (id: string, swordId: string, start: string, end: string | null) => ({
    id,
    title: id,
    venueName: "館",
    start_date: start,
    end_date: end,
    periods: [],
    exhibits: [{ sword_id: swordId }],
    confidence: "confirmed" as const,
  });
  const index: OshiIndex = {
    swords: ["none", "plan", "late", "soonest", "open"].map((id) => ({ id, heading: id, subtitle: "", holder: "所蔵" })),
    exhibitions: [
      exhibition("e1", "plan", "2027-02-01", "2027-03-01"),
      exhibition("e2", "late", "2027-01-01", "2027-01-31"),
      exhibition("e3", "soonest", "2027-01-01", "2027-01-15"),
      exhibition("e4", "open", "2027-01-01", null),
    ],
  };

  it("いま会える → これから展示 → 予定なし の順に並べ、データにないIDは飛ばす", () => {
    const rows = oshiRows(["none", "plan", "open", "missing", "late", "soonest"], index, "2027-01-10");
    expect(rows.map((r) => r.sword.id)).toEqual(["soonest", "late", "open", "plan", "none"]);
    expect(rows[0].exhibition?.id).toBe("e3");
    expect(rows.at(-1)?.exhibition).toBeNull();
  });
});
