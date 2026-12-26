// Loaded by BaseLayout.astro. The settings menu (theme) and the progress marks on lesson lists.
const themeButton = document.getElementById("theme-toggle");
const currentTheme = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const syncTheme = () => themeButton.setAttribute("aria-checked", String(currentTheme() === "dark"));
syncTheme();
themeButton.addEventListener("click", () => {
  const next = currentTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch {}
  syncTheme();
});

// Help translations (config/help.ts): the switch in this menu and the button on a lesson turn one language on or off,
// for every page (localStorage `help`, applied before paint by head-settings.js).
(() => {
  const root = document.documentElement;
  const switches = [...document.querySelectorAll("[data-help-switch]")];
  // data-help holds the codes turned on, separated by spaces (Dari on the Dutch pages, Dutch on the Dari pages).
  const codes = () => (root.dataset.help || "").split(" ").filter(Boolean);
  const sync = () => {
    switches.forEach((b) => b.setAttribute(b.getAttribute("role") === "switch" ? "aria-checked" : "aria-pressed", String(codes().includes(b.dataset.helpSwitch))));
    // The picker on a lesson shows which languages are on (components/HelpPicker.astro).
    for (const pick of document.querySelectorAll(".help-pick")) {
      const on = [...pick.querySelectorAll("[data-help-switch]")].filter((b) => codes().includes(b.dataset.helpSwitch));
      const cur = pick.querySelector("[data-help-current]");
      if (cur) cur.textContent = on.map((b) => b.textContent.trim()).join(", ");
    }
  };
  for (const b of switches) {
    b.addEventListener("click", () => {
      const code = b.dataset.helpSwitch;
      const on = !codes().includes(code);
      const next = on ? [...codes(), code] : codes().filter((c) => c !== code);
      if (next.length) root.dataset.help = next.join(" "); else delete root.dataset.help;
      try { if (next.length) localStorage.setItem("help", next.join(" ")); else localStorage.removeItem("help"); } catch {}
      window.__track?.("Help translation", { lang: code, on: on ? "yes" : "no" });
      sync();
      const pick = b.closest(".help-pick");
      if (pick && on) pick.open = false;
    });
  }
  sync();
})();

// Progress, kept only in this browser: lessons passed (with their stars), the current one, locked ones.
(() => {
  const study = window.__study;
  if (!study) return;
  const starText = (n) => "★".repeat(n) + "☆".repeat(3 - n);
  // Every link to a lesson that has not opened yet gets a lock.
  for (const l of document.querySelectorAll('main a[href*="/study/"]')) {
    if (l.closest(".path")) continue;
    const m = new URL(l.href, location.href).pathname.match(/\/study\/([^/]+)\/(\d+)\/$/);
    if (m && !study.info(`${m[1]}-${m[2]}`).open) l.dataset.lock = "";
  }
  // The lesson lists of a theme page.
  for (const a of document.querySelectorAll(".path a[data-slug]")) {
    const slug = a.dataset.slug;
    const x = study.info(slug);
    if (x.done) a.dataset.state = "done";
    else if (x.next && x.open) a.dataset.state = "current";
    else if (!x.open) a.dataset.state = "locked";
    const s = a.querySelector(".stars");
    const score = study.scores[slug];
    if (s && typeof score === "number") {
      const n = study.stars(score);
      s.dataset.n = String(n);
      s.textContent = starText(n);
      s.title = s.dataset.label.replace("{n}", n);
      s.hidden = false;
    }
  }
  // Wegwijs lists: no locks, only the stars of a situation once its test is taken.
  for (const a of document.querySelectorAll(".ww-path a[data-wslug]")) {
    const score = study.scores[a.dataset.wslug];
    if (typeof score !== "number") continue;
    const n = study.stars(score);
    if (n >= 2) a.dataset.state = "done";
    const s = a.querySelector(".stars");
    if (s) { s.dataset.n = String(n); s.textContent = starText(n); s.title = s.dataset.label.replace("{n}", n); s.hidden = false; }
  }
  // Theme cards and theme pages: "n of m passed" and the button to continue.
  for (const el of document.querySelectorAll("[data-theme-progress]")) {
    const tr = study.tracks[el.dataset.themeProgress];
    if (!tr) continue;
    const done = tr.lessons.filter((p) => tr.done.has(p.s)).length;
    const count = el.querySelector("[data-count]");
    if (count && done) { count.textContent = count.dataset.text.replace("{n}", done).replace("{m}", tr.lessons.length); count.hidden = false; }
    const go = el.querySelector("[data-continue]");
    if (go && done) {
      const all = done === tr.lessons.length;
      go.textContent = all ? go.dataset.done : go.dataset.label.replace("{n}", tr.next.split("-").pop());
      if (!all) go.href = go.href.replace(/\/\d+\/$/, `/${tr.next.split("-").pop()}/`);
    }
  }
  // The home page: continue with the next lesson of the theme last studied.
  const cta = document.querySelector("[data-home-continue]");
  if (cta) {
    const started = Object.values(study.tracks).filter((tr) => tr.lessons.some((p) => study.scores[p.s] != null));
    const tr = started.find((x) => x.lessons.some((p) => !x.done.has(p.s)));
    if (tr) {
      const step = tr.lessons.find((p) => p.s === tr.next);
      const id = Object.keys(study.tracks).find((k) => study.tracks[k] === tr);
      cta.href = cta.href.replace(/study\/.*$/, `study/${id}/${tr.next.split("-").pop()}/`);
      cta.textContent = cta.dataset.label.replace("{name}", step?.n || "");
    }
  }
})();

// The language button in the header opens the settings menu at its list of languages.
(() => {
  const menu = document.getElementById("settings");
  const target = document.getElementById("settings-lang");
  for (const b of document.querySelectorAll("[data-to-lang]")) {
    b.addEventListener("click", () => requestAnimationFrame(() => { try { target?.scrollIntoView({ block: "start" }); } catch {} }));
  }
})();
