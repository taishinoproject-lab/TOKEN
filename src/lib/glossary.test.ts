import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import swords from "../../data/swords.json";
import { GLOSSARY, GLOSSARY_GROUPS, glossaryHref, splitTerms } from "./glossary";
import { GUIDE_SOURCES } from "./guide";

const images = new URL("../assets/glossary/", import.meta.url);

describe("用語集（D-073）", () => {
  it("ID・名前・リンクを付ける言葉に、重なりがない", () => {
    for (const list of [GLOSSARY.map((t) => t.id), GLOSSARY.map((t) => t.name), GLOSSARY.flatMap((t) => t.match)]) {
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it("出典のキーは、すべて登録されている", () => {
    for (const group of GLOSSARY_GROUPS) for (const key of group.sources) expect(Object.keys(GUIDE_SOURCES), group.id).toContain(key);
  });

  it("画像は、写真か略図のある用語の分だけがそろっている（npm run glossary）", () => {
    const expected = GLOSSARY.filter((t) => t.photo || t.outside || t.figure).map((t) => `${t.id}.jpg`);
    for (const file of expected) expect(existsSync(new URL(file, images)), file).toBe(true);
    expect(readdirSync(images).sort()).toEqual(expected.sort());
  });

  it("写真は、ColBase の写真を登録してある刀から切り出す（D-047）", () => {
    for (const term of GLOSSARY) {
      if (!term.photo) continue;
      const image = swords.find((s) => s.id === term.photo!.sword_id)?.image;
      expect(image, term.id).toBeDefined();
      expect(image!.credit, term.id).toContain("ColBase");
    }
  });

  it("登録していない刀の写真は、公式の作品ページの URL を持つ（D-076）", () => {
    const hosts = { colbase: "colbase.nich.go.jp", "public-domain": "www.metmuseum.org" };
    for (const { id, outside } of GLOSSARY) if (outside) expect(new URL(outside.url).hostname, id).toBe(hosts[outside.license]);
  });

  it("例の刀は、見どころでその用語に触れている", () => {
    for (const term of GLOSSARY) {
      if (!term.example || term.id === "juka-choji") continue; // 重花丁子は、出典の解説にある言葉で、見どころでは言い換えている
      const sword = swords.find((s) => s.id === term.example);
      expect((sword?.highlights ?? []).map((h) => h.text).join(), term.id).toContain(term.name);
    }
  });
});

describe("見どころの用語のリンク（D-074）", () => {
  const terms = (text: string, linked = new Set<string>()) => splitTerms(text, linked).filter((p) => p.termId).map((p) => `${p.text}→${p.termId}`);

  it("文を分けても、つなげば元の文に戻る", () => {
    for (const sword of swords) {
      const linked = new Set<string>();
      for (const h of sword.highlights ?? []) expect(splitTerms(h.text, linked).map((p) => p.text).join(""), sword.id).toBe(h.text);
    }
  });

  it("膝丸の見どころは、丁子・互の目・板目・映りがリンクになる", () => {
    const text = swords.find((s) => s.id === "hizamaru")!.highlights!.map((h) => h.text).join("");
    expect(terms(text)).toEqual(["丁子→choji", "互の目→gunome", "板目→itame", "映り→utsuri"]);
  });

  it("長い言葉を先に拾い、同じ用語は1回だけリンクにする", () => {
    expect(terms("「片落ち互の目」が並ぶ。")).toEqual(["片落ち互の目→kataochi-gunome"]);
    expect(terms("蛙子丁子や、袋のような形の丁子。丁子が続く。")).toEqual(["蛙子丁子→kawazuko-choji", "丁子→choji"]);
    const linked = new Set<string>();
    expect(terms("沸がつく。", linked)).toEqual(["沸→nie"]);
    expect(terms("沸の粒。", linked)).toEqual([]);
  });

  it("足・葉は、刃文の用語として書いた所だけを拾う", () => {
    expect(terms("線や点のような模様（足・葉）が入る。")).toEqual(["足→ashi", "葉→yo"]);
    expect(terms("細い筋（足）が長くのびる。")).toEqual(["足→ashi"]);
    expect(terms("のちの時代に足されたもの。三つ葉葵の透かし彫り。笹の葉のような形。")).toEqual([]);
  });

  it("蒔絵の梨子地は、地鉄の肌の説明へつながない", () => {
    expect(terms("金粉をまいた梨子地に、桐の紋。")).toEqual([]);
  });

  it("リンク先は、用語集にある場所", () => {
    expect(glossaryHref("choji")).toBe("/guide#word-choji");
  });
});
