// Voyage tracking.
//   Write (Traccar Client, GPSLogger, OsmAnd protocol or Traccar JSON):
//     GET/POST /api/track?id=<device id>&lat=..&lon=..&timestamp=..&speed=<knots>&bearing=..
//     POST /api/track  {"device_id": "...", "location": {"timestamp": "...", "coords": {...}}}
//   Read (the tracking page):
//     GET /api/track?v=<voyage slug>
// Points are kept per device in a sorted set; a voyage picks the points of its devices
// inside its time window, shown with a delay (default 60 minutes).
const { redis, deviceFromId, SLUG } = require('./_lib');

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

// Forecast at the boat from MET Norway (free, CC BY 4.0). Position rounded to 2 decimals
// (about 1 km), one request per voyage at most every 30 minutes (cached in Redis).
async function weatherAt(slug, lat, lon) {
  const la = lat.toFixed(2);
  const lo = lon.toFixed(2);
  const cacheKey = `wx:${slug}:${la},${lo}`;
  const [cached] = await redis([['GET', cacheKey]]);
  if (cached) return JSON.parse(cached);
  try {
    const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${la}&lon=${lo}`, {
      headers: { 'User-Agent': 'iljuchin.com voyage tracking https://www.iljuchin.com' },
    });
    if (!res.ok) return null;
    const series = (await res.json()).properties.timeseries;
    const now = Date.now();
    const pick = series.reduce((best, s) => (Math.abs(Date.parse(s.time) - now) < Math.abs(Date.parse(best.time) - now) ? s : best), series[0]);
    const d = pick.data.instant.details;
    const kn = (ms) => (typeof ms === 'number' ? Math.round(ms * KNOTS_PER_MS) : null);
    const wx = { time: pick.time, windKn: kn(d.wind_speed), gustKn: kn(d.wind_speed_of_gust),
      fromDeg: d.wind_from_direction ?? null, tempC: d.air_temperature ?? null, source: 'MET Norway' };
    await redis([['SET', cacheKey, JSON.stringify(wx), 'EX', '1800']]);
    return wx;
  } catch (err) {
    console.error(err);
    return null;
  }
}

// Wind over the whole voyage area for the map: up to 8 x 8 points from MET Norway,
// fetched a few at a time and cached for an hour per voyage.
async function windGrid(slug, pts) {
  const hour = new Date().toISOString().slice(0, 13);
  const cacheKey = `wg:${slug}:${hour}`;
  const [cached] = await redis([['GET', cacheKey]]);
  if (cached) return JSON.parse(cached);
  const lats = pts.map((p) => p[0]);
  const lons = pts.map((p) => p[1]);
  const pad = 0.5;
  const s = Math.min(...lats) - pad, n = Math.max(...lats) + pad;
  const w = Math.min(...lons) - pad, e = Math.max(...lons) + pad;
  const N = 8;
  const cells = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      cells.push([+(s + ((n - s) * (i + 0.5)) / N).toFixed(2), +(w + ((e - w) * (j + 0.5)) / N).toFixed(2)]);
    }
  }
  const now = Date.now();
  const out = [];
  let time = null;
  for (let k = 0; k < cells.length; k += 8) {
    const batch = await Promise.all(cells.slice(k, k + 8).map(async ([la, lo]) => {
      try {
        const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${la}&lon=${lo}`, {
          headers: { 'User-Agent': 'iljuchin.com voyage tracking https://www.iljuchin.com' },
        });
        if (!res.ok) return null;
        const series = (await res.json()).properties.timeseries;
        const pick = series.reduce((b, x) => (Math.abs(Date.parse(x.time) - now) < Math.abs(Date.parse(b.time) - now) ? x : b), series[0]);
        const d = pick.data.instant.details;
        time = pick.time;
        return [la, lo, Math.round(d.wind_speed * KNOTS_PER_MS), Math.round(d.wind_from_direction)];
      } catch (err) {
        return null;
      }
    }));
    out.push(...batch.filter(Boolean));
  }
  const grid = out.length ? { time, points: out, source: 'MET Norway' } : null;
  if (grid) await redis([['SET', cacheKey, JSON.stringify(grid), 'EX', '3600']]);
  return grid;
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
  if (until > from) {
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
    delayMin: v.delayMin ?? 60, route: v.route || [], marks: v.marks || [], track,
  };
  // Weather only with the voyage's secret key (?w=...); the plain link never gets it.
  if (v.weather && v.weatherKey && req.query.w === v.weatherKey) {
    // At the boat; before the first position, at the start of the planned route.
    const last = track[track.length - 1];
    const start = (v.route && v.route[0]) || (v.marks && v.marks[0] && [v.marks[0].lat, v.marks[0].lon]);
    const at = last ? [last[1], last[2]] : start;
    body.weather = at ? await weatherAt(slug, at[0], at[1]) : null;
    if (body.weather) body.weather = { ...body.weather, at: last ? 'boat' : 'start' };
    const pts = (v.route || []).concat(track.map((p) => [p[1], p[2]]), (v.marks || []).map((m) => [m.lat, m.lon]));
    body.windGrid = pts.length ? await windGrid(slug, pts) : null;
  }
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=60');
  return res.status(200).json(body);
}

module.exports = async (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex');
  try {
    if (req.method === 'GET' && req.query && req.query.v !== undefined) return await read(req, res);
    if (req.method === 'GET' || req.method === 'POST') return await write(req, res);
    return res.status(405).send('method not allowed');
  } catch (err) {
    console.error(err);
    return res.status(500).send('error');
  }
};
