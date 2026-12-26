import { chromium } from "playwright";
const pages = [["home","/nl/"],["ww","/nl/wegwijs/"],["wwsit","/nl/wegwijs/opvang/1/"],["study","/nl/study/"],["theme","/nl/study/werk-en-inkomen/"],["lesson","/nl/study/werk-en-inkomen/1/"],["practice","/nl/practice/"],["exam","/nl/exam/"],["fahome","/fa-af/"],["start","/nl/start/"]];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
for (const [n, u] of pages) {
  const p = await ctx.newPage();
  await p.goto("http://localhost:4321" + u, { waitUntil: "networkidle" });
  await p.waitForTimeout(400);
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  await p.screenshot({ path: `/tmp/ux/${n}.png`, fullPage: true });
  console.log(n, h);
  await p.close();
}
await b.close();
