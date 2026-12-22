import { describe, expect, it } from "vitest";
import { googleEventUrl, googleSubscribeUrl, upcomingEvents } from "./google-calendar";

const event = {
  start: "2027-01-08",
  end: "2027-03-18",
  summary: "見本の刀 展示（見本館）",
  description: "展覧会：見本 & 例\n会場：見本館",
  location: "見本館 見本市1-1",
};

describe("googleEventUrl", () => {
  it("終日の予定として、最終日の翌日までを渡す", () => {
    const url = new URL(googleEventUrl(event));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("dates")).toBe("20270108/20270319");
  });

  it("題名・説明（記号と改行を含む）・場所が、そのまま読み取れる", () => {
    const { searchParams } = new URL(googleEventUrl(event));
    expect(searchParams.get("text")).toBe(event.summary);
    expect(searchParams.get("details")).toBe(event.description);
    expect(searchParams.get("location")).toBe(event.location);
  });

  it("場所がなければ付けない", () => {
    expect(new URL(googleEventUrl({ ...event, location: undefined })).searchParams.has("location")).toBe(false);
  });
});

describe("googleSubscribeUrl", () => {
  it("webcal の URL を cid で渡す", () => {
    const url = new URL(googleSubscribeUrl("https://example.com/swords/a.ics"));
    expect(url.searchParams.get("cid")).toBe("webcal://example.com/swords/a.ics");
  });
});

describe("upcomingEvents", () => {
  it("最終日の当日までは残し、終わった予定は外す", () => {
    expect(upcomingEvents([event], "2027-03-18")).toHaveLength(1);
    expect(upcomingEvents([event], "2027-03-19")).toHaveLength(0);
  });
});
