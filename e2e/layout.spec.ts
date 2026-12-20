import { expect, test } from "@playwright/test";

// The main pages on desktop and phone: no page scrolls sideways, no script error, every image loads.

const pages = ["/nl/", "/nl/study/", "/nl/exam/", "/nl/transfer/", "/nl/study/werk-en-inkomen/", "/nl/study/werk-en-inkomen/1/", "/nl/practice/", "/nl/topics/", "/nl/topics/digid/", "/nl/news/", "/nl/glossary/", "/nl/contact/", "/nl/unlock/", "/nl/terms/", "/en/", "/en/study/werk-en-inkomen/1/", "/fa-af/", "/fa-af/study/", "/fa-af/study/werk-en-inkomen/1/", "/fa-af/exam/", "/fa-af/practice/", "/fa-af/topics/digid/", "/fa-af/glossary/", "/fa-af/terms/", "/nl/wegwijs/", "/nl/wegwijs/eerste-stappen/1/", "/fa-af/wegwijs/eerste-stappen/3/", "/nl/organisations/", "/fa-af/organisations/", "/fa-af/wegwijs/opvang/3/", "/ar/", "/ar/study/werk-en-inkomen/1/", "/ar/wegwijs/opvang/1/", "/ar/exam/", "/ar/topics/huiselijk-geweld/", "/ar/news/", "/ar/glossary/", "/ar/practice/", "/tr/", "/tr/study/werk-en-inkomen/1/", "/tr/wegwijs/vrije-tijd/3/", "/tr/topics/toeslagen/", "/tr/glossary/", "/ti/", "/ti/study/werk-en-inkomen/1/", "/ti/wegwijs/bank-en-telefoon/1/", "/ti/topics/digid/", "/ti/glossary/", "/kmr/", "/kmr/study/werk-en-inkomen/1/", "/kmr/wegwijs/opvang/1/", "/kmr/topics/digid/", "/ckb/", "/ckb/study/werk-en-inkomen/1/", "/ckb/wegwijs/opvang/1/", "/ckb/topics/digid/", "/ckb/glossary/", "/ckb/exam/", "/fa/", "/fa/study/werk-en-inkomen/1/", "/fa/wegwijs/opvang/1/", "/so/", "/so/study/werk-en-inkomen/1/", "/so/wegwijs/opvang/1/", "/es/", "/es/study/werk-en-inkomen/1/", "/fr/", "/fr/study/werk-en-inkomen/1/", "/fr/wegwijs/opvang/1/", "/nl/start/", "/ar/start/", "/nl/accessibility/", "/nl/organisations/privacy/", "/nl/organisations/sheet/", "/ar/organisations/sheet/", "/nl/staff/", "/nl/staff/knm/wonen/", "/nl/staff/knm/wonen/present/", "/en/staff/wegwijs/opvang/present/", "/nl/download/", "/fa-af/download/"];

for (const path of pages) {
  test(`${path} fits the screen and runs without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    const res = await page.goto(path);
    expect(res?.status(), "page exists").toBe(200);
    await page.waitForLoadState("load");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(1);
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src));
    expect(broken, "broken images").toEqual([]);
    expect(errors, "script errors").toEqual([]);
  });
}
