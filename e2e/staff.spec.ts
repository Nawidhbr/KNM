import { expect, test } from "@playwright/test";

// The staff part (pages/[locale]/staff/): session plans and presentations for group sessions. The presentation
// (components/Deck.astro, scripts/deck.js) moves with the keys, reveals an answer on demand, keeps the slide in the
// address and shows a translation under the Dutch when chosen.

test("the staff page lists a plan and a presentation for every theme and part", async ({ page }) => {
  await page.goto("/nl/staff/");
  await expect(page.locator('a[href^="/nl/staff/knm/"][href$="/present/"]')).toHaveCount(8);
  await expect(page.locator('a[href^="/nl/staff/wegwijs/"][href$="/present/"]')).toHaveCount(10);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("a session plan names the right answer of every question", async ({ page }) => {
  await page.goto("/nl/staff/knm/wonen/");
  await expect(page.locator("h1")).toHaveText("Wonen");
  await expect(page.locator(".staff-questions li").first()).toContainText("Goed antwoord: B. De gemeente.");
});

test("the presentation moves with the keys, reveals the answer and shows a translation", async ({ page }) => {
  await page.goto("/nl/staff/knm/wonen/present/");
  const visible = page.locator("[data-slide]:not([hidden])");
  await expect(visible).toHaveCount(1);
  await expect(page.locator("[data-deck-pos]")).toContainText("Dia 1 van");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(visible).toContainText("Hamid heeft een verblijfsvergunning");
  await expect(page).toHaveURL(/#3$/);
  // The translation underneath, kept for the next visit.
  await expect(visible.locator('.tr[data-tr-lang="ar"]')).toBeHidden();
  await page.selectOption("[data-deck-tr]", "ar");
  await expect(visible.locator('.tr[data-tr-lang="ar"]')).toBeVisible();
  // A question: the answer only on demand.
  await page.goto("/nl/staff/knm/wonen/present/#8");
  await page.reload();
  const q = page.locator("[data-slide]:not([hidden]) [data-q]");
  await expect(q.locator(".is-right")).toHaveCount(0);
  await expect(q.locator("[data-expl]")).toBeHidden();
  await page.keyboard.press("a");
  await expect(q.locator(".is-right")).toHaveCount(1);
  await expect(q.locator("[data-expl]")).toBeVisible();
  await expect(q.locator('.tr[data-tr-lang="ar"]').first()).toBeVisible();
});
