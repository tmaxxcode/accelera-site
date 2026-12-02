# Lighthouse and QA, Task 12 (2026-12-01)

Run: Lighthouse (local `node_modules`), headless Chrome, mobile default preset, against `astro preview` of branch `redesign/brand-2026` on 127.0.0.1:4322 (local build of commit 2263d16, not the live URL). One run per page.

Gate (plan Task 12): mobile performance ≥ 90, accessibility ≥ 95 on home, audit and content pages. **Result: all three pass.**

| Page | Perf | A11y | Best pr. | SEO | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| / | 99 | 100 | 100 | 100 | 1.9 s | 100 ms | 0.001 |
| /free-website-audit/ | 94 | 100 | 100 | 100 | 1.8 s | 260 ms | 0.006 |
| /content-packages/ | 100 | 100 | 100 | 100 | 1.2 s | 0 ms | 0.006 |

Flows: `npm run test:flows` 494/494 (console errors and horizontal overflow checked on every page at 390/768/1024/1440).

Screenshots: `node tools/screenshots.mjs` took all 16 paths at 4 widths plus the live 3D hero. In full-page shots the film grain stops near y≈964 and the phone call bar appears mid-page; both are fixed layers drawn once by the full-page capture, not page defects.
