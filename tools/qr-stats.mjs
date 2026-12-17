// QR scan statistics from Upstash Redis (read only), see docs/qr-links.md.
//   node tools/qr-stats.mjs                     totals per target and per material, last 14 days
//   node tools/qr-stats.mjs <label>             one material by day (last 60 days), e.g. offer-fleet-2026-12
//   node tools/qr-stats.mjs --days 30           a longer daily table
//   node tools/qr-stats.mjs --preview           the test data of previews and local runs (keys "preview:qr:*")
// Needs KV_REST_API_URL and KV_REST_API_READ_ONLY_TOKEN in tools/.env (git-ignored). The read-only token
// cannot change anything. A run costs about 4 Redis commands of the monthly 500K.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.join(HERE, '.env');
const TARGETS = ['li', 'fb', 'web', 'call'];

function fail(msg) {
  console.error(`qr-stats: ${msg}`);
  process.exit(1);
}

const env = {};
if (!fs.existsSync(ENV_FILE)) fail('tools/.env is missing (see docs/qr-howto.md, "Statistiky")');
for (const line of fs.readFileSync(ENV_FILE, 'utf8').split('\n')) {
  const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
  if (m) env[m[1]] = m[2].replace(/^"|"$/g, '');
}
const URL_ = env.KV_REST_API_URL;
const TOKEN = env.KV_REST_API_READ_ONLY_TOKEN;
if (!URL_ || !TOKEN) fail('tools/.env needs KV_REST_API_URL and KV_REST_API_READ_ONLY_TOKEN');

const args = process.argv.slice(2);
const P = args.includes('--preview') ? 'preview:' : '';
const di = args.indexOf('--days');
const label = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--days');
const days = di >= 0 ? Number(args[di + 1]) || 14 : label ? 60 : 14;

async function redis(commands) {
  const res = await fetch(`${URL_}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify(commands),
  });
  if (!res.ok) fail(`Upstash HTTP ${res.status}`);
  return (await res.json()).map((r) => {
    if (r.error) fail(r.error);
    return r.result;
  });
}

const n = (v) => Number(v || 0);
const pad = (s, w) => String(s).padEnd(w);
const lastDays = Array.from({ length: days }, (_, i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)).reverse();

const [members] = await redis([['SMEMBERS', `${P}qr:labels`]]);
const pairs = (members || []).map((m) => m.split(':')).filter(([t, l]) => !label || l === label);
if (label && !pairs.length) fail(`no scans recorded for "${label}" yet`);

const totalKeys = [...TARGETS.map((t) => `${P}qr:t:${t}`), `${P}qr:invalid`, `${P}qr:overflow`, ...pairs.map(([t, l]) => `${P}qr:l:${t}:${l}`)];
const dayKeys = label
  ? lastDays.flatMap((d) => pairs.map(([t, l]) => `${P}qr:ld:${d}:${t}:${l}`))
  : lastDays.flatMap((d) => TARGETS.map((t) => `${P}qr:d:${d}:${t}`));
const [totals, daily] = await redis([['MGET', ...totalKeys], ['MGET', ...dayKeys]]);

console.log(`QR scans${P ? ' (PREVIEW test data)' : ''}, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC\n`);
if (!label) {
  console.log('By target (all time)');
  TARGETS.forEach((t, i) => console.log(`  ${pad(t, 6)} ${n(totals[i])}`));
  console.log(`  invalid labels: ${n(totals[4])}, over the label ceiling: ${n(totals[5])}\n`);
}
console.log(label ? `Material ${label} (all time)` : 'By material and target (all time)');
const rows = pairs.map(([t, l], i) => [l, t, n(totals[6 + i])]).sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
if (!rows.length) console.log('  (no scans yet)');
for (const [l, t, c] of rows) console.log(`  ${pad(l, 42)} ${pad(t, 6)} ${c}`);

const cols = label ? pairs.map(([t]) => t) : TARGETS;
console.log(`\nBy day (UTC, last ${days} days, days with scans only)`);
console.log(`  ${pad('day', 12)}${cols.map((c) => pad(c, 6)).join('')}total`);
let any = false;
lastDays.forEach((d, di2) => {
  const vals = cols.map((_, ci) => n(daily[di2 * cols.length + ci]));
  const sum = vals.reduce((a, b) => a + b, 0);
  if (!sum) return;
  any = true;
  console.log(`  ${pad(d, 12)}${vals.map((v) => pad(v, 6)).join('')}${sum}`);
});
if (!any) console.log('  (none)');
