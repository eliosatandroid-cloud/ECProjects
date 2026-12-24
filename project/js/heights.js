// v47: high ground. A region's "plateau" lifts the middle of the map: a flat top with sheer cliffs round it, and slopes that lead up.
//   "plateau": { "height": 3.2 (metres), "size": 0.44 (share of the half map), "at": [0, 0], "points": 13, "jag": 0.12,
//                "slopes": ["n", "e", "w"], "slopeWide": 3.3, "slopeLong": 5 (tiles), "slopeWander": 1 (0: straight and even), "rock": colour, "rock2": colour, "bands": [colours of the layers, top to bottom], "top": colour, "top2": colour }
// The rules still play on flat tiles: cliffs are tiles that nobody walks on, slopes are tiles where nothing is built. What the height changes:
//   - a shot needs a clear line in all three directions, climbs or drops to its target, and breaks on a cliff in its way;
//   - blows, blasts and novas reach up and down as far as data/game.json "height" says ("level": 2 metres);
//   - the lower the target lies below the shooter, the farther a shot carries, and the other way round ("straight" and "high" for what is thrown in an arc).
// The drawing gets the heights as a small picture (gl: setHeights), so rings, shadows and decals lie on the slopes.
import { outline } from './shape.js';
import { cutPoly, edgeLines } from './terrain.js';

export const CLIFF = 8;
const FREE = 0, KEEP = 4, SIDE = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const LEVEL = 1.7; // metres: how far above or below a body a shot may pass and still hit
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The heights of a world. */
class Heights {
  constructor(C, half, tile, tileOf, rand) {
    this.C = C; this.top = C.height || 3.2; const O = outline({ points: 13, jag: 0.12, ...C, stretch: C.stretch }, rand), R = (C.size || 0.44) * half, at = C.at || [0, 0];
    this.cx = at[0] * half; this.cz = at[1] * half;
    const P = O.P.map(([x, z]) => ({ x: x * R, z: z * R, a: Math.atan2(z, x) })).sort((p, q) => p.a - q.a), n = P.length;
    this.rim = P.map((p, k) => { const q = P[(k + 1) % n], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; return { a: p.a, nx: dz / l, nz: -dx / l, d: (dz * p.x - dx * p.z) / l }; });
    this.reach = Math.max(...P.map((p) => Math.hypot(p.x, p.z)));
    // slopes (v48): each winds its way down, wider here and narrower there, and spreads out at its foot; it starts where its whole width is still on the top
    const wide = (C.slopeWide || 3.3) * tile / 2, long = C.slopeLong || 5, W = C.slopeWander === undefined ? 1 : C.slopeWander, amp = (a, b) => (rand() < 0.5 ? -1 : 1) * (a + rand() * (b - a)) * W; this.slopes = [];
    for (const s of C.slopes || ['n', 'e', 'w']) {
      const [ux, uz] = SIDE[s], alongX = !!ux, sg = ux + uz, mid = (alongX ? this.cz : this.cx) + (rand() - 0.5) * R * 0.5, c = alongX ? this.cx : this.cz, w0 = wide + 1.2;
      const u = (v, w) => (alongX ? this.edge(c + sg * v, w) : this.edge(w, c + sg * v)); let e = R * 1.5; while (e > 2 && Math.max(u(e, mid - w0), u(e, mid), u(e, mid + w0)) > -0.3) e -= 0.25;
      const a = -half + Math.floor((sg * (c + sg * e) + half) / tile) * tile, len = Math.max(3, Math.round(long * (1 + (rand() - 0.5) * 0.35 * W))) * tile; // (in steps of a tile, measured along the way out)
      this.slopes.push({ alongX, sg, a, b: a + len, side: s, mid, wide, w: [amp(1.2, 2.3), amp(0.25, 0.5), rand() * 6.3, rand() * 6.3, 0.5 * W, 0.35 * W, (0.9 + rand() * 1.3) * W, amp(0.012, 0.032)] });
    }
  }
  /** How far outside the edge of the top a spot is (below 0: on it). */
  edge(x, z) {
    x -= this.cx; z -= this.cz; const R = this.rim, a = Math.atan2(z, x); let k = R.length - 1; if (a >= R[0].a) { let lo = 0, hi = R.length - 1; if (a < R[hi].a) { while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m].a <= a) lo = m; else hi = m; } k = lo; } }
    return R[k].nx * x + R[k].nz * z - R[k].d;
  }
  /** How far along a slope a spot is (0 = at the top .. 1), where the middle of the way is there, and how far its sides are from it. */
  along(s, x, z) { return ((s.alongX ? x : z) * s.sg - s.a) / (s.b - s.a); }
  middle(s, t) { return s.mid + s.w[0] * Math.sin(t * 4.4) + s.w[1] * Math.sin(t * 9.1); }
  halfWidth(s, t) { return s.wide + s.w[4] * (1 + Math.sin(t * 5.3 + s.w[2])) + s.w[5] * (1 + Math.sin(t * 13 + s.w[3])) * 0.5 + s.w[6] * t * t * t; }
  /** Metres outside the side of a slope (below 0: on it), for a spot between its two ends. */
  beside(s, x, z) { const t = clamp(this.along(s, x, z), 0, 1); return Math.abs((s.alongX ? z : x) - this.middle(s, t)) - this.halfWidth(s, t); }
  /** The slope a spot lies on, or null. */
  slopeAt(x, z, pad = 0) { for (const s of this.slopes) { const u = (s.alongX ? x : z) * s.sg; if (u >= s.a - pad && u <= s.b + pad && this.beside(s, x, z) <= pad) return s; } return null; }
  onSlope(s, x, z) { const t = clamp(this.along(s, x, z), 0, 1); return this.top * (1 - t + s.w[7] * Math.sin(t * Math.PI * 4) + 0.03 * Math.sin(t * Math.PI * 2)); }
  /** The height of the ground. */
  y(x, z) {
    const s = this.slopeAt(x, z); if (s) return this.onSlope(s, x, z);
    const dx = x - this.cx, dz = z - this.cz; if (dx * dx + dz * dz > this.reach * this.reach) return 0; return this.edge(x, z) <= 0 ? this.top : 0;
  }
}

