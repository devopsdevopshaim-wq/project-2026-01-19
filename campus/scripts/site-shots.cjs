/**
 * A screenshot of every site, for the campus gallery: each page at 1280×800, saved as a 640×400
 * JPEG (shots/<key>.jpg, ':' → '_'). Sites that share an address are shot once. A site that
 * fails this time keeps its previous screenshot (the output folder starts as the last published
 * copy). Also, for the rooms of the sites neighbourhood (/3d/villas/), the page one and two
 * screens further down (when it is that long) and the page on a phone (390×844):
 * shots/<key>.s1.jpg, .s2.jpg, .m.jpg.
 * Writes shots.json: { updated, shots: { key: { file, at, ok, more: { s1, s2, m } } } }.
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

/**
 * Scrolls the page (or, when the page itself does not scroll, its biggest scrolling box) to
 * `screens` viewports down. Returns false when it is not that long.
 */
async function scrollDown(page, screens) {
  return page.evaluate((k) => {
    const h = innerHeight;
    const root = document.scrollingElement || document.documentElement;
    let box = root.scrollHeight > h * (k + 0.35) ? root : null;
    if (!box) {
      let best = 0;
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        if (!/(auto|scroll)/.test(cs.overflowY) || el.scrollHeight < el.clientHeight * (k + 0.35)) continue;
        const area = el.clientWidth * el.clientHeight;
        if (area > best && el.clientHeight > h * 0.5) {
          best = area;
          box = el;
        }
      }
    }
    if (!box) return false;
    box.scrollTo({ top: (box === root ? h : box.clientHeight) * k * 0.92, behavior: 'instant' });
    return true;
  }, screens);
}

/** The extra pictures of one site; keeps what it can. */
async function moreShots(page, phone, url, base) {
  const more = {};
  for (const k of [1, 2]) {
    try {
      if (!(await scrollDown(page, k))) break;
      await page.waitForTimeout(1500); // lazy images, reveal-on-scroll animations
      await page.screenshot({ path: path.join(outDir, `${base}.s${k}.jpg`), type: 'jpeg', quality: 70 });
      more[`s${k}`] = `${base}.s${k}.jpg`;
    } catch {
      break;
    }
  }
  try {
    const r = await phone.goto(url, { waitUntil: 'load', timeout: sleepy(url) ? 90000 : 40000 });
    await phone.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    await phone.waitForTimeout(2000);
    if (r && r.status() < 400) {
      await phone.screenshot({ path: path.join(outDir, `${base}.m.jpg`), type: 'jpeg', quality: 70 });
      more.m = `${base}.m.jpg`;
    }
  } catch (e) {
    console.log(`  ${url}: phone: ${String(e.message || e).split('\n')[0]}`);
  }
  return more;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 0.5, locale: 'he-IL', colorScheme: 'dark' });
  // a phone: 390×844, saved at half size like the rest
  const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 0.75, isMobile: true, hasTouch: true, locale: 'he-IL', colorScheme: 'dark' });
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
      let real = false; // the page itself, not a stand-in picture
      // free Render services answer 502/503 while they wake up: try again, up to three times
      for (let attempt = 0; attempt < (sleepy(url) ? 3 : 2) && !ok; attempt++) {
        try {
          const r = await page.goto(url, { waitUntil: 'load', timeout: sleepy(url) ? 120000 : 45000 });
          await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
          await page.waitForTimeout(sleepy(url) ? 6000 : 2500); // fonts, entrance animations
          const st = r ? r.status() : 0;
          if (st && st < 400) {
            await page.screenshot({ path: path.join(outDir, file), type: 'jpeg', quality: 72 });
            ok = real = true;
          } else {
            console.log(`  ${url}: HTTP ${st} (try ${attempt + 1})`);
            if (!ok && st) ok = await previewImage(page, file);
            if (!ok) await page.waitForTimeout(20000);
          }
        } catch (e) {
          console.log(`  ${url}: ${String(e.message || e).split('\n')[0]} (try ${attempt + 1})`);
        }
      }
      let more = {};
      if (real) {
        const phone = await phoneCtx.newPage();
        more = await moreShots(page, phone, url, file.replace(/\.jpg$/, ''));
        await phone.close();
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
        // a picture that could not be taken this time keeps last time's
        const kept = Object.fromEntries(Object.entries(old[k]?.more || {}).filter(([, f]) => fs.existsSync(path.join(outDir, f))));
        if (ok) shots[k] = { file, at, ok: true, more: { ...kept, ...more } };
        else if (old[k] && fs.existsSync(path.join(outDir, old[k].file))) shots[k] = { ...old[k], more: kept, ok: false };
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
