/**
 * Single source of truth for the site's name, address and indexing state.
 *
 * - SITE_URL: the canonical origin (https://www.nederlands.app). Changing the domain is this one value, or the SITE_URL
 *   environment variable in Vercel.
 * - INDEXING: "on" allows search engines to index the site. Anything else (including unset) puts noindex on every
 *   page. Preview deployments on Vercel are never indexed, whatever INDEXING says.
 */

const env = process.env;

export const SITE_URL = (env.SITE_URL ?? "https://www.nederlands.app").replace(/\/+$/, "");

const isPreview = env.VERCEL_ENV !== undefined && env.VERCEL_ENV !== "production";

export const INDEXING = env.INDEXING === "on" && !isPreview;

/**
 * Languages built for review only (PREVIEW_LOCALES, comma-separated codes listed in PREVIEWABLE): their pages exist and are linked in
 * the language menu, but are never indexed, name no other languages and stay out of the sitemap. Meant for a Vercel
 * Preview deployment that a native speaker checks; only languages that are prepared but not live can be previewed.
 */
export const PREVIEWABLE: readonly string[] = [];
export const parsePreview = (value: string | undefined): string[] =>
  [...new Set((value ?? "").split(",").map((s) => s.trim().toLowerCase()))].filter((c) => PREVIEWABLE.includes(c));
export const PREVIEW_LOCALES = parsePreview(env.PREVIEW_LOCALES);

/** Cookieless page counts (Vercel Web Analytics), only on the production deployment. */
export const ANALYTICS = env.VERCEL_ENV === "production" && env.ANALYTICS !== "off";

/**
 * Selling access (Mollie): "on" shows the offer and locks the themes after the free ones for readers without access.
 * It also needs MOLLIE_API_KEY and ACCESS_SECRET in Vercel, and the business details in config/company.ts; while any
 * of these is missing, every theme stays free and the buy page says that buying is not possible yet.
 */
export const PAYMENTS = env.PAYMENTS === "on";

export const SITE = {
  /** The working name of the site; change it here only. */
  name: "Meedoen in Nederland",
  /** The short name, for an installed app's icon label. */
  short: "Meedoen",
  /**
   * The design (styles/palettes.css): "mondriaan", De Stijl in the red, white and blue of the flag with orange. The
   * header colour of the installed app follows it (THEME_COLOR).
   */
  palette: "mondriaan" as const,
  /** The contact address. */
  email: "info@nederlands.app",
  defaultLocale: "nl",
  /**
   * Languages offered in the language menu. A language gets pages once its interface dictionary exists
   * (src/i18n/<code>.json) and it is in LIVE_LOCALES; content falls back to Dutch where a translation is missing.
   */
  languages: [
    { code: "nl", name: "Nederlands", english: "Dutch", dir: "ltr" },
    { code: "en", name: "English", english: "English", dir: "ltr" },
    { code: "ar", name: "العربية", english: "Arabic", dir: "rtl" },
    { code: "fa-af", name: "دری", english: "Dari", dir: "rtl" },
    { code: "tr", name: "Türkçe", english: "Turkish", dir: "ltr" },
    { code: "ti", name: "ትግርኛ", english: "Tigrinya", dir: "ltr" },
    { code: "kmr", name: "Kurdî (Kurmancî)", english: "Kurdish (Kurmanji)", dir: "ltr" },
    { code: "ckb", name: "کوردی (سۆرانی)", english: "Kurdish (Sorani)", dir: "rtl" },
    { code: "fa", name: "فارسی", english: "Persian (Farsi)", dir: "rtl" },
    { code: "so", name: "Soomaali", english: "Somali", dir: "ltr" },
    { code: "es", name: "Español", english: "Spanish", dir: "ltr" },
    { code: "fr", name: "Français", english: "French", dir: "ltr" },
  ] as const,
};

/** The browser and app bar colour of each design (the header colour), light and dark. */
export const THEME_COLOR = { mondriaan: "#ffffff" } as const;
export const THEME_COLOR_DARK = { mondriaan: "#111111" } as const;

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
