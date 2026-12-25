// v30: knees, elbows, a waist and a neck for every hero and mercenary, and how they stand, breathe, walk and fight.
//
// The model files stay as they are: one part per arm ("anim": "armL" / "armR") and per leg ("legL" / "legR"). When such a model is
// built, its limbs are cut at the knee, the elbow and (if there is a foot) the ankle, and the parts above the waist hang from a "spine".
// The numbers for all movement are in data/motion.json; a model may place its joints itself with "rig": { "knee": 0.42, "elbow": 0.26 }
// (metres down from the hip / shoulder), or refuse them with "rig": false.
import { mat4, deg, lerp, clamp } from './math.js';
import { sample } from './anim.js';

const TAU = Math.PI * 2, LIMBS = ['legL', 'legR', 'armL', 'armR'];
const smooth = (t) => t * t * (3 - 2 * t);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const matOf = (n) => mat4.compose(mat4.create(), n.pos[0], n.pos[1], n.pos[2], n.rot[0], n.rot[1], n.rot[2], n.scl[0], n.scl[1], n.scl[2]);
const mul = (a, b) => mat4.multiply(mat4.create(), a, b);
const find = (list, anim) => list.find((n) => n.anim === anim);

/* ------------------------------------------------------------ building */

/** Every mesh under a node with its matrix up to that node's parent; "moving" = something in there turns by itself. */
function meshesOf(node, M, out, part) {
  part = node.part || part;
  const W = mul(M, matOf(node));
  if (node.mesh) out.meshes.push([node, W, !!(part && (part.check || part.arc || part.shape === 'sheet'))]); // (true: a thin shell, open at the cut)
  if (node.anim || node.socket) out.moving = true;
  for (const c of node.children) meshesOf(c, W, out, part);
  return out;
}

function eachPoint(meshes, fn) {
  for (const [n, W] of meshes) {
    const P = n.mesh.geo.pos;
    for (let i = 0; i < n.mesh.geo.count; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; fn(W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13], W[2] * x + W[6] * y + W[10] * z + W[14]); }
  }
}

/** Cut a mesh by the plane "d along u". Two closed halves (the lower one starts at the joint), and the outline of the cut. */
function cutGeo(lib, geo, W, u, d, open) {
  const N = [W[5] * W[10] - W[6] * W[9], W[6] * W[8] - W[4] * W[10], W[4] * W[9] - W[5] * W[8], W[2] * W[9] - W[1] * W[10], W[0] * W[10] - W[2] * W[8], W[1] * W[8] - W[0] * W[9], W[1] * W[6] - W[2] * W[5], W[2] * W[4] - W[0] * W[6], W[0] * W[5] - W[1] * W[4]];
  const flip = W[0] * N[0] + W[1] * N[1] + W[2] * N[2] < 0 ? -1 : 1, up = [], lo = [], rim = [];
  const vert = (i) => {
    const x = geo.pos[i * 3], y = geo.pos[i * 3 + 1], z = geo.pos[i * 3 + 2], a = geo.nrm[i * 3], b = geo.nrm[i * 3 + 1], c = geo.nrm[i * 3 + 2];
    const n = unit([N[0] * a + N[3] * b + N[6] * c, N[1] * a + N[4] * b + N[7] * c, N[2] * a + N[5] * b + N[8] * c]);
    return [W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13], W[2] * x + W[6] * y + W[10] * z + W[14], n[0] * flip, n[1] * flip, n[2] * flip, ...(geo.col ? geo.col.subarray(i * 4, i * 4 + 4) : [])];
  };
  const far = (v) => dot(v, u) - d, tri = (out, poly) => { for (let i = 1; i < poly.length - 1; i++) out.push(poly[0], poly[i], poly[i + 1]); };
  for (let i = 0; i < geo.count; i += 3) {
    const T = [vert(i), vert(i + 1), vert(i + 2)], S = T.map(far), A = [], B = [];
    for (let k = 0; k < 3; k++) {
      const p = T[k], q = T[(k + 1) % 3], s = S[k], t = S[(k + 1) % 3];
      (s <= 0 ? A : B).push(p);
      if ((s <= 0) !== (t <= 0)) { const f = s / (s - t), m = p.map((v, j) => v + (q[j] - v) * f); A.push(m); B.push(m); rim.push(m); }
    }
    if (A.length > 2) tri(up, A);
    if (B.length > 2) tri(lo, B);
  }
  // close both ends with the outline of the cut (limbs are round or square: its hull is enough)
  const e1 = unit(cross(Math.abs(u[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0], u)), e2 = cross(u, e1);
  const flat = rim.map((p) => [dot(p, e1), dot(p, e2), p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const h = []; for (const p of list) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break; h.pop(); } h.push(p); } h.pop(); return h; };
  const hull = flat.length > 2 ? [...half(flat), ...half(flat.slice().reverse())] : [];
  if (hull.length > 2 && !open) { // counter-clockwise round +u
    tri(up, hull.map(([, , p]) => [p[0], p[1], p[2], u[0], u[1], u[2], ...p.slice(6)]));
    tri(lo, hull.map(([, , p]) => [p[0], p[1], p[2], -u[0], -u[1], -u[2], ...p.slice(6)]).reverse());
  }
  const make = (V, shift) => {
    if (!V.length) return null;
    const pos = new Float32Array(V.length * 3), nrm = new Float32Array(V.length * 3), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    V.forEach((v, i) => { for (let k = 0; k < 3; k++) { const c = v[k] - u[k] * shift; pos[i * 3 + k] = c; nrm[i * 3 + k] = v[3 + k]; if (c < min[k]) min[k] = c; if (c > max[k]) max[k] = c; } });
    const g = lib.r.createGeometry({ pos, nrm, count: V.length, min, max, tex: geo.tex || null, col: geo.col ? new Float32Array(V.flatMap((v) => v.slice(6, 10))) : null });
    lib.cuts.made.push(g); return g;
  };
  return { up: make(up, 0), lo: make(lo, d), rim: hull.map((q) => q[2]) };
}

