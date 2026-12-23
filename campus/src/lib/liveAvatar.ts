'use client';
import { create } from 'zustand';

/**
 * A live video guide through LiveAvatar (HeyGen's real-time avatars), on the SPIDER server
 * (devops-hub/cloudflare, route hasadna-heygen). The server holds the LiveAvatar key and the
 * credits, starts the session for a signed-in SPIDER user (6 sessions an hour each) and turns
 * Hebrew text into speech (Gemini TTS, 24 kHz PCM). This page joins the LiveKit room for the
 * video and streams the speech to the avatar over its WebSocket, so the lips follow the audio.
 * No key ever reaches the page. The campus is on the same origin as SPIDER (github.io), so the
 * SPIDER sign-in (localStorage "hasadna-session") is shared.
 */

const API_JSON = 'https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/api.json';
const FALLBACK = 'https://spider-auth.devopsdevopshaim.workers.dev';
export const SIGN_IN = 'https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/';
const TOKEN = 'hasadna-session';
/** a call ends by itself after this long without anything said (it costs money) */
const IDLE_MS = 5 * 60_000;

export type LiveState = 'off' | 'connecting' | 'live' | 'error';
interface LiveAvatar {
  state: LiveState;
  error: string;
  /** the <video> the avatar plays in (also the 3D screen's source) */
  video: HTMLVideoElement | null;
  speaking: boolean;
  /** why the last line was not spoken (shown under the video) */
  note: string;
  start: () => Promise<void>;
  stop: () => void;
  say: (text: string) => void;
}

const token = () => {
  try {
    return localStorage.getItem(TOKEN) || '';
  } catch {
    return '';
  }
};
export const signedIn = () => !!token();

let base = '';
async function api(data: Record<string, string>) {
  if (!base) base = await fetch(API_JSON, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => j?.base || FALLBACK).catch(() => FALLBACK);
  const body = new URLSearchParams({ ...data, token: token() });
  const r = await fetch(`${base}/hasadna-heygen`, { method: 'POST', body });
  return r.json();
}

