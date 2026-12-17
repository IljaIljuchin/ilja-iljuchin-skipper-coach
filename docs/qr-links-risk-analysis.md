# QR links: risk analysis

Risk analysis of the QR redirect described in [qr-links.md](qr-links.md).

**Update 2026-12-17, approved by the owner and done:**

- Vercel WAF rule "QR links rate limit" published: raw path starts with `/qr/`, 20 requests per 60 s per IP, fixed window, deny.
- Function region set to Frankfurt: `"regions": ["fra1"]` in `vercel.json`. Before, responses showed `x-vercel-id: fra1::iad1::…`, so functions ran in Washington, D.C.
- UptimeRobot added to the user agents that are not counted.

The owner's own steps were also done on 2026-12-17: Vercel 2FA turned on; WEDOS auto-renewal and registrar lock checked; UptimeRobot monitor on `/qr/web/card-monitor-2026-12` added; the local `.env.local`, which held the full token, deleted. The owner decided not to add a QR sentence to the privacy notice.

- **Written:** 2026-12-17.
- **Implementation assessed:** `api/qr.js`, `api/_qr.js`, the `/qr/:target/:label` rewrite in `vercel.json`, and `redis()` in `api/_lib.js`.
- **Sources:** service limits were checked on 2026-12-17 in the official documentation, linked at each claim. Anything the documentation did not state is marked **unverified**.

## How the implementation behaves

| Case | Response | Redis commands | Round trips |
|---|---|---|---|
| Valid scan | 302 | 6: `SADD qr:labels`, `SCARD qr:labels`, `INCR qr:t`, `INCR qr:d` in the first pipeline; `INCR qr:l`, `INCR qr:ld` in the second | 2 |
| Invalid label | 302 | 1: `INCR qr:invalid` | 1 |
| New label over the 200-label ceiling | 302 | 6: `SREM` + `INCR qr:overflow` instead of the per-label keys | 2 |
| `HEAD` request or bot user agent | 302 | 0 | 0 |
| Unknown target | 404 | 0 | 0 |

The brief asked for 4 commands per scan in one pipeline. The label ceiling (R4) needs the `SADD`/`SCARD` result before the per-label keys are written. That makes 6 commands in 2 round trips. Without the ceiling it would be 4 commands in one pipeline.

Every Redis request has a 1-second timeout, so a scan waits at most about 2 seconds for Redis. Any Redis error is caught, logged as `qr: count failed: <name> <message>`, and the visitor is redirected anyway.

Verified locally on 2026-12-17:

- **Normal `GET`:** every counter went up by exactly 1.
- **`HEAD` and the bot user agents** (Googlebot, facebookexternalhit, LinkedInBot, Slackbot): 0.
- **Invalid label:** only `qr:invalid` changed.
- **Production keys:** none were created. Local runs use the `preview:` prefix.

