import { test, expect } from '@playwright/test';

// Voyages: overview and voyage pages. Reachable by direct link, but noindex, not in the sitemap and not in the navigation.
test.beforeEach(async ({ page, baseURL }) => {
  const secret = process.env.VERCEL_BYPASS;
  if (secret) {
    await page.goto(`${baseURL}/?x-vercel-protection-bypass=${secret}&x-vercel-set-bypass-cookie=true`);
  }
});

test('voyages: reachable by link, not indexed, not in the sitemap', async ({ page }) => {
  for (const path of ['/voyages', '/cs/voyages', '/voyages/baltic-seal-2027', '/cs/voyages/baltic-seal-2027']) {
    const res = await page.request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(200);
    expect(res.headers()['x-robots-tag'], path).toContain('noindex');
    expect(await res.text(), path).toContain('<meta name="robots" content="noindex');
  }
  const sitemap = await (await page.request.get('/sitemap.xml')).text();
  expect(sitemap).not.toContain('/voyages');
  await page.goto('/');
  await expect(page.locator('.site-nav a[href*="voyages"]')).toHaveCount(0);
});

for (const path of ['/voyages/baltic-seal-2027', '/cs/voyages/baltic-seal-2027']) {
  test(`voyage page ${path}: map with route, dates, form link`, async ({ page, baseURL }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    expect(res?.headers()['x-robots-tag']).toContain('noindex');
    await expect(page.locator('#voyage-map.leaflet-container')).toBeVisible();
    await expect(page.locator('.track-label').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('[data-field="dates"]')).toContainText('2027');
    const form = page.locator('.voyage-box a[data-form]').first();
    await expect(form).toHaveAttribute('href', /tally\.so\/r\/\w+\?voyage=baltic-seal-2027/);
  });
}

test('voyage pages carry no secret voyage ID', async ({ page }) => {
  for (const path of ['/voyages', '/cs/voyages', '/voyages/baltic-seal-2027', '/cs/voyages/baltic-seal-2027']) {
    const html = await (await page.request.get(path)).text();
    expect(html, path).not.toContain('data-track');
    expect(html, path).not.toMatch(/\/tracking\/[a-z0-9-]+/);
    expect(html, path).toContain('data-page="baltic-seal-2027"');
  }
  const res = await page.request.get('/api/track?page=baltic-seal-2027');
  expect(res.status()).toBe(200);
  const v = await res.json();
  expect(v.title).toBeTruthy();
  expect(v.track).toBeUndefined();
  expect(v.slug).toBeUndefined();
  expect(Object.keys(v).join(' ')).not.toMatch(/key|slug|devices|track/i);
});

test('voyages overview lists the voyage', async ({ page, baseURL }) => {
  for (const path of ['/voyages', '/cs/voyages']) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator('.voyage-card a[href*="/voyages/baltic-seal-2027"]').first()).toBeVisible();
  }
});
