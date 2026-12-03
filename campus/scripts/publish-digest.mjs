// Publishes the morning digest to the campus, encrypted.
// The morning routine e-mails the report to the account owner with its data embedded as
// <!--DIGEST:base64(json)-->. This script (run by .github/workflows/digest.yml) finds the
// latest report in Gmail through Maton, takes that data, encrypts it with AES-256-GCM using a
// key derived from DIGEST_PASSPHRASE (PBKDF2-SHA256, 250k iterations) and writes
// digest.enc.json. Only the ciphertext is ever published; the campus decrypts it in the
// browser with the same passphrase.
//
// env: MATON_API_KEY, DIGEST_PASSPHRASE   usage: node publish-digest.mjs <out-dir>
import { webcrypto as crypto } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] || 'digest-out';
const KEY = process.env.MATON_API_KEY;
const PASS = process.env.DIGEST_PASSPHRASE;
if (!KEY || !PASS) {
  console.error('MATON_API_KEY and DIGEST_PASSPHRASE secrets are required.');
  process.exit(1);
}
const G = `${process.env.MATON_BASE || 'https://gateway.maton.ai'}/google-mail/gmail/v1/users/me`;

async function gmail(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(`${G}/${path}`, { headers: { Authorization: `Bearer ${KEY}` } });
    if (r.ok) return r.json();
    if (r.status < 500 && r.status !== 429) throw new Error(`Gmail ${r.status}: ${(await r.text()).slice(0, 200)}`);
    await new Promise((res) => setTimeout(res, 2000 * (attempt + 1)));
  }
  throw new Error('Gmail: no answer');
}

const b64url = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
function htmlOf(part) {
  if (!part) return '';
  if (part.mimeType === 'text/html' && part.body?.data) return b64url(part.body.data);
  for (const p of part.parts || []) {
    const h = htmlOf(p);
    if (h) return h;
  }
  return '';
}

const q = encodeURIComponent('from:me to:me subject:"הדו״ח היומי" newer_than:4d');
const list = await gmail(`messages?q=${q}&maxResults=5`);
let data = null;
let sentAt = 0;
for (const m of list.messages || []) {
  const msg = await gmail(`messages/${m.id}?format=full`);
  const html = htmlOf(msg.payload);
  const hit = html.match(/<!--DIGEST:([A-Za-z0-9+/=]+)-->/);
  if (!hit) continue;
  data = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'));
  sentAt = Number(msg.internalDate);
  break;
}
if (!data) {
  console.log('No report with embedded data in the last 4 days: nothing to publish.');
  process.exit(0);
}

const enc = new TextEncoder();
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', enc.encode(PASS), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify({ ...data, sentAt }))));
const b64 = (u) => Buffer.from(u).toString('base64');

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'digest.enc.json'), JSON.stringify({ v: 1, kdf: 'PBKDF2-SHA256', iterations: 250000, salt: b64(salt), iv: b64(iv), data: b64(cipher), published: Date.now() }));
console.log(`Encrypted digest of ${new Date(sentAt).toISOString()} written.`);
