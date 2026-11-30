// Shared helpers for the tracking API: Upstash Redis over REST (no dependencies)
// and keys derived from one secret, TRACK_SECRET (Vercel environment variable).
const crypto = require('crypto');

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const SECRET = process.env.TRACK_SECRET || '';

// Run several Redis commands in one request; returns their results in order.
async function redis(commands) {
  if (!REDIS_URL || !REDIS_TOKEN) throw new Error('Redis is not configured');
  const res = await fetch(`${REDIS_URL}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const out = await res.json();
  return out.map((r) => {
    if (r.error) throw new Error(r.error);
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

module.exports = { redis, deviceId, deviceFromId, isAdmin, SLUG };
