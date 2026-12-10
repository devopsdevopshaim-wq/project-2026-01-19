// End-to-end check of the "מצב מערכות" board and the honest status checks.
// The campus is served as if it were on GitHub Pages (same origin as most sites), so the
// real-status-code path runs: one site answers 404 and must show as a fault, never as working.
// Usage (from campus/):
//   BASE_PATH=/project-2026-01-19/3d npm run build && node scripts/e2e-health.cjs <screenshot-dir>
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const S = process.argv[2] || '.';
const OUT = path.join(__dirname, '..', 'out');
const ORIGIN = 'https://devopsdevopshaim-wq.github.io';
const BASE = '/project-2026-01-19/3d';
const BROKEN = '/devops-hub/netplan/'; // served as 404 in this test
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.exr': 'application/octet-stream', '.txt': 'text/plain' };
const check = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  if (!c) process.exitCode = 1;
};

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const requests = { inflight: 0, max: 0 };
  // every request to the GitHub Pages host is answered locally
  await ctx.route(`${ORIGIN}/**`, async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.startsWith(BASE)) {
      let p = path.join(OUT, decodeURIComponent(u.pathname.slice(BASE.length)));
      if (p.endsWith('/')) p = path.join(p, 'index.html');
      if (!fs.existsSync(p)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, body: fs.readFileSync(p), headers: { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' } });
    }
    // a "site" on the same host: count parallel checks, slow them a bit so the limit is visible
    requests.inflight++;
    requests.max = Math.max(requests.max, requests.inflight);
    await new Promise((r) => setTimeout(r, 300));
    requests.inflight--;
    if (u.pathname.startsWith(BROKEN)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, body: '<!doctype html><title>ok</title>', headers: { 'content-type': 'text/html' } });
  });
  // other hosts: no network in the test, so they come back as "not reachable"
  await ctx.route(/^https:\/\/(?!devopsdevopshaim-wq\.github\.io)/, (route) => route.abort());

  const page = await ctx.newPage();
  page.setDefaultTimeout(180000);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));

  // deep link straight to the board
  await page.goto(`${ORIGIN}${BASE}/#/health`, { waitUntil: 'load' });
  const dialog = page.getByRole('dialog', { name: 'מצב מערכות' });
  await dialog.waitFor();
  check(true, '#/health opens the board');

  // wait until no row is still being checked
  await page.waitForFunction(() => !document.querySelector('[role="dialog"] [role="status"]')?.textContent?.includes('בבדיקה'), null, { timeout: 420000 }); // 65 sites, 6 at a time: slow runners need minutes
  const total = Number(await dialog.locator('[aria-pressed]').first().locator('span').first().textContent());
  const sum = await dialog.locator('[data-group]').evaluateAll((els) => els.reduce((n, e) => n + Number(e.querySelector('span')?.textContent || 0), 0));
  const rows = await dialog.locator('ul[aria-label="רשימת האתרים"] > li').count();
  check(total > 60 && sum === total && rows === total, `counters sum to the row count (${sum} = ${total} = ${rows})`);
  check(requests.max > 0 && requests.max <= 6, `at most 6 checks in flight (max seen ${requests.max})`);

  // the broken site: a real 404 must be a fault, not "working"
  const netplan = dialog.locator('li', { hasText: 'נט פלאן' }).first();
  const netplanText = await netplan.getAttribute('aria-label');
  check(/: תקלה · 404/.test(netplanText || ''), `404 site shows as fault: "${netplanText}"`);
  const spider = await dialog.locator('li', { hasText: 'SPIDER' }).first().getAttribute('aria-label');
  check(/תקין · \d+ms/.test(spider || ''), `same-host 200 site shows "תקין" with ms: "${spider}"`);

  // faults filter
  await dialog.locator('[data-group="fault"]').click();
  const faultRows = await dialog.locator('ul[aria-label="רשימת האתרים"] > li').allTextContents();
  check(faultRows.length > 0 && faultRows.every((t) => t.includes('תקלה')), `fault filter shows only faults (${faultRows.length})`);
  await page.screenshot({ path: path.join(S, 'health-faults.png') });
  await dialog.locator('[data-group="fault"]').click();

  // text search
  await dialog.getByRole('textbox', { name: 'חיפוש אתר' }).fill('טוטו');
  const found = await dialog.locator('ul[aria-label="רשימת האתרים"] > li').allTextContents();
  check(found.length >= 1 && found.every((t) => t.includes('טוטו')), `search narrows the list (${found.length})`);
  await dialog.getByRole('textbox', { name: 'חיפוש אתר' }).fill('');
  await page.screenshot({ path: path.join(S, 'health-board.png') });

  // "go to" closes the board and lands in the building
  await dialog.getByRole('button', { name: 'עבור אל טוטו חכם, בניין במתחם' }).click();
  await page.waitForTimeout(1500);
  check(!(await dialog.isVisible()), 'board closes on "go to"');
  check((await page.evaluate(() => location.hash)) === '#/toto', `"go to" navigates to the building (${await page.evaluate(() => location.hash)})`);

  // the building panel now shows the same honest state
  await page.waitForSelector('aside[aria-label="בניין טוטו חכם"]');
  check(await page.isVisible('aside[aria-label="בניין טוטו חכם"] >> text=תקין'), 'building panel uses the same status');

  // Esc closes the board and clears #/health
  await page.keyboard.press('Control+k');
  await page.locator('[cmdk-input]').waitFor();
  await page.fill('[cmdk-input]', 'מצב מערכות');
  // slow runners: press Enter only once the matching result is listed and selected
  await page.locator('[cmdk-item][data-selected="true"]', { hasText: 'מצב מערכות' }).first().waitFor();
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  check((await page.evaluate(() => location.hash)) === '#/health', 'Ctrl+K opens the board');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  check(!(await dialog.isVisible()), 'Esc closes the board');
  check((await page.evaluate(() => location.hash)) === '#/toto', `closing restores the place (${await page.evaluate(() => location.hash)})`);

  // top bar button + problem badge
  const btn = page.getByRole('button', { name: /^מצב מערכות/ }).first();
  check(/תקלה או לא זמינים/.test((await btn.getAttribute('aria-label')) || ''), 'top bar shows the problem count');
  await btn.click();
  await dialog.waitFor();
  check(true, 'top bar button opens the board');

  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
