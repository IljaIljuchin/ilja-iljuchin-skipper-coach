// Voyages (admin only, header Authorization: Bearer <admin key>). Used by /admin.
//   GET    /api/voyage              list: [{slug, title, titleCs, from, to, delayMin, devices}], plus known devices
//   GET    /api/voyage?v=<slug>     one voyage with route and marks (for editing)
//   PUT    /api/voyage              create or update. JSON {slug?, title, titleCs?, from, to, devices[], delayMin?,
//                                   route[[lat,lon]], marks[{name,lat,lon}], weather?, weatherKey?};
//                                   without slug a new one is generated
//   DELETE /api/voyage?v=<slug>
//   POST   /api/voyage?device=<name>   add a device; DELETE /api/voyage?device=<name> removes it from the list
//   The list response also has devices: [{name, id}], id = the identifier to enter in Traccar Client.
const crypto = require('crypto');
const { redis, deviceId, isAdmin, SLUG } = require('./_lib');

const DEVICE = /^[a-z0-9]{1,20}$/;

const RESERVED = new Set(['admin']);

// Readable address from the title plus a random ending, so nobody can guess it.
function newSlug(title) {
  const base = String(title).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'voyage';
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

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

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);

function clean(v) {
  const route = (Array.isArray(v.route) ? v.route : []).slice(0, 5000)
    .map((p) => [num(p[0]), num(p[1])]).filter((p) => p[0] !== null && p[1] !== null);
  const marks = (Array.isArray(v.marks) ? v.marks : []).slice(0, 100)
    .map((m) => ({ name: String(m.name || '').slice(0, 60), lat: num(m.lat), lon: num(m.lon) }))
    .filter((m) => m.name && m.lat !== null && m.lon !== null);
  return {
    title: String(v.title).slice(0, 120),
    titleCs: v.titleCs ? String(v.titleCs).slice(0, 120) : undefined,
    from: new Date(v.from).toISOString(), to: new Date(v.to).toISOString(),
    devices: v.devices.map(String).filter((d) => DEVICE.test(d)),
    delayMin: Number.isFinite(Number(v.delayMin)) ? Math.max(0, Math.min(1440, Number(v.delayMin))) : 60,
    route, marks,
    boat: v.boat ? String(v.boat).slice(0, 60) : undefined,
    // Public voyage page (/voyages/<page>), linked from the tracking page.
    page: /^\/voyages\/[a-z0-9-]{1,80}$/.test(v.page || '') ? v.page : undefined,
    // Weather only for those with the secret link (/tracking/<voyage>?w=<weatherKey>).
    weather: Boolean(v.weather),
    weatherKey: v.weather ? (/^[0-9a-f]{12}$/.test(v.weatherKey || '') ? v.weatherKey : crypto.randomBytes(6).toString('hex')) : undefined,
  };
}

module.exports = async (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Cache-Control', 'no-store');
  if (!isAdmin(req)) return res.status(401).send('unauthorised');
  const q = req.query || {};
  try {
    if (req.method === 'GET' && q.v) {
      const [raw] = await redis([['GET', `voy:${q.v}`]]);
      if (!raw) return res.status(404).send('not found');
      return res.status(200).json({ slug: q.v, ...JSON.parse(raw) });
    }
    if (req.method === 'GET') {
      const keys = await scan('voy:*');
      const raws = keys.length ? (await redis([['MGET', ...keys]]))[0] : [];
      const voyages = raws.map((raw, i) => {
        const v = JSON.parse(raw);
        return { slug: keys[i].slice(4), title: v.title, titleCs: v.titleCs, from: v.from, to: v.to,
          delayMin: v.delayMin, devices: v.devices, weather: v.weather, weatherKey: v.weatherKey, page: v.page, boat: v.boat };
      }).sort((a, b) => b.from.localeCompare(a.from));
      const [names, labelList, removed] = await redis([['SMEMBERS', 'devnames'], ['HGETALL', 'devlabels'], ['SMEMBERS', 'devremoved']]);
      const labels = {};
      for (let i = 0; i < labelList.length; i += 2) labels[labelList[i]] = labelList[i + 1];
      const withPoints = (await scan('pts:*')).map((k) => k.slice(4));
      const inUse = (name) => voyages.filter((v) => v.devices.indexOf(name) >= 0).map((v) => v.titleCs || v.title);
      const devices = ['phone'].concat(names, withPoints)
        .filter((d, i, a) => d !== 'ci' && a.indexOf(d) === i && removed.indexOf(d) < 0)
        .map((name) => ({ name, label: labels[name] || '', id: deviceId(name), voyages: inUse(name) }));
      return res.status(200).json({ voyages, devices });
    }
    if (req.method === 'PUT') {
      const v = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const okDates = Number.isFinite(Date.parse(v.from)) && Number.isFinite(Date.parse(v.to)) && Date.parse(v.to) > Date.parse(v.from);
      // No device is allowed (planned voyage, device not decided yet): the map then shows only the route.
      if (!v.title || !okDates || !Array.isArray(v.devices)) {
        return res.status(400).send('title and from < to are required');
      }
      const slug = v.slug ? String(v.slug) : newSlug(v.title);
      if (!SLUG.test(slug) || RESERVED.has(slug)) return res.status(400).send('bad slug');
      await redis([['SET', `voy:${slug}`, JSON.stringify(clean(v))]]);
      return res.status(200).json({ ok: true, slug });
    }
    if (q.device !== undefined) {
      // Any label works ("Ilja-iPhone"); the identifier uses a plain version of it ("iljaiphone").
      const label = String(q.device).trim().slice(0, 40);
      const name = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
      if (!DEVICE.test(name) || name === 'ci') return res.status(400).send('The name needs at least one letter or digit.');
      if (req.method === 'POST') {
        await redis([['SADD', 'devnames', name], ['HSET', 'devlabels', name, label], ['SREM', 'devremoved', name]]);
        return res.status(200).json({ name, label, id: deviceId(name) });
      }
      if (req.method === 'DELETE') {
        // A device used by a voyage cannot be removed; switch the voyage to another device first.
        const keys = await scan('voy:*');
        const raws = keys.length ? (await redis([['MGET', ...keys]]))[0] : [];
        const using = raws.map((r) => JSON.parse(r)).filter((v) => v.devices.indexOf(name) >= 0);
        if (using.length) return res.status(409).send('The device is used by: ' + using.map((v) => v.titleCs || v.title).join(', '));
        await redis([['SREM', 'devnames', name], ['HDEL', 'devlabels', name], ['SADD', 'devremoved', name]]);
        return res.status(200).json({ ok: true });
      }
    }
    if (req.method === 'DELETE') {
      const slug = String(q.v || '');
      if (!SLUG.test(slug)) return res.status(400).send('bad slug');
      await redis([['DEL', `voy:${slug}`]]);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).send('method not allowed');
  } catch (err) {
    console.error(err);
    return res.status(500).send('error');
  }
};
