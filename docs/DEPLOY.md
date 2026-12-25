# Deploying KNM (nederlands.app)

The site runs on Vercel, built from the GitHub repository `Nawidhbr/KNM` on every push to `main`. Previews are built
for every other branch and are never indexed.

## The Vercel project

These settings are required. Without them Vercel builds only `apps/web`, and silently drops `vercel.json` (the
security headers, redirects and cache rules) and the functions in `api/` (contact, error reports, Mollie).

| Setting | Value |
| --- | --- |
| Root Directory | empty (the repository root) |
| Framework Preset | Other |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm install` (default) |
| Node.js Version | 22.x |
| Domains | `www.nederlands.app` (primary); `nederlands.app` redirects to it |

`.github/workflows/uptime.yml` checks every three hours (Actions minutes are shared with The Mantiqi), and after every production deploy, that the security headers are
sent and that the functions answer. If not, it opens an issue labelled `uptime` that names this cause.

## Environment variables

All are optional; `.env.example` lists them. Set them for Production unless noted, then redeploy (a change takes
effect only in a new build).

| Variable | What it does | When |
| --- | --- | --- |
| `INDEXING` | `on` lets search engines index the site. | Decided: on. |
| `SITE_URL` | The canonical address. | Only to move the site. |
| `ANALYTICS` | `off` turns Vercel Web Analytics off. | Normally unset. |
| `RESEND_API_KEY` | Sends mail: the contact form and the access link. Resend must have `nederlands.app` verified, added with the region **Ireland (eu-west-1)**: the privacy page for organisations says mail is sent from the EU. | Before launch. |
| `CONTACT_FROM`, `CONTACT_TO`, `MAIL_FROM` | Sender and receiver of those mails (defaults: contact@ and info@nederlands.app). | Normally unset. |
| `MOLLIE_API_KEY` | `test_…` to try buying, `live_…` to sell. | Phase 3. |
| `ACCESS_SECRET` | Signs the access codes. Never change it after the first sale. | Phase 3. |
| `PAYMENTS` | `on` shows the offer and locks themes 2–8 for readers without access. Needs the business details in `apps/web/src/config/company.js`. | Last, after a test purchase. |
| `PREVIEW_LOCALES` | A language code from `PREVIEWABLE` (`config/site.ts`) builds that language's pages for review: linked in the language menu, never indexed, not in the sitemap, and its help on the Dutch pages. **Preview environment only**, never Production. Every prepared language is live now, so the list is empty. | While a speaker checks a new language. |

GitHub secret (repository settings → Secrets and variables → Actions), not a Vercel variable:

| Secret | What it does | When |
| --- | --- | --- |
| `VERCEL_TOKEN` | Lets `.github/workflows/location-report.yml` read the counts per location from Vercel's Web Analytics API for the monthly overview (`scripts/location-report.mjs`). A Vercel access token scoped to the team, made in Vercel under Account settings → Tokens. | Before the first pilot month ends. |

## Launch checklist

1. Vercel settings as above; the `uptime` workflow passes.
2. `INDEXING=on`; the domain verified in Google Search Console (a TXT record at the registrar) and the sitemap
   `https://www.nederlands.app/sitemap-index.xml` submitted; Bing Webmaster Tools imported from Search Console.
   IndexNow (`.github/workflows/indexnow.yml`) then sends the sitemap to Bing after every deploy.
3. The mailbox info@nederlands.app exists (done 19 December 2026: an alias of info@themantiqi.com in Zoho Mail EU, organisation
   AQLI; MX, SPF and DKIM `zmail._domainkey` in Vercel DNS); `RESEND_API_KEY` is set (done 19 December 2026: key
   `vercel-nederlands-app`, sending only, domain nederlands.app in Ireland; DNS `resend._domainkey`, `rsend`, `send`,
   `_dmarc`); the contact form delivers.
4. Selling (phase 3): the business details in `config/company.js` (name, address, KvK number, VAT number); the
   Mollie website profile for nederlands.app with iDEAL on; `MOLLIE_API_KEY` (test), `ACCESS_SECRET`, `PAYMENTS=on`
   on a preview first; one whole purchase tried (pay, return, mail, the link on a second device, a refund
   revoking access); then the live key in Production.

## A language for review

A prepared language whose translation a speaker still has to check can be shown on a preview deployment only
(Tigrinya was handled this way until it went live on 19 December 2026, as a draft):

1. Add its code to `PREVIEWABLE` in `apps/web/src/config/site.ts`; in Vercel, Settings → Environment Variables:
   `PREVIEW_LOCALES` = that code, for the **Preview** environment only.
2. Push a branch (for example `review/<code>`) or redeploy a preview; its address (…vercel.app) shows `/<code>/` and
   its help on the Dutch pages. Vercel's preview protection may ask the reviewer to log in: switch it off for
   that deployment or share a link with access.
3. The reviewer sends corrections through the contact form (it names the page). Corrections go into
   `packages/content/i18n/<code>/` and `apps/web/src/i18n/<code>.json`; a checked file gets its `checked` date.
4. Going live: add the code to `LIVE_LOCALES` (`src/i18n/index.ts`), to the locales of the sitemap and the filter in
   `astro.config.mjs`, take it out of `PREVIEWABLE`, and remove `PREVIEW_LOCALES` from Vercel.

## A location with a licence (QR code and poster)

1. Add the location to `api/_licences.js`: an `id` (lower case, hyphens; it is printed in the QR code, so never change
   it), the organisation, the name residents know, and the licence period. Commit and push: the list is part of the
   deployed `/api/redeem`.
2. Make the poster with the production secret. Without a computer set up for it: GitHub → Actions → **Licence poster**
   → Run workflow, with the location's id; the files come back as an artifact of the run (needs the repository secret
   `ACCESS_SECRET`, the same value as in Vercel). Or locally: `ACCESS_SECRET=<the value in Vercel> npm run licence -- <id>`. It
   writes `out/licences/<id>/` (not committed): `poster.pdf` (A4, to print), `poster.png`, `qr.svg`, `qr.png` and
   `link.txt`. Scan the printed QR code once to check it opens the welcome with the location's name.
3. To end a licence, set `until` to its last day and push; residents' access stops within about a month. To extend
   it, change `until`; nothing needs to be printed again.

`ACCESS_SECRET` must be set in Vercel for licences to work, also while selling is off (`PAYMENTS`). The `demo`
location is for showing organisations what residents see.

## Where things run

`vercel.json` sets `"regions": ["fra1"]`: the functions in `api/` run in Frankfurt (one region is allowed on every
plan); the pages come from Vercel's CDN. The privacy page for organisations (`orgPrivacy` in the dictionaries) says
so, and names Vercel, Resend (EU sending region) and Mollie; keep it in step when a service or region changes.