export const heightMethods = {
  /** Called while the map is built: works out the heights and marks the cliffs and slopes on the tiles. */
  raisePlateau(rand) {
    const C = this.region.plateau; this.heights = null; if (!C) return; const N = this.N, cells = this.cells, base = cells.slice();
    for (let k = 0; ; k++) { // (a slope that came out too narrow for a big boss: once more, with less of a bend)
      const H = this.heights = new Heights(k ? { ...C, slopeWander: (C.slopeWander === undefined ? 1 : C.slopeWander) * Math.max(0, 1 - k * 0.12) } : C, this.half, this.tile, (v) => this.tileOf(v), rand);
      cells.set(base); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (cells[j * N + i] === FREE) cells[j * N + i] = this.liesOn(H, this.tx(i), this.tx(j));
      if (k > 8 || H.slopes.every((s) => this.slopeOpen(H, s))) return;
    }
  },
  /** What a tile is, by what lies under 25 spots of it: FREE (level ground), KEEP (a slope) or CLIFF. */
  liesOn(H, x, z) {
    if (H.edge(x, z) < -3 && !H.slopeAt(x, z, 2)) return FREE; const h = this.tile / 4; let top = 0, low = 0, lo = 9, hi = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const p = x + a * h, q = z + b * h, s = H.slopeAt(p, q); if (s) { const y = H.onSlope(s, p, q); if (y < lo) lo = y; if (y > hi) hi = y; continue; }
      const f = H.edge(p, q), g = H.slopeAt(p, q, 0.7); if (f < -0.2) top++; else if (f > 1.15 && !(g && H.onSlope(g, p, q) > 0.45)) low++; else return CLIFF;
    }
    if (lo > 8) return top && low ? CLIFF : FREE; if (top && low) return CLIFF; return (top && H.top - lo > 0.5) || (low && hi > 0.5) ? CLIFF : KEEP;
  },
  /** Can something two tiles wide get from the top to the plain on this slope? */
  slopeOpen(H, s) {
    const N = this.N, T = this.tile, ok = (i, j) => { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const c = this.cellAt(i + a, j + b); if (c !== FREE && c !== KEEP) return false; } return true; };
    const U = (i, j) => (s.alongX ? this.tx(i) : this.tx(j)) * s.sg, q = [], seen = new Uint8Array(N * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (U(i, j) < s.a - T && U(i, j) > s.a - 4 * T && Math.abs((s.alongX ? this.tx(j) : this.tx(i)) - s.mid) < 6 && ok(i, j)) { seen[j * N + i] = 1; q.push(j * N + i); }
    while (q.length) { const k = q.pop(), i = k % N, j = (k / N) | 0; if (U(i, j) > s.b + T) return true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + a, r = j + b, kk = r * N + p; if (!this.inGrid(p, r) || seen[kk] || U(p, r) < s.a - 4 * T || !ok(p, r)) continue; seen[kk] = 1; q.push(kk); } } return false;
  },
  /** Is a cliff or a slope within `d` tiles? (Nothing that blocks may stand there: a big boss has to get through between.) */
  nearCliff(i, j, d = 2) {
    if (!this.heights) return false; for (let a = i - d; a <= i + d; a++) for (let b = j - d; b <= j + d; b++) if (this.cellAt(a, b) === CLIFF || this.heights.slopeAt(this.tx(a), this.tx(b))) return true; return false;
  },
  /** The height of the ground at a spot (0 where there is no high ground). */
  groundY(x, z) { return this.heights ? this.heights.y(x, z) : 0; },
  /** Do two spots lie on about the same level? */
  sameLevel(x0, z0, x1, z1) { return !this.heights || Math.abs(this.heights.y(x0, z0) - this.heights.y(x1, z1)) <= this.blowReach(); },
  /** How far up or down a blow, a blast or a nova reaches. */
  blowReach() { const C = this.G.height || {}; return (C.level === undefined ? 2 : C.level) + 1e-3; },
  /** v48: how much farther (or less far) a shot carries: 1 on the level. kind: 'straight' (arrows, bolts, orbs) or 'high' (thrown in an arc, or raining down). */
  carry(x0, z0, x1, z1, kind) {
    const H = this.heights; if (!H || !kind) return 1; const C = this.G.height || {}, k = kind === 'high' ? (C.high === undefined ? 0.08 : C.high) : C.straight === undefined ? 0.04 : C.straight;
    return clamp(1 + k * (H.y(x0, z0) - H.y(x1, z1)), C.least || 0.5, C.most || 1.6);
  },
  /** ... between two bodies. */
  carryTo(a, b, kind) { return this.heights ? this.carry(a.x, a.z, b.x, b.z, kind) : 1; },
  carryMost() { return this.heights ? (this.G.height || {}).most || 1.6 : 1; },
  /** A straight line of fire over the ground, from `up` metres above one spot to 0.9 m above another: does no cliff stand in it? */
  lineOver(x0, z0, x1, z1, up = 1.2) {
    const H = this.heights; if (!H) return true; const a = H.y(x0, z0) + up, b = H.y(x1, z1) + 0.9, L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.35); if (Math.min(a, b) > H.top) return true;
    for (let k = 1; k < n; k++) { const t = k / n; if (H.y(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) > a + (b - a) * t + 0.05) return false; } return true;
  },

  /* ------------------------------------------------ shots climb and drop to their target */

  /** A shot that has just been let fly: who is it for? Its height is its own (as over flat ground) on top of a base that goes from the shooter's level to the target's. */
  aimShot(p) {
    if (p.hb !== undefined) return; const H = this.heights;
    if (p.kind === 'lob') { p.hb = H.y(p.sx, p.sz); p.ht = H.y(p.ex, p.ez); return; }
    const v = Math.hypot(p.vx, p.vz) || 1, ux = p.vx / v, uz = p.vz / v; p.ry = p.y; p.hb = H.y(p.x - ux * 0.6, p.z - uz * 0.6); p.hl = 0; p.ht = p.hb; if (p.wire) { p.ry = p.y - p.hb; if (p.ry < 0.2 || p.ry > 3.2) { p.hb = Math.max(0, p.y - 1.2); p.ry = p.y - p.hb; } }
    let best = p.kind === 'homing' ? this.enemies.get(p.target) : null;
    if (!best) { // the first one that stands in its way
      let bd = (p.left || 14) * this.carryMost(); const look = (o, r) => { const dx = o.x - p.x, dz = o.z - p.z, d = dx * ux + dz * uz; if (d > 0 && d < bd && Math.abs(dx * uz - dz * ux) < r + 0.7) { bd = d; best = o; } };
      if (p.owner === 'enemy') { for (const P of this.players.values()) if (!P.hero.dead) look(P.hero, P.hero.r); for (const m of this.minions.values()) if (!m.down) look(m, m.r); if (!best) { for (const t of this.towers.values()) look(t, 0.9); for (const c of this.caverns) look(c, c.half); } } else for (const e of this.enemies.values()) look(e, e.r);
    }
    if (best) { p.hl = Math.hypot(best.x - p.x, best.z - p.z); p.ht = H.y(best.x, best.z); }
    if (p.left) { const f = best ? this.carry(p.x - ux * 0.6, p.z - uz * 0.6, best.x, best.z, 'straight') : this.carry(p.x - ux * 0.6, p.z - uz * 0.6, p.x + ux * p.left, p.z + uz * p.left, 'straight'); p.left *= f; } // v48: farther downhill, less far uphill
    p.y = p.ry + p.hb;
  },
  /** Moves a shot up or down as it flies on by `step` metres. False: it hit a cliff. */
  rideShot(p, step) {
    const H = this.heights; if (p.kind === 'homing') { const e = this.enemies.get(p.target); if (e) { p.hl = Math.hypot(e.x - p.x, e.z - p.z) + step; p.ht = H.y(e.x, e.z); } }
    if (p.hl > 0) { p.hb += (p.ht - p.hb) * Math.min(1, step / p.hl); p.hl -= step; }
    const g = H.y(p.x, p.z), over = g - p.hb; if (over > 0 && over < 0.75 && p.hl <= 0) p.hb = g; // (up a slope it hugs the ground)
    p.y = p.ry + p.hb; return g <= p.hb + p.ry + 0.15;
  },
  /** Is this shot at the height of whoever stands at that spot? */
  shotLevel(p, x, z) { return p.hb === undefined || Math.abs(p.hb - this.heights.y(x, z)) < LEVEL; },
};