/** The same cut is made once and shared by every copy of the model. */
function cut(lib, geo, W, u, d, open) {
  if (!lib.cuts) lib.cuts = { by: new WeakMap(), made: [] };
  let m = lib.cuts.by.get(geo); if (!m) lib.cuts.by.set(geo, (m = new Map()));
  const key = Array.from(W, (v) => v.toFixed(4)).join() + '|' + u + '|' + d;
  if (!m.has(key)) m.set(key, cutGeo(lib, geo, W, u, d, open));
  return m.get(key);
}

/** Split a limb at "d along u": what is below goes to a new joint node, what crosses is cut in two, and a ball fills the bend. */
function addJoint(lib, Node, limb, u, d, name, square) {
  const J = new Node(name); J.anim = name; J.rigged = true; J.pos = [u[0] * d, u[1] * d, u[2] * d];
  const keep = [], I = mat4.create(), down = (c) => { c.pos = [c.pos[0] - J.pos[0], c.pos[1] - J.pos[1], c.pos[2] - J.pos[2]]; J.children.push(c); };
  let ball = null;
  for (const c of limb.children) {
    const own = !!c.mesh, got = meshesOf(c, I, { meshes: [], moving: false }); let a = Infinity, b = -Infinity;
    eachPoint(got.meshes, (x, y, z) => { const s = x * u[0] + y * u[1] + z * u[2]; if (s < a) a = s; if (s > b) b = s; });
    if (!got.meshes.length) a = b = dot(c.pos, u);
    const mid = c.anim || got.moving ? (got.meshes.length && !c.socket ? Math.min(dot(c.pos, u) || (a + b) / 2, b) : dot(c.pos, u)) : null;
    const below = mid !== null ? mid > d : a > d - 0.03 || (b > d + 0.03 ? false : (a + b) / 2 > d), above = mid !== null ? !below : b < d + 0.03;
    if (own && !ball && (b > d - 0.035 && a < d + 0.035)) { // how thick is the limb at the joint?
      const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity], C = [0, 0, 0], hue = [0, 0, 0, 0, 0], see = (p) => { if (p.length > 9) { for (let k = 0; k < 4; k++) hue[k] += p[6 + k]; hue[4]++; } lo[0] = Math.min(lo[0], p[0]); hi[0] = Math.max(hi[0], p[0]); lo[1] = Math.min(lo[1], p[2]); hi[1] = Math.max(hi[1], p[2]); };
      if (a < d && b > d) cut(lib, c.mesh.geo, matOf(c), u, d).rim.forEach(see); else eachPoint(got.meshes, (x, y, z) => { if (Math.abs(x * u[0] + y * u[1] + z * u[2] - d) < 0.04) see([x, y, z]); });
      if (hi[0] > lo[0]) { C[0] = (lo[0] + hi[0]) / 2 - J.pos[0]; C[2] = (lo[1] + hi[1]) / 2 - J.pos[2]; ball = { C, r: [(hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2], mesh: hue[4] ? { ...c.mesh, color: c.mesh.color.map((v, k) => (v * hue[k]) / hue[4]), glow: c.mesh.glow + hue[3] / hue[4] } : c.mesh }; }
    }
    if (c.part && c.part.below) down(c); // v32: "below": true = hangs from the lower half whatever its size (plates that rise over the knee or elbow)
    else if (above) keep.push(c);
    else if (below) down(c);
    else for (const [n, W, open] of got.meshes) {
      const g = cut(lib, n.mesh.geo, W, u, d, open), half = (geo, list) => { if (!geo) return; const h = new Node('mesh'); h.mesh = { ...n.mesh, geo }; h.part = n.part || c.part; list.push(h); };
      half(g.up, keep); half(g.lo, J.children);
    }
  }
  if (ball) {
    const [rx, rz] = ball.r, g = lib.geo(square ? { shape: 'cylinder', radius: rx, height: rz * 2, detail: 12 } : { shape: 'ellipsoid', radii: [rx, Math.min(rx, rz), rz].map((v) => +(v * 0.995).toFixed(4)), detail: 12 }), b = new Node('mesh');
    b.pos = ball.C; if (square) b.rot = [Math.PI / 2, 0, 0]; b.mesh = { ...ball.mesh, geo: g }; J.children.push(b);
  }
  if (ball && /^knee/.test(name)) { // v31: a curved leg bends in the middle of its knee
    const [x, , z] = ball.C; J.pos[0] += x; J.pos[2] += z; for (const c of J.children) c.pos = [c.pos[0] - x, c.pos[1], c.pos[2] - z];
  }
  limb.children = keep; limb.children.push(J); return J;
}

