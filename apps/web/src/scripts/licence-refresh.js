// Loaded by BaseLayout.astro on every page. A licence of a location (`licence` in localStorage, kept by start.js)
// gives at most a month of access; once a week, while online, this asks /api/redeem whether the location's licence
// still runs and renews it, or removes it when the licence has ended. Only the location's code is sent.
(() => {
  const WEEK = 7 * 86400000;
  let l;
  try {
    l = JSON.parse(localStorage.getItem("licence") || "null");
  } catch {
    return;
  }
  if (!l || typeof l.code !== "string" || !navigator.onLine) return;
  const now = Date.now();
  if (Number.isFinite(l.checked) && now - l.checked < WEEK && Number.isFinite(l.until) && l.until - now > WEEK) return;
  fetch(`/api/redeem?code=${encodeURIComponent(l.code)}`, { headers: { Accept: "application/json" } })
    .then((r) => r.json().catch(() => ({})))
    .then((b) => {
      if (b.ok && Number.isFinite(b.until) && b.loc) {
        localStorage.setItem("licence", JSON.stringify({ ...l, until: b.until, loc: b.loc, name: b.name || l.name || "", checked: Date.now() }));
      } else if (["expired", "unknown", "invalid"].includes(b.status)) {
        localStorage.removeItem("licence");
      }
    })
    .catch(() => {});
})();
