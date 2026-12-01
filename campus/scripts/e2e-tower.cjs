// SPIDER tower checks. Usage: (cd out && python3 -m http.server 4173) & node scripts/e2e-tower.cjs
// Uses the Playwright that is installed globally (NODE_PATH=$(npm root -g)).
const { chromium } = require('playwright');
const URL = process.env.CAMPUS_URL || 'http://localhost:4173/?quality=low';
const check = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(240000);
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForSelector('nav[aria-label="מעבר מהיר בין בניינים"]');
  await p.waitForTimeout(5000);
  await p.click('button[aria-label="קומות המגדל"]');
  check(await p.isVisible('aside[aria-label="מדריך קומות מגדל SPIDER"]'), 'floor directory opens');
  await p.fill('input[aria-label="חיפוש קומה"]', 'טוטו');
  await p.click('aside[aria-label="מדריך קומות מגדל SPIDER"] button:has-text("טוטו חכם")');
  await p.waitForTimeout(3000);
  check(await p.isVisible('text=בדרך לקומה'), 'picking a floor starts a visit (banner)');
  check(await p.isVisible('aside[aria-label^="קומה"] >> text=כניסה לאתר'), 'the floor panel with "enter site" opens immediately');
  await p.click('button:has-text("דלג")');
  await p.waitForSelector('iframe[title*="טוטו חכם"]');
  check(true, 'skip opens the site');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(3000);
  check(!(await p.isVisible('iframe')) && (await p.isVisible('aside[aria-label^="קומה"]')), 'Esc closes the site, the floor panel stays');
  // a second visit (regression: visit ids must never repeat)
  await p.evaluate(() => { location.hash = '#/floor/legal-hub'; });
  await p.waitForTimeout(5000);
  check(await p.isVisible('text=בדרך לקומה'), 'deep link #/floor/<id> starts a second visit');
  await p.click('button:has-text("דלג")');
  await p.waitForSelector('iframe[title*="מצפן משפטי"]', { timeout: 120000 });
  check(true, 'second visit opens its site');
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close();
})();
