// Procedural low-poly geometry. Everything is "flat shaded": each triangle owns its vertices
// and carries its own face normal, which gives the faceted look without any textures.

function hash3(x, y, z) {
  let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

class Tris {
  constructor() { this.pos = []; this.nrm = []; }

  /** Add a triangle; `inside` is a point inside a convex shape used to orient the winding outwards. */
  add(ax, ay, az, bx, by, bz, cx, cy, cz, insideFn) {
    let ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    const gx = (ax + bx + cx) / 3, gy = (ay + by + cy) / 3, gz = (az + bz + cz) / 3;
    const ref = insideFn(gx, gy, gz);
    if (nx * (gx - ref[0]) + ny * (gy - ref[1]) + nz * (gz - ref[2]) < 0) {
      // flip winding
      this.pos.push(ax, ay, az, cx, cy, cz, bx, by, bz);
      nx = -nx; ny = -ny; nz = -nz;
    } else {
      this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    }
    this.nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  }

  finish() {
    const pos = new Float32Array(this.pos);
    const nrm = new Float32Array(this.nrm);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) {
      for (let k = 0; k < 3; k++) { if (pos[i + k] < min[k]) min[k] = pos[i + k]; if (pos[i + k] > max[k]) max[k] = pos[i + k]; }
    }
    return { pos, nrm, count: pos.length / 3, min, max };
  }
}

const origin = () => [0, 0, 0];

export function box(sx, sy, sz) {
  const x = sx / 2, y = sy / 2, z = sz / 2;
  const v = [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]];
  const faces = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]];
  const t = new Tris();
  for (const f of faces) {
    const [a, b, c, d] = f.map((i) => v[i]);
    t.add(...a, ...b, ...c, origin);
    t.add(...a, ...c, ...d, origin);
  }
  return t.finish();
}

export function cylinder(rt, rb, h, seg, open) { // open: without its ends (v38: grass)
  seg = Math.max(3, Math.round(seg));
  const t = new Tris();
  const y0 = -h / 2, y1 = h / 2;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const tA = [rt * c0, y1, rt * s0], tB = [rt * c1, y1, rt * s1];
    const bA = [rb * c0, y0, rb * s0], bB = [rb * c1, y0, rb * s1];
    if (rt > 1e-6) t.add(...tA, ...bA, ...bB, origin);
    if (rt > 1e-6 && rb > 1e-6) t.add(...tA, ...bB, ...tB, origin);
    else if (rt <= 1e-6) t.add(...tA, ...bA, ...bB, origin);
    else t.add(...tA, ...bB, ...tB, origin);
    if (open) continue;
    if (rt > 1e-6) t.add(0, y1, 0, ...tA, ...tB, origin);
    if (rb > 1e-6) t.add(0, y0, 0, ...bA, ...bB, origin);
  }
  return t.finish();
}

export function sphere(r, seg) {
  const w = Math.max(5, Math.round(seg)), hh = Math.max(3, Math.round(seg * 0.7));
  const t = new Tris();
  const P = (i, j) => {
    const th = (i / w) * Math.PI * 2, ph = -Math.PI / 2 + (j / hh) * Math.PI;
    return [r * Math.cos(ph) * Math.cos(th), r * Math.sin(ph), r * Math.cos(ph) * Math.sin(th)];
  };
  for (let j = 0; j < hh; j++) {
    for (let i = 0; i < w; i++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      if (j > 0) t.add(...a, ...b, ...c, origin);
      if (j < hh - 1) t.add(...a, ...c, ...d, origin);
    }
  }
  return t.finish();
}

function icoFaces() {
  const g = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  return f.map((tri) => tri.map((i) => v[i]));
}

/** Rough, rock-like icosphere. `detail` = number of subdivisions (0-2). */
export function ico(r, detail) {
  let faces = icoFaces();
  const norm = (p) => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l]; };
  const mid = (a, b) => norm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  faces = faces.map((f) => f.map(norm));
  for (let d = 0; d < Math.min(2, detail | 0); d++) {
    const next = [];
    for (const [a, b, c] of faces) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    faces = next;
  }
  const bump = (p) => { const k = r * (0.9 + 0.2 * hash3(p[0], p[1], p[2])); return [p[0] * k, p[1] * k, p[2] * k]; };
  const t = new Tris();
  for (const [a, b, c] of faces) t.add(...bump(a), ...bump(b), ...bump(c), origin);
  return t.finish();
}

