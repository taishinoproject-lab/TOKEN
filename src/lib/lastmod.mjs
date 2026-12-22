// サイトマップの lastmod。登録した情報を最後に確かめた日を、データから取る。分からないページは undefined（書かない）。
// astro.config.mjs から読むため、TypeScript ではなく .mjs にしている。
import { readFileSync } from "node:fs";

/** @param {string} name */
const read = (name) => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
/** @param {(string | undefined)[]} dates */
const latest = (dates) => dates.filter((d) => d !== undefined).sort().at(-1);
/** @param {{ retrieved_at: string }[]} sources */
const checked = (sources) => sources.map((s) => s.retrieved_at);

/** @type {Map<string, string | undefined> | null} */
let cache = null;

function build() {
  const map = new Map();
  const exhibitions = read("exhibitions");
  for (const s of read("swords")) {
    const shown = exhibitions.filter((/** @type {any} */ ex) => ex.exhibits.some((/** @type {any} */ e) => e.sword_id === s.id));
    map.set(`/swords/${s.id}`, latest([...checked(s.sources), ...shown.map((/** @type {any} */ ex) => ex.verified_at)]));
  }
  for (const s of read("smiths")) map.set(`/smiths/${s.id}`, latest(checked(s.sources)));
  for (const v of read("venues")) map.set(`/venues/${v.id}`, v.verified_at);
  for (const ex of exhibitions) map.set(`/exhibitions/${ex.id}`, ex.verified_at);
  const newest = latest(exhibitions.map((/** @type {any} */ ex) => ex.verified_at));
  for (const path of ["/", "/exhibitions", "/map", "/news"]) map.set(path, newest);
  return map;
}

/** @param {string} pathname */
export function lastmodOf(pathname) {
  cache ??= build();
  return cache.get(pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname);
}
