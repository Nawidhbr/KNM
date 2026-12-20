#!/usr/bin/env node
/**
 * The QR code and A4 poster of a location with a licence (api/_licences.js).
 *
 *   ACCESS_SECRET=… npm run licence -- <id> [--site https://www.nederlands.app] [--langs nl,en,fa-af,ar,tr,ti,kmr,ckb,fa,so,es,fr]
 *
 * ACCESS_SECRET must be the one in Vercel (Production), or the code will not be accepted. Writes to
 * out/licences/<id>/: link.txt (the address the QR code opens), qr.svg and qr.png (for a slide or a flyer),
 * poster.html and poster.pdf (A4, to print and hang up). The poster's texts come from `poster` in the interface
 * dictionaries (apps/web/src/i18n/<code>.json); list a language in --langs only once it has pages (LIVE_LOCALES).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import QRCode from "qrcode";
import { chromium } from "playwright";
import { licenceCode, licenceAccess } from "../api/_licence.js";
import { LICENCES } from "../api/_licences.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const id = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const site = opt("site", process.env.SITE_URL || "https://www.nederlands.app").replace(/\/+$/, "");
// The poster's languages: Dutch first and largest, then the others in columns (two rows when there are more than four, three when more than eight).
const langs = opt("langs", "nl,en,fa-af,ar,tr,ti,kmr,ckb,fa,so,es,fr").split(",").map((s) => s.trim()).filter(Boolean);

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
if (!id) fail("Usage: ACCESS_SECRET=… npm run licence -- <id>   (ids: " + LICENCES.map((l) => l.id).join(", ") + ")");
const entry = LICENCES.find((l) => l.id === id);
if (!entry) fail(`No licence "${id}" in api/_licences.js. Add the location there first.`);
const secret = process.env.ACCESS_SECRET;
if (!secret) fail("Set ACCESS_SECRET (the same value as in Vercel, Production).");
const now = licenceAccess(id, LICENCES, Date.now());
if (!now.ok) console.warn(`Note: the licence of ${id} is ${now.status} today (from ${entry.from} to ${entry.until}).`);

const code = licenceCode(id, secret);
const link = `${site}/nl/start/?l=${code}`;
const host = new URL(site).host.replace(/^www\./, "");
const out = join(root, "out", "licences", id);
mkdirSync(out, { recursive: true });

const dict = Object.fromEntries(langs.map((c) => [c, JSON.parse(readFileSync(join(root, "apps/web/src/i18n", `${c}.json`), "utf8"))]));
for (const c of langs) if (!dict[c].poster) fail(`apps/web/src/i18n/${c}.json has no "poster" texts.`);
const RTL = new Set(["ar", "fa-af", "ckb", "fa"]);
const LANG = { "fa-af": "fa-AF" };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fill = (s) => esc(s).replaceAll("{name}", `<b>${esc(entry.name)}</b>`);

const qrSvg = await QRCode.toString(link, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#0e0e0e", light: "#ffffff" } });
writeFileSync(join(out, "qr.svg"), qrSvg);
await QRCode.toFile(join(out, "qr.png"), link, { errorCorrectionLevel: "M", margin: 2, width: 1200 });
writeFileSync(join(out, "link.txt"), `${link}\n`);

const font = (pkg, file) => pathToFileURL(join(root, "node_modules/@fontsource", pkg, "files", file)).href;
const logo = readFileSync(join(root, "apps/web/public/favicon.svg"), "utf8");
const [first, ...rest] = langs;
const P = dict[first].poster;
const col = (c) => {
  const p = dict[c].poster;
  return `<section class="col" lang="${LANG[c] ?? c}" dir="${RTL.has(c) ? "rtl" : "ltr"}">
    <h2>${esc(p.title)}</h2><p>${esc(p.lead)}</p><p class="scan">${esc(p.scan)}</p></section>`;
};

const html = `<!doctype html>
<html lang="${LANG[first] ?? first}">
<head>
<meta charset="utf-8">
<title>${esc(entry.name)} – ${esc(P.title)}</title>
<style>
@font-face { font-family: "Inter Tight"; font-weight: 800; src: url(${font("inter-tight", "inter-tight-latin-800-normal.woff2")}); }
@font-face { font-family: "Inter Tight"; font-weight: 800; src: url(${font("inter-tight", "inter-tight-latin-ext-800-normal.woff2")}); unicode-range: U+0100-024F, U+1E00-1EFF; }
@font-face { font-family: "Atkinson Hyperlegible"; font-weight: 400; src: url(${font("atkinson-hyperlegible", "atkinson-hyperlegible-latin-400-normal.woff2")}); }
@font-face { font-family: "Atkinson Hyperlegible"; font-weight: 700; src: url(${font("atkinson-hyperlegible", "atkinson-hyperlegible-latin-700-normal.woff2")}); }
@font-face { font-family: "Vazirmatn"; font-weight: 400; src: url(${font("vazirmatn", "vazirmatn-arabic-400-normal.woff2")}); unicode-range: U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F; }
@font-face { font-family: "Vazirmatn"; font-weight: 700; src: url(${font("vazirmatn", "vazirmatn-arabic-700-normal.woff2")}); unicode-range: U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F; }
@font-face { font-family: "Noto Sans Ethiopic"; font-weight: 400; src: url(${font("noto-sans-ethiopic", "noto-sans-ethiopic-ethiopic-400-normal.woff2")}); unicode-range: U+1200-139F, U+2D80-2DDF, U+AB00-AB2F; }
@font-face { font-family: "Noto Sans Ethiopic"; font-weight: 700; src: url(${font("noto-sans-ethiopic", "noto-sans-ethiopic-ethiopic-700-normal.woff2")}); unicode-range: U+1200-139F, U+2D80-2DDF, U+AB00-AB2F; }
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { width: 210mm; height: 297mm; padding: 14mm 15mm 12mm; display: flex; flex-direction: column; color: #0e0e0e; background: #fff;
  font-family: "Atkinson Hyperlegible", "Vazirmatn", "Noto Sans Ethiopic", sans-serif; font-size: 11.5pt; line-height: 1.4; }
.band { height: 4mm; margin: -14mm -15mm 10mm; background: linear-gradient(90deg, #ae1c28 0 6%, #0e0e0e 6% calc(6% + 1mm), #fff calc(6% + 1mm) 78%, #0e0e0e 78% calc(78% + 1mm), #21468b calc(78% + 1mm) 92%, #ff7a00 92%);
  border-block: 0.6mm solid #0e0e0e; }
.brand { display: flex; align-items: center; gap: 4mm; font: 800 20pt "Inter Tight", sans-serif; margin-bottom: 6mm; }
.brand svg { width: 13mm; height: 13mm; }
h1 { font: 800 31pt/1.05 "Inter Tight", "Vazirmatn", "Noto Sans Ethiopic", sans-serif; margin: 0 0 3mm; letter-spacing: -0.01em; }
.lead { font-size: 15pt; margin: 0 0 6mm; }
.qr { display: flex; gap: 8mm; align-items: center; border: 0.8mm solid #0e0e0e; padding: 6mm; margin-bottom: 7mm; }
.qr svg { width: 92mm; height: 92mm; flex: none; }
.qr .how { font: 800 17pt/1.2 "Inter Tight", sans-serif; }
.qr .how .arrow { display: inline-block; background: #ff7a00; padding: 1mm 3mm; margin-bottom: 4mm; }
.qr .place { font-size: 13pt; margin-top: 5mm; }
.qr .url { font-size: 10pt; color: #555; margin-top: 2mm; word-break: break-all; }
.cols { display: grid; grid-template-columns: repeat(${rest.length > 8 ? Math.ceil(rest.length / 3) : rest.length > 4 ? Math.ceil(rest.length / 2) : Math.max(rest.length, 1)}, 1fr); gap: ${rest.length > 4 ? "4mm 5mm" : "5mm"}; flex: 1; align-content: start; }
${rest.length > 4 ? ".qr svg { width: 70mm !important; height: 70mm !important; } .qr { padding: 4mm !important; margin-bottom: 5mm !important; } h1 { font-size: 27pt !important; } .lead { margin-bottom: 4mm !important; } .brand { margin-bottom: 4mm !important; } .col h2 { font-size: 12.5pt !important; } .col p { font-size: 10.5pt !important; } .col[dir=\"rtl\"] p { font-size: 11.5pt !important; } .col[dir=\"rtl\"] { line-height: 1.6 !important; }" : ""}
${rest.length > 8 ? ".qr svg { width: 58mm !important; height: 58mm !important; } .qr .how { font-size: 15pt !important; } .qr .place { margin-top: 3mm !important; } h1 { font-size: 24pt !important; } .lead { font-size: 13pt !important; } .cols { gap: 3mm 4mm !important; } .col { padding-top: 2mm !important; } .col h2 { font-size: 11pt !important; margin-bottom: 1mm !important; } .col p { font-size: 9.5pt !important; margin-bottom: 1mm !important; line-height: 1.3 !important; } .col[dir=\"rtl\"] p { font-size: 10.5pt !important; } .col[dir=\"rtl\"] { line-height: 1.45 !important; }" : ""}
.col { border-top: 1.5mm solid #21468b; padding-top: 3mm; }
.col h2 { font: 700 15pt/1.25 "Atkinson Hyperlegible", "Vazirmatn", "Noto Sans Ethiopic", sans-serif; margin: 0 0 2mm; }
.col p { margin: 0 0 2mm; font-size: 12.5pt; }
.col .scan { font-weight: 700; }
.col[dir="rtl"] { line-height: 1.75; }
.col[dir="rtl"] p { font-size: 13.5pt; }
.foot { border-top: 0.4mm solid #0e0e0e; padding-top: 3mm; font-size: 9.5pt; color: #333; display: flex; justify-content: space-between; gap: 6mm; }
</style>
</head>
<body>
  <div class="band"></div>
  <div class="brand">${logo}<span>Meedoen in Nederland</span></div>
  <h1>${esc(P.title)}</h1>
  <p class="lead">${esc(P.lead)}</p>
  <div class="qr">
    ${qrSvg}
    <div>
      <div class="how"><span class="arrow">← ${esc(P.scan)}</span></div>
      <p class="place">${fill(P.place)}</p>
      <p class="url">${esc(host)}</p>
    </div>
  </div>
  <div class="cols">${rest.map(col).join("")}</div>
  <div class="foot"><span>${esc(dict[first].footer.draft)}</span><span>${esc(host)}</span></div>
</body>
</html>`;
writeFileSync(join(out, "poster.html"), html);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(join(out, "poster.html")).href);
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: join(out, "poster.pdf"), format: "A4", printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
await page.setViewportSize({ width: 794, height: 1123 });
await page.screenshot({ path: join(out, "poster.png") });
await browser.close();

console.log(`${entry.name} (${entry.org}), licence ${entry.from} – ${entry.until}`);
console.log(`Link: ${link}`);
console.log(`Files: ${out}/ (poster.pdf, poster.png, qr.svg, qr.png, link.txt)`);
