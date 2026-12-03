import { test, expect } from '@playwright/test';
import { createHmac } from 'node:crypto';

// Voyage tracking: hidden page, write API (Traccar formats), voyage window and delay.
// The full round trip needs TRACK_SECRET (GitHub secret, same value as in Vercel);
// it writes only to the test device "ci" (keeps 20 points) and the voyage "ci-test".
// On previews all of it lands in the preview data (Redis prefix "preview:"), never in production.
const SECRET = process.env.TRACK_SECRET;
const hmac = (label: string) => createHmac('sha256', SECRET!).update(label).digest('hex');
const adminKey = () => process.env.TRACK_ADMIN_KEY || hmac('admin');

test.beforeEach(async ({ page, baseURL }) => {
  const secret = process.env.VERCEL_BYPASS;
  if (secret) {
    await page.goto(`${baseURL}/?x-vercel-protection-bypass=${secret}&x-vercel-set-bypass-cookie=true`);
  }
});

test('tracking page is hidden from search engines and shows a map', async ({ page }) => {
  for (const path of ['/tracking/no-such-voyage', '/cs/tracking/no-such-voyage']) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    expect(res?.headers()['x-robots-tag'], path).toContain('noindex');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('#track-map.leaflet-container')).toBeVisible();
    await expect(page.locator('#track-note')).not.toBeEmpty();
  }
});

test('tracking API rejects unknown devices and unknown voyages', async ({ page }) => {
  const write = await page.request.get('/api/track?id=phone-0000000000000000&lat=43.5&lon=16.3');
  expect(write.status()).toBe(401);
  const read = await page.request.get('/api/track?v=no-such-voyage');
  expect(read.status()).toBe(404);
  const admin = await page.request.put('/api/voyage', { data: { slug: 'x' } });
  expect(admin.status()).toBe(401);
});

test('tracking round trip: Traccar positions appear on the voyage', async ({ page }) => {
  test.skip(!SECRET, 'TRACK_SECRET not set');
  const id = `ci-${hmac('device:ci').slice(0, 16)}`;
  const now = Date.now();
  const put = await page.request.put('/api/voyage', {
    headers: { Authorization: `Bearer ${adminKey()}` },
    data: {
      slug: 'ci-test', title: 'CI test voyage', titleCs: 'Testovací plavba',
      from: new Date(now - 3600e3).toISOString(), to: new Date(now + 3600e3).toISOString(),
      devices: ['ci'], delayMin: 0, route: [[43.52, 16.3], [43.3, 16.0]], marks: [{ name: 'Kaštela', lat: 43.52, lon: 16.3 }],
      weather: true, weatherKey: 'abcdefabcdef',
    },
  });
  expect(put.status()).toBe(200);
  // Legacy OsmAnd protocol (query string, seconds, knots) and Traccar Client JSON (ISO time, m/s).
  const lat = 43.4 + Math.random() / 100;
  const legacy = await page.request.post(`/api/track?id=${id}&lat=${lat}&lon=16.2&timestamp=${Math.floor(now / 1000) - 120}&speed=6.5&bearing=245`);
  expect(legacy.status()).toBe(200);
  const json = await page.request.post('/api/track', {
    data: { device_id: id, location: { timestamp: new Date(now - 60e3).toISOString(), coords: { latitude: lat - 0.01, longitude: 16.19, speed: 3.6, heading: 250 } } },
  });
  expect(json.status()).toBe(200);
  const data = await (await page.request.get(`/api/track?v=ci-test&nocache=${now}`)).json();
  const last = data.track[data.track.length - 1];
  expect(last[1]).toBeCloseTo(lat - 0.01, 4);
  expect(last[3]).toBeCloseTo(7.0, 1); // 3.6 m/s in knots
  // Wind only with the secret key; MET Norway may be down, so the value may be null.
  expect('wind' in data).toBe(false);
  const withWx = await (await page.request.get(`/api/track?v=ci-test&w=abcdefabcdef&nocache=${now}`)).json();
  expect('wind' in withWx).toBe(true);
  await page.goto('/tracking/ci-test');
  await expect(page.locator('#stat-cog')).toHaveText('250°');
  await expect(page.locator('.track-label')).toHaveText('Kaštela');
});

test('voyage admin: hidden page, key required', async ({ page }) => {
  const res = await page.goto('/admin');
  expect(res?.status()).toBe(200);
  expect(res?.headers()['x-robots-tag']).toContain('noindex');
  await expect(page.locator('#login-form')).toBeVisible();
  expect((await page.request.get('/api/voyage')).status()).toBe(401);
  expect((await page.request.get('/api/voyage', { headers: { Authorization: 'Bearer wrong-key-wrong-key-wrong-key-12345' } })).status()).toBe(401);
});

