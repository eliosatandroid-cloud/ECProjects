// v41: the shape of the ground. The tiles stay squares underneath, but what you see is cut along smooth lines: the edge of a cliff, the shore of a pool or a
// river, the rim of an island, the foot of a mountain. (The idea is that of IronGrid's terrain: neighbours share the points of their border, so nothing steps.)
//   Every cell of 1 m knows, at its corners, how far it is from the edge. Cells the edge runs through are cut in two there (marching squares);
//   the cut gets a face of rock, or a low bank, that hangs from exactly the same points.
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Cut a polygon where f crosses 0: { a: the part with f <= 0, b: the rest, cut: [[p, q], ...] }. poly: [x, z, f]. */
export function cutPoly(poly) {
  const a = [], b = [], ends = []; const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n], pin = p[2] <= 0, qin = q[2] <= 0; (pin ? a : b).push(p);
    if (pin !== qin) { const t = p[2] / (p[2] - q[2]), m = [lerp(p[0], q[0], t), lerp(p[1], q[1], t), 0]; a.push(m); b.push(m); ends.push([m, pin]); }
  }
  const cut = []; for (let i = 0; i < ends.length; i++) if (ends[i][1]) cut.push([ends[i][0], ends[(i + 1) % ends.length][0]]);
  return { a, b, cut };
}

