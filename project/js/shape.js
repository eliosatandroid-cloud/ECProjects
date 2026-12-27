// v39: levels are no longer squares. A region's "shape" draws an outline round the field: a jagged circle, an oval, a cave ... (made anew from the
// map's seed for every run, so co-op partners get the same one). The tiles stay a square grid underneath; those outside the line cannot be used,
// and heroes and monsters slide along the line itself, not along the steps of the tiles.
//   "shape": { "points": 18, "jag": 0.1, "lobes": [[3, 0.08]], "stretch": [1, 0.6], "size": 1, "outside": "void" }
//   points: corners of the outline; jag: how far they jump in and out (0..0.3); lobes: [waves round the circle, how deep]; stretch: width and height;
//   "form": [[x, z], ...]: corners of your own (clockwise from the right end of the shore to its left end, 1 = half the field), jumping by "jag"; "coast": { "at": -0.8, "wander": 0.06, "waves": 1.3 }: the
//   side towards the sea (z = at) is a wavy shoreline that runs on beyond the field (v72);
//   size: times the usual ground; outside "void": nothing there but the abyss (an island).
// "border": { "set": "edge_forest", "step": 2 } = what stands along the line (a set of data/props.json).
export const OUT = 7;
const TAU = Math.PI * 2;

/** The outline round the middle: corners as [x, z] in units where the farthest one is 1 away on its axis; and the ground inside it. */
export function outline(S, rand) {
  if (S.line) { const P = S.line.map((p) => p.slice()), m = Math.max(...P.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])))), h = S.half || m; for (const p of P) { p[0] /= h; p[1] /= h; } return { P, area: 0, fixed: true }; } // v53: "line": the corners themselves, in metres ("half": half the width of the field)
  if (S.form && S.coast) return coastOutline(S, rand); if (S.form) { const P = S.form.map((p) => p.slice()), m = Math.max(...P.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])))); let A = 0; P.forEach((p) => { p[0] /= m; p[1] /= m; }); P.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0])).forEach((p, i) => { const q = P[(i + 1) % P.length]; A += (p[0] * q[1] - q[0] * p[1]) / 2; }); return { P, area: Math.abs(A) }; } // v73: straight corners of your own, without a shore
  const n = Math.max(5, S.points || 18), jag = S.jag === undefined ? 0.1 : S.jag, [sx, sz] = S.stretch || [1, 1], turn = S.turn === undefined ? rand() * TAU : S.turn, ph = (S.lobes || []).map(() => rand() * TAU), P = [];
  for (let k = 0; k < n; k++) {
    const a = turn + ((k + (rand() - 0.5) * 0.5 * Math.min(1, jag * 6)) / n) * TAU; let r = 1 + (rand() * 2 - 1) * jag; (S.lobes || []).forEach(([m, d], i) => { r += d * Math.sin(a * m + ph[i]); });
    P.push([Math.cos(a) * r * sx, Math.sin(a) * r * sz]);
  }
  const m = Math.max(...P.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])))); let A = 0; for (const p of P) { p[0] /= m; p[1] /= m; } for (let k = 0; k < n; k++) { const p = P[k], q = P[(k + 1) % n]; A += (p[0] * q[1] - q[0] * p[1]) / 2; }
  return { P, area: Math.abs(A) };
}

/** v72: a field on the sea: an outline of its own whose far side is a shoreline. coast(x): where the water begins, in the same units. */
function coastOutline(S, rand) {
  const C = { at: -0.8, wander: 0.06, waves: 1.3, ...(S.coast || {}) }, a = rand() * TAU, b = rand() * TAU, jag = S.jag === undefined ? 0.04 : S.jag, k = C.waves * TAU / 2;
  const sea = (x) => C.at + C.wander * (0.62 * Math.sin(x * k + a) + 0.38 * Math.sin(x * k * 2.3 + b)), P = S.form.map(([x, z]) => [x + (rand() - 0.5) * 2 * jag, z + (rand() - 0.5) * 2 * jag]).filter(([x, z]) => z > sea(x) + 0.06);
  const xr = P[0][0], xl = P[P.length - 1][0], n = 18; for (let i = 0; i <= n; i++) { const x = xl + (xr - xl) * (i / n); P.push([x, sea(x)]); }
  P.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]));
  const m = Math.max(...P.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])))); let A = 0; for (const p of P) { p[0] /= m; p[1] /= m; } for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; A += (p[0] * q[1] - q[0] * p[1]) / 2; }
  return { P, area: Math.abs(A), coast: (x) => sea(x * m) / m };
}