/** Give a freshly built hero or mercenary (arms, legs and both hands) its joints. Called by ModelLibrary.build. */
export function rigModel(lib, Node, model) {
  const spec = model.spec, own = spec.rig && typeof spec.rig === 'object' ? spec.rig : {}, L = {};
  if (spec.rig === false || !model.sockets.mainHand || !model.sockets.offHand) return;
  for (const k of LIMBS) { L[k] = find(model.root.children, k); if (!L[k]) return; L[k].rigged = true; }
  const R = model.rig = { L, base: {}, main: null, off: null };
  // legs: with a hip high enough for knees, or only feet under a robe
  R.gait = own.gait || ''; R.heels = !!own.heels; const hip = L.legL.pos[1]; R.hip = hip; R.robe = hip < 0.45;
  for (const s of ['L', 'R']) {
    const leg = L['leg' + s], box = !!leg.part && leg.part.shape === 'box', down = [0, -1, 0]; let foot = null;
    if (!R.robe) {
      R.knee = own.knee || hip * 0.5;
      const K = L['knee' + s] = addJoint(lib, Node, leg, down, R.knee, 'knee' + s, box);
      foot = K.children.filter((c) => /foot|shoe/i.test(c.name));
      if (foot.length) { // the ankle: the foot stays flat on the ground while the leg moves over it
        const A = L['ankle' + s] = new Node('ankle' + s), y = own.ankle ? own.ankle - R.knee : Math.min(...foot.map((f) => { let top = -Infinity; eachPoint(meshesOf(f, mat4.create(), { meshes: [] }).meshes, (a, b) => { top = Math.max(top, b); }); return -top; })) + 0.01;
        A.anim = 'ankle' + s; A.rigged = true; A.pos = [foot[0].pos[0] * 0.5, -y, 0]; R.ankle = R.knee + y;
        K.children = K.children.filter((c) => !foot.includes(c));
        for (const f of foot) { f.pos = [f.pos[0] - A.pos[0], f.pos[1] - A.pos[1], f.pos[2] - A.pos[2]]; A.children.push(f); }
        K.children.push(A); R.toe = 0; for (const f of foot) eachPoint(meshesOf(f, mat4.create(), { meshes: [] }).meshes, (a) => { R.toe = Math.max(R.toe, a); });
      } else R.ankle = hip;
    }
    const arm = L['arm' + s], slot = s === 'L' ? 'offHand' : 'mainHand', sock = model.sockets[slot], u = unit(sock.pos), reach = Math.hypot(...sock.pos);
    R['u' + s] = u; R.elbow = own.elbow || reach * 0.51; R.reach = reach;
    L['elbow' + s] = addJoint(lib, Node, arm, u, R.elbow, 'elbow' + s, !!arm.part && arm.part.shape === 'box');
    R['sock' + s] = sock; sock.rigged = true;
  }
  // the waist and the neck: parts of the upper body lean, breathe and twist together
  const top = L.armL.pos[1], waist = own.waist || top - 0.5, sp = new Node('spine'), nk = new Node('neck'), hp = new Node('hips'), stay = [], still = own.lower || [];
  sp.anim = 'spine'; nk.anim = 'neck'; hp.anim = 'hips'; sp.rigged = nk.rigged = hp.rigged = true; sp.pos = [0, waist, 0]; hp.pos = [0, waist, 0]; nk.pos = [0, top + 0.08, 0];
  for (const c of model.root.children) {
    if (c === L.legL || c === L.legR) { stay.push(c); continue; }
    const got = meshesOf(c, mat4.create(), { meshes: [] }); let a = Infinity, b = -Infinity; eachPoint(got.meshes, (x, y) => { if (y < a) a = y; if (y > b) b = y; });
    const mid = got.meshes.length ? (a + b) / 2 : c.pos[1], arm = c === L.armL || c === L.armR;
    if (!arm && (still.includes(c.name) || mid < waist + 0.06)) { c.pos = [c.pos[0], c.pos[1] - waist, c.pos[2]]; hp.children.push(c); continue; }
    if (!arm && (mid > top + 0.1 || (mid > waist + 0.1 && /hair|curl|braid|pigtail|beard|hood|strand|coif/i.test(c.name)))) { c.pos = [c.pos[0], c.pos[1] - nk.pos[1], c.pos[2]]; nk.children.push(c); } else { c.pos = [c.pos[0], c.pos[1] - waist, c.pos[2]]; sp.children.push(c); }
  }
  nk.pos[1] -= waist; sp.children.push(nk); stay.push(hp, sp); model.root.children = stay; L.spine = sp; L.neck = nk; L.hips = hp;
  for (const k in L) R.base[k] = { pos: L[k].pos.slice(), rot: L[k].rot.slice() };
  for (const k of ['L', 'R']) R.base['sock' + k] = { rot: R['sock' + k].rot.slice() };
  model.anims.push(...Object.values(L).filter((n) => !model.anims.includes(n)));
}

