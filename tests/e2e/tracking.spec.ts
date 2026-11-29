import { test, expect } from '@playwright/test';
import { createHmac } from 'node:crypto';

// Voyage tracking: hidden page, write API (Traccar formats), voyage window and delay.
// The full round trip needs TRACK_SECRET (GitHub secret, same value as in Vercel);
// it writes only to the test device "ci" (keeps 20 points) and the voyage "ci-test".
const SECRET = process.env.TRACK_SECRET;
const hmac = (label: string) => createHmac('sha256', SECRET!).update(label).digest('hex');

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
    headers: { Authorization: `Bearer ${hmac('admin')}` },
    data: {
      slug: 'ci-test', title: 'CI test voyage', titleCs: 'Testovací plavba',
      from: new Date(now - 3600e3).toISOString(), to: new Date(now + 3600e3).toISOString(),
      devices: ['ci'], delayMin: 0, route: [[43.52, 16.3], [43.3, 16.0]], marks: [{ name: 'Kaštela', lat: 43.52, lon: 16.3 }],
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
  await page.goto('/tracking/ci-test');
  await expect(page.locator('#stat-cog')).toHaveText('250°');
  await expect(page.locator('.track-label')).toHaveText('Kaštela');
});
