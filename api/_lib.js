// Shared helpers for the tracking API: Upstash Redis over REST (no dependencies)
// and keys derived from one secret, TRACK_SECRET (Vercel environment variable).
const crypto = require('crypto');

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const SECRET = process.env.TRACK_SECRET || '';

// Previews and local runs share the database with production (Upstash free plan, one database),
// so every key they touch gets the prefix "preview:". Production data stays out of their reach;
// only VERCEL_ENV=production (set by Vercel) works without a prefix.
const PREFIX = process.env.VERCEL_ENV === 'production' ? '' : 'preview:';
// Which arguments of each command are keys: 'first' = the first one, 'all' = every one.
const KEYS = {
  GET: 'first', SET: 'first', ZADD: 'first', ZRANGEBYSCORE: 'first', ZREMRANGEBYSCORE: 'first', ZREMRANGEBYRANK: 'first',
  SADD: 'first', SREM: 'first', SMEMBERS: 'first', SCARD: 'first', HSET: 'first', HGETALL: 'first', HDEL: 'first',
  INCR: 'first',
  DEL: 'all', EXISTS: 'all', MGET: 'all', SCAN: 'match',
};
function withPrefix([cmd, ...args]) {
  const kind = KEYS[cmd];
  if (!kind) throw new Error(`Redis command ${cmd} is not allowed`);
  if (kind === 'first') return [cmd, PREFIX + args[0], ...args.slice(1)];
  if (kind === 'all') return [cmd, ...args.map((k) => PREFIX + k)];
  return [cmd, ...args.map((x, i) => (args[i - 1] === 'MATCH' ? PREFIX + x : x))];
}

// Run several Redis commands in one request; returns their results in order.
// timeout (ms, optional): give up instead of waiting, e.g. for the QR redirects that must stay fast.
async function redis(commands, { timeout } = {}) {
  if (!REDIS_URL || !REDIS_TOKEN) throw new Error('Redis is not configured');
  const res = await fetch(`${REDIS_URL}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands.map(withPrefix)),
    signal: timeout ? AbortSignal.timeout(timeout) : undefined,
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const out = await res.json();
  return out.map((r, i) => {
    if (r.error) throw new Error(r.error);
    // SCAN returns full key names: hand them back without the prefix.
    if (commands[i][0] === 'SCAN') return [r.result[0], r.result[1].map((k) => k.slice(PREFIX.length))];
    return r.result;
  });
}

function hmac(label) {
  return crypto.createHmac('sha256', SECRET).update(label).digest('hex');
}

function same(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Device identifiers look like "phone-1a2b3c4d5e6f7a8b": a name plus a signature.
// Any name works, so a new device needs no configuration, only its identifier.
function deviceId(name) {
  return `${name}-${hmac(`device:${name}`).slice(0, 16)}`;
}

function deviceFromId(id) {
  const m = /^([a-z0-9]{1,20})-([0-9a-f]{16})$/.exec(String(id || '').trim().toLowerCase());
  if (!SECRET || !m) return null;
  return same(m[2], hmac(`device:${m[1]}`).slice(0, 16)) ? m[1] : null;
}

// The admin key is TRACK_ADMIN_KEY when set (rotate it without touching the devices),
// otherwise derived from TRACK_SECRET.
function adminKey() {
  return process.env.TRACK_ADMIN_KEY || (SECRET ? hmac('admin') : '');
}

function isAdmin(req) {
  const key = adminKey();
  const auth = String(req.headers.authorization || '');
  return key.length >= 32 && same(auth, `Bearer ${key}`);
}

const SLUG = /^[a-z0-9][a-z0-9-]{1,63}$/;
// Public page name of a voyage (the part after /voyages/), e.g. "baltic-seal-2027".
const PAGE = /^[a-z0-9][a-z0-9-]{0,79}$/;

async function scan(pattern) {
  const keys = [];
  let cursor = '0';
  do {
    const [[next, batch]] = await redis([['SCAN', cursor, 'MATCH', pattern, 'COUNT', '500']]);
    cursor = next;
    keys.push(...batch);
  } while (cursor !== '0');
  return keys;
}

// Voyage ID (secret) for a public page name: the index page:<name> kept by the admin API.
// One Redis read per unknown name, never a scan (a public endpoint must stay cheap).
// Returns [slug, voyage] or null. A voyage without the index: open it in the admin and save.
async function byPage(name) {
  if (!PAGE.test(name)) return null;
  const [slug] = await redis([['GET', `page:${name}`]]);
  if (!slug) return null;
  const [raw] = await redis([['GET', `voy:${slug}`]]);
  const v = raw && JSON.parse(raw);
  return v && v.page === `/voyages/${name}` ? [slug, v] : null;
}

module.exports = { redis, scan, byPage, deviceId, deviceFromId, isAdmin, same, SLUG, PAGE };
