import { test, expect } from "@playwright/test";

test("a reader who came in through a location's QR code sends its location id with the counted steps, and nothing more", async ({ page }) => {
  await page.goto("/nl/");
  const sent = await page.evaluate(() => {
    const got: unknown[] = [];
    (window as any).va = (...p: unknown[]) => got.push(p);
    (window as any).__track("Test finished", { lesson: "wegwijs-opvang-1", passed: "yes" });
    localStorage.setItem("licence", JSON.stringify({ code: "x", until: Date.now() + 86400000, loc: "azc-test", name: "Test" }));
    (window as any).__track("Test finished", { lesson: "wegwijs-opvang-1", passed: "yes" });
    localStorage.setItem("licence", JSON.stringify({ code: "x", until: Date.now() - 1000, loc: "azc-test", name: "Test" }));
    (window as any).__track("Exam finished", { passed: "no" });
    return got;
  });
  expect(sent).toEqual([
    ["event", { name: "Test finished", data: { lesson: "wegwijs-opvang-1", passed: "yes" } }],
    ["event", { name: "Test finished", data: { lesson: "wegwijs-opvang-1", passed: "yes", loc: "azc-test" } }],
    ["event", { name: "Exam finished", data: { passed: "no" } }],
  ]);
});
