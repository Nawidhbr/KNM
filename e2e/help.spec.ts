import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// The help languages on a Dutch page sit in one folding picker (components/HelpPicker.astro): open it, then choose.
async function pickHelp(page: import("@playwright/test").Page, code: string) {
  const pick = page.locator(".help-pick").first();
  if ((await pick.count()) && !(await pick.evaluate((d) => (d as HTMLDetailsElement).open))) await pick.locator("summary").click();
  await page.locator(`.help-btn[data-help-switch="${code}"]`).first().click();
}

// Help translations (config/help.ts, components/Help.astro): Dari folded under the Dutch of a lesson, off until the
// reader turns it on, remembered for every page, also in review; never on the exam or the English pages.
test("the Dari help translation is off until turned on, then folds open under each part", async ({
  page,
}) => {
  await page.goto("/nl/study/werk-en-inkomen/1/");
  const fold = page
    .locator('.primer-body details.help-tr[data-help-lang="fa-af"]')
    .first();
  await expect(fold).toBeHidden();
  const toggle = page.locator('.help-btn[data-help-switch="fa-af"]');
  await pickHelp(page, "fa-af");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.locator('.help-note[data-help-lang="fa-af"]'),
  ).toBeVisible();
  await expect(page.locator('.help-note[data-help-lang="ar"]')).toBeHidden();
  await expect(
    page.locator('.help-title[data-help-lang="fa-af"]'),
  ).toBeVisible();
  await expect(fold).toBeVisible();
  await expect(fold.locator(".help-text")).toBeHidden();
  await fold.locator("summary").click();
  await expect(fold.locator(".help-text")).toBeVisible();
  await expect(fold.locator(".help-text")).toHaveAttribute("dir", "rtl");
  // One fold per paragraph, and the question with its options.
  expect(
    await page
      .locator('.primer-body details.help-tr[data-help-lang="fa-af"]')
      .count(),
  ).toBe(await page.locator(".primer-body > p").count());
  await expect(
    page
      .locator(".question")
      .first()
      .locator('[data-help-lang="fa-af"] .help-options li'),
  ).toHaveCount(3);

  // Remembered on the next page, and the settings switch shows it.
  await page.goto("/nl/study/werk-en-inkomen/2/");
  await expect(page.locator("html")).toHaveAttribute("data-help", "fa-af");
  await page.locator(".settings-toggle").click();
  const sw = page.locator('#settings [data-help-switch="fa-af"]');
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  await expect(page.locator("html")).not.toHaveAttribute("data-help", /./);
  await expect(
    page.locator('.help-btn[data-help-switch="fa-af"]'),
  ).toHaveAttribute("aria-pressed", "false");
});

test("a lesson with the help translation open has no accessibility violations", async ({
  page,
}) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addInitScript(() => localStorage.setItem("help", "fa-af"));
    await page.goto("/nl/study/werk-en-inkomen/1/");
    for (const s of await page
      .locator('.primer-body details.help-tr[data-help-lang="fa-af"] > summary')
      .all())
      await s.click();
    const r = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      r.violations.map(
        (v) =>
          `${v.id}: ${v.nodes
            .map((n) => n.target.join(" "))
            .slice(0, 3)
            .join(" | ")}`,
      ),
    ).toEqual([]);
  }
});

test("review questions carry the help translation, the exam and English pages do not", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("help", "fa-af");
    localStorage.setItem("scores", JSON.stringify({ "werk-en-inkomen-1": 10 }));
  });
  await page.goto("/nl/practice/");
  await page.locator('input[name="lesson"][value="werk-en-inkomen-1"]').check();
  await page.locator("[data-start]").click();
  const q = page.locator(".tikrar-test .question").first();
  const fold = q.locator(':scope > details.help-tr[data-help-lang="fa-af"]');
  await expect(fold).toBeVisible();
  await fold.locator("summary").click();
  await expect(fold.locator(".help-options li")).toHaveCount(3);
  // The letters follow the shuffled buttons: help option A translates the text of button A.
  const json = await (
    await page.request.get("/nl/practice/questions.json")
  ).json();
  const prompt = await q.locator(".q-prompt").innerText();
  const item = Object.values(json as Record<string, any>).find(
    (x) => x.p === prompt,
  );
  const first = (await q.locator(".option").first().innerText())
    .replace(/^A\s*/, "")
    .trim();
  const orig = item.o.indexOf(first);
  expect(orig).toBeGreaterThanOrEqual(0);
  await expect(fold.locator(".help-options li").first()).toContainText(
    item.x["fa-af"].o[orig],
  );
  await page.goto("/nl/exam/");
  await expect(page.locator(".help-tr")).toHaveCount(0);
  await page.goto("/en/study/werk-en-inkomen/1/");
  await expect(page.locator(".help-tr, .help-btn")).toHaveCount(0);
});

