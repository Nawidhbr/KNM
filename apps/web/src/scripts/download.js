// The download page (pages/[locale]/download.astro): asks the service worker (pages/sw.js.ts) by message how much of
// this language is saved, and to save the rest, with the recordings if chosen; shows its progress messages.
(() => {
  const root = document.querySelector("[data-download]");
  if (!root) return;
  const { locale, texts: T } = JSON.parse(root.dataset.vars);
  const $ = (s) => root.querySelector(s);
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  const msg = $("[data-msg]");
  const say = (text, kind = "") => { msg.hidden = !text; msg.textContent = text || ""; msg.dataset.kind = kind; };
  const button = $("[data-start]");
  const bar = $("[data-progress]");
  const withAudio = $("[data-with-audio]");
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (ios && !standalone) $("[data-iphone]").hidden = false;

  if (!("serviceWorker" in navigator) || !("caches" in window)) return say(T.unsupported, "warn");
  let worker = null;
  let busy = false;
  const status = () => worker?.postMessage({ type: "status", lang: locale });

  navigator.serviceWorker.addEventListener("message", (e) => {
    const d = e.data || {};
    if (d.type === "status") {
      $("[data-st-pages]").textContent = fill(T.pages, { n: d.pages.have, m: d.pages.total });
      $("[data-st-audio]").textContent = fill(T.audio, { n: d.audio.have, m: d.audio.total });
      if (!busy) button.disabled = false;
    } else if (d.type === "progress") {
      bar.hidden = false;
      bar.max = d.total || 1;
      bar.value = d.done;
      say(fill(d.phase === "audio" ? T.busyAudio : T.busyPages, { n: d.done, m: d.total }));
    } else if (d.type === "done") {
      busy = false;
      button.disabled = false;
      bar.hidden = true;
      if (d.failed) say(navigator.onLine ? T.failed : T.offline, "warn");
      else say(withAudio.checked ? T.done : T.doneNoAudio, "ok");
      window.__track?.("Downloaded", { audio: withAudio.checked ? "yes" : "no" });
      status();
    }
  });

  button.addEventListener("click", () => {
    if (!worker) return;
    if (!navigator.onLine) return say(T.offline, "warn");
    busy = true;
    button.disabled = true;
    // Ask the browser to keep what is saved, also when space runs low (granted to installed apps, mostly).
    navigator.storage?.persist?.().catch(() => {});
    say(fill(T.busyPages, { n: 0, m: "…" }));
    worker.postMessage({ type: "download", lang: locale, audio: withAudio.checked });
  });

  // The service worker may not be there yet on a first visit: wait for it, and say so if it takes long.
  const slow = setTimeout(() => { if (!worker) say(T.waiting); }, 4000);
  navigator.serviceWorker.ready.then((reg) => {
    clearTimeout(slow);
    worker = reg.active;
    say("");
    status();
  });
})();
