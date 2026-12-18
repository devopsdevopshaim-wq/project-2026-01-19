#!/usr/bin/env node
// Generates the Crispin brand assets into assets/brand/ from one geometry:
//   logo-full.svg, logo-full-light.svg, icon.svg, icon-small.svg, logo-mono.svg, icon-mono.svg
//   png/icon-{16,32,64,128,256,512}.png, icon.ico (16-256), and build/icon.ico|png for electron-builder.
// The wordmark is converted to outlines (Inter, via opentype.js), so the SVGs need no font.
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';
import opentype from 'opentype.js';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = new URL('../', import.meta.url);
const out = new URL('assets/brand/', root);
mkdirSync(new URL('png/', out), { recursive: true });
mkdirSync(new URL('build/', root), { recursive: true });

const C = { indigo: '#4F46E5', cyan: '#06B6D4', navy: '#0B1020', white: '#FFFFFF' };

// ---------- geometry (512 x 512) ----------
// House silhouette; the grid of app tiles is clipped to it.
const HOUSE = 'M256 58 Q266 58 274 65 L408 186 Q420 197 420 213 L420 412 Q420 436 396 436 L116 436 Q92 436 92 412 L92 213 Q92 197 104 186 L238 65 Q246 58 256 58 Z';
// Doorway: an arch cut out of the bottom centre.
const DOOR = 'M228 436 L228 327 Q228 312 243 312 L269 312 Q284 312 284 327 L284 436 Z';
const TILE = 56, GAP = 12, X0 = 92, ROWS = 6, COLS = 5, Y0 = 436 - ROWS * TILE - (ROWS - 1) * GAP;
// The doorway takes the middle column of the two bottom rows, so it lines up with the grid.
function tiles(fill, litFill = fill, onlyLit = false) {
  const r = [];
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const x = X0 + col * (TILE + GAP), y = Y0 + row * (TILE + GAP);
    // A few tiles are lighter, like apps on a home screen.
    const lit = (row === 2 && col === 1) || (row === 3 && col === 3) || (row === 1 && col === 2) || (row === 4 && col === 0);
    if (onlyLit && !lit) continue;
    if (col === 2 && row >= ROWS - 2) continue; // doorway
    r.push(`<rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" rx="15" fill="${lit ? litFill : fill}"/>`);
  }
  return r.join('');
}
// Download arrow in the doorway.
const ARROW = 'M256 346 V402 M237 383 L256 402 L275 383';

function iconBody({ mono = null, id = 'c', doorFill = null } = {}) {
  const fill = mono ?? `url(#${id}g)`;
  const defs = mono ? '' : `
    <linearGradient id="${id}g" x1="92" y1="58" x2="420" y2="436" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${C.indigo}"/><stop offset="1" stop-color="${C.cyan}"/>
    </linearGradient>
    <linearGradient id="${id}s" x1="0" y1="58" x2="0" y2="300" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>`;
  return {
    defs: `${defs}
    <clipPath id="${id}house"><path d="${HOUSE}"/></clipPath>
    <mask id="${id}door" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
      <rect width="512" height="512" fill="#fff"/><path d="${DOOR}" fill="#000"/>
    </mask>`,
    body: `
  <g clip-path="url(#${id}house)" mask="url(#${id}door)">
    ${tiles(fill)}
    ${mono ? '' : `<path d="${HOUSE}" fill="url(#${id}s)"/>`}
    ${mono ? '' : `<g opacity=".18">${tiles('#fff', '#fff', true)}</g>`}
  </g>
  ${doorFill ? `<path d="${DOOR}" fill="${doorFill}"/>` : ''}
  <path d="${ARROW}" fill="none" stroke="${mono ?? C.white}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`,
  };
}

function iconSvg({ background = true, mono = null } = {}) {
  const { defs, body } = iconBody({ mono, doorFill: !background && !mono ? C.navy : null });
  const bg = background && !mono ? `<rect width="512" height="512" rx="116" fill="${C.navy}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Crispin Software Home">
  <title>Crispin Software Home</title>
  <defs>${defs}</defs>
  ${bg}${body}
</svg>
`;
}

