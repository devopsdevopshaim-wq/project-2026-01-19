/**
 * Which site links to which: fetches every campus site (the 8 campus buildings and every tower
 * floor), reads its page and records each link that leads to another of the sites, plus the
 * page's own title and description. Run by .github/workflows/site-links.yml (weekly) into the
 * 'links-data' branch; the real-city view draws these links and Jarvis uses them.
 * Keys match src/real/sites.ts: b:<building id>, f:<floor id>.
 * Usage: esbuild scripts/site-links.ts --bundle --platform=node --loader:.json=json --outfile=x.cjs && node x.cjs out.json
 */
import { writeFileSync } from "node:fs";
import { buildings } from "../src/data/campusData";
import { floors } from "../src/data/floors";

const sites = [
  ...buildings.map((b) => ({ key: `b:${b.id}`, url: b.url })),
  ...floors.map((f) => ({ key: `f:${f.id}`, url: f.url })),
].filter((s) => s.url);

const norm = (u: string) => {
  const x = new URL(u);
  x.hash = "";
  x.search = "";
  let p = x.pathname.replace(/\/index\.html?$/, "/");
  if (!p.endsWith("/") && !/\.[a-z0-9]+$/i.test(p)) p += "/";
  return `${x.host}${p}`;
};
const siteUrls = sites.map((s) => ({ ...s, n: norm(s.url) }));
// a site whose address is the start of another site's address (a hub page) only matches exactly
const hub = new Set(
  siteUrls
    .filter((s) =>
      siteUrls.some((o) => o !== s && o.n.startsWith(s.n) && o.n !== s.n),
    )
    .map((s) => s.key),
);

function siteOf(link: string) {
  let n: string;
  try {
    n = norm(link);
  } catch {
    return null;
  }
  let best: (typeof siteUrls)[number] | null = null;
  for (const s of siteUrls) {
    const ok = hub.has(s.key) ? n === s.n : n.startsWith(s.n);
    if (ok && (!best || s.n.length > best.n.length)) best = s;
  }
  return best;
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

async function get(url: string) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, {
      signal: ctl.signal,
      redirect: "follow",
      headers: { "User-Agent": "campus-link-map/1.0" },
    });
    return { status: r.status, html: r.ok ? await r.text() : "" };
  } catch {
    return { status: 0, html: "" };
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  const pages: Record<
    string,
    { title?: string; desc?: string; status: number }
  > = {};
  const edges = new Set<string>();
  const seen = new Map<string, { status: number; html: string }>();
  for (const s of siteUrls) {
    const res = seen.get(s.n) ?? (await get(s.url));
    seen.set(s.n, res);
    const html = res.html;
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const desc =
      html.match(
        /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i,
      )?.[1] ??
      html.match(
        /<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i,
      )?.[1];
    pages[s.key] = {
      status: res.status,
      ...(title ? { title: decode(title).slice(0, 140) } : {}),
      ...(desc ? { desc: decode(desc).slice(0, 280) } : {}),
    };
    // links in href/src attributes and absolute addresses written anywhere in the page (menus built in JS)
    const found = new Set<string>();
    for (const m of html.matchAll(
      /(?:href|src)\s*=\s*["']([^"'#][^"']*)["']/gi,
    ))
      found.add(m[1]);
    for (const m of html.matchAll(/https?:\/\/[^\s"'<>`)]+/g)) found.add(m[0]);
    for (const l of found) {
      let abs: string;
      try {
        abs = new URL(l, s.url).href;
      } catch {
        continue;
      }
      const t = siteOf(abs);
      if (t && t.key !== s.key) edges.add(`${s.key}>${t.key}`);
    }
  }
  const out = {
    updated: new Date().toISOString(),
    sites: siteUrls.length,
    edges: [...edges].map((e) => e.split(">")),
    pages,
  };
  writeFileSync(process.argv[2] || "links.json", JSON.stringify(out));
  const reached = Object.values(pages).filter((p) => p.status === 200).length;
  console.log(
    `sites ${siteUrls.length}, pages read ${reached}, links between sites ${edges.size}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