test("the Dari pages are right to left, with the Dutch original folded under each part", async ({
  page,
}) => {
  await page.goto("/fa-af/study/werk-en-inkomen/1/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "fa-af");
  const fold = page
    .locator('.primer-body details.help-tr[data-help-lang="nl"]')
    .first();
  await expect(fold).toBeHidden();
  await page.locator(".help-btn").click();
  await fold.locator("summary").click();
  await expect(fold.locator(".help-text")).toHaveAttribute("dir", "ltr");
  await expect(fold.locator(".help-text")).toContainText("vacature");
  // Turning Dutch on here leaves the Dari help on the Dutch pages as it was.
  await page.goto("/nl/study/werk-en-inkomen/1/");
  await expect(
    page.locator('.help-btn[data-help-switch="fa-af"]'),
  ).toHaveAttribute("aria-pressed", "false");
  await pickHelp(page, "fa-af");
  await page.goto("/fa-af/study/werk-en-inkomen/1/");
  await expect(page.locator(".help-btn")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await page.evaluate(() => localStorage.getItem("help"))).toBe(
    "nl fa-af",
  );
});

test("parts not translated into Dari show the Dutch, point to the Dutch page and stay out of the sitemap", async ({
  page,
  request,
}) => {
  await page.goto("/fa-af/organisations/privacy/");
  await expect(page.locator(".text-page")).toHaveAttribute("lang", "nl");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/nl\/organisations\/privacy\/$/,
  );
  await expect(page.locator('link[rel="alternate"]')).toHaveCount(0);
  await page.goto("/nl/organisations/privacy/");
  await expect(
    page.locator('link[rel="alternate"][hreflang="fa-af"]'),
  ).toHaveCount(0);
  await page.goto("/nl/study/werk-en-inkomen/1/");
  await expect(
    page.locator('link[rel="alternate"][hreflang="fa-af"]'),
  ).toHaveCount(1);
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/fa-af/study/werk-en-inkomen/1/");
  expect(sitemap).not.toContain("/fa-af/organisations/privacy/");
});

test("the word list in Dari and Arabic: the Dutch words of the exam, explained in the language, and their pop-ups", async ({
  page,
  request,
}) => {
  for (const [code, word] of [
    ["fa-af", "کمک مالی اضافی"],
    ["ar", "البدل"],
  ]) {
    await page.goto(`/${code}/glossary/`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`/${code}/glossary/$`),
    );
    const toeslag = page.locator("#toeslag");
    await expect(toeslag.locator('dt bdi[lang="nl"]')).toHaveText("toeslag");
    await expect(toeslag.locator("dd")).toContainText(word);
    await page.goto(`/${code}/topics/toeslagen/`);
    await page.locator("button.gloss", { hasText: "kinderbijslag" }).click();
    await expect(page.locator("#gloss-plain")).toContainText(
      code === "ar" ? "إعانة الأطفال" : "پول اطفال",
    );
  }
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/ar/glossary/");
});

test("the knowledge base and the news are translated into Dari and Arabic: their own pages, right to left", async ({
  page,
  request,
}) => {
  for (const [code, word] of [
    ["fa-af", "هویت دیجیتال"],
    ["ar", "هويتك الرقمية"],
  ]) {
    await page.goto(`/${code}/topics/digid/`);
    await expect(page.locator("h1")).not.toHaveAttribute("lang", "nl");
    await expect(page.locator(".topic-body")).toContainText(word);
    await expect(page.locator(".topic-body")).not.toHaveAttribute("dir", "ltr");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`/${code}/topics/digid/$`),
    );
    await expect(
      page.locator('link[rel="alternate"][hreflang="nl"]'),
    ).toHaveCount(1);
    await page.goto(`/${code}/news/`);
    await expect(page.locator(".news-list h2").first()).not.toHaveAttribute(
      "lang",
      "nl",
    );
  }
  await page.goto("/nl/topics/digid/");
  await expect(
    page.locator('link[rel="alternate"][hreflang="ar"]'),
  ).toHaveCount(1);
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/fa-af/topics/digid/");
  expect(sitemap).toContain("/ar/news/");
});

