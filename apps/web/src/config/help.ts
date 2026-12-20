import { LIVE_LOCALES } from "../i18n";

/**
 * Help texts beside the lesson, folded under each paragraph and question, turned on by the reader (lesson button or
 * settings switch; localStorage `help` holds the codes turned on, set on <html> as data-help before paint by
 * head-settings.js). The exam has none, like the real one.
 *
 * - On the Dutch pages: a translation, for learners who read Dutch with difficulty (content:
 *   packages/content/i18n/<code>/themes/): Dari, Arabic, Turkish, Tigrinya, Kurdish (Kurmanji and Sorani), Farsi, Somali, Spanish and French.
 * - On the pages of a translated language: the Dutch original, since the exam is in Dutch.
 */
export interface Help {
  /** The language of the help text: its code in the content, its HTML tag and direction. */
  code: string;
  lang: string;
  dir: "ltr" | "rtl";
  /** Its name in its own language, and in the language of the page. */
  name: string;
  label: string;
  /** Shown above a lesson that has it, in the reader's language (noteLang): what it is and, for a translation, that it is a draft. */
  note: string;
  noteChecked: string;
  noteLang: string;
  noteDir: "ltr" | "rtl";
}

const AR_NOTE = "امتحان KNM باللغة الهولندية، لذا اقرأ النص الهولندي واستعمل الترجمة للفهم فقط.";
const TI_NOTE = "ፈተና KNM ብሆላንድኛ እዩ፡ ስለዚ ነቲ ሆላንድኛ ጽሑፍ ኣንብቡ፡ ነቲ ትርጉም ንምርዳእ ጥራይ ተጠቐሙሉ።";
const TR_NOTE = "KNM sınavı Felemenkçedir; bu yüzden Felemenkçe metni okuyun ve çeviriyi yalnızca anlamak için kullanın.";
const KMR_NOTE = "Îmtîhana KNM bi holendî ye; ji ber vê yekê nivîsa holendî bixwînin û wergerê tenê ji bo têgihiştinê bi kar bînin.";
const CKB_NOTE = "تاقیکردنەوەی KNM بە هۆڵەندییە، بۆیە دەقە هۆڵەندییەکە بخوێننەوە و وەرگێڕانەکە تەنها بۆ تێگەیشتن بەکاربهێنن.";
const FA_NOTE = "امتحان KNM به زبان هلندی است، پس متن هلندی را بخوانید و از ترجمه فقط برای فهمیدن استفاده کنید.";
const SO_NOTE = "Imtixaanka KNM waa Nederlandis, sidaas darteed akhri qoraalka Nederlandiga oo turjumaadda u isticmaal oo keliya fahamka.";
const ES_NOTE = "El examen KNM es en neerlandés, así que lee el texto neerlandés y usa la traducción solo para entender.";
const FR_NOTE = "L'examen KNM est en néerlandais : lisez donc le texte néerlandais et utilisez la traduction seulement pour comprendre.";
const DARI_NOTE = "امتحان KNM به زبان هالندی است، پس متن هالندی را بخوانید و از ترجمه تنها برای فهمیدن استفاده کنید.";

