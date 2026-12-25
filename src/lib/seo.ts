// 検索エンジンと AI の検索に渡す情報（D-050）。構造化データ（JSON-LD、schema.org）と、ページの題名・説明文を組み立てる。
// 画面に出していないこと、登録のないことは書かない。未確認（confidence: "unverified"）の事実は、但し書きを付けられないので構造化データに入れない。
import { bladeAndMei, smithDisplayName, swordDisplayName, withKnownAs } from "./display-name";
import type { IsoDate } from "./date";
import { exhibitionCard, holderLine } from "./og/card";
import type { Exhibition, Smith, Source, Sword, Venue } from "./schema";
import { hasDesignationMark } from "./ui-format";
import { formatSession } from "./status-view";

export const SITE_NAME = "訪剣 −TOKEN−";
export const SITE_DESCRIPTION = "推しの刀が、いま・どこで・いつまで見られるか。号・銘・刀匠の名から探せます。";

export type JsonLd = Record<string, unknown>;

/** JSON-LD を script の中に書ける文字列にする。「</script>」で途中で閉じないように < を置き換える */
export function serializeJsonLd(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const abs = (path: string, site: URL): string => new URL(path, site).href;

// ---------- 題名（title） ----------

/**
 * 同じ名前のページ（「太刀 銘 正恒」など）の題名を区別する。
 * 重なっているものだけに、details の先頭から順に、区別がつくまで言葉を足す。
 */
export function distinctTitles(items: readonly { id: string; name: string; details: readonly (string | null | undefined)[] }[]): Map<string, string> {
  const out = new Map<string, string>();
  const byName = Map.groupBy(items, (i) => i.name);
  for (const [name, group] of byName) {
    if (group.length === 1) {
      out.set(group[0].id, name);
      continue;
    }
    const max = Math.max(...group.map((i) => i.details.length));
    let titles: string[] = [];
    for (let n = 1; n <= max; n++) {
      titles = group.map((i) => {
        const added = i.details.slice(0, n).filter(Boolean).join("・");
        return added ? `${name}（${added}）` : name;
      });
      if (new Set(titles).size === titles.length) break;
    }
    group.forEach((i, k) => out.set(i.id, titles[k] ?? name));
  }
  return out;
}

export function swordTitles(swords: readonly Sword[], smiths: readonly Smith[]): Map<string, string> {
  return distinctTitles(
    swords.map((s) => ({
      id: s.id,
      name: withKnownAs(swordDisplayName(s, smiths).heading, s.known_as),
      details: [
        holderLine(s.holder_text),
        hasDesignationMark(s.designation) ? s.designation : null,
        s.blade_length_cm ? `刃長${s.blade_length_cm}cm` : null,
        s.era,
      ],
    })),
  );
}

export function smithTitles(smiths: readonly Smith[]): Map<string, string> {
  return distinctTitles(
    smiths.map((s) => ({ id: s.id, name: smithDisplayName(s), details: [s.school ?? s.province, s.province, s.era, s.generation] })),
  );
}

// ---------- 説明文（meta description） ----------

export function swordDescription(sword: Sword, smiths: readonly Smith[]): string {
  const name = swordDisplayName(sword, smiths);
  const reading = sword.go && sword.go_reading ? `（${sword.go_reading}）` : "";
  const facts = [
    name.subtitle,
    hasDesignationMark(sword.designation) ? sword.designation : null,
    sword.era,
    sword.blade_length_cm ? `刃長${sword.blade_length_cm}cm` : null,
    holderLine(sword.holder_text),
  ].filter(Boolean);
  return `${name.heading}${reading}の展示情報。いま・どこで・いつまで見られるか。${facts.length > 0 ? `${facts.join("、")}。` : ""}${sword.confidence === "unverified" ? "一部の情報は要確認。" : ""}`;
}

export function smithDescription(smith: Smith): string {
  const facts = [smith.province, smith.school !== smith.name ? smith.school : null, smith.era].filter(Boolean);
  return `${smith.kind === "school" ? "流派" : "刀匠"} ${smith.name}（${smith.reading}）の作と、作が出品される展覧会。${facts.length > 0 ? `${facts.join("、")}。` : ""}`;
}

export function exhibitionDescription(ex: Exhibition, venue: Venue | undefined, swords: readonly Sword[]): string {
  const state = ex.status === "cancelled" ? "【中止】" : ex.status === "postponed" ? "【延期】" : "";
  const [place, list] = exhibitionCard(ex, venue, swords).lines;
  return `${state}${ex.title}の会期・展示期間・出品リスト。会場は${place ?? "未定"}、会期は${formatSession(ex.start_date, ex.end_date, ex.permanent)}。${list ? `${list}。` : ""}`;
}

// ---------- 構造化データ ----------

export type PageType = "WebPage" | "CollectionPage" | "AboutPage" | "ItemPage";

/** すべてのページに入れる、サイトとページの情報 */
export function pageGraph(opts: {
  site: URL;
  path: string;
  name: string;
  description: string;
  image: string;
  type: PageType;
  modified?: IsoDate;
  hasBreadcrumb: boolean;
  /** ページの主題。1つ目を mainEntity にする */
  entities: readonly JsonLd[];
}): JsonLd {
  const url = abs(opts.path, opts.site);
  const siteId = `${abs("/", opts.site)}#website`;
  const main = opts.entities[0]?.["@id"];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": siteId,
        url: abs("/", opts.site),
        name: SITE_NAME,
        alternateName: ["訪剣", "TOKEN"],
        description: SITE_DESCRIPTION,
        inLanguage: "ja",
      },
      {
        "@type": opts.type,
        "@id": `${url}#webpage`,
        url,
        name: opts.name,
        description: opts.description,
        inLanguage: "ja",
        isPartOf: { "@id": siteId },
        primaryImageOfPage: { "@type": "ImageObject", url: opts.image, width: 1200, height: 630 },
        ...(opts.modified && { dateModified: opts.modified }),
        ...(opts.hasBreadcrumb && { breadcrumb: { "@id": `${url}#breadcrumb` } }),
        ...(main ? { mainEntity: { "@id": main } } : {}),
      },
      ...opts.entities,
    ],
  };
}