export function octa(r) {
  const v = [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]];
  const f = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  const t = new Tris();
  for (const [a, b, c] of f) t.add(...v[a], ...v[b], ...v[c], origin);
  return t.finish();
}

/** Ring lying in the XY plane (like three.js TorusGeometry). */
export function torus(R, r, seg) {
  const n = Math.max(6, Math.round(seg)), m = 6;
  const t = new Tris();
  const P = (i, j) => {
    const u = (i / n) * Math.PI * 2, v = (j / m) * Math.PI * 2;
    return [(R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v)];
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      const inside = (gx, gy) => { const l = Math.hypot(gx, gy) || 1; return [(gx / l) * R, (gy / l) * R, 0]; };
      t.add(...a, ...b, ...c, inside);
      t.add(...a, ...c, ...d, inside);
    }
  }
  return t.finish();
}

/** Flat ring sector in the XZ plane, unit radius, centred on +X. Normals point up. */
/** Flat arrow lying on the ground, pointing along +X (shaft + head), 1 unit long. */
export function arrow() {
  const t = new Tris();
  const under = (gx, gy, gz) => [gx, gy - 1, gz];
  const sw = 0.09, hw = 0.26, hx = 0.58;
  // shaft
  t.add(0, 0, -sw, hx, 0, -sw, hx, 0, sw, under);
  t.add(0, 0, -sw, hx, 0, sw, 0, 0, sw, under);
  // head
  t.add(hx, 0, -hw, 1, 0, 0, hx, 0, hw, under);
  return t.finish();
}

export function sector(arc, seg, inner) {
  const t = new Tris();
  const up = (gx, gy, gz) => [gx, gy - 1, gz];
  const n = Math.max(2, seg);
  for (let i = 0; i < n; i++) {
    const a0 = -arc / 2 + (i / n) * arc, a1 = -arc / 2 + ((i + 1) / n) * arc;
    const o0 = [Math.cos(a0), 0, Math.sin(a0)], o1 = [Math.cos(a1), 0, Math.sin(a1)];
    const i0 = [o0[0] * inner, 0, o0[2] * inner], i1 = [o1[0] * inner, 0, o1[2] * inner];
    t.add(...i0, ...o0, ...o1, up);
    t.add(...i0, ...o1, ...i1, up);
  }
  return t.finish();
}

/* ---------------------------------------------------------------- smooth shapes (v26): bodies, cloth and cords, with rounded shading */

