// 1つのホストの URL を、間隔を空けて順に確かめる（D-029）。
// ネットワークと待ち時間を引数で差し替えられるようにして、単体テストでは接続せずに動かす。
import { isAllowed, policyFromResponse, type RobotsPolicy } from "../crawl/robots.ts";
import { classify, type CheckOutcome, type CollectedLink, type LinkResult } from "./links-lib.ts";

const TIMEOUT_MS = 30_000;
const RETRY_DELAY_MS = 10_000;

export interface CheckOptions {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  userAgent: string;
  intervalMs: number;
}

function errorText(e: unknown): string {
  const err = e as { name?: string; message?: string; cause?: { code?: string } };
  if (err?.name === "TimeoutError" || err?.name === "AbortError") return "timeout";
  return err?.cause?.code ?? err?.message ?? String(e);
}

export async function checkHost(origin: string, group: CollectedLink[], options: CheckOptions): Promise<LinkResult[]> {
  const { sleep, userAgent, intervalMs } = options;
  const request = (url: string) =>
    options.fetch(url, {
      headers: { "User-Agent": userAgent, "Accept-Language": "ja" },
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

  const readRobots = async (): Promise<{ policy: RobotsPolicy } | { error: string }> => {
    try {
      const res = await request(`${origin}/robots.txt`);
      return { policy: policyFromResponse(res.status, await res.text(), userAgent) };
    } catch (e) {
      return { error: errorText(e) };
    }
  };
  let robots = await readRobots();
  if ("error" in robots) {
    await sleep(RETRY_DELAY_MS);
    robots = await readRobots();
  }
  if ("error" in robots) {
    // サイトにつながらない。robots.txt を確かめられないので URL は開かず、つながらない理由だけを結果にする
    // （「robots.txt で禁止」とは区別する。ドメインがなくなったサイトを見落とさないため）
    const outcome: CheckOutcome = { error: robots.error };
    return group.map((link) => ({ ...link, outcome, status: classify(outcome) }));
  }

  const { policy } = robots;
  const interval = Math.max(intervalMs, (policy.crawlDelaySeconds ?? 0) * 1000);
  const open = async (url: string): Promise<CheckOutcome> => {
    try {
      const res = await request(url);
      // 本文は使わないので読み捨てる
      await res.body?.cancel().catch(() => {});
      return { status: res.status };
    } catch (e) {
      return { error: errorText(e) };
    }
  };

  const out: LinkResult[] = [];
  for (const link of group) {
    const { pathname, search } = new URL(link.url);
    let outcome: CheckOutcome;
    if (!isAllowed(policy, pathname + search)) {
      outcome = { disallowed: true };
    } else {
      await sleep(interval);
      outcome = await open(link.url);
      // 一時的な失敗（5xx・429・タイムアウト・通信エラー）は、少し待って1回だけ試し直す
      if (classify(outcome) === "warning") {
        await sleep(Math.max(RETRY_DELAY_MS, interval));
        outcome = await open(link.url);
      }
    }
    out.push({ ...link, outcome, status: classify(outcome) });
  }
  return out;
}
