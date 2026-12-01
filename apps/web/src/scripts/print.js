// The product sheet (pages/[locale]/organisations/sheet.astro): the button opens the browser's print dialog, where
// the page can also be saved as a PDF.
document.querySelector("[data-print]")?.addEventListener("click", () => window.print());
