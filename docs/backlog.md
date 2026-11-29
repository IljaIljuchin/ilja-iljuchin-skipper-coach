# Backlog

Work that is planned but not scheduled yet. Newest decisions first.

## Next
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
