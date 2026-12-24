import { test, expect } from "@playwright/test";

test("the home page's intro film plays once without sound, and is a still with reduced motion", async ({ page, browser }) => {
  await page.goto("/nl/");
  const v = page.locator(".home-film video");
  await expect(v).toHaveAttribute("muted", "");
  await expect(v).toHaveAttribute("aria-hidden", "true");
  await expect(v).not.toHaveAttribute("loop", /.*/);
  for (const f of ["home-intro-hd.webm", "home-intro-hd.mp4", "home-intro-hd-start.webp", "home-intro-hd-end.webp"]) {
    expect((await page.request.get("/video/" + f)).ok()).toBe(true);
  }
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const still = await ctx.newPage();
  await still.goto("/nl/");
  const r = still.locator(".home-film video");
  await expect(r).toHaveAttribute("poster", "/video/home-intro-hd-end.webp");
  expect(await r.evaluate((x: HTMLVideoElement) => x.paused && x.querySelectorAll("source").length === 0)).toBe(true);
  await ctx.close();
});
