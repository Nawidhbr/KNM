// Records the Dutch texts of the site with Google's Gemini TTS (public/audio/nl/<key>.mp3), in place of the Piper voice
// of scripts/make-audio.py. Same list and same keys (scripts/audio-texts.mjs), so nothing on the site changes but the
// sound. Lesson texts, questions, words and sentences get the teacher's voice; the lines of a Wegwijs conversation get a
// voice per speaker, so a conversation sounds like two people.
//
// GEMINI_API_KEY=… node scripts/make-audio-gemini.mjs [--limit 10] [--only <key>,<key>] [--redo] [--out <dir>]
//   (or the key in the file named by GEMINI_API_KEY_FILE). Needs ffmpeg.
// Tier 1 allows 100 requests a day, so texts of one voice are spoken in batches with a long pause between them and cut
// apart at the pauses; a batch whose pieces do not fit its texts is recorded again in halves. --budget (dollars, 6.5)
// stops the run; at the daily limit it stops and goes on where it left off when run again.
// What was recorded with which voice is kept in media/audio-gemini.json, so a second run records only what is new or
// changed (--redo records everything again). The text is spoken as written; the manner of speaking goes apart, as
// the turn's style (speech_metadata), so it is never read aloud. A recording whose length is far from what the text needs (a word left out,
// or something said that is not in the text) is tried again, then listed as doubtful for a person to listen to.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { audioDir, keyOf, norm, texts } from "./audio-texts.mjs";

const root = join(audioDir, "../../../../..");
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const has = (n) => process.argv.includes(n);

// --model gemini-3.8-flash-lite-tts: the same voices with a daily limit of their own (used to finish a run in one day).
export const MODEL = arg("--model", "gemini-3.8-flash-tts");
export const VOICES = {
  teacher: arg("--teacher", "Fola"),
  f1: arg("--f1", "Lumi"), f2: arg("--f2", "Kore"), m1: arg("--m1", "Rami"), m2: arg("--m2", "Puck"),
};
export const STYLE = {
  teacher: "Rustige, vriendelijke Nederlandse docent. Duidelijk en iets langzaam, voor mensen die Nederlands leren. Standaard Nederlandse uitspraak.",
  speaker: "Een gewoon gesprek in Nederland. Natuurlijk, vriendelijk, duidelijk en iets langzaam, voor mensen die Nederlands leren. Standaard Nederlandse uitspraak.",
};

// Who is a man and who a woman in the conversations, by the name in the content; a speaker named by a job (Medewerker,
// Huisarts) takes the other voice than the person they talk to.
const MEN = /^(Yonas|Ahmed|Ahmad|Karim|Omar|Tesfay|Ali|Hamid|Yusuf|Omid|Reza|Dawit|Hassan|Mohammed|Bashir|Buurman( \w+)?)$/;
const WOMEN = /^(Samira|Lina|Mehret|Hana|Mariam|Amina|Nadia|Fatima|Leila|Parisa|Zainab|Halima|Nasrin|Roya|Farida|Petra|Buurvrouw( \w+)?|Assistente)$/;
export const genderOf = (name) => (MEN.test(name) ? "m" : WOMEN.test(name) ? "f" : null);

/** The voices of one conversation: a man's or a woman's voice by name, two different voices if both are the same. */
export function castOf(speakers) {
  const g = speakers.map((p) => genderOf(p.nl));
  const known = g.find((x) => x != null);
  // Speakers named by a job: the other voice than the first named person (a woman's voice if no one is named), and so on.
  let next = known === "f" ? "m" : "f";
  for (let i = 0; i < g.length; i++) if (g[i] == null) { g[i] = next; next = next === "f" ? "m" : "f"; }
  const used = { f: 0, m: 0 };
  return g.map((x) => `${x}${Math.min(2, ++used[x])}`);
}

