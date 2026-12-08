// QA screenshots for one /examples/ demo: the 3D hero at several scroll points (motion on), a full page with
// reduced motion, at 1440 and 390 wide. Also reports console errors, horizontal overflow and failed requests.
// Usage: node tools/demo-shot.mjs <base-url> <slug> <out-dir>
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [base, slug, out] = process.argv.slice(2);
if (!base || !slug || !out) {
  console.error('usage: node tools/demo-shot.mjs <base-url> <slug> <out-dir>');
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const url = `${base}/examples/${slug}/`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = [];
for (const [w, h] of [
  [1440, 900],
  [390, 844],
]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('requestfailed', (r) => errors.push(`failed: ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()}: ${r.url()}`));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'astro-dev-toolbar{display:none!important}' });
  await page.evaluate(() => dispatchEvent(new Event('pointerdown')));
  const ready = await page.waitForSelector('[data-demo-canvas][data-ready]', { timeout: 30000 }).then(() => true, () => false);
  await page.waitForTimeout(2000);
  // Hero scroll span = the [data-demo-scroll] element's height minus one screen.
  const spanPx = await page.evaluate(() => {
    const el = document.querySelector('[data-demo-scroll]');
    return el ? el.getBoundingClientRect().height - innerHeight : 0;
  });
  for (const p of [0, 0.35, 0.7, 1]) {
    const top = await page.evaluate(() => document.querySelector('[data-demo-scroll]')?.getBoundingClientRect().top + scrollY || 0);
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), top + spanPx * p);
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${out}/${slug}-${w}-hero-${Math.round(p * 100)}.png` });
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  await ctx.close();

  const rctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  const rpage = await rctx.newPage();
  await rpage.goto(url, { waitUntil: 'networkidle' });
  await rpage.addStyleTag({ content: 'astro-dev-toolbar{display:none!important}' });
  await rpage.screenshot({ path: `${out}/${slug}-${w}-full-reduced.png`, fullPage: true });
  await rctx.close();
  report.push({ width: w, sceneReady: ready, overflowX: overflow, errors });
}
await browser.close();
console.log(JSON.stringify(report, null, 2));
