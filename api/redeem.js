/**
 * Check a code: GET /api/redeem?code=<code> → { ok: true, until } or { ok: false, status }.
 *
 * - A location's licence code (the QR code, api/_licence.js): its signature and the list in _licences.js decide;
 *   the answer also names the location ({ loc, name }). Needs only ACCESS_SECRET.
 * - A payment code (the buy page, api/_access.js): its signature proves it was made here; Mollie says whether its
 *   payment is paid (and not refunded).
 */
import { OFFER } from "../apps/web/src/config/offer.js";
import { accessFromPayment, mollie, readCode } from "./_access.js";
import { licenceAccess, readLicence } from "./_licence.js";
import { LICENCES } from "./_licences.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "method" });
  }
  const secret = process.env.ACCESS_SECRET;
  if (!secret) return res.status(503).json({ ok: false, status: "unconfigured" });
  const loc = readLicence(req.query?.code, secret);
  if (loc) return res.status(200).json(licenceAccess(loc, LICENCES, Date.now()));
  if (!process.env.MOLLIE_API_KEY) return res.status(503).json({ ok: false, status: "unconfigured" });
  const id = readCode(req.query?.code, secret);
  if (!id) return res.status(400).json({ ok: false, status: "invalid" });
  try {
    const p = await mollie(`/payments/${id}`);
    return res.status(200).json(accessFromPayment(p, OFFER.days));
  } catch (e) {
    console.error("redeem", e?.message);
    return res.status(502).json({ ok: false, status: "error" });
  }
}
