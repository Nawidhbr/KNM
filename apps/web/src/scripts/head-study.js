// Loaded by BaseLayout.astro, in <head>, right after /<locale>/study-data.js (lib/study-data.ts).
// The study path: a lesson opens when the one before it in its theme has at least two stars (7/10 on its test).
// Scores live in this browser only, and so does bought access (`access`). Sets data-locked / data-passed on <html> before paint, so a locked lesson never
// flashes its content.
(() => {
  // Counting steps without cookies (Vercel Web Analytics custom events, live site only): a test finished, the practice
  // exam finished, a purchase started and completed. Nothing about the reader; the queue is read by /_vercel/insights.
  // A reader who came in through a location's QR code has its location id added (`loc`), so the monthly overview per
  // location (docs/ARCHITECTURE.md) can count its lessons, Wegwijs tests and exams; nothing else about them is sent.
  window.va = window.va || ((...params) => { (window.vaq = window.vaq || []).push(params); });
  window.__track = (name, data) => {
    try {
      let loc;
      try { const l = JSON.parse(localStorage.getItem("licence") || "null"); if (l && l.loc && l.until > Date.now()) loc = l.loc; } catch {}
      window.va("event", { name, data: loc && !(data && data.loc) ? { ...(data || {}), loc } : data });
    } catch {}
  };
  const { path, gates, tracks, paid = [], paidW = [] } = window.__studyVars || { path: [], gates: {}, tracks: [] };
  try {
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "") ?? d; } catch { return d; } };
    const scores = read("scores", {});
    const visited = new Set(read("visited", []));
    const { stars } = window.__progress;
    const pr = window.__progress.progress({ path, tracks }, scores, visited);
    const root = document.documentElement;
    window.__study = { path, gates, scores, stars, tracks: pr.tracks, info: pr.info, blocker: pr.blocker, bookDone: pr.bookDone };
    window.__q = (x) => (["ar", "fa-af"].includes(root.lang) ? `«${x}»` : `“${x}”`);
    // Paid access: data-access on every page once bought (hides the offers); data-paywall on the pages of a theme that
    // needs access while there is none (shows the offer instead of the lesson).
    // Access is bought (`access`, the buy page) or given by a location's licence (`licence`, the start page).
    const access = window.__progress.hasAccess(read("access", null), Date.now()) || window.__progress.hasAccess(read("licence", null), Date.now());
    if (access) root.dataset.access = "";
    const theme = location.pathname.match(/\/study\/([a-z-]+)\/(?:\d+\/)?$/);
    if (theme && paid.includes(theme[1]) && !access) root.dataset.paywall = "";
    const unit = location.pathname.match(/\/wegwijs\/([a-z-]+)\/\d+\/$/);
    if (unit && paidW.includes(unit[1]) && !access) root.dataset.paywall = "";
    // The practice exam draws on every theme, so it needs access too while selling is on.
    if (/\/exam\/$/.test(location.pathname) && paid.length && !access) root.dataset.paywall = "";
    // So does the staff part (session plans and presentations for group sessions), which comes with a licence.
    if (/\/staff\//.test(location.pathname) && paid.length && !access) root.dataset.paywall = "";
    // Smart review: every answer to a question (lesson test, review, exam) is passed here; wrong ones come back later.
    window.__review = (id, ok) => {
      try {
        const all = read("review", {});
        const next = window.__progress.reviewAfter(all[id], ok, Date.now());
        if (next) all[id] = next; else delete all[id];
        localStorage.setItem("review", JSON.stringify(all));
      } catch {}
    };
    const lesson = location.pathname.match(/\/study\/([a-z-]+)\/(\d+)\/$/);
    if (lesson) {
      const x = pr.info(`${lesson[1]}-${lesson[2]}`);
      if (!x.open) root.dataset.locked = "term";
      if (x.done) root.dataset.passed = "";
    }
  } catch (e) { window.__report?.(e, "head-study"); }
})();