test("Arabic is a second help language: on its own, right to left, and both can be on", async ({
  page,
}) => {
  await page.goto("/nl/study/werk-en-inkomen/1/");
  const ar = page
    .locator('.primer-body details.help-tr[data-help-lang="ar"]')
    .first();
  await expect(ar).toBeHidden();
  await pickHelp(page, "ar");
  await expect(ar).toBeVisible();
  await expect(
    page
      .locator('.primer-body details.help-tr[data-help-lang="fa-af"]')
      .first(),
  ).toBeHidden();
  await ar.locator("summary").click();
  await expect(ar.locator(".help-text")).toHaveAttribute("dir", "rtl");
  await expect(ar.locator(".help-text")).toHaveAttribute("lang", "ar");
  await pickHelp(page, "fa-af");
  await expect(page.locator("html")).toHaveAttribute("data-help", "ar fa-af");
});

test("Turkish: a help translation on the Dutch pages, and pages of its own with the Dutch as help", async ({
  page,
  request,
}) => {
  await page.goto("/nl/study/wonen/1/");
  await pickHelp(page, "tr");
  const fold = page
    .locator('.primer-body details.help-tr[data-help-lang="tr"]')
    .first();
  await expect(fold).toBeVisible();
  await fold.locator("summary").click();
  await expect(fold.locator(".help-text")).toHaveAttribute("lang", "tr");
  await expect(fold.locator(".help-text")).toContainText("Oturum izni");

  await page.goto("/tr/study/wonen/1/");
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await expect(page.locator("h1")).toContainText("İlk eviniz");
  await expect(page.locator('.help-btn[data-help-switch="nl"]')).toBeVisible();
  await page.goto("/tr/wegwijs/bank-en-telefoon/3/");
  await expect(page.locator(".ww-dialogue")).toContainText(
    "Ellen, mag ik je iets vragen?",
  );
  await expect(page.locator(".ww-dialogue")).toContainText(
    "Bankamdan bir SMS aldım",
  );
  await page.goto("/tr/glossary/");
  await expect(page.locator('#toeslag dt bdi[lang="nl"]')).toHaveText(
    "toeslag",
  );
  await expect(page.locator("#toeslag dd")).toContainText("devlet katkısı");
  await page.goto("/tr/organisations/privacy/");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/nl\/organisations\/privacy\/$/,
  );
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/tr/study/wonen/1/");
  expect(sitemap).not.toContain("/tr/organisations/privacy/");
});

test("Tigrinya: a help translation on the Dutch pages, and pages of its own with the Dutch as help", async ({
  page,
  request,
}) => {
  await page.goto("/nl/study/wonen/1/");
  await pickHelp(page, "ti");
  const fold = page
    .locator('.primer-body details.help-tr[data-help-lang="ti"]')
    .first();
  await expect(fold).toBeVisible();
  await fold.locator("summary").click();
  await expect(fold.locator(".help-text")).toHaveAttribute("lang", "ti");
  await expect(fold.locator(".help-text")).toContainText("ፍቓድ መንበሪ");

  await page.goto("/ti/study/wonen/1/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ti");
  await expect(page.locator("h1")).toContainText("ቀዳማይ ገዛኹም");
  await expect(page.locator('.help-btn[data-help-switch="nl"]')).toBeVisible();
  await page.goto("/ti/wegwijs/bank-en-telefoon/3/");
  await expect(page.locator(".ww-dialogue")).toContainText(
    "Ellen, mag ik je iets vragen?",
  );
  await expect(page.locator(".ww-dialogue")).toContainText(
    "ካብ ባንከይ ኤስኤምኤስ መጺኡኒ",
  );
  await page.goto("/ti/glossary/");
  await expect(page.locator('#toeslag dt bdi[lang="nl"]')).toHaveText(
    "toeslag",
  );
  await expect(page.locator("#toeslag dd")).toContainText("ተወሳኺ ሓገዝ");
  await page.goto("/ti/topics/toeslagen/");
  await expect(page.locator("h1")).toContainText("ተወሰኽቲ ሓገዛት");
  await page.goto("/ti/organisations/privacy/");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/nl\/organisations\/privacy\/$/,
  );
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/ti/topics/toeslagen/");
  expect(sitemap).not.toContain("/ti/organisations/privacy/");
});

