import { expect, test } from "@playwright/test";

// A location's QR code (api/_licence.js) leads to /<locale>/start/?l=<code>. The page checks the code with
// /api/redeem (answered here by the test), keeps the licence in localStorage as `licence`, and every page then carries
// data-access. licence-refresh.js asks again once a week and removes a licence that has ended.

const CODE = "demo.abcdefghijklmnopqrstuv";
const DAY = 86400000;

test("the QR code of a location opens everything, in every language", async ({ page }) => {
  const until = Date.now() + 30 * DAY;
  let asked = "";
  await page.route("**/api/redeem?*", (r) => {
    asked = new URL(r.request().url()).searchParams.get("code") || "";
    return r.fulfill({ json: { ok: true, until, loc: "demo", name: "AZC Teststad" } });
  });
  await page.goto(`/nl/start/?l=${CODE}`);
  await expect(page.locator("[data-welcome-text]")).toHaveText("Welkom! Via AZC Teststad heb je alles open.");
  expect(asked).toBe(CODE);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("licence") || "null"));
  expect(kept).toMatchObject({ code: CODE, until, loc: "demo", name: "AZC Teststad" });
  // The code leaves the address bar.
  expect(new URL(page.url()).search).toBe("");
  // Another language needs no code: the licence is in this browser.
  await page.locator('.start-langs a[hreflang="ar"]').click();
  await expect(page).toHaveURL(/\/ar\/start\/$/);
  await expect(page.locator("[data-welcome-text]")).toContainText("AZC Teststad");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.goto("/nl/study/");
  await expect(page.locator("html")).toHaveAttribute("data-access", "");
  // The buy page says there is nothing to buy.
  await page.goto("/nl/unlock/");
  await expect(page.locator("[data-done-text]")).toHaveText("Je hebt alles al open via AZC Teststad.");
});

test("a wrong code says so and keeps nothing", async ({ page }) => {
  await page.route("**/api/redeem?*", (r) => r.fulfill({ status: 400, json: { ok: false, status: "invalid" } }));
  await page.goto("/en/start/?l=nonsense");
  await expect(page.locator("[data-status]")).toContainText("This code is not right");
  await expect(page.locator("[data-welcome]")).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("licence"))).toBe(null);
  await expect(page.locator("html")).not.toHaveAttribute("data-access", "");
});

test("a licence is renewed once a week, and removed when it has ended", async ({ page }) => {
  const until = Date.now() + 30 * DAY;
  await page.addInitScript((code) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("licence", JSON.stringify({ code, until: Date.now() + 20 * 86400000, loc: "demo", name: "AZC Teststad", checked: Date.now() - 8 * 86400000 }));
    }
  }, CODE);
  let answer: object = { ok: true, until, loc: "demo", name: "AZC Teststad" };
  let calls = 0;
  await page.route("**/api/redeem?*", (r) => {
    calls++;
    return r.fulfill({ json: answer });
  });
  await page.goto("/nl/");
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("licence") || "{}").until)).toBe(until);
  expect(calls).toBe(1);
  // Checked just now: the next page asks nothing.
  await page.goto("/nl/study/");
  await page.waitForTimeout(300);
  expect(calls).toBe(1);
  await expect(page.locator("html")).toHaveAttribute("data-access", "");
  // A week later the licence has ended.
  answer = { ok: false, status: "expired" };
  await page.evaluate(() => {
    const l = JSON.parse(localStorage.getItem("licence") || "{}");
    localStorage.setItem("licence", JSON.stringify({ ...l, checked: Date.now() - 8 * 86400000 }));
  });
  await page.goto("/nl/");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("licence"))).toBe(null);
  await page.goto("/nl/study/");
  await expect(page.locator("html")).not.toHaveAttribute("data-access", "");
});
