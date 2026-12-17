'use client';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import type { RealSite } from '@/real/sites';

/** Screenshots are shared by the villa front, its rooms and the card: loaded once per address. */
const CACHE = new Map<string, Promise<THREE.Texture | null>>();
function load(url: string) {
  let p = CACHE.get(url);
  if (!p) {
    p = new Promise((ok) => {
      const l = new THREE.TextureLoader();
      l.setCrossOrigin('anonymous');
      l.load(
        url,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 8;
          ok(t);
        },
        undefined,
        () => ok(null),
      );
    });
    CACHE.set(url, p);
  }
  return p;
}

/** A screenshot as a texture; until it arrives (or when there is none) the site's colour card. */
export function useShotTexture(s: RealSite, url: string | undefined, note = 'אין צילום עדיין') {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let live = true;
    let made: THREE.Texture | null = null;
    const fallback = () =>
      document.fonts.ready.then(() => {
        if (live) setTex((made = cardTexture(s, note)));
      });
    if (!url) fallback();
    else
      load(url).then((t) => {
        if (!live) return;
        if (t) setTex(t);
        else fallback();
      });
    return () => {
      live = false;
      made?.dispose();
    };
  }, [s, url, note]);
  return tex;
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.direction = 'rtl';
  g.textAlign = 'center';
  return { c, g };
}
function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number) {
  do g.font = `${weight} ${size--}px Heebo, sans-serif`;
  while (g.measureText(text).width > max && size > 18);
}
function done(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** No screenshot: the site's colour, name and a note. */
export function cardTexture(s: RealSite, note: string) {
  const { c, g } = canvas(640, 400);
  const gr = g.createLinearGradient(0, 0, 640, 400);
  gr.addColorStop(0, s.color);
  gr.addColorStop(1, '#0b1020');
  g.fillStyle = gr;
  g.fillRect(0, 0, 640, 400);
  g.fillStyle = '#fff';
  fit(g, s.name, 800, 50, 580);
  g.fillText(s.name, 320, 200);
  g.font = '500 24px Heebo, sans-serif';
  g.fillText(note, 320, 250);
  return done(c);
}

/** The sign at the garden gate: the site's name, street and house number. */
export function gateSign(name: string, line: string, color: string) {
  const { c, g } = canvas(1024, 300);
  g.fillStyle = '#0f172a';
  g.beginPath();
  g.roundRect(6, 6, 1012, 288, 34);
  g.fill();
  g.fillStyle = color;
  g.fillRect(6, 254, 1012, 16);
  g.fillStyle = '#ffffff';
  fit(g, name, 800, 96, 960);
  g.fillText(name, 512, 130);
  g.fillStyle = '#cbd5e1';
  fit(g, line, 500, 48, 960);
  g.fillText(line, 512, 214);
  return done(c);
}

/** A small plaque: a room's name and what its picture shows, or "כניסה לאתר". */
export function plaque(title: string, sub: string, color: string) {
  const { c, g } = canvas(768, 160);
  g.fillStyle = 'rgba(15,23,42,0.94)';
  g.beginPath();
  g.roundRect(4, 4, 760, 152, 26);
  g.fill();
  g.fillStyle = color;
  g.fillRect(4, 136, 760, 10);
  g.fillStyle = '#fff';
  fit(g, title, 800, 64, 720);
  g.fillText(title, 384, 76);
  g.fillStyle = '#cbd5e1';
  fit(g, sub, 500, 34, 720);
  g.fillText(sub, 384, 122);
  return done(c);
}

/** A texture that is drawn again once Heebo has loaded (the first draw may use a fallback font). */
export function useCanvasTexture(make: () => THREE.Texture, deps: unknown[]) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let live = true;
    let t: THREE.Texture | null = null;
    document.fonts.ready.then(() => {
      if (live) setTex((t = make()));
    });
    return () => {
      live = false;
      t?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller lists what the drawing depends on
  }, deps);
  return tex;
}