/** A grid of points P[i][j] = [x, y, z] turned into triangles with smooth normals. closed: the rows join up; both: cloth, seen from either side. */
function grid(P, closed, both, flip, caps) {
  const pos = [], nrm = [], R = P.length, C = P[0].length, N = [];
  const at = (i, j) => P[Math.max(0, Math.min(R - 1, i))][closed ? (j + C) % C : Math.max(0, Math.min(C - 1, j))];
  for (let i = 0; i < R; i++) { N.push([]); for (let j = 0; j < C; j++) {
    const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((q) => (flip ? -q : q) / l); N[i].push(n);
  } }
  const tri = (q, m, k) => { for (const [i, j] of q) { const p = at(i, j), n = N[i][closed ? j % C : j]; pos.push(p[0], p[1], p[2]); nrm.push(n[0] * k, n[1] * k, n[2] * k); } };
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < (closed ? C : C - 1); j++) {
    const a = [i, j], b = [i + 1, j], c = [i + 1, j + 1], d = [i, j + 1], f = flip ? -1 : 1;
    const T = f > 0 ? [[a, b, c], [a, c, d]] : [[a, c, b], [a, d, c]];
    for (const t of T) { tri(t, 0, 1); if (both) tri([t[0], t[2], t[1]], 0, -1); }
  }
  for (const i of caps || []) { // close an end with a flat fan
    const row = P[i], m = [0, 1, 2].map((k) => row.reduce((s, p) => s + p[k], 0) / C), o = P[i ? i - 1 : 1], w = [0, 1, 2].map((k) => m[k] - o.reduce((s, p) => s + p[k], 0) / C), l = Math.hypot(...w) || 1, n = w.map((q) => q / l);
    for (let j = 0; j < C; j++) {
      const a = row[j], b = row[(j + 1) % C], x = [(a[1] - m[1]) * (b[2] - m[2]) - (a[2] - m[2]) * (b[1] - m[1]), (a[2] - m[2]) * (b[0] - m[0]) - (a[0] - m[0]) * (b[2] - m[2]), (a[0] - m[0]) * (b[1] - m[1]) - (a[1] - m[1]) * (b[0] - m[0])];
      const ok = x[0] * n[0] + x[1] * n[1] + x[2] * n[2] > 0; for (const p of ok ? [m, a, b] : [m, b, a]) pos.push(...p); for (let k = 0; k < 3; k++) nrm.push(...n);
    }
  }
  const t = new Tris(); t.pos = pos; t.nrm = nrm; return t.finish();
}
/** A smooth curve through points (any number of values each). */
function curve(pts, steps) {
  if (pts.length < 3 && steps <= 1) return pts;
  const out = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < steps; k++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)], t = k / steps, t2 = t * t, t3 = t2 * t;
    out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
  }
  out.push(pts[n - 1].slice()); return out;
}
/** Rounded body: rings from bottom to top or top to bottom, each [y, front radius, side radius, x offset, z offset, back radius]. arc [from, to] in degrees (0 = front, 90 = right): only that part, as a shell. */
export function loft(rings, seg, steps, arc, wave, check) {
  let R = curve(rings.map((r) => [r[0], r[1], r[2], r[3] || 0, r[4] || 0, r[5] === undefined ? r[1] : r[5]]), steps);
  if (R[0][0] > R[R.length - 1][0]) R = R.reverse();
  const a0 = arc ? (arc[0] * Math.PI) / 180 : 0, a1 = arc ? (arc[1] * Math.PI) / 180 : Math.PI * 2, n = arc ? seg + 1 : seg;
  const low = R[0][0], tall = R[R.length - 1][0] - low || 1, [wn, wd] = wave || [0, 0];
  const point = ([y, rf, rz, ox, oz, rb], a, up = 0) => { // wave (v31): frills, deepest at the lower end (depth below 0: at the upper end)
    const c = Math.cos(a), s = Math.sin(a), f = (y - low) / tall, w = wn ? Math.abs(wd) * (wd > 0 ? 1 - f : f) * Math.cos(wn * a) : 0, k = up + w;
    return [ox + ((c > 0 ? rf : rb) + k) * c, y + w * 0.5, oz + (rz + k) * s];
  };
  if (check) { // v31: only a pattern of diamonds on this shape: [how many round it, how many rows, height above the surface]
    const [cn, rn, up = 0.0016] = check, K = 3, t = new Tris(), mid = (v) => { const q = Math.max(0, Math.min(R.length - 1.0001, v * (R.length - 1))), i = Math.floor(q); return R[i].map((x, k) => x + (R[i + 1][k] - x) * (q - i)); };
    for (let i = 0; i < cn; i++) for (let j = 0; j < rn; j++) {
      const G = []; for (let u = 0; u <= K; u++) { G.push([]); for (let v = 0; v <= K; v++) { const a = u / K, b = v / K; G[u].push(point(mid((j + 0.5 + (a + b - 1) / 2) / rn), a0 + ((a1 - a0) * (i + 0.5 + (b - a) / 2)) / cn, up)); } }
      const g = grid(G, false, false, false); for (const q of g.pos) t.pos.push(q); for (const q of g.nrm) t.nrm.push(q);
    }
    return t.finish();
  }
  const P = R.map((r) => Array.from({ length: n }, (_, j) => point(r, a0 + ((a1 - a0) * j) / seg)));
  return grid(P, !arc, !!arc, false, arc ? null : [0, R.length - 1]);
}
/** A smooth egg with three radii. */
export function ellipsoid(rx, ry, rz, seg) {
  const h = Math.max(4, Math.round(seg * 0.6)), P = [];
  for (let i = 0; i <= h; i++) { const p = -Math.PI / 2 + (Math.PI * i) / h, c = Math.max(1e-4, Math.cos(p)), y = Math.sin(p) * ry; P.push(Array.from({ length: seg }, (_, j) => { const a = (j / seg) * Math.PI * 2; return [rx * c * Math.cos(a), y, rz * c * Math.sin(a)]; })); }
  const g = grid(P, true, false, false); // exact normals
  for (let i = 0; i < g.count; i++) { const x = g.pos[i * 3] / (rx * rx), y = g.pos[i * 3 + 1] / (ry * ry), z = g.pos[i * 3 + 2] / (rz * rz), l = Math.hypot(x, y, z) || 1; g.nrm[i * 3] = x / l; g.nrm[i * 3 + 1] = y / l; g.nrm[i * 3 + 2] = z / l; }
  return g;
}
/** A strip of cloth or hair along a curve: points [x, y, z, width], side = the direction of its width, bend = how much it is cupped. */
export function ribbon(pts, side, steps, across, bend) {
  const R = curve(pts.map((p) => [p[0], p[1], p[2], p[3] === undefined ? 0.1 : p[3]]), steps), l = Math.hypot(...side) || 1, s = side.map((q) => q / l), P = [];
  R.forEach((p, i) => {
    const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], m = Math.hypot(...n) || 1;
    P.push(Array.from({ length: across + 1 }, (_, j) => { const u = (j / across) * 2 - 1, w = (u * p[3]) / 2, c = (bend * p[3] * (1 - u * u)) / m; return [p[0] + s[0] * w + n[0] * c, p[1] + s[1] * w + n[1] * c, p[2] + s[2] * w + n[2] * c]; }));
  });
  return grid(P, false, true, false);
}
/** A cord along a curve: points [x, y, z, radius?]. */
export function tube(pts, r, steps, seg) {
  const R = curve(pts.map((p) => [p[0], p[1], p[2], p[3] === undefined ? r : p[3]]), steps), P = []; let u = null;
  R.forEach((p, i) => {
    const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)]; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...t) || 1; t = t.map((q) => q / l);
    if (!u) u = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; // carried along the curve, so the cord does not twist
    const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = u.map((q, k) => q - t[k] * d); const m = Math.hypot(...u) || 1; u = u.map((q) => q / m);
    const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    P.push(Array.from({ length: seg }, (_, j) => { const g = (j / seg) * Math.PI * 2, c = Math.cos(g) * p[3], q = Math.sin(g) * p[3]; return [p[0] + u[0] * c + v[0] * q, p[1] + u[1] * c + v[1] * q, p[2] + u[2] * c + v[2] * q]; }));
  });
  return grid(P, true, false, true, [0, P.length - 1]);
}

