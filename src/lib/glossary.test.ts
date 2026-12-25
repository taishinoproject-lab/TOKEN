import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import swords from "../../data/swords.json";
import { GLOSSARY, GLOSSARY_GROUPS } from "./glossary";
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
    const expected = GLOSSARY.filter((t) => t.photo || t.figure).map((t) => `${t.id}.jpg`);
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

  it("例の刀は、見どころでその用語に触れている", () => {
    for (const term of GLOSSARY) {
      if (!term.example || term.id === "juka-choji") continue; // 重花丁子は、出典の解説にある言葉で、見どころでは言い換えている
      const sword = swords.find((s) => s.id === term.example);
      expect((sword?.highlights ?? []).map((h) => h.text).join(), term.id).toContain(term.name);
    }
  });
});
