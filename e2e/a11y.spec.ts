import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Accessibility (WCAG 2.1 A and AA, checked by axe) on the main pages, in light and dark mode: contrast, names of
// buttons and links, headings, landmarks, form labels. Many readers read Dutch with effort and some use a screen
// reader or zoom, so this is part of every check.

const pages = ["/nl/", "/nl/study/", "/nl/study/werk-en-inkomen/", "/nl/study/werk-en-inkomen/1/", "/nl/practice/", "/nl/exam/", "/nl/transfer/", "/nl/topics/", "/nl/topics/digid/", "/nl/news/", "/nl/glossary/", "/nl/contact/", "/nl/unlock/", "/nl/about/", "/fa-af/", "/fa-af/study/werk-en-inkomen/", "/fa-af/study/werk-en-inkomen/1/", "/fa-af/exam/", "/fa-af/topics/digid/", "/fa-af/glossary/", "/nl/wegwijs/", "/nl/wegwijs/eerste-stappen/1/", "/fa-af/wegwijs/eerste-stappen/3/", "/nl/organisations/", "/fa-af/organisations/", "/fa-af/wegwijs/opvang/3/", "/ar/", "/ar/study/werk-en-inkomen/1/", "/ar/wegwijs/opvang/1/", "/ar/exam/", "/ar/topics/huiselijk-geweld/", "/ar/news/", "/ar/glossary/", "/ar/practice/", "/tr/", "/tr/study/werk-en-inkomen/1/", "/tr/wegwijs/vrije-tijd/3/", "/tr/topics/toeslagen/", "/tr/glossary/", "/ti/", "/ti/study/werk-en-inkomen/1/", "/ti/wegwijs/bank-en-telefoon/1/", "/ti/topics/digid/", "/ti/glossary/", "/kmr/", "/kmr/study/werk-en-inkomen/1/", "/kmr/wegwijs/opvang/1/", "/kmr/topics/digid/", "/ckb/", "/ckb/study/werk-en-inkomen/1/", "/ckb/wegwijs/opvang/1/", "/ckb/topics/digid/", "/ckb/glossary/", "/ckb/exam/", "/fa/", "/fa/study/werk-en-inkomen/1/", "/fa/wegwijs/opvang/1/", "/so/", "/so/study/werk-en-inkomen/1/", "/so/wegwijs/opvang/1/", "/es/", "/es/study/werk-en-inkomen/1/", "/fr/", "/fr/study/werk-en-inkomen/1/", "/fr/wegwijs/opvang/1/", "/nl/start/", "/ar/start/", "/nl/accessibility/", "/nl/organisations/privacy/", "/nl/organisations/sheet/", "/ar/organisations/sheet/", "/nl/staff/", "/nl/staff/knm/wonen/", "/nl/staff/knm/wonen/present/", "/en/staff/wegwijs/opvang/present/", "/nl/download/", "/fa-af/download/"];

for (const scheme of ["light", "dark"] as const) {
  for (const path of pages) {
    test(`${path} (${scheme}) has no accessibility violations`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path);
      await page.waitForLoadState("load");
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const found = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length}× — ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(found, "accessibility violations").toEqual([]);
    });
  }
}
