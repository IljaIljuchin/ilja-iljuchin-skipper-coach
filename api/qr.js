// QR redirect: GET /qr/<target>/<label> (rewritten to /api/qr in vercel.json) -> 302 to the target,
// after counting the scan in Upstash Redis. Rules and key names: docs/qr-links.md.
// Fail open: if Redis is slow or down, the visitor is still redirected; the error is only logged.
// No personal data: no IP address, user agent or cookie is stored, only counters.
const { redis } = require('./_lib');
const { MAX_LABELS, isLabel, destination } = require('./_qr');

// Bots and link previews, plus the uptime monitor (UptimeRobot) that checks one QR link.
const BOTS = /bot|crawler|spider|preview|facebookexternalhit|linkedinbot|slackbot|uptimerobot/i;
const TIMEOUT_MS = 1000; // per Redis request; at most two requests per scan

async function count(target, label) {
  if (!isLabel(label)) {
    await redis([['INCR', 'qr:invalid']], { timeout: TIMEOUT_MS });
    return;
  }
  const day = new Date().toISOString().slice(0, 10); // UTC yyyy-mm-dd
  const member = `${target}:${label}`;
  const [added, labels] = await redis([
    ['SADD', 'qr:labels', member],
    ['SCARD', 'qr:labels'],
    ['INCR', `qr:t:${target}`],
    ['INCR', `qr:d:${day}:${target}`],
  ], { timeout: TIMEOUT_MS });
  if (added === 1 && labels > MAX_LABELS) {
    // Too many distinct labels (random labels?): keep the totals, skip the per-label keys.
    await redis([['SREM', 'qr:labels', member], ['INCR', 'qr:overflow']], { timeout: TIMEOUT_MS });
    return;
  }
  await redis([
    ['INCR', `qr:l:${target}:${label}`],
    ['INCR', `qr:ld:${day}:${target}:${label}`],
  ], { timeout: TIMEOUT_MS });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const target = String((req.query && req.query.target) || '');
  const label = String((req.query && req.query.label) || '');
  const url = destination(target, label);
  if (!url) return res.status(404).send('Not found');
  if (req.method === 'GET' && !BOTS.test(String(req.headers['user-agent'] || ''))) {
    try {
      await count(target, label);
    } catch (err) {
      console.error('qr: count failed:', err && err.name, err && err.message);
    }
  }
  res.setHeader('Location', url);
  return res.status(302).end();
};
