// 端末の種類の見分け。案内の出し分けにだけ使う（機能の制限には使わない）。
export type Platform = "android" | "ios" | "other";

export function detectPlatform(userAgent: string, maxTouchPoints = 0): Platform {
  if (/Android/i.test(userAgent)) return "android";
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  // iPad の Safari は、既定で Mac と同じ名前を名乗る
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return "ios";
  return "other";
}

/** Android では開けないもの（webcal: のリンクなど）を隠し、代わりの文字を出す。 */
export function hideOnAndroid(): void {
  if (detectPlatform(navigator.userAgent, navigator.maxTouchPoints) !== "android") return;
  for (const el of document.querySelectorAll<HTMLElement>("[data-hide-android]")) el.hidden = true;
  for (const el of document.querySelectorAll<HTMLElement>("[data-show-android]")) el.hidden = false;
}