/** Which voice speaks a text: a Wegwijs conversation line by its speaker, everything else the teacher. */
export function voices() {
  const gen = JSON.parse(readFileSync(join(root, "packages/content/generated/wegwijs.json"), "utf8"));
  const map = new Map();
  for (const u of gen.units ?? gen) for (const s of u.situations) {
    const cast = castOf(s.speakers);
    for (const l of s.dialogue) { const t = norm(l.text.nl); if (!map.has(t)) map.set(t, cast[l.who] ?? "f1"); }
  }
  return (text) => map.get(text) ?? "teacher";
}

/** Seconds a text should take at a calm pace, to catch recordings that left words out or added some. */
export const expected = (text) => 0.6 + norm(text).length / 11.5;
export const plausible = (text, secs) => {
  const e = expected(text);
  return secs > Math.min(0.35, e * 0.4) && secs < e * 2.2 + 1.5 && secs > e * 0.4 - 0.3;
};

class DailyLimit extends Error {}
const usage = { input: 0, output: 0, requests: 0 };
// Price of gemini-3.8-flash-tts per million tokens until 31 December 2026 (from 1 January: 1.00 and 18.00).
const PRICE = { input: Number(arg("--price-in", 0.5)), output: Number(arg("--price-out", 9)) };
export const spent = () => (usage.input * PRICE.input + usage.output * PRICE.output + (usage.transcribe ?? 0) * 1) / 1e6; // transcription counted at $1/M, on the safe side

let lastCall = 0;
async function speak(key, text, role) {
  const body = {
    model: MODEL,
    input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style: role === "teacher" ? STYLE.teacher : STYLE.speaker }] }] }],
    response_format: { type: "audio" },
    generation_config: { speech_config: [{ voice: VOICES[role] }] },
  };
  for (let attempt = 0; ; attempt++) {
    const wait = lastCall + Number(arg("--gap", 6500)) - Date.now(); // at most 10 requests a minute on tier 1
    if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
    lastCall = Date.now();
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body),
    });
    usage.requests++;
    if (r.ok) {
      const j = await r.json();
      usage.input += j.usage?.total_input_tokens ?? 0;
      usage.output += j.usage?.total_output_tokens ?? 0;
      for (const st of j.steps ?? []) for (const c of st.content ?? []) if (c.data) return Buffer.from(c.data, "base64");
      throw new Error("no audio in the answer");
    }
    const msg = (await r.text()).slice(0, 300);
    if (r.status === 429 && /per day/i.test(msg)) throw new DailyLimit(msg);
    if ((r.status === 429 || r.status >= 500) && attempt < 6) { await new Promise((ok) => setTimeout(ok, 5000 * 2 ** attempt)); continue; }
    throw new Error(`HTTP ${r.status}: ${msg}`);
  }
}

/** WAV or raw PCM → 24 kHz mono 16-bit samples. */
function pcmOf(audio) {
  if (audio.subarray(0, 4).toString() !== "RIFF") return audio;
  return execFileSync("ffmpeg", ["-loglevel", "error", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "-ar", "24000", "pipe:1"], { input: audio, maxBuffer: 1 << 28 });
}

/** Raw 24 kHz PCM in, the site's mp3 out: silence trimmed at both ends, level evened, 22.05 kHz mono 32k. */
function toMp3(pcm, file) {
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0", "-af",
    "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,adelay=120,apad=pad_dur=0.15,loudnorm=I=-18:TP=-2",
    "-ac", "1", "-ar", "22050", "-b:a", "32k", file], { input: pcm });
  return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());
}

/**
 * Speech to text with word times (verbatim, Dutch): [{ w, s, e }] in seconds. gemini-3.5-transcribe first; when its
 * daily limit is reached, gemini-transcribe-1, which answers the same way; when both are used up the run stops.
 */