/* ------------------------------------------------------------ the ground's mesh */

/** Lays the ground of a map with high ground. S: { cell, x0, n (points a side), at(x, z), colour(x, z), noise, rgb, mix }. Returns { skip(x, z): is this cell done here?, shade: a mesh of the cliffs that throws their shadow } */
export function highGround(w, S, shade) {
  const H = w.heights, C = H.C, { at, noise, rgb, mix } = S, top = H.top, rockA = rgb(C.rock || '#b5673f'), rockB = rgb(C.rock2 || '#8a4630'), bands = (C.bands || ['#c98350', '#a9552f', '#d39a63', '#94452b', '#b8683c']).map((c) => rgb(c)), tA = rgb(C.top || '#cf9a5e'), tB = rgb(C.top2 || '#bd8148'), path = rgb(C.path || '#c79a68');
  const topCol = (x, z) => { const n = noise(x * 0.14 + 40, z * 0.14) * 0.65 + noise(x * 0.5, z * 0.5 + 12) * 0.35, near = clamp(1 + H.edge(x, z) / 1.6, 0, 1) * 0.55; return mix(mix(tA, tB, n), rockA, near * (0.6 + 0.8 * noise(x * 0.9, z * 0.9))); };
  const slopeCol = (x, z, s) => { const u = H.along(s, x, z), v = s.alongX ? z : x, e = -H.beside(s, x, z) + (noise(x * 0.45 + 9, z * 0.45) - 0.5) * 1.6, rut = Math.abs(Math.abs(v - H.middle(s, u)) - 0.75), c = mix(path, mix(tA, tB, noise(x * 0.4, z * 0.4)), clamp(0.9 - e * 0.55, 0, 0.8)); const st = 1 - 0.09 * clamp(1 - rut * 2.4, 0, 1); return mix(mix(c, S.colour(x, z), clamp((u - 0.78 + 0.25 * noise(x * 0.6, z * 0.6)) * 3, 0, 0.8)), topCol(x, z), clamp(1.05 - u * 3.2 + (noise(x * 0.5 + 3, z * 0.5) - 0.5) * 0.7 * clamp(u * 12, 0, 1), 0, 1)).map((q) => q * st * (0.95 + 0.1 * noise(x * 1.3, z * 1.3))); };
  const brink = [], flank = new Map(H.slopes.map((s) => [s, [[], []]]));
  const level = (R, m, mx, mz) => { // a piece of ground beside the slopes: the top, the plain, or the edge between them
    const f = R.map((q) => H.edge(q[0], q[1])), P = R.map((q) => [q[0], q[1]]); if (Math.max(...f) <= 0) { m.poly(P, top, P.map((p) => topCol(p[0], p[1]))); return; } // (v49: the colours flow into each other) if (Math.min(...f) >= 0) { m.poly(P, 0, S.colour(mx, mz)); return; }
    const cut = cutPoly(R.map((q, i) => [q[0], q[1], f[i]])); if (cut.a.length > 2) m.poly(cut.a, top, cut.a.map((p) => topCol(p[0], p[1]))); if (cut.b.length > 2) m.poly(cut.b, 0, S.colour(mx, mz)); for (const q of cut.cut) brink.push(q);
  };
  const lay = (R, m, s, mx, mz) => { // a piece of slope
    const y = R.map((q) => H.onSlope(s, q[0], q[1])), col = slopeCol(mx, mz, s), g = H.top / (s.b - s.a), n = s.alongX ? [s.sg * g, 1, 0] : [0, 1, s.sg * g]; for (let i = 1; i < R.length - 1; i++) m.tri([R[0][0], y[0], R[0][1]], [R[i][0], y[i], R[i][1]], [R[i + 1][0], y[i + 1], R[i + 1][1]], col, n);
  };
  const cellDone = (a, b, m) => {
    const x = S.x0 + a * S.cell, z = S.z0 + b * S.cell, c = S.cell, mx = x + c / 2, mz = z + c / 2, Q = [[x, z], [x + c, z], [x + c, z + c], [x, z + c]];
    for (const s of H.slopes) {
      const u = (s.alongX ? mx : mz) * s.sg; if (u < s.a || u > s.b || H.beside(s, mx, mz) > 1.5) continue; const g = Q.map((q) => H.beside(s, q[0], q[1])); if (Math.min(...g) >= 0) continue;
      if (Math.max(...g) <= 0) { lay(Q, m, s, mx, mz); return true; }
      const cut = cutPoly(Q.map((q, i) => [q[0], q[1], g[i]])); if (cut.a.length > 2) lay(cut.a, m, s, mx, mz); if (cut.b.length > 2) level(cut.b, m, mx, mz);
      for (const q of cut.cut) flank.get(s)[(s.alongX ? mz : mx) < H.middle(s, H.along(s, mx, mz)) ? 0 : 1].push(q); return true;
    }
    if (H.edge(mx, mz) > 1.5) return false; level(Q, m, mx, mz); return true;
  };
  const out = (x, z) => { const e = 0.35, dx = H.edge(x + e, z) - H.edge(x - e, z), dz = H.edge(x, z + e) - H.edge(x, z - e), l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  // a face of layered rock from y1 down to y0 ("way": where it looks); the same points for neighbours
  const face = (p, q, yp, yq, y0p, y0q, wayP, wayQ, sprP, sprQ = sprP) => {
    const R = [[0, 0], [0.05, 0.12], [0.12, 0.02], [0.34, 0.28], [0.4, 0.2], [0.66, 0.5], [0.72, 0.42], [1, 1]], col = (a, y1, y2, d, spread) => R.map(([t, o]) => { const j = t > 0 && t < 1 ? (noise(a[0] * 0.8 + t * 9, a[1] * 0.8 - t * 5) - 0.5) * 0.34 : 0, r = o * spread * (0.7 + 0.6 * noise(a[0] * 0.5 + t * 7, a[1] * 0.5 + 3)) + j * Math.min(1, spread); return [a[0] + d[0] * r, y1 + (y2 - y1) * t, a[1] + d[1] * r]; });
    const P = col(p, yp, y0p, wayP, sprP), Q = col(q, yq, y0q, wayQ, sprQ), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, m = at(mx, mz), want = [wayP[0] + wayQ[0], 0.5, wayP[1] + wayQ[1]];
    for (let k = 0; k < R.length - 1; k++) {
      const yy = (P[k][1] + P[k + 1][1]) / 2, b = bands[Math.min(bands.length - 1, Math.max(0, Math.floor((1 - (yy + (noise(mx * 0.12, mz * 0.12) - 0.5) * 0.5) / top) * bands.length)))], c = mix(b, k & 1 ? rockB : rockA, 0.22 + 0.25 * noise(mx * 0.6 + k * 3, mz * 0.6)), ledge = k === 1 || k === 3 || k === 5, c2 = c.map((v) => v * (ledge ? 1.1 : 1 - 0.05 * k));
      m.tri(P[k], Q[k], Q[k + 1], c2, want, 0.45); m.tri(P[k], Q[k + 1], P[k + 1], c2, want, 0.45);
    }
    if (shade && (wayP[0] + wayQ[0]) * S.sun[0] + (wayP[1] + wayQ[1]) * S.sun[2] < -0.4) { const o = 0.6, A = [p[0] + wayP[0] * o, 0, p[1] + wayP[1] * o], B = [q[0] + wayQ[0] * o, 0, q[1] + wayQ[1] * o], c = [0, 0, 0]; const A1 = [A[0], yp, A[2]], B1 = [B[0], yq, B[2]]; if (Math.max(yp, yq) > 0.3 && y0p < 0.1) { shade.tri(A, B, B1, c, want); shade.tri(A, B1, A1, c, want); } }
  };
  return {
    cellDone,
    finish() {
      for (const L of edgeLines(brink, 1.7)) for (let k = 1; k < L.length; k++) { const p = L[k - 1], q = L[k]; face(p, q, top, top, 0, 0, out(p[0], p[1]), out(q[0], q[1]), 0.95); }
      // the two flanks of a slope: down to the plain, or (where it is cut into the top) up to it
      for (const [s, two] of flank) for (const segs of two) for (const L of edgeLines(segs, 1.5)) {
        const way = (p) => { const e = 0.3, dx = H.beside(s, p[0] + e, p[1]) - H.beside(s, p[0] - e, p[1]), dz = H.beside(s, p[0], p[1] + e) - H.beside(s, p[0], p[1] - e), l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
        for (let k = 1; k < L.length; k++) {
          const p = L[k - 1], q = L[k], wp = way(p), wq = way(q), yp = H.onSlope(s, p[0], p[1]), yq = H.onSlope(s, q[0], q[1]);
          if (H.edge((p[0] + q[0]) / 2 + wp[0] * 0.2, (p[1] + q[1]) / 2 + wp[1] * 0.2) <= 0) face(p, q, top, top, yp, yq, [-wp[0], -wp[1]], [-wq[0], -wq[1]], 0.3); else if (Math.max(yp, yq) > 0.02) face(p, q, yp, yq, 0, 0, wp, wq, 1.05 * Math.max(0.12, yp / top), 1.05 * Math.max(0.12, yq / top));
        }
      }
    },
    topCol, slopeCol,
  };
}
