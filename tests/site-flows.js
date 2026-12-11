// Website flows. Run with `npm run test:flows` (tests/run-flows.mjs: Playwright + the installed Chrome) against
// `npx astro preview --port 4321 --host 127.0.0.1` after `npm run build`. Also works pasted into the Playwright MCP
// (browser_run_code_unsafe), where `only` is undefined and every group runs.
// Groups: home (cinematic homepage), offer (audit + content pages), pages (every page at 4 widths), nav.
async (page, only) => {
  const BASE = (typeof process !== 'undefined' && process.env.FLOWS_BASE) || 'http://127.0.0.1:4321';
  const want = (g) => !only || only.split(',').includes(g);
  const fails = [];
  let passed = 0;
  const ok = (c, m) => (c ? passed++ : fails.push(m));
  const ctx = page.context();
  // A thrown error fails its group, not the whole run.
  const group = async (name, fn) => {
    if (!want(name)) return;
    try {
      await fn();
    } catch (e) {
      fails.push(`${name}: ${String(e.message || e).split('\n')[0]}`);
    }
  };
  const paths = ['/', '/website-design-minnesota/', '/free-website-audit/', '/content-packages/', '/plumbers/', '/roofers/', '/auto-repair/',
    '/contractors/', '/pricing/', '/how-it-works/', '/about/', '/faq/', '/contact/', '/privacy/', '/who-we-help/', '/work/'];
  const lp = ['/lp/trades/', '/lp/trades-quick/', '/lp/plumbers/', '/lp/roofers/', '/lp/auto-repair/'];
  const widths = [[390, 844], [768, 1024], [1024, 768], [1440, 900]];
  const fresh = async (opts = {}) => {
    const p = await ctx.newPage();
    const errors = [];
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    p.on('pageerror', (e) => errors.push(String(e)));
    if (opts.size) await p.setViewportSize({ width: opts.size[0], height: opts.size[1] });
    if (opts.reduce) await p.emulateMedia({ reducedMotion: 'reduce' });
    if (opts.noWebgl)
      await p.addInitScript(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...a) {
          return /webgl/.test(type) ? null : orig.call(this, type, ...a);
        };
      });
    return { p, errors };
  };
  // The element a person would actually see at its centre (not covered by an overlay).
  const onTop = (p, sel) =>
    p.$eval(sel, (el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || r.bottom <= 0 || r.top >= innerHeight) return false;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height, innerHeight - r.top) / 2);
      return !!hit && (hit === el || el.contains(hit));
    });

  await group('home', async () => {
    // 1. Phone, first visit: H1 says "website" and the audit CTA is on screen and uncovered within 1 s.
    {
      const { p, errors } = await fresh({ size: [390, 844] });
      await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1000);
      ok(/website/i.test(await p.locator('h1').innerText()), 'home 390: h1 must say website');
      const cta = '#hero a[data-hero-cta]';
      ok((await p.locator(cta).innerText()).includes('Get a free website audit'), 'home 390: hero CTA label');
      ok(await onTop(p, 'h1'), 'home 390: h1 covered or off screen at 1 s');
      ok(await onTop(p, cta), 'home 390: audit CTA covered or off screen at 1 s');
      ok(await p.locator('[data-bar] a[href="/free-website-audit/"]').isVisible(), 'home 390: phone CTA bar missing');
      ok((await p.locator('#hero canvas').count()) === 0 || (await p.locator('#hero canvas').first().getAttribute('aria-hidden')) === 'true' || (await p.locator('[data-hero-canvas][aria-hidden="true"]').count()) === 1, 'home: canvas must be hidden from screen readers');
      await p.waitForTimeout(2500);
      ok(errors.length === 0, `home 390: console errors: ${errors.join(' | ')}`);
      await p.close();
    }
    // 2. Desktop: the title sequence plays once, can be skipped, and the 3D scene starts after first paint.
    {
      const { p, errors } = await fresh({ size: [1440, 900] });
      await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
      await p.evaluate(() => localStorage.removeItem('acc_intro')); // pages in this run share storage: make it a first visit
      await p.reload({ waitUntil: 'domcontentloaded' });
      ok((await p.locator('[data-title-seq]').getAttribute('data-state')) === 'playing', 'title sequence: should play on a first visit');
      await p.locator('[data-skip-intro]').click();
      await p.waitForTimeout(300);
      ok((await p.locator('[data-title-seq]').getAttribute('data-state')) === 'done', 'title sequence: skip did not end it');
      await p.waitForSelector('[data-hero-canvas][data-ready]', { timeout: 8000 }).catch(() => {});
      ok((await p.locator('[data-hero-canvas][data-ready] canvas').count()) === 1, 'hero: 3D scene did not start on desktop');
      // scroll pushes the camera: progress moves with the page
      const p0 = await p.evaluate(() => window.__heroProgress?.() ?? -1);
      await p.mouse.wheel(0, 700);
      await p.waitForTimeout(700);
      const p1 = await p.evaluate(() => window.__heroProgress?.() ?? -1);
      ok(p0 >= 0 && p1 > p0 + 0.1, `hero: scroll should push the camera (progress ${p0} → ${p1})`);
      await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
      ok((await p.locator('[data-title-seq]').getAttribute('data-state')) === 'done', 'title sequence: must not replay on the next visit');
      ok(errors.length === 0, `home 1440: console errors: ${errors.join(' | ')}`);
      // Storyboard order
      const order = await p.$$eval('[data-chapter]', (els) => els.map((e) => e.getAttribute('data-chapter')));
      ok(JSON.stringify(order) === JSON.stringify(['websites', 'audits', 'content', 'cities']), `chapters out of order: ${order}`);
      ok((await p.locator('[data-wipe]').count()) >= 4, 'chapters: slice wipes missing');
      ok((await p.locator('#how').count()) === 1 && (await p.locator('#audit').count()) === 1, 'how it works or finale missing');
      ok((await p.locator('[data-chapter="audits"] .tag').first().innerText()).match(/illustrative/i), 'audit chapter: illustrative label missing');
      await p.close();
    }
    // 3. Reduced motion: no title sequence, every chapter heading visible, no running animation library.
    {
      const { p, errors } = await fresh({ size: [1440, 900], reduce: true });
      await p.goto(BASE + '/', { waitUntil: 'networkidle' });
      await p.waitForTimeout(1000);
      ok(!(await p.locator('[data-title-seq]').isVisible()), 'reduced motion: title sequence visible');
      ok((await p.locator('[data-hero-canvas] canvas').count()) === 0, 'reduced motion: 3D should not start');
      ok(await p.locator('[data-hero-still]').isVisible(), 'reduced motion: still hero frame hidden');
      const heads = await p.$$eval('[data-chapter] h2, #how h2, #audit h2', (hs) =>
        hs.map((h) => {
          h.scrollIntoView();
          const s = getComputedStyle(h);
          const inner = h.querySelector('.split-w > span');
          return { t: h.textContent.trim().slice(0, 30), ok: s.opacity === '1' && s.visibility !== 'hidden' && (!inner || getComputedStyle(inner).transform === 'none') };
        }),
      );
      ok(heads.length >= 6 && heads.every((h) => h.ok), `reduced motion: hidden chapter headings ${JSON.stringify(heads.filter((h) => !h.ok))}`);
      // Two frames first: the heading scroll above sets the header's is-scrolled state, whose 0.01 ms transition is still pending in the same frame.
      const running = await p.evaluate(async () => (await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), window.gsap ? window.gsap.globalTimeline.getChildren(true, true, false).filter((t) => t.isActive()).length : 0) + document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity).length);
      ok(running === 0, `reduced motion: ${running} animations still running after 1 s`);
      ok(errors.length === 0, `reduced motion: console errors: ${errors.join(' | ')}`);
      await p.close();
    }
    // 4. No WebGL: the static hero image shows, no console errors.
    {
      const { p, errors } = await fresh({ size: [1440, 900], noWebgl: true });
      await p.goto(BASE + '/', { waitUntil: 'networkidle' });
      await p.waitForTimeout(2500);
      const still = p.locator('[data-hero-still]');
      ok(await still.isVisible(), 'no webgl: still hero image hidden');
      ok(await still.evaluate((img) => img.complete && img.naturalWidth > 0), 'no webgl: still hero image did not load');
      ok(errors.length === 0, `no webgl: console errors: ${errors.join(' | ')}`);
      await p.close();
    }
    // 5. Keyboard: Tab reaches the hero CTA and the chapter navigation.
    {
      const { p } = await fresh({ size: [1440, 900] });
      await p.goto(BASE + '/', { waitUntil: 'networkidle' });
      const reached = new Set();
      for (let i = 0; i < 30; i++) {
        await p.keyboard.press('Tab');
        const tag = await p.evaluate(() => {
          const a = document.activeElement;
          return a?.matches('[data-hero-cta]') ? 'cta' : a?.closest('[data-chapter-nav]') ? 'nav' : '';
        });
        if (tag) reached.add(tag);
      }
      ok(reached.has('cta') && reached.has('nav'), `keyboard: reached ${[...reached]}`);
      await p.close();
    }
  });

  await group('offer', async () => {
    const { p, errors } = await fresh({ size: [390, 844] });
    await p.goto(BASE + '/free-website-audit/', { waitUntil: 'networkidle' });
    const mail = p.locator('#audit a[href^="mailto:"]').first();
    const href = (await mail.count()) ? await mail.getAttribute('href') : '';
    ok(/^mailto:[^?]+\?subject=[^&]*Website%20audit/i.test(href), `audit: mailto with a "Website audit" subject (${href})`);
    if (await mail.count()) {
      await mail.scrollIntoViewIfNeeded();
      const addr = href.slice(7).split('?')[0];
      const shown = p.locator('#audit [data-audit-email]');
      ok((await shown.count()) === 1 && (await shown.innerText()).includes(addr), 'audit: email address not shown as text');
      const [a, b] = [await mail.boundingBox(), await shown.boundingBox()];
      ok(a && b && Math.abs(a.y - b.y) < 844 - 80, 'audit: address must be on the same screen as the button');
    }
    ok((await p.locator('a[href^="tel:"]').count()) > 0, 'audit: tel link missing');
    ok((await p.locator('[data-audit-checks] li').count()) >= 5, 'audit: what the audit covers is missing');
    await p.goto(BASE + '/content-packages/', { waitUntil: 'networkidle' });
    const text = await p.locator('main').innerText();
    for (const price of ['$249 a month', '$797 a month', '$999 a month', '$199.20 a month', '$637.60 a month', '$799.20 a month']) ok(text.includes(price), `content: price ${price} missing`);
    ok(/Carousels[\s\S]{0,200}Available on request/.test(text), 'content: carousels must say Available on request');
    const vids = await p.$$eval('main video', (vs) => vs.map((v) => !!v.closest('figure')?.querySelector('.tag') && /sample/i.test(v.closest('figure').querySelector('.tag').textContent)));
    ok(vids.length >= 2 && vids.every(Boolean), `content: every sample video needs a visible Sample tag (${vids})`);
    for (const path of [...paths, ...lp]) {
      await p.goto(BASE + path, { waitUntil: 'domcontentloaded' });
      ok(!/\$1,497|\$1,000/.test(await p.content()), `${path}: website price shown while showSitePrice is false`);
    }
    ok(errors.length === 0, `offer: console errors: ${errors.join(' | ')}`);
    await p.close();
  });

  await group('nav', async () => {
    const { p } = await fresh({ size: [390, 844] });
    await p.goto(BASE + '/about/', { waitUntil: 'networkidle' });
    await p.locator('.hdr__menu').click();
    await p.waitForTimeout(700);
    ok(await p.locator('#menu a[href="/pricing/"]').isVisible(), 'phone menu does not open');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    ok(!(await p.locator('#menu').isVisible()), 'phone menu does not close on Esc');
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.reload({ waitUntil: 'networkidle' });
    await p.locator('.hdr__group').first().hover();
    await p.waitForTimeout(400);
    ok(await p.locator('.hdr__drop').first().isVisible(), 'desktop services menu does not open');
    for (const [from, to] of [['/after-hours-answering-service-minnesota/', '/website-design-minnesota/'], ['/tools/missed-call-calculator/', '/free-website-audit/'], ['/lp/booking/', '/website-design-minnesota/']]) {
      await p.goto(BASE + from, { waitUntil: 'networkidle' });
      ok(p.url().endsWith(to), `redirect ${from} → ${p.url()}`);
    }
    await p.goto(BASE + '/no-such-page/');
    ok((await p.locator('h1').count()) === 1 && (await p.locator('meta[name=robots][content="noindex"]').count()) === 1 && !(await p.locator('link[rel=canonical]').count()), '404 page');
    await p.close();
  });

  await group('pages', async () => {
    const sm = await (await fetch(BASE + '/sitemap.xml')).text();
    ok((sm.match(/<url>/g) || []).length === paths.length, `sitemap has ${(sm.match(/<url>/g) || []).length} urls, expected ${paths.length}`);
    ok(!sm.includes('/lp/'), 'sitemap must not list /lp/');
    const seen = new Set();
    for (const path of [...paths, ...lp]) {
      for (const [w, h] of widths) {
        const { p, errors } = await fresh({ size: [w, h] });
        const tag = `${path} @${w}`;
        await p.goto(BASE + path, { waitUntil: 'networkidle' });
        ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= w, `${tag}: horizontal overflow`);
        ok(!/answering|after-hours|missed.call/i.test(await p.content()), `${tag}: retired offer mentioned`);
        if (w === 1440) {
          (await p.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href').split('#')[0]))).forEach((x) => x && seen.add(x));
          ok((await p.locator('h1').count()) === 1, `${tag}: expected one h1`);
          const title = await p.title();
          ok(title.length > 10 && title.length <= 75, `${tag}: title length ${title.length}`);
          const desc = await p.locator('meta[name=description]').getAttribute('content');
          ok(desc && desc.length >= 70 && desc.length <= 160, `${tag}: description length ${desc && desc.length}`);
          if (!path.startsWith('/lp/')) {
            const canon = await p.locator('link[rel=canonical]').getAttribute('href');
            ok(canon && canon.endsWith(path), `${tag}: canonical ${canon}`);
            const ld = await p.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => { try { JSON.parse(x.textContent); return true; } catch { return false; } }));
            ok(ld.length > 0 && ld.every(Boolean), `${tag}: JSON-LD missing or invalid`);
          } else ok((await p.locator('meta[name=robots][content*="noindex"]').count()) === 1, `${tag}: landing page must be noindex`);
          ok((await p.locator('#audit a[href^="mailto:"]').count()) >= 1, `${tag}: audit block missing`);
        }
        // Tap targets: 44 px, except links inside running text.
        const small = await p.evaluate(() =>
          [...document.querySelectorAll('a, button, summary')]
            .filter((el) => {
              const b = el.getBoundingClientRect();
              const s = getComputedStyle(el);
              return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && b.height < 43.5 && !el.closest('p, li.inline, .skip-link, #menu:not(:popover-open)');
            })
            .map((el) => `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 50)),
        );
        ok(small.length === 0, `${tag}: tap targets under 44px: ${small.join(', ')}`);
        ok(errors.length === 0, `${tag}: console errors: ${errors.join(' | ')}`);
        await p.close();
      }
    }
    for (const x of seen) ok((await fetch(BASE + x)).ok, `broken internal link ${x}`);
  });
  return { passed, fails };
};
