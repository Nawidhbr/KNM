import { test, expect } from "@playwright/test";

test("a Wegwijs situation with a film shows it above the conversation, with sound, loaded only when played", async ({ page, request }) => {
  await page.goto("/nl/wegwijs/boodschappen/2/");
  const v = page.locator(".ww-film video");
  await expect(v).toBeVisible();
  await expect(v).toHaveAttribute("preload", "none");
  await expect(v).not.toHaveAttribute("muted", /.*/);
  await expect(v).toHaveAttribute("poster", "/video/wegwijs/kassa.webp");
  await expect(page.locator(".ww-film figcaption")).toContainText("Kijk en luister naar de film");
  for (const f of ["kassa.webm", "kassa.mp4", "kassa.webp"]) expect((await request.get("/video/wegwijs/" + f)).ok()).toBe(true);
  // The drawing gives way to the film; other situations keep their drawing.
  await expect(page.locator(".situation-pic")).toHaveCount(0);
  await page.goto("/nl/wegwijs/boodschappen/1/");
  await expect(page.locator(".ww-film")).toHaveCount(0);
});
