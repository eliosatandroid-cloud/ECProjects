// v47: high ground. A region's "plateau" lifts the middle of the map: a flat top with sheer cliffs round it, and slopes that lead up.
//   "plateau": { "height": 3.2 (metres), "size": 0.44 (share of the half map), "at": [0, 0], "points": 13, "jag": 0.12,
//                "slopes": ["n", "e", "w"], "slopeWide": 3, "slopeLong": 5 (tiles), "rock": colour, "rock2": colour, "bands": [colours of the layers, top to bottom], "top": colour, "top2": colour }
// The rules still play on flat tiles: cliffs are tiles that nobody walks on, slopes are tiles where nothing is built. What the height changes:
//   - a shot needs a clear line in all three directions, climbs or drops to its target, and breaks on a cliff in its way;
//   - blows, blasts and auras of damage only reach what stands on about the same level.
// The drawing gets the heights as a small picture (gl: setHeights), so rings, shadows and decals lie on the slopes.
import { outline } from './shape.js';
import { cutPoly, edgeLines } from './terrain.js';

export const CLIFF = 8;
const FREE = 0, KEEP = 4, SIDE = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const LEVEL = 1.7; // metres: more than this and two bodies are on different levels
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The heights of a world. */
class Heights {
  constructor(C, half, tile, tileOf, rand) {
    this.C = C; this.top = C.height || 3.2; const O = outline({ points: 13, jag: 0.12, ...C, stretch: C.stretch }, rand), R = (C.size || 0.44) * half, at = C.at || [0, 0];
    this.cx = at[0] * half; this.cz = at[1] * half;
    const P = O.P.map(([x, z]) => ({ x: x * R, z: z * R, a: Math.atan2(z, x) })).sort((p, q) => p.a - q.a), n = P.length;
    this.rim = P.map((p, k) => { const q = P[(k + 1) % n], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; return { a: p.a, nx: dz / l, nz: -dx / l, d: (dz * p.x - dx * p.z) / l }; });
    this.reach = Math.max(...P.map((p) => Math.hypot(p.x, p.z)));
    // slopes: straight strips along the tiles; each starts where the whole width of it is still on the top
    const wide = C.slopeWide || 3, long = C.slopeLong || 5; this.slopes = [];
    for (const s of C.slopes || ['n', 'e', 'w']) {
      const [ux, uz] = SIDE[s], mid = (ux ? this.cz : this.cx) + (rand() - 0.5) * R * 0.5, i0 = tileOf(mid) - (wide >> 1), lo = -half + i0 * tile, hi = lo + wide * tile, sg = ux + uz, alongX = !!ux, c = alongX ? this.cx : this.cz;
      const u = (v, w) => (alongX ? this.edge(c + sg * v, w) : this.edge(w, c + sg * v)); let e = R * 1.5; while (e > 2 && Math.max(u(e, lo), u(e, (lo + hi) / 2), u(e, hi)) > -0.3) e -= 0.25;
      const k = Math.floor((sg * (c + sg * e) + half) / tile), a = -half + k * tile; // (in steps of a tile, measured along the way out)
      this.slopes.push({ alongX, sg, lo, hi, a, b: a + long * tile, side: s });
    }
  }
  /** How far outside the edge of the top a spot is (below 0: on it). */
  edge(x, z) {
    x -= this.cx; z -= this.cz; const R = this.rim, a = Math.atan2(z, x); let k = R.length - 1; if (a >= R[0].a) { let lo = 0, hi = R.length - 1; if (a < R[hi].a) { while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m].a <= a) lo = m; else hi = m; } k = lo; } }
    return R[k].nx * x + R[k].nz * z - R[k].d;
  }
  /** The slope a spot lies on, or null. */
  slopeAt(x, z, pad = 0) { for (const s of this.slopes) { const u = (s.alongX ? x : z) * s.sg, v = s.alongX ? z : x; if (v >= s.lo - pad && v <= s.hi + pad && u >= s.a - pad && u <= s.b + pad) return s; } return null; }
  onSlope(s, x, z) { return this.top * (1 - clamp(((s.alongX ? x : z) * s.sg - s.a) / (s.b - s.a), 0, 1)); }
  /** The height of the ground. */
  y(x, z) {
    const s = this.slopeAt(x, z); if (s) return this.onSlope(s, x, z);
    const dx = x - this.cx, dz = z - this.cz; if (dx * dx + dz * dz > this.reach * this.reach) return 0; return this.edge(x, z) <= 0 ? this.top : 0;
  }
}