/** v71: how wide the field is (metres, for a square one) and about how many tiles of ground it has: the region's "size" at its own lowest difficulty,
 *  and a few tiles of ground more for every level above that ("mapTiles" in game.json "difficulty", or "tiles" in the region's "size"). extra: more metres (co-op). */
export function fieldSize(R, difficulty, G, extra = 0) {
  const T = G.tileSize || 2, S = R.size || { base: 30 }, k = R.shape && !R.shape.line ? 0.94 * (R.shape.size || 1) : 1, more = R.village ? 0 : (S.tiles ?? (G.difficulty || {}).mapTiles ?? 5) * Math.max(0, difficulty - (R.minDifficulty || 1));
  const size = Math.min(S.max || 999, T * Math.sqrt(((S.base || 30) / T) ** 2 + more / k)) + extra;
  if (S.ground) return { size, ground: S.ground }; // (v75: a field of one size)
  return { size, ground: Math.round(k === 1 ? Math.round(size / T) ** 2 : k * (size / T) ** 2) };
}

export const shapeMethods = {
  /** Work out the outline for a field with half its width h. */
  setShape(O, h) {
    this.shoreZ = O && O.coast ? (x) => O.coast(x / h) * h : null; // v72
    if (!O) { this.rim = null; return; }
    const P = O.P.map(([x, z]) => [x * h, z * h]).map((p) => ({ x: p[0], z: p[1], a: Math.atan2(p[1], p[0]) })).sort((p, q) => p.a - q.a), n = P.length;
    this.rim = P.map((p, k) => { const q = P[(k + 1) % n], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; return { x: p.x, z: p.z, a: p.a, x2: q.x, z2: q.z, dx: dx / l, dz: dz / l, l, nx: dz / l, nz: -dx / l, d: (dz * p.x - dx * p.z) / l }; }); // n: outwards
  },
  /** The stretch of the outline a direction from the middle points at. */
  rimAt(x, z) { const R = this.rim, a = Math.atan2(z, x); let lo = 0, hi = R.length - 1; if (a < R[0].a || a >= R[hi].a) return hi; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m].a <= a) lo = m; else hi = m; } return lo; },
  /** How far outside the field a spot is, in metres (below 0: inside). */
  outBy(x, z) { if (!this.rim) return Math.max(Math.abs(x), Math.abs(z)) - this.half; const e = this.rim[this.rimAt(x, z)]; return e.nx * x + e.nz * z - e.d; },
  /** Where a ray from the middle meets the outline. */
  rimHit(a) { if (!this.rim) { const m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return this.half / m; } const c = Math.cos(a), s = Math.sin(a), e = this.rim[this.rimAt(c, s)]; return e.d / Math.max(1e-3, e.nx * c + e.nz * s); },
  /** Keep a circle inside the outline. */
  keepIn(o, r) {
    const R = this.rim, n = R.length, k0 = this.rimAt(o.x, o.z); let e = R[k0]; const s = e.nx * o.x + e.nz * o.z - e.d;
    if (s > 0) { const t = Math.max(0, Math.min(e.l, (o.x - e.x) * e.dx + (o.z - e.z) * e.dz)); o.x = e.x + e.dx * t - e.nx * r; o.z = e.z + e.dz * t - e.nz * r; } else if (s < -r - 4 && e.l > 8) return;
    for (let q = -1; q <= 1; q++) {
      e = R[(k0 + q + n) % n]; const t = Math.max(0, Math.min(e.l, (o.x - e.x) * e.dx + (o.z - e.z) * e.dz)), cx = e.x + e.dx * t, cz = e.z + e.dz * t, dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
      if (d < r && d > 1e-5) { const k = (r - d) / d; o.x += dx * k; o.z += dz * k; }
    }
  },
  /** v72: how far out in the sea a spot is, in metres (below 0: on land). */
  seaAt(x, z) { return (this.shoreZ ? this.shoreZ(x) : -this.half) - z; },
  /** v72: how far inland a spot lies, for borders and scenery in belts (sand and rocks at the sea, trees further in): z as a share of half the field, leaning by the region's "belt": { "lean" }. */
  inland(x, z) { return (z + x * ((this.region.belt || {}).lean || 0)) / this.half; },
  /** Tiles whose middle lies (almost) outside the line are not part of the field. */
  cutTiles() { if (!this.rim) return; const N = this.N; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (this.outBy(this.tx(i), this.tx(j)) > -0.45) this.cells[j * N + i] = OUT; },
  /** Which side of the map (n, e, s, w) a spot belongs to. */
  sideOf(x, z) { const s = (this.region.shape || {}).stretch; if (s) { x /= s[0]; z /= s[1]; if (Math.min(...s) < 0.75) x *= 0.8; } return Math.abs(x) > Math.abs(z) ? (x > 0 ? 'e' : 'w') : z > 0 ? 's' : 'n'; },

  /** Rocks, bushes or fences along the outline, so that you see where the field ends. Not in the mouths of the gates, nor where a mountain or an abyss does the job. */
  placeBorder(rand) {
    const R = this.region, B = R.border || (this.rim ? { set: 'edge_rocks' } : null); if (!this.rim || !B || B.none) return;
    const step = B.step || 1.9, mount = new Set((R.mountains || []).map((m) => m.side)); if ((R.shape || {}).outside === 'void') return;
    if (B.wall) for (const e of this.rim) { // v73: a high wall round everything beyond "to" (inland), tile by tile
      const n = Math.max(1, Math.round(e.l / 2)); for (let k = 0; k < n; k++) { const t = ((k + 0.5) / n) * e.l, x = e.x + e.dx * t + e.nx * 0.75, z = e.z + e.dz * t + e.nz * 0.75; if (this.inland(x, z) > B.wall.to || this.gates.some((g) => Math.hypot(g.x - x, g.z - z) < 3)) continue; this.props.push({ model: B.wall.model || 'citadel_wall', x, z, rot: (Math.atan2(e.nz, e.nx) * 180) / Math.PI, scale: 1, jitter: 0, outside: true }); }
    }
    for (const e of this.rim) for (let t = rand() * step * 0.4; t < e.l; t += step * (0.85 + rand() * 0.3)) {
      const o = (B.off === undefined ? 0.55 : B.off) + rand() * 0.5, x = e.x + e.dx * t + e.nx * o, z = e.z + e.dz * t + e.nz * o; if (mount.has(this.sideOf(x, z)) || this.gates.some((g) => Math.hypot(g.x - x, g.z - z) < 4.6)) continue;
      if (this.dropSide) { const D = this.dropSide, u = D.alongZ ? z : x, v = (D.alongZ ? x : z) * D.sgn; if (v > this.dropEdge(u) - 0.6) continue; }
      if (this.shoreZ && this.seaAt(x, z) > -1.2) continue; if (R.paths && this.pathDist(x, z) < 1.3) continue; // v72: the sea itself, and the way out of the field, need no rocks
      if (this.wetAt(x, z) > 0.05) continue; // v41: the river runs on beyond the field
      if (B.wall && this.inland(x, z) < B.wall.to) continue;
      const u = B.belts && this.inland(x, z) + (rand() - 0.5) * 0.16, q = this.propPick(B.belts ? B.belts.find((b) => u < b.to) || B.belts[B.belts.length - 1] : B, rand); this.props.push({ model: q.model, x, z, rot: B.along ? (Math.atan2(e.nz, e.nx) * 180) / Math.PI : rand() * 360, scale: q.k * (0.85 + rand() * 0.35), jitter: (rand() - 0.5) * 0.24, outside: true });
    }
  },

  /* ------------------------------------------------ several defended points */

  /** The defended point nearest to a spot. */
  nearCavern(x, z) { let b = this.cavern, bd = Infinity; for (const c of this.caverns) { const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; b = c; } } return b; },

  /* ------------------------------------------------ a river with a bridge */

  /** "river": { "width": 7 tiles, "wander": 0.05, "bridge": { "x": 0, "tiles": 3 } }: water right across the map from west to east; the bridge is the only way over it. */
  digRiver(rand) {
    const V = this.region.river; if (!V) return; const N = this.N, T = this.tile, ph = rand() * TAU, B = V.bridge || {}, bw = B.tiles || 3, w = V.width || 7, c0 = Math.round(N / 2 - w / 2), i0 = Math.round(((B.x || 0) + 1) / 2 * N - bw / 2), mid = i0 + bw / 2;
    this.riverWide = w; this.riverRow = (i) => { const far = Math.max(0, Math.abs(i + 0.5 - mid) - bw / 2 - 2); return c0 + Math.round(Math.sin(i / 5.5 + ph) * (V.wander || 0) * N * Math.min(1, far / 6)); };
    for (let i = 0; i < N; i++) {
      const k = this.riverRow(i) - c0; // (it runs straight under the bridge)
      for (let j = c0 + k; j < c0 + k + w; j++) if (this.inGrid(i, j) && this.cells[j * N + i] === 0) this.cells[j * N + i] = i >= i0 && i < i0 + bw ? 4 : 5;
    }
    this.bridge = { x: -this.half + mid * T, z: -this.half + (c0 + w / 2) * T, len: w * T, wide: bw * T, i0, i1: i0 + bw - 1, j0: c0, j1: c0 + w - 1 };
  },

  /* ------------------------------------------------ the tomb (Forest Shrine) */

  /** A sealed tomb on 2 x 2 tiles: "tomb": { "at": [x, z] (fractions of the field), "items": 3, "gems": 2 }. */
  placeTomb() {
    const C = this.region.tomb; this.tomb = null; if (!C || this.village) return; const N = this.N, T = this.tile, front = this.entranceTiles(), wi = Math.round((C.at[0] + 1) / 2 * N - 1), wj = Math.round((C.at[1] + 1) / 2 * N - 1); let best = null, bd = 1e9;
    for (let i = 1; i < N - 2; i++) for (let j = 1; j < N - 2; j++) { const d = Math.hypot(i - wi, j - wj); if (d < bd && this.boxFree(i, j, i + 1, j + 1, 2, true, front)) { bd = d; best = [i, j]; } }
    if (!best) return; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) this.cells[(best[1] + j) * N + best[0] + i] = 1;
    this.tomb = { x: -this.half + (best[0] + 1) * T, z: -this.half + (best[1] + 1) * T, open: false, face: 0 }; const c = this.cavern; this.tomb.face = Math.round(Math.atan2(c.z - this.tomb.z, c.x - this.tomb.x) / (Math.PI / 2)) * (Math.PI / 2);
  },
  /** The last temple portal has fallen: the monsters are gone, the tomb stands open, and it waits for a hero. */
  openTomb() {
    this.tomb.open = true; this.sweep(); this.emit({ k: 'tombOpen', x: this.tomb.x, z: this.tomb.z });
  },
  updateTomb() {
    const q = this.tomb; if (!q || !q.open || q.done || this.clearing) return; let near = false; for (const P of this.players.values()) if (!P.hero.dead && Math.hypot(P.hero.x - q.x, P.hero.z - q.z) < 3.6) near = true; if (!near) return;
    q.done = true; const C = this.region.tomb, n = C.items === undefined ? 3 : C.items; this.emit({ k: 'tombLoot', x: q.x, z: q.z });
    for (const P of this.players.values()) { for (let i = 0; i < n; i++) this.giveItem(P, q.x, q.z, C.luck || 6); for (let i = 0; i < (C.gems || 0); i++) { const m = this.pickGem(); P.run.gems[m] = (P.run.gems[m] || 0) + 1; this.emit({ k: 'portalGem', pid: P.pid, mat: m, left: 0 }); } }
    this.clearLevel();
  },
};