/* ------------------------------------------------------------ moving */

const ARM0 = { arm: [6, 0, 0], elbow: 14, swing: 1 };
/** Numbers used where data/motion.json says nothing. */
const REST = { stand: {}, breathe: {}, walk: {}, main: {}, off: {} };

/** 0: feet planted, only the waist turns. 1: a spin (the whole body turns round, still on its feet). 2: a dive (tilted as a whole), or a kick ("free": true, v58: the legs go where their tracks say). */
function wholeBody(anim, fresh) {
  if (anim._whole === undefined || fresh) Object.defineProperty(anim, '_whole', { value: anim.free ? 2 : (anim.tracks.root || []).reduce((v, k) => Math.max(v, Math.abs(k.rot[2]) > 30 ? 2 : Math.abs(k.rot[1]) > 90 ? 1 : 0), 0), configurable: true });
  return anim._whole;
}

/** Where a foot is at phase u (0..1) of a step: [forward -1..1, height 0..1, toe angle in degrees]. up: toes up on landing, off: heel up when it pushes off (v59: far less in high heels). */
function step(u, duty, up = 14, off = -38) {
  u -= Math.floor(u);
  if (u < duty) { const k = u / duty; return [1 - 2 * k, k > 0.62 ? smooth((k - 0.62) / 0.38) * 0.22 : 0, k < 0.18 ? up * (1 - k / 0.18) : k > 0.62 ? off * smooth((k - 0.62) / 0.38) : 0]; }
  const k = (u - duty) / (1 - duty);
  return [-1 + 2 * smooth(k), 0.22 * (1 - k) + Math.sin(Math.PI * Math.pow(k, 0.8)), lerp(off, up, smooth(Math.min(1, k * 1.15)))];
}

const _m = [mat4.create(), mat4.create(), mat4.create()]; const _c = [mat4.create(), mat4.create(), mat4.create(), mat4.create()];
function setRot(n, x, y, z) { n.rot[0] = x; n.rot[1] = y; n.rot[2] = z; }
const local = (o, n) => mat4.compose(o, n.pos[0], n.pos[1], n.pos[2], n.rot[0], n.rot[1], n.rot[2], 1, 1, 1);

