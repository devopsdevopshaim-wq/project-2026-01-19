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

/** When the page itself can't be shot, the site's own share picture (og:image) stands in. */
async function previewImage(page, file) {
  try {
    const src = await page.evaluate(() => document.querySelector('meta[property="og:image"],meta[name="twitter:image"]')?.content || '');
    if (!src) return false;
    const r = await page.context().request.get(new URL(src, page.url()).href, { timeout: 20000 });
    if (!r.ok()) return false;
    const img = await page.context().newPage();
    await img.setContent(`<body style="margin:0;background:#0b1020"><img src="data:${r.headers()['content-type'] || 'image/png'};base64,${(await r.body()).toString('base64')}" style="width:1280px;height:800px;object-fit:cover"></body>`);
    await img.waitForTimeout(500);
    await img.screenshot({ path: path.join(outDir, file), type: 'jpeg', quality: 72 });
    await img.close();
    console.log(`  ${page.url()}: used its og:image`);
    return true;
  } catch {
    return false;
  }
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 0.5, locale: 'he-IL', colorScheme: 'dark' });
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
      // free Render services answer 502/503 while they wake up: try again, up to three times
      for (let attempt = 0; attempt < (sleepy(url) ? 3 : 2) && !ok; attempt++) {
        try {
          const r = await page.goto(url, { waitUntil: 'load', timeout: sleepy(url) ? 120000 : 45000 });
          await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
          await page.waitForTimeout(sleepy(url) ? 6000 : 2500); // fonts, entrance animations
          const st = r ? r.status() : 0;
          if (st && st < 400) {
            await page.screenshot({ path: path.join(outDir, file), type: 'jpeg', quality: 72 });
            ok = true;
          } else {
            console.log(`  ${url}: HTTP ${st} (try ${attempt + 1})`);
            if (!ok && st) ok = await previewImage(page, file);
            if (!ok) await page.waitForTimeout(20000);
          }
        } catch (e) {
          console.log(`  ${url}: ${String(e.message || e).split('\n')[0]} (try ${attempt + 1})`);
        }
      }
      await page.close();
      // a site that refuses automated browsers can get a screenshot by hand: campus/public/shots-manual/<key>.jpg
      const manual = keys.map((k) => path.join(__dirname, '..', 'public', 'shots-manual', `${k.replace(/[^a-z0-9-]/gi, '_')}.jpg`)).find((f) => fs.existsSync(f));
      if (!ok && manual) {
        fs.copyFileSync(manual, path.join(outDir, file));
        ok = true;
        console.log(`  ${url}: used the hand-made screenshot`);
      }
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
