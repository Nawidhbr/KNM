import type { APIRoute } from "astro";
import { offlinePages } from "../lib/routes";
import { LIVE_LOCALES } from "../i18n";

/**
 * The service worker. Each build gets a new version, so a deploy replaces the
 * offline copy. Pages: network first, then the offline copy. Hashed assets
 * and fonts: cache first. Analytics is never cached. Only the reader's own
 * language is saved for offline use: the page registers "/sw.js?lang=<code>",
 * so switching language installs a fresh copy for that language.
 * The download page (pages/[locale]/download.astro, scripts/download.js) asks it by message to save every page of a
 * language now, and the Dutch recordings too ("knm-audio", kept across versions: a recording's name is the hash of
 * its text), and to say how much is saved; it answers with progress messages.
 */
export const GET: APIRoute = () => {
  const version = new Date().toISOString();
  const pages = Object.fromEntries(LIVE_LOCALES.map((l) => [l, offlinePages(l)]));
  const body = `/* KNM service worker, built ${version} */
const VERSION = ${JSON.stringify(version)};
const BY_LOCALE = ${JSON.stringify(pages)};
const LANG = BY_LOCALE[new URL(self.location.href).searchParams.get("lang")] ? new URL(self.location.href).searchParams.get("lang") : "nl";
const PAGES = BY_LOCALE[LANG];
const STATIC = ${JSON.stringify(["/favicon.svg", "/icons/icon-192.png", "/manifest.webmanifest"])}.concat("/" + LANG + "/search.json", "/" + LANG + "/glossary.json", "/" + LANG + "/practice/questions.json");
const CACHE = "knm-" + VERSION;
const FONTS = "knm-fonts";
// Pages read online are kept here across versions (the newest 200), so they open offline too.
const VISITED = "knm-visited";
// Hashed stylesheets and scripts never change, so they are kept across versions too (an older saved page still finds its own).
const ASSETS = "knm-assets";
// The Dutch recordings, saved by the download page or once played.
const AUDIO = "knm-audio";
const DATA = /^\\/[a-z]{2}(?:-[a-z]{2})?\\/study-data\\.js$/;

/** Save pages and the stylesheets and scripts they use; onStep(done) after each page. Returns how many failed. */
async function savePages(list, onStep = () => {}) {
  const cache = await caches.open(CACHE);
  const assets = new Set();
  let failed = 0;
  let done = 0;
  for (const url of list) {
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (res.ok) {
        const html = await res.clone().text();
        for (const m of html.matchAll(/(?:href|src)="(\\/(?:_astro\\/|[a-z]{2}(?:-[a-z]{2})?\\/study-data\\.js)[^"]+)"/g)) assets.add(m[1].replace(/&amp;/g, "&"));
        await cache.put(url, res);
      } else failed++;
    } catch { failed++; }
    onStep(++done);
  }
  const assetCache = await caches.open(ASSETS);
  await Promise.all([...assets].map(async (a) => { if (!(await assetCache.match(a))) await assetCache.add(a).catch(() => {}); }));
  return failed;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    await (await caches.open(CACHE)).addAll(STATIC);
    await savePages(PAGES);
    self.skipWaiting();
  })());
});

const pagesOf = (lang) => BY_LOCALE[lang] || PAGES;
async function countSaved(name, list) {
  const cache = await caches.open(name);
  let n = 0;
  for (const url of list) if (await cache.match(url)) n++;
  return n;
}
async function audioList(lang) {
  const res = await fetch("/" + lang + "/audio.json", { cache: "no-cache" });
  return res.ok ? res.json() : { files: [], bytes: 0 };
}

// The download page: { type: "status", lang } → { type: "status", pages, audio }; { type: "download", lang, audio }
// → { type: "progress", phase, done, total } … { type: "done", failed }.
self.addEventListener("message", (event) => {
  const msg = event.data || {};
  const reply = (data) => event.source && event.source.postMessage(data);
  const lang = BY_LOCALE[msg.lang] ? msg.lang : LANG;
  if (msg.type === "status") {
    event.waitUntil((async () => {
      const list = pagesOf(lang);
      let audio = { have: 0, total: 0, bytes: 0 };
      try {
        const a = await audioList(lang);
        audio = { have: await countSaved(AUDIO, a.files), total: a.files.length, bytes: a.bytes };
      } catch {}
      reply({ type: "status", pages: { have: await countSaved(CACHE, list), total: list.length }, audio });
    })());
  } else if (msg.type === "download") {
    event.waitUntil((async () => {
      const list = pagesOf(lang);
      let failed = await savePages(list, (done) => { if (done % 5 === 0 || done === list.length) reply({ type: "progress", phase: "pages", done, total: list.length }); });
      if (msg.audio) {
        try {
          const { files } = await audioList(lang);
          const cache = await caches.open(AUDIO);
          let done = 0;
          for (let i = 0; i < files.length; i += 8) {
            await Promise.all(files.slice(i, i + 8).map(async (f) => {
              if (await cache.match(f)) return;
              try { const res = await fetch(f); if (res.ok) await cache.put(f, res); else failed++; } catch { failed++; }
            }));
            done = Math.min(files.length, i + 8);
            reply({ type: "progress", phase: "audio", done, total: files.length });
          }
        } catch { failed++; }
      }
      reply({ type: "done", failed });
    })());
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (![CACHE, FONTS, VISITED, ASSETS, AUDIO].includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.startsWith("/_vercel/")) return;

  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) event.waitUntil(keepVisited(url.pathname, res.clone()));
        return res;
      } catch {
        return (await caches.match(req, { ignoreSearch: true })) || (await caches.match("/" + LANG + "/offline/")) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname.startsWith("/_astro/") || DATA.test(url.pathname)) {
    event.respondWith(cacheFirst(req, ASSETS));
  } else if (url.pathname.startsWith("/audio/")) {
    event.respondWith(audioFirst(req));
  } else if (url.pathname.startsWith("/icons/") || STATIC.includes(url.pathname)) {
    event.respondWith(cacheFirst(req, CACHE));
  }
});

async function keepVisited(path, res) {
  const cache = await caches.open(VISITED);
  await cache.delete(path);
  await cache.put(path, res);
  const keys = await cache.keys();
  for (const old of keys.slice(0, Math.max(0, keys.length - 200))) await cache.delete(old);
}

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if ((res.ok && res.status !== 206) || res.type === "opaque") (await caches.open(name)).put(req, res.clone()).catch(() => {});
  return res;
}

// A saved recording, answering a range request (Safari asks for one before playing) with the part asked for.
async function audioFirst(req) {
  const hit = await caches.match(req.url);
  if (!hit) {
    const res = await fetch(req);
    if (res.status === 200) (await caches.open(AUDIO)).put(req.url, res.clone()).catch(() => {});
    return res;
  }
  const range = req.headers.get("range");
  const m = range && /bytes=(\\d*)-(\\d*)/.exec(range);
  if (!m) return hit;
  const buf = await hit.arrayBuffer();
  const start = m[1] ? Number(m[1]) : Math.max(0, buf.byteLength - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: { "Content-Type": "audio/mpeg", "Content-Range": "bytes " + start + "-" + end + "/" + buf.byteLength, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" },
  });
}
`;
  return new Response(body, { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
};
