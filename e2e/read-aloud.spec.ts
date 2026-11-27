import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";

// Reading aloud (scripts/read-aloud.js): Dutch from the recordings in public/audio/nl/ (never the device's speech, which
// may be English), other languages with the browser's speech. The test records what would be played or spoken.
const keyOf = (s: string) => createHash("sha1").update(s.replace(/…/g, " ").replace(/\s+/g, " ").trim(), "utf8").digest("hex").slice(0, 16);
const file = (s: string) => `/audio/nl/${keyOf(s)}.mp3`;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const played: string[] = [];
    const said: string[] = [];
    (window as any).__played = played;
    (window as any).__said = said;
    HTMLMediaElement.prototype.play = function () {
      played.push(new URL(this.src).pathname);
      setTimeout(() => this.dispatchEvent(new Event("ended")), 0);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () {};
    class U { text: string; voice: any; lang = ""; rate = 1; onend: any; onerror: any; constructor(t: string) { this.text = t; } }
    (window as any).SpeechSynthesisUtterance = U;
    Object.defineProperty(window, "speechSynthesis", {
      value: { getVoices: () => [{ lang: "en-GB", name: "Test" }], speak: (u: U) => said.push(u.text), cancel: () => {}, addEventListener: () => {} },
    });
  });
});

test("a Dutch lesson and its questions play the Dutch recordings", async ({ page }) => {
  await page.goto("/nl/study/werk-en-inkomen/1/");
  const lesson = page.locator('[data-say="lesson"]');
  await expect(lesson).toBeVisible();
  await lesson.click();
  const situation = (await page.locator(".situation").first().innerText()).trim();
  await expect.poll(() => page.evaluate(() => (window as any).__played.length)).toBeGreaterThan(2);
  const played = await page.evaluate(() => (window as any).__played as string[]);
  expect(played[0]).toBe(file(situation));
  // No English (or any) device voice is used for Dutch.
  expect(await page.evaluate(() => (window as any).__said.length)).toBe(0);
  await page.locator(".term-quiz .question").first().locator(".say-btn").click();
  const prompt = (await page.locator(".term-quiz .q-prompt").first().innerText()).trim();
  await expect.poll(() => page.evaluate(() => (window as any).__played as string[])).toContain(file(prompt));
  await expect.poll(() => page.evaluate(() => (window as any).__played as string[])).toContain(file("A"));
});

test("questions built by a script get a button too", async ({ page }) => {
  await page.goto("/nl/exam/");
  await page.locator("[data-start]").click();
  await expect(page.locator(".exam-q > .say-btn")).toHaveCount(1);
});

test("a page in another language uses the browser's voice for it, and only when there is one", async ({ page }) => {
  await page.goto("/en/study/werk-en-inkomen/1/");
  await page.locator('[data-say="lesson"]').click();
  expect((await page.evaluate(() => (window as any).__said as string[]))[0]).toContain((await page.locator(".situation").first().innerText()).trim());
  await page.goto("/fa-af/study/werk-en-inkomen/1/");
  await expect(page.locator('[data-say="lesson"]')).toBeHidden();
  await expect(page.locator(".question .say-btn")).toHaveCount(0);
});

test("Wegwijs plays the Dutch recordings, also on a Dari page", async ({ page }) => {
  await page.goto("/fa-af/wegwijs/eerste-stappen/1/");
  const word = page.locator(".ww-words .say-mini").first();
  await expect(word).toBeVisible();
  await word.click();
  await expect.poll(() => page.evaluate(() => (window as any).__played.at(-1))).toBe(file("de naam"));
  await page.locator('[data-say="dialogue"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).__played.at(-1))).toBe(file("Een beetje. Ik leer elke dag."));
});

test("every recording the tests ask for exists", () => {
  for (const s of ["de naam", "Een beetje. Ik leer elke dag.", "A"]) expect(existsSync(`apps/web/public${file(s)}`), s).toBe(true);
});
