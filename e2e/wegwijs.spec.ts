import { expect, test } from "@playwright/test";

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
  await page.locator(".help-btn").click();
  await expect(meaning).toBeVisible();
  await expect(page.locator(".ww-words .meaning:not(.help-tr)")).toHaveCount(0);
});
