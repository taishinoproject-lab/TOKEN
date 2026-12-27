// 地方と都道府県での絞り込み。地図の館の一覧（D-077）と、展覧会の一覧（D-078）で使う。
import { findPrefecture, PREFECTURES, REGIONS, type Prefecture, type Region } from "./regions";

/** 選んでいる場所。値は regions.ts の slug。都道府県だけを選ぶことはなく、必ず地方と組にする */
export interface AreaFilter {
  region?: string;
  prefecture?: string;
}

export interface AreaOption {
  region: Region;
  count: number;
  prefectures: { prefecture: Prefecture; count: number }[];
}

/** 選べる地方と都道府県を、件数を添えて北から順に並べる。引数は、1件ごとの都道府県名。0件の所は返さない */
export function areaOptions(prefectureNames: readonly string[]): AreaOption[] {
  return REGIONS.map((region) => {
    const prefectures = PREFECTURES.filter((p) => p.region === region.slug)
      .map((prefecture) => ({ prefecture, count: prefectureNames.filter((name) => name === prefecture.name).length }))
      .filter((p) => p.count > 0);
    return { region, prefectures, count: prefectures.reduce((n, p) => n + p.count, 0) };
  }).filter((o) => o.count > 0);
}

/** 会期が終わって0件になった所が URL に残っていたら、選んでいないものとして扱う */
export function availableArea(options: readonly AreaOption[], filter: AreaFilter): AreaFilter {
  const option = options.find((o) => o.region.slug === filter.region);
  if (!option) return {};
  const prefecture = option.prefectures.find((p) => p.prefecture.slug === filter.prefecture)?.prefecture;
  return { region: option.region.slug, ...(prefecture ? { prefecture: prefecture.slug } : {}) };
}

export function inArea(prefectureName: string | undefined, filter: AreaFilter): boolean {
  if (!filter.region) return true;
  const prefecture = prefectureName === undefined ? undefined : findPrefecture(prefectureName);
  return prefecture?.region === filter.region && (!filter.prefecture || prefecture.slug === filter.prefecture);
}

/** URL の「?pref=nagano」「?area=chubu」を読む。知らない値は無視する */
export function parseAreaFilter(search: string): AreaFilter {
  const params = new URLSearchParams(search);
  const prefecture = PREFECTURES.find((p) => p.slug === params.get("pref"));
  if (prefecture) return { region: prefecture.region, prefecture: prefecture.slug };
  const region = REGIONS.find((r) => r.slug === params.get("area"));
  return region ? { region: region.slug } : {};
}

/** 絞り込みを URL に書く。都道府県が決まれば地方も決まるので、どちらか1つだけを書く。ほかの項目は変えない */
export function areaFilterSearch(filter: AreaFilter, currentSearch: string): string {
  const params = new URLSearchParams(currentSearch);
  params.delete("area");
  params.delete("pref");
  if (filter.prefecture) params.set("pref", filter.prefecture);
  else if (filter.region) params.set("area", filter.region);
  const text = params.toString();
  return text ? `?${text}` : "";
}
