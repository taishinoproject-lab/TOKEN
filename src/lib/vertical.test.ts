import { describe, expect, it } from "vitest";
import { splitColumns, verticalChars } from "./vertical";

describe("verticalChars", () => {
  it("括弧と長音を縦書き用の字形にし、空白は1つの間にまとめる", () => {
    expect(verticalChars("則重  薫山（花押）")).toEqual(["則", "重", null, "薫", "山", "︵", "花", "押", "︶"]);
    expect(verticalChars("ー")).toEqual(["︱"]);
  });
});

describe("splitColumns", () => {
  it("空白のない長い文字は文字数で等分する", () => {
    expect(splitColumns([..."一二三四五六"], 2)).toEqual([
      ["一", "二", "三"],
      ["四", "五", "六"],
    ]);
  });
});
