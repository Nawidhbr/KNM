import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PREVIEWABLE, parsePreview } from "../src/config/site.ts";

// PREVIEW_LOCALES builds a prepared language for review only (never indexed, not in the sitemap). Only languages that
// are prepared and not live can be previewed, so a typo or a live language changes nothing.
describe("parsePreview", () => {
  it("accepts only a prepared language, in any case and with spaces", () => {
    for (const c of PREVIEWABLE) expect(parsePreview(` ${c.toUpperCase()} , ${c}`)).toEqual([c]);
  });
  it("ignores unknown, live or empty values", () => {
    expect(parsePreview(undefined)).toEqual([]);
    expect(parsePreview("")).toEqual([]);
    expect(parsePreview("nl,en,ar,fa-af,tr,ti,kmr,ckb,fa,so,es,fr,xx")).toEqual([]);
  });
});

// Every translated interface has the English keys and uses only their {placeholders}. Parts shown in Dutch on those pages
// (UNTRANSLATED: the pages for organisations, the accessibility statement and the staff part) are left out on purpose.
const flat = (d, p = "") =>
  Object.entries(d).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${p}${k}.`) : [[`${p}${k}`, String(v)]]));
const read = (c) => Object.fromEntries(flat(JSON.parse(readFileSync(`src/i18n/${c}.json`, "utf8"))));
const en = read("en");
const untranslated = /^(orgPrivacy\.|a11y\.|sheet\.|staff\.)/;
const codes = readdirSync("src/i18n").filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).filter((c) => !["nl", "en"].includes(c));

describe.each(codes)("the %s interface", (code) => {
  const d = read(code);
  it("has every key of the English one, and no others", () => {
    expect(Object.keys(en).filter((k) => !(k in d) && !untranslated.test(k))).toEqual([]);
    // A list may be longer in one language (the Dari about page has a paragraph on the Dari translation).
    const list = (k) => k.replace(/\.\d+$/, "");
    const enLists = new Set(Object.keys(en).map(list));
    expect(Object.keys(d).filter((k) => !(k in en) && !enLists.has(list(k)))).toEqual([]);
  });
  it("uses no {placeholder} the English one lacks", () => {
    // A translation may leave one out (the Dari lesson titles say "in Dari" instead of the theme), never invent one.
    const ph = (s) => s.match(/\{\w+\}/g) ?? [];
    expect(Object.keys(d).filter((k) => k in en && ph(d[k]).some((p) => !ph(en[k]).includes(p)))).toEqual([]);
  });
});
