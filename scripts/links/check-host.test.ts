import { describe, expect, it } from "vitest";
import { checkHost } from "./check-host.ts";

const link = (url: string) => ({ url, locations: [] });

function run(urls: string[], respond: (url: string) => Response) {
  const requested: string[] = [];
  const fakeFetch = (async (url: string) => {
    requested.push(url);
    return respond(url);
  }) as unknown as typeof fetch;
  const result = checkHost("https://a.example", urls.map(link), {
    fetch: fakeFetch,
    sleep: async () => {},
    userAgent: "TOKEN-crawler/0.1",
    intervalMs: 1000,
  });
  return result.then((r) => ({ statuses: r.map((x) => x.status), requested }));
}

const networkError = (code: string) => Object.assign(new TypeError("fetch failed"), { cause: { code } });

describe("checkHost", () => {
  it("ドメインがなくなったサイトは、robots.txt の時点で失敗しても「切れている」にする", async () => {
    const { statuses, requested } = await run(["https://a.example/x"], () => {
      throw networkError("ENOTFOUND");
    });
    expect(statuses).toEqual(["broken"]);
    expect(requested).not.toContain("https://a.example/x");
  });

  it("robots.txt を取得できない一時的な通信エラーは「一時的かもしれない」にし、URL は開かない", async () => {
    const { statuses, requested } = await run(["https://a.example/x"], () => {
      throw networkError("ECONNRESET");
    });
    expect(statuses).toEqual(["warning"]);
    expect(requested).not.toContain("https://a.example/x");
  });

  it("robots.txt で禁止された URL は開かず、許可された URL だけを確かめる", async () => {
    const { statuses, requested } = await run(["https://a.example/no", "https://a.example/gone"], (url) =>
      url.endsWith("/robots.txt")
        ? new Response("User-agent: *\nDisallow: /no")
        : new Response("", { status: 404 }),
    );
    expect(statuses).toEqual(["skipped", "broken"]);
    expect(requested).not.toContain("https://a.example/no");
  });
});
