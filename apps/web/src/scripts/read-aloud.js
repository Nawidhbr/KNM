// Reading aloud with the browser's own speech (Web Speech API): nothing is sent to us or to another service by this
// site. Loaded on lesson, review, exam and Wegwijs pages. A button appears only when the browser has a voice for the
// language it reads, so Dutch is never read with an English voice:
// - a lesson has one button for the whole text ([data-say-part]); every question (.question) gets its own small button,
//   also questions built later by a script (both in the language of the page);
// - Wegwijs reads Dutch whatever the page language: a small button per word, line and sentence
//   (.say-mini[data-say-text]) and one for the whole conversation ([data-say="dialogue"], the [data-say-line]s in order).
(() => {
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) return;
  const vars = JSON.parse(document.currentScript.dataset.vars);
  const lang = document.documentElement.lang || "nl";
  let pageVoice = null, nlVoice = null, current = null, started = false;

  const clean = (s) => s.replace(/[⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
  const find = (code) => synth.getVoices().find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(code.toLowerCase()));
  const label = (btn) => btn.querySelector(".say-label");
  const stopAll = () => {
    synth.cancel();
    if (current) {
      current.setAttribute("aria-pressed", "false");
      if (label(current)) label(current).textContent = current.dataset.label;
    }
    current = null;
  };
  /** Speaks the parts one after the other with the voice given; the same button again stops. */
  const speak = (btn, parts, voice) => {
    const was = current === btn;
    stopAll();
    if (was || !parts.length || !voice) return;
    current = btn;
    btn.setAttribute("aria-pressed", "true");
    if (label(btn)) label(btn).textContent = vars.stop;
    parts.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = btn.dataset.say === "lesson" || btn.dataset.say === "q" ? 0.9 : 0.8;
      if (i === parts.length - 1) u.onend = u.onerror = () => { if (current === btn) stopAll(); };
      synth.speak(u);
    });
  };
  const partsOf = (btn) => {
    const kind = btn.dataset.say;
    if (kind === "lesson") return [[...document.querySelectorAll("[data-say-part]")].map((x) => clean(x.textContent)).join(". ")];
    if (kind === "dialogue") return [...document.querySelectorAll("[data-say-line]")].map((x) => clean(x.textContent));
    if (kind === "nl") return [clean(btn.dataset.sayText || "")];
    const q = btn.closest(".question");
    if (!q) return [];
    const prompt = clean(q.querySelector(".q-prompt")?.textContent || "");
    const options = [...q.querySelectorAll(".option")].map((o) => clean(o.textContent).replace(/^([A-G])\s*/, "$1: "));
    return [[prompt, ...options].join(". ")];
  };
  const voiceOf = (btn) => (btn.dataset.say === "nl" || btn.dataset.say === "dialogue" ? nlVoice : pageVoice);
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
  const addToQuestions = (root) => {
    if (!pageVoice) return;
    for (const q of root.querySelectorAll ? root.querySelectorAll(".question") : []) {
      if (q.querySelector(":scope > .say-btn")) continue;
      q.prepend(make(vars.question, "q"));
    }
  };

  const start = () => {
    pageVoice ||= find(lang);
    nlVoice ||= find("nl");
    if (!pageVoice && !nlVoice) return;
    if (pageVoice) document.documentElement.dataset.say = "";
    for (const b of document.querySelectorAll('[data-say="lesson"]')) if (pageVoice) { b.hidden = false; b.dataset.label = label(b).textContent; }
    for (const b of document.querySelectorAll('[data-say="dialogue"], .say-mini')) if (nlVoice) { b.hidden = false; if (label(b)) b.dataset.label = label(b).textContent; }
    addToQuestions(document);
    if (started) return;
    started = true;
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && (n.matches?.(".question") ? addToQuestions(n.parentNode) : addToQuestions(n))))).observe(document.body, { childList: true, subtree: true });
    document.addEventListener("click", (e) => {
      const b = e.target.closest?.(".say-btn, .say-mini");
      if (b) speak(b, partsOf(b), voiceOf(b));
    });
    addEventListener("pagehide", stopAll);
  };
  start();
  synth.addEventListener?.("voiceschanged", start);
})();
