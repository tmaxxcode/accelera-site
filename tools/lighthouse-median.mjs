// Lighthouse, mobile defaults, median of N runs per page. Usage: node tools/lighthouse-median.mjs <base> <path...> [--runs 3]
// Uses the installed Google Chrome. Prints performance, accessibility, LCP, CLS, TBT per run and the median.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const runs = args.includes('--runs') ? Number(args[args.indexOf('--runs') + 1]) : 3;
const [base, ...paths] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--runs');
const dir = mkdtempSync(join(tmpdir(), 'lh-'));
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
let failed = false;
for (const path of paths) {
  const rows = [];
  for (let i = 0; i < runs; i++) {
    const out = join(dir, `r${i}.json`);
    execFileSync('node_modules/.bin/lighthouse', [base + path, '--quiet', '--chrome-flags=--headless=new', '--only-categories=performance,accessibility', '--output=json', `--output-path=${out}`], {
      env: { ...process.env, CHROME_PATH: chrome },
      stdio: 'ignore',
    });
    const r = JSON.parse(readFileSync(out, 'utf8'));
    const a = r.audits;
    rows.push({
      perf: Math.round(r.categories.performance.score * 100),
      a11y: Math.round(r.categories.accessibility.score * 100),
      lcp: a['largest-contentful-paint'].numericValue / 1000,
      cls: a['cumulative-layout-shift'].numericValue,
      tbt: a['total-blocking-time'].numericValue,
      lcpEl: a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.snippet?.slice(0, 80),
      fails: Object.values(a).filter((x) => x.score === 0 && r.categories.accessibility.auditRefs.some((ref) => ref.id === x.id)).map((x) => x.id),
    });
  }
  const m = { perf: median(rows.map((r) => r.perf)), a11y: median(rows.map((r) => r.a11y)), lcp: median(rows.map((r) => r.lcp)), cls: median(rows.map((r) => r.cls)), tbt: median(rows.map((r) => r.tbt)) };
  const pass = m.perf >= 90 && m.a11y >= 95 && m.lcp < 2.5 && m.cls < 0.1;
  if (!pass) failed = true;
  console.log(`${path}  ${pass ? 'PASS' : 'FAIL'}  median perf ${m.perf} a11y ${m.a11y} LCP ${m.lcp.toFixed(2)}s CLS ${m.cls.toFixed(3)} TBT ${Math.round(m.tbt)}ms`);
  rows.forEach((r, i) => console.log(`  run ${i + 1}: perf ${r.perf} a11y ${r.a11y} LCP ${r.lcp.toFixed(2)}s CLS ${r.cls.toFixed(3)} TBT ${Math.round(r.tbt)}ms  LCP element: ${r.lcpEl}${r.fails.length ? '  a11y fails: ' + r.fails.join(',') : ''}`));
}
process.exit(failed ? 1 : 0);
