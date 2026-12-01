// The presentation of the staff part (components/Deck.astro): one slide at a time, with the buttons or the keys
// (arrows, space, Page Up/Down: next/previous; F: full screen; A: show the answer of a question). The slide is kept
// in the address (#3), so a reload stays on it; the chosen translation is kept in this browser (`deck-tr`).
(() => {
  const deck = document.querySelector("[data-deck]");
  if (!deck) return;
  const { slide: posText } = JSON.parse(deck.dataset.vars);
  const slides = [...deck.querySelectorAll("[data-slide]")];
  const pos = deck.querySelector("[data-deck-pos]");
  const prev = deck.querySelector("[data-deck-prev]");
  const next = deck.querySelector("[data-deck-next]");
  const tr = deck.querySelector("[data-deck-tr]");
  let at = 0;

  const show = (i, push = true) => {
    at = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((s, k) => (s.hidden = k !== at));
    pos.textContent = posText.replace("{n}", at + 1).replace("{m}", slides.length);
    prev.disabled = at === 0;
    next.disabled = at === slides.length - 1;
    window.__nlAudio?.stop();
    if (push) history.replaceState(null, "", `#${at + 1}`);
  };
  const reveal = () => {
    const q = slides[at].querySelector("[data-q]");
    if (!q) return;
    const right = Number(q.dataset.answer);
    q.querySelector(`[data-option="${right}"]`)?.classList.add("is-right");
    q.querySelector("[data-expl]").hidden = false;
    q.querySelector("[data-reveal]").hidden = true;
  };
  const full = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else deck.requestFullscreen?.().catch(() => {});
  };

  prev.addEventListener("click", () => show(at - 1));
  next.addEventListener("click", () => show(at + 1));
  deck.querySelector("[data-deck-full]").addEventListener("click", full);
  deck.addEventListener("click", (e) => { if (e.target.closest("[data-reveal]")) reveal(); });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest?.("select, input, textarea") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); show(at + 1); }
    else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); show(at - 1); }
    else if (e.key === "f" || e.key === "F") full();
    else if (e.key === "a" || e.key === "A") reveal();
    else if (e.key === "Home") show(0);
    else if (e.key === "End") show(slides.length - 1);
  });

  const setTr = (code) => {
    if (code) deck.dataset.tr = code;
    else delete deck.dataset.tr;
    try { localStorage.setItem("deck-tr", code); } catch {}
  };
  try { tr.value = localStorage.getItem("deck-tr") || ""; } catch {}
  if (![...tr.options].some((o) => o.value === tr.value)) tr.value = "";
  setTr(tr.value);
  tr.addEventListener("change", () => setTr(tr.value));

  const fromHash = () => show((Number(location.hash.slice(1)) || 1) - 1, false);
  addEventListener("hashchange", fromHash);
  fromHash();
})();
