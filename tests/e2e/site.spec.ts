import { test, expect, type Page } from '@playwright/test';

// Pages and their language twins. Keep in sync with the navigation.
const PAGES = [
  { en: '/', cs: '/cs' },
  { en: '/coach', cs: '/cs/coach' },
  { en: '/programs', cs: '/cs/programs' },
  { en: '/skipper', cs: '/cs/skipper' },
  { en: '/about', cs: '/cs/about' },
  { en: '/privacy', cs: '/cs/privacy' },
];
const ALL = PAGES.flatMap((p) => [p.en, p.cs]);
const PDFS = [
  '/assets/docs/safety-policy-en.pdf',
  '/assets/docs/safety-policy-cs.pdf',
  '/assets/docs/iljuchin-privacy-en.pdf',
  '/assets/docs/iljuchin-privacy-cs.pdf',
];

// Protected Vercel previews: set the bypass cookie once per context.
test.beforeEach(async ({ page, baseURL }) => {
  const secret = process.env.VERCEL_BYPASS;
  if (secret) {
    await page.goto(`${baseURL}/?x-vercel-protection-bypass=${secret}&x-vercel-set-bypass-cookie=true`);
  }
});

async function open(page: Page, path: string) {
  const res = await page.goto(path);
  expect(res?.status(), `${path} status`).toBe(200);
  return res;
}

for (const path of ALL) {
  test(`page ${path} loads, has a title, one h1 and valid JSON-LD`, async ({ page }) => {
    await open(page, path);
    await expect(page).toHaveTitle(/Ilja Iljuchin/);
    await expect(page.locator('h1')).toHaveCount(1);
    for (const block of await page.locator('script[type="application/ld+json"]').allTextContents()) {
      expect(() => JSON.parse(block)).not.toThrow();
    }
  });

  test(`page ${path} has no horizontal overflow`, async ({ page }) => {
    await open(page, path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

for (const { en, cs } of PAGES) {
  test(`language switch links ${en} <-> ${cs}`, async ({ page }) => {
    await open(page, en);
    await expect(page.locator('.lang-switch')).toHaveAttribute('href', cs);
    await open(page, cs);
    await expect(page.locator('.lang-switch')).toHaveAttribute('href', en);
  });
}

test('FAQ structured data matches the visible questions', async ({ page }) => {
  for (const path of ['/coach', '/programs', '/skipper', '/cs/coach', '/cs/programs', '/cs/skipper']) {
    await open(page, path);
    const visible = await page.locator('.faq summary').count();
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const faq = blocks.map((b) => JSON.parse(b)).find((d) => d['@type'] === 'FAQPage');
    expect(faq, `${path} FAQPage`).toBeTruthy();
    expect(faq.mainEntity.length, `${path} FAQ count`).toBe(visible);
  }
});

test('booking and form links point to cal.com and Tally', async ({ page }) => {
  await open(page, '/coach');
  await expect(page.locator('a.cta').first()).toHaveAttribute('href', /cal\.com\/ilja-iljuchin\/coaching-intro/);
  await expect(page.locator('a[href*="tally.so/r/"]').first()).toBeVisible();
  await open(page, '/programs');
  await expect(page.locator('a[href*="tally.so/r/"]')).toHaveCount(1);
});

// page.request shares the browser context, so the Vercel bypass cookie is sent too.
test('PDF documents are served', async ({ page }) => {
  for (const pdf of PDFS) {
    const res = await page.request.get(pdf);
    expect(res.status(), pdf).toBe(200);
    expect(res.headers()['content-type'], pdf).toContain('application/pdf');
  }
});

test('old URLs redirect', async ({ page }) => {
  const cases: [string, string][] = [
    ['/coach.html', '/coach'],
  ];
  for (const [from, to] of cases) {
    const res = await page.request.get(from, { maxRedirects: 0 });
    expect([301, 302, 307, 308], from).toContain(res.status());
    expect(res.headers()['location'], from).toContain(to);
  }
});

test('production: iljuchin.cz lands on the Czech pages with styles', async ({ page, baseURL }) => {
  test.skip(baseURL !== 'https://www.iljuchin.com', 'domain redirects exist on production only');
  const cases: [string, string][] = [
    ['https://iljuchin.cz/', 'https://www.iljuchin.com/cs'],
    ['https://www.iljuchin.cz/coach', 'https://www.iljuchin.com/cs/coach'],
    ['https://www.iljuchin.cz/assets/css/theme.css', 'https://www.iljuchin.com/assets/css/theme.css'],
  ];
  for (const [from, to] of cases) {
    const res = await page.request.get(from);
    expect(res.status(), from).toBe(200);
    expect(res.url(), from).toBe(to);
  }
});

test('missing pages return the 404 page', async ({ page }) => {
  const res = await page.goto('/this-page-does-not-exist');
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle(/Page not found/);
});

test('phones: long intro collapses behind Read more', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await open(page, '/coach');
  const bio = page.locator('.content .bio');
  const button = bio.locator('.read-more');
  await expect(button).toBeVisible();
  await expect(bio.locator('p').nth(1)).toBeHidden();
  await button.click();
  await expect(bio.locator('p').nth(1)).toBeVisible();
});

test('desktop: intro text is fully visible', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await open(page, '/coach');
  await expect(page.locator('.content .bio .read-more')).toBeHidden();
  await expect(page.locator('.content .bio p').nth(1)).toBeVisible();
});

test('screenshots of all pages', async ({ page }, info) => {
  for (const path of ALL) {
    await open(page, path);
    await info.attach(`${path === '/' ? 'home' : path.replaceAll('/', '_')}`, {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
  }
});

test('phones: long card lists show two cards and Show more', async ({ page, isMobile }) => {
  for (const [path, sel] of [['/coach', '.situations'], ['/cs/programs', '#develop .detail-grid']]) {
    await open(page, path);
    const grid = page.locator(sel);
    const btn = page.locator('.show-more');
    if (!isMobile) {
      await expect(btn).toBeHidden();
      await expect(grid.locator(':scope > *').last()).toBeVisible();
      continue;
    }
    await expect(grid.locator(':scope > *').nth(1)).toBeVisible();
    await expect(grid.locator(':scope > *').nth(2)).toBeHidden();
    await btn.click();
    await expect(grid.locator(':scope > *').last()).toBeVisible();
  }
});

// QR redirects (docs/qr-links.md). HEAD only: HEAD requests are never counted,
// so the daily production check does not add scans.
test('QR links redirect with 302 and no-store, unknown target is 404', async ({ page }) => {
  const targets: [string, RegExp][] = [
    ['li', /^https:\/\/www\.linkedin\.com\/in\/iljuchin\/$/],
    ['fb', /^https:\/\/www\.facebook\.com\/ilja\.skipper\/$/],
    ['web', /^https:\/\/www\.iljuchin\.com\/cs\?utm_source=qr&utm_medium=offer&utm_campaign=offer-fleet-2026-12$/],
    ['call', /^https:\/\/cal\.com\/ilja-iljuchin\/leadership-at-sea$/],
  ];
  for (const [target, location] of targets) {
    const res = await page.request.head(`/qr/${target}/offer-fleet-2026-12`, { maxRedirects: 0 });
    expect(res.status(), target).toBe(302);
    expect(res.headers()['location'], target).toMatch(location);
    expect(res.headers()['cache-control'], target).toContain('no-store');
  }
  const invalid = await page.request.head('/qr/li/Not-A-Label', { maxRedirects: 0 });
  expect(invalid.status()).toBe(302);
  expect((await page.request.head('/qr/nope/offer-fleet-2026-12', { maxRedirects: 0 })).status()).toBe(404);
});
