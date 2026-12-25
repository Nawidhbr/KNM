// The monthly overview per location, for organisations with a licence: per location how many phones opened its QR
// code, and how many KNM lessons, Wegwijs conversations and practice exams were finished there. Only numbers: the
// site sends a location's id with a few counted steps (scripts/head-study.js), nothing about the person.
//
// Read from Vercel Web Analytics through its REST API (GET /v1/query/web-analytics/events/aggregate).
// Run: VERCEL_TOKEN=… node scripts/location-report.mjs [YYYY-MM]   (default: last month, Europe/Amsterdam)
// Writes out/maandoverzicht-YYYY-MM.md and prints it. The workflow .github/workflows/location-report.yml runs it on
// the first of every month and opens an issue with the overview, so GitHub mails it.
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { LICENCES } from "../api/_licences.js";

const API = "https://api.vercel.com/v1/query/web-analytics/events/aggregate";

/** The counted steps in the overview, each an OData filter on Vercel's events. */
export const MEASURES = [
  { key: "opened", label: { nl: "Nieuwe telefoons", en: "New phones" }, filter: "eventName eq 'Licence opened'" },
  { key: "knm", label: { nl: "KNM-lessen gehaald", en: "KNM lessons passed" }, filter: "eventName eq 'Test finished' and eventData/passed eq 'yes' and not startswith(eventData/lesson, 'wegwijs-')" },
  { key: "wegwijs", label: { nl: "Wegwijs-gesprekken gehaald", en: "Wegwijs conversations passed" }, filter: "eventName eq 'Test finished' and eventData/passed eq 'yes' and startswith(eventData/lesson, 'wegwijs-')" },
  { key: "exams", label: { nl: "Oefenexamens gemaakt", en: "Practice exams taken" }, filter: "eventName eq 'Exam finished'" },
  { key: "examsPassed", label: { nl: "waarvan gehaald", en: "of which passed" }, filter: "eventName eq 'Exam finished' and eventData/passed eq 'yes'" },
];

/** The first and last moment of a month (YYYY-MM) in Europe/Amsterdam, as ISO strings. */
export function monthRange(month) {
  const [y, m] = month.split("-").map(Number);
  const offset = (d) => {
    const parts = new Intl.DateTimeFormat("en", { timeZone: "Europe/Amsterdam", timeZoneName: "longOffset" }).formatToParts(d);
    const o = parts.find((p) => p.type === "timeZoneName").value.replace("GMT", "") || "+00:00";
    return o;
  };
  const start = new Date(Date.UTC(y, m - 1, 1, 12));
  const end = new Date(Date.UTC(y, m, 0, 12));
  const pad = (n) => String(n).padStart(2, "0");
  return {
    since: `${y}-${pad(m)}-01T00:00:00${offset(start)}`,
    until: `${end.getUTCFullYear()}-${pad(end.getUTCMonth() + 1)}-${pad(end.getUTCDate())}T23:59:59${offset(end)}`,
  };
}

/** Last month (YYYY-MM) as seen in Europe/Amsterdam. */
export function lastMonth(now = new Date()) {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit" }).format(now).split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The count in one row of Vercel's answer: `total` when given, else the first number in the row. */
export function countOf(row) {
  if (Number.isFinite(row.total)) return row.total;
  if (Number.isFinite(row.count)) return row.count;
  const n = Object.values(row).find((v) => typeof v === "number" && Number.isFinite(v));
  return n ?? 0;
}

/** Ask Vercel for one measure, broken down by location id: { [loc]: count }. */
export async function queryMeasure(measure, range, { token, project, team, fetchImpl = fetch }) {
  const q = new URLSearchParams({ projectId: project, since: range.since, until: range.until, limit: "100", filter: measure.filter });
  q.append("by", "eventData/loc");
  if (team) q.set("slug", team);
  const res = await fetchImpl(`${API}?${q}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (!res.ok) throw new Error(`Vercel answered ${res.status} for "${measure.key}": ${(await res.text()).slice(0, 300)}`);
  const body = await res.json();
  const out = {};
  for (const row of body.data ?? []) {
    const loc = row.eventData ?? row["eventData/loc"] ?? row.loc;
    if (!loc || loc === "Others" || loc === "null") continue;
    out[loc] = (out[loc] ?? 0) + countOf(row);
  }
  return out;
}

/** All measures for a month: rows per location, licensed locations first (also when nothing was counted). */
export async function buildReport(month, opts) {
  const range = monthRange(month);
  const counts = {};
  for (const m of MEASURES) counts[m.key] = await queryMeasure(m, range, opts);
  const known = new Map(LICENCES.map((l) => [l.id, l]));
  const ids = new Set([...LICENCES.filter((l) => l.from <= range.until.slice(0, 10) && l.until >= range.since.slice(0, 10)).map((l) => l.id)]);
  for (const k of Object.keys(counts)) for (const id of Object.keys(counts[k])) ids.add(id);
  const rows = [...ids].map((id) => ({
    id,
    org: known.get(id)?.org ?? "",
    name: known.get(id)?.name ?? id,
    ...Object.fromEntries(MEASURES.map((m) => [m.key, counts[m.key][id] ?? 0])),
  }));
  rows.sort((a, b) => a.org.localeCompare(b.org) || a.name.localeCompare(b.name));
  return { month, range, rows };
}

/** The overview as Markdown, in Dutch (the organisations' language) with the English beneath the table. */
export function toMarkdown({ month, rows }) {
  const [y, m] = month.split("-").map(Number);
  const title = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" });
  const head = ["Locatie", "Organisatie", ...MEASURES.map((x) => x.label.nl)];
  const lines = [
    `# Maandoverzicht per locatie, ${title}`,
    "",
    "Alleen aantallen: de app weet niet wie iemand is. Gehaald betekent minstens twee sterren (7 van de 10 goed). Een telefoon telt als nieuw in de maand waarin de QR-code van de locatie er voor het eerst op werd geopend.",
    "",
    `| ${head.join(" | ")} |`,
    `| ${head.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.name} | ${r.org} | ${MEASURES.map((x) => r[x.key]).join(" | ")} |`),
  ];
  if (!rows.length) lines.push("| (geen locaties) | | | | | | |");
  lines.push("", `_Monthly overview per location (${month}): ${MEASURES.map((x) => x.label.en).join(", ")}. Numbers only; nothing about persons._`);
  return lines.join("\n") + "\n";
}

async function main() {
  const token = process.env.VERCEL_TOKEN;
  if (!token) {
    console.error("VERCEL_TOKEN is not set: make a token in Vercel (Account settings → Tokens) and add it as a GitHub secret.");
    process.exit(2);
  }
  const month = process.argv[2] || lastMonth();
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Give the month as YYYY-MM.");
  const report = await buildReport(month, { token, project: process.env.VERCEL_PROJECT || "web", team: process.env.VERCEL_TEAM || "nawidhbrs-projects" });
  const md = toMarkdown(report);
  mkdirSync("out", { recursive: true });
  writeFileSync(`out/maandoverzicht-${month}.md`, md);
  process.stdout.write(md);
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) await main();
