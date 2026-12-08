import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import nodePath from 'node:path';

// Visual checks: heroes, photo bands and portraits are compared with the approved
// screenshots in e2e/__screenshots__/<project>/. Baselines are made on Linux in
// GitHub Actions (fonts render differently on a Mac), so these tests run on Linux only.
// To accept an approved visual change, take the new PNGs from the
// "visual-screenshots" artifact of the Post-deploy run and commit them.
// Photo bands are compared without their text (visual-hide-text.css): light text on a photo
// is anti-aliased slightly differently on every run, which broke the 1 % tolerance. The band
// height still changes with the copy, so a longer or shorter text is still caught.
const SHOTS: [name: string, path: string, selector: string][] = [
  ['home-hero', '/', '.hero'],
  ['home-band', '/', '.band-habit'],
  ['coach-hero', '/coach', '.hero'],
  ['coach-portrait', '/coach', '.portrait'],
  ['coach-band', '/coach', '.band-bridge'],
  ['programs-hero', '/programs', '.hero'],
  ['programs-portrait', '/programs', '.portrait'],
  ['programs-band', '/programs', '.band-night'],
  ['skipper-hero', '/skipper', '.hero'],
  ['skipper-portrait', '/skipper', '.portrait'],
  ['skipper-band', '/skipper', '.band-crew'],
  ['about-hero', '/about', '.hero'],
  ['about-portrait', '/about', '.portrait'],
  ['about-band', '/about', '.qualifications'],
];

const updating = !!process.env.UPDATE_SNAPSHOTS;

// The site's CSP (style-src 'self') would block the stylesheet Playwright injects for stylePath.
test.use({ bypassCSP: true });

test.beforeEach(async ({ page, baseURL }) => {
  const secret = process.env.VERCEL_BYPASS;
  if (secret) {
    await page.goto(`${baseURL}/?x-vercel-protection-bypass=${secret}&x-vercel-set-bypass-cookie=true`);
  }
});

for (const [name, path, selector] of SHOTS) {
  test(`visual: ${name}`, async ({ page }, info) => {
    test.skip(process.platform !== 'linux', 'baselines are Linux screenshots');
    test.skip(!updating && !fs.existsSync(info.snapshotPath(`${name}.png`)), 'no approved baseline yet');
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    const stylePath = name.endsWith('-band') ? nodePath.join(__dirname, 'visual-hide-text.css') : undefined;
    await expect(page.locator(selector).first()).toHaveScreenshot(`${name}.png`, { stylePath });
  });
}
