# CLAUDE.md

## Project Overview
Personal website of Ilja Iljuchin ("Skipper & Coach"). What is offered and how it is described lives in the HTML pages themselves; treat the pages, not this file, as the source of truth for content.
- **Branches & Deployment:** All active development happens on the `dev` branch; `main` is production. Hosted on Vercel (`vercel.json`); every push to `dev` creates a preview deployment. `main` is protected: a commit can reach it only after HTML validation, Broken links and Playwright have passed on that exact commit (its `dev` preview), so deploy with `git push origin dev:main` once the checks of the latest `dev` commit are green, and only on the owner's instruction. No force pushes, also not for admins.
- **Maintenance mode:** branch `maintenance` holds a standalone page served with HTTP 503 for every URL (see its `README.md`). Switch it on by promoting its Vercel deployment to production; switch it off by promoting the latest `main` deployment. Never merge `maintenance` into `dev` or `main`.
- **Stack:** Plain HTML + one stylesheet (`assets/css/theme.css`) + one small script (`assets/js/site.js`). No build step, no frameworks.

## Key Files
- `index.html` — Home: introduces both sides (coaching and skippering) and links to them.
- `coach.html` — Coaching page.
- `programs.html` — Leadership at Sea: development programmes on board (format, steps, FAQ).
- `skipper.html` — Typical skippering for owners, crews and charter guests.
- `voyages.html` (+ `cs/`) — Voyages overview (one card per voyage); `voyages/<voyage>.html` (+ `cs/voyages/`) — one page per voyage (route map and facts from the voyage admin via `data-page="<page name>"`, aim, what you take home, legs, conditions, info box with status and Tally buttons). Templates `docs/voyage-templates/` (voyage-en, voyage-cs, card-en, card-cs; placeholder `__PAGE__`, ✏️), how-to `docs/voyages-howto.md`; `scripts/check_voyages.py` (pre-commit and CI job "Voyage pages") enforces EN + CZ page, both cards and matching data-page, and blocks secret links in the repo; scripts in `assets/js/voyage.js` (Tally form IDs in FORMS). **Secrets live only in the admin:** the voyage ID (`<page>-<12 hex>`, the tracking link), the weather key and the crew key. Public pages and `/api/track?page=` know only the page name and never get the voyage ID, the track or a key. Crew page: `crew.html` (+ `cs/`), `assets/js/crew.js`, link `/crew/<voyage ID>#<crew key>` (key after `#`, never sent to a server); links and timeline are entered in the admin (*Crew page*). The repo is public and the crew link can be forwarded, so no payments, phone numbers or names. Crew documents (.docx) never go into the repo.
- `about.html` — Background, story, and credentials.
- `thanks-cv.html`, `thanks-enquiry.html` (+ `cs/`) — Thank-you pages that Tally forms redirect to (noindex, not in sitemap).
- `privacy.html`, `cs/privacy.html` — Privacy notice (indexed, in the sitemap, linked from every footer). Update it whenever a new external service is added. Its PDFs (`assets/docs/iljuchin-privacy-en.pdf`, `-cs.pdf`) are printed from these pages by `scripts/privacy_pdf.sh` (headless Chrome, print stylesheet); the pre-commit hook regenerates them whenever a privacy page or `theme.css` changes.
- `assets/css/theme.css` — Design tokens (`:root` colors) and all layout/component classes.
- `assets/js/site.js` — Footer copyright year and "Last updated" date in the page's locale.
- `.githooks/pre-commit` — Stamps `<time class="last-updated">` in every committed HTML page and updates that page's `<lastmod>` in `sitemap.xml`; when `theme.css` or `site.js` changes it bumps `?v=` on their links in all pages (cache busting). Enable per clone with `git config core.hooksPath .githooks`.
- `404.html` — Not-found page (dark theme).
- `tracking.html`, `cs/tracking.html` — Voyage tracking (hidden: noindex page and `X-Robots-Tag`, not linked, not in the sitemap). One page for every voyage: `/tracking/<voyage>` is rewritten to the page, `assets/js/tracking.js` draws OpenStreetMap + OpenSeaMap (Leaflet in `assets/vendor/leaflet/`), the planned route, marks and the track. `api/track.js` takes positions from Traccar Client (OsmAnd query or JSON) and serves a voyage; `api/voyage.js` (admin) stores voyages. Data in Upstash Redis (free plan, Frankfurt, Vercel env `KV_REST_API_*`). Device identifiers and the admin key are derived from `TRACK_SECRET` (Vercel env + GitHub secret; the value lives only in the private infra folder). The owner manages voyages himself at `/admin` (`admin.html` + `assets/js/tracking-admin.js`, English only, no language flag; admin key stored in the browser; `TRACK_ADMIN_KEY` in Vercel overrides the key derived from `TRACK_SECRET`, so it can be rotated without touching the devices). Weather is animated wind on the map (leaflet-velocity in `assets/vendor/leaflet-velocity/`, CSIRO BSD licence kept), fed by a 12 x 12 grid of MET Norway forecasts over the voyage area, cached 1 hour, is per voyage and only for the secret link `/tracking/<voyage>?w=<weatherKey>`. A device can be removed only when no voyage uses it. The admin hero uses `hero-marina-1600/3200/800.webp` (marina at sunset). `node scripts/voyage.mjs` prints device identifiers and the admin key and can manage voyages from the command line. Proposal and decisions: `docs/tracking-proposal.md`.
- `assets/img/` — Images: `hero-1600.webp`, `hero-800.webp`, `hero-800.jpg` and `sunset.jpg` (hero background; WebP with JPEG fallback, smaller files on phones), `portrait-sea-wide-960.webp` (sailing portrait on Skipper and Programmes) and `portrait-about-wide-640.webp` (business portrait on About), both cropped about 50 % wider than a tight headshot, About centred on the face (Coach shows `portrait-about-wide-640.webp` too), `headshot.jpg` (smaller copy used in JSON-LD and share data), `sunset.jpg`, `og-image.jpg` (default share image), `og-coach.jpg` (Coach share image), `band-*-1600.webp` / `-800.webp` (photos behind the dark bands, set in `theme.css`; `band-wake-v2`, `band-bridge-v2` and `band-night-v2` also come as `-3200.webp` for Retina via `image-set()`, made from full-resolution originals: `band-wake` Home, `band-clouds` About, `band-bridge` Coach, `band-night` Programmes, `band-crew-level` Skipper, horizon levelled; crew consent given 2026-11-29), `contact.svg` (QR code pointing to `https://www.iljuchin.com/contact.vcf`).
- `assets/docs/` — Downloadable documents: `safety-policy-en.pdf` and `safety-policy-cs.pdf` (final Safety Policy, version 1.0, valid from 1 Jan 2027; sources in `docs/safety-policy/`, re-print with `scripts/safety_policy_pdf.sh`) and the privacy PDFs.
- Root-level files that must stay where they are: `contact.vcf` (its URL is encoded in printed QR codes), `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `robots.txt`, `sitemap.xml`, `vercel.json`.
- `docs/backlog.md` — Planned work that is not scheduled yet. `docs/`, `scripts/`, `.githooks/` and this file are excluded from deployment by `.vercelignore`.
- `README.md` — Repository overview for GitHub (draft): structure, *What is where* (every script, PDF, working document and image with its purpose) and the colour palette and style rules (*Design* section; image `docs/palette.jpg`). Keep *What is where* in sync whenever a file is added, renamed or removed, and *Design* when colour tokens change. `.gitignore` ignores `.DS_Store` and the local `web-exports/` folder. The repo is public: sales documents (offers, proposals) are kept outside it.
- `tests/` and `.github/workflows/` — Automated checks (not deployed): `static-checks.yml` validates HTML (html-validate) and links (lychee) on every push; `post-deploy.yml` runs Playwright (`tests/e2e/`) after every Vercel deployment and Lighthouse on production. `production-check.yml` runs the same tests against www.iljuchin.com every day at 06:00 UTC (e-mail on failure). When pages, navigation or PDFs change, update `tests/e2e/site.spec.ts`. `tests/e2e/layout.spec.ts` guards the band photos, band heights (728 px Home/Skipper, 990 px Coach/Programs/About at 1280 px) and dark-band colours; `tests/e2e/visual.spec.ts` compares heroes, photo bands and portraits with the approved screenshots in `tests/e2e/__screenshots__/` (Linux only, 1 % tolerance). After an approved visual change, take the new PNGs from the `visual-screenshots` artifact of the Post-deploy run, review them with the owner and commit them.
- `vercel.json` — `cleanUrls` (pages are served as `/coach`, `/skipper`, …; `.html` URLs redirect) and response headers.
- `sitemap.xml` & `robots.txt` — Search indexing metadata. The voyage pages are `noindex` and left out of the sitemap until Voyages is published.

**URLs & links:** internal links, canonical, `og:url`, and sitemap use clean paths without `.html` (`/coach`, `https://www.iljuchin.com/coach`). Because of that, preview locally through a server (e.g. `npx serve .`), not by opening files directly. "Book a call" links go to one cal.com event type per page, so bookings show where they came from: Home `cal.com/ilja-iljuchin/quick-chat-30-min`, Coach `/coaching-intro`, Programs `/leadership-at-sea`, Skipper `/skipper-call` (EN and CZ).

