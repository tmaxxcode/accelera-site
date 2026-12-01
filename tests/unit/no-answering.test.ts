import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = new URL('../../dist/', import.meta.url);
function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? htmlFiles(path) : path.endsWith('.html') ? [path] : [];
  });
}

test('built pages do not advertise the retired answering service', () => {
  const distPath = fileURLToPath(dist);
  // Redirect stubs name the old URL they come from; they are checked by the next test, not here.
  const pages = htmlFiles(distPath).filter((path) => !/http-equiv=["']refresh["']/i.test(readFileSync(path, 'utf8')));
  const violations = pages.filter((path) => /answering|after-hours|missed.call/i.test(readFileSync(path, 'utf8')));
  assert.deepEqual(violations.map((path) => path.replace(distPath, '')), []);
});

test('retired URLs exist as static redirects to relevant pages', () => {
  const routes = {
    'after-hours-answering-service-minnesota': '/website-design-minnesota/',
    'online-booking-minnesota': '/website-design-minnesota/',
    'lp/booking': '/website-design-minnesota/',
    'lp/missed-calls': '/website-design-minnesota/',
    'tools/missed-call-calculator': '/free-website-audit/',
  };
  for (const [path, target] of Object.entries(routes)) {
    const html = readFileSync(new URL(`${path}/index.html`, dist), 'utf8');
    assert.match(html, /http-equiv=["']refresh["']/i, path);
    assert.ok(html.includes(target), `${path} must point to ${target}`);
  }
});

test('sitemap excludes the retired routes', () => {
  const sitemap = readFileSync(new URL('sitemap.xml', dist), 'utf8');
  for (const path of ['after-hours-answering-service-minnesota', 'online-booking-minnesota', 'lp/booking', 'lp/missed-calls', 'tools/missed-call-calculator']) {
    assert.ok(!sitemap.includes(path), `sitemap includes ${path}`);
  }
});