const uuid = () => crypto.randomUUID();
function b64(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

let room: import('livekit-client').Room | null = null;
let ws: WebSocket | null = null;
let session = '';
let queue: string[] = [];
let playing = false;
let idle: ReturnType<typeof setTimeout> | undefined;
let keep: ReturnType<typeof setInterval> | undefined;
let audioEl: HTMLMediaElement | null = null;

const REASON: Record<string, string> = {
  signin: 'ההתחברות ל־SPIDER פגה: התחבר שוב באתר SPIDER ונסה שוב.',
  'old-session': 'ההתחברות היא מהשרת הישן: צא והתחבר שוב ב־SPIDER, ואז נסה שוב.',
  off: 'השרת לא מוגדר ל־LiveAvatar (חסר המפתח LIVEAVATAR_API_KEY או GEMINI_API_KEY בסודות של devops-hub).',
  limit: 'הגעת למכסת השיחות לשעה (6). נסה שוב מאוחר יותר.',
};

export const useLiveAvatar = create<LiveAvatar>((set, get) => {
  const send = (o: object) => ws?.readyState === 1 && ws.send(JSON.stringify(o));
  const bump = () => {
    clearTimeout(idle);
    idle = setTimeout(() => get().stop(), IDLE_MS);
  };
  // one answer at a time: fetch the speech, then feed it to the avatar in one-second pieces
  const pump = async () => {
    if (playing || !queue.length || get().state !== 'live') return;
    playing = true;
    set({ speaking: true });
    const text = queue.shift()!;
    try {
      const r = await api({ action: 'speak', text });
      if (!r?.ok || !r.audio) {
        const e = String(r?.error || '');
        set({ note: /429/.test(e) ? 'מכסת הקול החינמית של Gemini נגמרה לעכשיו. התשובה מופיעה בצ׳אט של ג׳רוויס; נסה שוב מאוחר יותר.'
          : e === 'limit' ? 'יותר מדי משפטים בדקה. חכה רגע ושאל שוב.'
          : `הקול לא נוצר (${e.slice(0, 40) || 'שגיאה'}). התשובה מופיעה בצ׳אט של ג׳רוויס.` });
      } else {
        set({ note: '' });
        const bin = atob(r.audio);
        const a = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
        const step = 48000; // ~1 s of 24 kHz 16-bit mono
        const id = uuid();
        for (let o = 0; o < a.length; o += step) send({ type: 'agent.speak', event_id: o ? uuid() : id, audio: b64(a.subarray(o, Math.min(a.length, o + step))) });
        send({ type: 'agent.speak_end', event_id: uuid() });
        // roughly how long it talks, so the next line waits its turn
        await new Promise((ok) => setTimeout(ok, (a.length / 48000) * 1000));
      }
    } catch {
      set({ note: 'הקול לא הגיע מהשרת. התשובה מופיעה בצ׳אט של ג׳רוויס.' });
    }
    playing = false;
    set({ speaking: false });
    pump();
  };
  return {
    state: 'off',
    error: '',
    video: null,
    speaking: false,
    note: '',
    say: (text) => {
      if (get().state !== 'live') return;
      bump();
      queue.push(String(text).slice(0, 700));
      pump();
    },
    stop: () => {
      clearTimeout(idle);
      clearInterval(keep);
      queue = [];
      playing = false;
      try {
        ws?.close();
      } catch {}
      ws = null;
      try {
        room?.disconnect();
      } catch {}
      room = null;
      audioEl?.remove();
      audioEl = null;
      const v = get().video;
      if (v) v.srcObject = null;
      if (session) {
        const s = session;
        session = '';
        api({ action: 'stop', session: s }).catch(() => {});
      }
      set((x) => ({ state: x.state === 'error' ? 'error' : 'off', video: null, speaking: false }));
    },
    start: async () => {
      if (get().state === 'connecting' || get().state === 'live') return;
      if (!token()) {
        set({ state: 'error', error: 'צריך להתחבר קודם לאתר SPIDER (באותו דפדפן). אחרי ההתחברות חזור לכאן ולחץ שוב.' });
        return;
      }
      set({ state: 'connecting', error: '', note: '' });
      try {
        const st = await api({ action: 'status' });
        if (!st?.available) throw new Error(REASON[st?.reason] || 'השיחה לא זמינה כרגע.');
        const [LK, r] = await Promise.all([import('livekit-client'), api({ action: 'start' })]);
        if (!r?.ok) throw new Error(REASON[r?.error] || `השרת לא פתח שיחה (${String(r?.error || 'start').slice(0, 80)}).`);
        session = r.session;
        const video = document.createElement('video');
        video.autoplay = true;
        video.playsInline = true;
        video.muted = true; // the voice comes on its own audio track
        room = new LK.Room({ adaptiveStream: false }) // one stream; adaptive mode pauses video that is not on the page yet;
        room.on(LK.RoomEvent.TrackSubscribed, (track) => {
          if (track.kind === 'video') {
            track.attach(video);
            video.play().catch(() => {});
            set({ video });
          } else if (track.kind === 'audio') {
            audioEl = track.attach();
            audioEl.style.display = 'none';
            document.body.appendChild(audioEl);
          }
        });
        room.on(LK.RoomEvent.Disconnected, () => get().stop());
        await room.connect(r.url, r.clientToken);
        await new Promise<void>((ok, no) => {
          const t = setTimeout(() => no(new Error('האווטאר לא התחבר בזמן.')), 15000);
          ws = new WebSocket(r.ws);
          ws.onmessage = (e) => {
            try {
              const m = JSON.parse(e.data);
              if (m.type === 'session.state_updated' && m.state === 'connected') {
                clearTimeout(t);
                ok();
              }
            } catch {}
          };
          ws.onerror = () => {
            clearTimeout(t);
            no(new Error('החיבור לאווטאר נכשל.'));
          };
          ws.onclose = () => get().state === 'live' && get().stop();
        });
        set({ state: 'live' });
        keep = setInterval(() => send({ type: 'session.keep_alive' }), 60_000);
        bump();
        get().say('שלום! אני המדריכה של הקמפוס. אפשר לשאול אותי על כל אחד מהאתרים.');
      } catch (e) {
        get().stop();
        set({ state: 'error', error: (e as Error).message || 'השיחה לא זמינה כרגע.' });
      }
    },
  };
});

if (typeof window !== 'undefined') addEventListener('pagehide', () => useLiveAvatar.getState().stop());
