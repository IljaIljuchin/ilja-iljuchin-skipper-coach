import { test, expect } from '@playwright/test';

// Voyages: overview and voyage pages (parked on production, so content checks run on previews).
test.beforeEach(async ({ page, baseURL }) => {
  const secret = process.env.VERCEL_BYPASS;
  if (secret) {
    await page.goto(`${baseURL}/?x-vercel-protection-bypass=${secret}&x-vercel-set-bypass-cookie=true`);
  }
});

test('old /runs address leads to /voyages', async ({ page }) => {
  const res = await page.request.get('/runs', { maxRedirects: 0 });
  expect([301, 307, 308]).toContain(res.status());
  expect(res.headers()['location']).toContain('/voyages');
});

test('voyages are parked on production', async ({ page, baseURL }) => {
  test.skip(baseURL !== 'https://www.iljuchin.com', 'production only');
  const res = await page.request.get('/voyages/baltic-seal-2027', { maxRedirects: 0 });
  expect([302, 307]).toContain(res.status());
});

for (const path of ['/voyages/baltic-seal-2027', '/cs/voyages/baltic-seal-2027']) {
  test(`voyage page ${path}: map with route, dates, form link`, async ({ page, baseURL }) => {
    test.skip(baseURL === 'https://www.iljuchin.com', 'parked on production');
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

test('voyages overview lists the voyage', async ({ page, baseURL }) => {
  test.skip(baseURL === 'https://www.iljuchin.com', 'parked on production');
  for (const path of ['/voyages', '/cs/voyages']) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator('.voyage-card a[href*="/voyages/baltic-seal-2027"]').first()).toBeVisible();
  }
});
