// Renders the home hero's 3D scene once and saves it as the still frame used without WebGL or with reduced motion
// (public/hero/layers-still.webp). Run against a preview server: node tools/capture-hero-still.mjs http://127.0.0.1:4322
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] ?? 'http://127.0.0.1:4321';
const out = fileURLToPath(new URL('../public/hero/', import.meta.url));
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.addInitScript(() => localStorage.setItem('acc_intro', '1'));
await page.goto(base + '/', { waitUntil: 'load' });
await page.addStyleTag({ content: '.hh__copy,.hh__vignette,.hh__poster,.hh__cue,.hdr,.grain{display:none!important}' });
await page.waitForSelector('[data-hero-canvas][data-ready]', { timeout: 20000 });
await page.waitForTimeout(2500);
await page.locator('.hh__stage').screenshot({ path: out + 'layers-still.png' });
await browser.close();
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', out + 'layers-still.png', '-vf', 'scale=1600:-2', '-c:v', 'libwebp', '-quality', '72', out + 'layers-still.webp']);
execFileSync('rm', [out + 'layers-still.png']);
console.log('saved public/hero/layers-still.webp');
