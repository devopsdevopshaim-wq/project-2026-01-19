'use client';
import { useEffect } from 'react';
import { useCampus, type Weather } from '@/store/useCampus';

/**
 * Live conditions: the campus follows the real sky where the viewer is.
 *  - location: the browser's geolocation (asked once), else the last known spot, else Tel Aviv;
 *  - weather: Open-Meteo (free, no key, CORS) every 15 minutes;
 *  - time of day: the sun's real elevation and azimuth for that place, every minute,
 *    so the light moves from morning to noon to sunset to night like outside.
 * Nothing is sent anywhere else; coordinates are kept only in this browser.
 */

export interface LiveInfo {
  temp: number;
  feels: number;
  humidity: number;
  wind: number;
  code: number;
  desc: string;
  place: string;
  /** Local time at the place, e.g. "09:41". */
  clock: string;
  updated: number;
  sunrise?: string;
  sunset?: string;
}

const FALLBACK = { lat: 32.0853, lon: 34.7818, place: 'תל אביב' };
const LS_KEY = 'campus.live.loc';

/** WMO weather code → the campus weather and a Hebrew description. */
export function describe(code: number): { weather: Weather; desc: string } {
  if (code === 0) return { weather: 'sunny', desc: 'בהיר' };
  if (code === 1) return { weather: 'sunny', desc: 'בהיר ברובו' };
  if (code === 2) return { weather: 'sunny', desc: 'מעונן חלקית' };
  if (code === 3) return { weather: 'cloudy', desc: 'מעונן' };
  if (code === 45 || code === 48) return { weather: 'cloudy', desc: 'ערפל' };
  if (code >= 51 && code <= 57) return { weather: 'rain', desc: 'טפטוף' };
  if (code >= 61 && code <= 67) return { weather: 'rain', desc: code >= 65 ? 'גשם חזק' : 'גשם' };
  if (code >= 71 && code <= 77) return { weather: 'snow', desc: 'שלג' };
  if (code >= 80 && code <= 82) return { weather: 'rain', desc: 'ממטרים' };
  if (code === 85 || code === 86) return { weather: 'snow', desc: 'ממטרי שלג' };
  if (code >= 95) return { weather: 'rain', desc: 'סופת רעמים' };
  return { weather: 'cloudy', desc: 'מעונן' };
}

/**
 * Sun position (NOAA approximation, accurate to a fraction of a degree): elevation above
 * the horizon and azimuth clockwise from north, both in degrees.
 */
export function sunPosition(date: Date, lat: number, lon: number) {
  const rad = Math.PI / 180;
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const eps = (23.439 - 0.0000004 * n) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24;
  const lst = (gmst * 15 + lon) * rad;
  const ha = lst - ra;
  const phi = lat * rad;
  const el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(ha));
  return { elev: el / rad, az: ((az / rad) % 360 + 360) % 360 };
}

function savedLoc(): { lat: number; lon: number; place?: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) ?? 'null');
    return v && typeof v.lat === 'number' ? v : null;
  } catch {
    return null;
  }
}
function saveLoc(v: { lat: number; lon: number; place?: string }) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(v));
  } catch {
    /* private mode */
  }
}

function geolocate(): Promise<{ lat: number; lon: number } | null> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null);
    const t = setTimeout(() => resolve(null), 9000);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        clearTimeout(t);
        resolve({ lat: p.coords.latitude, lon: p.coords.longitude });
      },
      () => {
        clearTimeout(t);
        resolve(null);
      },
      { maximumAge: 30 * 60 * 1000, timeout: 8000, enableHighAccuracy: false },
    );
  });
}

async function placeName(lat: number, lon: number) {
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=he`);
    const j = await r.json();
    return (j.city || j.locality || j.principalSubdivision || '') as string;
  } catch {
    return '';
  }
}

const hhmm = (d: Date, tz?: string) => d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz });

/** Mount once (in the app shell). Keeps the store's live info, sun and — in live mode — weather and time in sync. */
export function useLiveConditions() {
  useEffect(() => {
    let alive = true;
    let loc = savedLoc() ?? FALLBACK;
    let tz: string | undefined;

    const applySun = () => {
      const s = sunPosition(new Date(), loc.lat, loc.lon);
      const st = useCampus.getState();
      st.setSun(s);
      if (st.live) st.applyLive({ timeOfDay: s.elev > -4 ? 'day' : 'night' });
      const info = st.liveInfo;
      if (info) st.setLiveInfo({ ...info, clock: hhmm(new Date(), tz) });
    };

    const fetchWeather = async () => {
      try {
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat.toFixed(3)}&longitude=${loc.lon.toFixed(3)}` +
          '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day' +
          '&daily=sunrise,sunset&forecast_days=1&timezone=auto';
        const r = await fetch(url);
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json();
        if (!alive) return;
        tz = j.timezone;
        const c = j.current;
        const { weather, desc } = describe(c.weather_code);
        const st = useCampus.getState();
        st.setLiveInfo({
          temp: Math.round(c.temperature_2m),
          feels: Math.round(c.apparent_temperature),
          humidity: Math.round(c.relative_humidity_2m),
          wind: Math.round(c.wind_speed_10m),
          code: c.weather_code,
          desc,
          place: (loc as { place?: string }).place || '',
          clock: hhmm(new Date(), tz),
          updated: Date.now(),
          sunrise: j.daily?.sunrise?.[0]?.slice(11, 16),
          sunset: j.daily?.sunset?.[0]?.slice(11, 16),
        });
        if (st.live) st.applyLive({ weather });
      } catch {
        // offline or blocked: keep whatever the scene shows; the chip says "אין נתונים"
        useCampus.getState().setLiveError(true);
      }
    };

    applySun();
    fetchWeather();
    // ask the browser for the real location; refine weather and the place name when it answers
    geolocate().then(async (g) => {
      if (!alive || !g) return;
      const moved = Math.abs(g.lat - loc.lat) > 0.02 || Math.abs(g.lon - loc.lon) > 0.02;
      const place = (await placeName(g.lat, g.lon)) || (loc as { place?: string }).place || '';
      loc = { ...g, place } as typeof loc;
      saveLoc(loc);
      if (!alive) return;
      applySun();
      if (moved || !useCampus.getState().liveInfo?.place) fetchWeather();
    });
    if (!(loc as { place?: string }).place) (loc as { place?: string }).place = FALLBACK.place;

    const sunTimer = setInterval(applySun, 60 * 1000);
    const wxTimer = setInterval(fetchWeather, 15 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(sunTimer);
      clearInterval(wxTimer);
    };
  }, []);
}