test("Kurdish: Kurmanji and Sorani help on the Dutch pages, and pages of their own with the Dutch as help", async ({
  page,
  request,
}) => {
  await page.goto("/nl/study/wonen/1/");
  for (const [code, text] of [
    ["kmr", "destûra rûniştinê"],
    ["ckb", "مۆڵەتی نیشتەجێبوون"],
  ]) {
    await pickHelp(page, code);
    const fold = page
      .locator(`.primer-body details.help-tr[data-help-lang="${code}"]`)
      .first();
    await expect(fold).toBeVisible();
    await fold.locator("summary").click();
    await expect(fold.locator(".help-text")).toHaveAttribute("lang", code);
    await expect(fold.locator(".help-text")).toContainText(text);
  }
  await expect(
    page
      .locator('.primer-body details.help-tr[data-help-lang="ckb"] .help-text')
      .first(),
  ).toHaveAttribute("dir", "rtl");

  await page.goto("/kmr/study/wonen/1/");
  await expect(page.locator("html")).toHaveAttribute("lang", "kmr");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("h1")).toContainText("Xaniyê we yê yekem");
  await expect(page.locator('.help-btn[data-help-switch="nl"]')).toBeVisible();
  await page.goto("/kmr/wegwijs/bank-en-telefoon/3/");
  await expect(page.locator(".ww-dialogue")).toContainText(
    "Ellen, mag ik je iets vragen?",
  );
  await expect(page.locator(".ww-dialogue")).toContainText(
    "ez dikarim tiştekî ji te bipirsim",
  );
  await page.goto("/kmr/glossary/");
  await expect(page.locator("#toeslag dd")).toContainText("alîkariya dewletê");
  await page.goto("/kmr/topics/toeslagen/");
  await expect(page.locator("h1")).toContainText("Alîkariyên dewletê");

  await page.goto("/ckb/study/wonen/1/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ckb");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toContainText("یەکەم خانووت");
  await expect(page.locator('.help-btn[data-help-switch="nl"]')).toBeVisible();
  await page.goto("/ckb/wegwijs/bank-en-telefoon/3/");
  await expect(page.locator(".ww-dialogue")).toContainText(
    "Ellen, mag ik je iets vragen?",
  );
  await expect(page.locator(".ww-dialogue")).toContainText(
    "دەتوانم شتێکت لێ بپرسم",
  );
  await page.goto("/ckb/glossary/");
  await expect(page.locator('#toeslag dt bdi[lang="nl"]')).toHaveText(
    "toeslag",
  );
  await expect(page.locator("#toeslag dd")).toContainText("یارمەتیی حکومەت");
  await page.goto("/ckb/topics/toeslagen/");
  await expect(page.locator("h1")).toContainText("یارمەتییەکانی حکومەت");
  await page.goto("/ckb/organisations/privacy/");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/nl\/organisations\/privacy\/$/,
  );
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/kmr/topics/toeslagen/");
  expect(sitemap).toContain("/ckb/topics/toeslagen/");
  expect(sitemap).not.toContain("/kmr/organisations/privacy/");
});

test("Farsi: help on the Dutch pages, and pages of its own with the Dutch as help", async ({ page, request }) => {
  await page.goto("/nl/study/wonen/1/");
  await pickHelp(page, "fa");
  const fold = page.locator('.primer-body details.help-tr[data-help-lang="fa"]').first();
  await expect(fold).toBeVisible();
  await fold.locator("summary").click();
  await expect(fold.locator(".help-text")).toHaveAttribute("lang", "fa");
  await expect(fold.locator(".help-text")).toHaveAttribute("dir", "rtl");
  await expect(fold.locator(".help-text")).toContainText("اجازۀ اقامت");

  await page.goto("/fa/study/wonen/1/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fa");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toContainText("اولین خانۀ شما");
  await expect(page.locator('.help-btn[data-help-switch="nl"]')).toBeVisible();
  await page.goto("/fa/wegwijs/bank-en-telefoon/3/");
  await expect(page.locator(".ww-dialogue")).toContainText("Ellen, mag ik je iets vragen?");
  await expect(page.locator(".ww-dialogue")).toContainText("می‌توانم چیزی بپرسم");
  await page.goto("/fa/glossary/");
  await expect(page.locator("#toeslag dd")).toContainText("کمک مالی اضافی");
  await page.goto("/fa/topics/toeslagen/");
  await expect(page.locator("h1")).toContainText("کمک‌های مالی اضافی");
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/fa/topics/toeslagen/");
  expect(sitemap).not.toContain("/fa/organisations/privacy/");
});