/** A face of rock below an edge: rows = [[how far down, how far out], ...]. out(x, z) = the direction away from the land. Points depend on nothing but their place, so neighbours meet. */
export function rockFace(mesh, p, q, rows, out, noise, colour) {
  const col = (x, z) => { const [ox, oz] = out(x, z); return rows.map(([d, o], k) => { const w = k && o ? o * (0.55 + 0.9 * noise(x * 0.42 + k * 7.3, z * 0.42 - k * 3.1)) : o; return [x + ox * w, -d, z + oz * w]; }); };
  const P = col(p[0], p[1]), Q = col(q[0], q[1]), [ox, oz] = out((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  for (let k = 0; k < rows.length - 1; k++) {
    const c = colour((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, k);
    const n = [ox, 0.32, oz]; mesh.tri(P[k], Q[k], Q[k + 1], c, n, 0.6); mesh.tri(P[k], Q[k + 1], P[k + 1], c, n, 0.6);
  }
}

/** Join loose stretches of an edge into lines, and set new points along them about `step` apart (wide facets of rock instead of slivers). */
export function edgeLines(segs, step) {
  const key = (p) => Math.round(p[0] * 200) + ',' + Math.round(p[1] * 200), ends = new Map(), used = new Set(), out = [];
  const put = (k, i) => { const l = ends.get(k); if (l) l.push(i); else ends.set(k, [i]); };
  segs.forEach(([p, q], i) => { put(key(p), i); put(key(q), i); });
  const walk = (i, p, line) => { let at = p; for (;;) { const k = key(at), n = (ends.get(k) || []).find((j) => !used.has(j)); if (n === undefined) return line; used.add(n); const [a, b] = segs[n]; at = key(a) === k ? b : a; line.push(at); } };
  for (let i = 0; i < segs.length; i++) {
    if (used.has(i)) continue; used.add(i); const [p, q] = segs[i], line = walk(i, p, [p]).reverse().concat(walk(i, q, [q])), P = [line[0]]; let len = 0; for (let k = 1; k < line.length; k++) len += Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]);
    const n = Math.max(1, Math.round(len / step)), gap = len / n; let go = gap, k = 1, run = 0;
    while (P.length < n && k < line.length) { const a = line[k - 1], b = line[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (run + l >= go) { const t = (go - run) / l; P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); go += gap; } else { run += l; k++; } }
    P.push(line[line.length - 1]); out.push(P);
  }
  return out;
}

/**
 * The mountains round a field: one skin of rock that climbs from the outline itself (or from the back of a cave mouth) and gets higher outwards.
 * MM: the region's "mountains" ({ side, height, depth, color, color2, snow, gap, gapDepth }). at(x, z): the mesh of the chunk a spot belongs to.
 */
export function mountainSkin(w, MM, at, noise, rgb) {
  const list = MM.map((M) => ({ ...M, ca: rgb(M.color || '#6d665c'), cb: rgb(M.color2 || '#857c70'), cs: rgb(M.snow || M.color2 || '#857c70'), H: M.height || 10, dep: M.depth || 24 }));
  const n = Math.max(48, Math.round((w.half * 6.6) / 1.7)), cols = [], TAU = Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU, c = Math.cos(a), s = Math.sin(a), r = w.rimHit(a), side = w.sideOf(c * r, s * r), M = list.find((m) => m.side === side || m.side === 'all') || null;
    let d0 = 0; if (M) for (let d = 0; d < 14; d += 0.5) { const x = c * (r + d), z = s * (r + d); if (w.gates.some((g) => { const dx = x - g.x, dz = z - g.z, u = -(dx * g.dir[0] + dz * g.dir[1]), v = Math.abs(dx * g.dir[1] - dz * g.dir[0]); return v < (M.gap || 3.2) && u < (M.gapDepth || 7) && u > -3; })) d0 = d + 0.5; }
    cols.push({ c, s, r, M, d0, H: M ? M.H : 0 });
  }
  const width = (w.half * TAU) / n, reach = Math.max(1, Math.round(9 / width)); // where a mountain ends it sinks into the ground over 9 m; two of them flow into each other
  for (let k = 0; k < n; k++) {
    const q = cols[k]; if (!q.M) { q.h = 0; continue; } let sum = 0, cnt = 0, far = reach + 1;
    for (let d = -reach; d <= reach; d++) { const o = cols[(k + d + n) % n]; if (o.M) { sum += o.H; cnt++; } else far = Math.min(far, Math.abs(d)); }
    q.h = (sum / cnt) * Math.pow(clamp((far - 1) / reach, 0, 1), 0.7);
  }
  const ROWS = [0, 0.3, 1.2, 3.4, 6.2, 9.6, 13.6, 18.4, 24], pts = cols.map((q, k) => {
    if (!q.M) return null; const dep = q.M.dep, out = ROWS.filter((d) => d < dep - 2).concat([dep, dep + 1.5]);
    return ROWS.map((_, i) => {
      const d = i < out.length ? out[i] : out[out.length - 1], last = i >= out.length - 1, x0 = q.c * (q.r + q.d0 + d), z0 = q.s * (q.r + q.d0 + d), n1 = noise(x0 * 0.11, z0 * 0.11), n2 = noise(x0 * 0.4 + 7, z0 * 0.4);
      let y = (q.h * (0.32 + 0.68 * Math.sqrt(clamp(d / dep, 0, 1))) * (0.7 + 0.55 * n1) + (n2 - 0.35) * 2.2 * Math.min(1, q.h / 5)); if (i === 0) y = -0.15; else if (i === 1) y *= 0.62; if (last) y = -0.2;
      const j = i > 1 && !last ? 1 : i === 1 ? 0.25 : 0, jx = (noise(x0 * 0.9 + 31, z0 * 0.9) - 0.5) * 1.5 * j, jz = (noise(x0 * 0.9, z0 * 0.9 + 57) - 0.5) * 1.5 * j; void k;
      return [x0 + jx, Math.max(y, i === 0 || last ? y : 0.05), z0 + jz];
    });
  });
  for (let k = 0; k < n; k++) {
    const q = cols[k], o = cols[(k + 1) % n], A = pts[k], B = pts[(k + 1) % n]; if (!A && !B) continue; const M = q.M || o.M, X = A || B.map((p, i) => (i ? [p[0], -0.2, p[2]] : p)), Y = B || A.map((p, i) => (i ? [p[0], -0.2, p[2]] : p)); if (!A || !B) continue;
    for (let i = 0; i < X.length - 1; i++) {
      const mx = (X[i][0] + Y[i + 1][0]) / 2, mz = (X[i][2] + Y[i + 1][2]) / 2, my = (X[i][1] + Y[i + 1][1]) / 2, m = at(mx, mz), back = i === X.length - 2;
      const f = (e) => { const g = noise(mx * 0.4 + 7 + e * 3, mz * 0.4), hi = clamp((my / M.H - 0.8) * 4, 0, 1); return [0, 1, 2].map((c) => lerp(lerp(M.ca[c], M.cb[c], g), M.cs[c], hi) * (0.94 + 0.12 * noise(mx * 1.7 + e, mz * 1.7))); };
      const want = back ? [q.c, 0.2, q.s] : [-q.c * 0.6, 1, -q.s * 0.6];
      if ((k + i) & 1) { m.tri(X[i], Y[i], Y[i + 1], f(0), want); m.tri(X[i], Y[i + 1], X[i + 1], f(1), want); } else { m.tri(X[i], Y[i], X[i + 1], f(0), want); m.tri(Y[i], Y[i + 1], X[i + 1], f(1), want); }
    }
  }
}