The Upstash free plan bills every command in a pipeline separately. "each command inside a pipeline or transaction is still billed individually" ([Upstash billing](https://upstash.com/docs/redis/overall/billing)). Pipelining saves round trips, not commands.

**Budget on the free plan:**

- 500,000 commands per month ([Upstash pricing](https://upstash.com/docs/redis/overall/pricing)) ÷ 6 ≈ **83,000 counted scans per month**.
- That budget is **shared with the voyage tracking API**, which uses the same and only database (free plan: 1 database).
- Real use (tens to hundreds of scans a month) is far below this. Check the current monthly use under Upstash console → database → Usage.

---

## R1. Upstash Redis unavailable, monthly limit reached, or database deleted

**Description.** Redis can be down or slow. It can also start refusing commands when the free plan's 500K monthly commands are used up: "The exceeding commands return an exception" ([Upstash FAQ](https://upstash.com/docs/redis/help/faq)), with the error `ERR max requests limit exceeded` ([troubleshooting](https://upstash.com/docs/redis/troubleshooting/max_requests_limit)). Finally, the database can disappear: "Free tier databases that receive no requests are deleted after about 30 days of inactivity". Upstash sends warning e-mails after 15 days and again 7 days later, and takes a backup before deleting ([Upstash FAQ](https://upstash.com/docs/redis/help/faq)).

- **Likelihood:**
  - Short outage: low.
  - Monthly limit: low at real scan volumes, but see R2.
  - Deletion: low. The daily Production check and the tracking pages read Redis, which keeps the database active.
- **Impact:** low for scanners, medium for me.
- **Scanners:** nothing visible. The fail-open path was tested on 2026-12-17 against the handler with four failures. Every request still got a 302 with the right `Location`:
  - connection refused: 302 in 0–14 ms;
  - unreachable host: 302 after the 1 s timeout;
  - wrong token (HTTP 401): 302;
  - Redis not configured: 302.

  An error inside a pipeline result (such as the limit error) throws in `redis()` and takes the same path.
- **Me:**
  - Scans during the outage are lost, with no catch-up.
  - Counters already stored are kept. Over the limit they are still readable in the console, but new commands fail until the next month or an upgrade.
  - If the database is deleted, all counters are gone unless restored from the Upstash backup.
  - **The tracking API stops working too**, because it shares the database.
- **Detection:**
  - Vercel runtime logs show `qr: count failed` lines. They are kept for 1 hour on Hobby ([Vercel runtime logs](https://vercel.com/docs/logs/runtime)), so they are only useful for live checks.
  - The Upstash console shows the monthly usage, and Upstash sends inactivity e-mails.
  - The daily Production check does not detect a counting failure, because its QR test uses HEAD.
- **Mitigation:**
  - Fail open with a 1 s timeout per request: implemented.
  - Keep the daily Production check running, since it keeps the database active: accepted.
  - Look at Usage monthly: proposed.
  - A usage alert would need a paid plan or a monitoring job (about 2 h of work): not recommended now.
- **Status:** implemented (fail open), accepted (lost scans during outages).

## R2. Volume abuse that exhausts the free plans

**Description.** A script calls `/qr/<target>/<valid label>` in a loop. Each request costs one Vercel function invocation and 6 Redis commands.

**Upstash Free:**

- 500K commands per month. Over the limit, commands fail with an exception (R1).
- Over 10,000 commands per second, "requests are temporarily throttled" ([Upstash FAQ](https://upstash.com/docs/redis/help/faq)).
- No charge is possible without a payment method. Adding one "moves every free resource on the account to its paid plan" ([Upstash pricing](https://upstash.com/docs/redis/overall/pricing)).

**Vercel Hobby:**

- Included: 1,000,000 function invocations and 1,000,000 CDN requests per month ([Vercel Hobby](https://vercel.com/docs/plans/hobby)).
- Over the limit: "you will have to wait until 30 days have passed before you can use the feature again", and "Vercel can pause a Hobby team that exceeds its included usage limits".
- A paused Hobby team "doesn't resume on its own when that period ends" ([fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines)).
- There is no paid overage on Hobby.

**Time to exhaust, one client at a constant rate:**

| Rate | Upstash 500K commands (6 per scan) | Vercel 1M invocations |
|---|---|---|
| 1 request/s | about 23 hours | about 11.6 days |
| 10 requests/s | about 2.3 hours | about 28 hours |
| 100 requests/s | about 14 minutes | about 2.8 hours |

The Upstash times assume the whole monthly budget is still free. In practice part of it is already used by tracking.

- **Likelihood:** low. It needs someone who targets this site on purpose. A personal site with low traffic is not an attractive target, and random crawlers seldom find `/qr/` URLs, which are not linked from any page.
- **Impact:** high.
  - After Upstash runs out: no counting, and voyage tracking is down for the rest of the month.
  - After Vercel runs out: **the whole website can be paused**, including every printed QR code, until it is manually restored.
- **Scanners:** redirects keep working while only Upstash is exhausted. If Vercel pauses the team, every page and every QR code fails.
- **Me:** loss of tracking, possibly of the whole site, and analytics full of fake scans.
- **Detection:** Vercel usage e-mails and the dashboard (Usage), the Upstash console (Usage), and a sudden jump in `qr:d:<day>:*`.
- **Mitigation:**
  - A Vercel WAF rate-limit rule on `/qr/`: proposed, recommended **now** (R7).
  - Attack Mode during an attack: proposed, on demand. "requests blocked by Attack Mode do not count towards your usage limits" ([Attack Mode](https://vercel.com/docs/vercel-firewall/attack-mode)).
  - HEAD and bots cost 0 commands: implemented.

  This risk is not new. Static pages already count as CDN requests against the same 1M Hobby allowance, so a flood of any page could pause the team. The QR endpoint adds function invocations and Redis commands on top.
- **Status:** partly implemented. WAF rule proposed.

## R3. Dependence of printed codes on Vercel, the domain, DNS and Upstash

**Description.**

- Every printed code points to `www.iljuchin.com`. The domain is registered and its DNS is hosted at WEDOS, the site at Vercel, and the counters at Upstash.
- Upstash is not critical, because of fail open (R1).
- If Vercel is down, the team is paused (R2), the Hobby terms change, or the domain expires or is taken, every printed code stops working. Printed material cannot be updated.
- **Unverified:** whether a commercial use of Hobby (offers for paid services) fits Vercel's Hobby terms. The fair-use page that was read did not state it. Check the Vercel terms before relying on Hobby long term.

- **Likelihood:** low. Domain expiry is the most likely cause and is avoidable.
- **Impact:** high. Every material in circulation is affected, for as long as it is in circulation.
- **Scanners:** a browser error or a Vercel error page.
- **Me:** lost contacts from every material in print. There is no way to reach people who scanned a dead code.
- **Detection:** UptimeRobot already watches the home page, with 8 monitors since 2026-11-29. Proposed: add one keyword monitor on a QR URL, e.g. `HEAD /qr/web/card-monitor-2026-12` expecting 302. HEAD is not counted.
- **Mitigation:**
  1. Domain auto-renewal and registrar lock at WEDOS, with a renewal reminder in the calendar. Proposed, recommended **now**: 10 minutes, no cost. I could not check the current WEDOS settings.
  2. Fallback redirect at another level: proposed, recommended **only if needed**.
     - Keep a ready static fallback, for example a Cloudflare Pages or Netlify site with a `_redirects` file that sends `/qr/li/*` → LinkedIn and so on. On an incident, switch the `www` DNS record at WEDOS to it.
     - The fallback does not count scans, and the switch is limited by the DNS TTL.
     - Effort: about 2 hours to prepare, no cost on free plans.
  3. Print the short URL under every code (operations checklist), so a reader can still type it. Implemented in the checklist.
  4. Keep targets in `api/_qr.js` stable. Change destination URLs, never remove printed targets. Documented.
- **Status:** proposed (1, 2), implemented (3, 4).

## R4. Unbounded key growth

**Description.** Anyone can invent labels. An invalid label adds no key (only `qr:invalid` grows), but a valid label creates up to 2 permanent keys and 1 key per day per target.

- **Implemented ceiling:**
  - At most `MAX_LABELS = 200` distinct `target:label` pairs are kept in the set `qr:labels`.
  - A new pair over the ceiling is removed again (`SREM`) and counted in `qr:overflow`. Its per-label keys are never written.
  - The keys `qr:t` and `qr:d` are bounded by the 4 targets.
- **Worst case after the ceiling:**
  - 200 `qr:l` keys.
  - At most 200 × 365 `qr:ld` keys plus 4 × 365 `qr:d` keys per year: about 74,000 keys a year, roughly 7–10 MB a year at an estimated 100–130 bytes per key (unverified estimate).
  - That is far below the free 250 MB ([Upstash pricing](https://upstash.com/docs/redis/overall/pricing)). Writing those keys also needs commands, so R2 hits long before memory does.
- **Is the regex alone enough?** No. The topic part accepts any 1–3 words, so the regex allows an unlimited number of valid labels. The ceiling closes that.
- **Likelihood:** low.
- **Impact:** low for storage. Medium for analytics: an attacker can fill the 200 slots with fake labels, and then my genuinely new labels go to `qr:overflow`.
- **Scanners:** nothing. The redirect always works.
- **Me:** missing per-label counts for new materials until the fake labels are removed.
- **Detection:** `qr:overflow` greater than 0, or `SCARD qr:labels` close to 200.
- **Mitigation:**
  - Ceiling: implemented.
  - To recover: delete the fake members from `qr:labels` and their `qr:l` / `qr:ld` keys in the Data Browser, or raise `MAX_LABELS`. Documented.
  - Optional allow-list of labels: proposed, **not recommended**. It would need a deploy for every new material, which the brief rules out.
  - Optional expiry of daily keys: proposed, not recommended. It needs one extra `EXPIRE` per key, so 6 → 8 commands per scan.
- **Status:** implemented.

## R5. Open redirect and injection

**Description.** The risks are an open redirect, header injection through the label, URL injection into the UTM parameters, and log injection.

- **Destination.**
  - The destination comes only from `TARGETS` in `api/_qr.js`.
  - The lookup uses `Object.hasOwn`, so names such as `constructor` or `__proto__` give 404 (tested).
  - A full URL as the target gives 404 (tested: `?target=https://evil.example` → 404).
- **Label.**
  - The label is written into the `Location` header only for the target `web`, only after it passes the regex (`[a-z0-9-]` only, at most 40 characters), and only through `URLSearchParams`, which encodes it.
  - Tested: `/qr/web/Bad%0d%0aSet-Cookie:x=1` and `/qr/web/offer-fleet-2026-12%26utm_source%3Devil` gave a clean `Location: https://www.iljuchin.com/cs?utm_source=qr` with no extra header or parameter.
- **Logs.** Log lines contain only the error name and message, never the label or the user agent.
- **Long input.** The length is checked before the regex, and the regex is linear, so there is no catastrophic backtracking.
- **Found during testing.** Query parameters in the request override the rewrite's parameters: `/qr/li/x?target=web&label=y` behaves like `/qr/web/y`. This gives no new capability, because the same request can be written as a path, and the target is still limited to `TARGETS`.
- **Likelihood:** low.
- **Impact:** low (a redirect only to my own destinations).
- **Scanners and me:** no effect.
- **Detection:** not needed.
- **Mitigation:** allow-list of targets, regex, `URLSearchParams` encoding and minimal logging: implemented. Query override: accepted.
- **Status:** implemented.

## R6. Attacks on me personally: denial of service, scraping, skewing the counters

**Description.**
- **Denial of service.** See R2.
- **Scraping.** There is nothing to scrape. There is no stats endpoint and the counts are not public. An attacker learns only the 4 public destinations, which are already linked from the site.
- **Skewing.** Anyone who sees a printed code can inflate its counter by repeated requests with a browser user agent.

**Realistic threat.** For a personal site with low traffic, a targeted attack is unlikely. The plausible case is an unknown script or crawler that hits a URL found in a public PDF. That costs little at normal crawl rates.

- **Likelihood:** low.
- **Impact:** low for scanners, medium for me (misleading numbers, worst case R2).
- **Scanners:** none.
- **Me:** wrong conclusions about which material works.
- **Detection:**
  - Implausible jumps in `qr:d:*` or `qr:ld:*` for one day.
  - A label scanned before its material was sent out.
- **Mitigation (proportional):**
  - WAF rate limit on `/qr/` (R7): proposed, recommended now.
  - Read daily keys, not only totals, before drawing conclusions: documented.
  - Do not publish the codes of private offers: operational, accepted.
- **Status:** accepted, with the R7 proposal.

## R7. Rate limiting: options and costs

| Option | Cost in Redis commands | Money | Effort | Recommendation |
|---|---|---|---|---|
| **Vercel WAF rate-limit rule** on path prefix `/qr/`, e.g. 20 requests per 60 s per IP, action deny (429) | **0** | Hobby includes 1 rate-limit rule per project (within 3 custom rules) and 1,000,000 allowed requests ([WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), [WAF usage and pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing)) | 10 minutes in the dashboard (Firewall → Rules), no code | **Recommended now** |
| **Attack Mode** (challenge for all visitors) | 0 | free; "requests blocked by Attack Mode do not count towards your usage limits" ([Attack Mode](https://vercel.com/docs/vercel-firewall/attack-mode)) | 1 click, for 1, 6 or 24 hours | On demand during an attack |
| **@upstash/ratelimit** in the function | fixed window: **3** commands on the first call, **2** on later calls; sliding window: **5** / **4**; a blocked request still costs **2–3** on a cache miss, 0 on a local cache hit ([ratelimit costs](https://upstash.com/docs/redis/sdks/ratelimit-ts/costs)) | 0 on the free plan, but it uses the shared budget: 6 → 8 commands per scan (+33 %) with fixed window | about 1 hour, plus a new npm dependency | **Not recommended.** It spends the same budget it protects, and it runs only after the function is already invoked. |

Notes on the WAF rule:

- Hobby rate limiting uses a fixed window of 10 s to 10 min and the keys IP or JA4 digest ([WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)).
- "WAF deny, challenge, or rate-limit mitigated traffic does not incur CDN Requests or Fast Data Transfer" ([WAF usage and pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing)).
- **Unverified:** whether a request denied by the rule counts as a function invocation. Requests are blocked at the edge before the function runs, so it should not, but the documentation does not say so.
- People behind one company NAT could share an IP. At 20 scans a minute this does not matter for real scans.

## R8. Secrets and configuration

**Description.**

**The token.**
- The functions use `KV_REST_API_TOKEN`, the Upstash **Standard** token with full read and write access ([Upstash REST API](https://upstash.com/docs/redis/features/restapi)).
- The same token serves tracking and QR. A **Read Only** token also exists (`KV_REST_API_READ_ONLY_TOKEN`) but cannot `INCR`.
- If the token leaks, all data can be read, changed or deleted, including voyage tracking and its secret IDs.

**Where the token lives.**
- In Vercel, for Production, Preview and Development.
- Since this task, also in the local file `.env.local`, written by `vercel env pull` and ignored by git.

**Rotation.**
- "You can revoke both Standard and Read Only tokens by resetting password of your database".
- "Resetting the password restarts the database, so it is briefly unavailable" ([Upstash REST API](https://upstash.com/docs/redis/features/restapi), [Upstash security](https://upstash.com/docs/redis/features/security)).
- **Unverified:** whether the Vercel Upstash integration updates the `KV_REST_API_*` variables in Vercel by itself after a reset. Check in Vercel → Settings → Environment Variables after a rotation, and redeploy.

**Preview and Production separation.**
- One database serves both (the free plan has 1 database).
- Previews and local runs write only keys with the prefix `preview:`. This is a logical separation, not a security boundary, because the token is the same.

**The Vercel account.** The Vercel CLI warned on 2026-12-17 that the account has no two-factor authentication. Whoever controls the account controls the domain routing, the environment variables and therefore the token.

- **Likelihood:** low.
- **Impact:** high (data loss or manipulation across tracking and QR).
- **Scanners:** a changed target is not possible through Redis, because targets live in code. So a token leak cannot redirect scanners elsewhere.
- **Me:** lost or falsified counters and tracking data.
- **Detection:** unexpected keys or values in the Data Browser, or unexpected deployments in Vercel.
- **Mitigation:**
  - No secrets in the repository: `.env*` is git-ignored except `.env.example`, which has names only. Implemented.
  - Turn on 2FA for the Vercel account: proposed, **recommended now**, 5 minutes ([Vercel authentication settings](https://vercel.com/account/settings/authentication)).
  - Delete `.env.local` from this computer after testing, or keep it only while needed: proposed, recommended now.
  - Rotate the token: proposed, **only on suspicion of a leak**. 15 minutes; tracking and QR briefly fail open during the restart.
  - A separate token or ACL user with only `INCR`, `SADD`, `SREM` and `SCARD` on `qr:*`: proposed, not recommended now. Upstash ACL users exist, but setting this up and keeping it in sync costs about 2 hours for a small gain.
- **Status:** implemented (repository hygiene), proposed (2FA, rotation).

## R9. Privacy and GDPR

This is a factual summary, not legal advice.

**Stored in Redis.** Only counters, keyed by target, label and UTC date. No IP address, user agent, cookie, referrer or identifier is stored or derived. By design this is not personal data.

**Vercel logs.**
- Vercel processes the visitor's IP address to serve every request, as it does for every page of the site.
- Runtime logs on Hobby are kept for 1 hour ([Vercel runtime logs](https://vercel.com/docs/logs/runtime)).
- **Unverified:** whether client IPs appear in the log entries. The log-details table lists the user agent and the region, but no IP field.
- The function logs nothing about the visitor. It logs only error names and messages.

**Destinations.** After the redirect, LinkedIn, Facebook and cal.com process the visit under their own policies. The `web` target adds UTM parameters that describe the material, not the person.

**Current privacy notice** (`privacy.html`, `cs/privacy.html`):
- It says the site "does not track you".
- It lists Upstash only for "boat positions for voyage tracking".
- It already covers Vercel's short-lived technical logs.

**Recommendation.** Ask whoever reviews your GDPR texts whether to add one sentence (EN + CZ). For example: "Links behind printed QR codes (/qr/…) count scans anonymously per material and day; no IP address or device data is stored (Upstash, Frankfurt)." Also consider extending the Upstash line to "boat positions and anonymous QR scan counts". The pre-commit hook regenerates the privacy PDFs.

- **Likelihood:** low. Impact: low.
- **Status:** implemented (no personal data), proposed (privacy notice wording, to verify).

## R10. A forged or replaced QR code

**Description.** On a poster in a public place, someone can stick another QR code over mine, leading to a phishing or scam page. The website cannot detect or prevent this.

- **Likelihood:** low for offers sent by e-mail; low to medium for posters in public places.
- **Impact:** medium. My name is used against my contacts.
- **Scanners:** they land on a foreign page.
- **Me:** reputation damage. Scans stop arriving in my counters, and nothing alerts me.
- **Detection:** a public poster whose label count drops to zero; reports from people.
- **Mitigation (operational):**
  - Always print the short URL under the code (`www.iljuchin.com/qr/...`), so the domain shown in the phone's camera preview can be compared with the printed text. Implemented in the checklist.
  - Keep the code inside the design rather than as a separate sticker, and check posters you put up.
  - Never use URL shorteners, so the domain stays recognisable.
- **Status:** implemented (checklist), accepted (residual).

## R11. Accuracy of the numbers

What a count means: **one GET request to the redirect that did not identify itself as a bot**. It is not a person and not a conversion.

**Counted although not a person:**
- Bots and scripts with a browser user agent, and tools such as `curl`.
- E-mail security scanners that open links in messages or attachments. Some security products are reported to decode QR codes in e-mails. **Unverified** whether any of them requests the URL, but offers sent as PDF by e-mail could get a scan from the recipient's mail security.

**Counted more than once:** one person scanning twice, or a browser reloading. There is no de-duplication, because that would need an IP or a cookie (R9).

**Not counted:**
- Scans while Redis is unavailable (R1).
- HEAD requests.
- Link previews whose user agent contains one of the listed words. Other preview fetchers, such as some messaging apps, may be counted.

**A code on a screen equals a printed one.** A QR code scanned from a PDF on a screen counts the same as a printed one, because the label identifies the material, not the medium. Use a different kind (`pdf-` vs `offer-` vs `poster-`) when the difference matters.

**Days are UTC.** Prague midnight is 23:00 or 22:00 UTC, so late-evening scans land on the next day.

**The website after the redirect.** Cloudflare Web Analytics "do not log query strings". The answer to "Does Cloudflare Web Analytics support UTM parameters?" is "Not yet" ([Cloudflare Web Analytics FAQ](https://developers.cloudflare.com/web-analytics/faq/)). **So the UTM parameters on the `web` target are not visible in the current analytics.** What a QR visitor did next on the site cannot be seen today. The parameters are harmless and stay in place for a future analytics tool.

- **Likelihood:** high that numbers include some noise. **Impact:** low.
- **Mitigation:** compare materials with each other rather than reading absolute numbers. Check the daily keys for spikes. The bot filter is implemented.
- **Status:** accepted.

## R12. Shared Redis budget with voyage tracking (additional)

**Description.**
- The free plan allows one database, so QR counting and live voyage tracking share 500K commands a month.
- A burst of QR traffic, legitimate or not, during a voyage can push tracking over the limit.
- Then positions stop being stored and the tracking page stops updating until the next month.

- **Likelihood:** low. **Impact:** medium.
- **Detection:** Upstash Usage before and during voyages.
- **Mitigation:**
  - WAF rule (R7): proposed.
  - Before a voyage, check that Usage is below about 50 %: proposed.
  - Moving to a paid plan (pay as you go) removes the hard limit but adds billing: proposed, only if needed.
- **Status:** proposed.

## R13. Redirect latency and function region (additional)

**Description.**
- Counting adds up to two Redis round trips before the redirect. Locally (Prague → Upstash Frankfurt) they took tens to a couple of hundred milliseconds.
- If the Vercel functions run far from Frankfurt, each round trip crosses the Atlantic. **Unverified:** the project's function region. `vercel.json` sets none. Check Vercel → Settings → Functions → Region; Frankfurt (`fra1`) is the natural match.
- A cold start adds time to the first scan after a quiet period.

- **Likelihood:** medium. **Impact:** low. It is about half a second at worst, and capped by the 1 s timeout per request.
- **Scanners:** a slightly slower redirect.
- **Mitigation:**
  - Timeouts: implemented.
  - Set the function region to Frankfurt if it is not: proposed, recommended now, 2 minutes.
- **Status:** implemented, region check proposed.

## R14. A wrong code goes to print (additional)

**Description.** A typo in the label, or the wrong target, printed on paper cannot be fixed. An invalid label still redirects but counts only in `qr:invalid`, and a wrong target sends people to the wrong place.

- **Likelihood:** medium (manual work). **Impact:** medium for that material.
- **Mitigation:**
  - `tools/qr.mjs` refuses unknown targets and invalid labels, using the same rule as the function.
  - The checklist requires a phone scan of the proof and a counter check before printing.
- **Status:** implemented.

---

## Summary

Severity = likelihood × impact (low 1, medium 2, high 3). Sorted from most to least severe.

| # | Risk | Likelihood | Impact | Severity | Status | Next step |
|---|---|---|---|---|---|---|
| R14 | Wrong code goes to print | medium | medium | 4 | implemented | Generator validates; follow the checklist |
| R2 | Volume abuse exhausts Vercel or Upstash free plans | low | high | 3 | implemented (WAF rule, 2026-12-17) | Attack Mode on demand |
| R3 | Printed codes depend on Vercel, domain, DNS | low | high | 3 | implemented (WEDOS checked, UptimeRobot monitor) | Static fallback, only if needed |
| R8 | Token leak, account takeover | low | high | 3 | implemented (2FA, `.env.local` deleted) | Rotate on suspicion |
| R11 | Numbers are noisy; UTM not visible in analytics | high | low | 3 | accepted | Read daily keys; compare materials |
| R13 | Redirect latency, function region | medium | low | 2 | implemented (`fra1`, 2026-12-17) | none |
| R1 | Upstash down, limit reached, DB deleted | low | medium | 2 | implemented | Monthly Usage look |
| R6 | Personal attack, skewed counts | low | medium | 2 | accepted | Covered by the R7 proposal |
| R10 | Forged sticker over a QR code | low | medium | 2 | implemented (checklist) | Short URL printed under every code |
| R12 | Shared budget with voyage tracking | low | medium | 2 | proposed | Check Usage before voyages |
| R4 | Unbounded key growth | low | low | 1 | implemented | Watch `qr:overflow` |
| R5 | Open redirect, injection | low | low | 1 | implemented | none |
| R9 | Privacy and GDPR | low | low | 1 | implemented; privacy sentence declined by the owner | none |

R14 has the highest raw score, but it is already handled by the generator's validation and the checklist. The highest open risks are R2, R3 and R8.

## Proposals, effort and cost

| Proposal | Effort | Cost | When |
|---|---|---|---|
| Vercel WAF rate-limit rule on `/qr/` (20 per 60 s per IP, deny) | 10 min | 0 (Hobby: 1 rule included) | **done 2026-12-17** |
| Vercel 2FA | 5 min | 0 | **now** |
| WEDOS domain auto-renew, registrar lock, calendar reminder | 10 min | domain fee as today | **now** |
| Function region `fra1` (was `iad1`) | 2 min | 0 | **done 2026-12-17** |
| UptimeRobot HEAD monitor on one QR URL | 5 min | 0 (free plan) | **now** |
| Privacy notice sentence (EN + CZ) | 15 min | 0 | after your review |
| Attack Mode | 1 click | 0 | during an attack |
| Token rotation | 15 min | 0 | on suspicion of a leak |
| Static fallback redirects on another host | about 2 h | 0 | only after a real problem or before a large print run |
| @upstash/ratelimit | about 1 h | +33 % commands per scan | not recommended |
| Labels allow-list or key expiry | 1 h | +2 commands per scan (expiry) | not recommended |
