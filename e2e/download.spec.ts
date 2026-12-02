import { expect, test } from "@playwright/test";

// Everything on the phone (pages/[locale]/download.astro, scripts/download.js, pages/sw.js.ts): the service worker
// saves every page of the language and the Dutch recordings, and both open without internet afterwards. On
// localhost the site does not register its service worker (sw-register.js), so the test does.

const nums = (s: string | null) => (s?.match(/\d+/g) ?? []).map(Number);

test("the download page saves a language's pages and recordings for use without internet", async ({ page, context }) => {
  test.setTimeout(120000);
  await page.goto("/ar/download/");
  await page.evaluate(() => navigator.serviceWorker.register("/sw.js?lang=ar"));
  const start = page.locator("[data-start]");
  await expect(start).toBeEnabled({ timeout: 60000 });
  const [, total] = nums(await page.locator("[data-st-audio]").textContent());
  expect(total).toBeGreaterThan(100);
  await start.click();
  await expect(page.locator("[data-msg]")).toHaveAttribute("data-kind", "ok", { timeout: 90000 });
  await expect.poll(async () => nums(await page.locator("[data-st-audio]").textContent())).toEqual([total, total]);
  const [pages, of] = nums(await page.locator("[data-st-pages]").textContent());
  expect(pages).toBe(of);

  // Without internet: a Wegwijs page and its recordings still open.
  await context.setOffline(true);
  await page.goto("/ar/wegwijs/eerste-stappen/1/");
  await expect(page.locator(".ww-words")).toBeVisible();
  const say = await page.locator(".ww-words .say-mini").first().getAttribute("data-say-text");
  const status = await page.evaluate(async (text) => {
    const norm = text!.replace(/[⁦-⁩​-‏]/g, "").replace(/…/g, " ").replace(/\s+/g, " ").trim();
    const hash = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(norm));
    const key = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
    const res = await fetch(`/audio/nl/${key}.mp3`, { headers: { Range: "bytes=0-99" } });
    return [res.status, (await res.arrayBuffer()).byteLength];
  }, say);
  expect(status).toEqual([206, 100]);
  await context.setOffline(false);
});

test("the settings menu leads to the download page", async ({ page }) => {
  await page.goto("/nl/");
  await expect(page.locator('.settings-download a[href="/nl/download/"]')).toHaveCount(1);
});
