# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Live:** https://accelera.studio. Every push to `main` deploys to GitHub Pages (`.github/workflows/deploy.yml`), so never push to `main` without Tyler's explicit go-ahead.

## Commands

| Task | Command |
|------|---------|
| Start dev server (background) | `astro dev --background` (stop: `astro dev stop`, logs: `astro dev logs`) |
| Build site | `npm run build` |
| Preview build | `npx astro preview --host 127.0.0.1 --port 4322` |
| Unit tests | `npm run test:unit` |
| Browser flows (every page at 390/768/1024/1440) | `FLOWS_BASE=http://127.0.0.1:4322 npm run test:flows [-- home,offer,nav,pages]` |
| Screenshots of every page at 4 widths | `node tools/screenshots.mjs <base> <out-dir>` |
| Release-guard build | `PUBLIC_RELEASE=true npm run build` (fails while any offer item is unapproved) |
| Typecheck | `npx tsc --noEmit` |

Flows run Playwright on the installed Google Chrome (no browser download). `tests/lp-flows.js` is a separate landing-page check run through the Playwright MCP.

## Architecture Overview

**Astro** site with React (the 3D hero) and Tailwind. Brand tokens live in `src/styles/tokens.css`; offer, prices and contact details in `src/config/offer.ts`.

### Website — `src/pages/`, `src/layouts/`, `src/components/`
- **Pages:** home (cinematic: title sequence, R3F 3D hero, four chapters), website-design-minnesota, free-website-audit, content-packages, plumbers, roofers, auto-repair, contractors, pricing, how-it-works, about, faq, contact, privacy, 404.
- **Three services:** websites, free website audits, content packages. The answering service and booking product were retired; their old URLs redirect to `/website-design-minnesota/`.
- **Home components:** `src/components/home/` (HomeHero, HeroScene.tsx, ChWebsites, ChAudits, ChContent, ChCities, ChapterWipe).
- **Site components:** `src/components/site/` (PageHero, Section, TradePage, Process, AuditCta, FaqList, …). `SiteLayout.astro` has the sticky header, phone call bar and footer.
- **Fallbacks:** reduced motion skips the title sequence and shows every chapter still; no WebGL shows `/hero/layers-still.webp`.

### Landing pages — `src/pages/lp/`
`/lp/trades`, `/lp/trades-quick`, `/lp/plumbers`, `/lp/roofers`, `/lp/auto-repair` (noindex, not in sitemap), built on `src/components/lp/LandingPage.astro`.

### Key directories
- `src/config/` — offer.ts (prices, terms, contact; `approved` flags drive the release guard), site.ts, schema.ts
- `tests/` — `unit/*.test.ts`, `site-flows.js` + `run-flows.mjs`, `lp-flows.js`
- `tools/` — `screenshots.mjs`
- `docs/` — MASTER.md (status board), RULES.md, PLAN.md, `reports/` (Lighthouse/QA)
- `.impeccable/` (git-excluded) — design review captures

## Hard rules

1. **Contact details:** the phone (612) 555-0100 is fictional and the email is unapproved (shows a PLACEHOLDER tag). Real ones come from Tyler (gates AL-22/AL-23). The release-guard build fails until they are replaced.
2. **Brand:** Ink #0B0B0F, Paper #F4F1EA, Signal #FF5A1F; Satoshi display / General Sans text. Never orange text on light backgrounds. Guide: `~/Desktop/accelera/01-COMPANY/brand-kit/BRAND.md`. Client demo builds must not reuse these hexes (`02-WEBSITE/tools/check-palette.mjs`).
3. **No doorway pages:** no cookie-cutter city or city×trade pages.
4. **No invented proof:** no fake reviews, clients, logos or figures; samples are labelled SAMPLE. Every stat needs a primary source.
5. **3D is home page and `/examples/` demos only.** Demos boot their three.js scene through `src/scripts/demo-3d.ts` (poster first, scene after load). Other pages and landing pages use the static hero.
6. **Privacy page** describes only what the site actually does today.

## Quality bar (Task 12, 2026-12-01)
Flows 494/494, unit 11/11, Lighthouse mobile: home 99/100, audit 94/100, content 100/100 (performance/accessibility). Keep it there: run unit + flows before any push to `main`.

## Important external files
- `~/Desktop/accelera/site/docs/MASTER.md` — status board, current facts, Waiting on Tyler (also linked as `00-START-HERE/MASTER.md`)
- `~/accelera-sync.md` — cross-session log (append-only)
- `~/Desktop/accelera/site/docs/RULES.md` — hard rules and update protocol
- `~/Desktop/accelera/02-WEBSITE/specs/` — cinematic homepage and brand/website engine specs
- `~/Desktop/accelera/01-COMPANY/8-lead-pipeline/FIRST-SALE-BOARD.md` — first-sale plan
