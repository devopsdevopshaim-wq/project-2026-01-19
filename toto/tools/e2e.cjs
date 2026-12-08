// End-to-end check of Toto Smart (spec: specs/002-toto-honest-numbers).
// The site is served as if it were on GitHub Pages, so the production data path runs:
// data comes from the "toto-data" branch on raw.githubusercontent.com (answered here from
// toto/data/), every other host is blocked and recorded.
// Usage (from the repository root):  node toto/tools/e2e.cjs [screenshot-dir]
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const SHOTS = process.argv[2] || '.';
const ROOT = path.join(__dirname, '..', '..');
const DATA = path.join(ROOT, 'toto', 'data');
const ORIGIN = 'https://devopsdevopshaim-wq.github.io';
const SITE = `${ORIGIN}/project-2026-01-19/toto/`;
const RAW = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/toto-data/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

const nowIL = (offsetH = 0) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(Date.now() - offsetH * 3600000));

/** Opens the site with a given data mode: 'fresh' | 'stale' | 'down' (data server fails). */
async function open(browser, mode, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport, locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
  const foreign = [];
  await ctx.route(`${ORIGIN}/**`, (route) => {
    const u = new URL(route.request().url());
    let p = path.join(ROOT, decodeURIComponent(u.pathname.replace(/^\/project-2026-01-19\//, '')));
    if (p.endsWith(path.sep) || p.endsWith('/')) p = path.join(p, 'index.html');
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, body: fs.readFileSync(p), headers: { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' } });
  });
  await ctx.route(`${RAW}**`, (route) => {
    if (mode === 'down') return route.fulfill({ status: 503, body: 'down' });
    const rel = decodeURIComponent(route.request().url().slice(RAW.length).split('?')[0]).replace(/^data\//, '');
    const p = path.join(DATA, rel);
    if (!p.startsWith(DATA) || !fs.existsSync(p)) return route.fulfill({ status: 404, body: 'not found' });
    let body = fs.readFileSync(p);
    if (rel === 'model.json') {
      const j = JSON.parse(body);
      j.updatedAt = nowIL(mode === 'stale' ? 30 : 1); // fresh: 1 hour ago, stale: 30 hours ago
      body = JSON.stringify(j);
    }
    return route.fulfill({ status: 200, body, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  });
  await ctx.route(/^https?:\/\/(?!devopsdevopshaim-wq\.github\.io|raw\.githubusercontent\.com)/, (route) => { foreign.push(new URL(route.request().url()).host); return route.abort(); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(SITE, { waitUntil: 'load' });
  await page.waitForFunction(() => !/טוען/.test(document.querySelector('#status')?.textContent || 'טוען'));
  await page.waitForSelector('#view-home .hero-kpis');
  return { ctx, page, errs, foreign };
}

(async () => {
  const browser = await chromium.launch();

  // ---- fresh data ----
  {
    const { ctx, page, errs, foreign } = await open(browser, 'fresh');
    const kpis = await page.locator('#view-home .hero-kpi').allTextContents();
    check(/פגיעה אמיתית/.test(kpis[0] || ''), `first hero number is the real record: "${kpis[0]}"`);
    check(/\d+%/.test(kpis[0]) ? /\d+ משחקים, ניחוש נעול לפני המשחק/.test(kpis[0]) : /הספירה התחילה/.test(kpis[0]), 'real record states its sample size (or that counting started)');
    check(kpis.some((k) => /בדיקה לאחור/.test(k)), 'backtest number is labelled "בדיקה לאחור"');
    check(!kpis.some((k) => /פגיעה בניחוש בודד העונה/.test(k)), 'old misleading label is gone');
    const status = await page.textContent('#status');
    check(!/⚠/.test(status), `fresh data: no warning ("${status}")`);

    // fonts: shipped with the site, nothing from a font CDN
    await page.evaluate(() => document.fonts.ready);
    const fontsOk = await page.evaluate(() => document.fonts.check('700 20px Rubik', 'אב') && document.fonts.check('400 15px Heebo', 'אב'));
    check(fontsOk, 'Rubik and Heebo load from the site itself');
    check(!foreign.some((h) => /fonts\.(googleapis|gstatic)\.com/.test(h)), `no request to a font CDN (other hosts: ${[...new Set(foreign)].join(', ') || 'none'})`);
    await page.screenshot({ path: path.join(SHOTS, 'toto-home.png') });

    // every main view renders without errors
    for (const v of ['form', 'week', 'track', 'tables', 'info', 'basket']) {
      await page.evaluate((h) => { location.hash = h; }, v);
      await page.waitForFunction((h) => { const el = document.getElementById('view-' + h); return el && !el.hidden && el.textContent.trim().length > 20; }, v);
    }
    check(true, 'all main views render');

    // game sheet: keyboard reachable, named, focus kept inside, Esc returns focus
    await page.evaluate(() => { location.hash = 'week'; });
    const row = page.locator('#view-week [data-match]').first();
    await row.waitFor();
    check((await row.getAttribute('tabindex')) === '0' && (await row.getAttribute('role')) === 'button', 'game rows are keyboard focusable buttons');
    await row.focus();
    await page.keyboard.press('Enter');
    const sheet = page.locator('#sheet');
    await sheet.waitFor({ state: 'visible' });
    const name = await page.evaluate(() => { const s = document.getElementById('sheet'); const id = s.getAttribute('aria-labelledby'); return id ? document.getElementById(id)?.textContent.trim() : s.getAttribute('aria-label'); });
    check(!!name && name !== 'פרטים', `sheet has an accessible name ("${name}")`);
    check(await page.evaluate(() => document.getElementById('sheet').contains(document.activeElement)), 'focus moves into the sheet');
    for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
    check(await page.evaluate(() => document.getElementById('sheet').contains(document.activeElement)), 'Tab stays inside the sheet');
    await page.keyboard.press('Shift+Tab');
    check(await page.evaluate(() => document.getElementById('sheet').contains(document.activeElement)), 'Shift+Tab stays inside the sheet');
    await page.screenshot({ path: path.join(SHOTS, 'toto-sheet.png') });
    await page.keyboard.press('Escape');
    check(await sheet.isHidden(), 'Esc closes the sheet');
    check(await page.evaluate(() => document.activeElement?.matches('[data-match]')), 'focus returns to the game row');

    check(errs.length === 0, 'no page errors (fresh) ' + errs.join(' | '));
    await ctx.close();
  }

  // ---- stale data: the automatic update missed ----
  {
    const { ctx, page, errs } = await open(browser, 'stale');
    const status = await page.textContent('#status');
    check(/⚠ הנתונים לא עודכנו 30 שעות/.test(status), `stale data is announced ("${status}")`);
    check(await page.evaluate(() => document.getElementById('status').classList.contains('warn')), 'stale status uses the warning style');
    check(errs.length === 0, 'no page errors (stale) ' + errs.join(' | '));
    await ctx.close();
  }

  // ---- data server down: bundled copy, said out loud ----
  {
    const { ctx, page, errs } = await open(browser, 'down', { width: 390, height: 844 });
    const status = await page.textContent('#status');
    check(/מוצג עותק שמור/.test(status), `fallback to the bundled copy is announced ("${status}")`);
    check((await page.locator('#view-home .hero-kpi').count()) === 4, 'home still renders from the bundled copy');
    await page.screenshot({ path: path.join(SHOTS, 'toto-mobile-fallback.png') });
    check(errs.length === 0, 'no page errors (down) ' + errs.join(' | '));
    await ctx.close();
  }

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
