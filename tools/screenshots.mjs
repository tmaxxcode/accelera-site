// Screenshots of every page at 390, 768, 1024 and 1440 wide.
// Full pages are taken with reduced motion (every reveal at its final state); the home hero is also taken with motion
// and the 3D running, viewport only. Usage: node tools/screenshots.mjs <base> <out-dir>
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [base = 'http://127.0.0.1:4321', out = 'screenshots'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const paths = ['/', '/website-design-minnesota/', '/free-website-audit/', '/content-packages/', '/plumbers/', '/roofers/', '/auto-repair/', '/contractors/',
  '/pricing/', '/how-it-works/', '/about/', '/faq/', '/contact/', '/privacy/', '/lp/trades/', '/no-such-page/'];
const widths = [[390, 844], [768, 1024], [1024, 768], [1440, 900]];
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const name = (p) => (p === '/' ? 'home' : p.replace(/^\/|\/$/g, '').replace(/\//g, '_'));
for (const [w, h] of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const p of paths) {
    await page.goto(base + p, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${out}/${name(p)}-${w}.png`, fullPage: true });
  }
  await ctx.close();
  const live = await browser.newContext({ viewport: { width: w, height: h } });
  const hp = await live.newPage();
  await hp.addInitScript(() => localStorage.setItem('acc_intro', '1'));
  await hp.goto(base + '/', { waitUntil: 'networkidle' });
  await hp.mouse.wheel(0, 40); // phones start the 3D on the first scroll
  await hp.waitForSelector('[data-hero-canvas][data-ready]', { timeout: 15000 }).catch(() => {});
  await hp.waitForTimeout(1800);
  await hp.evaluate(() => scrollTo(0, 0));
  await hp.waitForTimeout(800);
  await hp.screenshot({ path: `${out}/home-hero-3d-${w}.png` });
  await live.close();
}
await browser.close();
console.log('saved to', out);
