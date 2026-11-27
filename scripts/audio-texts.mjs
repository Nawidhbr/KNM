// Every Dutch text that can be heard on the site, as recorded speech (public/audio/nl/<key>.mp3): the lesson texts and
// test questions of the KNM course, and the words, conversation lines and sentences of Wegwijs. The key is the first 16
// hex digits of the SHA-1 of the normalised text, the same in scripts/make-audio.py and in the browser
// (apps/web/src/scripts/read-aloud.js), so a text always finds its file.
//
// node scripts/audio-texts.mjs          → JSON list of { key, text } on stdout
// node scripts/audio-texts.mjs --missing → only those without a file
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const gen = (f) => JSON.parse(readFileSync(join(root, "packages/content/generated", f), "utf8"));

/** The text as spoken: no direction marks or joiners, no "…" (a gap to fill in), single spaces. */
export const norm = (s) => s.replace(/[⁦-⁩​-‏]/g, "").replace(/…/g, " ").replace(/\s+/g, " ").trim();
export const keyOf = (s) => createHash("sha1").update(norm(s), "utf8").digest("hex").slice(0, 16);
export const audioDir = join(root, "apps/web/public/audio/nl");

export function texts() {
  const out = new Set(["A", "B", "C", "D", "E", "F"]);
  const add = (s) => { if (s && norm(s)) out.add(norm(s)); };
  for (const t of gen("themes.json").courses) {
    for (const l of t.lessons) {
      add(l.situation.nl);
      l.body.nl.forEach(add);
      add(l.remember.nl);
      for (const q of l.quiz) { add(q.prompt.nl); q.options.nl.forEach(add); }
    }
  }
  for (const u of gen("wegwijs.json").units ?? gen("wegwijs.json")) {
    for (const s of u.situations) {
      s.words.forEach((w) => add(w.nl));
      s.dialogue.forEach((l) => add(l.text.nl));
      s.phrases.forEach((p) => add(p.nl));
      for (const q of s.quiz) { add(q.prompt.nl); q.options.nl.forEach(add); }
    }
  }
  return [...out].map((text) => ({ key: keyOf(text), text }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = texts();
  const list = process.argv.includes("--missing") ? all.filter((x) => !existsSync(join(audioDir, `${x.key}.mp3`))) : all;
  process.stdout.write(JSON.stringify(list));
}
