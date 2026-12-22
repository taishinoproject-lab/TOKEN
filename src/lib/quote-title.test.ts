import { expect, it } from "vitest";
import { quoteTitle } from "./quote-title";

it("題名をかぎ括弧で囲む。もともと括弧のある題名は囲まない", () => {
  expect(quoteTitle("名刀展")).toBe("「名刀展」");
  expect(quoteTitle("特別展「刀剣とやまと心」")).toBe("特別展「刀剣とやまと心」");
});