/** A chunky lock of hair: points [x, y, z, width, thickness] along a curve, lens-shaped, may end in a point. out = the point its flat side faces away from ([x, null, z]: an upright axis), or side = the direction of its width. */
export function lock(pts, out, side, steps, seg) {
  const R = curve(pts.map((p) => [p[0], p[1], p[2], p[3] === undefined ? 0.06 : p[3], p[4] === undefined ? (p[3] === undefined ? 0.06 : p[3]) * 0.4 : p[4]]), steps), P = [], nz = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  R.forEach((p, i) => {
    const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], t = nz([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    let w; if (out) { const n = [p[0] - out[0], out[1] === null ? 0 : p[1] - out[1], p[2] - out[2]]; w = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]; } else w = side;
    const d = w[0] * t[0] + w[1] * t[1] + w[2] * t[2]; w = nz(w.map((q, k) => q - t[k] * d)); const n = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]], W = Math.max(0.0005, p[3]) / 2, H = Math.max(0.0005, p[4]) / 2;
    P.push(Array.from({ length: seg }, (_, j) => { const g = (j / seg) * Math.PI * 2, c = Math.cos(g) * W, q = Math.sin(g) * H; return [0, 1, 2].map((k) => p[k] + w[k] * c + n[k] * q); }));
  });
  return grid(P, true, false, false, [0, P.length - 1]);
}
/** A flat detail laid on a rounded face (eyes, mouth, blush): points [side, height] = an outline, or [side, height, width] = a line. on = the egg it lies on [x, y, z, rx, ry, rz], lift = how far above it. */
export function patch(pts, on, lift, steps, K = 3) {
  const [cx, cy, cz, rx, ry, rz] = on, at = (z, y) => { const v = (y - cy) / ry, w = (z - cz) / rz, u = Math.sqrt(Math.max(0.02, 1 - v * v - w * w)), n = [u / rx, v / ry, w / rz], l = Math.hypot(...n); return [cx + rx * u + (n[0] / l) * lift, y + (n[1] / l) * lift, z + (n[2] / l) * lift, n[0] / l, n[1] / l, n[2] / l]; };
  const t = new Tris(), tri = (a, b, c) => { const k = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]); for (const q of k > 0 ? [a, b, c] : [a, c, b]) { t.pos.push(q[0], q[1], q[2]); t.nrm.push(q[3], q[4], q[5]); } };
  if (pts[0].length > 2) {
    const R = curve(pts, steps), rows = R.map((p, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1, w = Math.max(0, p[2]) / 2; return [at(p[0] - (dy / l) * w, p[1] + (dz / l) * w), at(p[0], p[1]), at(p[0] + (dy / l) * w, p[1] - (dz / l) * w)]; });
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 2; j++) { tri(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]); tri(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]); }
    return t.finish();
  }
  const O = curve([...pts, pts[0]], steps).slice(0, -1), n = O.length, z0 = O.reduce((s, p) => s + p[0], 0) / n, y0 = O.reduce((s, p) => s + p[1], 0) / n;
  const ring = (k) => O.map((p) => at(z0 + ((p[0] - z0) * k) / K, y0 + ((p[1] - y0) * k) / K));
  let a = null; for (let k = 1; k <= K; k++) { const b = ring(k), c = at(z0, y0); for (let j = 0; j < n; j++) { const q = (j + 1) % n; if (!a) tri(c, b[j], b[q]); else { tri(a[j], b[j], b[q]); tri(a[j], b[q], a[q]); } } a = b; }
  return t.finish();
}
/**
 * v34: the head all heroes share (tools/paint_faces.py has a copy of these numbers: it paints the faces for this shape). Its own space:
 * +X forward, eyes near height 0. Rows: height, front, back, middle, half width; those below the eyes are stretched to the chin.
 */
