# QR links

Tracked redirect links for the QR codes printed in offers, posters, presentations and other materials.

The owner's step-by-step guide (Czech) for making codes and reading the numbers is [qr-howto.md](qr-howto.md).

## 1. Purpose and URL format

Every scan of a printed QR code increases a few counters in Upstash Redis and then redirects the visitor. This shows which material brings people to LinkedIn, Facebook, the website or a booking. No personal data is stored. Only counters are kept.

```
https://www.iljuchin.com/qr/<target>/<label>
```

- `<target>`: where the link goes. It must be one of the targets in the registry below. An unknown target returns 404.
- `<label>`: which material the code is printed on. Labels are not registered in advance. The function counts any valid label.

How it works:

- `vercel.json` rewrites `/qr/<target>/<label>` to `/api/qr?target=<target>&label=<label>`.
- The function `api/qr.js` counts the scan and answers **302** with `Cache-Control: no-store`. It uses 302 rather than 301 so a target can be changed later without browsers keeping the old destination in their cache.
- Targets and the label rule live in `api/_qr.js`. Redis access goes through `api/_lib.js`, the same helper as the tracking API.

Behaviour:

| Request | Redirect | Counted |
|---|---|---|
| `GET`, known target, valid label | 302 | `qr:t`, `qr:d`, `qr:l`, `qr:ld` (plus the `qr:labels` set) |
| `GET`, known target, invalid label | 302 | only `qr:invalid` |
| `HEAD`, or a user agent containing bot, crawler, spider, preview, facebookexternalhit, LinkedInBot, Slackbot or UptimeRobot | 302 | nothing |
| More than 20 requests in 60 s from one IP (Vercel WAF rule "QR links rate limit") | 429, blocked at the edge | nothing |
| Unknown target | 404 | nothing |
| Redis slow (over 1 s) or down | 302 | nothing; the error is logged on the server (fail open) |

## 2. Target registry

| target | destination | UTM added |
|---|---|---|
| `li` | https://www.linkedin.com/in/iljuchin/ | no |
| `fb` | https://www.facebook.com/ilja.skipper/ | no |
| `web` | https://www.iljuchin.com/cs | yes: `utm_source=qr`, `utm_medium=<kind>`, `utm_campaign=<label>` (only `utm_source=qr` if the label is invalid) |
| `call` | https://cal.com/ilja-iljuchin/leadership-at-sea | no |

