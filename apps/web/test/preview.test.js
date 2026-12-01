import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePreview } from "../src/config/site.ts";

// PREVIEW_LOCALES builds a prepared language for review only (never indexed, not in the sitemap). Only languages that
// are prepared and not live can be previewed, so a typo or a live language changes nothing.
describe("parsePreview", () => {
  it("accepts a prepared language, in any case and with spaces", () => {
    expect(parsePreview("ti")).toEqual(["ti"]);
    expect(parsePreview(" TI , ti")).toEqual(["ti"]);
  });
  it("ignores unknown, live or empty values", () => {
    expect(parsePreview(undefined)).toEqual([]);
    expect(parsePreview("")).toEqual([]);
    expect(parsePreview("nl,en,ar,fa-af,xx")).toEqual([]);
  });
});

describe("the Tigrinya interface", () => {
  const flat = (d, p = "") =>
    Object.entries(d).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${p}${k}.`) : [[`${p}${k}`, String(v)]]));
  const en = Object.fromEntries(flat(JSON.parse(readFileSync("src/i18n/en.json", "utf8"))));
  const ti = Object.fromEntries(flat(JSON.parse(readFileSync("src/i18n/ti.json", "utf8"))));
  // Parts shown in Dutch on Tigrinya pages (UNTRANSLATED: their search titles, the pages for organisations and the
  // accessibility statement) are left out on purpose.
  const untranslated = /^(seo\.\/(topics|news|glossary)\/|orgPrivacy\.|a11y\.|sheet\.|staff\.)/;

  it("has every key of the English one, and no others", () => {
    expect(existsSync("src/i18n/ti.json")).toBe(true);
    expect(Object.keys(en).filter((k) => !(k in ti) && !untranslated.test(k))).toEqual([]);
    expect(Object.keys(ti).filter((k) => !(k in en))).toEqual([]);
  });
  it("keeps every {placeholder}", () => {
    const ph = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    expect(Object.keys(ti).filter((k) => ph(ti[k]) !== ph(en[k]))).toEqual([]);
  });
});