export const HEAD = [[-0.0985, 0.0745, 0.05, 0.06, 0.004], [-0.0948, 0.081, 0.03, 0.053, 0.0165], [-0.088, 0.086, 0.004, 0.042, 0.0335], [-0.0785, 0.09, -0.026, 0.031, 0.051], [-0.0685, 0.0925, -0.05, 0.022, 0.065], [-0.056, 0.095, -0.074, 0.014, 0.0765], [-0.041, 0.0975, -0.093, 0.008, 0.0855], [-0.023, 0.0995, -0.107, 0.004, 0.0925], [-0.005, 0.1015, -0.119, 0.001, 0.0968], [0.015, 0.104, -0.126, 0, 0.0995], [0.04, 0.1085, -0.13, 0, 0.1005], [0.07, 0.1105, -0.13, -0.002, 0.1], [0.1, 0.104, -0.125, -0.005, 0.095], [0.128, 0.086, -0.107, -0.009, 0.08], [0.15, 0.054, -0.073, -0.012, 0.052], [0.164, 0.006, -0.03, -0.014, 0.006]];
/** o: chin, eyes, nose, mouth = heights in metres; size, wide, jaw, sharp (the nose) = factors; rings (v58) = rows of its own instead of HEAD. */
export function head(o, seg = 40, steps = 3) {
  const { chin = -0.1, eyes = 0.004, nose = -0.034, mouth = -0.066, size = 1, wide = 1, jaw = 1, sharp = 1 } = o, k = (0.01 - chin) / 0.1085, R = curve(o.rings || HEAD, steps), g = (v, w) => Math.exp(-(v * v) / (w * w));
  const P = R.map(([y0, xf, xb, xm, w0]) => {
    const y = y0 < 0.01 ? 0.01 + (y0 - 0.01) * k : y0, w = w0 * wide * (y0 < 0 ? 1 + (jaw - 1) * Math.min(1, -y0 / 0.05) : 1), row = [];
    for (let j = 0; j < seg; j++) { // more points in front than behind
      const u = (j / seg) * 2 - 1, a = Math.PI * (u * 0.62 + 0.38 * u * u * u), c = Math.cos(a), s = Math.sin(a), n = c > 0 ? 2 / 2.25 : 1, z = w * Math.sign(s) * Math.pow(Math.abs(s), n);
      let x = c > 0 ? xm + (xf - xm) * Math.pow(c, n) : xm + (xm - xb) * c;
      if (c > 0) {
        const d = y - nose; x += 0.0125 * sharp * g(d, d > 0 ? 0.017 : 0.0065) * g(z, 0.0085) - 0.0035 * g(d - 0.043, 0.016) * g(z, 0.03);
        x += (0.0032 * g(y - mouth - 0.0045, 0.0055) + 0.0028 * g(y - mouth + 0.007, 0.005)) * g(z, 0.012) - 0.0028 * g(Math.abs(z) - 0.055, 0.024) * g(y - eyes, 0.022);
      }
      row.push([x * size, y * size, z * size]);
    }
    return row;
  });
  return grid(P, true, false, false, [0, P.length - 1]);
}
/** v59: an upper body in one piece of skin: rings as in a loft, and a chest melted into them with one long slope up to the collar bones.
 *  chestAt [forward, height, to the side], chestSize [depth, height, width] (as an egg's radii), rise = how far it reaches up, lean = how much it leans back on the way. */
