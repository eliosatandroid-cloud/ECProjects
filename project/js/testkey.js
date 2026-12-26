// v72: the password of the test setting "Unlock all regions and difficulties". Only a fingerprint of it is kept here, never the password itself.
// To set another one: node -e "import('./js/testkey.js').then((m) => console.log(m.fingerprint(m.testKey('new password'))))" and put what it prints into PRINT.
const PRINT = 'c8075c76e392749a3abcc4af8a1fc33005f27070cfe5d14d1db27f452c776fdb';

const K = []; { const f = (x) => ((x - Math.floor(x)) * 4294967296) | 0; for (let n = 2; K.length < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) K.push(f(Math.cbrt(n))); } }
/** SHA-256 of a short text, as 64 hex digits (the browser's own one is missing on plain http pages). */
export function sha256(text) {
  const src = new TextEncoder().encode(text), n = ((src.length + 72) >> 6) << 6, b = new Uint8Array(n), v = new DataView(b.buffer), H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], W = new Int32Array(64), rot = (x, k) => (x >>> k) | (x << (32 - k));
  b.set(src); b[src.length] = 0x80; v.setUint32(n - 4, src.length * 8);
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = v.getInt32(o + i * 4); for (let i = 16; i < 64; i++) { const x = W[i - 15], y = W[i - 2]; W[i] = (W[i - 16] + (rot(x, 7) ^ rot(x, 18) ^ (x >>> 3)) + W[i - 7] + (rot(y, 17) ^ rot(y, 19) ^ (y >>> 10))) | 0; }
    let [A, B, C, D, E, F, G, I] = H;
    for (let i = 0; i < 64; i++) { const t = (I + (rot(E, 6) ^ rot(E, 11) ^ rot(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + W[i]) | 0, u = ((rot(A, 2) ^ rot(A, 13) ^ rot(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0; I = G; G = F; F = E; E = (D + t) | 0; D = C; C = B; B = A; A = (t + u) | 0; }
    [A, B, C, D, E, F, G, I].forEach((x, i) => { H[i] = (H[i] + x) | 0; });
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
/** What the save remembers instead of the password (worked out slowly on purpose: guessing takes long). */
export function testKey(password) { let k = `htm-test|${String(password).trim()}`; for (let i = 0; i < 4000; i++) k = sha256(k); return k; }
export const fingerprint = (key) => sha256(`htm|${key}`);
export const isTestKey = (key) => typeof key === 'string' && key.length === 64 && fingerprint(key) === PRINT;