## Page Structure
Every page follows the same skeleton; keep it identical across pages.
1. `<head>`: a search-friendly title that names the service and keeps the name, e.g. `Leadership Coaching in Prague | Ilja Iljuchin` (same text in `og:title` and `twitter:title`; utility pages keep `Ilja Iljuchin — <Page>`), description, canonical, Open Graph/Twitter tags, favicons, `theme.css`.
2. Hero (`.hero`): primary navigation (`.site-nav`, same links on every page, `aria-current` on the active one), `h1` with `.role`, `.tagline`, and exactly one `.cta`.
3. Content sections (`.subpage-section`). Items in `.detail-grid` are flat `.detail-card`s with a thin domain line; How sections use numbered `.steps`.
4. Bottom section (`.page-bridge` > `.bridge-cols`): main call to action on the left (2/3), the shared "Prefer to reach me directly?" contact card (`.bridge-side`: heading, QR code and vCard button; on phones only the button) on the right (1/3). Home ends with the same bottom section after the "Brief → Act → Debrief → Repeat" band.
5. Footer: copyright with business name and IČO (`Ing. Ilja Iljuchin · Skipper & Coach · IČO 88162541`) on the left, "Last updated" date on the right; then `site.js` and the Cloudflare analytics script (not on the hidden pages `/admin`, `/tracking`, `/crew`: their paths carry secret IDs and the admin key sits in the browser).

