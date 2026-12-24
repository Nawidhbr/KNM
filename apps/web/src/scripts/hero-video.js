// Loaded by the home page right after its short film (a file, not inline, because of the CSP; see CLAUDE.md).
// A reader who asked for less motion gets the film's last frame as a still and nothing plays.
try {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const v of document.querySelectorAll("video[data-still]")) {
      v.removeAttribute("autoplay");
      v.pause();
      v.preload = "none";
      v.poster = v.dataset.still;
      for (const s of v.querySelectorAll("source")) s.remove();
      v.load();
    }
  }
} catch {}
