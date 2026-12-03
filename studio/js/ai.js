// Google Gemini API from the browser, with the user's own API key
// (stored only in this browser's localStorage). Images: Gemini image models
// ("Nano Banana"). Video: Veo via predictLongRunning.
const BASE = 'https://generativelanguage.googleapis.com/v1beta';

export const IMAGE_MODELS = [
  ['gemini-2.5-flash-image', 'Nano Banana – Gemini 2.5 Flash Image (מהיר וזול)'],
  ['gemini-3-pro-image-preview', 'Nano Banana Pro – Gemini 3 Pro Image (איכות מקסימלית)'],
];
export const VIDEO_MODELS = [
  ['veo-3.1-fast-generate-preview', 'Veo 3.1 Fast (מהיר)'],
  ['veo-3.1-generate-preview', 'Veo 3.1 (איכות מלאה)'],
  ['veo-3.0-generate-001', 'Veo 3'],
  ['veo-2.0-generate-001', 'Veo 2'],
];

const LS = 'archi-studio-settings';
export function getSettings() {
  try { return { imageModel: IMAGE_MODELS[0][0], videoModel: VIDEO_MODELS[0][0], ...JSON.parse(localStorage.getItem(LS) || '{}') }; }
  catch { return { imageModel: IMAGE_MODELS[0][0], videoModel: VIDEO_MODELS[0][0] }; }
}
export function saveSettings(s) { localStorage.setItem(LS, JSON.stringify({ ...getSettings(), ...s })); }
export const hasKey = () => !!getSettings().apiKey;

function headers() {
  const k = getSettings().apiKey;
  if (!k) throw new AIError('חסר מפתח API. הוסיפו מפתח Gemini בהגדרות (חינמי ב־Google AI Studio).', 'nokey');
  return { 'Content-Type': 'application/json', 'x-goog-api-key': k };
}
export class AIError extends Error { constructor(msg, code) { super(msg); this.code = code; } }

async function call(url, body, method = 'POST') {
  let res;
  try {
    res = await fetch(url, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    if (e instanceof AIError) throw e;
    throw new AIError('אין חיבור לשרת של Google. בדקו אינטרנט / חוסם פרסומות.', 'net');
  }
  const txt = await res.text();
  let data; try { data = JSON.parse(txt); } catch { data = { raw: txt }; }
  if (!res.ok) throw new AIError(explain(res.status, data?.error?.message || txt), res.status);
  return data;
}
function explain(status, msg) {
  if (status === 400 && /API key/i.test(msg)) return 'מפתח ה־API לא תקין. בדקו שהעתקתם אותו במלואו.';
  if (status === 403) return 'למפתח אין הרשאה למודל הזה (ייתכן שצריך לחבר חיוב בחשבון Google AI Studio). פרטים: ' + msg;
  if (status === 404) return 'המודל לא נמצא. בחרו מודל אחר בהגדרות. פרטים: ' + msg;
  if (status === 429) return 'עברתם את מכסת השימוש של המפתח. נסו שוב בעוד דקה או שדרגו מכסה. פרטים: ' + msg;
  return `שגיאה ${status}: ${msg}`;
}

export function dataURLtoPart(url) {
  const [head, data] = url.split(',');
  const mime = head.match(/data:(.*?);/)[1];
  return { inlineData: { mimeType: mime, data } };
}

// prompt + optional images (data URLs) -> array of image data URLs (+ any text)
export async function generateImage({ prompt, images = [], aspectRatio, model }) {
  const m = model || getSettings().imageModel;
  const parts = [...images.map(dataURLtoPart), { text: prompt }];
  const body = { contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } };
  if (aspectRatio && !images.length) body.generationConfig.imageConfig = { aspectRatio };
  const data = await call(`${BASE}/models/${encodeURIComponent(m)}:generateContent`, body);
  const out = { images: [], text: '' };
  for (const c of data.candidates || []) for (const p of c.content?.parts || []) {
    if (p.inlineData) out.images.push(`data:${p.inlineData.mimeType};base64,${p.inlineData.data}`);
    else if (p.text) out.text += p.text;
  }
  if (!out.images.length) {
    const reason = data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason;
    throw new AIError('המודל לא החזיר תמונה' + (reason ? ` (${reason})` : '') + (out.text ? ': ' + out.text : '. נסו לנסח אחרת.'), 'noimage');
  }
  return out;
}

// Veo: start a long-running job, poll until done, return a blob URL of the MP4.
export async function generateVideo({ prompt, image, aspectRatio = '16:9', model, negative, onProgress }) {
  const m = model || getSettings().videoModel;
  const instance = { prompt };
  if (image) { const p = dataURLtoPart(image).inlineData; instance.image = { bytesBase64Encoded: p.data, mimeType: p.mimeType }; }
  const parameters = { aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9' };
  if (negative) parameters.negativePrompt = negative;
  let op = await call(`${BASE}/models/${encodeURIComponent(m)}:predictLongRunning`, { instances: [instance], parameters });
  const t0 = Date.now();
  while (!op.done) {
    onProgress?.(Math.round((Date.now() - t0) / 1000));
    await new Promise((r) => setTimeout(r, 8000));
    op = await call(`${BASE}/${op.name}`, null, 'GET');
    if (Date.now() - t0 > 12 * 60 * 1000) throw new AIError('הווידאו לוקח יותר מדי זמן. נסו שוב מאוחר יותר.', 'timeout');
  }
  if (op.error) throw new AIError('Veo: ' + op.error.message, 'veo');
  const r = op.response || {};
  const sample = r.generateVideoResponse?.generatedSamples?.[0] || r.generatedVideos?.[0] || r.videos?.[0];
  const uri = sample?.video?.uri || sample?.uri;
  const b64 = sample?.video?.bytesBase64Encoded || sample?.bytesBase64Encoded;
  if (b64) return { url: `data:video/mp4;base64,${b64}` };
  if (!uri) {
    const filt = r.generateVideoResponse?.raiMediaFilteredReasons?.join(' ');
    throw new AIError('Veo לא החזיר וידאו' + (filt ? ': ' + filt : ''), 'novideo');
  }
  try {
    const res = await fetch(uri, { headers: { 'x-goog-api-key': getSettings().apiKey } });
    if (!res.ok) throw new Error(res.status);
    const blob = await res.blob();
    return { url: URL.createObjectURL(blob), blob };
  } catch {
    // Browser could not download directly (CORS) – give a link the user can open.
    const sep = uri.includes('?') ? '&' : '?';
    return { url: null, link: `${uri}${sep}key=${encodeURIComponent(getSettings().apiKey)}` };
  }
}

export async function testKey() {
  return call(`${BASE}/models?pageSize=1`, null, 'GET');
}