export function torso(o, seg = 40, rows = 36) {
  const S = o.rings.map((r) => [r[0], r[1], r[2], r[3] || 0, r[4] || 0, r[5] === undefined ? r[1] : r[5]]).sort((a, b) => a[0] - b[0]), n = S.length, y0 = S[0][0], y1 = S[n - 1][0], { chestAt: C, chestSize: Z, rise = 0.108, lean = 0.36 } = o;
  const slope = (i, k) => (S[i + 1][k] - S[i][k]) / (S[i + 1][0] - S[i][0]), tan = (j, i, k) => { if (!j || j === n - 1) return slope(i, k); const u = slope(j - 1, k), v = slope(j, k); return u * v <= 0 ? 0 : (2 * u * v) / (u + v); };
  const ringAt = (y) => { let i = 0; while (i < n - 2 && y > S[i + 1][0]) i++; const a = S[i], b = S[i + 1], h = b[0] - a[0], t = (y - a[0]) / h, t2 = t * t, t3 = t2 * t; return a.map((v, k) => (k ? v * (2 * t3 - 3 * t2 + 1) + b[k] * (3 * t2 - 2 * t3) + h * (tan(i, i, k) * (t3 - 2 * t2 + t) + tan(i + 1, i, k) * (t3 - t2)) : y)); };
  const P = [], yl = C ? C[1] - Z[1] : 0; // (most rows from the chest up)
  for (let i = 0; i <= rows; i++) {
    const v = i / rows, y = C && yl > y0 && yl < y1 ? (v < 0.3 ? y0 + ((yl - y0) * v) / 0.3 : yl + ((y1 - yl) * (v - 0.3)) / 0.7) : y0 + (y1 - y0) * v, q = ringAt(y), row = [], u = C ? y - C[1] : 0, t = Math.max(0, Math.min(1, (u + 0.03) / 0.09)), K = 0.006 + 0.013 * t * t * (3 - 2 * t), cx = C ? C[0] - q[3] - (u > 0 ? lean * (Math.sqrt(u * u + 0.0004) - 0.02) : 0) : 0, h = C ? u / (u > 0 ? rise : Z[1]) : 0;
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), R0 = 1 / Math.hypot(c / (c > 0 ? q[1] : q[5]), s / q[2]); let R = R0;
      if (C && c > -0.2 && Math.abs(h) < 1.6) { // where the ray from the middle leaves ribs and chest, softly joined
        let lo = R0 * 0.98, hi = R0 + 0.12;
        for (let k = 0; k < 16; k++) {
          const r = (lo + hi) / 2, x = r * c, z = r * s, e = (w) => (Math.sqrt(((x - cx) / Z[0]) ** 2 + h * h + ((z - w) / Z[2]) ** 2) - 1) * Z[0], F = [r - R0, e(C[2]), e(-C[2])], m = Math.min(...F);
          if (m - K * Math.log(F.reduce((v, f) => v + Math.exp((m - f) / K), 0)) < 0) lo = r; else hi = r;
        }
        R = lo;
      }
      row.push([q[3] + R * c, y, q[4] + R * s]);
    }
    P.push(row);
  }
  return grid(P, true, false, false, [0, P.length - 1]);
}
/** The same shape with one flat shade per triangle ("facet": true): the cut-paper look of low-poly art. */
function facet(g) {
  for (let i = 0; i < g.count; i += 3) {
    const P = g.pos, o = i * 3, u = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]], v = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-12) continue;
    for (let k = 0; k < 9; k++) g.nrm[o + k] = n[k % 3] / l;
  }
  return g;
}

