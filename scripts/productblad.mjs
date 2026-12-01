#!/usr/bin/env node
/**
 * The product sheet as a PDF, to attach to a mail: renders /<locale>/organisations/sheet/ of the built site
 * (run `npm run build` first) with the print styles, on A4.
 *
 *   npm run productblad [-- nl|en]     → out/productblad-<locale>.pdf (not committed)
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const locale = process.argv[2] || "nl";
const dist = join(root, "apps/web/dist");
if (!existsSync(join(dist, locale, "organisations/sheet/index.html"))) {
  console.error(`No built sheet for "${locale}". Run npm run build first (languages with the sheet: nl, en).`);
  process.exit(1);
}
const port = 4400 + Math.floor(Math.random() * 500);
const server = spawn(process.execPath, [join(root, "scripts/serve-dist.mjs"), dist, String(port)], { stdio: "ignore" });
try {
  await new Promise((r) => setTimeout(r, 600));
  mkdirSync(join(root, "out"), { recursive: true });
  const file = join(root, "out", `productblad-${locale}.pdf`);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`http://localhost:${port}/${locale}/organisations/sheet/`, { waitUntil: "load" });
  await page.emulateMedia({ media: "print", colorScheme: "light" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: file, format: "A4", printBackground: true, preferCSSPageSize: true });
  await browser.close();
  console.log(file);
} finally {
  server.kill();
}
