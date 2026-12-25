import { z } from "zod";

/**
 * The content of the KNM course. Dutch (nl) is the source language: the exam is in Dutch. English (en) is the first
 * translation. Every text field is an object with one string per language; a language may be missing while a
 * translation is under way (the page then shows the Dutch). All content is a draft until a qualified teacher has
 * reviewed it (reviews.json).
 *
 * The eindtermen (attainment targets) are those of Staatscourant 2024, 15802, in force since 1 July 2025: eight
 * themes, each with crucial actions ("cruciale handelingen", e.g. 1.1) and the knowledge they need (e.g. 1.1.2).
 */

export const LOCALES = ["nl", "en"] as const;
export type Locale = (typeof LOCALES)[number];

/**
 * Help translations: shown beside the Dutch on the Dutch pages (folded under each paragraph and question), for learners
 * who read Dutch with difficulty. They live apart from the lessons, in i18n/<code>/themes/<theme>.json (schema
 * HelpTheme), and are merged into the text fields when the bundle is written. Dari (fa-af: Afghan Persian) was the first,
 * then Arabic (ar), Tigrinya (ti) and Turkish (tr).
 */
export const HELP_LANGS = ["fa-af", "ar", "ti", "tr", "kmr", "ckb", "fa", "so", "es", "fr"] as const;
export type HelpLang = (typeof HELP_LANGS)[number];

/** One string per language; Dutch is required. */
const str = z.string().min(1);
const strs = z.array(z.string().min(1)).min(1);
export const Text = z.object({ nl: str, en: str.optional(), "fa-af": str.optional(), ar: str.optional(), ti: str.optional(), tr: str.optional(), kmr: str.optional(), ckb: str.optional(), fa: str.optional() });
export type Text = z.infer<typeof Text>;
/** A list of strings per language (paragraphs, answer options). */
export const TextList = z.object({ nl: strs, en: strs.optional(), "fa-af": strs.optional(), ar: strs.optional(), ti: strs.optional(), tr: strs.optional(), kmr: strs.optional(), ckb: strs.optional(), fa: strs.optional() });
export type TextList = z.infer<typeof TextList>;

/** An eindterm code: theme.action (1.1) or theme.action.knowledge (1.1.2). */
export const Code = z.string().regex(/^[1-8]\.\d+(\.\d+)?$/);

export const Source = z.object({ title: z.string().min(1), url: z.string().url() });
export type Source = z.infer<typeof Source>;

/** A date, YYYY-MM-DD. */
export const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/**
 * The eindtermen themselves (eindtermen.json, from the Staatscourant): per theme its crucial actions (1.1), each with
 * the knowledge it needs (1.1.1) and the concrete indicators of that knowledge. Every code used in the content must
 * be one of these.
 */
export const Eindtermen = z.object({
  source: z.string().min(1),
  url: z.string().url(),
  themes: z.array(z.object({
    n: z.number().int().min(1).max(8),
    title: z.string().min(1),
    goal: z.string().min(1),
    actions: z.array(z.object({
      code: Code,
      text: z.string().min(1),
      knowledge: z.array(z.object({ code: Code, text: z.string().min(1), indicators: z.array(z.string().min(1)) })).min(1),
    })).min(1),
  })).length(8),
});
export type Eindtermen = z.infer<typeof Eindtermen>;

/** One question of a lesson's test: three options, one right, tied to the eindterm it tests. */
export const Question = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** The knowledge item it tests (1.1.2), or a crucial action (1.1) when it tests the action as a whole. */
  eindterm: Code,
  /** Which of the lesson's sources (its index in `sources`) the right answer was checked against. */
  source: z.number().int().min(0).optional(),
  prompt: Text,
  options: TextList,
  answer: z.number().int().min(0),
  explanation: Text,
});
export type Question = z.infer<typeof Question>;

/** A lesson: one crucial action of the eindtermen (or part of one), taught in a few short paragraphs, with a test. */
export const Lesson = z.object({
  n: z.number().int().min(1),
  /** The crucial action(s) the lesson teaches, e.g. ["1.1"]. */
  handeling: z.array(Code).min(1),
  title: Text,
  /** One sentence that sets the scene ("Ahmed is looking for work…"). */
  situation: Text,
  body: TextList,
  /** The one rule to remember, with the why. */
  remember: Text,
  sources: z.array(Source).min(1),
  /** The day the lesson and its questions were last checked against the sources. A lesson without it is unchecked. */
  checked: Day.optional(),
  /** A drawing in the house style that shows the situation (an id of apps/web/src/lib/pictures.ts). */
  picture: z.string().regex(/^[a-z]+$/).optional(),
  quiz: z.array(Question).min(3).max(8),
});
export type Lesson = z.infer<typeof Lesson>;

