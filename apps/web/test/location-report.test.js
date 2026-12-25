import { describe, expect, it } from "vitest";
import { MEASURES, buildReport, countOf, lastMonth, monthRange, toMarkdown } from "../../../scripts/location-report.mjs";

describe("monthly overview per location", () => {
  it("takes last month in Amsterdam time", () => {
    expect(lastMonth(new Date("2027-01-01T00:30:00+01:00"))).toBe("2026-12");
    expect(lastMonth(new Date("2027-03-15T12:00:00Z"))).toBe("2027-02");
  });

  it("covers the whole month, with the Dutch offset (winter and summer time)", () => {
    expect(monthRange("2027-01")).toEqual({ since: "2027-01-01T00:00:00+01:00", until: "2027-01-31T23:59:59+01:00" });
    expect(monthRange("2027-07")).toEqual({ since: "2027-07-01T00:00:00+02:00", until: "2027-07-31T23:59:59+02:00" });
    expect(monthRange("2027-02").until.startsWith("2027-02-28")).toBe(true);
  });

  it("reads the count of a row", () => {
    expect(countOf({ total: 7, devices: 3 })).toBe(7);
    expect(countOf({ eventData: "x", devices: 3 })).toBe(3);
    expect(countOf({ eventData: "x" })).toBe(0);
  });

  it("asks one breakdown by location per measure and puts licensed locations in the table, also without counts", async () => {
    const asked = [];
    const fake = async (url) => {
      const q = new URL(url).searchParams;
      asked.push(q);
      const filter = q.get("filter");
      const data = filter.includes("Licence opened")
        ? [{ eventData: "demo", total: 4 }, { eventData: "Others", total: 1 }]
        : filter.includes("startswith(eventData/lesson, 'wegwijs-')") && !filter.includes("not ")
          ? [{ eventData: "demo", total: 9 }]
          : [];
      return { ok: true, json: async () => ({ data, query: {}, version: 1 }) };
    };
    const report = await buildReport("2026-12", { token: "t", project: "web", team: "team", fetchImpl: fake });
    expect(asked).toHaveLength(MEASURES.length);
    for (const q of asked) {
      expect(q.getAll("by")).toEqual(["eventData/loc"]);
      expect(q.get("projectId")).toBe("web");
      expect(q.get("slug")).toBe("team");
    }
    const demo = report.rows.find((r) => r.id === "demo");
    expect(demo).toMatchObject({ name: "Demolocatie", opened: 4, wegwijs: 9, knm: 0, exams: 0 });
    const md = toMarkdown(report);
    expect(md).toContain("# Maandoverzicht per locatie, december 2026");
    expect(md).toContain("| Demolocatie | AQLI | 4 | 0 | 9 | 0 | 0 |");
  });

  it("stops with Vercel's answer when a query fails", async () => {
    const fake = async () => ({ ok: false, status: 403, text: async () => "forbidden" });
    await expect(buildReport("2026-12", { token: "t", project: "web", fetchImpl: fake })).rejects.toThrow(/403/);
  });
});