test('voyage admin: log in, create, list and delete a voyage', async ({ page }, info) => {
  test.skip(!SECRET, 'TRACK_SECRET not set');
  const auth = { Authorization: `Bearer ${adminKey()}` };
  const now = Date.now();
  const put = await page.request.put('/api/voyage', {
    headers: auth,
    data: { title: 'CI admin test', titleCs: 'Test správy', from: new Date(now).toISOString(), to: new Date(now + 86400e3).toISOString(),
      devices: ['ci'], route: [[54.83, 9.89], [55.62, 12.97]], marks: [{ name: 'Malmö', lat: 55.62, lon: 12.97 }] },
  });
  expect(put.status()).toBe(200);
  const { slug } = await put.json();
  expect(slug).toMatch(/^ci-admin-test-[0-9a-f]{12}$/);
  const one = await (await page.request.get(`/api/voyage?v=${slug}`, { headers: auth })).json();
  expect(one.marks[0].name).toBe('Malmö');
  // A voyage without a device: allowed, the map shows only the route.
  const noDevice = await page.request.put('/api/voyage', { headers: auth, data: { ...one, devices: [] } });
  expect(noDevice.status()).toBe(200);
  const shown = await (await page.request.get(`/api/track?v=${slug}&nocache=${now}`)).json();
  expect(shown.track).toEqual([]);
  expect(shown.route.length).toBe(2);

  // Own page name per run and project (desktop and phone run in parallel).
  const pageName = `ci-admin-${info.project.name}-${now}`;
  // Public page name and crew page: the public API never returns the voyage ID, the track or a key.
  const withPage = await page.request.put('/api/voyage', { headers: auth, data: { ...one, page: `/voyages/${pageName}`,
    crew: true, crewLinks: [{ label: 'Documents', text: 'Crew Brief', url: 'https://example.com/brief' }, { label: 'Crew List', text: 'later' }],
    crewPlan: [{ when: 'May 2027', text: 'boarding' }] } });
  expect(withPage.status()).toBe(200);
  const pub = await page.request.get(`/api/track?page=${pageName}&nocache=${now}`);
  expect(pub.status()).toBe(200);
  const pubText = await pub.text();
  expect(pubText).not.toContain(slug);
  const pubData = JSON.parse(pubText);
  expect(pubData.title).toBe('CI admin test');
  expect(pubData.track).toBeUndefined();
  expect(pubData.crewKey).toBeUndefined();
  const edited = await (await page.request.get(`/api/voyage?v=${slug}`, { headers: auth })).json();
  expect(edited.crewKey).toMatch(/^[0-9a-f]{12}$/);
  expect((await page.request.get(`/api/track?v=${slug}&c=000000000000`)).status()).toBe(404);
  const crew = await (await page.request.get(`/api/track?v=${slug}&c=${edited.crewKey}`)).json();
  expect(crew.crewLinks.length).toBe(2);
  expect(crew.crewPlan[0].when).toBe('May 2027');
  await page.goto(`/crew/${slug}?lang=en#${edited.crewKey}`);
  await expect(page.locator('#crew-voyage')).toHaveText('CI admin test');
  await expect(page.locator('#crew-facts a[href="https://example.com/brief"]')).toBeVisible();
  await page.goto(`/crew/${slug}?lang=en&bad=1#000000000000`);
  await expect(page.locator('#crew-note')).toContainText('not valid');

  await page.goto('/admin');
  await page.fill('#admin-key', adminKey());
  await page.click('#login-form button');
  await expect(page.locator('#voyage-list')).toContainText('CI admin test');

  const dev = await (await page.request.post('/api/voyage?device=Test-iPhone%20CI', { headers: auth })).json();
  expect(dev.name).toBe('testiphoneci');
  expect(dev.id).toMatch(/^testiphoneci-[0-9a-f]{16}$/);
  expect((await page.request.delete('/api/voyage?device=testiphoneci', { headers: auth })).status()).toBe(200);
  expect((await page.request.delete(`/api/voyage?v=${slug}`, { headers: auth })).status()).toBe(200);
  const list = await (await page.request.get('/api/voyage', { headers: auth })).json();
  expect(list.voyages.map((v: { slug: string }) => v.slug)).not.toContain(slug);
  expect((await page.request.get(`/api/track?page=${pageName}&nocache=${Date.now()}`)).status()).toBe(404);
});
