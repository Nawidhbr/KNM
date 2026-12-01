import { describe, expect, it, vi } from "vitest";
import { ID, REFRESH_DAYS, endOfDay, licenceAccess, licenceCode, readLicence } from "../../../api/_licence.js";
import { LICENCES } from "../../../api/_licences.js";
import { makeCode, readCode } from "../../../api/_access.js";

const DAY = 86400000;
const secret = "test-secret";

describe("licence codes", () => {
  it("reads back what it makes", () => {
    const code = licenceCode("azc-leeuwarden", secret);
    expect(code).toMatch(/^azc-leeuwarden\.[A-Za-z0-9_-]{22}$/);
    expect(readLicence(code, secret)).toBe("azc-leeuwarden");
    expect(readLicence(` ${code}\n`, secret)).toBe("azc-leeuwarden");
  });
  it("refuses another location, a changed signature, another secret or no secret", () => {
    const code = licenceCode("demo", secret);
    expect(readLicence(code.replace("demo", "demi"), secret)).toBe(null);
    expect(readLicence(code.slice(0, -1) + (code.endsWith("A") ? "B" : "A"), secret)).toBe(null);
    expect(readLicence(code, "other")).toBe(null);
    expect(readLicence(code, "")).toBe(null);
    expect(readLicence("demo", secret)).toBe(null);
  });
  it("never mixes up licence and payment codes", () => {
    const pay = makeCode("tr_WDqYK6vllg", secret);
    expect(readLicence(pay, secret)).toBe(null);
    expect(readCode(licenceCode("demo", secret), secret)).toBe(null);
    // A location named like a payment id still gets another signature than that payment.
    expect(licenceCode("tr", secret).split(".")[1]).not.toBe(pay.split(".")[1]);
  });
});

describe("the end of a licence day", () => {
  it("is midnight in the Netherlands, in winter and in summer", () => {
    expect(new Date(endOfDay("2027-12-31")).toISOString()).toBe("2027-12-31T23:00:00.000Z");
    expect(new Date(endOfDay("2027-07-15")).toISOString()).toBe("2027-07-15T22:00:00.000Z");
    expect(endOfDay("31-12-2027")).toBeNaN();
  });
});

describe("licenceAccess", () => {
  const list = [{ id: "azc-test", org: "COA", name: "AZC Test", from: "2027-01-01", until: "2027-06-30" }];
  const mid = Date.UTC(2027, 2, 1, 12);
  it("gives a month at most, with the location's name", () => {
    expect(licenceAccess("azc-test", list, mid)).toEqual({ ok: true, until: mid + REFRESH_DAYS * DAY, loc: "azc-test", name: "AZC Test" });
  });
  it("never beyond the licence's last day", () => {
    const late = Date.UTC(2027, 5, 20, 12);
    expect(licenceAccess("azc-test", list, late)).toMatchObject({ ok: true, until: endOfDay("2027-06-30") });
  });
  it("says when a licence has ended, and knows no other or future location", () => {
    expect(licenceAccess("azc-test", list, endOfDay("2027-06-30"))).toEqual({ ok: false, status: "expired" });
    expect(licenceAccess("azc-other", list, mid)).toEqual({ ok: false, status: "unknown" });
    expect(licenceAccess("azc-test", list, Date.UTC(2026, 11, 1))).toEqual({ ok: false, status: "unknown" });
  });
});

describe("the list of licences", () => {
  it("has unique, valid ids and real dates, with a name and an organisation", () => {
    const ids = LICENCES.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of LICENCES) {
      expect(ID.test(l.id), l.id).toBe(true);
      expect(l.name && l.org, l.id).toBeTruthy();
      expect(Number.isFinite(endOfDay(l.from)) && Number.isFinite(endOfDay(l.until)), l.id).toBe(true);
      expect(endOfDay(l.until) > endOfDay(l.from), l.id).toBe(true);
    }
  });
});

describe("api/redeem with a licence code", () => {
  const call = async (code) => {
    const { default: handler } = await import("../../../api/redeem.js");
    const out = { status: 0, body: null, headers: {} };
    const res = {
      setHeader: (k, v) => (out.headers[k] = v),
      status(n) { out.status = n; return this; },
      json(b) { out.body = b; return this; },
    };
    await handler({ method: "GET", query: { code } }, res);
    return out;
  };
  it("answers from the list, without Mollie", async () => {
    process.env.ACCESS_SECRET = secret;
    delete process.env.MOLLIE_API_KEY;
    // Inside the demo licence's period, whatever today is.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(endOfDay(LICENCES.find((l) => l.id === "demo").from));
    const ok = await call(licenceCode("demo", secret));
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ ok: true, loc: "demo", name: "Demolocatie" });
    expect(ok.headers["Cache-Control"]).toBe("no-store");
    const unknown = await call(licenceCode("nowhere", secret));
    expect(unknown.body).toEqual({ ok: false, status: "unknown" });
    // A payment code still needs Mollie.
    expect((await call(makeCode("tr_WDqYK6vllg", secret))).status).toBe(503);
    delete process.env.ACCESS_SECRET;
    vi.useRealTimers();
  });
});