test("Somali: help on the Dutch pages, and pages of its own with the Dutch as help", async ({ page, request }) => {
  await page.goto("/nl/study/wonen/1/");
  await pickHelp(page, "so");
  const fold = page.locator('.primer-body details.help-tr[data-help-lang="so"]').first();
  await expect(fold).toBeVisible();
  await fold.locator("summary").click();
  await expect(fold.locator(".help-text")).toHaveAttribute("lang", "so");
  await expect(fold.locator(".help-text")).toContainText("sharciga deganaanshaha");

  await page.goto("/so/study/wonen/1/");
  await expect(page.locator("html")).toHaveAttribute("lang", "so");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("h1")).toContainText("Gurigaaga koowaad");
  await expect(page.locator('.help-btn[data-help-switch="nl"]')).toBeVisible();
  await page.goto("/so/wegwijs/bank-en-telefoon/3/");
  await expect(page.locator(".ww-dialogue")).toContainText("Ellen, mag ik je iets vragen?");
  await expect(page.locator(".ww-dialogue")).toContainText("ma ku weydiin karaa wax");
  await page.goto("/so/glossary/");
  await expect(page.locator("#toeslag dd")).toContainText("ka qayb qaadasho dowladeed");
  await page.goto("/so/topics/toeslagen/");
  await expect(page.locator("h1")).toContainText("Kaalmooyinka dheeraadka ah");
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/so/topics/toeslagen/");
  expect(sitemap).not.toContain("/so/organisations/privacy/");
});

test("Spanish: help on the Dutch pages, and pages of its own with the Dutch as help", async ({ page, request }) => {
  await page.goto("/nl/study/wonen/1/");
  await pickHelp(page, "es");
  const fold = page.locator('.primer-body details.help-tr[data-help-lang="es"]').first();
  await expect(fold).toBeVisible();
  await fold.locator("summary").click();
  await expect(fold.locator(".help-text")).toHaveAttribute("lang", "es");
  await expect(fold.locator(".help-text")).toContainText("permiso de residencia");

  await page.goto("/es/study/wonen/1/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("h1")).toContainText("Tu primera vivienda");
  await expect(page.locator('.help-btn[data-help-switch="nl"]')).toBeVisible();
  await page.goto("/es/wegwijs/bank-en-telefoon/3/");
  await expect(page.locator(".ww-dialogue")).toContainText("Ellen, mag ik je iets vragen?");
  await expect(page.locator(".ww-dialogue")).toContainText("¿puedo preguntarte algo?");
  await page.goto("/es/glossary/");
  await expect(page.locator("#toeslag dd")).toContainText("una contribución del Estado");
  await page.goto("/es/topics/toeslagen/");
  await expect(page.locator("h1")).toContainText("Las ayudas");
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/es/topics/toeslagen/");
});

test("French: help on the Dutch pages, and pages of its own with the Dutch as help", async ({ page, request }) => {
  await page.goto("/nl/study/wonen/1/");
  await pickHelp(page, "fr");
  const fold = page.locator('.primer-body details.help-tr[data-help-lang="fr"]').first();
  await expect(fold).toBeVisible();
  await fold.locator("summary").click();
  await expect(fold.locator(".help-text")).toHaveAttribute("lang", "fr");
  await expect(fold.locator(".help-text")).toContainText("permis de séjour");

  await page.goto("/fr/study/wonen/1/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.locator("h1")).toContainText("Votre premier logement");
  await expect(page.locator('.help-btn[data-help-switch="nl"]')).toBeVisible();
  await page.goto("/fr/wegwijs/bank-en-telefoon/3/");
  await expect(page.locator(".ww-dialogue")).toContainText("Ellen, mag ik je iets vragen?");
  await expect(page.locator(".ww-dialogue")).toContainText("je peux te demander quelque chose ?");
  await page.goto("/fr/glossary/");
  await expect(page.locator("#toeslag dd")).toContainText("une participation de l'État");
  await page.goto("/fr/topics/toeslagen/");
  await expect(page.locator("h1")).toContainText("Les aides");
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/fr/topics/toeslagen/");
});
