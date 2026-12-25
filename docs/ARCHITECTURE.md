# How KNM fits together

A static site with a few server functions, built from content that is validated before every build.

```
packages/content            JSON content + schema (zod) → validate → generated/*.json
  eindtermen.json           the official eindtermen (codes, texts, indicators)
  themes/                   index.json (8 themes) + one course file per theme
  topics/ glossary/ news.json reviews.json
apps/web (Astro, static)    imports only generated/*.json
  src/pages/[locale]/       every page per language (nl, en)
  src/lib/progress.js       the study rules (locks, stars, access), tested, sent to the browser in study-data.js
  src/scripts/              page scripts (no inline scripts: strict CSP)
  src/config/               site.ts (address, name, languages), offer.js, company.js
api/ (Vercel functions)     contact.js, error.js, checkout.js, redeem.js, mollie-webhook.js
vercel.json                 security headers (CSP), redirects, cache rules
e2e/                        Playwright: learning, unlocking, layout, accessibility
```

## In the reader's browser

There are no accounts and no database. Everything personal stays in `localStorage`: the scores (`scores`), bought
access (`access`), settings. `/<locale>/study-data.js` carries the study path and the rules; `head-study.js` runs
it before the page paints and sets `data-locked`, `data-passed`, `data-access` and `data-paywall` on `<html>`, so CSS
shows the right state without a flash.

## Selling without a database

A purchase is a Mollie payment. Its access code is the payment id with an HMAC signature (`api/_access.js`); the
code proves it was issued here, and Mollie says whether the payment is paid and not refunded. So the site keeps no
customer data; Mollie keeps the payment, which is also the bookkeeping record.

## Licences per location without a database

Organisations (COA, municipalities, language schools) pay for a licence; their residents use everything for free.
Each location is one entry in `api/_licences.js` (id, organisation, name, from, until). Its QR code opens
`/<locale>/start/?l=<id>.<sig>`, where sig is an HMAC of the id with `ACCESS_SECRET` (`api/_licence.js`), so codes
cannot be guessed. `/api/redeem` checks the signature and the list and answers with at most 30 days of access, never
beyond the licence's last day. The start page keeps it in the browser as `licence` ({ code, until, loc, name,
checked }); `head-study.js` counts it like bought access; `licence-refresh.js` asks again once a week, so a licence
that ends stops within about a month. Nothing about the resident is sent or kept; what is counted is the Web Analytics
event "Licence opened" with the location's id, and while a licence is active `window.__track` (scripts/head-study.js)
adds that id (`loc`) to the other counted steps ("Test finished", "Exam finished"). The monthly overview per location
(`scripts/location-report.mjs`, run on the first of the month by `.github/workflows/location-report.yml`, which opens
an issue labelled `maandoverzicht`) reads those counts from Vercel's Web Analytics API with the secret `VERCEL_TOKEN`:
new phones, KNM lessons and Wegwijs conversations passed, practice exams taken and passed. `npm run licence -- <id>` makes the link, the QR code and the A4
poster (see docs/DEPLOY.md).

## Checks

`npm run check` = unit tests (`apps/web/test`), content validation, build, `scripts/check-site.mjs` (links, titles,
one h1, canonical, og:image, JSON-LD) and the Playwright tests, on desktop and phone. GitHub Actions runs it on every
push; `uptime.yml` checks the live site every hour.
