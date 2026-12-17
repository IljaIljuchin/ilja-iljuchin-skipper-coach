# Ilja Iljuchin — Skipper & Coach

> **Draft.**

Source of [www.iljuchin.com](https://www.iljuchin.com): the personal website of Ing. Ilja Iljuchin,
leadership coach and offshore skipper based in Prague. The site presents three offers —
leadership coaching, Leadership at Sea programmes and offshore skippering — in English and Czech.

## Tech stack

- Plain HTML, one stylesheet and one small script. No build step, no framework.
- Hosted on [Vercel](https://vercel.com); clean URLs (`/coach`, `/cs/coach`) via `vercel.json`.
- Visit statistics: Cloudflare Web Analytics (no cookies).
- Bookings: cal.com. Forms (CV request, programme enquiry, voyage waiting list and enquiry): Tally. The site itself collects no personal data.
- Voyage tracking: Vercel serverless functions (`api/`), data in Upstash Redis, maps with Leaflet + OpenStreetMap / OpenSeaMap, wind from MET Norway.

## Repository structure

```
/                     Pages (index, coach, programs, skipper, about, privacy, thanks-*, 404, voyages*, tracking*, crew*)
cs/                   Czech versions of the pages
assets/css/theme.css  The only stylesheet (colour tokens in :root)
assets/js/site.js     Footer dates, reference carousel, "Read more" / "Show more" on phones
assets/js/voyage.js   Voyage pages and overview (facts from the admin by page name, route map, Tally links)
assets/js/crew.js     Private crew page /crew/<voyage ID>#<crew key> (links and timeline from the admin)
assets/js/tracking*.js Tracking page and the voyage admin (/admin)
assets/vendor/        Map libraries (Leaflet, leaflet-velocity) with their licences
api/                  Serverless functions: positions and voyages (track.js, voyage.js, _lib.js), QR redirects (qr.js, _qr.js)
assets/img/           Images (hero, band photos, portraits, share images), flags/
assets/docs/          Downloadable PDFs (Safety Policy, privacy notice)
contact.vcf           Contact card (its URL is printed in QR codes, keep it at the root)
robots.txt, sitemap.xml, vercel.json, favicons
docs/                 Working documents, not deployed (backlog, Czech glossary, templates, PDF sources)
scripts/              Helper scripts, not deployed (voyages, Czech page scaffold, PDF printing)
tools/                Local tools, not deployed (QR code generator for /qr/ links)
.env.example          Names of the environment variables (values only in Vercel and the git-ignored .env.local)
tests/                Playwright tests, HTML validation config, Lighthouse config
.githooks/            Pre-commit hook (dates, sitemap, FAQ structured data, cache busting, privacy PDFs)
CLAUDE.md             Rules for AI-assisted editing
```

\* Voyages (`voyages.html`, `voyages/`) tracking and the crew page are reachable by direct link only: not linked from the navigation, `noindex`, not in the sitemap.

## Working on the site

1. Enable the hooks once per clone: `git config core.hooksPath .githooks`.
2. Work on the `dev` branch. Every push creates a Vercel preview deployment.
3. Preview locally with any static server, e.g. `npx serve .` (clean URLs need a server, not `file://`).
4. Production: `main` is deployed to www.iljuchin.com.

Every text change is made in both languages (English at the root, Czech under `/cs/`).
See [`docs/cs-glossary.md`](docs/cs-glossary.md) for consistent Czech terms.

## Automated checks

- **On every push** (`.github/workflows/static-checks.yml`): HTML validation and broken links.
- **After every Vercel deployment** (`.github/workflows/post-deploy.yml`): Playwright tests on desktop and phone (pages, language switch, booking and form links, PDFs, redirects, 404, layout) and, on production, Lighthouse.
- **Every day at 06:00 UTC** (`.github/workflows/production-check.yml`): the same Playwright tests except the visual ones against www.iljuchin.com; GitHub sends an e-mail when it fails.
- **Every week** (`.github/dependabot.yml`): Dependabot opens a pull request into `dev` when GitHub Actions or the test tools have a new version; secret scanning and push protection are on for the repository.
- **After every push** (`.github/workflows/upkeep.yml`, Site upkeep): on `dev` stamps Last updated, sitemap, FAQ data, `?v=` and privacy PDFs for pages edited on github.com (`scripts/upkeep.py`); on `main` moves `dev` forward. How to edit the site on GitHub alone: `docs/editing-on-github.md`.
- **Preview data**: previews write to the same Upstash database under the key prefix `preview:` (`api/_lib.js`), never to production data; `tests/global-setup.ts` copies the public voyage facts from production into the preview before the tests.
- **Visual checks** (`tests/e2e/visual.spec.ts`): heroes, photo bands (without their text, `visual-hide-text.css`, so font anti-aliasing does not fail the run) and portraits are compared with approved screenshots in `tests/e2e/__screenshots__/`; a difference over 1 % fails the run. Every Post-deploy run also uploads fresh screenshots (artifact `visual-screenshots`); after an approved visual change, commit those as the new baselines.
- **Protected `main`**: production gets only commits that passed HTML validation, Broken links and Playwright on their `dev` preview. Deploy: `git push origin dev:main` after the latest `dev` commit is green.
- Results: GitHub → Actions.

## What is where / Co je kde

Every file in the repository and what it is for. When you add, rename or remove a file, update this list.

### Scripts / Skripty

| File | What it does | When it runs |
|---|---|---|
| `scripts/voyage.mjs` | Prints the admin key and device identifiers; can create and delete voyages from the command line. Reads `TRACK_SECRET` from the private infra folder. | By hand |
| `scripts/check_voyages.py` | Checks that every voyage has an EN and CZ page, both overview cards with the same `data-page`, and that no secret link is in the repo. | Every commit and on GitHub |
| `scripts/upkeep.py` | The pre-commit hook's work (stamp, sitemap, FAQ data, `?v=`, privacy PDFs) for pages edited on github.com. | Site upkeep, after every push to `dev` |
| `scripts/cs_scaffold.py` | Creates the Czech copy of a new page (noindex), then publishes it after translation. | By hand, new pages |
| `scripts/privacy_pdf.sh` | Prints the privacy PDFs from `privacy.html` and `cs/privacy.html`. | Commit hook, when the privacy pages or `theme.css` change |
| `scripts/safety_policy_pdf.sh` | Prints the Safety Policy PDFs from `docs/safety-policy/`. | By hand, after a policy change |
| `tools/qr.mjs` | Makes QR code PNGs for `/qr/<target>/<label>` links into `tools/out/` (git-ignored). Without arguments it is guided and adds the label to the registry in `docs/qr-links.md`; `--all` remakes every code. Needs `cd tools && npm ci`. | By hand, before printing a new material |
| `tools/qr-stats.mjs` | QR scan counts per target, material and day, read with the read-only token from `tools/.env` (git-ignored). | By hand |
| `.githooks/pre-commit` | Stamps "Last updated", updates `sitemap.xml`, bumps `?v=` on CSS/JS, runs the checks above. | Every commit |
| `.githooks/faq_schema.py` | Checks that the FAQ on a page matches its `FAQPage` structured data. | Every commit |

### PDFs / PDF (`assets/docs/`, linked from the site)

| File | Where it is linked |
|---|---|
| `iljuchin-privacy-en.pdf`, `iljuchin-privacy-cs.pdf` | Privacy page (generated, do not edit by hand) |
| `safety-policy-en.pdf`, `safety-policy-cs.pdf` | Skipper and Programs pages (Safety Policy 1.0, valid from 1 Jan 2027) |

### Working documents / Dokumentace (`docs/`, not deployed)

| File | What it is |
|---|---|
| `backlog.md` | Planned work: Next, Waiting, Later |
| `cs-glossary.md` | Czech terms, so the Czech copy stays consistent |
| `voyages-howto.md` | Step-by-step: a new voyage (admin, pages, cards) |
| `editing-on-github.md` | How to edit the site on github.com alone (Czech): `dev`, checks, preview, pull request, what to do when a check fails |
| `voyage-templates/` | Templates for a voyage page and an overview card, EN + CZ |
| `references-template.md` | The references stripe, to insert once real, consented quotes exist |
| `tracking-proposal.md` | Proposal and decisions for voyage tracking |
| `qr-links.md` | Tracked QR redirect links `/qr/<target>/<label>`: targets, label convention, label registry, how to read the counters |
| `qr-howto.md` | Owner's guide (Czech): make a QR code, put it in a material, read the statistics |
| `qr-links-risk-analysis.md` | Risks of the QR redirects, what is implemented and what is proposed |
| `safety-policy/` | Safety Policy sources (HTML + print stylesheet) |
| `palette.jpg` | Colour palette image for the Design section below |

### Images / Obrázky (`assets/img/`)

| File | Where it is used |
|---|---|
| `hero-1600.webp`, `hero-800.webp`, `hero-800.jpg`, `sunset.jpg` | Hero photo on the pages (JPEG = fallback for old browsers) |
| `hero-marina-800/1600/3200.webp` | Hero of the voyage admin |
| `band-wake-v2-*` | Dark photo band on Home |
| `band-clouds-*` | Dark photo band on About |
| `band-bridge-v2-*` | Dark photo band on Coach |
| `band-night-v2-*` | Dark photo band on Programs |
| `band-crew-level-*` | Dark photo band on Skipper |
| `portrait-about-wide-640.webp` | Portrait on About and Coach |
| `portrait-sea-wide-960.webp` | Sailing portrait on Skipper and Programs |
| `headshot.jpg` | Person photo for Google (structured data) and sharing |
| `og-image.jpg`, `og-coach.jpg` | Share images (default; Coach) |
| `contact.svg` | QR code to `/contact.vcf` |
| `flags/` | Czech and British flags in the navigation |

Band photos come in `-800` (phones), `-1600` and, where available, `-3200` (Retina) sizes.

## Design / Vzhled

![Colour palette / Barevná paleta](docs/palette.jpg)

All styles live in `assets/css/theme.css`. Every colour is defined once as a CSS variable in `:root` (light) and `.theme-dark` (dark). **These rules are mandatory. No other colours are used.**

Všechny styly jsou v `assets/css/theme.css`. Každá barva je definovaná jednou jako CSS proměnná v `:root` (světlý režim) a `.theme-dark` (tmavý režim). **Pravidla jsou závazná. Jiné barvy se nepoužívají.**

### A · Light mode (default) / Světlý režim (výchozí)

| Token | Hex | Where it is used | Kde se používá |
|---|---|---|---|
| `--page` | `#FFFFFF` | Page background. Text on filled buttons. Background of secondary buttons. | Pozadí stránky. Text na plných tlačítkách. Pozadí vedlejších tlačítek. |
| `--card` | `#FAF6F0` | Hero, references stripe, bottom call-to-action box, even table rows, print header. Paragraph text on dark bands. | Hero, pruh s referencemi, závěrečný box s výzvou, sudé řádky tabulek, hlavička tisku. Text odstavců v tmavých pásech. |
| `--ink` | `#234B78` | All text and headings, navigation, focus outline, skip link. Leadership at Sea card on Home. | Veškerý text a nadpisy, navigace, obrys fokusu, skip link. Karta Leadership at Sea na Home. |
| `--accent` | `#3A78B2` | Thin lines on white (cards, FAQ, qualifications). Skippering card on Home. Hero subtitle, nav hover, quote line, social buttons, link hover. | Tenké linky na bílé (karty, FAQ, kvalifikace). Karta Skipper na Home. Podtitul v hero, navigace při najetí, linka citátu, sociální tlačítka, odkazy při najetí. |
| `--soft` | `#E6C0C6` | Coaching card on Home. Separators, table header, text selection. | Karta Coach na Home. Oddělovače, záhlaví tabulky, výběr textu. |
| `--action` | `#E26A5C` | The one main button (CTA), current page in nav, active reference dot. Headings, labels, card headings, lines and step-number circles on dark bands. | Jediné hlavní tlačítko (CTA), aktuální stránka v navigaci, aktivní tečka referencí. Nadpisy, popisky, nadpisy karet, linky a kroužky čísel kroků v tmavých pásech. |
| `--action-text` | `#B24A3E` | Coral labels on light backgrounds: audience tags, card eyebrows, step numbers, FAQ “+”, situation titles, references label. | Korálové popisky na světlém pozadí: štítky publika, nadtitulky karet, čísla kroků, „+“ ve FAQ, názvy situací, nadpis referencí. |
| `--night` | `#12263F` | Dark bands (`.band`), also as the overlay over band photos. | Tmavé pásy (`.band`), také jako překryv přes fotky v pásech. |

### B · Dark mode / Tmavý režim (`.theme-dark`, 404 page)

| Token | Hex | Where it is used | Kde se používá |
|---|---|---|---|
| `--page` | `#12263F` | Page background | Pozadí stránky |
| `--card` | `#234B78` | Surfaces, secondary buttons | Plochy, vedlejší tlačítka |
| `--ink` | `#FAF6F0` | Text, navigation | Text, navigace |
| `--heading` | `#E6C0C6` | H1, H2 | H1, H2 |
| `--soft` | `#3A78B2` | Lines, compass | Linky, kompas |
| `--action` | `#E26A5C` | Main button (white text), subtitle, compass needle | Hlavní tlačítko (bílý text), podtitul, střelka kompasu |

### Mandatory rules / Závazná pravidla

1. **Hex codes only in `:root` and `.theme-dark`** (plus the `@supports` fallback). Everything else uses `var(--token)`.
   **Hex kódy jen v `:root` a `.theme-dark`** (a ve fallbacku `@supports`). Všude jinde `var(--token)`.
2. **Pink / blue / ink per world only on the three Home cards.** Everywhere else one system: coral labels, blue lines on white, coral lines on dark bands.
   **Růžová / modrá / ink podle světa jen na třech kartách na Home.** Jinde jeden systém: korálové popisky, modré linky na bílé, korálové linky v tmavých pásech.
3. **Coral fill only for the main call to action** (`.cta`: Book a consultation / Domluvit konzultaci). Coral is for action, not decoration.
   **Korálová výplň jen pro hlavní výzvu** (`.cta`: Book a consultation / Domluvit konzultaci). Korálová je pro akci, ne pro dekoraci.
4. **Boxes (fill + border) only for the Home cards and the bottom call to action.** Everything else uses thin lines. No new card styles.
   **Boxy (výplň + rámeček) jen pro karty na Home a závěrečnou výzvu.** Jinde tenké linky. Žádné nové styly karet.
5. **Pink `#E6C0C6` is never text on a light background** (1.65 : 1). Lines only.
   **Růžová `#E6C0C6` nikdy jako text na světlém pozadí** (1,65 : 1). Jen linky.
6. **Coral text on light backgrounds is always `--action-text`.** `--action` as text only on dark bands.
   **Korálový text na světlém pozadí je vždy `--action-text`.** `--action` jako text jen v tmavých pásech.
7. **Steel blue `#3A78B2` as small text only on white**, not on sand. On `--night` lines only.
   **Ocelová `#3A78B2` jako malý text jen na bílé**, ne na písková. Na `--night` jen linky.
8. **Print always uses the light palette.** / **Tisk vždy ve světlé paletě.**
9. **Photos in dark bands sit under a `--night` overlay** (55–80 %, set per photo in `theme.css`), so coral headings and lines stay readable. No other overlay colours.
   **Fotky v tmavých pásech jsou pod překryvem `--night`** (55–80 %, nastaveno pro každou fotku v `theme.css`), aby korálové nadpisy a linky zůstaly čitelné. Jiné barvy překryvu se nepoužívají.

### Contrast / Kontrast (WCAG 2.1)

| Text | Background / Pozadí | Ratio | Use / Použití |
|---|---|---|---|
| `#234B78` | `#FFFFFF` / `#FAF6F0` | 8.94 / 8.30 | Any text / Jakýkoli text |
| `#3A78B2` | `#FFFFFF` | 4.66 | Any text / Jakýkoli text |
| `#3A78B2` | `#FAF6F0` | 4.33 | Large text only / Jen velký text |
| `#B24A3E` | `#FFFFFF` / `#FAF6F0` | 5.33 / 4.95 | Any text / Jakýkoli text |
| `#FFFFFF` | `#E26A5C` | 3.26 | Large text only (CTA 20 px bold) / Jen velký text |
| `#FFFFFF` | `#B24A3E` | 5.33 | Any text, e.g. Safety Policy high-risk labels / Jakýkoli text, např. štítky vysokého rizika v Safety Policy |
| `#E26A5C` | `#FFFFFF` | 3.26 | Not for text / Ne pro text → `--action-text` |
| `#E6C0C6` | `#FFFFFF` | 1.65 | Lines only / Jen linky |
| `#FAF6F0` | `#12263F` | 14.19 | Any text / Jakýkoli text |
| `#E6C0C6` | `#12263F` | 9.25 | Any text / Jakýkoli text |
| `#E26A5C` | `#12263F` | 4.69 | Any text / Jakýkoli text |
| `#3A78B2` | `#12263F` | 3.28 | Lines only / Jen linky |
| `#12263F` | `#E26A5C` | 4.69 | Step numbers / Čísla kroků |
| `#234B78` | `#E6C0C6` | 5.41 | Table header / Záhlaví tabulky |
| `#FFFFFF` | `#3A78B2` | 4.66 | Primary social button / Hlavní sociální tlačítko |
| `#FAF6F0` | `#234B78` | 8.30 | Dark mode surfaces / Plochy v tmavém režimu |
| `#E26A5C` | `#234B78` | 2.75 | Not for text / Ne pro text |

Large text = at least 24 px, or 19 px bold. Small text needs 4.5 : 1, large text and lines 3 : 1.
Velký text = aspoň 24 px, nebo 19 px tučně. Malý text potřebuje 4,5 : 1, velký text a linky 3 : 1.

### Derived tints / Odvozené odstíny

Tints for the Home cards are mixed in CSS with `color-mix()`, never typed by hand. The hex values are the fallback for older browsers.
Odstíny pro karty na Home se míchají v CSS přes `color-mix()`, nikdy se nepíšou ručně. Hex hodnoty jsou záloha pro starší prohlížeče.

| Card / Karta | Fill / Výplň | Line / Linka |
|---|---|---|
| Skipper (sea / moře) | `--accent` 6 % → `#F3F7FA` | `--accent` 36 % → `#B8CEE3` |
| Coach (shore / pevnina) | `--soft` 15 % on `--card` → `#F7EEEA` | `--soft` → `#E6C0C6` |
| Leadership at Sea | `--ink` 7 % → `#F0F2F6` | `--ink` 30 % → `#BDC9D6` |

### Typography / Typografie

| Role | Font | Size / Velikost |
|---|---|---|
| H1 | Georgia, regular, letter-spacing −0.055em | 66–120 px (`clamp`) |
| H2 | Georgia, regular | 36–55 px (`clamp`) |
| Subtitle / Podtitul (`.role`) | Georgia italic, `--accent` | 36–67 px |
| Quote / Citát | Georgia italic | 22 px (references 22–30 px) |
| H3, card titles / nadpisy karet | Arial bold | 18–19 px |
| Body / Text | Arial | 16 px (`--text-m`), lead 18 px (`--text-l`) |
| Small / Malý text | Arial | 14 px (`--text-s`), footer 12 px |
| Labels / Popisky | Arial bold, uppercase, letter-spacing .08–.1em | 13–14 px |
| Step numbers / Čísla kroků | Arial 800, `--night` in an `--action` circle | 21 px, circle 32 px |

### Layout / Rozvržení

- Content width / Šířka obsahu: `min(88%, 1280px)`, 90 % below 760 px.
- Section gap / Mezera mezi sekcemi: `--section-gap: 56px`.
- Radius / Zaoblení: 5 px main button, 6 px buttons, 9 px boxes, 999 px pills.
- Lines / Linky: 1 px separators, 3 px card line, 4 px top edge of Home cards.
- Focus / Fokus: `outline: 3px solid var(--ink)`, offset 4 px.
- Breakpoints / Zlomy: 1100 · 900 · 800 · 760 · 620 · 420 px.

## Documents

- [Backlog](docs/backlog.md)
- [Czech glossary](docs/cs-glossary.md)
- [Reference stripe template](docs/references-template.md)
- [New voyage: how-to](docs/voyages-howto.md)
- [Editing the site on GitHub](docs/editing-on-github.md)
- [Safety Policy sources](docs/safety-policy/)

## Licence

© Ing. Ilja Iljuchin. All rights reserved. Texts, photos and documents may not be reused without permission.
