#!/usr/bin/env node
// Manage voyages for the tracking page and print device identifiers.
// The secret comes from TRACK_SECRET or the private file ~/Developer/ilja-iljuchin-infra/tracking.env
// (never from this public repository).
//
//   node scripts/voyage.mjs ids phone android            identifiers for Traccar Client
//   node scripts/voyage.mjs admin-key                    key for /tracking/admin
//   node scripts/voyage.mjs put --slug kastela-gibraltar-2026 --title "Kaštela – Gibraltar" \
//        --title-cs "Kaštela – Gibraltar" --from 2026-12-01T08:00Z --to 2026-12-20T18:00Z \
//        --devices phone,android [--delay 60] [--gpx route.gpx] [--mark "Malmö:55.62,12.97"] [--base https://www.iljuchin.com]
//   node scripts/voyage.mjs delete --slug kastela-gibraltar-2026
//
// GPX: route points (rtept) or track points (trkpt) become the planned route; named route
// points and waypoints (wpt) become labelled marks (e.g. Kaštela, Palermo).
// For a protected preview, set VERCEL_BYPASS to the protection bypass secret.
import { createHmac } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';

function secret() {
  if (process.env.TRACK_SECRET) return process.env.TRACK_SECRET;
  const file = `${homedir()}/Developer/ilja-iljuchin-infra/tracking.env`;
  if (existsSync(file)) {
    const m = /^TRACK_SECRET=(.+)$/m.exec(readFileSync(file, 'utf8'));
    if (m) return m[1].trim();
  }
  throw new Error('TRACK_SECRET not found');
}
const hmac = (label) => createHmac('sha256', secret()).update(label).digest('hex');
// Same rule as api/_lib.js: TRACK_ADMIN_KEY if set, otherwise derived from TRACK_SECRET.
const adminKey = () => process.env.TRACK_ADMIN_KEY || hmac('admin');

function args(list) {
  const out = { mark: [] };
  for (let i = 0; i < list.length; i++) {
    if (list[i] === '--mark') out.mark.push(list[++i]);
    else if (list[i].startsWith('--')) out[list[i].slice(2)] = list[++i];
  }
  return out;
}

function parseGpx(xml) {
  const pts = (tag) => [...xml.matchAll(new RegExp(`<${tag}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${tag}>)`, 'g'))].map((m) => {
    const lat = Number(/lat="([^"]+)"/.exec(m[1])[1]);
    const lon = Number(/lon="([^"]+)"/.exec(m[1])[1]);
    const name = m[2] && /<name>([\s\S]*?)<\/name>/.exec(m[2]);
    return { lat, lon, name: name ? name[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : '' };
  });
  const rte = pts('rtept');
  const line = rte.length ? rte : pts('trkpt');
  const marks = [...pts('wpt'), ...rte].filter((p) => p.name);
  return { route: line.map((p) => [p.lat, p.lon]), marks };
}

async function call(method, base, path, body) {
  const headers = { Authorization: `Bearer ${adminKey()}`, 'Content-Type': 'application/json' };
  if (process.env.VERCEL_BYPASS) headers['x-vercel-protection-bypass'] = process.env.VERCEL_BYPASS;
  const res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
  console.log(res.status, await res.text());
  if (!res.ok) process.exit(1);
}

const [cmd, ...rest] = process.argv.slice(2);
const a = args(rest);
const base = a.base || 'https://www.iljuchin.com';
if (cmd === 'admin-key') {
  console.log(adminKey());
} else if (cmd === 'ids') {
  for (const name of rest) console.log(`${name}: ${name}-${hmac(`device:${name}`).slice(0, 16)}`);
} else if (cmd === 'put') {
  const gpx = a.gpx ? parseGpx(readFileSync(a.gpx, 'utf8')) : { route: [], marks: [] };
  // Extra labelled marks: --mark "Malmö:55.62,12.97" (repeatable), e.g. for GPX files without names.
  for (const m of a.mark) {
    const [name, pos] = m.split(':');
    const [lat, lon] = pos.split(',').map(Number);
    gpx.marks.push({ name, lat, lon });
  }
  await call('PUT', base, '/api/voyage', {
    slug: a.slug, title: a.title, titleCs: a['title-cs'], from: a.from, to: a.to,
    devices: (a.devices || 'phone,android').split(','), delayMin: a.delay ? Number(a.delay) : 60, ...gpx,
  });
  console.log(`${base}/tracking/${a.slug}`);
} else if (cmd === 'delete') {
  await call('DELETE', base, `/api/voyage?v=${encodeURIComponent(a.slug)}`);
} else {
  console.log('usage: voyage.mjs ids <names...> | put --slug .. --title .. --from .. --to .. [--gpx ..] | delete --slug ..');
}