const STT = ["gemini-3.5-transcribe", "gemini-transcribe-1"];
async function transcribe(key, pcm) {
  const mp3 = execFileSync("ffmpeg", ["-loglevel", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0", "-ar", "16000", "-b:a", "48k", "-f", "mp3", "pipe:1"], { input: pcm, maxBuffer: 1 << 28 });
  for (let attempt = 0; ; attempt++) {
    if (!STT.length) throw new DailyLimit("both transcription models reached their daily limit");
    const body = {
      model: STT[0],
      input: [{ type: "audio", data: mp3.toString("base64"), mime_type: "audio/mp3" }],
      generation_config: { transcription_config: { language_codes: ["nl-NL"], mode: { type: "verbatim", timestamp_granularities: ["word"] } } },
    };
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body),
    });
    if (r.ok) {
      const j = await r.json();
      usage.transcribe = (usage.transcribe ?? 0) + (j.usage?.total_input_tokens ?? 0);
      const words = [];
      for (const st of j.steps ?? []) for (const c of st.content ?? []) for (const a of c.annotations ?? []) {
        if (a.type === "word_info") words.push({ w: a.text, s: parseFloat(a.start_offset), e: parseFloat(a.end_offset) });
      }
      return words;
    }
    const msg = (await r.text()).slice(0, 300);
    if (r.status === 429 && /per day/i.test(msg)) { console.log(`${STT.shift()} reached its daily limit`); attempt = -1; continue; }
    if ((r.status === 429 || r.status >= 500) && attempt < 5) { await new Promise((ok) => setTimeout(ok, 4000 * 2 ** attempt)); continue; }
    throw new Error(`transcribe HTTP ${r.status}: ${msg}`);
  }
}

// Number words as digits, so "twaalf" in a text matches "12" in a transcript (and "16.30" matches "16:30").
const NUMS = Object.fromEntries(["nul", "één", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien", "elf", "twaalf", "dertien",
  "veertien", "vijftien", "zestien", "zeventien", "achttien", "negentien", "twintig"].map((w, i) => [w, String(i)])
  .concat([["dertig", "30"], ["veertig", "40"], ["vijftig", "50"], ["zestig", "60"], ["zeventig", "70"], ["tachtig", "80"], ["negentig", "90"], ["honderd", "100"], ["duizend", "1000"]]));