/** Build geometry for a part spec (see data/models/*.json). */
function shapeOf(p) {
  const shape = p.shape;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  switch (shape) {
    case 'box': { const s = Array.isArray(p.size) ? p.size : [1, 1, 1]; return { key: `box:${s}`, make: () => box(s[0], s[1], s[2]) }; }
    case 'sphere': { const r = num(p.radius, 0.5), d = num(p.detail, 8); return { key: `sph:${r}:${d}`, make: () => sphere(r, d) }; }
    case 'cylinder': {
      const rt = num(p.radiusTop, num(p.radius, 0.5)), rb = num(p.radiusBottom, num(p.radius, 0.5)), h = num(p.height, 1), d = num(p.detail, 8);
      return { key: `cyl:${rt}:${rb}:${h}:${d}${p.open ? 'o' : ''}`, make: () => cylinder(rt, rb, h, d, p.open) };
    }
    case 'cone': { const r = num(p.radius, 0.5), h = num(p.height, 1), d = num(p.detail, 8); return { key: `cyl:0:${r}:${h}:${d}${p.open ? 'o' : ''}`, make: () => cylinder(0, r, h, d, p.open) }; }
    case 'ico': { const r = num(p.radius, 0.5), d = num(p.detail, 0); return { key: `ico:${r}:${d}`, make: () => ico(r, d) }; }
    case 'octa': { const r = num(p.radius, 0.5); return { key: `oct:${r}`, make: () => octa(r) }; }
    case 'torus': { const r = num(p.radius, 0.5), tu = num(p.tube, 0.1), d = num(p.detail, 16); return { key: `tor:${r}:${tu}:${d}`, make: () => torus(r, tu, d) }; }
    // v26: smooth shapes
    case 'loft': { const r = Array.isArray(p.rings) && p.rings.length > 1 ? p.rings : [[-0.5, 0.2, 0.2], [0, 0.3, 0.3], [0.5, 0.2, 0.2]], d = num(p.detail, 14), s = num(p.smooth, 2), a = Array.isArray(p.arc) ? p.arc : null, w = Array.isArray(p.wave) ? p.wave : null, c = Array.isArray(p.check) ? p.check : null; return { key: `loft:${JSON.stringify(r)}:${d}:${s}:${a}:${w}:${c}`, make: () => loft(r, d, s, a, w, c) }; }
    case 'ellipsoid': { const r = Array.isArray(p.radii) ? p.radii : [0.5, 0.5, 0.5], d = num(p.detail, 14); return { key: `ell:${r}:${d}`, make: () => ellipsoid(r[0], r[1], r[2], d) }; }
    case 'ribbon': { const q = Array.isArray(p.points) && p.points.length > 1 ? p.points : [[0, 0.5, 0, 0.3], [0, -0.5, 0, 0.3]], sd = Array.isArray(p.side) ? p.side : [0, 0, 1], s = num(p.smooth, 3), n = num(p.across, 3), b = num(p.bend, 0.1); return { key: `rib:${JSON.stringify(q)}:${sd}:${s}:${n}:${b}`, make: () => ribbon(q, sd, s, n, b) }; }
    case 'tube': { const q = Array.isArray(p.points) && p.points.length > 1 ? p.points : [[0, -0.5, 0], [0, 0.5, 0]], r = num(p.radius, 0.04), s = num(p.smooth, 3), n = num(p.detail, 6); return { key: `tube:${JSON.stringify(q)}:${r}:${s}:${n}`, make: () => tube(q, r, s, n) }; }
    case 'lock': { const q = Array.isArray(p.points) && p.points.length > 1 ? p.points : [[0, 0.2, 0, 0.1, 0.04], [0, -0.2, 0, 0, 0]], o = Array.isArray(p.out) ? p.out : null, sd = Array.isArray(p.side) ? p.side : [0, 0, 1], s = num(p.smooth, 3), n = num(p.detail, 6); return { key: `lock:${JSON.stringify(q)}:${JSON.stringify(o)}:${sd}:${s}:${n}`, make: () => lock(q, o, sd, s, n) }; }
    case 'patch': { const q = Array.isArray(p.points) && p.points.length > 1 ? p.points : [[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]], o = Array.isArray(p.on) && p.on.length === 6 ? p.on : [0, 0, 0, 0.12, 0.19, 0.115], l = num(p.lift, 0.003), s = num(p.smooth, 3), d = Math.max(1, num(p.detail, 3)); return { key: `patch:${JSON.stringify(q)}:${o}:${l}:${s}:${d}`, make: () => patch(q, o, l, s, d) }; }
    case 'sheet': { const q = Array.isArray(p.rows) && p.rows.length > 1 && p.rows.every((o) => Array.isArray(o) && o.length === p.rows[0].length && o.length > 1) ? p.rows : [[[0, 0.1, -0.1], [0, 0.1, 0.1]], [[0, -0.1, -0.1], [0, -0.1, 0.1]]]; return { key: `sheet:${JSON.stringify(q)}`, make: () => grid(q, false, true, false) }; } // v34.1: cloth cut to any shape: rows of points, seen from both sides
    case 'head': { const o = {}; if (Array.isArray(p.rings) && p.rings.length > 3) o.rings = p.rings; for (const k of ['chin', 'eyes', 'nose', 'mouth', 'size', 'wide', 'jaw', 'sharp']) if (typeof p[k] === 'number') o[k] = p[k]; const d = num(p.detail, 40), s = num(p.smooth, 3); return { key: `head:${JSON.stringify(o)}:${d}:${s}`, make: () => head(o, d, s) }; } // v34
    case 'torso': { const o = { rings: Array.isArray(p.rings) && p.rings.length > 2 ? p.rings : [[0, 0.09, 0.13], [0.25, 0.08, 0.1], [0.5, 0.05, 0.05]] }, v = (q) => Array.isArray(q) && q.length === 3 && q.every((k) => k > 0); if (v(p.chestAt) && v(p.chestSize)) { o.chestAt = p.chestAt; o.chestSize = p.chestSize; } for (const k of ['rise', 'lean']) if (typeof p[k] === 'number') o[k] = p[k]; const d = num(p.detail, 40), n = num(p.across, 36); return { key: `torso:${JSON.stringify(o)}:${d}:${n}`, make: () => torso(o, d, n) }; }
    default: return null;
  }
}

/** Geometry of a part: { key, make() }, or null for a group. */
export function fromPart(p) {
  const s = shapeOf(p);
  return s && p.facet ? { key: s.key + ':facet', make: () => facet(s.make()) } : s;
}