Main call to action per page:
- `index.html`, `coach.html`, `programs.html`, `skipper.html`: "Book a call" / "Domluvit konzultaci" (cal.com). Secondary options (CV request, link to the other service) go in `.bridge-alt` under the button. No social links here.
- `about.html`, `voyages.html`: follow on social media (`.social-btn`; LinkedIn is primary on About, Facebook on Voyages). The hero button scrolls to `#follow`.

Visual restraint: boxes (background + border) are reserved for highlights only — the two worlds on Home (`.experience`) and the bottom call-to-action section (`.page-bridge`). Everything else uses thin domain-colored lines. Do not introduce new card styles.

Colours: the pink / blue / ink-blue split by world is used only on the three Home cards. Everywhere else one system: uppercase labels (audience tags, card eyebrows, column labels) are coral: `--action-text` on light backgrounds, `--action` on the dark bands; lines are blue (`--accent`) on white and coral (`--action`) on the dark bands, where card headings are coral too; step numbers are dark in a coral (`--action`) circle.

FAQ (`coach.html`, `programs.html`, `skipper.html`): `.faq` section with `.faq-intro` (heading only, 1/3) and `.faq-list` (2/3). Each page also carries a `FAQPage` JSON-LD block in `<head>`; whenever a question or answer changes, update both.

