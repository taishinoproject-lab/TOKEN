// 刀の基礎知識（/guide、D-038）の出典と、ほかのページから参照する見出しのID。
// 本文は src/pages/guide.astro。説明を直すときは、出典のページを確かめて GUIDE_CHECKED_AT も更新する。
import type { Sword } from "./schema";

/** 出典のページを最後に確認した日 */
export const GUIDE_CHECKED_AT = "2026-12-26";

export const GUIDE_SOURCES = {
  kyohakuPoints: {
    label: "京都国立博物館「鑑賞ポイント」",
    url: "https://www.kyohaku.go.jp/old/jp/special/pdf/2018_katana_intro_ja_0925.pdf",
  },
  kyohakuGuide: {
    label: "京都国立博物館「日本刀 鑑賞ポイント」",
    url: "https://www.kyohaku.go.jp/jp/learn/assets/guides/2025-2_sword_guide_ja.pdf",
  },
  osafuneParts: {
    label: "備前長船刀剣博物館「刀剣の各部の名称」",
    url: "https://www.city.setouchi.lg.jp/site/token/3029.html",
  },
  osafuneTypes: {
    label: "備前長船刀剣博物館「刀剣の種類」",
    url: "https://www.city.setouchi.lg.jp/site/token/1986.html",
  },
  toukenCharm: { label: "刀剣博物館「魅力」", url: "https://www.touken.or.jp/museum/sword/attraction.html" },
  toukenTypes: { label: "刀剣博物館「種類と作り」", url: "https://www.touken.or.jp/museum/sword/making.html" },
  toukenHistory: { label: "刀剣博物館「歴史」", url: "https://www.touken.or.jp/museum/sword/history.html" },
  toukenRanks: { label: "日本美術刀剣保存協会「鑑定・資料収集」", url: "https://www.touken.or.jp/about/jigyou/kantei.html" },
  tetsuMuseum: {
    label: "長野県公式観光サイト「鉄の展示館」学芸員の解説",
    url: "https://www.go-nagano.net/tradition-and-culture/id21438",
  },
  tnmHistory: {
    label: "東京国立博物館「刀剣鑑賞の歴史」",
    url: "https://www.tnm.jp/modules/r_free_page/index.php?id=1890&lang=ja",
  },
  bunkaIshida: { label: "文化遺産オンライン「石田正宗」", url: "https://online.bunka.go.jp/heritages/detail/507507" },
  bunkaKoryu: { label: "文化遺産オンライン「小龍景光」", url: "https://online.bunka.go.jp/heritages/detail/483462" },
  bunkaJoIzumi: { label: "文化遺産オンライン「城和泉正宗」", url: "https://online.bunka.go.jp/heritages/detail/545506" },
  bunkaNaginata: { label: "文化遺産オンライン「薙刀」", url: "https://online.bunka.go.jp/heritages/detail/502166" },
  bunkaDesignation: {
    label: "文化庁「有形文化財（美術工芸品）」",
    url: "https://www.bunka.go.jp/seisaku/bunkazai/shokai/yukei_bijutsukogei/",
  },
  bunkaJubi: {
    label: "文化庁「重要美術品の整理等について」",
    url: "https://www.bunka.go.jp/seisaku/bunkazai/hokoku/yukeibunkazai/seiri.html",
  },
  bunkaGyobutsu: {
    label: "文化庁広報誌「皇居三の丸尚蔵館 開館記念展」",
    url: "https://www.bunka.go.jp/prmagazine/rensai/bunkazai/bunkazai_115.html",
  },
  bunkaKyoKatana: {
    label: "文化庁広報誌「京のかたな」",
    url: "https://www.bunka.go.jp/prmagazine/rensai/bunkazai/bunkazai_052.html",
  },
  fukuokaKanemitsu: {
    label: "福岡市博物館「名刀展」",
    url: "https://museum.city.fukuoka.jp/archives/leaflet/081/index.html",
  },
  fukuokaYari: {
    label: "福岡市博物館「弓・鑓・鉄砲」",
    url: "https://museum.city.fukuoka.jp/archives/leaflet/228/index.html",
  },
  kanumaTerms: {
    label: "鹿沼市「刀剣用語解説」",
    url: "https://www.city.kanuma.tochigi.jp/0297/info-0000001795-4.html",
  },
  mieTerms: { label: "三重県「刀剣の用語解説」（PDF）", url: "https://www.bunka.pref.mie.lg.jp/common/content/001160796.pdf" },
  meihakuHamon: { label: "名古屋刀剣博物館「刀剣の刃文とは」", url: "https://www.meihaku.jp/sword-basic/hamon/" },
  meihakuJigane: { label: "名古屋刀剣博物館「刀剣の地鉄とは」", url: "https://www.meihaku.jp/sword-basic/jigane/" },
  meihakuBonji: { label: "名古屋刀剣博物館「刀身の梵字を読む（前編）」", url: "https://www.meihaku.jp/ginga-sword/ginga-bonzi/" },
  bunkaSukehiro: { label: "文化遺産オンライン「刀 銘 津田越前守助広」（濤瀾刃）", url: "https://online.bunka.go.jp/heritages/detail/436858" },
  colbaseKotetsu: { label: "ColBase「刀 銘 長曽祢虎徹入道興里」（数珠刃）", url: "https://colbase.nich.go.jp/collection_items/tnm/F-304?locale=ja" },
  bunkaMotoshige: { label: "文化遺産オンライン「刀」（元重。片落ち互の目）", url: "https://online.bunka.go.jp/heritages/detail/568422" },
  emuseumMitsutada: { label: "e国宝「刀 無銘光忠」（蛙子丁子、足・葉、金筋、映り）", url: "https://emuseum.nich.go.jp/detail?content_base_id=100462" },
  bunkaYoshimitsu: { label: "文化遺産オンライン「短刀 銘 吉光」（素剣、護摩箸）", url: "https://online.bunka.go.jp/heritages/detail/526294" },
  meihakuParts: { label: "名古屋刀剣博物館「刀剣の部位について」", url: "https://www.meihaku.jp/sword-basic/touken-parts/" },
  fukuokaTosogu: { label: "福岡市博物館「福岡藩士伝来・刀と槍の装具展」", url: "https://museum.city.fukuoka.jp/sp/exhibition/528/" },
  meihakuTosogu: { label: "名古屋刀剣博物館「刀装具の解説」", url: "https://www.meihaku.jp/sword-basic/tousougu/" },
  meihakuTosoWords: { label: "名古屋刀剣博物館「刀装」の用語", url: "https://www.meihaku.jp/sword-vocabulary/equipment/" },
  colbaseKoshirae: { label: "ColBase「沃懸地葵紋蒔絵螺鈿打刀」（太刀 銘 助真の拵）", url: "https://colbase.nich.go.jp/collection_items/tnm/F-19985-2?locale=ja" },
  gifuTerms: { label: "岐阜県「刀剣用語」", url: "https://www.pref.gifu.lg.jp/page/4048.html" },
} as const satisfies Record<string, { label: string; url: string }>;

