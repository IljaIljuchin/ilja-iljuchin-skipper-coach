// Voyage tracking.
//   Write (Traccar Client, GPSLogger, OsmAnd protocol or Traccar JSON):
//     GET/POST /api/track?id=<device id>&lat=..&lon=..&timestamp=..&speed=<knots>&bearing=..
//     POST /api/track  {"device_id": "...", "location": {"timestamp": "...", "coords": {...}}}
//   Read:
//     GET /api/track?v=<voyage ID>            tracking page (secret link): route, marks and the track
//     GET /api/track?v=<voyage ID>&c=<crewKey> crew page: the same plus the crew links and timeline
//     GET /api/track?page=<page name>          public voyage pages: name, dates, boat, route and marks,
//                                              never the voyage ID, the track or any key
// Points are kept per device in a sorted set; a voyage picks the points of its devices
// inside its time window, shown with a delay (default 60 minutes).
const { redis, byPage, deviceFromId, same, SLUG } = require('./_lib');

const KNOTS_PER_MS = 1.943844;
const MAX_POINTS = 4000;

function num(v) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

function toMillis(v) {
  if (v === undefined || v === null || v === '') return Date.now();
  if (/^\d+(\.\d+)?$/.test(String(v))) {
    const n = Number(v);
    return n < 1e12 ? n * 1000 : n; // seconds or milliseconds
  }
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

// Normalise every supported input format to [{id, t, lat, lon, sog, cog}].
function readPoints(req) {
  const q = { ...(req.query || {}) };
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = Object.fromEntries(new URLSearchParams(body)); }
  }
  const out = [];
  if (body && typeof body === 'object' && body.location) {
    const id = body.device_id || body.deviceId || q.id;
    for (const loc of [].concat(body.location)) {
      const c = loc.coords || {};
      const speed = num(c.speed);
      out.push({ id, t: toMillis(loc.timestamp), lat: num(c.latitude), lon: num(c.longitude),
        sog: speed !== null && speed >= 0 ? speed * KNOTS_PER_MS : null, cog: num(c.heading) });
    }
    return out;
  }
  const p = { ...q, ...(body && typeof body === 'object' ? body : {}) };
  out.push({ id: p.id || p.deviceid, t: toMillis(p.timestamp || p.time), lat: num(p.lat), lon: num(p.lon),
    sog: num(p.speed), cog: num(p.bearing ?? p.heading ?? p.course) });
  return out;
}

async function write(req, res) {
  const points = readPoints(req);
  const device = deviceFromId(points[0] && points[0].id);
  if (!device) return res.status(401).send('unknown device');
  const now = Date.now();
  const cmds = [];
  for (const p of points) {
    const ok = p.lat !== null && p.lon !== null && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180
      && p.t !== null && p.t < now + 10 * 60e3 && p.t > now - 400 * 86400e3;
    if (!ok) continue;
    const r = (n, d) => (n === null ? '' : Number(n.toFixed(d)));
    cmds.push(['ZADD', `pts:${device}`, String(p.t), [p.t, r(p.lat, 5), r(p.lon, 5), r(p.sog, 1), r(p.cog, 0)].join(',')]);
  }
  if (!cmds.length) return res.status(400).send('no valid position');
  // Retention (privacy notice): positions go after 12 months; 13 months covers voyages ending later.
  cmds.push(['ZREMRANGEBYSCORE', `pts:${device}`, '-inf', String(now - 396 * 86400e3)]);
  if (device === 'ci') cmds.push(['ZREMRANGEBYRANK', 'pts:ci', '0', '-21']); // test device keeps 20 points
  await redis(cmds);
  return res.status(200).send('ok');
}