export const HELP: Record<string, Help[]> = {
  nl: [
    {
      code: "fa-af", lang: "fa-AF", dir: "rtl", name: "دری", label: "Dari",
      note: `ترجمۀ کمکی به دری: زیر هر بخش، روی «دری» بزنید. این ترجمه هنوز بررسی نشده است. ${DARI_NOTE}`,
      noteChecked: `ترجمۀ کمکی به دری، بررسی شده توسط {by}. ${DARI_NOTE}`,
      noteLang: "fa-AF", noteDir: "rtl",
    },
    {
      code: "ar", lang: "ar", dir: "rtl", name: "العربية", label: "Arabisch",
      note: `ترجمة مساعدة إلى العربية: اضغط على «العربية» تحت كل جزء. هذه الترجمة لم تُراجَع بعد. ${AR_NOTE}`,
      noteChecked: `ترجمة مساعدة إلى العربية، راجعها {by}. ${AR_NOTE}`,
      noteLang: "ar", noteDir: "rtl",
    },
    {
      code: "tr", lang: "tr", dir: "ltr", name: "Türkçe", label: "Turks",
      note: `Türkçe yardım çevirisi: her bölümün altında «Türkçe»ye dokunun. Bu çeviri henüz incelenmedi. ${TR_NOTE}`,
      noteChecked: `Türkçe yardım çevirisi, {by} tarafından incelendi. ${TR_NOTE}`,
      noteLang: "tr", noteDir: "ltr",
    },
    {
      code: "ti", lang: "ti", dir: "ltr", name: "ትግርኛ", label: "Tigrinya",
      note: `ሓገዝ ትርጉም ብትግርኛ፡ ኣብ ትሕቲ ነፍሲ ወከፍ ክፋል «ትግርኛ» ጠውቑ። እዚ ትርጉም ገና ኣይተራእየን። ${TI_NOTE}`,
      noteChecked: `ሓገዝ ትርጉም ብትግርኛ፡ ብ{by} ተራእዩ። ${TI_NOTE}`,
      noteLang: "ti", noteDir: "ltr",
    },
    {
      code: "kmr", lang: "kmr", dir: "ltr", name: "Kurdî (Kurmancî)", label: "Koerdisch (Kurmanji)",
      note: `Wergera alîkar bi kurmancî: di binê her beşê de li «Kurdî (Kurmancî)» bitikînin. Ev werger hîn nehatiye kontrolkirin. ${KMR_NOTE}`,
      noteChecked: `Wergera alîkar bi kurmancî, ji aliyê {by} ve hatiye kontrolkirin. ${KMR_NOTE}`,
      noteLang: "kmr", noteDir: "ltr",
    },
    {
      code: "ckb", lang: "ckb", dir: "rtl", name: "کوردی (سۆرانی)", label: "Koerdisch (Sorani)",
      note: `وەرگێڕانی یارمەتیدەر بە سۆرانی: لە ژێر هەر بەشێکدا کلیک لە «کوردی (سۆرانی)» بکەن. ئەم وەرگێڕانە هێشتا نەپشکنراوە. ${CKB_NOTE}`,
      noteChecked: `وەرگێڕانی یارمەتیدەر بە سۆرانی، لەلایەن {by}ەوە پشکنرا. ${CKB_NOTE}`,
      noteLang: "ckb", noteDir: "rtl",
    },
    {
      code: "fa", lang: "fa", dir: "rtl", name: "فارسی", label: "Farsi",
      note: `ترجمهٔ کمکی به فارسی: زیر هر بخش، روی «فارسی» بزنید. این ترجمه هنوز بررسی نشده است. ${FA_NOTE}`,
      noteChecked: `ترجمهٔ کمکی به فارسی، بررسی‌شده توسط {by}. ${FA_NOTE}`,
      noteLang: "fa", noteDir: "rtl",
    },
    {
      code: "so", lang: "so", dir: "ltr", name: "Soomaali", label: "Somalisch",
      note: `Turjumaad caawimo oo Soomaali ah: qayb kasta hoosteeda taabo «Soomaali». Turjumaaddan weli lama hubin. ${SO_NOTE}`,
      noteChecked: `Turjumaad caawimo oo Soomaali ah, waxaa hubiyay {by}. ${SO_NOTE}`,
      noteLang: "so", noteDir: "ltr",
    },
    {
      code: "es", lang: "es", dir: "ltr", name: "Español", label: "Spaans",
      note: `Traducción de ayuda al español: debajo de cada parte, toca «Español». Esta traducción todavía no se ha revisado. ${ES_NOTE}`,
      noteChecked: `Traducción de ayuda al español, revisada por {by}. ${ES_NOTE}`,
      noteLang: "es", noteDir: "ltr",
    },
    {
      code: "fr", lang: "fr", dir: "ltr", name: "Français", label: "Frans",
      note: `Traduction d'aide en français : sous chaque partie, touchez « Français ». Cette traduction n'a pas encore été vérifiée. ${FR_NOTE}`,
      noteChecked: `Traduction d'aide en français, vérifiée par {by}. ${FR_NOTE}`,
      noteLang: "fr", noteDir: "ltr",
    },
  ],
  kmr: [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "Holendî",
      note: "Nivîsa holendî ya resen: di binê her beşê de li «Nederlands» bitikînin. Îmtîhana KNM bi holendî ye, ji ber vê yekê peyvên holendî jî fêr bibin.",
      noteChecked: "",
      noteLang: "kmr", noteDir: "ltr",
    },
  ],
  ckb: [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "هۆڵەندی",
      note: "دەقە ڕەسەنە هۆڵەندییەکە: لە ژێر هەر بەشێکدا کلیک لە «Nederlands» بکەن. تاقیکردنەوەی KNM بە هۆڵەندییە، بۆیە وشە هۆڵەندییەکانیش فێر ببن.",
      noteChecked: "",
      noteLang: "ckb", noteDir: "rtl",
    },
  ],
  ti: [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "ሆላንድኛ",
      note: "እቲ መበቆላዊ ሆላንድኛ ጽሑፍ፡ ኣብ ትሕቲ ነፍሲ ወከፍ ክፋል «Nederlands» ጠውቑ። ፈተና KNM ብሆላንድኛ እዩ፡ ስለዚ ሆላንድኛ ቃላት እውን ተመሃሩ።",
      noteChecked: "",
      noteLang: "ti", noteDir: "ltr",
    },
  ],
  tr: [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "Felemenkçe",
      note: "Felemenkçe asıl metin: her bölümün altında «Nederlands»a dokunun. KNM sınavı Felemenkçedir, bu yüzden Felemenkçe kelimeleri de öğrenin.",
      noteChecked: "",
      noteLang: "tr", noteDir: "ltr",
    },
  ],
  ar: [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "الهولندية",
      note: "النص الهولندي الأصلي: اضغط على «Nederlands» تحت كل جزء. امتحان KNM باللغة الهولندية، فتعلّم الكلمات الهولندية أيضًا.",
      noteChecked: "",
      noteLang: "ar", noteDir: "rtl",
    },
  ],
  "fa-af": [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "هالندی",
      note: "متن اصلی هالندی: زیر هر بخش، روی «Nederlands» بزنید. امتحان KNM به زبان هالندی است، پس واژه_های هالندی را هم یاد بگیرید.".replace(/_/g, "‌"),
      noteChecked: "",
      noteLang: "fa-AF", noteDir: "rtl",
    },
  ],
  fa: [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "هلندی",
      note: "متن اصلی هلندی: زیر هر بخش، روی «Nederlands» بزنید. امتحان KNM به زبان هلندی است، پس واژه‌های هلندی را هم یاد بگیرید.",
      noteChecked: "",
      noteLang: "fa", noteDir: "rtl",
    },
  ],
  so: [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "Nederlandis",
      note: "Qoraalka asalka ah ee Nederlandiga: qayb kasta hoosteeda taabo «Nederlands». Imtixaanka KNM waa Nederlandis, sidaas darteed sidoo kale baro erayada Nederlandiga.",
      noteChecked: "",
      noteLang: "so", noteDir: "ltr",
    },
  ],
  es: [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "Neerlandés",
      note: "El texto original en neerlandés: debajo de cada parte, toca «Nederlands». El examen KNM es en neerlandés, así que aprende también las palabras neerlandesas.",
      noteChecked: "",
      noteLang: "es", noteDir: "ltr",
    },
  ],
  fr: [
    {
      code: "nl", lang: "nl", dir: "ltr", name: "Nederlands", label: "Néerlandais",
      note: "Le texte original en néerlandais : sous chaque partie, touchez « Nederlands ». L'examen KNM est en néerlandais : apprenez donc aussi les mots néerlandais.",
      noteChecked: "",
      noteLang: "fr", noteDir: "ltr",
    },
  ],
};

/**
 * The help languages shown on a page of this locale: a translation only while that language has pages (LIVE_LOCALES,
 * which includes a language built for review), so a prepared but unchecked one never shows on the public site.
 */
export const helpFor = (locale: string): readonly Help[] =>
  LIVE_LOCALES.includes(locale) ? (HELP[locale] ?? []).filter((h) => h.code === "nl" || LIVE_LOCALES.includes(h.code)) : [];