export const terrainMethods = {
  /** Is a tile under water? Off the field a river runs on. */
  wetTile(i, j) {
    const N = this.N, R = this.riverRow, B = this.bridge;
    if (this.inGrid(i, j)) { const c = this.cells[j * N + i]; if (c === 5) return 1; if (B && i >= B.i0 && i <= B.i1 && j >= B.j0 && j <= B.j1) return 1; if (c !== 7) return 0; }
    if (!R) return 0; const j0 = R(i); return j >= j0 && j < j0 + this.riverWide ? 1 : 0;
  },
  /** How wet a spot is (0..1; 0.5 = the shore): blended between the middles of the four tiles around it, so that shores run round and slanting. */
  wetAt(x, z) {
    if (this.hasWater === undefined) this.hasWater = !!this.riverRow || this.cells.includes(5); if (!this.hasWater) return 0;
    const u = (x + this.half) / this.tile - 0.5, v = (z + this.half) / this.tile - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    return (this.wetTile(i, j) * (1 - a) + this.wetTile(i + 1, j) * a) * (1 - b) + (this.wetTile(i, j + 1) * (1 - a) + this.wetTile(i + 1, j + 1) * a) * b;
  },
  /** Below 0: dry land; above: water. The tiles' steps are rubbed away. */
  shoreAt(x, z) { if (this.wetAt(x, z) === 0 && !this.hasWater) return -1; const d = 1.15, e = 0.82, f = (a, b) => this.wetAt(x + a, z + b); return (f(0, 0) * 2 + f(d, 0) + f(-d, 0) + f(0, d) + f(0, -d) + f(e, e) + f(e, -e) + f(-e, e) + f(-e, -e)) / 10 - 0.5; },
  /** 0 at the shore .. 1 out in the deep. */
  deepAt(x, z) { let s = 0; for (let k = 0; k < 8; k++) { const a = k * 0.785398; s += this.wetAt(x + Math.cos(a) * 2.1, z + Math.sin(a) * 2.1); } return clamp((s / 8 - 0.5) * 2.1, 0, 1); },
  /** How far past the edge of a cliff (or of an island) a spot is, in metres; below 0: on firm ground. */
  overEdge(x, z) {
    { const o = (this.region.shape || {}).outside; if (o === 'void') return this.outBy(x, z) - 0.25; if (o === 'sea') return this.outBy(x, z) - 0.95; } // (v74: a ship: room for the rail)
    const D = this.dropSide; if (!D) return -99; return (D.alongZ ? x : z) * D.sgn - this.dropEdge(D.alongZ ? z : x) - 1.1; // (the last tiles you can stand on reach a little past the line)
  },
};
