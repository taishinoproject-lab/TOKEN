// Gemini API の呼び出し（D-027）。SDK は使わず、fetch だけで REST を呼ぶ。
// 仕様の出典（2026-12-20 確認）:
//   https://ai.google.dev/gemini-api/docs/generate-content/structured-output（エンドポイント、responseFormat）
//   https://aistudio.google.com/docs/pricing（無料枠のあるモデル）、https://aistudio.google.com/docs/deprecations（廃止予定）
import { RESPONSE_JSON_SCHEMA } from "./extract-lib.ts";

/**
 * 使うモデル。廃止されたら、ここか、GitHub の Settings → Secrets and variables → Actions → Variables の GEMINI_MODEL を変える。
 * 無料枠のあるモデルの一覧は https://aistudio.google.com/docs/pricing
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export interface GeminiLimits {
  /** 1回の実行での API 呼び出しの上限（再試行を含む） */
  maxCalls: number;
  /** 呼び出しの間隔（ミリ秒）。無料枠の1分あたりの上限は公式の文書に数値がないため、余裕をとる */
  intervalMs: number;
  /** 429・5xx・通信エラーのときの再試行の前に空ける時間。要素の数が再試行の回数になる */
  retryDelaysMs: number[];
  timeoutMs: number;
  /** この時間を過ぎたら、新しい呼び出しをしない */
  maxRuntimeMs: number;
}

export const DEFAULT_LIMITS: GeminiLimits = {
  maxCalls: 30,
  intervalMs: 10_000,
  retryDelaysMs: [20_000, 60_000],
  timeoutMs: 120_000,
  maxRuntimeMs: 15 * 60_000,
};
const MAX_RETRY_AFTER_MS = 120_000;

export interface GeminiDeps {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  log: (message: string) => void;
}

/** stop が true なら、以降のページも同じ理由で失敗するため、残りの呼び出しをやめる */
export class GeminiError extends Error {
  constructor(
    message: string,
    readonly stop: boolean,
  ) {
    super(message);
  }
}

function messageForStatus(status: number, model: string): string {
  if (status === 429) return "Gemini API の利用上限に達した（HTTP 429）";
  if (status === 404) return `モデル「${model}」が見つからない（HTTP 404。廃止された可能性がある。GEMINI_MODEL を変える）`;
  if (status === 400) return "Gemini API がリクエストを受け付けなかった（HTTP 400。APIキーの誤りか、API の仕様変更の可能性がある）";
  if (status === 401 || status === 403) return `APIキーが無効か、権限がない（HTTP ${status}）`;
  return `Gemini API のエラー（HTTP ${status}）`;
}

interface GenerateContentResponse {
  candidates?: { content?: { parts?: { text?: unknown; thought?: unknown }[] }; finishReason?: unknown }[];
}

/** 応答から本文の文字列を取り出す。途中で切れた応答は使わない */
export function responseText(body: unknown): string {
  const candidate = (body as GenerateContentResponse | null)?.candidates?.[0];
  if (!candidate) throw new GeminiError("AI の応答が空だった", false);
  if (candidate.finishReason !== undefined && candidate.finishReason !== "STOP") {
    throw new GeminiError("AI の応答が途中で終わった", false);
  }
  const parts = Array.isArray(candidate.content?.parts) ? candidate.content.parts : [];
  const text = parts.map((p) => (typeof p.text === "string" && p.thought !== true ? p.text : "")).join("");
  if (!text.trim()) throw new GeminiError("AI の応答が空だった", false);
  return text;
}

export class GeminiClient {
  calls = 0;
  /** エラーの表示やログに出ないよう、外から読めない項目にする */
  readonly #apiKey: string;
  private lastCall: number | undefined;
  private readonly startedAt: number;

  constructor(
    readonly model: string,
    apiKey: string,
    private readonly deps: GeminiDeps,
    private readonly limits: GeminiLimits = DEFAULT_LIMITS,
  ) {
    this.#apiKey = apiKey;
    this.startedAt = deps.now();
  }

  async generate(prompt: string): Promise<string> {
    for (let attempt = 0; ; attempt++) {
      const retryDelay: number | undefined = this.limits.retryDelaysMs[attempt];
      const res = await this.callOnce(prompt);
      if (res?.ok) {
        let body: unknown;
        try {
          body = await res.json();
        } catch {
          throw new GeminiError("Gemini API の応答を読めなかった", false);
        }
        return responseText(body);
      }
      const retryable = res === undefined || res.status === 429 || res.status >= 500;
      if (!retryable || retryDelay === undefined) {
        // 応答の本文や例外の文は、秘密の値を含む可能性があるため表示しない（番号だけを使う）
        if (res === undefined) throw new GeminiError("Gemini API に接続できなかった（通信エラーまたは時間切れ）", false);
        throw new GeminiError(messageForStatus(res.status, this.model), res.status < 500);
      }
      const retryAfter = Number(res?.headers.get("retry-after"));
      const wait = Math.max(retryDelay, Number.isFinite(retryAfter) ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS) : 0);
      this.deps.log(`  ${res ? `HTTP ${res.status}` : "通信エラー"} のため、${Math.round(wait / 1000)}秒後にやり直します`);
      await this.deps.sleep(wait);
    }
  }

  /** 1回だけ呼ぶ。通信エラーと時間切れは undefined */
  private async callOnce(prompt: string): Promise<Response | undefined> {
    const { maxCalls, intervalMs, timeoutMs, maxRuntimeMs } = this.limits;
    if (this.calls >= maxCalls) throw new GeminiError(`1回の実行での呼び出しの上限（${maxCalls}回）に達した`, true);
    if (this.deps.now() - this.startedAt > maxRuntimeMs) throw new GeminiError("抽出の制限時間に達した", true);
    if (this.lastCall !== undefined) {
      const elapsed = this.deps.now() - this.lastCall;
      if (elapsed < intervalMs) await this.deps.sleep(intervalMs - elapsed);
    }
    this.calls++;
    this.lastCall = this.deps.now();
    try {
      return await this.deps.fetch(`${API_BASE}/${encodeURIComponent(this.model)}:generateContent`, {
        method: "POST",
        // キーは URL に入れず、ヘッダーだけで送る
        headers: { "Content-Type": "application/json", "x-goog-api-key": this.#apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseFormat: { text: { mimeType: "APPLICATION_JSON", schema: RESPONSE_JSON_SCHEMA } } },
        }),
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return undefined;
    }
  }
}