// Wind over the whole voyage area for the animated map layer (leaflet-velocity format):
// a 12 x 12 grid of MET Norway point forecasts, a few requests at a time, cached for an hour.
async function windGrid(slug, pts) {
  const hour = new Date().toISOString().slice(0, 13);
  const cacheKey = `wv2:${slug}:${hour}`;
  const [cached] = await redis([['GET', cacheKey]]);
  if (cached) return JSON.parse(cached);
  const lats = pts.map((p) => p[0]);
  const lons = pts.map((p) => p[1]);
  // Generous margin so the wind fills the whole map view around the voyage.
  const padLat = Math.max(3, 0.5 * (Math.max(...lats) - Math.min(...lats)));
  const padLon = Math.max(5, 0.5 * (Math.max(...lons) - Math.min(...lons)));
  const s = Math.max(-80, Math.min(...lats) - padLat), n = Math.min(80, Math.max(...lats) + padLat);
  const w = Math.min(...lons) - padLon, e = Math.max(...lons) + padLon;
  const N = 12;
  const dy = (n - s) / (N - 1), dx = (e - w) / (N - 1);
  const cells = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) cells.push([+(n - i * dy).toFixed(2), +(w + j * dx).toFixed(2)]);
  const now = Date.now();
  const u = new Array(cells.length).fill(0);
  const vv = new Array(cells.length).fill(0);
  let time = null, ok = 0;
  for (let k = 0; k < cells.length; k += 12) {
    await Promise.all(cells.slice(k, k + 12).map(async ([la, lo], idx) => {
      try {
        const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${la}&lon=${lo}`, {
          headers: { 'User-Agent': 'iljuchin.com voyage tracking https://www.iljuchin.com' },
        });
        if (!res.ok) return;
        const series = (await res.json()).properties.timeseries;
        const pick = series.reduce((b, x) => (Math.abs(Date.parse(x.time) - now) < Math.abs(Date.parse(b.time) - now) ? x : b), series[0]);
        const d = pick.data.instant.details;
        const rad = (d.wind_from_direction * Math.PI) / 180;
        u[k + idx] = +(-d.wind_speed * Math.sin(rad)).toFixed(2); // m/s towards east
        vv[k + idx] = +(-d.wind_speed * Math.cos(rad)).toFixed(2); // m/s towards north
        time = pick.time;
        ok++;
      } catch (err) { /* keep calm, leave 0 */ }
    }));
  }
  if (!ok) return null;
  const header = (num) => ({ parameterCategory: 2, parameterNumber: num, nx: N, ny: N, lo1: +w.toFixed(2), la1: +n.toFixed(2),
    lo2: +e.toFixed(2), la2: +s.toFixed(2), dx: +dx.toFixed(4), dy: +dy.toFixed(4), refTime: time });
  const grid = [{ header: header(2), data: u }, { header: header(3), data: vv }];
  await redis([['SET', cacheKey, JSON.stringify(grid), 'EX', '3600']]);
  return grid;
}

// Public voyage pages and the overview: only what is printed on the page anyway.
async function readPublic(req, res) {
  const found = await byPage(String(req.query.page || ''));
  if (!found) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
    return res.status(404).json({ error: 'not found' });
  }
  const v = found[1];
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).json({
    title: v.title, titleCs: v.titleCs || v.title, from: v.from, to: v.to, boat: v.boat || null,
    page: v.page || null, route: v.route || [], marks: v.marks || [],
  });
}

async function read(req, res) {
  const slug = String(req.query.v || '');
  if (!SLUG.test(slug)) return res.status(404).json({ error: 'not found' });
  const [raw] = await redis([['GET', `voy:${slug}`]]);
  if (!raw) return res.status(404).json({ error: 'not found' });
  const v = JSON.parse(raw);
  const delay = (v.delayMin ?? 60) * 60e3;
  const from = Date.parse(v.from);
  const until = Math.min(Date.parse(v.to), Date.now() - delay);
  let track = [];
  if (until > from && v.devices.length) {
    const results = await redis(v.devices.map((d) => ['ZRANGEBYSCORE', `pts:${d}`, String(from), String(until)]));
    track = results.flat().map((m) => m.split(',').map((x) => (x === '' ? null : Number(x))));
    track.sort((a, b) => a[0] - b[0]);
    if (track.length > MAX_POINTS) {
      const step = track.length / MAX_POINTS;
      track = Array.from({ length: MAX_POINTS - 1 }, (_, i) => track[Math.floor(i * step)]).concat([track[track.length - 1]]);
    }
  }
  const body = {
    slug, title: v.title, titleCs: v.titleCs || v.title, from: v.from, to: v.to,
    delayMin: v.delayMin ?? 60, route: v.route || [], marks: v.marks || [], track, page: v.page || null, boat: v.boat || null,
  };
  // Wind on the map only with the voyage's secret key (?w=...); the plain link never gets it.
  if (v.weather && v.weatherKey && req.query.w === v.weatherKey) {
    const pts = (v.route || []).concat(track.map((p) => [p[1], p[2]]), (v.marks || []).map((m) => [m.lat, m.lon]));
    body.wind = pts.length ? await windGrid(slug, pts) : null;
  }
  // Crew page: links and timeline only with the voyage's crew key (#<key> in the crew link).
  const ckey = String(req.query.c || '');
  if (ckey) {
    if (!v.crew || !v.crewKey || !same(ckey, v.crewKey)) return res.status(404).json({ error: 'not found' });
    body.crewLinks = v.crewLinks || [];
    body.crewPlan = v.crewPlan || [];
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(200).json(body);
  }
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=60');
  return res.status(200).json(body);
}

module.exports = async (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex');
  try {
    if (req.method === 'GET' && req.query && req.query.page !== undefined) return await readPublic(req, res);
    if (req.method === 'GET' && req.query && req.query.v !== undefined) return await read(req, res);
    if (req.method === 'GET' || req.method === 'POST') return await write(req, res);
    return res.status(405).send('method not allowed');
  } catch (err) {
    console.error(err);
    return res.status(500).send('error');
  }
};
