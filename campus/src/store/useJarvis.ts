import { create } from 'zustand';
import type { Reply, Visual } from '@/lib/jarvis/brain';
import type { Quote } from '@/lib/jarvis/market';
import { canListen, listen, speak, stopListening, stopSpeaking } from '@/lib/jarvis/speech';

export type Mood = 'idle' | 'listening' | 'thinking' | 'speaking';
export interface Line {
  who: 'אתה' | "ג'רוויס";
  text: string;
  note?: string;
  action?: 'gemini';
}

interface JarvisState {
  open: boolean;
  mood: Mood;
  partial: string;
  log: Line[];
  visual: Visual;
  muted: boolean;
  lastQuote: Quote | null;
  /** increments on each spoken word, so the orb can pulse with the voice */
  beat: number;
  setOpen: (v: boolean) => void;
  setMuted: (v: boolean) => void;
  ask: (text: string) => Promise<void>;
  mic: () => Promise<void>;
  stop: () => void;
}

const MUTE_LS = 'jarvis-muted';

export const useJarvis = create<JarvisState>((set, get) => ({
  open: false,
  mood: 'idle',
  partial: '',
  log: [],
  visual: { kind: 'idle' },
  muted: typeof window !== 'undefined' && localStorage.getItem(MUTE_LS) === '1',
  lastQuote: null,
  beat: 0,
  setOpen: (v) => {
    if (!v) get().stop();
    set({ open: v });
  },
  setMuted: (v) => {
    localStorage.setItem(MUTE_LS, v ? '1' : '0');
    if (v) stopSpeaking();
    set({ muted: v });
  },
  stop: () => {
    stopListening();
    stopSpeaking();
    set({ mood: 'idle', partial: '' });
  },
  ask: async (raw) => {
    const text = raw.trim();
    if (!text) return;
    stopSpeaking();
    set((s) => ({ open: true, mood: 'thinking', partial: '', log: [...s.log, { who: 'אתה' as const, text }].slice(-30) }));
    const { think } = await import('@/lib/jarvis/brain');
    let reply: Reply;
    try {
      reply = await think(text, get().log, get().lastQuote);
    } catch {
      reply = { text: 'משהו השתבש. נסה שוב.' };
    }
    set((s) => ({
      log: [...s.log, { who: "ג'רוויס" as const, text: reply.text, note: reply.note, action: reply.action }].slice(-30),
      visual: reply.visual ?? s.visual,
      lastQuote: reply.visual?.kind === 'stock' ? reply.visual.quote : s.lastQuote,
      mood: get().muted ? 'idle' : 'speaking',
    }));
    // on a live video call the guide speaks the answer (her own voice and lips), not the browser
    const { useLiveAvatar } = await import('@/lib/liveAvatar');
    if (useLiveAvatar.getState().state === 'live') {
      useLiveAvatar.getState().say(reply.text);
      set({ mood: 'idle' });
      return;
    }
    if (!get().muted) {
      await speak(reply.text, () => set((s) => ({ beat: s.beat + 1 })));
      if (get().mood === 'speaking') set({ mood: 'idle' });
    }
  },
  mic: async () => {
    if (get().mood === 'listening') {
      stopListening();
      return;
    }
    if (!canListen()) {
      set((s) => ({
        open: true,
        log: [...s.log, { who: "ג'רוויס", text: 'הדפדפן הזה לא תומך בזיהוי דיבור. אפשר להקליד, או לפתוח ב־Chrome, Edge או Safari.' }],
      }));
      return;
    }
    stopSpeaking();
    set({ open: true, mood: 'listening', partial: '' });
    try {
      const said = await listen((p) => set({ partial: p }));
      set({ partial: '' });
      if (said) await get().ask(said);
      else set({ mood: 'idle' });
    } catch (e) {
      const m = (e as Error).message;
      set((s) => ({
        mood: 'idle',
        partial: '',
        log: [
          ...s.log,
          {
            who: "ג'רוויס",
            text: m === 'not-allowed' || m === 'service-not-allowed' ? 'אין הרשאה למיקרופון. אשר גישה למיקרופון בדפדפן ונסה שוב.' : 'לא הצלחתי לשמוע. נסה שוב.',
          },
        ],
      }));
    }
  },
}));
