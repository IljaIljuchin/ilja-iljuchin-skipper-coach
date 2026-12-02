# Backlog

Work that is planned but not scheduled yet. Newest decisions first.

## Next
- **GitHub: old commit removal** – support ticket opened 2026-12-01 to remove the cached commit ec5417e (Baltic crew documents). When GitHub confirms, check that https://github.com/IljaIljuchin/ilja-iljuchin-skipper-coach/commit/ec5417e762ae2bf46b5e7c1aa6a18ce9a043f6ce returns 404. Optional: delete the two old Vercel deployments iljuchin-o8a0oxova and iljuchin-lts2b038s (protected, only cleanup).
- **Tracking: Garmin inReach on board** – a second position source next to the phone: with Starlink on board the phone (Traccar Client) is enough, without it the Garmin inReach (satellite) sends. Plan: inReach MapShare / IPC Outbound feed (KML or webhook) read by a small server job into the same `pts:<device>` store, so a voyage can list both devices and the page shows whichever is newest. Check inReach plan costs and tracking interval.
- **Voyage admin in English** – the admin page is Czech and its flag switches to the Czech home page (/cs), which is confusing. Proposal: admin in English only, no language flag on the admin page (keep the normal site navigation), all labels and messages in English; the public tracking and voyage pages stay bilingual.
- **Show more on long card lists** – "Does this sound familiar?" (Coach) and "What you can develop at sea" (Programs): show two cards, then a Show more button, like the Read more elsewhere (EN + CZ).
- **Coach portrait** – Coach temporarily shows the About business portrait (portrait-about-wide-640, since 2026-11-29). The owner will pick another photo; its circle should show as much as About and Skipper. The old tight headshot-960.webp stays in assets/img until then.
- **References** – collect consented quotes, insert the stripe from docs/references-template.md on Home, Coach, Programs, Skipper (EN + CZ).

## Later
- **Voyages: full publication** – today reachable by direct link only (soft launch 2026-12-01). To publish: nav link Voyages / Plavby on every page EN + CZ (Home · Coach · Programs · Skipper · Voyages · About), remove `noindex` and the voyages `X-Robots-Tag` header, add the pages to `sitemap.xml` with hreflang, update tests/e2e/voyages.spec.ts. Before that, finish the TBD legs of Scotland & Faroes 2028.
- **Production monitoring – UptimeRobot (parked, working)** – 8 monitors up since 2026-11-29: homepage (HTTP), keyword checks on /about, /coach, /privacy, /programs, /skipper, and the privacy and Safety Policy PDFs. Public status page: https://stats.uptimerobot.com/i2hXVjb1mp. Later: decide whether to link the status page anywhere, add /cs pages and the tracking API, set alert contacts.
- **Photo captions (parked)** – place and date captions were tried on 2026-11-29 and removed on the owner's request; code in commit d8a98a0 if wanted again. Data: hero Baltic Sea 23 Sep 2021; Home band Flensburg Fjord 18 Sep 2020; Coach band Fehmarnsund Bridge 18 Sep 2020; Programs band Adriatic Sea off Split 18 Nov 2026; Skipper band Baltic Sea, wind force 5, 23 Sep 2021; About band Baltic Sea 23 Sep 2021; sailing portrait Baltic Sea 18 Sep 2020.
- **Sharper photos** – done 2026-11-29 for the Home, Coach and Programs bands (band-wake-v2, band-bridge-v2, band-night-v2; 1x/2x via image-set), the Skipper sailing portrait (portrait-sea-wide-960) and the About business portrait (portrait-about-wide-640). Still needed from the owner as full-resolution originals (not via WhatsApp, which shrinks to 1600 px): hero (pink sunset, crew at the stern), About band (clouds with red sail), Skipper band (crew in waves). Ask what photo 80 (sunset wake, not on the site) is meant for. Rule: every changed photo gets a new file name (7-day image cache).
- **Conversion tracking, step 2** – cal.com event types per page are live since 2026-12-01 (coaching-intro, leadership-at-sea, skipper-call; Home quick-chat). Later, if needed: cookieless analytics with events (Plausible or Umami) and CSP update.
- **Newsletter** – sign-up on About and Voyages.
- **LinkedIn articles** – move them onto the site and send them in the newsletter.
- **Dark mode** – palette variant B for the whole site.
- **Photos** – own share images for Home, Skipper and About; a second sailing photo for Skipper.
- **Static site generator** – consider Eleventy once the Czech pages double the number of files.
