// "Send the app": the phone's share sheet where there is one, otherwise the link is copied (components/ShareApp.astro).
(() => {
  for (const b of document.querySelectorAll("[data-share-app]:not([data-ready])")) {
    b.dataset.ready = "";
    const status = b.closest(".share-app")?.querySelector(".share-status");
    b.addEventListener("click", async () => {
      const { url, text, copied } = b.dataset;
      if (navigator.share) {
        try { await navigator.share({ text, url }); } catch { /* closed by the reader */ }
        return;
      }
      try {
        await navigator.clipboard.writeText(`${text} ${url}`);
        if (status) status.textContent = copied;
      } catch (e) {
        window.__report?.(e, "share-app");
        if (status) status.textContent = url;
      }
    });
  }
})();
