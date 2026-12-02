import { createHash } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { getThemes, getWegwijs } from "@knm/content";

/**
 * The Dutch recordings a reader of a language needs offline (the download page, scripts/download.js, and the
 * service worker): on the Dutch pages every recording (lessons, questions, Wegwijs); on the other pages only Wegwijs,
 * whose Dutch is heard in every language. Keys as in scripts/audio-texts.mjs (tested in test/audio-list.test.js).
 */
export const norm = (s: string) => s.replace(/[⁦-⁩​-‏]/g, "").replace(/…/g, " ").replace(/\s+/g, " ").trim();
export const keyOf = (s: string) => createHash("sha1").update(norm(s), "utf8").digest("hex").slice(0, 16);

export function audioTexts(locale: string): string[] {
  const out = new Set<string>(locale === "nl" ? ["A", "B", "C", "D", "E", "F"] : []);
  const add = (s?: string) => { if (s && norm(s)) out.add(norm(s)); };
  if (locale === "nl") {
    for (const t of getThemes()) for (const l of t.lessons) {
      add(l.situation.nl);
      l.body.nl.forEach(add);
      add(l.remember.nl);
      for (const q of l.quiz) { add(q.prompt.nl); q.options.nl.forEach(add); }
    }
  }
  for (const u of getWegwijs()) for (const s of u.situations) {
    s.words.forEach((w) => add(w.nl));
    s.dialogue.forEach((l) => add(l.text.nl));
    s.phrases.forEach((p) => add(p.nl));
    if (locale === "nl") for (const q of s.quiz) { add(q.prompt.nl); q.options.nl.forEach(add); }
  }
  return [...out];
}

const dir = [resolve(process.cwd(), "public/audio/nl"), resolve(process.cwd(), "apps/web/public/audio/nl")].find((d) => existsSync(d));

/** The files and their total size in bytes (only recordings that exist). */
export function audioFiles(locale: string): { files: string[]; bytes: number } {
  let bytes = 0;
  const files: string[] = [];
  for (const text of audioTexts(locale)) {
    const name = `${keyOf(text)}.mp3`;
    const path = dir && join(dir, name);
    if (!path || !existsSync(path)) continue;
    bytes += statSync(path).size;
    files.push(`/audio/nl/${name}`);
  }
  return { files, bytes };
}
