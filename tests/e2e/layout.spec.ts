import { test, expect } from '@playwright/test';

// Layout guards: photo bands keep their photo, their height group and the
// dark-band colours. Update these values only when a change was approved.
const ACTION = 'rgb(226, 106, 92)'; // --action #E26A5C

const BANDS = [
  { path: '/', sel: '.band-habit', photo: 'band-wake', height: 728 },
  { path: '/skipper', sel: '.band-crew', photo: 'band-crew-level', height: 728 },
  { path: '/coach', sel: '.band-bridge', photo: 'band-bridge', height: 990 },
  { path: '/programs', sel: '.band-night', photo: 'band-night', height: 990 },
  { path: '/about', sel: '.qualifications', photo: 'band-clouds', height: 990 },
];

test.beforeEach(async ({ page, baseURL }) => {
  const secret = process.env.VERCEL_BYPASS;
  if (secret) {
    await page.goto(`${baseURL}/?x-vercel-protection-bypass=${secret}&x-vercel-set-bypass-cookie=true`);
  }
});

for (const band of BANDS) {
  for (const path of [band.path, band.path === '/' ? '/cs' : `/cs${band.path}`]) {
    test(`photo band on ${path}: ${band.photo} loads, desktop height ${band.height}px`, async ({ page, isMobile }) => {
      await page.goto(path);
      const el = page.locator(band.sel).first();
      const bg = await el.evaluate((e) => getComputedStyle(e).backgroundImage);
      expect(bg, 'band photo').toContain(band.photo);
      const url = bg.match(/url\("([^"]+\.webp)"\)/)?.[1];
      expect(url, 'photo URL').toBeTruthy();
      expect((await page.request.get(url!)).status(), `${url} status`).toBe(200);
      if (!isMobile) {
        const box = await el.boundingBox();
        expect(Math.round(box!.height), 'band height').toBe(band.height);
      }
    });
  }
}

test('dark bands: coral lines, card headings and step circles', async ({ page }) => {
  await page.goto('/coach');
  const step = page.locator('.band .detail-card.step').first();
  const colours = await step.evaluate((card) => {
    const h3 = card.querySelector('h3')!;
    return {
      line: getComputedStyle(card).borderLeftColor,
      heading: getComputedStyle(h3).color,
      circle: getComputedStyle(h3, '::before').backgroundColor,
    };
  });
  expect(colours).toEqual({ line: ACTION, heading: ACTION, circle: ACTION });
});