Structured data (JSON-LD): `index.html` holds the full `Person` (`@id` `https://www.iljuchin.com/#person`, credentials, languages, profiles), `WebSite`, and `ProfessionalService` (OSVČ, IČO 88162541, Prague). Other pages reference the person by `@id` and add `Service`, `FAQPage`, `AboutPage`, and `BreadcrumbList`. Keep credentials in sync with the About page.

Navigation order on every page: Home · Coach · Programs · Skipper · About · flag (one line on phones). English copy is British (programme, organisation), except the navigation label and page name "Programs" (owner's choice 2026-12-01, matches the URL `/programs`). Home shows three cards (Leadership Coaching · Leadership at Sea · Offshore Skippering); Leadership at Sea uses the ink-blue domain colour (`.programs`).

Voyages is soft-launched (2026-12-01): the voyage pages work on production by direct link, but are not linked from any page's navigation, keep `noindex` and the `X-Robots-Tag`, and are not in `sitemap.xml`. Full publication (nav link on every page EN + CZ, remove `noindex`, add to the sitemap) is in the backlog.

Caching: only `/assets/img/` and `/assets/docs/` get a 7-day cache; CSS and JS are revalidated on every load, so style changes show up immediately.

References: the stripe template (one quote at a time with dots) is in `docs/references-template.md`; CSS `.references` and the carousel in site.js are ready. Insert it only with real, consented quotes. Never publish invented or placeholder quotes, not even hidden.

Forms (Tally): CV request EN `tally.so/r/X54beO`, CZ `tally.so/r/VpJb2N` (linked from Coach/Skipper with `?cv=coaching|skipper`); programme enquiry EN `tally.so/r/QoVzPl`, CZ `tally.so/r/6DNWao` (linked from Programs with `?programme=leadership-at-sea`). Voyage waiting list EN `tally.so/r/X5W5EV`, CZ `tally.so/r/zEDEJE`; voyage enquiry EN `tally.so/r/5X1Xvb`, CZ `tally.so/r/dbxbjN` (hidden fields `voyage`, enquiry also `ask`; IDs in `assets/js/voyage.js` FORMS). Each redirects to the matching `/thanks-cv` or `/thanks-enquiry` page.

Personal data: the site itself collects and stores nothing, except the boat positions of the hidden tracking page (owner's own devices, Upstash Redis). Bookings go to cal.com; any form (CV request, enquiries, newsletter) must link out to an external, EU/GDPR-ready service rather than post to this site. Prefer plain links over embedded widgets, so the CSP stays strict.

Security: `vercel.json` sets a Content-Security-Policy. No inline scripts (JSON-LD data blocks are fine) and no inline styles; new external hosts must be added to the policy.

`404.html` uses the dark theme (`body.theme-dark`) and absolute paths (`/assets/css/theme.css`, `/coach`), because Vercel serves it for any missing URL.

## Czech Version
Live under `/cs/` (`cs/index.html`, `cs/coach.html`, `cs/skipper.html`, `cs/about.html`), with formal "vy" address. Every English page links to its Czech twin with a round Czech flag and back with a round British flag (`assets/img/flags/`, `aria-label` "Česky" / "English") (last item in `.site-nav`, same style as the other links); hreflang (en, cs, x-default), `og:locale:alternate` and sitemap alternates are in place. `iljuchin.cz` and `www.iljuchin.cz` redirect to `/cs/` (vercel.json).
- **Any copy change must be made in both languages.** Use `docs/cs-glossary.md` for consistent terms.
- New pages: `python3 scripts/cs_scaffold.py scaffold` creates the Czech copy (noindex), translate it, then `python3 scripts/cs_scaffold.py publish <page>`.
- All pages reference assets with absolute paths (`/assets/...`), so Czech pages share them unchanged.

## Custom Mechanisms (where the standards end)
Everything else is standard (HTML/CSS/JS, schema.org JSON-LD, hreflang, sitemap, CSP, GPX, Traccar/OsmAnd protocol, Leaflet, Vercel functions, Redis, Playwright). These parts are built for this site; know them before changing anything around them.
| Mechanism | Where | What to watch | How to verify |
|---|---|---|---|
| Shared head, navigation and footer are copied into every page (no templates) | all `*.html`, `cs/`, `voyages/`, templates in `docs/voyage-templates/` | A change to nav, footer or a script tag must go into every page EN + CZ; `git grep` the old text first and count hits | `tests/e2e/site.spec.ts`, `cd tests && npm run validate` |
| Pre-commit hook | `.githooks/pre-commit` | Stamps "Last updated", sitemap `<lastmod>`, bumps `?v=` on CSS/JS, regenerates FAQ JSON-LD (`faq_schema.py`) and the privacy PDFs, runs `check_voyages.py`. Never hand-edit the FAQPage block or `?v=`; edit the visible FAQ and commit | Commit output lists what it did |
| Voyage facts | `assets/js/voyage.js` `fill()`, `data-field`, `api/_lib.js` `byPage` | Name, dates, boat, stops come from the admin through `data-page` (index `page:<name>` in Redis); never write them into the HTML, never put a voyage ID into a public page | Voyage page shows them on the preview |
| Admin login | `api/_lib.js` `isAdmin`, `assets/js/tracking-admin.js` | One shared bearer key (HMAC of `TRACK_SECRET`, or `TRACK_ADMIN_KEY`) kept in the browser's localStorage; the preview and production share the same data | `tests/e2e/tracking.spec.ts` |
| Secret links (tracking, weather, crew) | `api/voyage.js` `newSlug`/`clean`, `api/track.js`, `assets/js/crew.js` | Voyage ID = `<page>-<12 hex>`, weather and crew keys 12 hex, all generated by the admin API; the crew key sits after `#`. Rotating = new voyage with a new ID in the admin, old links die | `python3 scripts/check_voyages.py`, `tests/e2e/tracking.spec.ts` |
| Device identifiers | `api/_lib.js`, `scripts/voyage.mjs` | HMAC of `TRACK_SECRET`; changing the secret changes every device ID in Traccar Client | `node scripts/voyage.mjs ids <name>` |
| Dates | `voyage.js`, `tracking.js`, `tracking-admin.js` | Formatted by hand as `27.12.2026` (no slashes) in both languages | Visual check |
| Read more / Show more / reference carousel | `assets/js/site.js`, `theme.css` | Phones only; `data-show-more` on the list | `site.spec.ts` |
| Visual baselines | `tests/e2e/__screenshots__/` | A copy change inside a photo band changes its height and fails `visual.spec.ts`; take the new PNG from the `visual-screenshots` artifact, look at it, commit it | Post-deploy run |
| Czech scaffold | `scripts/cs_scaffold.py` | New pages only | Page under `/cs/` is noindex until published |

Before saying a task is done: `python3 scripts/check_voyages.py`, `cd tests && npm run validate`, push to `dev`, wait for Static checks and Post-deploy checks to be green on that commit, and look at the preview.

## Working Rules for Claude Code
1. **Language:** The site is bilingual: English at the root, Czech under `/cs/`. Every copy change goes into both languages. Filenames, identifiers, code comments and commit messages stay in English.
2. **Plan before editing:** For multi-file changes, layout shifts, or copy rewrites, propose a concise plan first and wait for confirmation unless explicitly asked to apply immediately.
3. **Preserve design & structure:** Reuse existing classes and the color tokens in `assets/css/theme.css`; no inline styles and no heavy dependencies. Keep layouts on simple fractions (1/2, 1/3 + 2/3, 1/4 …).
4. **Tone & copywriting:** Clear, direct, human, and conversational. Avoid stiff corporate buzzwords and unexplained jargon or acronyms.
5. **Keep navigation & SEO in sync:** When adding or renaming pages, sections, or key links, update the navigation on every page and `sitemap.xml`.
6. **Respect assets & external links:** Do not delete or rename files in `assets/` or break contact/booking/social links without checking references across all HTML files.
7. **Git hygiene (`dev` first):** Work on `dev`; do not touch `main` unless explicitly instructed. Summarize all modified files and key changes at the end of a task so `git diff` is easy to review.
