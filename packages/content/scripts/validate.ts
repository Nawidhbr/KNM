/**
 * Validates every content file against the schema and the rules that tie them together, and writes the bundles the
 * site imports (generated/*.json). Fails on any error, so the site never builds on broken content.
 *
 *   npm run validate -w @knm/content
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Eindtermen, Glossary, GlossaryTranslation, HELP_LANGS, HelpTheme, LOCALES, News, NewsTranslation, Reviews, Theme, ThemeIndex, Topic, TopicTranslation, WegwijsTranslation, WegwijsUnit } from "../src/schema.ts";
import { RTL_LANGS, isolate } from "../src/bidi.ts";

const root = new URL("..", import.meta.url).pathname;
const read = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"));
const errors: string[] = [];
const fail = (where: string, msg: string) => errors.push(`${where}: ${msg}`);

const parse = <T,>(schema: { safeParse: (x: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, data: unknown, where: string): T | null => {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  for (const i of r.error.issues) fail(where, `${i.path.join(".") || "(root)"}: ${i.message}`);
  return null;
};

// The eindtermen: every code in the content must be one of them.
const eindtermen = parse(Eindtermen, read("eindtermen.json"), "eindtermen.json");
const actionCodes = new Set(eindtermen?.themes.flatMap((t) => t.actions.map((a) => a.code)) ?? []);
const knowledgeCodes = new Set(eindtermen?.themes.flatMap((t) => t.actions.flatMap((a) => a.knowledge.map((k) => k.code))) ?? []);
const knownCode = (c: string) => actionCodes.has(c) || knowledgeCodes.has(c);

// The eight themes, in order.
const index = parse(ThemeIndex, read("themes/index.json"), "themes/index.json");
const themeIds = new Set(index?.themes.map((t) => t.id) ?? []);
index?.themes.forEach((t, i) => t.n !== i + 1 && fail("themes/index.json", `theme ${t.id} has n ${t.n}, expected ${i + 1}`));

// The courses: one file per theme that has lessons.
const themes = readdirSync(join(root, "themes"))
  .filter((f) => f.endsWith(".json") && f !== "index.json")
  .map((f) => ({ f, t: parse(Theme, read(`themes/${f}`), `themes/${f}`) }))
  .filter((x): x is { f: string; t: NonNullable<typeof x.t> } => x.t !== null);
const questionIds = new Set<string>();
for (const { f, t } of themes) {
  const where = `themes/${f}`;
  if (`${t.id}.json` !== f) fail(where, `id ${t.id} does not match the file name`);
  const entry = index?.themes.find((x) => x.id === t.id);
  if (!entry) fail(where, `theme ${t.id} is not in themes/index.json`);
  else if (entry.n !== t.n) fail(where, `n ${t.n} differs from the index (${entry.n})`);
  t.lessons.forEach((l, i) => {
    const lw = `${where} lesson ${l.n}`;
    if (l.n !== i + 1) fail(lw, `lessons must be numbered 1, 2, … in order (found ${l.n} at place ${i + 1})`);
    for (const h of l.handeling) {
      if (!h.startsWith(`${t.n}.`)) fail(lw, `crucial action ${h} is not in theme ${t.n}`);
      if (!actionCodes.has(h)) fail(lw, `${h} is not a crucial action of the eindtermen`);
    }
    for (const loc of LOCALES) {
      if (loc !== "nl" && !l.title[loc]) continue;
      if (loc !== "nl" && (!l.situation[loc] || !l.body[loc] || !l.remember[loc])) fail(lw, `${loc}: translation incomplete (title given, but not situation, body and remember)`);
    }
    for (const q of l.quiz) {
      const qw = `${lw} question ${q.id}`;
      if (questionIds.has(q.id)) fail(qw, "id used twice");
      questionIds.add(q.id);
      if (!q.id.startsWith(`${t.id}-${l.n}-`)) fail(qw, `id must start with ${t.id}-${l.n}-`);
      if (!q.eindterm.startsWith(`${t.n}.`)) fail(qw, `eindterm ${q.eindterm} is not in theme ${t.n}`);
      if (!knownCode(q.eindterm)) fail(qw, `${q.eindterm} is not in the eindtermen`);
      if (q.source !== undefined && q.source >= l.sources.length) fail(qw, `source ${q.source} does not exist (the lesson has ${l.sources.length})`);
      if (q.options.nl.length !== 3) fail(qw, "a question has three options (nl)");
      if (q.answer >= q.options.nl.length) fail(qw, "answer is out of range");
      if (q.options.en && q.options.en.length !== q.options.nl.length) fail(qw, "en has a different number of options");
      if (q.options.en && (!q.prompt.en || !q.explanation.en)) fail(qw, "en options given, but not the prompt and explanation");
      if (new Set(q.options.nl).size !== q.options.nl.length) fail(qw, "two options are the same");
    }
  });
}

// The knowledge base.
const topics = readdirSync(join(root, "topics"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({ f, t: parse(Topic, read(`topics/${f}`), `topics/${f}`) }))
  .filter((x): x is { f: string; t: NonNullable<typeof x.t> } => x.t !== null);
const topicSlugs = new Set(topics.map((x) => x.t.slug));
for (const { f, t } of topics) {
  if (`${t.slug}.json` !== f) fail(`topics/${f}`, `slug ${t.slug} does not match the file name`);
  if (t.theme && !themeIds.has(t.theme)) fail(`topics/${f}`, `theme ${t.theme} is not in themes/index.json`);
  for (const c of t.eindtermen) if (!knownCode(c)) fail(`topics/${f}`, `${c} is not in the eindtermen`);
}
// The knowledge base in more languages (i18n/<code>/topics/<slug>.json): merged into the page, as many sections and
// paragraphs as the Dutch; right-to-left texts get their isolates (src/bidi.ts).
const topicCount: Record<string, number> = {};
for (const code of HELP_LANGS) {
  const dir = join(root, "i18n", code, "topics");
  if (!existsSync(dir)) continue;
  const iso = RTL_LANGS.includes(code) ? isolate : (s: string) => s;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const where = `i18n/${code}/topics/${f}`;
    const tr = parse(TopicTranslation, read(where), where);
    if (!tr) continue;
    const t = topics.find((x) => x.t.slug === tr.slug)?.t;
    if (!t) { fail(where, `page ${tr.slug} does not exist`); continue; }
    if (`${tr.slug}.json` !== f) fail(where, `slug ${tr.slug} does not match the file name`);
    if (tr.sections.length !== t.sections.length) { fail(where, `${tr.sections.length} section(s), the Dutch has ${t.sections.length}`); continue; }
    const bad = tr.sections.findIndex((s, k) => s.paragraphs.length !== t.sections[k].paragraphs.nl.length);
    if (bad >= 0) { fail(where, `section ${bad + 1}: ${tr.sections[bad].paragraphs.length} paragraph(s), the Dutch has ${t.sections[bad].paragraphs.nl.length}`); continue; }
    t.title[code] = iso(tr.title);
    t.summary[code] = iso(tr.summary);
    tr.sections.forEach((s, k) => { t.sections[k].heading[code] = iso(s.heading); t.sections[k].paragraphs[code] = s.paragraphs.map(iso); });
    topicCount[code] = (topicCount[code] ?? 0) + 1;
  }
}

// Word explanations, per language.
const glossary: Record<string, unknown> = {};
for (const loc of LOCALES) {
  const p = `glossary/${loc}.json`;
  if (!existsSync(join(root, p))) continue;
  const g = parse(Glossary, read(p), p);
  if (!g) continue;
  const ids = new Set<string>();
  for (const e of g.entries) {
    if (ids.has(e.id)) fail(p, `id ${e.id} used twice`);
    ids.add(e.id);
    if (e.topic && !topicSlugs.has(e.topic)) fail(p, `${e.id}: topic ${e.topic} does not exist`);
  }
  glossary[loc] = g;
}
// The Dutch word list explained in more languages (i18n/<code>/glossary.json): complete, the words kept in Dutch.
for (const code of HELP_LANGS) {
  const where = `i18n/${code}/glossary.json`;
  const nlg = glossary.nl as Glossary | undefined;
  if (!nlg || !existsSync(join(root, where))) continue;
  const tr = parse(GlossaryTranslation, read(where), where);
  if (!tr) continue;
  const iso = RTL_LANGS.includes(code) ? isolate : (s: string) => s;
  const byId = new Map(tr.entries.map((e) => [e.id, e]));
  for (const e of tr.entries) if (!nlg.entries.some((x) => x.id === e.id)) fail(where, `${e.id} is not in glossary/nl.json`);
  const missing = nlg.entries.filter((e) => !byId.has(e.id)).map((e) => e.id);
  if (missing.length) fail(where, `no explanation for ${missing.join(", ")}`);
  glossary[code] = {
    formsLang: "nl",
    entries: nlg.entries.map((e) => {
      const t = byId.get(e.id);
      const { note: _, ...rest } = e;
      return { ...rest, plain: iso(t?.plain ?? e.plain), ...(t?.note ? { note: iso(t.note) } : {}) };
    }),
  };
}

// Help translations (i18n/<code>/themes/<theme>.json): every lesson and question must exist, and a translated lesson
// must be complete, with as many paragraphs and options as the Dutch. They are merged into the text fields.
const helpCount: Record<string, { lessons: number; checked: number }> = {};
const helpState: Record<string, Record<string, { by: string; date: string } | null>> = {};
for (const code of HELP_LANGS) {
  const dir = join(root, "i18n", code, "themes");
  helpCount[code] = { lessons: 0, checked: 0 };
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const where = `i18n/${code}/themes/${f}`;
    const parsed = parse(HelpTheme, read(`i18n/${code}/themes/${f}`), where);
    if (!parsed) continue;
    // Right-to-left languages: Dutch words and numbers keep their own order (src/bidi.ts). Only the texts, not the ids.
    const iso = RTL_LANGS.includes(code) ? isolate : (s: string) => s;
    const h = {
      ...parsed,
      title: iso(parsed.title), lead: iso(parsed.lead), indexLead: parsed.indexLead && iso(parsed.indexLead),
      lessons: parsed.lessons.map((l) => ({
        ...l, title: iso(l.title), situation: iso(l.situation), body: l.body.map(iso), remember: iso(l.remember),
        quiz: l.quiz.map((q) => ({ ...q, prompt: iso(q.prompt), options: q.options.map(iso), explanation: iso(q.explanation) })),
      })),
    };
    const t = themes.find((x) => x.t.id === h.theme)?.t;
    if (!t) { fail(where, `theme ${h.theme} has no course`); continue; }
    if (`${h.theme}.json` !== f) fail(where, `theme ${h.theme} does not match the file name`);
    (helpState[code] ??= {})[h.theme] = h.checked ?? null;
    t.title[code] = h.title;
    t.lead[code] = h.lead;
    const entry = index?.themes.find((x) => x.id === h.theme);
    if (entry) { entry.title[code] = h.title; entry.lead[code] = h.indexLead ?? h.lead; }
    for (const hl of h.lessons) {
      const lw = `${where} lesson ${hl.n}`;
      const l = t.lessons.find((x) => x.n === hl.n);
      if (!l) { fail(lw, "no such lesson"); continue; }
      if (hl.body.length !== l.body.nl.length) fail(lw, `${hl.body.length} paragraph(s), the Dutch has ${l.body.nl.length}`);
      const ids = new Set(hl.quiz.map((q) => q.id));
      for (const q of l.quiz) if (!ids.has(q.id)) fail(lw, `question ${q.id} is not translated`);
      for (const hq of hl.quiz) {
        const q = l.quiz.find((x) => x.id === hq.id);
        if (!q) { fail(lw, `question ${hq.id} is not in this lesson`); continue; }
        if (hq.options.length !== q.options.nl.length) fail(lw, `question ${hq.id}: ${hq.options.length} option(s), the Dutch has ${q.options.nl.length}`);
        q.prompt[code] = hq.prompt;
        q.options[code] = hq.options;
        q.explanation[code] = hq.explanation;
      }
      l.title[code] = hl.title;
      l.situation[code] = hl.situation;
      l.body[code] = hl.body;
      l.remember[code] = hl.remember;
      helpCount[code].lessons++;
      if (h.checked) helpCount[code].checked++;
    }
  }
}

// Wegwijs (everyday Dutch): units numbered 1, 2, …, situations in order, translations complete where begun, the KNM
// lessons they link to existing. Right-to-left translations get their isolates (src/bidi.ts).
const lessonKeys = new Set(themes.flatMap(({ t }) => t.lessons.map((l) => `${t.id}-${l.n}`)));
const rtlIsolate = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(rtlIsolate)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, RTL_LANGS.includes(k) ? (Array.isArray(x) ? x.map((s) => isolate(s)) : typeof x === "string" ? isolate(x) : x) : rtlIsolate(x)]))
  : v;
const wegwijsDir = join(root, "wegwijs");
const wegwijs = (existsSync(wegwijsDir) ? readdirSync(wegwijsDir).filter((f) => f.endsWith(".json")) : [])
  .map((f) => ({ f, u: parse(WegwijsUnit, read(`wegwijs/${f}`), `wegwijs/${f}`) }))
  .filter((x): x is { f: string; u: WegwijsUnit } => x.u !== null)
  .sort((a, b) => a.u.n - b.u.n);
// Meanings in more languages, kept apart (i18n/<code>/wegwijs/<unit>.json): merged into the unit, lists as long as the Dutch.
for (const code of HELP_LANGS) {
  const dir = join(root, "i18n", code, "wegwijs");
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const where = `i18n/${code}/wegwijs/${f}`;
    const tr = parse(WegwijsTranslation, read(`i18n/${code}/wegwijs/${f}`), where);
    if (!tr) continue;
    const u = wegwijs.find((x) => x.u.id === tr.unit)?.u;
    if (!u) { fail(where, `unit ${tr.unit} does not exist`); continue; }
    if (`${tr.unit}.json` !== f) fail(where, `unit ${tr.unit} does not match the file name`);
    const set = (field: Record<string, unknown>, v: unknown) => { field[code] = v; };
    set(u.title, tr.title);
    set(u.lead, tr.lead);
    for (const ts of tr.situations) {
      const sw = `${where} situation ${ts.n}`;
      const s = u.situations.find((x) => x.n === ts.n);
      if (!s) { fail(sw, "no such situation"); continue; }
      const same = (name: string, a: unknown[], b: unknown[]) => { if (a.length !== b.length) fail(sw, `${name}: ${a.length}, the Dutch has ${b.length}`); return a.length === b.length; };
      set(s.title, ts.title);
      set(s.goal, ts.goal);
      set(s.tip, ts.tip);
      if (same("speakers", ts.speakers, s.speakers)) s.speakers.forEach((x, k) => set(x, ts.speakers[k]));
      if (same("words", ts.words, s.words)) s.words.forEach((x, k) => set(x, ts.words[k]));
      if (same("dialogue", ts.dialogue, s.dialogue)) s.dialogue.forEach((x, k) => set(x.text, ts.dialogue[k]));
      if (same("phrases", ts.phrases, s.phrases)) s.phrases.forEach((x, k) => set(x, ts.phrases[k]));
      for (const tq of ts.quiz) {
        const q = s.quiz.find((x) => x.id === tq.id);
        if (!q) { fail(sw, `question ${tq.id} is not in this situation`); continue; }
        set(q.prompt, tq.prompt);
        set(q.options, tq.options);
        set(q.explanation, tq.explanation);
      }
    }
  }
}
let situationCount = 0;
wegwijs.forEach(({ f, u }, i) => {
  const where = `wegwijs/${f}`;
  if (`${u.id}.json` !== f) fail(where, `id ${u.id} does not match the file name`);
  if (u.n !== i + 1) fail(where, `units must be numbered 1, 2, … (found ${u.n} at place ${i + 1})`);
  u.situations.forEach((s, k) => {
    const sw = `${where} situation ${s.n}`;
    situationCount++;
    if (s.n !== k + 1) fail(sw, `situations must be numbered 1, 2, … in order (found ${s.n} at place ${k + 1})`);
    for (const l of s.dialogue) if (l.who >= s.speakers.length) fail(sw, `a line names speaker ${l.who}, there are ${s.speakers.length}`);
    for (const key of s.knm ?? []) if (!lessonKeys.has(key)) fail(sw, `KNM lesson ${key} does not exist`);
    // A translation begun in the title must be there everywhere.
    for (const code of ["en", ...HELP_LANGS] as const) {
      if (!s.title[code]) continue;
      const missing = [s.goal, s.tip, ...s.speakers, ...s.words, ...s.phrases, ...s.dialogue.map((l) => l.text), ...s.quiz.flatMap((q) => [q.prompt, q.explanation])].filter((x) => !x[code]).length
        + s.quiz.filter((q) => !q.options[code] || q.options[code]!.length !== q.options.nl.length).length;
      if (missing) fail(sw, `${code}: ${missing} text(s) not translated`);
    }
    for (const q of s.quiz) {
      const qw = `${sw} question ${q.id}`;
      if (questionIds.has(q.id)) fail(qw, "id used twice");
      questionIds.add(q.id);
      if (!q.id.startsWith(`wegwijs-${u.id}-${s.n}-`)) fail(qw, `id must start with wegwijs-${u.id}-${s.n}-`);
      if (q.options.nl.length !== 3) fail(qw, "a question has three options (nl)");
      if (q.answer >= q.options.nl.length) fail(qw, "answer is out of range");
      if (new Set(q.options.nl).size !== q.options.nl.length) fail(qw, "two options are the same");
    }
  });
});

const news = parse(News, read("news.json"), "news.json");
// The news in more languages (i18n/<code>/news.json), merged by id.
for (const code of HELP_LANGS) {
  const where = `i18n/${code}/news.json`;
  if (!news || !existsSync(join(root, where))) continue;
  const tr = parse(NewsTranslation, read(where), where);
  const iso = RTL_LANGS.includes(code) ? isolate : (s: string) => s;
  for (const ti of tr?.items ?? []) {
    const n = news.items.find((x) => x.id === ti.id);
    if (!n) { fail(where, `item ${ti.id} is not in news.json`); continue; }
    n.headline[code] = iso(ti.headline);
    n.gist[code] = iso(ti.gist);
  }
}
const reviews = parse(Reviews, read("reviews.json"), "reviews.json") ?? {};
for (const k of Object.keys(reviews)) {
  const ok = k.startsWith("topic:") ? topicSlugs.has(k.slice(6)) : lessonKeys.has(k);
  if (!ok) fail("reviews.json", `${k} is not a lesson or topic`);
}

if (errors.length) {
  console.error(`Content has ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}

mkdirSync(join(root, "generated"), { recursive: true });
const write = (name: string, data: unknown) => writeFileSync(join(root, "generated", name), JSON.stringify(data));
write("themes.json", { index: index!.themes, courses: themes.map((x) => x.t).sort((a, b) => a.n - b.n) });
write("topics.json", topics.map((x) => x.t).sort((a, b) => a.title.nl.localeCompare(b.title.nl, "nl")));
write("glossary.json", glossary);
write("news.json", [...news!.items].sort((a, b) => b.date.localeCompare(a.date)));
write("reviews.json", reviews);
write("help.json", helpState);
write("wegwijs.json", wegwijs.map((x) => rtlIsolate(x.u)));

// Coverage: per knowledge item of the eindtermen, the lessons and questions that test it and the topics that explain
// it (a question on a crucial action counts for that action's items). `npm run coverage` prints it.
const coverage = eindtermen!.themes.flatMap((th) =>
  th.actions.flatMap((a) =>
    a.knowledge.map((k) => {
      const qs = themes.flatMap(({ t }) => t.lessons.flatMap((l) => l.quiz.filter((q) => q.eindterm === k.code).map((q) => ({ lesson: `${t.id}-${l.n}`, id: q.id, checked: Boolean(l.checked && q.source !== undefined) }))));
      const lessons = [...new Set([...qs.map((q) => q.lesson), ...themes.flatMap(({ t }) => t.lessons.filter((l) => l.handeling.includes(a.code) && l.quiz.some((q) => q.eindterm === a.code)).map((l) => `${t.id}-${l.n}`))])];
      return { theme: th.n, action: a.code, code: k.code, text: k.text, lessons, questions: qs.length, checked: qs.filter((q) => q.checked).length, topics: topics.filter((x) => x.t.eindtermen.includes(k.code) || x.t.eindtermen.includes(a.code)).map((x) => x.t.slug) };
    }),
  ),
);
write("eindtermen.json", eindtermen);
write("coverage.json", coverage);
const lessonCount = themes.reduce((n, x) => n + x.t.lessons.length, 0);
const covered = coverage.filter((c) => c.questions > 0).length;
console.log(`Content OK: ${themes.length} course(s), ${lessonCount} lessons, ${questionIds.size} questions, ${topics.length} topics; ${covered} of ${coverage.length} eindtermen tested.`);
if (wegwijs.length) console.log(`Wegwijs: ${wegwijs.length} unit(s), ${situationCount} situations.`);
for (const [code, c] of Object.entries(helpCount)) if (c.lessons) console.log(`Help translation ${code}: ${c.lessons} of ${lessonCount} lessons (${c.checked} checked).`);
for (const [code, n] of Object.entries(topicCount)) console.log(`Knowledge base ${code}: ${n} of ${topics.length} pages.`);
for (const code of HELP_LANGS) { const g = glossary[code] as Glossary | undefined; if (g?.formsLang) console.log(`Word list ${code}: ${g.entries.length} Dutch words explained.`); }
