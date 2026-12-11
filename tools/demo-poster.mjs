// Renders a demo's poster from its own 3D scene: the still that shows before the scene loads (and without
// WebGL or with reduced motion), also used as its portfolio card. Needs a running server.
// Usage: node tools/demo-poster.mjs <base-url> <slug> [slug…]   → public/examples/<slug>/poster.webp
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const [base, ...slugs] = process.argv.slice(2);
if (!base || !slugs.length) {
  console.error('usage: node tools/demo-poster.mjs <base-url> <slug> [slug…]');
  process.exit(2);
}
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
for (const slug of slugs) {
  await page.goto(`${base}/examples/${slug}/`, { waitUntil: 'networkidle' });
  // Only the stage: hide the copy and overlays on top of it, keep the stage's own background.
  await page.addStyleTag({
    content: `[data-demo-scroll] *, header, .demo-bar, .demo-sticky { visibility: hidden !important; }
      .demo-stage, .demo-stage * { visibility: visible !important; } .demo-stage > img { display: none !important; }
      .demo-stage::after, astro-dev-toolbar { display: none !important; } .demo-stage { position: fixed !important; inset: 0 !important; z-index: 99; }`,
  });
  await page.evaluate(() => dispatchEvent(new Event('pointerdown'))); // touch path starts on first tap
  const ok = await page.waitForSelector('[data-demo-canvas][data-ready]', { timeout: 30000 }).then(() => true, () => false);
  if (!ok) {
    console.error(`${slug}: scene never became ready, no poster written`);
    continue;
  }
  await page.waitForTimeout(2500); // let intros settle
  mkdirSync(`public/examples/${slug}`, { recursive: true });
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1600, height: 1000 } });
  const info = await sharp(png).webp({ quality: 78 }).toFile(`public/examples/${slug}/poster.webp`);
  console.log(`${slug}: poster.webp ${Math.round(info.size / 1024)} KB`);
}
await browser.close();
