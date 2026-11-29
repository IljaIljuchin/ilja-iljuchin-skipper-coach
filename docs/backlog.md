# Backlog

Work that is planned but not scheduled yet. Newest decisions first.

## Next
- **Ask the owner about UptimeRobot** – he sets up the 5 keyword monitors himself (runbook 5.1); ask whether they are done and check they are green.
- **Portrait centring** – wherever a personal photo sits above a quote (About, Coach, Skipper), centre the photo on the width of the quote block; keep the quote left-aligned.
- **Show more on long card lists** – "Does this sound familiar?" (Coach) and "What you can develop at sea" (Programmes): show two cards, then a Show more button, like the Read more elsewhere (EN + CZ).
- **Branch protection and visual checks** – approved 2026-11-29, in progress: PR-only merges into main with required checks, Playwright screenshot comparison of heroes, photo bands and portraits, band height and photo checks.
- **References** – collect consented quotes, insert the stripe from docs/references-template.md on Home, Coach, Programs, Skipper (EN + CZ).

## Later
- **Branch protection** – merge into `main` only through a pull request whose post-deploy checks on the dev preview have passed (GitHub branch protection rules).
- **Production monitoring** – daily GitHub check, GitHub and Vercel failure e-mails are in place; still to do by the owner: UptimeRobot keyword monitors, Search Console e-mail preferences, Vercel domain setting so iljuchin.cz lands on /cs. Details in the private infrastructure runbook (not in this repo).
- **Sharper photos** – re-export band and portrait photos from the originals at 2400–3200 px and serve 1x/2x versions (image-set / srcset).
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