// Simplified mark for 16-32 px: solid house, door and arrow; no tile gaps (they blur at that size).
function iconSmallSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="${C.indigo}"/><stop offset="1" stop-color="${C.cyan}"/></linearGradient></defs>
  <rect width="512" height="512" rx="104" fill="${C.navy}"/>
  <path transform="translate(256 262) scale(1.14) translate(-256 -247)" d="${HOUSE}" fill="url(#g)"/>
  <path transform="translate(256 262) scale(1.14) translate(-256 -247)" d="M210 436 L210 352 A46 46 0 0 1 302 352 L302 436 Z" fill="${C.navy}"/>
  <path transform="translate(256 262) scale(1.14) translate(-256 -247)" d="M256 350 V402 M230 378 L256 404 L282 378" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
}

// ---------- wordmark (outlined text) ----------
const fontFile = (w) => require.resolve(`@fontsource/inter/files/inter-latin-${w}-normal.woff`);
const loadFont = (w) => { const b = readFileSync(fontFile(w)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const bold = loadFont(800), medium = loadFont(500);
function textPath(font, text, x, y, size, tracking = 0) {
  let cx = x; const parts = [];
  for (const ch of text) {
    const g = font.charToGlyph(ch);
    parts.push(g.getPath(cx, y, size).toPathData(2));
    cx += (g.advanceWidth / font.unitsPerEm) * size + tracking;
  }
  return { d: parts.join(''), width: cx - x - tracking };
}

function fullSvg({ theme = 'dark', mono = null } = {}) {
  const word = textPath(bold, 'CRISPIN', 0, 0, 132, 10);
  const tag = textPath(medium, 'Software Home', 0, 0, 52, 2);
  const iconSize = 220, pad = 30, gapX = 44;
  const textX = pad + iconSize + gapX;
  const w = Math.ceil(textX + Math.max(word.width, tag.width) + pad + 8), h = iconSize + pad * 2;
  const wordY = pad + 128, tagY = wordY + 74;
  const ink = mono ?? (theme === 'dark' ? C.white : C.navy);
  const tagInk = mono ?? (theme === 'dark' ? '#A5B4FC' : C.indigo);
  const { defs, body } = iconBody({ mono, id: 'f', doorFill: theme === 'light' && !mono ? C.navy : null });
  const bg = theme === 'dark' && !mono ? `<rect width="${w}" height="${h}" rx="36" fill="${C.navy}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="CRISPIN Software Home">
  <title>CRISPIN Software Home</title>
  <defs>${defs}</defs>
  ${bg}
  <g transform="translate(${pad} ${pad}) scale(${iconSize / 512})">${body}</g>
  <path transform="translate(${textX} ${wordY})" d="${word.d}" fill="${ink}"/>
  <path transform="translate(${textX + 4} ${tagY})" d="${tag.d}" fill="${tagInk}"/>
</svg>
`;
}

// ---------- write ----------
const files = {
  'icon.svg': iconSvg(),
  'icon-transparent.svg': iconSvg({ background: false }),
  'icon-small.svg': iconSmallSvg(),
  'icon-mono.svg': iconSvg({ mono: 'currentColor' }),
  'logo-full.svg': fullSvg({ theme: 'dark' }),
  'logo-full-light.svg': fullSvg({ theme: 'light' }),
  'logo-mono.svg': fullSvg({ mono: 'currentColor' }),
};
for (const [name, svg] of Object.entries(files)) writeFileSync(new URL(name, out), svg);

const sizes = [16, 32, 64, 128, 256, 512];
const pngs = {};
for (const s of sizes) {
  const src = s <= 32 ? files['icon-small.svg'] : files['icon.svg'];
  pngs[s] = await sharp(Buffer.from(src), { density: Math.max(72, (72 * s) / 512 * 4) }).resize(s, s).png().toBuffer();
  writeFileSync(new URL(`png/icon-${s}.png`, out), pngs[s]);
}
const extra = {};
for (const s of [24, 48]) extra[s] = await sharp(Buffer.from(s <= 32 ? files['icon-small.svg'] : files['icon.svg'])).resize(s, s).png().toBuffer();
const ico = await pngToIco([pngs[16], extra[24], pngs[32], extra[48], pngs[64], pngs[128], pngs[256]]);
writeFileSync(new URL('icon.ico', out), ico);
await sharp(Buffer.from(files['logo-full.svg']), { density: 192 }).png().toFile(fileURLToPath(new URL('png/logo-full.png', out)));
await sharp(Buffer.from(files['logo-full-light.svg']), { density: 192 }).png().toFile(fileURLToPath(new URL('png/logo-full-light.png', out)));

// electron-builder and the app window use these.
copyFileSync(new URL('icon.ico', out), new URL('build/icon.ico', root));
writeFileSync(new URL('build/icon.png', root), pngs[512]);
console.log('brand assets written to assets/brand/');
