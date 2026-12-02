// End-to-end check of the exported campus. Usage:
//   (cd out && python3 -m http.server 4173) & node scripts/e2e.cjs <screenshot-dir>
// Uses the Playwright that is installed globally (NODE_PATH=$(npm root -g)).
const { chromium, devices } = require('playwright');
const S = process.argv[2];
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // generous timeouts: on a software (CPU) renderer the full world renders slowly
  page.setDefaultTimeout(180000);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto((process.env.CAMPUS_URL || 'http://localhost:4173/?x=1') + '&debug', { waitUntil: 'load' });
  await page.waitForSelector('nav[aria-label="מעבר מהיר בין בניינים"]', { timeout: 180000 });
  // let the first frames compile their shaders (minutes on a CPU renderer) before interacting
  await page.waitForTimeout(90000);
  // hover a dock item -> 3D sign expands
  await page.hover('button[aria-label="טוטו חכם"]');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: S + '/a-campus-hover.png' });
  // dock -> building
  await page.click('button[aria-label="טוטו חכם"]');
  await page.waitForTimeout(3500);
  check((await page.evaluate(() => location.hash)) === '#/toto', 'dock navigates to building (hash)');
  check(await page.isVisible('aside[aria-label="בניין טוטו חכם"]'), 'building panel visible');
  await page.screenshot({ path: S + '/b-building.png' });
  // building panel -> room
  await page.click('aside[aria-label="בניין טוטו חכם"] >> text=דיוק ולמידה');
  await page.waitForTimeout(3500);
  check((await page.evaluate(() => location.hash)) === '#/toto/learning', 'room selected (hash)');
  await page.waitForSelector('text=ניחוש בודד צודק', { timeout: 60000 });
  check(true, 'live metrics rendered');
  await page.screenshot({ path: S + '/c-room.png' });
  // breadcrumb back to building, then browser back
  await page.click('nav[aria-label="מיקום בקמפוס"] >> text=טוטו חכם');
  await page.waitForTimeout(800);
  check((await page.evaluate(() => location.hash)) === '#/toto', 'breadcrumb back to building');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  check((await page.evaluate(() => location.hash)) === '', 'Esc back to campus');
  await page.goBack();
  await page.waitForTimeout(800);
  check((await page.evaluate(() => location.hash)) === '#/toto', 'browser back restores building');
  // search
  await page.keyboard.press('Control+k');
  await page.fill('[cmdk-input]', 'סריקה');
  await page.waitForTimeout(400);
  await page.screenshot({ path: S + '/d-search.png' });
  await page.click('[cmdk-item]:has-text("סריקה חיה · ")');
  await page.waitForTimeout(3500);
  check((await page.evaluate(() => location.hash)) === '#/netplan/live-scan', 'search finds room across campus');
  // embed modal
  await page.evaluate(() => { location.hash = '#/neon-front/portal'; });
  await page.waitForTimeout(3500);
  await page.click('text=שחק עכשיו');
  await page.waitForTimeout(1500);
  check(await page.isVisible('iframe[title*="חזית הניאון"]'), 'embed modal opens iframe');
  await page.screenshot({ path: S + '/e-embed.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  check(!(await page.isVisible('iframe')), 'Esc closes embed only');
  check((await page.evaluate(() => location.hash)) === '#/neon-front/portal', 'room kept after closing embed');
  // 3D click on a building in the canvas (centre tower) from campus view
  await page.evaluate(() => { location.hash = ''; });
  // clicks are ignored while the camera is flying; on a CPU renderer the flight needs far longer
  await page.waitForTimeout(20000);
  // project SPIDER HQ's pavilion (world origin, ~10 m up) to the screen and click it
  const pt = await page.evaluate(() => {
    const c = window.__camera;
    const v = c.position.clone().set(0, 10, 0).project(c);
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  });
  await page.mouse.click(pt[0], pt[1]);
  await page.waitForTimeout(3500);
  const h = await page.evaluate(() => location.hash);
  check(h === '#/spider' || (await page.isVisible('text=בדרך ל')) || (await page.isVisible('aside[aria-label^="קומה"]')), '3D click on SPIDER HQ enters SPIDER or a floor');
  await page.screenshot({ path: S + '/f-spider.png' });
  // rough fps (software renderer: indication only)
  const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r(Math.round(n / 3)); }; requestAnimationFrame(f); }));
  console.log('fps (swiftshader, CPU rendering):', fps);
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  // mobile
  const ctx = await browser.newContext({ ...devices['iPhone 14'] });
  const m = await ctx.newPage();
  m.setDefaultTimeout(180000);
  await m.goto((process.env.CAMPUS_URL || 'http://localhost:4173/') + '#/toto/learning', { waitUntil: 'load' });
  await m.waitForTimeout(9000);
  await m.screenshot({ path: S + '/g-mobile-room.png' });
  await m.goto((process.env.CAMPUS_URL || 'http://localhost:4173/'), { waitUntil: 'load' });
  await m.waitForTimeout(8000);
  await m.screenshot({ path: S + '/h-mobile-campus.png' });
  await browser.close();
})();
