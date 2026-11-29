// Voyages (admin only, Authorization: Bearer <admin key>).
//   PUT    /api/voyage   JSON {slug, title, titleCs?, from, to, devices[], delayMin?, route[[lat,lon]], marks[{name,lat,lon}]}
//   DELETE /api/voyage?v=<slug>
// Use scripts/voyage.mjs rather than calling this by hand.
const { redis, isAdmin, SLUG } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex');
  if (!isAdmin(req)) return res.status(401).send('unauthorised');
  try {
    if (req.method === 'PUT') {
      const v = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const okDates = Number.isFinite(Date.parse(v.from)) && Number.isFinite(Date.parse(v.to));
      if (!SLUG.test(v.slug || '') || !v.title || !okDates || !Array.isArray(v.devices) || !v.devices.length) {
        return res.status(400).send('slug, title, from, to and devices are required');
      }
      const voyage = {
        title: String(v.title), titleCs: v.titleCs ? String(v.titleCs) : undefined,
        from: new Date(v.from).toISOString(), to: new Date(v.to).toISOString(),
        devices: v.devices.map(String), delayMin: Number.isFinite(v.delayMin) ? v.delayMin : 60,
        route: Array.isArray(v.route) ? v.route : [], marks: Array.isArray(v.marks) ? v.marks : [],
      };
      await redis([['SET', `voy:${v.slug}`, JSON.stringify(voyage)]]);
      return res.status(200).json({ ok: true, slug: v.slug });
    }
    if (req.method === 'DELETE') {
      const slug = String((req.query || {}).v || '');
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
