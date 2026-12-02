// Loaded by BaseLayout.astro (moved out of the page so browsers cache it; see CLAUDE.md). The service worker saves the
// pages of the reader's language: the first part of the address (fa-af, not the html lang "fa-AF").
if ("serviceWorker" in navigator && location.hostname !== "localhost") {
  const lang = location.pathname.split("/")[1] || "nl";
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js?lang=" + encodeURIComponent(lang)).catch(() => {}));
}