/** Bring a hand to a point (in the space of the shoulders): bends the elbow and turns the arm. The elbow points down and outwards. */
function reachFor(R, s, T, w, way) {
  const L = R.L, A = L['arm' + s], E = L['elbow' + s], u = R['u' + s], a = R.elbow, b = R.reach - a, side = s === 'L' ? -1 : 1;
  const at = (n) => { const m = mat4.multiply(_m[2], local(_m[0], A), local(_m[1], E)); return mat4.transform(m, u[0] * n, u[1] * n, u[2] * n); };
  if (w < 0.004) return; // (v37: at rest it must not touch the arm: a raised two-handed weapon used to tip over forwards)
  let bent = null; if (w < 1) { const now = at(b), m = local(_m[0], A), el = mat4.transform(m, u[0] * a, u[1] * a, u[2] * a), n = [now[0] - A.pos[0], now[1] - A.pos[1], now[2] - A.pos[2]], N = unit(n), g = [el[0] - A.pos[0], el[1] - A.pos[1], el[2] - A.pos[2]], k = dot(g, N); bent = unit([g[0] - N[0] * k, g[1] - N[1] * k, g[2] - N[2] * k]); T = [lerp(now[0], T[0], w), lerp(now[1], T[1], w), lerp(now[2], T[2], w)]; }
  const v = [T[0] - A.pos[0], T[1] - A.pos[1], T[2] - A.pos[2]], r = clamp(Math.hypot(v[0], v[1], v[2]), 0.12, R.reach * 0.995), V = unit(v);
  const e = Math.acos(clamp((r * r - a * a - b * b) / (2 * a * b), -1, 1)), ce = Math.cos(e), se = Math.sin(e);
  const h = unit([u[0] * a + (u[0] * ce - u[1] * se) * b, u[1] * a + (u[0] * se + u[1] * ce) * b, u[2] * R.reach]), P0 = unit(way ? [way[0], way[1], side * way[2]] : [-0.55, -1, side * 0.75]), pole = bent ? [0, 1, 2].map((i) => lerp(bent[i], P0[i], w)) : P0; // (way: where the elbow points)
  const kq = dot(u, h), q = unit([u[0] - h[0] * kq, u[1] - h[1] * kq, u[2] - h[2] * kq]), kp = dot(pole, V), p = unit([pole[0] - V[0] * kp, pole[1] - V[1] * kp, pole[2] - V[2] * kp]), c = cross(h, q), d = cross(V, p);
  const M = (i, j) => V[i] * h[j] + p[i] * q[j] + d[i] * c[j]; // the rotation that takes the bent arm to where it has to be
  setRot(A, Math.atan2(-M(1, 2), M(2, 2)), Math.asin(clamp(M(0, 2), -1, 1)), Math.atan2(-M(0, 1), M(0, 0)));
  E.rot[2] = e;
}

/** A leg from the hip to a foot "x" metres ahead and "h" metres below the hip. R.narrow: how far the legs come in from a wide stance (0..1). */
function legTo(R, s, x, h, side, pitch) {
  const L = R.L, a = R.knee, b = R.ankle - a, r = clamp(Math.hypot(x, h), Math.abs(a - b) + 0.05, (a + b) * 0.9995);
  const e = Math.acos(clamp((r * r - a * a - b * b) / (2 * a * b), -1, 1)), t = Math.atan2(x, h) + Math.atan2(b * Math.sin(e), a + b * Math.cos(e)), B = R.base['leg' + s].rot;
  setRot(L['leg' + s], B[0] * (1 - (R.narrow || 0)) + side, B[1], B[2] + t); L['knee' + s].rot[2] = -e;
  if (L['ankle' + s]) L['ankle' + s].rot[2] = pitch * deg - t + e;
}

/** What the hands do: "main" and "off" of data/motion.json, by the kind of item held ("sword2": two-handed). */
function stanceOf(R, M) {
  const key = (it) => (it ? it.kind + (it.twoHanded ? '2' : '') : 'none'), pick = (T, it) => T[key(it)] || (it && T[it.kind]) || T.default || ARM0;
  R.sMain = pick(M.main, R.main);
  R.sOff = R.off ? pick(M.off, R.off) : R.sMain.free || M.off.none || ARM0;
  const g = (M.gaits && M.gaits[R.gait]) || {}, h = (R.heels && M.heels) || {}, f = h.feet || {}; R.gaitStand = { ...M.stand, ...h.stand, ...g.stand, ...f.stand }; R.gaitWalk = { ...M.walk, ...h.walk, ...g.walk, ...f.walk }; R.kick = f.kick === undefined ? -30 : f.kick; // v35: a way of walking of its own ("rig": { "gait": "prowl" } in the model)
  if (g.main && !R.main && !R.off) { R.sMain = g.main; R.sOff = g.off || g.main; } // v58: empty hands on guard
  R.motion = M;
}

/**
 * Pose a jointed model. st: walk (phase), move 0..1, fwd / side (which way it walks, seen from its front), act, time (s, for breathing), lie 0..1.
 * Sets model.bodyLift (height of the hips) and model.bodyRot (only for spins and dives).
 */
