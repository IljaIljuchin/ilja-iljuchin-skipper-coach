# Ilja Iljuchin — Skipper & Coach

> **Draft.** Colour palette and style notes will be added in the *Design* section.

Source of [www.iljuchin.com](https://www.iljuchin.com): the personal website of Ing. Ilja Iljuchin,
leadership coach and offshore skipper based in Prague. The site presents three offers —
leadership coaching, Leadership at Sea programmes and offshore skippering — in English and Czech.

## Tech stack

- Plain HTML, one stylesheet and one small script. No build step, no framework.
- Hosted on [Vercel](https://vercel.com); clean URLs (`/coach`, `/cs/coach`) via `vercel.json`.
- Visit statistics: Cloudflare Web Analytics (no cookies).
- Bookings: cal.com. Forms (CV request, programme enquiry): Tally. The site itself collects no personal data.

## Repository structure

```
/                     Pages (index, coach, programs, skipper, about, privacy, thanks-*, 404, runs*)
cs/                   Czech versions of the pages
assets/css/theme.css  The only stylesheet (colour tokens in :root)
assets/js/site.js     Footer dates, reference carousel, "Read more" on phones
assets/img/           Images (hero, band photos, portraits, share images), flags/
assets/docs/          Downloadable PDFs (Risk Policy, privacy notice)
contact.vcf           Contact card (its URL is printed in QR codes, keep it at the root)
robots.txt, sitemap.xml, vercel.json, favicons
docs/                 Working documents, not deployed (backlog, Czech glossary, templates, PDF sources)
scripts/              Helper scripts, not deployed (Czech page scaffold, PDF printing)
.githooks/            Pre-commit hook (dates, sitemap, FAQ structured data, cache busting, privacy PDFs)
CLAUDE.md             Rules for AI-assisted editing
```

\* `runs.html` is parked: not linked, `noindex`, redirected on production.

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
- Results: GitHub → Actions.

## Design

*To be added: colour palette (light and dark variant), typography and style notes.*

Current colour tokens are defined in `assets/css/theme.css` (`:root`).

## Documents

- [Backlog](docs/backlog.md)
- [Czech glossary](docs/cs-glossary.md)
- [Reference stripe template](docs/references-template.md)
- [Risk Policy sources](docs/risk-policy/)

## Licence

© Ing. Ilja Iljuchin. All rights reserved. Texts, photos and documents may not be reused without permission.
