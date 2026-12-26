import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// The root "/" sends a first visit to the language of the phone (Accept-Language), else Dutch (vercel.json). Vercel
// takes the first rule that matches, so the order matters: Dari before Farsi, Sorani before Kurmanji, Dutch last.
const { redirects } = JSON.parse(readFileSync(new URL("../../../vercel.json", import.meta.url), "utf8"));
const root = redirects.filter((r) => r.source === "/");
const go = (accept) => {
  for (const r of root) {
    const h = r.has?.find((x) => x.type === "header" && x.key === "accept-language");
    if (!h) return r.destination;
    const m = h.value.match(/^\(\?i\)(.*)$/s);
    if (accept != null && new RegExp(m ? m[1] : h.value, m ? "i" : "").test(accept)) return r.destination;
  }
};

describe("first visit by the phone's language", () => {
  it.each([
    ["fa-AF,fa;q=0.9", "/fa-af/"], ["prs", "/fa-af/"], ["fa-IR,fa;q=0.9,en;q=0.8", "/fa/"], ["ar-SY,ar;q=0.9", "/ar/"],
    ["tr-TR", "/tr/"], ["ti-ER,ti;q=0.9", "/ti/"], ["ckb-IQ", "/ckb/"], ["ku-TR", "/kmr/"], ["so-SO", "/so/"],
    ["es-ES,es;q=0.9", "/es/"], ["fr-FR", "/fr/"], ["en-GB,en;q=0.9", "/en/"],
    ["nl-NL,nl;q=0.9,en;q=0.8", "/nl/"], ["de-DE,en;q=0.5", "/nl/"], [undefined, "/nl/"], ["frisian", "/nl/"],
  ])("%s → %s", (accept, to) => expect(go(accept)).toBe(to));

  it("ends with Dutch for everyone else", () => {
    expect(root.at(-1)).toMatchObject({ source: "/", destination: "/nl/" });
    expect(root.at(-1).has).toBeUndefined();
  });
});