export function poseRig(model, st, motion) {
  const R = model.rig, L = R.L, B = R.base, M = motion || REST; if (R.motion !== M || !R.sMain) stanceOf(R, M);
  const S = R.gaitStand, W = R.gaitWalk, Q = M.breathe, mv = clamp(st.move || 0, 0, 1), t = st.time || 0;
  const act = st.act || null, tr = act ? act.anim.tracks : null; let env = 0;
  if (act) { env = clamp(Math.min(act.chain ? 1 : act.t / 0.12, (1 - act.t) / 0.2), 0, 1); env = smooth(env); } // (chain: goes straight on from the blow before)
  const kind = act ? wholeBody(act.anim, st.fresh) : 0, whole = kind === 2, at = (k) => (tr && tr[k] ? sample(tr[k], act.t) : null), root = at('root');
  const br = Math.sin((t / (Q.time || 3.4)) * TAU) * (1 - (st.lie || 0)) * (1 - 0.75 * mv), front = R.sMain.front === 'R' ? -1 : 1, ds = clamp(st.dash || 0, 0, 1) * (act && act.anim.glide ? 0.15 : 1); // front: 1 = left foot ahead
  const fwd = st.fwd === undefined ? 1 : st.fwd, side = st.side || 0, u = (st.walk || 0) / TAU, duty = W.ground || 0.46, c = Math.cos(TAU * (u - 0.02)) * mv * (fwd < -0.3 ? -1 : 1);

  R.narrow = lerp(S.narrow || 0, W.narrow || 0, mv);
  /* legs */
  const bob = -Math.cos(TAU * 2 * (u - 0.03)) * (W.bob === undefined ? 0.035 : W.bob) * mv;
  let sink = lerp(lerp(S.sink || 0.03, W.sink || 0.045, mv), 0.15, ds) - (br * (Q.rise || 0.015) * 0.35), D0 = R.robe ? 1 : R.ankle;
  const F = R._f || (R._f = { L: [0, 0, 0, 0], R: [0, 0, 0, 0] });
  for (const s of ['L', 'R']) {
    const f = F[s], sg = s === 'L' ? front : -front, g = step(u + (s === 'L' ? 0 : 0.5), duty, W.toeUp, W.pushOff), len = (W.stride || 0.5) * (R.robe ? 0.42 : 1), o = act && !whole ? at('leg' + s) : null, lg = o ? env * (1 - 0.85 * mv) : 0;
    let x = lerp(sg > 0 ? (S.ahead || 0.17) : -(S.behind || 0.16), g[0] * len * fwd, mv), h = g[1] * (W.lift || 0.2) * mv, sd = (g[0] * len * side * (W.sideways === undefined ? 0.8 : W.sideways) * mv) + (1 - mv) * (s === 'L' ? -1 : 1) * (S.wide || 0), p = lerp(sg > 0 ? 0 : -(S.heel || 0), g[2] * (fwd < 0 ? -0.4 : 1), mv);
    if (ds > 0) { x = lerp(x, sg > 0 ? 0.42 : -0.5, ds); h = lerp(h, sg > 0 ? 0 : 0.1, ds); p = lerp(p, sg > 0 ? 0 : (W.pushOff || -38) - 7, ds); } // rushing: one long stride
    let sx = Math.atan2(sd, D0) * -1;
    if (o) { x = lerp(x, D0 * Math.sin(clamp(o[2], -60, 60) * deg), lg); sx = lerp(sx, o[0] * deg, lg); p *= 1 - lg; const r = D0 * (Math.abs(o[0]) > 10 ? 0.998 : 0.985); sink = Math.max(sink, lg * (D0 - Math.sqrt(Math.max(0.1, r * r - x * x)) * Math.cos(sx))); }
    // a raised heel rolls over the toes, a leaning leg without a foot over its edge: neither goes into the ground
    h += R.robe ? 0 : L['ankle' + s] ? Math.sin(Math.max(0, -p) * deg) * R.toe + Math.sin(Math.max(0, p) * deg) * 0.06 : 0.09 * Math.min(1, Math.abs(x) / D0);
    f[0] = x; f[1] = h; f[2] = sx; f[3] = p;
  }
  const lift = at('lift'); if (lift && lift[1] < 0) sink -= lift[1] * (1 - mv); // (a crouch: the feet stay where they are)
  const H = D0 - sink + bob;
  for (const s of ['L', 'R']) {
    const f = F[s], n = L['leg' + s];
    if (R.robe) { n.pos[0] = B['leg' + s].pos[0] + clamp(f[0] * 0.8, -0.17, 0.17);
      n.pos[1] = B['leg' + s].pos[1] + f[1] * 0.7 + sink - bob; setRot(n, B['leg' + s].rot[0], 0, B['leg' + s].rot[2] + f[3] * deg * 0.7); continue; }
    legTo(R, s, f[0], Math.max(0.2, (H - f[1]) / Math.max(0.6, Math.cos(f[2]))), f[2], f[3]);
    const o = whole ? at('leg' + s) : null;
    if (o) { n.rot[2] = lerp(n.rot[2], B['leg' + s].rot[2] + o[2] * deg, env); n.rot[0] = lerp(n.rot[0], B['leg' + s].rot[0] + o[0] * deg, env); const k = at('knee' + s); L['knee' + s].rot[2] = lerp(L['knee' + s].rot[2], (k ? k[2] : -22) * deg, env); if (L['ankle' + s]) L['ankle' + s].rot[2] = lerp(L['ankle' + s].rot[2], R.kick * deg, env); }
  }
  model.bodyLift = H - D0 + (lift && lift[1] > 0 ? lift[1] : 0); model.bodyRot = kind && root ? [whole ? root[0] * deg : 0, root[1] * deg, whole ? root[2] * deg : 0] : null;

  /* waist and neck */
  const sp = L.spine, nk = L.neck, turn = whole || !root ? null : kind ? [root[0], 0, root[2]] : root;
  let sx = side * (W.lean || 9) * 0.5 * mv, sy = -(S.turn || 0) * front * (1 - mv) + (W.twist || 7) * c, sz = -lerp(S.lean || 5, (W.lean || 9) * clamp(fwd, -0.4, 1), mv) + br * (Q.chest || 0.8) - 17 * ds;
  if (turn) { const back = 1 - 0.6 * env; sx = sx * back + turn[0]; sy = sy * back + turn[1]; sz = sz * back + turn[2]; }
  setRot(sp, sx * deg, sy * deg, sz * deg); sp.pos[1] = B.spine.pos[1] + br * (Q.rise || 0.015) * 0.65;
  setRot(L.hips, sx * 0.3 * deg, sy * 0.8 * deg, clamp(sz, -30, 30) * (R.robe ? 0.2 : 0.35) * deg); // (belts, skirts and robes follow a little)
  const hd = at('head'), headNode = R.headNode === undefined ? (R.headNode = find(model.anims, 'head') || null) : R.headNode; // (a model with its own "head" part moves that one)
  setRot(nk, -sx * 0.6 * deg, -sy * 0.75 * deg, (-sz * 0.75 - br * 0.5 + (hd && !headNode ? hd[2] * env : 0)) * deg);

  /* arms */
  for (const s of ['R', 'L']) {
    const sg = s === 'R' ? 1 : -1, P = s === 'R' ? R.sMain : R.sOff, A = L['arm' + s], E = L['elbow' + s], K = R['sock' + s], b = B['arm' + s].rot, sb = B['sock' + s].rot, sw = P.swing === undefined ? 1 : P.swing;
    const a = P.arm || ARM0.arm, walkArm = P.walk || a, q = -c * sg * (W.arms || 26) * sw + 34 * ds * sw; // each arm swings against the leg on its side (c: the left leg)
    let x = b[0] - sg * (lerp(a[0], walkArm[0], mv) + br * (Q.arms || 1)) * deg, y = b[1] + sg * lerp(a[1], walkArm[1], mv) * deg, z = b[2] + (lerp(a[2], walkArm[2], mv) - q * (s === 'R' ? 1 : 1)) * deg, e = (lerp(P.elbow || 0, P.walkElbow === undefined ? Math.max(P.elbow || 0, W.elbow || 0) : P.walkElbow, mv) + Math.max(-0.4, -q / 26) * 16 * mv * Math.min(1, sw + 0.2) + br * 0.8) * deg;
    let k = -(sz * deg + (z - b[2]) + e) * (P.level || 0) + (P.tilt || 0) * deg, kx = -(x - b[0]) * (P.level || 0);
    const o = at('arm' + s);
    if (o) { // "the track aims the hand": bending the elbow pulls the hand closer along the same line, and the weapon keeps its direction
      const eo = at('elbow' + s), en = (eo ? eo[2] : 14) * deg;
      x = lerp(x, b[0] + o[0] * deg, env); y = lerp(y, b[1] + o[1] * deg, env); z = lerp(z, b[2] + o[2] * deg - en * 0.5, env); e = lerp(e, en, env); k = lerp(k, -en * 0.5, env); kx *= 1 - env;
    }
    setRot(A, x, y, z); E.rot[2] = Math.max(0, e); setRot(K, sb[0] + kx, sb[1], sb[2] + k);
    const it = K.children.length ? K.children.find((n) => n.isHeld) : null;
    if (it) {
      const g = it.gripRot, io = at(s === 'R' ? 'mainHand' : 'offHand'), pi = P.item;
      for (let i = 0; i < 3; i++) { let v = pi ? pi[i] * deg : g[i]; if (io) v = lerp(v, io[i] * deg, env); it.rot[i] = v; }
    }
  }
  // v36: things carried in front of the body with both hands (a greatsword on guard, a lute): the item has its place, the hands go to it
  const itR = R.sockR.children.find((n) => n.isHeld), C0 = R.sMain.carry, C = C0 && !R.off && itR ? (itR.carry ? { ...C0, ...itR.carry } : C0) : null, on = at('grip'), g2 = on || (C && C.left) || R.sMain.grip2;
  if (C) {
    const k = R.reach / 0.54, w = tr && tr.armR ? 1 - env : 1, p = at('carry'), q = at('carryRot'), l = C.tilt || [0, 0, 0], h = at('strum'), sway = Math.sin(t * 2.1), I = _c[0];
    const px = (C.at[0] + (p ? p[0] * env : 0)) * k, py = B.armR.pos[1] + (C.at[1] + (p ? p[1] * env : 0)) * k + br * 0.006 + (C.bob || 0.012) * mv * Math.sin((st.walk || 0) * 2), pz = (C.at[2] + (p ? p[2] * env : 0)) * k;
    mat4.multiply(_c[1], mat4.compose(_c[2], px, py, pz, (l[0] + (q ? q[0] * env : 0)) * deg, 0, 0, 1, 1, 1), mat4.compose(_c[3], 0, 0, 0, 0, 0, -(l[1] + (q ? q[1] * env : 0)) * deg, 1, 1, 1));
    mat4.multiply(I, _c[1], mat4.compose(_c[2], 0, 0, 0, 0, (l[2] || 0) * deg, 0, 1, 1, 1));
    const G = C.right || [0, 0, 0], idle = C.idle ? sway * C.idle * (1 - (h ? env : 0)) : 0;
    reachFor(R, 'R', mat4.transform(I, G[0] + (h ? h[0] * env : 0), G[1] + (h ? h[1] * env : 0), G[2] + (h ? h[2] * env : 0) + idle).slice(0, 3), w, C.elbow);
    const H = mat4.multiply(_c[1], mat4.multiply(_c[2], local(_m[0], L.armR), local(_m[1], L.elbowR)), local(_m[0], R.sockR)), J = mat4.multiply(_c[2], mat4.invert(_c[3], H), I), now = mat4.compose(_c[1], 0, 0, 0, itR.rot[0], itR.rot[1], itR.rot[2], 1, 1, 1);
    for (let i = 0; i < 3; i++) itR.pos[i] = lerp(itR.gripPos[i], J[12 + i], w);
    const ax = unit([0, 1, 2].map((i) => lerp(now[i], J[i], w))), ay0 = [0, 1, 2].map((i) => lerp(now[4 + i], J[4 + i], w)), d = dot(ax, ay0), ay = unit([ay0[0] - ax[0] * d, ay0[1] - ax[1] * d, ay0[2] - ax[2] * d]), az = cross(ax, ay);
    setRot(itR, Math.atan2(-az[1], az[2]), Math.asin(clamp(az[0], -1, 1)), Math.atan2(-ay[0], ax[0]));
  } else if (itR) for (let i = 0; i < 3; i++) itR.pos[i] = itR.gripPos[i];
  // the second hand: on a long handle ("grip2"), on the neck of an instrument, or where an animation puts it (track "grip": a point on the held item; a bow's string)
  if (g2 && !R.off && itR) {
    const w = (on && !R.sMain.grip2) || (C && !R.sMain.grip2) ? (C ? (tr && tr.armR ? 1 - env : 1) : env) : 1, f = C ? at('fret') : null;
    if (w > 0.01) {
      const m = mat4.create(); mat4.multiply(m, local(_m[0], L.armR), local(_m[1], L.elbowR)); const m2 = mat4.multiply(mat4.create(), m, local(_m[0], R.sockR)); mat4.multiply(m, m2, local(_m[1], itR));
      reachFor(R, 'L', mat4.transform(m, g2[0] + (f ? f[0] * env : 0), g2[1] + (f ? f[1] * env : 0), g2[2] + (f ? f[2] * env : 0)).slice(0, 3), w);
    }
  }
}
