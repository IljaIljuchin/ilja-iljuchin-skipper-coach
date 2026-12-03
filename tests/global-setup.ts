import { createHmac } from 'node:crypto';
import { readdirSync } from 'node:fs';

// Previews keep their own voyage data (Redis keys with the prefix "preview:", see api/_lib.js),
// so they start empty. Before the tests, copy the public facts of every voyage page
// (name, dates, boat, route, stops) from production into the preview. Never the voyage ID,
// devices, positions or keys: the preview gets its own IDs. Production is never written.
export default async function globalSetup() {
  const base = process.env.BASE_URL;
  const secret = process.env.TRACK_SECRET;
  if (!base || !secret || /^https:\/\/(www\.)?iljuchin\.com/.test(base)) return;
  const key = process.env.TRACK_ADMIN_KEY || createHmac('sha256', secret).update('admin').digest('hex');
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  if (process.env.VERCEL_BYPASS) headers['x-vercel-protection-bypass'] = process.env.VERCEL_BYPASS;
  const pages = readdirSync('../voyages').filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
  for (const name of pages) {
    const here = await fetch(`${base}/api/track?page=${name}&seed=${Date.now()}`, { headers });
    if (here.ok) continue;
    const prod = await fetch(`https://www.iljuchin.com/api/track?page=${name}&seed=${Date.now()}`);
    if (!prod.ok) continue; // a new voyage that is not in the production admin yet
    const v = await prod.json();
    const res = await fetch(`${base}/api/voyage`, {
      method: 'PUT', headers,
      body: JSON.stringify({ title: v.title, titleCs: v.titleCs, from: v.from, to: v.to, boat: v.boat || undefined,
        page: `/voyages/${name}`, route: v.route, marks: v.marks, devices: [] }),
    });
    console.log(`preview data: ${name} ${res.ok ? 'copied' : 'failed ' + res.status}`);
  }
}