Note: Cloudflare Web Analytics does not record query strings, so it does not show UTM parameters yet ([Cloudflare Web Analytics FAQ](https://developers.cloudflare.com/web-analytics/faq/), checked 2026-12-17). The parameters are added anyway, ready for a future analytics tool. Until then, the Redis counters are the source of truth.

## 3. Label convention

```
<kind>-<topic>-<yyyy>-<mm>[-v2]
```

- **kind**: one of the allowed kinds (section 4), in English.
- **topic**: 1 to 3 English words joined by hyphens, for example `fleet`, `las` (Leadership at Sea), `racing`, `six-competencies`, `ten-tips`.
- **yyyy-mm**: the year and month the material was made.
- **version suffix** (optional): `-v2`, `-v3` … when the material changes significantly. The first version has no suffix.

Rules:

- Only lowercase `a-z`, digits `0-9` and hyphens.
- No diacritics and no spaces.
- At most 40 characters.

Examples:

- `offer-fleet-2026-12`
- `poster-six-competencies-2027-01`
- `pdf-ten-tips-2027-02-v2`

Regular expression (in `api/_qr.js`; the length is checked separately):

```
^(offer|poster|pdf|article|presentation|card)-[a-z0-9]+(?:-[a-z0-9]+){0,2}-20\d{2}-(?:0[1-9]|1[0-2])(?:-v(?:[2-9]|[1-9]\d))?$
```

Ceiling: at most 200 distinct `target:label` pairs get their own counters (`MAX_LABELS` in `api/_qr.js`). Valid labels over the ceiling still redirect and still count in the totals `qr:t` and `qr:d`. Their per-label scans go to `qr:overflow` instead. If you ever reach the ceiling for real, raise `MAX_LABELS`.

## 4. Allowed kinds

| kind | meaning | example |
|---|---|---|
| `offer` | a sales offer or proposal (PDF or print) | `offer-fleet-2026-12` |
| `poster` | a poster or roll-up | `poster-six-competencies-2027-01` |
| `pdf` | a downloadable PDF guide or handout | `pdf-ten-tips-2027-02-v2` |
| `article` | a printed or PDF article | `article-crew-briefing-2027-03` |
| `presentation` | slides shown at a talk or meeting | `presentation-las-2027-04` |
| `card` | a business card or flyer | `card-contact-2027-01` |

## 5. Label registry

One row per material. `targets` lists the QR codes printed on it. `tools/qr.mjs --all` reads this table, so keep the format: the label in backticks and the targets separated by commas.

| label | targets | description | created | material file | status |
|---|---|---|---|---|---|
| `offer-fleet-2026-12` | li, fb | Offer: fleet | 2026-12 | (fill in) | draft |
| `offer-las-2026-12` | li, fb | Offer: Leadership at Sea | 2026-12 | (fill in) | draft |
| `offer-racing-2026-12` | li, fb | Offer: racing | 2026-12 | (fill in) | draft |
| `offer-charter-2026-12` | li | Offer: charter | 2026-12 | (fill in) | draft |

Status values:

- `draft`: QR codes generated, not yet distributed.
- `active`: printed or sent.
- `retired`: no longer handed out. Keep the row, because the codes still work.

The material files themselves (offers, proposals) are kept outside this public repository. Only their file names go here.

## 6. How to add a new target or a new label

New label (the usual case):

1. Pick a label by the convention in section 3, for example `poster-las-2027-03`.
2. Add a row to the label registry (section 5) with its targets.
3. Generate the codes (run `cd tools && npm ci` once first):
   ```sh
   node tools/qr.mjs                          # guided: asks for targets, kind, topic, month; adds the registry row
   node tools/qr.mjs li poster-las-2027-03    # one code
   node tools/qr.mjs --all                    # every row of the registry
   ```
   The script refuses an unknown target or an invalid label. The guided mode also adds or updates the registry row.
4. Use `tools/out/qr-<target>-<label>.png` in the material. Print the short URL next to the code (see the operations checklist).

Nothing needs deploying for a new label.

New or changed target (for example, a link to Voyages once it is public):

1. In `api/_qr.js`, add or change one line in `TARGETS`, e.g. `voy: { url: 'https://www.iljuchin.com/voyages', utm: true }`.
2. Update the target registry (section 2) and the targets test in `tests/e2e/site.spec.ts`.
3. Commit on `dev`, wait for the checks, test the link on the preview, then deploy to `main`.

Never remove a target that is printed somewhere. If a destination moves, change the URL instead, so printed codes keep working.

## 7. How to read counts

Quickest: `node tools/qr-stats.mjs` (totals per target and material, last 14 days) or `node tools/qr-stats.mjs <label>` (one material by day). It reads with the **read-only** token from `tools/.env` (git-ignored; see [qr-howto.md](qr-howto.md)) and costs about 4 commands per run.

In the browser: open the Upstash console → database → **Data Browser**. Production keys have no prefix. Previews and local runs write the same keys with the prefix `preview:`, so ignore those.

| Pattern | Meaning |
|---|---|
| `qr:t:*` | total scans per target, e.g. `qr:t:li` |
| `qr:l:*` | total scans per target and material, e.g. `qr:l:li:offer-fleet-2026-12` |
| `qr:d:*` | scans per UTC day and target, e.g. `qr:d:2027-01-15:fb` |
| `qr:ld:*` | scans per UTC day, target and material, e.g. `qr:ld:2027-01-15:li:offer-las-2026-12` |
| `qr:labels` | set of every `target:label` pair counted so far |
| `qr:invalid` | scans with a label that breaks the convention |
| `qr:overflow` | scans of new labels refused by the 200-label ceiling |

Scans of one material:

- Total for all targets: search `qr:l:*:offer-fleet-2026-12`.
- By day: search `qr:ld:*:offer-fleet-2026-12`.

From a terminal, with the REST URL and token from the console (keep the token out of the repository and out of the shell history):

```sh
curl -s -H "Authorization: Bearer $TOKEN" "$URL/scan/0/match/qr:l:*/count/1000"
curl -s -H "Authorization: Bearer $TOKEN" "$URL/get/qr:l:li:offer-fleet-2026-12"
```

What the numbers mean (details in the risk analysis, R11):

- A count is a scan, not a person. One person scanning twice counts twice.
- Bots that do not identify themselves are counted.
- A code scanned from a PDF on a screen counts the same as a printed one.

There is no public statistics endpoint. Only the Upstash console shows the numbers.

## 8. Privacy note

- The redirect stores only counters: the target, the label and the UTC date.
- It stores no IP address, user agent, cookie, referrer or device identifier.
- Error log lines carry only the error name and message.
- Vercel itself processes the visitor's IP address to serve the request, as for every page of the site. Its runtime logs are kept for 1 hour on the Hobby plan ([Vercel runtime logs](https://vercel.com/docs/logs/runtime)).

See the risk analysis (R9) for the privacy policy question.

## 9. Operations checklist

Before printing or sending a new material:

1. [ ] Choose the label (section 3) and add a row to the label registry (section 5).
2. [ ] Generate the QR code with `tools/qr.mjs` and place the PNG at a printed size of at least 2 × 2 cm, with the white border intact.
3. [ ] Print the short URL under the code as a fallback (e.g. `www.iljuchin.com/qr/li/offer-fleet-2026-12`).
4. [ ] Scan the printed proof or the PDF with a phone and check that it opens the right page.
5. [ ] In the Upstash Data Browser, check that `qr:l:<target>:<label>` went up by 1.
6. [ ] Set the row's status to `active` when the material goes out.

## 10. Risks

See [qr-links-risk-analysis.md](qr-links-risk-analysis.md).
