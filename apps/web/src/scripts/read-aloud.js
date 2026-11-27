// Reading aloud. Dutch is played from recordings made with a Dutch voice (public/audio/nl/<key>.mp3, made by
// scripts/make-audio.py), never with the device's own speech, which on many phones falls back to an English voice.
// Other languages use the browser's speech (Web Speech API), and only when it has a voice for that language. Nothing
// is sent to another service. Loaded on lesson, review, exam and Wegwijs pages:
// - a lesson has one button for the whole text ([data-say-part]); every question (.question) gets its own small button,
//   also questions built later by a script (both in the language of the page);
// - Wegwijs reads Dutch whatever the page language: a small button per word, line and sentence
//   (.say-mini[data-say-text]) and one for the whole conversation ([data-say="dialogue"], the [data-say-line]s in order).
// The file of a text: the first 16 hex digits of the SHA-1 of the text as spoken (norm), as in scripts/audio-texts.mjs.
// window.__nlAudio lets other scripts (roleplay.js) play Dutch the same way.
(() => {
  const vars = JSON.parse(document.currentScript.dataset.vars);
  const lang = document.documentElement.lang || "nl";
  const dutchPage = lang === "nl";
  const synth = window.speechSynthesis;
  let pageVoice = null, current = null, started = false;

  const clean = (s) => s.replace(/[⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
  const norm = (s) => s.replace(/[⁦-⁩​-‏]/g, "").replace(/…/g, " ").replace(/\s+/g, " ").trim();
  const keyOf = async (s) => {
    const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(norm(s)));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
  };

  // Dutch recordings, one after the other; a missing file is skipped.
  const audio = new Audio();
  audio.preload = "auto";
  let queue = [], done = null, run = 0;
  const next = async (id) => {
    if (id !== run) return;
    const text = queue.shift();
    if (text === undefined) { const d = done; done = null; d?.(); return; }
    audio.src = `/audio/nl/${await keyOf(text)}.mp3`;
    if (id !== run) return;
    audio.play().catch(() => next(id));
  };
  audio.addEventListener("ended", () => next(run));
  audio.addEventListener("error", () => next(run));
  const nl = {
    play(parts, onEnd) { nl.stop(); queue = parts.filter((p) => norm(p)); done = onEnd || null; next(++run); },
    stop() { run++; queue = []; done = null; audio.pause(); },
  };
  window.__nlAudio = nl;

  const find = (code) => synth?.getVoices().find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(code.toLowerCase()));
  const label = (btn) => btn.querySelector(".say-label");
  const reset = (btn) => {
    btn.setAttribute("aria-pressed", "false");
    if (label(btn)) label(btn).textContent = btn.dataset.label;
  };
  const stopAll = () => {
    synth?.cancel();
    nl.stop();
    if (current) reset(current);
    current = null;
  };
  /** Dutch from the recordings, other languages with the page's voice; the same button again stops. */
  const speak = (btn) => {
    const was = current === btn;
    stopAll();
    if (was) return;
    const dutch = btn.dataset.say === "nl" || btn.dataset.say === "dialogue" || dutchPage;
    const parts = partsOf(btn);
    if (!parts.length || (!dutch && !pageVoice)) return;
    current = btn;
    btn.setAttribute("aria-pressed", "true");
    if (label(btn)) label(btn).textContent = vars.stop;
    const end = () => { if (current === btn) { reset(btn); current = null; } };
    if (dutch) return nl.play(parts, end);
    const text = parts.join(". ");
    const u = new SpeechSynthesisUtterance(text);
    u.voice = pageVoice;
    u.lang = pageVoice.lang;
    u.rate = 0.9;
    u.onend = u.onerror = end;
    synth.speak(u);
  };
  const textOf = (el) => clean(el.dataset.sayText ?? el.textContent);
  const partsOf = (btn) => {
    const kind = btn.dataset.say;
    if (kind === "lesson") return [...document.querySelectorAll("[data-say-part]")].map(textOf);
    if (kind === "dialogue") return [...document.querySelectorAll("[data-say-line]")].map(textOf);
    if (kind === "nl") return [clean(btn.dataset.sayText || "")];
    const q = btn.closest(".question");
    if (!q) return [];
    const prompt = clean(q.querySelector(".q-prompt")?.textContent || "");
    // Each option with its letter: "A", then the option.
    const options = [...q.querySelectorAll(".option")].flatMap((o) => {
      const key = clean(o.querySelector(".option-key")?.textContent || "");
      const text = clean([...o.childNodes].filter((n) => !n.classList?.contains("option-key")).map((n) => n.textContent).join(" "));
      return key ? [key, text] : [text];
    });
    return [prompt, ...options];
  };
  const icon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none"/></svg>';
  const make = (text, kind) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "say-btn";
    b.dataset.say = kind;
    b.dataset.label = text;
    b.setAttribute("aria-pressed", "false");
    b.innerHTML = `${icon}<span class="say-label"></span>`;
    label(b).textContent = text;
    return b;
  };
  const readable = () => dutchPage || pageVoice;
  const addToQuestions = (root) => {
    if (!readable()) return;
    for (const q of root.querySelectorAll ? root.querySelectorAll(".question") : []) {
      if (q.querySelector(":scope > .say-btn")) continue;
      q.prepend(make(vars.question, "q"));
    }
  };

  const start = () => {
    if (!dutchPage && synth && window.SpeechSynthesisUtterance) pageVoice ||= find(lang);
    if (readable()) document.documentElement.dataset.say = "";
    for (const b of document.querySelectorAll('[data-say="lesson"]')) if (readable()) { b.hidden = false; b.dataset.label = label(b).textContent; }
    for (const b of document.querySelectorAll('[data-say="dialogue"], .say-mini')) { b.hidden = false; if (label(b)) b.dataset.label = label(b).textContent; }
    addToQuestions(document);
    if (started) return;
    started = true;
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && (n.matches?.(".question") ? addToQuestions(n.parentNode) : addToQuestions(n))))).observe(document.body, { childList: true, subtree: true });
    document.addEventListener("click", (e) => {
      const b = e.target.closest?.(".say-btn, .say-mini");
      if (b && b.dataset.say) speak(b);
    });
    addEventListener("pagehide", stopAll);
  };
  start();
  synth?.addEventListener?.("voiceschanged", start);
})();
