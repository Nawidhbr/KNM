/**
 * Licences per location, without a database. The QR code of a location opens /<locale>/start/?l=<code>, where the code
 * is the location's id with a signature: `<id>.<sig>`, sig = HMAC-SHA256(ACCESS_SECRET, "loc:" + id), base64url, 22
 * characters (the "loc:" prefix keeps it apart from the payment codes in _access.js). Only this server can make one,
 * so a location's code cannot be guessed; whether it still gives access is decided by the list in _licences.js.
 *
 * Access from a licence lasts at most REFRESH_DAYS and never beyond the licence's last day; the reader's browser asks
 * again every week (scripts/licence-refresh.js), so a licence that ends stops giving access within a month.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const REFRESH_DAYS = 30;
const DAY = 86400000;
export const ID = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

const sign = (id, secret) => createHmac("sha256", secret).update(`loc:${id}`).digest("base64url").slice(0, 22);

export const licenceCode = (id, secret) => `${id}.${sign(id, secret)}`;

/** The location id of a valid licence code, or null. Payment codes (tr_…) are never licence codes. */
export function readLicence(code, secret) {
  const m = String(code || "").trim().match(/^([a-z0-9-]+)\.([A-Za-z0-9_-]{22})$/);
  if (!m || !ID.test(m[1]) || !secret) return null;
  const a = Buffer.from(m[2]);
  const b = Buffer.from(sign(m[1], secret));
  return a.length === b.length && timingSafeEqual(a, b) ? m[1] : null;
}

/** The end of a day (YYYY-MM-DD) in the Netherlands, in ms: midnight at the start of the next day, Amsterdam time. */
export function endOfDay(date) {
  const m = String(date || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return NaN;
  const next = Date.UTC(+m[1], +m[2] - 1, +m[3] + 1);
  // Amsterdam is UTC+1 in winter and UTC+2 in summer: find the offset that day from the time zone database.
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date(next));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 1);
  return next - hour * 3600000;
}

/**
 * What a location's licence gives now: { ok: true, until, loc, name } or { ok: false, status: "unknown" | "expired" }.
 * A licence that has not started yet counts as unknown.
 */
export function licenceAccess(id, list, now) {
  const entry = list.find((x) => x.id === id);
  if (!entry) return { ok: false, status: "unknown" };
  const start = endOfDay(entry.from) - DAY;
  const end = endOfDay(entry.until);
  if (!Number.isFinite(end) || (Number.isFinite(start) && now < start)) return { ok: false, status: "unknown" };
  if (now >= end) return { ok: false, status: "expired" };
  return { ok: true, until: Math.min(end, now + REFRESH_DAYS * DAY), loc: entry.id, name: entry.name };
}