export type GuideSourceKey = keyof typeof GUIDE_SOURCES;

/** 用語の説明の見出しのID。刀のページの「作品データ」からもリンクするので、変えない */
export const GUIDE_TERMS = {
  words: "term-words",
  tachi: "term-tachi",
  mei: "term-mei",
  attribution: "term-attribution",
  suriage: "term-suriage",
  go: "term-go",
  designation: "term-designation",
} as const;

export const guideHref = (term: keyof typeof GUIDE_TERMS): string => `/guide#${GUIDE_TERMS[term]}`;

/**
 * 本文で例に使う刀と、本文の説明が前提にしている内容。
 * データが直されて前提と合わなくなったら、テスト（guide.test.ts）で気づけるようにする。
 */
export const GUIDE_EXAMPLES = {
  "mikazuki-munechika": { go: "三日月宗近", blade_type: "太刀", mei: "三条", mei_kind: "銘", designation: "国宝" },
  "daihannya-nagamitsu": { go: "大般若長光", blade_type: "太刀", mei: "長光", mei_kind: "銘", designation: "国宝" },
  "sukezane-tachi-1": { go: null, blade_type: "太刀", mei: "助真", designation: "国宝" },
  "koryu-kagemitsu": { go: "小龍景光", blade_type: "太刀", mei: "備前国長船住景光／元亨二年五月日", mei_kind: "銘" },
  "ishida-masamune": { go: "石田正宗", mei_kind: "無銘", basis: "極め" },
  "jo-izumi-masamune": { go: "城和泉正宗", mei_kind: "金象嵌銘", basis: "極め", designation: "国宝" },
  "kii-kanemitsu": { go: "城井兼光", mei_kind: "無銘", basis: "伝" },
  "heshikiri-hasebe": { go: "圧切長谷部", blade_type: "刀" },
  "monoyoshi-sadamune": { go: "物吉貞宗", blade_type: "脇指" },
  "atsu-toshiro": { go: "厚藤四郎", blade_type: "短刀" },
  "mumei-ken-1": { go: null, blade_type: "剣", mei_kind: "無銘", designation: "国宝" },
  nihongo: { go: "日本号", blade_type: "槍" },
  "osafune-nagamitsu-naginata-1": { go: null, blade_type: "薙刀", designation: "国宝" },
} as const satisfies Record<string, Partial<Pick<Sword, "go" | "blade_type" | "mei" | "mei_kind" | "designation">> & { basis?: string }>;

export type GuideExampleId = keyof typeof GUIDE_EXAMPLES;
