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

export function cylinder(rt, rb, h, seg) {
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

/** Build geometry for a part spec (see data/models/*.json). */
export function fromPart(p) {
  const shape = p.shape;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  switch (shape) {
    case 'box': { const s = Array.isArray(p.size) ? p.size : [1, 1, 1]; return { key: `box:${s}`, make: () => box(s[0], s[1], s[2]) }; }
    case 'sphere': { const r = num(p.radius, 0.5), d = num(p.detail, 8); return { key: `sph:${r}:${d}`, make: () => sphere(r, d) }; }
    case 'cylinder': {
      const rt = num(p.radiusTop, num(p.radius, 0.5)), rb = num(p.radiusBottom, num(p.radius, 0.5)), h = num(p.height, 1), d = num(p.detail, 8);
      return { key: `cyl:${rt}:${rb}:${h}:${d}`, make: () => cylinder(rt, rb, h, d) };
    }
    case 'cone': { const r = num(p.radius, 0.5), h = num(p.height, 1), d = num(p.detail, 8); return { key: `cyl:0:${r}:${h}:${d}`, make: () => cylinder(0, r, h, d) }; }
    case 'ico': { const r = num(p.radius, 0.5), d = num(p.detail, 0); return { key: `ico:${r}:${d}`, make: () => ico(r, d) }; }
    case 'octa': { const r = num(p.radius, 0.5); return { key: `oct:${r}`, make: () => octa(r) }; }
    case 'torus': { const r = num(p.radius, 0.5), tu = num(p.tube, 0.1), d = num(p.detail, 16); return { key: `tor:${r}:${tu}:${d}`, make: () => torus(r, tu, d) }; }
    default: return null;
  }
}
