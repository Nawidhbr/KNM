// Loaded by the start page (pages/[locale]/start.astro), where a location's QR code leads: /<locale>/start/?l=<code>.
// Checks the code with /api/redeem (api/_licence.js) and keeps the licence in this browser as `licence`
// ({ code, until, loc, name, checked }); head-study.js reads it on every page and licence-refresh.js renews it weekly.
(() => {
  const root = document.querySelector("[data-start]");
  if (!root) return;
  const { texts } = JSON.parse(root.dataset.vars);
  const $ = (s) => root.querySelector(s);
  const status = $("[data-status]");
  const say = (text, kind = "") => {
    status.hidden = !text;
    status.textContent = text || "";
    status.dataset.kind = kind;
  };
  const fill = (s, name) => s.replaceAll("{name}", name);
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem("licence") || "null");
    } catch {
      return null;
    }
  };
  const active = (x) => Boolean(x && typeof x.code === "string" && Number.isFinite(x.until) && x.until > Date.now());
  const welcome = (name) => {
    say("");
    $("[data-welcome]").hidden = false;
    $("[data-welcome-text]").textContent = fill(texts.welcome, name);
    $("[data-renews]").textContent = fill(texts.renews, name);
    document.documentElement.dataset.access = "";
  };

  const code = (new URLSearchParams(location.search).get("l") || "").trim();
  const have = read();
  if (!code) {
    if (active(have)) welcome(have.name || "");
    return;
  }
  const same = active(have) && have.code === code;
  if (same) welcome(have.name || "");
  else say(texts.checking);

  fetch(`/api/redeem?code=${encodeURIComponent(code)}`, { headers: { Accept: "application/json" } })
    .then((r) => r.json().catch(() => ({})))
    .then((b) => {
      if (b.ok && Number.isFinite(b.until) && b.loc) {
        try {
          localStorage.setItem("licence", JSON.stringify({ code, until: b.until, loc: b.loc, name: b.name || "", checked: Date.now() }));
        } catch {}
        // The code leaves the address bar; the language buttons and every other page find the licence in this browser.
        history.replaceState(null, "", location.pathname);
        // Counted per location, without anything about the reader (Vercel Web Analytics, live site only).
        if (!same) window.__track?.("Licence opened", { loc: b.loc });
        return welcome(b.name || "");
      }
      if ((b.status === "expired" || b.status === "unknown") && have && have.code === code) {
        try {
          localStorage.removeItem("licence");
        } catch {}
        $("[data-welcome]").hidden = true;
      }
      // A payment code (ok, but no location) does not belong here either.
      say(texts[b.ok ? "invalid" : b.status] || texts.error, "warn");
    })
    .catch((e) => {
      window.__report?.(e, "start");
      if (!same) say(texts.error, "warn");
    });
})();
