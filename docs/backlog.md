# Backlog

Work that is planned but not scheduled yet. Newest decisions first.

## Next
- **QR links: owner's steps** (agreed 2026-12-17, docs/qr-links-risk-analysis.md):
  - turn on 2FA for the Vercel account (https://vercel.com/account/settings/authentication);
  - at WEDOS, check auto-renewal and the registrar lock of iljuchin.com and iljuchin.cz, and add a renewal reminder;
  - in UptimeRobot, add an HTTP monitor on `https://www.iljuchin.com/qr/web/card-monitor-2026-12` (it follows the redirect to /cs; UptimeRobot is not counted);
  - decide whether to add one sentence about anonymous QR scan counts to the privacy notice (EN + CZ).

## Waiting
- **GitHub: old commit removal** – support ticket opened 2026-12-01 to remove the cached commit ec5417e (Baltic crew documents). When GitHub confirms, check that https://github.com/IljaIljuchin/ilja-iljuchin-skipper-coach/commit/ec5417e762ae2bf46b5e7c1aa6a18ce9a043f6ce returns 404. Optional: delete the two old Vercel deployments iljuchin-o8a0oxova and iljuchin-lts2b038s (protected, only cleanup).

## Later
- **Tally: one bilingual form instead of EN + CZ pairs** – Tally now supports several languages in one form (noted 2026-12-10). A link with `?_lang=cs` (or `en`) opens the form in that language and hides the language picker. Today there are four pairs: CV request, programme enquiry, voyage waiting list and voyage enquiry. Each pair could become one form with an English and a Czech translation: one place for questions and answers, one webhook or export. What would change:
  - links on the CZ pages get `?_lang=cs`;
  - `FORMS` in `assets/js/voyage.js` keeps one ID per form;
  - each language still needs its own redirect to `/thanks-…` or `/cs/thanks-…`;
  - hidden fields (`cv`, `programme`, `voyage`, `ask`) must work in both languages;
  - update CLAUDE.md (Forms), the privacy notice if the form changes, and the tests.

  First check whether this is available on the current Tally plan.
- **Lefkada 2027: stops and crew status** – route and legs are done (2026-12-02); add the stops in /admin (e.g. Lefkada, Corfu, Argostoli, Zakynthos) so the map shows labels and "Start and finish" fills in. Decide whether the crew is complete (waiting list) or open (Join the crew / Price on request). (moved to Later by the owner 2026-12-03)
- **Admin: standard login instead of the shared key** – owner's decision pending (2026-12-03). DNS of iljuchin.com is at WEDOS, so Cloudflare Access would first need the DNS moved to Cloudflare (copy every record incl. e-mail, then switch nameservers) and `/admin` + `/api/voyage` served through Cloudflare. Alternative without a DNS move: Sign in with Google (OpenID Connect) on `/admin`, API accepts only the owner's e-mail; the shared key stays only for `scripts/voyage.mjs` and the tests. (moved to Later by the owner 2026-12-03)
- **Static site generator (Eleventy or Astro)** – head, navigation and footer in one template instead of copied into every page; language versions, sitemap and cache busting generated, so most of the pre-commit hook goes away. Cost: a build step and npm dependencies, against today's "no build step" rule; a few days to migrate. Decide when the site grows (more pages or languages), at the latest before the full Voyages publication (nav change on every page).
- **References** – collect consented quotes, insert the stripe from docs/references-template.md on Home, Coach, Programs, Skipper (EN + CZ).
- **Tracking: Garmin inReach on board** – a second position source next to the phone: with Starlink on board the phone (Traccar Client) is enough, without it the Garmin inReach (satellite) sends. Plan: inReach MapShare / IPC Outbound feed (KML or webhook) read by a small server job into the same `pts:<device>` store, so a voyage can list both devices and the page shows whichever is newest. Check inReach plan costs and tracking interval.
- **Voyages: full publication** – today reachable by direct link only (soft launch 2026-12-01). To publish: nav link Voyages / Plavby on every page EN + CZ (Home · Coach · Programs · Skipper · Voyages · About), remove `noindex` and the voyages `X-Robots-Tag` header, add the pages to `sitemap.xml` with hreflang, update tests/e2e/voyages.spec.ts. Before that, add the Lefkada stops (see Next).
- **Production monitoring – UptimeRobot (parked, working)** – 8 monitors up since 2026-11-29: homepage (HTTP), keyword checks on /about, /coach, /privacy, /programs, /skipper, and the privacy and Safety Policy PDFs. Public status page: https://stats.uptimerobot.com/i2hXVjb1mp. Later: decide whether to link the status page anywhere, add /cs pages and the tracking API, set alert contacts.
- **Conversion tracking, step 2** – cal.com event types per page are live since 2026-12-01 (coaching-intro, leadership-at-sea, skipper-call; Home quick-chat). Later, if needed: cookieless analytics with events (Plausible or Umami) and CSP update.
- **Newsletter** – sign-up on About and Voyages.
- **LinkedIn articles** – move them onto the site and send them in the newsletter.
- **Photos** – own share images for Home, Skipper and About; a second sailing photo for Skipper.
