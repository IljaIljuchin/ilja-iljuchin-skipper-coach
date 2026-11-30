# Backlog

Work that is planned but not scheduled yet. Newest decisions first.

## Next
- **Tracking: Garmin inReach on board** – a second position source next to the phone: with Starlink on board the phone (Traccar Client) is enough, without it the Garmin inReach (satellite) sends. Plan: inReach MapShare / IPC Outbound feed (KML or webhook) read by a small server job into the same `pts:<device>` store, so a voyage can list both devices and the page shows whichever is newest. Check inReach plan costs and tracking interval.
- **Voyage admin in English** – the admin page is Czech and its flag switches to the Czech home page (/cs), which is confusing. Proposal: admin in English only, no language flag on the admin page (keep the normal site navigation), all labels and messages in English; the public tracking and voyage pages stay bilingual.
- **Voyage tracking** – hidden /tracking page with OSM + OpenSeaMap, planned GPX route and live positions from Traccar Client; proposal in docs/tracking-proposal.md, decisions made 2026-11-29 (phone primary, old Android backup, 60 min delay, free tiers only, one page for every voyage via /tracking/<slug>). Built and tested on dev 2026-11-29; privacy notice (EN + CZ + PDFs) and CLAUDE.md updated the same day. In production since 2026-11-30 with a test drive. Voyage admin /tracking/admin built on dev 2026-11-30, waiting for the owner's review.
- **Portrait centring** – wherever a personal photo sits above a quote (About, Coach, Skipper), centre the photo on the width of the quote block; keep the quote left-aligned.
- **Show more on long card lists** – "Does this sound familiar?" (Coach) and "What you can develop at sea" (Programmes): show two cards, then a Show more button, like the Read more elsewhere (EN + CZ).
- **Coach portrait** – Coach temporarily shows the About business portrait (portrait-about-wide-640, since 2026-11-29). The owner will pick another photo; its circle should show as much as About and Skipper. The old tight headshot-960.webp stays in assets/img until then.
- **References** – collect consented quotes, insert the stripe from docs/references-template.md on Home, Coach, Programs, Skipper (EN + CZ).

## Later
- **Production monitoring – UptimeRobot (parked, working)** – 8 monitors up since 2026-11-29: homepage (HTTP), keyword checks on /about, /coach, /privacy, /programs, /skipper, and the privacy and Safety Policy PDFs. Public status page: https://stats.uptimerobot.com/i2hXVjb1mp. Later: decide whether to link the status page anywhere, add /cs pages and the tracking API, set alert contacts.
- **Tracking: weather** – built on dev 2026-11-30 (MET Norway, secret link per voyage, privacy notice updated); waiting for the owner's review. Later idea: wind arrow on the map.
- **Photo captions (parked)** – place and date captions were tried on 2026-11-29 and removed on the owner's request; code in commit d8a98a0 if wanted again. Data: hero Baltic Sea 23 Sep 2021; Home band Flensburg Fjord 18 Sep 2020; Coach band Fehmarnsund Bridge 18 Sep 2020; Programmes band Adriatic Sea off Split 18 Nov 2026; Skipper band Baltic Sea, wind force 5, 23 Sep 2021; About band Baltic Sea 23 Sep 2021; sailing portrait Baltic Sea 18 Sep 2020.
- **Production monitoring** – daily GitHub check, GitHub and Vercel failure e-mails are in place; still to do by the owner: Search Console e-mail preferences, Vercel domain setting so iljuchin.cz lands on /cs. Details in the private infrastructure runbook (not in this repo).
- **Sharper photos** – done 2026-11-29 for the Home, Coach and Programmes bands (band-wake-v2, band-bridge-v2, band-night-v2; 1x/2x via image-set), the Skipper sailing portrait (portrait-sea-wide-960) and the About business portrait (portrait-about-wide-640). Still needed from the owner as full-resolution originals (not via WhatsApp, which shrinks to 1600 px): hero (pink sunset, crew at the stern), About band (clouds with red sail), Skipper band (crew in waves). Ask what photo 80 (sunset wake, not on the site) is meant for. Rule: every changed photo gets a new file name (7-day image cache).
- **Conversion tracking** – separate cal.com event types for Coaching, Leadership at Sea and Skippering (one question each), then point each page's Book a call to its own type; later a cookieless analytics with events (Plausible or Umami) and CSP update.
- **Google Business Profile** – fix the category (currently "Sailing club"), decide whether to show the street address, add description, hours, photos.
- **Runs** – planned, underway and past voyages and workshops; `Event` structured data;
  publish it (nav links, sitemap, remove `noindex` and the production redirect).
- **Leadership at sea** – concrete programme format: length, dates, who it is for, price or enquiry.
- **Newsletter** – sign-up on About and Runs.
- **LinkedIn articles** – move them onto the site and send them in the newsletter.
- **Dark mode** – palette variant B for the whole site.
- **Photos** – own share images for Home, Skipper and About; a second sailing photo for Skipper.
- **Static site generator** – consider Eleventy once the Czech pages double the number of files.