/** 画面のパンくずと同じ内容 */
export function breadcrumbLd(trail: readonly { label: string; href?: string }[], path: string, site: URL): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${abs(path, site)}#breadcrumb`,
    itemListElement: trail.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      item: abs(c.href ?? path, site),
    })),
  };
}

export function venueLd(venue: Venue, site: URL): JsonLd {
  const url = abs(`/venues/${venue.id}`, site);
  return {
    "@type": "Place",
    "@id": `${url}#place`,
    name: venue.name,
    ...(venue.short_name !== venue.name && { alternateName: venue.short_name }),
    url,
    sameAs: venue.official_url,
    address: {
      "@type": "PostalAddress",
      addressCountry: "JP",
      addressRegion: venue.prefecture,
      addressLocality: venue.city,
      // 住所の登録は都道府県から始まるので、重なる部分を除く
      ...(venue.address && { streetAddress: venue.address.replace(venue.prefecture, "").replace(venue.city, "").trim() }),
    },
    geo: { "@type": "GeoCoordinates", latitude: venue.lat, longitude: venue.lng },
  };
}

const EVENT_STATUS = { cancelled: "EventCancelled", postponed: "EventPostponed" } as const;

/** 展覧会。未確認のもの、始まりの日を持たない常設展示、館の登録がないものは null */
export function exhibitionLd(ex: Exhibition, venue: Venue | undefined, swords: readonly Sword[], smiths: readonly Smith[], site: URL): JsonLd | null {
  if (ex.confidence === "unverified" || ex.permanent || !venue) return null;
  const url = abs(`/exhibitions/${ex.id}`, site);
  const works = [...new Set(ex.exhibits.map((e) => e.sword_id))]
    .map((id) => swords.find((s) => s.id === id))
    .filter((s) => s !== undefined);
  return {
    "@type": "ExhibitionEvent",
    "@id": `${url}#event`,
    name: ex.title,
    description: exhibitionDescription(ex, venue, swords),
    url,
    sameAs: ex.official_url,
    image: abs(`/og/exhibitions/${ex.id}.png`, site),
    startDate: ex.start_date,
    ...(ex.end_date && { endDate: ex.end_date }),
    eventStatus: `https://schema.org/${ex.status ? EVENT_STATUS[ex.status] : "EventScheduled"}`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: venueLd(venue, site),
    ...(works.length > 0 && {
      workFeatured: works.map((s) => ({
        "@type": "VisualArtwork",
        "@id": `${abs(`/swords/${s.id}`, site)}#sword`,
        name: swordDisplayName(s, smiths).heading,
        url: abs(`/swords/${s.id}`, site),
      })),
    }),
  };
}

