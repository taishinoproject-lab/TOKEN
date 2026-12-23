// フッターに置く、外部のフォームなどへのリンク。
// URL はオーナーが決めて入れる。null の間は、画面に何も出さない（押せない項目を見せないため。D-057）。
// 例: url: "https://forms.gle/xxxxxxxx"

export interface FooterLink {
  label: string;
  url: string | null;
}

export const footerLinks: readonly FooterLink[] = [
  // 展示情報の提供・誤りの報告の受付先（Google フォーム）
  {
    label: "展示情報の提供・誤りの報告",
    url: "https://docs.google.com/forms/d/e/1FAIpQLSeHQmBhJWTY5kSchtXlZmOX8IhOnqSQVbrJ5kT7GqGh-jWs9g/viewform",
  },
  // 運営の応援の受付先
  { label: "運営を応援したい方へ", url: null },
];

/** 画面に出すリンク。URL が決まっているものだけ */
export const openLinks = (links: readonly FooterLink[]) =>
  links.flatMap(({ label, url }) => (url ? [{ label, url }] : []));
