import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { SITE, PREVIEW_LOCALES } from "./src/config/site.ts";

const site = (process.env.SITE_URL ?? "https://www.nederlands.app").replace(/\/+$/, "");

export default defineConfig({
  site,
  trailingSlash: "always",
  build: { format: "directory" },
  // Scripts are never inlined into the page: a strict Content-Security-Policy (vercel.json) allows only files from this site.
  vite: { build: { assetsInlineLimit: 0 } },
  integrations: [
    sitemap({
      // The root only redirects; the offline page is a fallback; the buy, terms and start pages are not indexed.
      // Parts not yet translated into Dari show the Dutch there (UNTRANSLATED in src/i18n/index.ts): left out.
      filter: (page) => page !== `${site}/` && !/\/(offline|unlock|terms|transfer|start|download)\/$/.test(page) && !/\/(fa-af|ar|tr|ti|kmr|ckb|fa|so|es|fr)\/(organisations\/privacy|organisations\/sheet|accessibility)\//.test(page)
        // Languages built for review only (PREVIEW_LOCALES) are never in the sitemap.
        && !/\/staff\//.test(page)
        && !PREVIEW_LOCALES.some((l) => page.startsWith(`${site}/${l}/`)),
      i18n: { defaultLocale: SITE.defaultLocale, locales: { nl: "nl", en: "en", "fa-af": "fa-AF", ar: "ar", tr: "tr", ti: "ti", kmr: "kmr", ckb: "ckb", fa: "fa", so: "so", es: "es", fr: "fr" } },
    }),
  ],
});
