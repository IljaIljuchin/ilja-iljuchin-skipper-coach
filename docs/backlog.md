# Backlog

Work that is planned but not scheduled yet. Newest decisions first.

## Next
- **Lefkada 2027: stops and crew status** – route and legs are done (2026-12-02); add the stops in /admin (e.g. Lefkada, Corfu, Argostoli, Zakynthos) so the map shows labels and "Start and finish" fills in. Decide whether the crew is complete (waiting list) or open (Join the crew / Price on request).

## Waiting
- **GitHub: old commit removal** – support ticket opened 2026-12-01 to remove the cached commit ec5417e (Baltic crew documents). When GitHub confirms, check that https://github.com/IljaIljuchin/ilja-iljuchin-skipper-coach/commit/ec5417e762ae2bf46b5e7c1aa6a18ce9a043f6ce returns 404. Optional: delete the two old Vercel deployments iljuchin-o8a0oxova and iljuchin-lts2b038s (protected, only cleanup).

## Later
- **References** – collect consented quotes, insert the stripe from docs/references-template.md on Home, Coach, Programs, Skipper (EN + CZ).
- **Tracking: Garmin inReach on board** – a second position source next to the phone: with Starlink on board the phone (Traccar Client) is enough, without it the Garmin inReach (satellite) sends. Plan: inReach MapShare / IPC Outbound feed (KML or webhook) read by a small server job into the same `pts:<device>` store, so a voyage can list both devices and the page shows whichever is newest. Check inReach plan costs and tracking interval.
- **Voyages: full publication** – today reachable by direct link only (soft launch 2026-12-01). To publish: nav link Voyages / Plavby on every page EN + CZ (Home · Coach · Programs · Skipper · Voyages · About), remove `noindex` and the voyages `X-Robots-Tag` header, add the pages to `sitemap.xml` with hreflang, update tests/e2e/voyages.spec.ts. Before that, add the Lefkada stops (see Next).
- **Production monitoring – UptimeRobot (parked, working)** – 8 monitors up since 2026-11-29: homepage (HTTP), keyword checks on /about, /coach, /privacy, /programs, /skipper, and the privacy and Safety Policy PDFs. Public status page: https://stats.uptimerobot.com/i2hXVjb1mp. Later: decide whether to link the status page anywhere, add /cs pages and the tracking API, set alert contacts.
- **Conversion tracking, step 2** – cal.com event types per page are live since 2026-12-01 (coaching-intro, leadership-at-sea, skipper-call; Home quick-chat). Later, if needed: cookieless analytics with events (Plausible or Umami) and CSP update.
- **Newsletter** – sign-up on About and Voyages.
- **LinkedIn articles** – move them onto the site and send them in the newsletter.
- **Photos** – own share images for Home, Skipper and About; a second sailing photo for Skipper.
