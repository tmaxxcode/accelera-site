// Runs tests/site-flows.js with Playwright and the installed Google Chrome (no browser download).
// Usage: npm run build, npx astro preview --host 127.0.0.1, then `FLOWS_BASE=http://127.0.0.1:<port> npm run test:flows [-- home,offer]`.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const only = process.argv[2];
const flows = (0, eval)(readFileSync(new URL('./site-flows.js', import.meta.url), 'utf8'));
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const context = await browser.newContext();
context.setDefaultTimeout(5000);
const page = await context.newPage();
let result;
try {
  result = await flows(page, only);
} finally {
  await browser.close();
}
for (const f of result.fails) console.log('✖', f);
console.log(`passed ${result.passed}, failed ${result.fails.length}${only ? ` (groups: ${only})` : ''}`);
process.exit(result.fails.length ? 1 : 0);
