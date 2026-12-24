// v46: saved games in a file: every hero and the settings, zipped and locked with a password (Settings > Saved game).
// The file is text: { htm: 'save', v: 1, game, made, k, s, n, d }. d = the game, zipped, then AES-256-GCM; the key comes from the password
// (PBKDF2-SHA-256, k rounds, salt s, nonce n). Any password works, also none. A forgotten password cannot be got back.
// Browsers only offer their own crypto on https and localhost; elsewhere the same sums are done here, so a file opens on every device.
import { heroSaves } from './profile.js';

const ROUNDS = 150000, MAX = 20;
/** At most 20 characters of any kind; typed another way (accents, full-width keyboards) the same letters stay the same password. */
export const cleanPassword = (s) => [...String(s || '')].slice(0, MAX).join('');
const enc = (s) => new TextEncoder().encode(s);
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const pipe = async (u, stream) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(stream)).arrayBuffer());

/* ---------------------------------------------------------------- the lock */

async function lock(on, password, salt, nonce, rounds, bytes) {
  const pw = enc('HTM:' + cleanPassword(password).normalize('NFC')), S = window.crypto && window.crypto.subtle;
  if (!S) { const key = pbkdf2(pw, salt, rounds); return gcm(on, key, nonce, bytes); }
  const base = await S.importKey('raw', pw, 'PBKDF2', false, ['deriveKey']);
  const key = await S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return new Uint8Array(await S[on ? 'encrypt' : 'decrypt']({ name: 'AES-GCM', iv: nonce }, key, bytes));
}

/** All heroes and the settings as the text of a save file. */
export async function makeSave(profile, version, password) {
  const all = heroSaves(profile), made = new Date().toISOString();
  let u = enc(JSON.stringify({ made, version, ...all })), zip = 0;
  if ('CompressionStream' in window) { u = await pipe(u, new window.CompressionStream('gzip')); zip = 1; }
  const s = crypto.getRandomValues(new Uint8Array(16)), n = crypto.getRandomValues(new Uint8Array(12)), body = new Uint8Array(u.length + 1); body[0] = zip; body.set(u, 1);
  return JSON.stringify({ htm: 'save', v: 1, game: version, made, k: ROUNDS, s: b64(s), n: b64(n), d: b64(await lock(true, password, s, n, ROUNDS, body)) });
}

/** Opens the text of a save file. Throws Error('file') when it is not one, Error('password') when the password does not fit. */
export async function openSave(text, password) {
  let q = null; try { const t = String(text), a = t.indexOf('{'), b = t.lastIndexOf('}'); q = JSON.parse(t.slice(a, b + 1).replace(/\s+/g, '')); } catch (e) { /* not ours */ }
  if (!q || q.htm !== 'save' || !(q.v >= 1) || !q.d || !q.s || !q.n) throw new Error('file');
  if (q.v > 1) throw new Error('newer');
  let s, n, d; try { s = un64(q.s); n = un64(q.n); d = un64(q.d); } catch (e) { throw new Error('file'); }
  let u; try { u = await lock(false, password, s, n, Math.min(5e6, Math.max(1, q.k | 0)), d); } catch (e) { throw new Error('password'); }
  let g; try { g = JSON.parse(new TextDecoder().decode(u[0] ? await pipe(u.subarray(1), new DecompressionStream('gzip')) : u.subarray(1))); } catch (e) { throw new Error('file'); }
  g.heroes = (Array.isArray(g.heroes) ? g.heroes : []).filter((h) => h && h.id && h.data && typeof h.data === 'object');
  if (!g.heroes.length) throw new Error('file');
  return g;
}

/* ---------------------------------------------------------------- the same sums without the browser's crypto (plain http) */

