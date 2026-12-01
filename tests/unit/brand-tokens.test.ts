import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');
const kit = JSON.parse(read('src/config/brand-kit.json'));
const tokens = read('src/styles/tokens.css');
const layouts = ['src/layouts/SiteLayout.astro', 'src/layouts/LandingLayout.astro'];

test('the in-repo brand kit matches the company brand kit', () => {
  const source = new URL('../01-COMPANY/brand-kit/brand-kit.json', root);
  if (!existsSync(source)) return; // CI has only the repo
  assert.deepEqual(kit, JSON.parse(readFileSync(source, 'utf8')));
});

test('every brand color is a CSS custom property in tokens.css', () => {
  for (const [name, hex] of Object.entries<string>(kit.colors)) {
    assert.match(tokens, new RegExp(`--[\\w-]+:\\s*${hex}\\b`, 'i'), `${name} ${hex} missing from tokens.css`);
  }
});

test('old navy palette and Inter are gone', () => {
  assert.doesNotMatch(tokens, /#0a1929|#1a2a47|#ff6b00|Inter/i);
  assert.ok(!existsSync(new URL('public/fonts/', root)) || readdirSync(new URL('public/fonts/', root)).length === 0, 'public/fonts must be empty: Fontshare fonts are not redistributed');
});

test('each layout loads Satoshi and General Sans with one Fontshare link per family', () => {
  for (const layout of layouts) assert.match(read(layout), /<Head\b/, `${layout} must use the shared Head`);
  {
    const src = read('src/components/site/Head.astro');
    const layout = 'Head.astro';
    for (const family of ['satoshi', 'general-sans']) {
      const links = src.match(new RegExp(`<link[^>]+api\\.fontshare\\.com/v2/css\\?f\\[\\]=${family}@[^>]*>`, 'g')) ?? [];
      assert.equal(links.length, 1, `${layout}: ${family} links`);
      assert.match(links[0], /display=swap/);
    }
  }
  assert.match(tokens, /["']Satoshi["']/);
  assert.match(tokens, /["']General Sans["']/);
});

test('logo, favicons and OG image are the new brand files', () => {
  for (const f of ['public/brand/wordmark-on-ink.svg', 'public/brand/wordmark-small-on-ink.svg', 'public/brand/wordmark.svg', 'public/brand/mark-on-ink.svg',
    'public/favicon.svg', 'public/favicon-32.png', 'public/apple-touch-icon.png', 'public/icon-512.png', 'public/og/accelera-1200x630.png']) {
    assert.ok(existsSync(new URL(f, root)), `${f} missing`);
  }
  assert.match(read('public/favicon.svg'), /#FF5A1F/i);
  const png = readFileSync(new URL('public/og/accelera-1200x630.png', root));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  for (const f of [...layouts, 'src/components/site/Head.astro', 'src/config/schema.ts']) assert.doesNotMatch(read(f), /accelera-logo\.png|#0a1929/i, f);
});