export const heightMethods = {
  /** Called while the map is built: works out the heights and marks the cliffs and slopes on the tiles. */
  raisePlateau(rand) {
    const C = this.region.plateau; this.heights = null; if (!C) return; const N = this.N, T = this.tile, H = this.heights = new Heights(C, this.half, T, (v) => this.tileOf(v), rand), h = T / 2;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const k = j * N + i; if (this.cells[k] !== FREE) continue; const x = this.tx(i), z = this.tx(j), s = H.slopeAt(x, z); if (s) { this.cells[k] = KEEP; continue; }
      const f = [[-h, -h], [h, -h], [h, h], [-h, h], [0, 0]].map(([a, b]) => H.edge(x + a, z + b)), here = Math.max(...f) < -0.2 ? H.top : Math.min(...f) > 1.15 ? 0 : -1;
      // beside a slope: walled off wherever the step down (or up) is too high
      let wall = here < 0; for (const [a, b] of [[T, 0], [-T, 0], [0, T], [0, -T]]) { const q = H.slopeAt(x + a, z + b); if (!q || wall) continue; const out = (q.alongX ? x : z) * q.sg; if (out > q.b || out < q.a) continue; if (Math.abs(H.onSlope(q, x + a, z + b) - here) > 0.42) wall = true; }
      if (wall) this.cells[k] = CLIFF;
    }
  },
  /** Is a cliff or a slope within `d` tiles? (Nothing that blocks may stand there: a big boss has to get through between.) */
  nearCliff(i, j, d = 2) {
    if (!this.heights) return false; for (let a = i - d; a <= i + d; a++) for (let b = j - d; b <= j + d; b++) if (this.cellAt(a, b) === CLIFF || this.heights.slopeAt(this.tx(a), this.tx(b))) return true; return false;
  },
  /** The height of the ground at a spot (0 where there is no high ground). */
  groundY(x, z) { return this.heights ? this.heights.y(x, z) : 0; },
  /** Do two spots lie on about the same level? */
  sameLevel(x0, z0, x1, z1) { return !this.heights || Math.abs(this.heights.y(x0, z0) - this.heights.y(x1, z1)) < LEVEL; },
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
      let bd = p.left || 14; const look = (o, r) => { const dx = o.x - p.x, dz = o.z - p.z, d = dx * ux + dz * uz; if (d > 0 && d < bd && Math.abs(dx * uz - dz * ux) < r + 0.7) { bd = d; best = o; } };
      if (p.owner === 'enemy') { for (const P of this.players.values()) if (!P.hero.dead) look(P.hero, P.hero.r); for (const m of this.minions.values()) if (!m.down) look(m, m.r); if (!best) { for (const t of this.towers.values()) look(t, 0.9); for (const c of this.caverns) look(c, c.half); } } else for (const e of this.enemies.values()) look(e, e.r);
    }
    if (best) { p.hl = Math.hypot(best.x - p.x, best.z - p.z); p.ht = H.y(best.x, best.z); }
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
  const slopeCol = (x, z, s) => { const u = ((s.alongX ? x : z) * s.sg - s.a) / (s.b - s.a), v = s.alongX ? z : x, e = Math.min(v - s.lo, s.hi - v), c = mix(path, mix(tA, tB, noise(x * 0.4, z * 0.4)), clamp(0.9 - e * 0.55, 0, 0.8)); const st = (u * (s.b - s.a)) % 1.5 < 0.75 ? 1.05 : 0.93; return mix(c, S.colour(x, z), clamp((u - 0.85) * 4, 0, 0.6)).map((q) => q * st * (0.95 + 0.1 * noise(x * 1.3, z * 1.3))); };
  const E = new Float32Array(S.n * S.n); for (let a = 0; a < S.n; a++) for (let b = 0; b < S.n; b++) E[b * S.n + a] = H.edge(S.x0 + a * S.cell, S.z0 + b * S.cell);
  const brink = [];
  const cellDone = (a, b, m) => {
    const x = S.x0 + a * S.cell, z = S.z0 + b * S.cell, c = S.cell, mx = x + c / 2, mz = z + c / 2, Q = [[x, z], [x + c, z], [x + c, z + c], [x, z + c]], s = H.slopeAt(mx, mz);
    if (s) { // a piece of slope; every metre a low step, as if the feet of many had worn it
      const y = Q.map((q) => H.onSlope(s, q[0], q[1])), n = s.alongX ? [s.sg * top / (s.b - s.a), 1, 0] : [0, 1, s.sg * top / (s.b - s.a)], col = slopeCol(mx, mz, s), P = Q.map((q, i) => [q[0], y[i], q[1]]);
      m.tri(P[0], P[2], P[1], col, n); m.tri(P[0], P[3], P[2], col, n); return true;
    }
    const k = b * S.n + a, f = [E[k], E[k + 1], E[k + 1 + S.n], E[k + S.n]], lo = Math.min(...f); if (lo > 0) return false;
    if (Math.max(...f) <= 0) { m.poly(Q, top, topCol(mx, mz)); return true; }
    const cut = cutPoly(Q.map((q, i) => [q[0], q[1], f[i]])); if (cut.a.length > 2) m.poly(cut.a, top, cut.a.map((p) => topCol(p[0], p[1]))); if (cut.b.length > 2) m.poly(cut.b, 0, S.colour(mx, mz)); for (const q of cut.cut) brink.push(q);
    return true;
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
      for (const L of edgeLines(brink, 1.7)) for (let k = 1; k < L.length; k++) { const p = L[k - 1], q = L[k]; if (H.slopeAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue; face(p, q, top, top, 0, 0, out(p[0], p[1]), out(q[0], q[1]), 0.95); }
      // the two flanks of a slope: down to the plain, or (where it is cut into the top) up to it
      for (const s of H.slopes) for (const [v, d] of [[s.lo, -1], [s.hi, 1]]) for (let u = s.a; u < s.b - 1e-3; u += 1) {
        const P = (t) => (s.alongX ? [s.sg * t, v] : [v, s.sg * t]), p = P(u), q = P(u + 1), way = s.alongX ? [0, d] : [d, 0], yp = H.onSlope(s, p[0], p[1]), yq = H.onSlope(s, q[0], q[1]), m = P(u + 0.5), side = H.edge(m[0] + way[0] * 0.05, m[1] + way[1] * 0.05) <= 0;
        if (side) face([p[0], p[1]], [q[0], q[1]], top, top, yp, yq, [-way[0], -way[1]], [-way[0], -way[1]], 0.22); else if (Math.max(yp, yq) > 0.02) face(p, q, yp, yq, 0, 0, way, way, 0.9 * Math.max(0.12, yp / top), 0.9 * Math.max(0.12, yq / top));
      }
    },
    topCol, slopeCol,
  };
}
