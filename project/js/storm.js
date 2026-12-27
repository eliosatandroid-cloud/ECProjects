// v75: the open sea round a ship, and bad weather. For looks and sound only: nothing here touches the game's rules.
// The sea (region "shape": { "outside": "sea", "depth": metres from the deck to the water line, "floor": how deep one can look into the water, "hull": [[metres down, metres outwards], ...] }):
//   a dark floor, a haze, shadows of things that swim, and on top a see-through surface that drifts past and heaves a little, with foam along the hull.
// The weather (region "weather": { "rain": 0..1, "slant": [x, z] metres sideways for each metre of fall, "speed", "flash": [seconds from, to], "bright": 0..1, "spray": waves over the rail a second }).
import { mat4 } from './gl/math.js';
import * as Sfx from './sfx.js';
const R = Math.random, TAU = Math.PI * 2, P = 40, FALL = 13, WIDE = 26;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** A square of water, P metres wide, that fits on to itself on every side. tone(k): the colour for 0 = trough .. 1 = crest. iso: only what is higher than this (-1..1), cut off sharply; steep: only the fronts of the waves. */
function patch(r, step, high, tone, iso, turn = 0, steep = 0) {
  const n = P / step, H = [], wav = [[2, 1, 0.3], [4, -1, 1.7], [-3, 3, 4], [6, 2, 2.2], [8, -3, 5.1], [11, 2, 0.9]].map(([a, b, c]) => [a, b, c + turn * a * 1.7]), pos = [], nrm = [], col = [];
  const h = (x, z) => { let s = 0; wav.forEach(([a, b, c], i) => { s += Math.sin(((a * x + b * z) / P) * TAU + c) / (1 + i * 0.35); }); return s / 3.4; };
  for (let i = 0; i <= n; i++) { H.push([]); for (let j = 0; j <= n; j++) H[i].push(h(i * step + 0.35 * step * Math.sin(j * TAU / n * 3), j * step)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const T of [[[0, 0], [1, 1], [1, 0]], [[0, 0], [0, 1], [1, 1]]]) {
    let Q = T.map(([a, b]) => [(i + a) * step, H[i + a][j + b] * high, (j + b) * step, steep ? Math.min(H[i + a][j + b], steep * (H[i + a][j + b] - H[(i + a + n + Math.round(0.9 / step)) % n][j + b])) : H[i + a][j + b]]); const [A, B, C] = Q;
    if (iso !== undefined) { const K = []; Q.forEach((p, k) => { const q = Q[(k + 1) % 3], u = p[3] > iso, v = q[3] > iso; if (u) K.push(p); if (u !== v) { const t = (iso - p[3]) / (q[3] - p[3]); K.push(p.map((c, n) => c + (q[n] - c) * t)); } }); Q = K; if (Q.length < 3) continue; }
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1, s = N[1] < 0 ? -1 / l : 1 / l;
    for (let k = 1; k < Q.length - 1; k++) for (const p of [Q[0], Q[k], Q[k + 1]]) { pos.push(p[0], p[1], p[2]); nrm.push(N[0] * s, N[1] * s, N[2] * s); const c = tone(Math.max(0, Math.min(1, 0.5 + p[3] * 0.62))); col.push(c[0], c[1], c[2], 0); }
  }
  return r.createGeometry({ pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(col), count: pos.length / 3, min: [0, 0, 0], max: [P, 0, P] });
}
/** Streaks of rain in a box of WIDE x FALL x WIDE metres. */
function streaks(r, n, sl) {
  const pos = [], nrm = []; for (let i = 0; i < n; i++) { const x = R() * WIDE, z = R() * WIDE, y = R() * FALL, l = 0.7 + R() * 0.75, w = 0.011 + R() * 0.008; for (const [a, b] of [[w, -w], [w, w]]) { const p = [[x - a, y, z - b], [x + a, y, z + b], [x - sl[0] * l, y + l, z - sl[1] * l]]; for (const q of p) { pos.push(...q); nrm.push(0, 1, 0); } } }
  return r.createGeometry({ pos: new Float32Array(pos), nrm: new Float32Array(nrm), count: pos.length / 3, min: [0, 0, 0], max: [WIDE, FALL, WIDE] });
}

export const stormMethods = {
  /** How far down the water line is (m, below the deck), as it is right now. */
  seaDeep() { return ((this.world.region.shape || {}).depth || 3.4) - (this.world.region.sailing ? 0.16 * Math.sin(this.time * 0.75) + 0.07 * Math.sin(this.time * 1.9) : 0); },
  /** The line of the hull at the water: points and the direction outwards. off: metres outwards from the edge of the deck. */
  hullLine(off, w = this.world) {
    const A = new Set(); for (let i = 0; i < 168; i++) A.add((i / 168) * TAU - Math.PI); for (const e of w.rim || []) A.add(e.a); const L = [];
    for (const a of [...A].sort((p, q) => p - q)) { const c = Math.cos(a), s = Math.sin(a); let lo = 1, hi = w.half * 1.6; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (w.overEdge(c * m, s * m) > 0) hi = m; else lo = m; } const x = c * lo, z = s * lo, e = 0.6, dx = w.overEdge(x + e, z) - w.overEdge(x - e, z), dz = w.overEdge(x, z + e) - w.overEdge(x, z - e), l = Math.hypot(dx, dz) || 1; const q = { x, z, nx: dx / l, nz: dz / l }, p = this.hullOut(q, off); L.push({ ...q, x: p[0], z: p[1] }); }
    return L;
  },
  /** A spot that lies `o` metres outwards of a point of the line; inwards never past the middle line (at the bow both sides meet there). */
  hullOut(e, o) { const k = o < 0 && e.z * (e.z + e.nz * o) < 0 ? Math.abs(e.z / (e.nz * o)) : 1; return [e.x + e.nx * o * k, e.z + e.nz * o * k]; },
  /** How far outwards (below 0: inwards) the hull is, y metres below the deck. */
  hullAt(y, w = this.world) { const H = w.region.shape.hull || [[0, 0.1], [9, -4]]; let k = 1; while (k < H.length - 1 && H[k][0] < y) k++; const a = H[k - 1], b = H[k], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))), s = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * (0.5 * t + 0.5 * s); },

  /** The planks of the hull, from the deck to the keel (into the mesh of the ground: tri(a, b, c, colour, direction)). */
  layHull(at, rgb, w = this.world, deep = 99) {
    const S = w.region.shape, L = this.hullLine(0, w), D = S.hull[S.hull.length - 1][0], rows = 19, wood = rgb(S.wood || '#5a3b28'), wood2 = rgb(S.wood2 || '#6e4a31'), low = rgb(S.low || '#2c211f'), gilt = rgb(S.gilt || '#b8863a'), n = L.length;
    for (let i = 0; i < n; i++) {
      const p = L[i], q = L[(i + 1) % n], M = at((p.x + q.x) / 2, (p.z + q.z) / 2); if (Math.hypot(p.x - q.x, p.z - q.z) < 0.02) continue;
      for (let k = 0; k < rows; k++) {
        const y0 = (k / rows) * D, y1 = ((k + 1) / rows) * D; if (y0 > deep) break; const a = this.hullAt(y0, w), b = this.hullAt(y1, w), out = 0.05 * (k & 1), V = (e, o, y) => { const p = this.hullOut(e, o + out); return [p[0], -y, p[1]]; }, h = Math.abs(Math.sin(k * 12.9898 + Math.floor(i / 7) * 78.233) * 43758.5) % 1;
        const c = (k === 3 ? gilt : y0 > S.depth - 0.9 ? low : mix(wood, wood2, k & 1 ? 0.25 : 0.8)).map((v) => v * (0.88 + 0.22 * h)), way = [p.nx + q.nx, 2 * (a - b) / (y1 - y0) * -0.5, p.nz + q.nz], A = V(p, a, y0), B = V(q, a, y0), C = V(q, b, y1), E = V(p, b, y1); M.tri(A, B, C, c, way, 0.35); M.tri(A, C, E, c, way, 0.35);
      }
    }
  },

  seaParts() {
    const w = this.world; if (this.sea && this.sea.w === w) return this.sea; const r = this.r, S = w.region.shape, W = w.region.water || {}, c = [W.color || '#10283a', W.color2 || '#173a50', W.shallow || '#245468', W.foam || '#bfe0ea', W.deep || '#040a12'].map(hex);
    if (this.sea) for (const g of this.sea.all) r.freeGeometry(g);
    const o = this.hullAt(S.depth), L = this.hullLine(o), pos = [], nrm = [], n = L.length; let run = 0;
    const wd = (k) => 0.4 + 0.2 * Math.sin(k * 0.9) + 0.13 * Math.sin(k * 1.7 + 1) + 0.08 * Math.sin(k * 3.1); // (k: metres along the hull)
    for (let i = 0; i < n; i++) { const p = L[i], q = L[(i + 1) % n], len = Math.hypot(q.x - p.x, q.z - p.z), cut = Math.max(1, Math.ceil(len / 0.45)), at = (t, u) => [p.x + (q.x - p.x) * t + (p.nx + (q.nx - p.nx) * t) * u, 0, p.z + (q.z - p.z) * t + (p.nz + (q.nz - p.nz) * t) * u];
      for (let k = 0; k < cut; k++) { const t = k / cut, v = (k + 1) / cut, a = wd(run + len * t), b = wd(run + len * v); for (const V of [at(t, -0.3), at(v, -0.3), at(v, b), at(t, -0.3), at(v, b), at(t, a)]) { pos.push(...V); nrm.push(0, 1, 0); } } run += len; }
    const G = { min: [0, 0, 0], max: [0, 0, 0] }, B = w.half + 60, seam = { pos: new Float32Array(pos), nrm: new Float32Array(nrm), count: pos.length / 3, ...G };
    const low = patch(r, 2.5, 0.3, (k) => mix(c[4], c[0], k * 0.7)), mid = patch(r, 1.25, 0.2, () => mix(c[0], c[1], 0.55), 0.1, 2), top = patch(r, 2.5, 0.3, (k) => mix(c[0], c[1], k)), crest = patch(r, 1, 0.3, (k) => mix(c[1], c[2], (k - 0.5) * 2), 0.16), white = patch(r, 0.625, 0.32, () => c[3], 0.33, 0, 1.15), foam = r.createGeometry(seam);
    return (this.sea = { w, low, mid, top, crest, white, foam, all: [low, mid, top, crest, white, foam], o, line: L, bow: L.filter((e) => e.nx > 0.35 && e.x > w.half * 0.5), B, deep: c[4],
      fish: Array.from({ length: 7 }, (_, i) => ({ x: (R() * 2 - 1) * B, z: (i & 1 ? 1 : -1) * (w.half * 0.5 + 3 + R() * 18), l: 1.2 + R() * 1.8, v: 1 + R() * 2.4, p: R() * 9 })), big: { x: 1e3, z: 0, s: 1, next: this.time + 9 } });
  },

  /** Drawn over the finished solid picture and before all effects. */
  drawSea(m) {
    const w = this.world; if (!w || !w.region.sailing) return; const r = this.r, S = this.seaParts(), D = this.seaDeep(), floor = (w.region.shape.floor || 7) + 2, t = this.time, d = this.seaDt || 0; r.effectsBegin(); r.lift(false);
    const tiles = (geo, y, vx, vz, alpha, glow) => { const ox = (t * vx) % P, oz = (t * vz) % P, n = Math.ceil(S.B / P) + 1; for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const x = i * P + ox, z = j * P + oz; if (!this.boxIn(x, y, z, P)) continue; mat4.compose(m, x, y, z, 0, 0, 0, 1, 1, 1); r.draw(geo, m, null, { glow, alpha, solidBlend: true }); } };
    tiles(S.low, -D - floor, -2.2, 0.15, 0.985, 0.25); tiles(S.mid, -D - floor * 0.5, -3.1, 0.3, 0.5, 0.2); // (the nearer, the faster)
    const dark = [0.004, 0.012, 0.022], blob = (x, z, a, l, b, y, al) => { mat4.compose(m, x, y, z, 0, -a, 0, l, 1, b); r.draw(this.disc, m, dark, { glow: 1, alpha: al, solidBlend: true }); };
    for (const f of S.fish) { f.x -= f.v * d; if (f.x < -S.B) f.x = S.B; if (!this.inView(f.x, f.z, 140)) continue; const a = Math.PI + 0.25 * Math.sin(t * 0.6 + f.p), k = Math.sin(t * 5 + f.p) * 0.35; blob(f.x, f.z, a, f.l, f.l * 0.26, -D - 1.6, 0.55); blob(f.x - Math.cos(a) * f.l * 1.15, f.z - Math.sin(a) * f.l * 1.15, a + k, f.l * 0.42, f.l * 0.2, -D - 1.6, 0.5); }
    { const q = S.big; if (t > q.next) { q.s = R() < 0.5 ? 1 : -1; q.x = Math.min(S.B, this.cam.x + 40); q.z = q.s * (w.half * 0.47 + 9 + R() * 7); q.next = t + 45 + R() * 40; } if (q.x > -S.B) { q.x -= 3.4 * d; if (this.inView(q.x, q.z, 420)) { blob(q.x, q.z, 0, 5.2, 2.1, -D - 2.6, 0.6); blob(q.x - 3.6, q.z, 0, 3, 1.5, -D - 2.6, 0.55); for (let i = -2; i <= 2; i++) for (let k = 0; k < 3; k++) blob(q.x + 5 + k * 2.6, q.z + i * (0.7 + k * 0.42) + Math.sin(t * 1.4 + i + k) * 0.5, Math.sin(t * 1.4 + i + k + 0.8) * 0.35, 1.6, 0.42 - k * 0.1, -D - 2.6, 0.45); } } } // (something very big passes below)
    tiles(S.top, -D, -5.6, 0.5, 0.36, 0.12); tiles(S.crest, -D + 0.02, -5.6, 0.5, 0.42, 0.15); tiles(S.white, -D + 0.05, -5.6, 0.5, 0.4, 0.3);
    for (const [k, a] of [[1, 0.4 + 0.12 * Math.sin(t * 1.3)], [1.006 + 0.006 * Math.sin(t * 0.9), 0.24]]) { mat4.compose(m, 0, -D + 0.06, 0, 0, 0, 0, k, 1, k); r.draw(S.foam, m, [0.76, 0.9, 0.96], { glow: 0.55, alpha: a, solidBlend: true }); }
    r.lift(true); r.effectsEnd();
  },
  /** Is any part of a square (from x, z on, l wide, at height y) on the screen? */
  boxIn(x, y, z, l) { const r = this.r; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [u, v] of [[x, z], [x + l, z], [x, z + l], [x + l, z + l]]) { const p = r.project(u, y, v); a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return b > -20 && a < r.cssW + 20 && d > -20 && c < r.cssH + 20; },

  /* ------------------------------------------------------------ the storm */

  updateStorm(dt) {
    this.seaDt = dt; const w = this.world, C = w && w.region.weather; if (!C) { if (this.storm) { this.stormLight(0); this.storm = null; } return; }
    const S = this.storm && this.storm.w === w ? this.storm : (this.storm = { w, next: 5 + R() * 6, f: 0, hush: 0, spray: 2, drops: [], acc: 0 }), live = !this.menu && !this.photo, q = this.gfx.particles, F = C.flash || [11, 24], cam = this.cam;
    // lightning, now and then: a glow over everything, a bolt far out over the water, and the thunder after it
    S.next -= dt; if (S.next <= 0) { S.next = F[0] + R() * (F[1] - F[0]); S.f = 1; S.again = R() < 0.5 ? 0.16 : 0; S.boom = 0.35 + R() * 1.3; let x = 0, z = 0, at = false; for (let k = 0; k < 30 && !at; k++) { const a = R() * TAU, d = 13 + R() * 16; x = cam.x + Math.cos(a) * d; z = cam.z + Math.sin(a) * d; at = this.r.project(x, 0, z)[1] < this.r.cssH * 0.42 && (!w.region.sailing || w.outBy(x, z) > 5); }
      if (at) { // (no open water at the top of the screen: only the glow and the thunder)
         const y = w.region.sailing ? -this.seaDeep() : 0, c = [0.82, 0.9, 1], b = [x + (R() - 0.5) * 3, 9, z + (R() - 0.5) * 3]; this.jag(x + (R() - 0.5) * 8, 30, z + (R() - 0.5) * 8, ...b, c, 1.7, 1.1, 0.34, 9); this.jag(...b, x, y, z, c, 1.4, 0.7, 0.34, 6); this.jag(...b, x + 4 - R() * 8, 3, z + 4 - R() * 8, c, 0.7, 0.8, 0.26, 5); this.lights.flash(x, z, 12, c, 1.2, 0.5); if (w.region.sailing) this.burst(x, y + 0.3, z, [0.75, 0.93, 1], Math.round(24 * q), 7, 0.8, 0.3); } }
    if (S.again && (S.again -= dt) <= 0) { S.again = 0; S.f = 0.6; } if (S.boom && (S.boom -= dt) <= 0) { S.boom = 0; if (live) Sfx.play('thunder', { vol: 0.32 + R() * 0.25 }); }
    S.f = Math.max(0, S.f - dt * 3.4); this.stormLight(S.f * S.f * (C.bright === undefined ? 0.8 : C.bright));
    if (live && (S.hush -= dt) <= 0) { S.hush = 0.72; Sfx.play('rain', { vol: 0.8 * (C.rain || 1) }); }
    // drops that burst on the deck and on the water
    if (q > 0) { S.acc += dt * 46 * q * (C.rain || 1); while (S.acc >= 1) { S.acc--; const x = cam.x + (R() - 0.5) * 34, z = cam.z + (R() - 0.5) * 34, o = w.region.sailing ? w.overEdge(x, z) : -1; if (o > -0.4 && o < 1.5) continue; const y = o > 0 ? -this.seaDeep() + 0.08 : 0.05; if (S.drops.length < 34) S.drops.push({ x, y, z, t: 0 }); if (o <= 0) this.emit(x, 0.08, z, (R() - 0.5) * 1.4, 1.5 + R(), (R() - 0.5) * 1.4, 0.22, 0.05, [0.75, 0.86, 0.95], 1); } }
    S.drops = S.drops.filter((d) => (d.t += dt * 3.2) < 1);
    // a wave breaks against the side and throws spray over the rail
    if (C.spray && q > 0 && w.region.sailing && (S.spray -= dt * C.spray) <= 0) { S.spray = 0.6 + R() * 0.9; const L = this.seaParts().line, e = L[Math.floor(R() * L.length)], y = -this.seaDeep(); if (this.inView(e.x, e.z, 60)) { for (let i = 0; i < 9 * q; i++) { const s = (R() - 0.5) * 3.4; this.emit(e.x - e.nz * s + e.nx * 0.5, y + 0.5, e.z + e.nx * s + e.nz * 0.5, -e.nx * (1 + R() * 2.4) - 1.2, 8 + R() * 4.5, -e.nz * (1 + R() * 2.4), 1.3 + R() * 0.4, 0.14 + R() * 0.12, [0.84, 0.94, 1], 1); } this.cloud(e.x + e.nx * 0.6, y + 0.4, e.z + e.nz * 0.6, 4, 1, { speed: 1.4, vy: 3, r0: 0.3, r1: 0.95, dur: 0.95, c0: [0.95, 0.99, 1], c1: [0.7, 0.88, 0.95], from: 0.1 }); if (live && R() < 0.4) Sfx.play('splash', { x: e.x, z: e.z, vol: 0.4 }); } }
  },
  /** For a moment the sky is brighter. (setLight makes new colours: then those are the ones to go back to.) */
  stormLight(f) {
    const L = this.r.light, B = this.stormBase; if (!B || L.sky !== B.sky1) this.stormBase = { sky0: L.sky, sun0: L.sun, sky1: L.sky, sun1: L.sun, f: 0 };
    const S = this.stormBase; if (Math.abs(f - S.f) < 0.004) return; S.f = f; const up = (c, k, t) => [c[0] + t[0] * k, c[1] + t[1] * k, c[2] + t[2] * k]; L.sky = S.sky1 = f ? up(S.sky0, f, [0.42, 0.62, 1]) : S.sky0; L.sun = S.sun1 = f ? up(S.sun0, f, [0.26, 0.4, 0.62]) : S.sun0;
  },
  drawStorm(m) {
    const S = this.storm, C = S && this.world.region.weather; if (!C || S.w !== this.world || !(this.gfx.particles > 0) || this.photo) return; const r = this.r, sl = C.slant || [-0.3, 0.05]; r.lift(false);
    const A = this.rainGeo || (this.rainGeo = [streaks(r, 105, sl), streaks(r, 105, sl)]), fall = (this.time * (C.speed || 21)) % FALL, x0 = Math.floor((this.cam.x - 24) / WIDE), z0 = Math.floor((this.cam.z - 24) / WIDE), a = (0.3 + 0.35 * S.f) * Math.min(1, (C.rain || 1) + 0.2);
    for (let i = x0; i <= x0 + 2; i++) for (let j = z0; j <= z0 + 2; j++) { if (!this.boxIn(i * WIDE - 3, 0, j * WIDE - 3, WIDE + 6) && !this.boxIn(i * WIDE - 3, FALL * 0.6, j * WIDE - 3, WIDE + 6)) continue; for (let k = 0; k < 2; k++) { const d = fall - k * FALL; mat4.compose(m, i * WIDE + sl[0] * d, -d - 1, j * WIDE + sl[1] * d, 0, 0, 0, 1, 1, 1); for (let g = 0; g < (this.gfx.particles > 0.55 ? 2 : 1); g++) r.draw(A[g], m, [0.74, 0.85, 0.97], { glow: 1, alpha: a, solidBlend: true }); } }
    for (const d of S.drops) { const k = 0.06 + d.t * 0.24; mat4.compose(m, d.x, d.y, d.z, 0, 0, 0, k, 1, k); r.draw(this.thinRing, m, [0.8, 0.9, 1], { glow: 1, alpha: 0.5 * (1 - d.t), solidBlend: true }); } r.lift(true);
  },
};