/** A theme of the eindtermen, taught as a course of lessons. */
export const Theme = z.object({
  id: z.string().regex(/^[a-z-]+$/),
  /** The theme's number in the eindtermen (1–8). */
  n: z.number().int().min(1).max(8),
  title: Text,
  lead: Text,
  lessons: z.array(Lesson).min(1),
});
export type Theme = z.infer<typeof Theme>;

/**
 * A help translation of one theme (i18n/<code>/themes/<theme>.json): per lesson, by its number, the same parts as the
 * Dutch, and per question, by its id. A lesson may be missing while the translation is under way; a lesson that is
 * there is complete (as many paragraphs and options as the Dutch). Machine-drafted translations are drafts until a
 * speaker of the language has checked them (`checked`: by whom and when).
 */
export const HelpTheme = z.object({
  theme: z.string().regex(/^[a-z-]+$/),
  title: z.string().min(1),
  lead: z.string().min(1),
  /** The short lead on the theme cards, where the Dutch index has one of its own. */
  indexLead: z.string().min(1).optional(),
  checked: z.object({ by: z.string().min(1), date: Day }).optional(),
  lessons: z.array(z.object({
    n: z.number().int().min(1),
    title: z.string().min(1),
    situation: z.string().min(1),
    body: z.array(z.string().min(1)).min(1),
    remember: z.string().min(1),
    quiz: z.array(z.object({ id: z.string(), prompt: z.string().min(1), options: z.array(z.string().min(1)).min(2), explanation: z.string().min(1) })),
  })),
});
export type HelpTheme = z.infer<typeof HelpTheme>;

/** The list of all eight themes, in order; a theme without a course yet is shown as "in preparation". */
export const ThemeIndex = z.object({
  themes: z.array(z.object({ id: z.string().regex(/^[a-z-]+$/), n: z.number().int().min(1).max(8), title: Text, lead: Text })).length(8),
});
export type ThemeIndex = z.infer<typeof ThemeIndex>;

/**
 * Wegwijs: everyday Dutch beside the KNM course, for finding one's way sooner (wegwijs/<unit>.json). A unit is one
 * area of life (health, housing, …) with a few situations: what you can do after it (goal), the Dutch words, a short
 * conversation, sentences to use, a tip about how things work, and a test. The Dutch is what is learned, so it is
 * always shown; the other languages give its meaning (`nl` of a word or line is the Dutch, the rest translations).
 */
export const WegwijsQuestion = Question.omit({ eindterm: true, source: true });
export const WegwijsLine = z.object({ who: z.number().int().min(0).max(2), text: Text });
export const Situation = z.object({
  n: z.number().int().min(1),
  title: Text,
  /** The CEFR level of the Dutch (A0: first words, A1, A2). */
  level: z.enum(["A0", "A1", "A2"]),
  /** "After this you can …" */
  goal: Text,
  picture: z.string().regex(/^[a-z]+$/).optional(),
  /** A short silent film of the situation (made in Google Flow): public/video/wegwijs/<film>.{webm,mp4} and <film>.webp, the first frame. */
  film: z.string().regex(/^[a-z0-9-]+$/).optional(),
  /** Who speaks in the conversation (1–3 people), by their role or name. */
  speakers: z.array(Text).min(1).max(3),
  words: z.array(Text).min(4).max(14),
  dialogue: z.array(WegwijsLine).min(4).max(16),
  phrases: z.array(Text).min(2).max(8),
  tip: Text,
  /** KNM lessons about the same subject ("<theme>-<n>"), linked from the tip. */
  knm: z.array(z.string()).optional(),
  checked: Day.optional(),
  quiz: z.array(WegwijsQuestion).min(3).max(6),
});
export type Situation = z.infer<typeof Situation>;
export const WegwijsUnit = z.object({
  id: z.string().regex(/^[a-z-]+$/),
  n: z.number().int().min(1).max(12),
  title: Text,
  lead: Text,
  situations: z.array(Situation).min(1),
});
export type WegwijsUnit = z.infer<typeof WegwijsUnit>;

