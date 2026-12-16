/**
 * A screenshot of every site, for the campus gallery: each page at 1280×800, saved as a 640×400
 * JPEG (shots/<key>.jpg, ':' → '_'). Sites that share an address are shot once. A site that
 * fails this time keeps its previous screenshot (the output folder starts as the last published
 * copy). Writes shots.json: { updated, shots: { key: { file, at, ok } } }.
 * Run by .github/workflows/site-shots.yml into the 'site-shots' branch.
 * Usage: node scripts/site-shots.cjs sites.json out-dir
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [, , listFile, outDir] = process.argv;
const sites = JSON.parse(fs.readFileSync(listFile, 'utf8'));
fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });
const manifestFile = path.join(outDir, 'shots.json');
const old = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')).shots || {} : {};
const fileOf = (key) => `shots/${key.replace(/[^a-z0-9-]/gi, '_')}.jpg`;
const sleepy = (u) => /\.onrender\.com$/.test(new URL(u).hostname);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 0.5, locale: 'he-IL', colorScheme: 'dark', userAgent: undefined });
  const byUrl = new Map();
  for (const s of sites) {
    if (!byUrl.has(s.url)) byUrl.set(s.url, []);
    byUrl.get(s.url).push(s.key);
  }
  const jobs = [...byUrl.entries()];
  const shots = {};
  let i = 0;
  async function worker() {
    while (i < jobs.length) {
      const [url, keys] = jobs[i++];
      const page = await ctx.newPage();
      const file = fileOf(keys[0]);
      let ok = false;
      try {
        // free Render services wake up slowly: give them a minute and a half
        const r = await page.goto(url, { waitUntil: 'load', timeout: sleepy(url) ? 90000 : 40000 });
        await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
        await page.waitForTimeout(2500); // fonts, entrance animations
        if (r && r.status() < 400) {
          await page.screenshot({ path: path.join(outDir, file), type: 'jpeg', quality: 72 });
          ok = true;
        }
      } catch (e) {
        console.log(`  ${url}: ${String(e.message || e).split('\n')[0]}`);
      }
      await page.close();
      const at = new Date().toISOString();
      for (const k of keys) {
        if (ok) shots[k] = { file, at, ok: true };
        else if (old[k] && fs.existsSync(path.join(outDir, old[k].file))) shots[k] = { ...old[k], ok: false };
      }
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${keys.join(',')} ${url}`);
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
  fs.writeFileSync(manifestFile, JSON.stringify({ updated: new Date().toISOString(), shots }, null, 1));
  const n = Object.values(shots).filter((s) => s.ok).length;
  console.log(`${n}/${sites.length} sites shot now, ${Object.keys(shots).length} with a screenshot`);
})();
