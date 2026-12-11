// Free, commercially licensed stock photos for /examples/ demos, via the Openverse API (no key).
// 1) search: node tools/demo-photos.mjs search "<query>" <scratch-dir>
//    saves up to 12 thumbnails plus sheet.jpg (numbered contact sheet) and candidates.json in <scratch-dir>.
// 2) pick:   node tools/demo-photos.mjs pick <scratch-dir> <n> <slug> <name>
//    downloads candidate n full size → public/examples/<slug>/<name>.webp (1400 px wide, q72) and records
//    title, creator, licence and source in public/examples/<slug>/credits.json (shown in the demo footer).
import sharp from 'sharp';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const UA = { 'User-Agent': 'accelera-demo-builder/1.0' };
const [cmd, ...args] = process.argv.slice(2);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Openverse rate-limits anonymous clients: space requests out and back off on 429.
async function get(url, tries = 4) {
  for (let i = 0; ; i++) {
    await wait(350);
    const r = await fetch(url, { headers: UA, redirect: 'follow' });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    if ((r.status !== 429 && r.status < 500) || i >= tries) throw new Error(`${r.status} ${url}`);
    await wait(2000 * (i + 1));
  }
}

if (cmd === 'search') {
  const [q, dir] = args;
  if (!q || !dir) throw new Error('usage: search "<query>" <scratch-dir>');
  mkdirSync(dir, { recursive: true });
  const api = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license_type=commercial&mature=false&page_size=20`;
  const { results = [] } = JSON.parse((await get(api)).toString());
  const picks = [];
  for (const r of results) {
    if (picks.length >= 12) break;
    if ((r.width ?? 0) < 1200) continue;
    try {
      const buf = await get(r.thumbnail || r.url);
      const file = join(dir, `${picks.length}.jpg`);
      await sharp(buf).resize(360, 240, { fit: 'cover' }).jpeg({ quality: 70 }).toFile(file);
      picks.push({ n: picks.length, url: r.url, title: r.title, creator: r.creator, license: `${r.license.toUpperCase()} ${r.license_version ?? ''}`.trim(), license_url: r.license_url, source: r.foreign_landing_url });
    } catch {
      /* skip unreachable images */
    }
  }
  writeFileSync(join(dir, 'candidates.json'), JSON.stringify(picks, null, 2));
  // Numbered contact sheet, 4 across.
  const tiles = await Promise.all(
    picks.map(async (p) => {
      const label = Buffer.from(`<svg width="360" height="240"><rect width="56" height="40" fill="#000"/><text x="12" y="29" font-size="26" font-family="sans-serif" fill="#fff">${p.n}</text></svg>`);
      return sharp(join(dir, `${p.n}.jpg`)).composite([{ input: label, top: 0, left: 0 }]).toBuffer();
    }),
  );
  const rows = Math.max(1, Math.ceil(tiles.length / 4));
  await sharp({ create: { width: 1440, height: rows * 240, channels: 3, background: '#222' } })
    .composite(tiles.map((input, i) => ({ input, left: (i % 4) * 360, top: Math.floor(i / 4) * 240 })))
    .jpeg({ quality: 70 })
    .toFile(join(dir, 'sheet.jpg'));
  console.log(`${picks.length} candidates → ${join(dir, 'sheet.jpg')}`);
} else if (cmd === 'pick') {
  const [dir, n, slug, name] = args;
  if (!dir || n === undefined || !slug || !name) throw new Error('usage: pick <scratch-dir> <n> <slug> <name>');
  const c = JSON.parse(readFileSync(join(dir, 'candidates.json'), 'utf8')).find((p) => p.n === Number(n));
  if (!c) throw new Error(`no candidate ${n}`);
  const out = join('public/examples', slug);
  mkdirSync(out, { recursive: true });
  const file = join(out, `${name}.webp`);
  const info = await sharp(await get(c.url)).rotate().resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 72 }).toFile(file);
  const creditsFile = join(out, 'credits.json');
  const credits = existsSync(creditsFile) ? JSON.parse(readFileSync(creditsFile, 'utf8')) : {};
  credits[name] = { title: c.title, creator: c.creator, license: c.license, license_url: c.license_url, source: c.source };
  writeFileSync(creditsFile, JSON.stringify(credits, null, 2));
  console.log(`${file} ${Math.round(info.size / 1024)} KB, ${c.license} by ${c.creator}`);
} else {
  console.log('usage: search "<query>" <scratch-dir> | pick <scratch-dir> <n> <slug> <name>');
  process.exit(2);
}
