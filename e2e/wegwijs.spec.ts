import { expect, test } from "@playwright/test";

// The help languages on a Dutch page sit in one folding picker (components/HelpPicker.astro): open it, then choose.
async function pickHelp(page: import("@playwright/test").Page, code: string) {
  const pick = page.locator(".help-pick").first();
  if ((await pick.count()) && !(await pick.evaluate((d) => (d as HTMLDetailsElement).open))) await pick.locator("summary").click();
  await page.locator(`.help-btn[data-help-switch="${code}"]`).first().click();
}

// Wegwijs (everyday Dutch): open from the start, the Dutch always shown, its meaning in the page's language or as a
// help text on the Dutch pages; a passed situation gets its stars and joins review.
test("a situation shows the Dutch with its meaning and counts once its test is passed", async ({ page }) => {
  await page.goto("/fa-af/wegwijs/eerste-stappen/2/");
  await expect(page.locator(".ww-line .ww-nl").first()).toHaveAttribute("lang", "nl");
  await expect(page.locator(".ww-line .meaning").first()).toBeVisible();
  await expect(page.locator(".ww-line .meaning").first()).toHaveAttribute("dir", "rtl");
  // The test: every right answer (data-answer on each question).
  for (const q of await page.locator(".term-quiz .question").all()) {
    const a = Number(await q.getAttribute("data-answer"));
    await q.locator(".option").nth(a).click();
  }
  await expect(page.locator(".quiz-result")).toBeVisible();
  await page.goto("/fa-af/wegwijs/");
  await expect(page.locator('a[data-wslug="wegwijs-eerste-stappen-2"] .stars')).toBeVisible();
  await expect(page.locator('a[data-wslug="wegwijs-eerste-stappen-2"]')).toHaveAttribute("data-state", "done");
  await page.goto("/fa-af/practice/");
  await expect(page.locator('[data-lesson="wegwijs-eerste-stappen-2"]')).toBeVisible();
});

test("on the Dutch pages the meaning is a help text, off until turned on", async ({ page }) => {
  await page.goto("/nl/wegwijs/eerste-stappen/1/");
  const meaning = page.locator('.ww-words .meaning[data-help-lang="fa-af"]').first();
  await expect(meaning).toBeHidden();
  await pickHelp(page, "fa-af");
  await expect(meaning).toBeVisible();
  await expect(page.locator('.ww-words .meaning[data-help-lang="ar"]').first()).toBeHidden();
  await expect(page.locator(".ww-words .meaning:not(.help-tr)")).toHaveCount(0);
});

// The role play: the reader's own lines are hidden until they have said them and reveal them; the other speaker's
// lines are shown. "Together" makes every line someone's turn.
test("the role play hides your own lines until you reveal them", async ({ page }) => {
  await page.goto("/en/wegwijs/eerste-stappen/1/");
  const box = page.locator("[data-roleplay]");
  await expect(box).toBeVisible();
  const lines = page.locator(".ww-dialogue .ww-line");
  const total = await lines.count();
  const first = Number(await lines.first().getAttribute("data-who"));
  const firstNl = (await lines.first().locator(".ww-nl").textContent())!.trim();
  // Take the role of whoever speaks first: line 1 is yours, so it is hidden.
  await box.locator(`[data-rp-role="${first}"]`).click();
  await expect(box.locator(".rp-nl")).toHaveClass(/rp-hidden/);
  await expect(box.locator(".rp-nl")).not.toHaveText(firstNl);
  await box.getByRole("button", { name: "Show the sentence" }).click();
  await expect(box.locator(".rp-nl")).toHaveText(firstNl);
  // Walk to the end: reveal your lines, go on after each.
  for (let i = 0; i < total; i++) {
    const reveal = box.getByRole("button", { name: "Show the sentence" });
    if (await reveal.count()) await reveal.click();
    await box.getByRole("button", { name: i + 1 < total ? "Next" : "Done" }).click();
  }
  await expect(box.locator(".rp-done")).toBeVisible();
  // Together: every line is a turn.
  await box.locator('[data-rp-role="all"]').click();
  await expect(box.locator(".rp-nl")).toHaveClass(/rp-hidden/);
  await expect(box.locator(".rp-line .ww-who")).toContainText("turn");
});

test("an Arabic page shows the Dutch with its Arabic meaning, right to left", async ({ page }) => {
  await page.goto("/ar/wegwijs/opvang/1/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".ww-line .ww-nl").first()).toHaveAttribute("lang", "nl");
  const m = page.locator(".ww-line .meaning").first();
  await expect(m).toHaveAttribute("lang", "ar");
  await expect(m).toContainText("بريد");
});