export const tokens = (t) => norm(t).toLowerCase().replace(/[‘’`]/g, "'").replace(/(\d)[.:,](\d)/g, "$1 $2")
  .split(/[\s\-–—/]+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean).map((w) => NUMS[w] ?? w);

/** Edit distance of two strings, as a share of the longer one: 0 the same, 1 nothing alike. */
const distance = (a, b) => {
  if (!a.length || !b.length) return 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length] / Math.max(a.length, b.length);
};

/**
 * Lines the words of the texts up with the words heard (edit distance), so each text gets its stretch of the
 * recording and a score: the share of its words heard as written.
 */
export function align(items, heard) {
  const ref = [];
  items.forEach((x, i) => tokens(x.text).forEach((w) => ref.push({ w, i })));
  const hyp = heard.map((h) => ({ ...h, n: tokens(h.w).join("") }));
  const R = ref.length, H = hyp.length;
  const D = Array.from({ length: R + 1 }, () => new Int32Array(H + 1));
  for (let a = 0; a <= R; a++) D[a][0] = a;
  for (let b = 0; b <= H; b++) D[0][b] = b;
  for (let a = 1; a <= R; a++) for (let b = 1; b <= H; b++) {
    D[a][b] = Math.min(D[a - 1][b] + 1, D[a][b - 1] + 1, D[a - 1][b - 1] + (ref[a - 1].w === hyp[b - 1].n ? 0 : 1));
  }
  const map = new Array(R).fill(-1), exact = new Array(R).fill(false), extra = new Array(H).fill(-1);
  let a = R, b = H;
  while (a > 0 && b > 0) {
    const same = ref[a - 1].w === hyp[b - 1].n;
    if (D[a][b] === D[a - 1][b - 1] + (same ? 0 : 1)) { map[a - 1] = b - 1; exact[a - 1] = same; a--; b--; }
    else if (D[a][b] === D[a - 1][b] + 1) a--;
    else { extra[b - 1] = a; b--; } // a word heard that is not in the texts, after ref word a − 1
  }
  return items.map((x, i) => {
    const idx = ref.map((r, k) => (r.i === i ? k : -1)).filter((k) => k >= 0);
    const got = idx.filter((k) => map[k] >= 0).map((k) => map[k]);
    const right = idx.filter((k) => exact[k]).length;
    if (!got.length) return { score: 0 };
    const first = Math.min(...got), last = Math.max(...got);
    const added = extra.filter((v, h) => v >= 0 && h > first && h < last).length;
    // Word for word, or letter for letter where the transcript joins or splits words ("goedvindt", "goed vindt").
    const byWord = right / (idx.length + added);
    const byLetter = 1 - distance(idx.map((k) => ref[k].w).join(""), hyp.slice(first, last + 1).map((h) => h.n).join(""));
    return { score: Math.max(byWord, byLetter), s: hyp[first].s, e: hyp[last].e };
  });
}

/** Cuts a recording of several texts into pieces at the silence between the last word of one and the first of the next. */
export function cutAt(pcm, spans) {
  const rate = 24000, frame = 480;
  const quiet = [];
  for (let i = 0; i + frame * 2 <= pcm.length; i += frame * 2) {
    let sum = 0;
    for (let k = 0; k < frame; k++) { const v = pcm.readInt16LE(i + k * 2); sum += v * v; }
    quiet.push(Math.sqrt(sum / frame) < 330);
  }
  const at = [0];
  for (let i = 0; i < spans.length - 1; i++) {
    const from = Math.floor(spans[i].e * 50), to = Math.ceil(spans[i + 1].s * 50);
    let best = null;
    for (let f = Math.max(0, from); f < Math.min(to, quiet.length); ) {
      if (!quiet[f]) { f++; continue; }
      let g = f; while (g < to && g < quiet.length && quiet[g]) g++;
      if (!best || g - f > best.len) best = { mid: (f + g) / 2, len: g - f };
      f = g;
    }
    const mid = best ? best.mid : (from + to) / 2;
    at.push(Math.round(mid) * frame * 2);
  }
  at.push(pcm.length);
  return spans.map((_, i) => pcm.subarray(at[i], at[i + 1]));
}

const MIN_SCORE = Number(arg("--min-score", 0.85));
const spoken = (t) => (/[.?!:]$/.test(t) ? t : `${t}.`);

async function main() {
  const keyFile = process.env.GEMINI_API_KEY_FILE;
  const key = process.env.GEMINI_API_KEY ?? (keyFile && readFileSync(keyFile, "utf8").trim());
  if (!key) throw new Error("set GEMINI_API_KEY or GEMINI_API_KEY_FILE");
  const out = arg("--out", audioDir);
  const budget = Number(arg("--budget", 6.5)); // dollars for this run
  mkdirSync(out, { recursive: true });
  const logFile = join(root, "media/audio-gemini.json");
  const log = existsSync(logFile) ? JSON.parse(readFileSync(logFile, "utf8")) : { model: MODEL, done: {}, doubtful: [] };
  const roleOf = voices();
  const only = arg("--only", "")?.split(",").filter(Boolean);
  let todo = texts().filter((x) => (only?.length ? only.includes(x.key) : true));
  if (!has("--redo") && out === audioDir) todo = todo.filter((x) => !String(log.done[x.key] ?? "").endsWith(`/${VOICES[roleOf(x.text)]}`)); // made with this voice, by either model
  todo = todo.slice(0, Number(arg("--limit", todo.length)));
  if (has("--recheck")) {
    // The doubtful recordings again, without recording: put together with a pause between them, transcribed once, and
    // scored by the same rule.
    const byKey = new Map(texts().map((x) => [x.key, x]));
    const items = log.doubtful.map((k) => byKey.get(k)).filter(Boolean);
    const gap = Buffer.alloc(24000 * 2 * 1.2);
    const parts = items.map((x) => execFileSync("ffmpeg", ["-loglevel", "error", "-i", join(out, `${x.key}.mp3`), "-f", "s16le", "-ac", "1", "-ar", "24000", "pipe:1"], { maxBuffer: 1 << 26 }));
    const spans = align(items, await transcribe(key, Buffer.concat(parts.flatMap((p) => [p, gap]))));
    items.forEach((x, i) => { if (spans[i].score >= MIN_SCORE) log.doubtful = log.doubtful.filter((k) => k !== x.key); else console.log(`still doubtful (${spans[i].score.toFixed(2)}): ${x.text}`); });
    writeFileSync(logFile, `${JSON.stringify(log, null, 1)}\n`);
    console.log(`${log.doubtful.length} doubtful left`);
    return;
  }
  console.log(`${todo.length} to record`);

  // Batches of one voice, in the order of the content, up to --chars characters and --items texts.
  const maxChars = Number(arg("--chars", 1400)), maxItems = Number(arg("--items", 28));
  const queue = [];
  for (const role of Object.keys(VOICES)) {
    let b = [];
    for (const x of todo.filter((x) => roleOf(x.text) === role)) {
      if (b.length && (b.length >= maxItems || b.reduce((a, y) => a + y.text.length, 0) + x.text.length > maxChars)) { queue.push({ role, items: b }); b = []; }
      b.push(x);
    }
    if (b.length) queue.push({ role, items: b });
  }
  const doubtful = new Set(log.doubtful);
  let n = 0;
  const save = () => { log.doubtful = [...doubtful].sort(); writeFileSync(logFile, `${JSON.stringify(log, null, 1)}\n`); };
  try {
    while (queue.length) {
      if (spent() >= budget) { console.log(`budget of $${budget} reached`); break; }
      const { role, items, tries = 0 } = queue.shift();
      const text = items.map((x) => spoken(x.text)).join("\n<long pause>\n");
      let pieces = null, spans = null;
      try {
        const pcm = pcmOf(await speak(key, text, role));
        if (arg("--keep")) { mkdirSync(arg("--keep"), { recursive: true }); writeFileSync(join(arg("--keep"), `${usage.requests}-${items.length}.pcm`), pcm); writeFileSync(join(arg("--keep"), `${usage.requests}-${items.length}.json`), JSON.stringify(items)); }
        spans = align(items, await transcribe(key, pcm));
        if (spans.every((sp) => sp.s != null)) pieces = cutAt(pcm, spans);
      } catch (e) { if (e instanceof DailyLimit) throw e; console.error(e.message); }
      if (!pieces) {
        if (items.length > 1) { const h = Math.ceil(items.length / 2); queue.unshift({ role, items: items.slice(0, h), tries }, { role, items: items.slice(h), tries }); }
        else if (tries < 2) queue.unshift({ role, items, tries: tries + 1 });
        continue;
      }
      // Texts not heard as written are recorded again, together, up to twice; then kept as doubtful.
      const again = [];
      let kept = 0;
      items.forEach((x, i) => {
        const good = spans[i].score >= MIN_SCORE;
        if (!good && tries < 2) { again.push(x); return; }
        const secs = toMp3(pieces[i], join(out, `${x.key}.mp3`));
        if (good && plausible(x.text, secs)) doubtful.delete(x.key); else doubtful.add(x.key);
        if (out === audioDir) log.done[x.key] = `${MODEL}/${VOICES[role]}`;
        kept++;
      });
      if (again.length) queue.push({ role, items: again, tries: tries + 1 });
      n += kept;
      save();
      console.log(`${n} recorded (${queue.length} batches left), ${usage.requests} requests, $${spent().toFixed(2)}, ${doubtful.size} doubtful`);
    }
  } catch (e) {
    if (!(e instanceof DailyLimit)) throw e;
    console.log(`daily limit reached; run again tomorrow to go on (${e.message.slice(0, 120)})`);
  }
  save();
  console.log(`done: ${n} recorded, ${usage.requests} requests, $${spent().toFixed(2)}, ${doubtful.size} doubtful`);
  if (doubtful.size) console.log(`listen to these: ${log.doubtful.join(" ")}`);
}

if (process.argv[1]?.endsWith("make-audio-gemini.mjs")) main().catch((e) => { console.error(e.message); process.exit(1); });
export { keyOf };