/**
 * The meanings of a Wegwijs unit in one more language, apart from the unit (i18n/<code>/wegwijs/<unit>.json), in the
 * order of the unit: every list as long as the Dutch. Merged into the unit's text fields at validation, like HelpTheme.
 */
export const WegwijsTranslation = z.object({
  unit: z.string().regex(/^[a-z-]+$/),
  title: str,
  lead: str,
  checked: z.object({ by: str, date: Day }).optional(),
  situations: z.array(z.object({
    n: z.number().int().min(1),
    title: str,
    goal: str,
    speakers: z.array(str).min(1),
    words: z.array(str).min(1),
    dialogue: z.array(str).min(1),
    phrases: z.array(str).min(1),
    tip: str,
    quiz: z.array(z.object({ id: z.string().min(1), prompt: str, options: z.array(str).min(2), explanation: str })).min(1),
  })).min(1),
});
export type WegwijsTranslation = z.infer<typeof WegwijsTranslation>;

/** A page of the knowledge base: one subject from the eindtermen, explained for reading, not tested. */
export const Topic = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: Text,
  summary: Text,
  sections: z.array(z.object({ heading: Text, paragraphs: TextList })).min(1),
  eindtermen: z.array(Code).min(1),
  /** The theme it belongs to (an id of the theme index); none for a page about the exam itself. */
  theme: z.string().optional(),
  sources: z.array(Source).min(1),
  /** The date the facts were last checked against the sources (YYYY-MM-DD). */
  checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type Topic = z.infer<typeof Topic>;

/**
 * A page of the knowledge base in one more language (i18n/<code>/topics/<slug>.json): the same sections, each with as
 * many paragraphs as the Dutch. Merged into the page's text fields at validation, like HelpTheme; a draft until a
 * speaker of the language has checked it (`checked`).
 */
export const TopicTranslation = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: str,
  summary: str,
  checked: z.object({ by: str, date: Day }).optional(),
  sections: z.array(z.object({ heading: str, paragraphs: strs })).min(1),
});
export type TopicTranslation = z.infer<typeof TopicTranslation>;

/** A word explanation for the pop-ups: the forms as they occur in the text, a plain word or short explanation. */
export const GlossaryEntry = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  forms: z.array(z.string().min(1)).min(1),
  plain: z.string().min(1),
  note: z.string().optional(),
  /** A knowledge-base page about it, if there is one. */
  topic: z.string().optional(),
});
export type GlossaryEntry = z.infer<typeof GlossaryEntry>;
/** `formsLang`: the language of the forms where it is not the list's own (the Dutch exam words, explained in Dari). */
export const Glossary = z.object({ formsLang: z.string().optional(), entries: z.array(GlossaryEntry) });
export type Glossary = z.infer<typeof Glossary>;
/**
 * The Dutch word list explained in one more language (i18n/<code>/glossary.json): per Dutch word, by its id, the
 * explanation in that language. The words stay Dutch (the exam is in Dutch), so in the lessons of that language the
 * Dutch words in brackets open the explanation. Every word of the Dutch list has one; a draft until checked.
 */
export const GlossaryTranslation = z.object({
  checked: z.object({ by: str, date: Day }).optional(),
  entries: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), plain: str, note: str.optional() })),
});
export type GlossaryTranslation = z.infer<typeof GlossaryTranslation>;

/** "What is changing": changes in the rules of inburgering and the exam, each with its official source. */
export const NewsItem = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  headline: Text,
  gist: Text,
  source: Source,
});
export type NewsItem = z.infer<typeof NewsItem>;
export const News = z.object({ items: z.array(NewsItem) });

/** The news in one more language (i18n/<code>/news.json): per item, by its id, the headline and the gist. */
export const NewsTranslation = z.object({ items: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), headline: str, gist: str })) });
export type NewsTranslation = z.infer<typeof NewsTranslation>;

/** Reviews given by a qualified teacher: key "<theme>-<n>" for a lesson or "topic:<slug>" for a page. */
export const Reviews = z.record(z.string(), z.object({ by: z.string().min(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }));
export type ReviewState = { status: "draft" | "reviewed"; by?: string; date?: string };