export function swordLd(opts: {
  sword: Sword;
  smiths: readonly Smith[];
  events: readonly JsonLd[];
  /** サイトに置いた写真の URL と大きさ */
  photo: { url: string; width: number; height: number } | null;
  site: URL;
}): JsonLd {
  const { sword, smiths, events, photo, site } = opts;
  const url = abs(`/swords/${sword.id}`, site);
  const name = swordDisplayName(sword, smiths);
  const confirmed = sword.confidence === "confirmed";
  const alternate = [...new Set([sword.go || sword.formal_name ? bladeAndMei(sword) : null, sword.go_reading, ...sword.aliases])].filter((n): n is string => Boolean(n) && n !== name.heading);
  // 作者として書くのは、銘のある刀匠だけ。極め・伝は、作者と言い切れない
  const makers = sword.attributions
    .filter((a) => a.basis === "在銘")
    .map((a) => smiths.find((s) => s.id === a.smith_id))
    .filter((s) => s !== undefined)
    .filter((s) => s.kind !== "school");
  const size = [
    sword.blade_length_cm ? `刃長 ${sword.blade_length_cm}cm` : null,
    sword.sori_cm !== undefined ? `反り ${sword.sori_cm}cm` : null,
  ].filter(Boolean);
  return {
    "@type": "VisualArtwork",
    "@id": `${url}#sword`,
    name: name.heading,
    ...(alternate.length > 0 && { alternateName: alternate }),
    url,
    artform: sword.blade_type === "その他" ? "日本刀" : `日本刀（${sword.blade_type}）`,
    ...(confirmed && {
      description: swordDescription(sword, smiths),
      ...(makers.length > 0 && {
        creator: makers.map((s) => ({ "@type": "Person", "@id": `${abs(`/smiths/${s.id}`, site)}#smith`, name: s.name, url: abs(`/smiths/${s.id}`, site) })),
      }),
      ...(sword.era && { temporal: sword.era }),
      ...(size.length > 0 && { size: size.join("、") }),
      ...citationLd(sword.sources),
    }),
    ...(photo &&
      sword.image && {
        image: {
          "@type": "ImageObject",
          contentUrl: photo.url,
          url: photo.url,
          width: photo.width,
          height: photo.height,
          caption: `${name.heading}の刀身の全体`,
          creditText: `${sword.image.credit}${sword.image.edited ? "を加工して作成" : ""}`,
          license: sword.image.license_url,
          acquireLicensePage: sword.image.source_url,
        },
      }),
    ...(events.length > 0 && { subjectOf: events }),
  };
}

export function smithLd(smith: Smith, site: URL): JsonLd | null {
  // 流派は人ではなく、合う型もないので、ページの情報だけにする
  if (smith.kind === "school") return null;
  const url = abs(`/smiths/${smith.id}`, site);
  return {
    "@type": "Person",
    "@id": `${url}#smith`,
    name: smith.name,
    alternateName: [smith.reading, ...smith.aliases],
    url,
    jobTitle: "刀匠",
    ...(smith.confidence === "confirmed" && smith.description && { description: smith.description }),
  };
}

function citationLd(sources: readonly Source[]): JsonLd {
  const urls = [...new Set(sources.map((s) => s.url))];
  return urls.length > 0 ? { citation: urls } : {};
}

/** 一覧のページの並び */
export function itemListLd(items: readonly { name: string; path: string }[], path: string, site: URL): JsonLd {
  return {
    "@type": "ItemList",
    "@id": `${abs(path, site)}#list`,
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, url: abs(item.path, site) })),
  };
}

/** 用語と短い説明の組（刀の基礎知識） */
export function termSetLd(name: string, terms: readonly { name: string; text: string }[], path: string, site: URL): JsonLd {
  return {
    "@type": "DefinedTermSet",
    "@id": `${abs(path, site)}#terms`,
    name,
    hasDefinedTerm: terms.map((t) => ({ "@type": "DefinedTerm", name: t.name, description: t.text })),
  };
}
