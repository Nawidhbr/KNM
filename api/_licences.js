/**
 * The locations with a licence (an organisation pays; all its residents have everything open). One entry per location:
 *
 * - id: lower-case letters, digits and hyphens (2–40); it is part of the QR code, so never change it once printed.
 * - org: the organisation that has the licence; name: the location as residents know it (shown on the start page).
 * - from, until: the licence period (until is the last day, inclusive, Europe/Amsterdam).
 *
 * A location is ended by setting `until` to the last day; residents' browsers check again every week, so their
 * access stops within about a month (api/_licence.js). Make the QR code and poster with `npm run licence -- <id>`.
 * Not a function on Vercel (the name starts with "_"), and never sent to the browser as a whole.
 */
export const LICENCES = [
  // For demonstrations to organisations and for testing: scan it to see what a resident sees.
  { id: "demo", org: "AQLI", name: "Demolocatie", from: "2026-12-01", until: "2027-12-31" },
];
