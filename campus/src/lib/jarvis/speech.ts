/**
 * Voice in and out with the browser's own Web Speech API, in Hebrew.
 * Recognition exists in Chrome, Edge and Safari (it is sent to the browser maker's speech service);
 * Firefox has none, and then the assistant works by typing.
 */
type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

const Ctor = () =>
  typeof window === 'undefined'
    ? undefined
    : ((window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition);

export const canListen = () => !!Ctor();
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

let active: Rec | null = null;

/** Listens once. `onPartial` gets the words heard so far; resolves with the final sentence ('' if none). */
export function listen(onPartial: (t: string) => void): Promise<string> {
  const C = Ctor();
  if (!C) return Promise.reject(new Error('unsupported'));
  stopListening();
  return new Promise((resolve, reject) => {
    const r = new C();
    active = r;
    r.lang = 'he-IL';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let text = '';
    r.onresult = (e) => {
      text = Array.from(e.results)
        .map((x) => x[0].transcript)
        .join(' ');
      onPartial(text);
    };
    r.onerror = (e) => {
      active = null;
      if (e.error === 'no-speech' || e.error === 'aborted') resolve('');
      else reject(new Error(e.error));
    };
    r.onend = () => {
      active = null;
      resolve(text.trim());
    };
    r.start();
  });
}

export function stopListening() {
  try {
    active?.stop();
  } catch {}
  active = null;
}

let voice: SpeechSynthesisVoice | null | undefined;
function hebrewVoice() {
  if (voice !== undefined && voice) return voice;
  const vs = speechSynthesis.getVoices();
  const he = vs.filter((v) => /^(he|iw)/i.test(v.lang));
  // prefer natural / online voices when the browser offers them
  voice = he.find((v) => /natural|online|google/i.test(v.name)) ?? he[0] ?? null;
  return voice;
}
if (canSpeak()) speechSynthesis.onvoiceschanged = () => (voice = undefined);

/** Speaks Hebrew text; resolves when done (or at once when speech is muted or unavailable). */
export function speak(text: string, onBoundary?: () => void): Promise<void> {
  if (!canSpeak() || !text) return Promise.resolve();
  speechSynthesis.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text.replace(/[*_#`]/g, ''));
    u.lang = 'he-IL';
    const v = hebrewVoice();
    if (v) u.voice = v;
    u.rate = 1.02;
    u.pitch = 0.95;
    u.onboundary = () => onBoundary?.();
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if (canSpeak()) speechSynthesis.cancel();
}