const K = [], H0 = []; { const pr = (n) => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; }, fr = (x) => ((x - Math.floor(x)) * 4294967296) | 0; for (let n = 2; K.length < 64; n++) if (pr(n)) { if (H0.length < 8) H0.push(fr(Math.sqrt(n))); K.push(fr(Math.cbrt(n))); } }
const W = new Int32Array(64);
function block(h, w) { // one round of SHA-256: 16 words into the state
  for (let i = 0; i < 64; i++) {
    if (i < 16) W[i] = w[i]; else { const a = W[i - 15], b = W[i - 2]; W[i] = (W[i - 16] + W[i - 7] + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ a >>> 3) + ((b >>> 17 | b << 15) ^ (b >>> 19 | b << 13) ^ b >>> 10)) | 0; }
  }
  let [a, b, c, d, e, f, g, x] = h;
  for (let i = 0; i < 64; i++) {
    const p = (x + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, q = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    x = g; g = f; f = e; e = (d + p) | 0; d = c; c = b; b = a; a = (p + q) | 0;
  }
  h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += x;
}
function pbkdf2(pw, salt, rounds) { // 32 bytes; passwords here are shorter than one block (64 bytes) or are hashed first
  const words = (u) => { const n = ((u.length + 8) >> 6) + 1, w = new Int32Array(n * 16); u.forEach((v, i) => { w[i >> 2] |= v << (24 - (i & 3) * 8); }); w[u.length >> 2] |= 0x80 << (24 - (u.length & 3) * 8); w[n * 16 - 1] = u.length * 8; return w; };
  if (pw.length > 64) { const h = Int32Array.from(H0), w = words(pw); for (let i = 0; i < w.length; i += 16) block(h, w.subarray(i, i + 16)); pw = new Uint8Array(32).map((_, i) => h[i >> 2] >>> (24 - (i & 3) * 8)); }
  const pad = (x) => { const w = new Int32Array(16).fill(x * 0x01010101); pw.forEach((v, i) => { w[i >> 2] ^= v << (24 - (i & 3) * 8); }); const h = Int32Array.from(H0); block(h, w); return h; }, I = pad(0x36), O = pad(0x5c);
  const m = new Int32Array(16), first = new Uint8Array(salt.length + 4); first.set(salt); first[salt.length + 3] = 1;
  const w1 = words(first); w1[w1.length - 1] = (64 + first.length) * 8; const h = Int32Array.from(I); for (let i = 0; i < w1.length; i += 16) block(h, w1.subarray(i, i + 16));
  const o = new Int32Array(8), T = new Int32Array(8); m[8] = 0x80000000 | 0; m[15] = 96 * 8;
  for (let r = 0; r < rounds; r++) { if (r) { h.set(I); for (let i = 0; i < 8; i++) m[i] = o[i]; block(h, m); } o.set(O); for (let i = 0; i < 8; i++) m[i] = h[i]; block(o, m); for (let i = 0; i < 8; i++) T[i] ^= o[i]; }
  return new Uint8Array(32).map((_, i) => T[i >> 2] >>> (24 - (i & 3) * 8));
}
const dbl = (v) => ((v << 1) ^ (v & 0x80 ? 0x11b : 0)) & 255, SB = new Uint8Array(256); { let p = 1, q = 1; do { p ^= dbl(p); q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 0x80) q ^= 9; const r = (n) => ((q << n) | (q >> (8 - n))) & 255; SB[p] = q ^ r(1) ^ r(2) ^ r(3) ^ r(4) ^ 0x63; } while (p !== 1); SB[0] = 0x63; }
function aes(key) { // AES-256: a function that encrypts one block
  const E = new Uint8Array(240); E.set(key); for (let i = 32, rc = 1; i < 240; i += 4) { let t = E.slice(i - 4, i); if (i % 32 === 0) { t = [SB[t[1]] ^ rc, SB[t[2]], SB[t[3]], SB[t[0]]]; rc = dbl(rc); } else if (i % 32 === 16) t = t.map((v) => SB[v]); for (let k = 0; k < 4; k++) E[i + k] = E[i - 32 + k] ^ t[k]; }
  return (inp) => {
    let s = inp.map((v, i) => v ^ E[i]);
    for (let r = 1; r <= 14; r++) {
      const t = new Uint8Array(16); for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) t[c * 4 + k] = SB[s[((c + k) % 4) * 4 + k]];
      if (r < 14) for (let c = 0; c < 16; c += 4) { const [a, b, d, e] = t.slice(c, c + 4), x = a ^ b ^ d ^ e; t[c] = a ^ x ^ dbl(a ^ b); t[c + 1] = b ^ x ^ dbl(b ^ d); t[c + 2] = d ^ x ^ dbl(d ^ e); t[c + 3] = e ^ x ^ dbl(e ^ a); }
      s = t.map((v, i) => v ^ E[r * 16 + i]);
    }
    return s;
  };
}
function gcm(on, key, nonce, bytes) {
  const E = aes(key), h = E(new Uint8Array(16)), ctr = new Uint8Array(16); ctr.set(nonce); ctr[15] = 1; const first = E(ctr), n = on ? bytes.length : bytes.length - 16;
  if (n < 0) throw new Error('short');
  const H = [0, 4, 8, 12].map((i) => (h[i] << 24 | h[i + 1] << 16 | h[i + 2] << 8 | h[i + 3]) | 0); let Y = [0, 0, 0, 0];
  const mix = (u) => { // Y = (Y ^ u) * H
    for (let i = 0; i < 4; i++) Y[i] ^= (u[i * 4] << 24 | u[i * 4 + 1] << 16 | u[i * 4 + 2] << 8 | u[i * 4 + 3]);
    let [a, b, c, d] = H; const Z = [0, 0, 0, 0];
    for (let i = 0; i < 128; i++) { if (Y[i >> 5] >>> (31 - (i & 31)) & 1) { Z[0] ^= a; Z[1] ^= b; Z[2] ^= c; Z[3] ^= d; } const l = d & 1; d = d >>> 1 | c << 31; c = c >>> 1 | b << 31; b = b >>> 1 | a << 31; a = a >>> 1; if (l) a ^= 0xe1000000; }
    Y = Z;
  };
  const out = new Uint8Array(on ? n + 16 : n), b = new Uint8Array(16);
  for (let i = 0, k = 2; i < n; i += 16, k++) { ctr[12] = k >>> 24; ctr[13] = k >>> 16; ctr[14] = k >>> 8; ctr[15] = k; const s = E(ctr), m = Math.min(16, n - i); b.fill(0); for (let j = 0; j < m; j++) { const v = bytes[i + j], x = v ^ s[j]; out[i + j] = x; b[j] = on ? x : v; } mix(b); }
  b.fill(0); new DataView(b.buffer).setUint32(12, n * 8); new DataView(b.buffer).setUint32(8, Math.floor(n / 536870912)); mix(b);
  const tag = first.map((v, i) => v ^ (Y[i >> 2] >>> (24 - (i & 3) * 8))); if (on) { out.set(tag, n); return out; }
  let bad = 0; for (let i = 0; i < 16; i++) bad |= tag[i] ^ bytes[n + i]; if (bad) throw new Error('password'); return out;
}
