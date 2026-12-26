// v33: hair, cloth, tassels and feathers with weight. Every part with "anim": "sway" hangs from its joint like a strand with two small
// weights on it, one half-way and one at the tip. They are pulled down by gravity, kept in shape by a spring, slowed by the air and left
// behind when the body moves: so hair flies out in a dash, swings when she stops, and comes to rest. Only looks: nothing in the game reads it.
//
// How far a part goes: its "sway" (0..1) in the model file. The numbers for all of them: "hang" in data/motion.json. "hangMax": the
// furthest it may turn, in degrees; "hangUp": true = stands up by itself (a plume), so gravity does not pull it down.
// v48: "hangLoose": true = a ribbon that swings freely all round and comes to rest straight down, its end sliding over the floor; "hangSpring": below 1 = slower.
// v66: plates of metal (the BattleWitch's fringe): "hangStiff": true = it does not bend along its length; "hangDamp": below 0.34 = it swings on for longer;
// "hangIn": how far it may fall towards the body, in degrees; "hangThigh": how thick the thighs are, in metres: they lift it as she walks.
import { mat4, clamp } from './math.js';

const REST = { spring: 8.5, tip: 0.62, damp: 0.34, gravity: 0.75, left: 0.85, air: 0.105, flutter: 1, breeze: 1, max: 74, inward: 7, turn: 0.45, ahead: 34 };
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Turn a direction by the upper 3x3 of a matrix, or back again (the columns of m may be longer than 1). */
const to = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]];
const back = (m, v, s) => [(m[0] * v[0] + m[1] * v[1] + m[2] * v[2]) / s, (m[4] * v[0] + m[5] * v[1] + m[6] * v[2]) / s, (m[8] * v[0] + m[9] * v[1] + m[10] * v[2]) / s];
const scaleOf = (m) => Math.hypot(m[0], m[1], m[2]);

/** The turn (axis times angle) that takes direction a to direction b. */
function turnTo(a, b, o) {
  const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], s = Math.hypot(x, y, z), k = s < 1e-6 ? 0 : Math.atan2(s, dot(a, b)) / s;
  o[0] = x * k; o[1] = y * k; o[2] = z * k; return o;
}

/** A 3x3 rotation (columns) for a turn "axis times angle". */
function spinOf(v, o) {
  const a = len3(v);
  if (a < 1e-5) { o[0] = o[4] = o[8] = 1; o[1] = o[2] = o[3] = o[5] = o[6] = o[7] = 0; return o; }
  const x = v[0] / a, y = v[1] / a, z = v[2] / a, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  o[0] = t * x * x + c; o[1] = t * x * y + s * z; o[2] = t * x * z - s * y;
  o[3] = t * x * y - s * z; o[4] = t * y * y + c; o[5] = t * y * z + s * x;
  o[6] = t * x * z + s * y; o[7] = t * y * z - s * x; o[8] = t * z * z + c; return o;
}

/** Look at a freshly built model (in its rest pose) and note where each strand hangs from, how long it is and which way is out. */
export function findHangs(model, updateWorld) {
  const I = mat4.create(), H = []; updateWorld(model.root, I);
  const walk = (n, up, under, owner) => {
    if (n.anim === 'sway' && up) {
      const M = up.world, s = scaleOf(M), box = [0, 0, 0, 0], pts = [], meshes = [];
      const R0 = to3(n.world, scaleOf(n.world)), look = (q, own) => {
        if (q.mesh) { if (own && !(n.part && n.part.hangStiff) && q.pos[0] === 0 && q.pos[1] === 0 && q.pos[2] === 0 && q.rot[0] === 0 && q.rot[1] === 0 && q.rot[2] === 0 && q.scl[0] === 1 && q.scl[1] === 1 && q.scl[2] === 1) meshes.push(q.mesh);
          const g = q.mesh.geo, P = g.pos, st = Math.max(1, Math.floor(g.count / 160)); if (P) for (let i = 0; i < g.count; i += st) { const w = mat4.transform(q.world, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), d = [w[0] - n.world[12], w[1] - n.world[13], w[2] - n.world[14]]; pts.push(d); box[0] += d[0]; box[1] += d[1]; box[2] += d[2]; box[3]++; } }
        for (const c of q.children) if (c.anim !== 'sway') look(c, own && q === n);
      };
      look(n, true);
      if (box[3]) {
        const ax = unit(box); let L = 0; for (const p of pts) L = Math.max(L, dot(p, ax)); L = clamp(L, 0.05, 2);
        const mid = [n.world[12] + ax[0] * L * 0.6, 0, n.world[14] + ax[2] * L * 0.6], out = len3(mid) > 0.03 ? unit(mid) : [0, 0, 0], stands = n.part && n.part.hangUp !== undefined ? !!n.part.hangUp : ax[1] > 0.15;
        // front and back cloth under the belt is pushed out by the thighs
        const legs = under === 'hips' && Math.abs(n.world[14]) < 0.1 && L > 0.25 && model.rig && !model.rig.robe ? (n.world[12] > 0.05 ? 1 : n.world[12] < -0.05 ? -1 : 0) : 0;
        n.spin = spinOf([0, 0, 0], new Float32Array(9)); n.rigged = true;
        const h = { n, up, L: L / s, d0: back(M, ax, s), down0: back(M, [0, -1, 0], s), out: back(M, out, s), stands, legs, sway: n.sway === undefined ? 1 : n.sway, max: n.part && n.part.hangMax, phase: H.length * 1.7, B: null, v: [0, 0, 0],
          a: { q: [0, 0, 0], v: [0, 0, 0], r: [0, 0, 0] }, b: { q: [0, 0, 0], v: [0, 0, 0], r: [0, 0, 0] }, bends: [] };
        for (const m of meshes) { m.bend = { r: [0, 0, 0], a: back3(R0, ax), k: 1 / L }; h.bends.push(m.bend); } // (these curve along their length: see the vertex shader)
        h.R0 = R0; h.loose = !!(n.part && n.part.hangLoose); h.free = under === 'arm' || h.loose; if (h.loose) h.out = back(M, [R0[0], R0[1], R0[2]], s); /* (its own front: away from the leg) */ h.slow = (n.part && n.part.hangSpring) || 1; const w = n.part || REST; h.stiff = !!w.hangStiff; h.damp = w.hangDamp; h.inw = w.hangIn; h.thigh = under === 'hips' || !under ? w.hangThigh : 0; H.push(h);
      }
    }
    for (const c of n.children) walk(c, n, n.anim === 'hips' ? 'hips' : /^(arm|elbow)/.test(n.anim || '') ? 'arm' : /^(leg|knee)/.test(n.anim || '') ? 'leg' : under, owner);
  };
  walk(model.root, null, '', null);
  return H.length ? H : null;
}
const to3 = (m, s) => { const o = new Float32Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = m[c * 4 + r] / s; return o; };
const back3 = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];

/** Move one weight on by dt. t: where it wants to be, dv: how much the joint's speed changed, wind: the air going past. */
function swing(p, t, w, damp, left, dv, wind, dt) {
  const k = w * w, c = 2 * damp * w;
  for (let i = 0; i < 3; i++) {
    p.v[i] -= dv[i] * left;
    p.v[i] = (p.v[i] + (k * (t[i] - p.q[i]) + wind[i] * k) * dt) / (1 + c * dt);
    p.q[i] += p.v[i] * dt;
  }
}

/**
 * Let everything that hangs on a model swing. Call it after the model is posed and its matrices are up to date (updateWorld); it turns the
 * strands and refreshes theirs. time: seconds (any clock that runs on); wind: [x, y, z] air speed in m/s, for a body that walks on the spot;
 * floor: how high the ground is under it.
 */
export function hang(model, time, updateWorld, conf, wind, floor = 0) {
  const H = model.hangs; if (!H) return;
  const C = conf || REST, num = (k) => (typeof C[k] === 'number' ? C[k] : REST[k]);
  const gone = model.hangT === undefined ? 9 : time - model.hangT; model.hangT = time;
  const still = gone > 0.3 || gone < 0, dt = clamp(gone, 0, 0.1), n = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / n;
  const rig = model.rig, L = rig && rig.L, thigh = L && !rig.robe ? [L.legL.rot[2] - rig.base.legL.rot[2], L.legR.rot[2] - rig.base.legR.rot[2]] : [0, 0];
  for (const s of H) {
    const M = s.up.world, sc = scaleOf(M), P = s.n.pos, B = mat4.transform(M, P[0], P[1], P[2]), len = s.L * sc, sway = s.sway;
    // where it hangs when nothing moves: its own shape, pulled towards "down" when the body leans or lies
    const d = to(M, s.d0), g = s.stands ? 0 : num('gravity'), dn = to(M, s.down0), T = s.loose ? [0, -1, 0] : unit([(d[0] - dn[0] * g) / sc, (d[1] - dn[1] * g) / sc - g, (d[2] - dn[2] * g) / sc]);
    const jump = !s.B || still || Math.hypot(B[0] - s.B[0], B[1] - s.B[1], B[2] - s.B[2]) > 2.5;
    if (jump) { s.B = [B[0], B[1], B[2]]; s.v = [0, 0, 0]; for (const p of [s.a, s.b]) { p.q = [T[0] * len, T[1] * len, T[2] * len]; p.v = [0, 0, 0]; } }
    else if (dt > 0) { // a body that turns takes its strands along, up to a point
      const k = 1 - num('turn'); for (const p of [s.a, s.b]) { const W = to(M, p.l), V = to(M, p.u); for (let i = 0; i < 3; i++) { p.q[i] += (W[i] * s.L - p.q[i]) * k; p.v[i] += (V[i] * s.L - p.v[i]) * k; } }
    }
    if (dt > 0) {
      const f = 1 - Math.exp(-dt / 0.035), dv = [0, 0, 0], w0 = num('spring') * s.slow / Math.pow(clamp(len, 0.12, 1.2) / 0.5, 0.35), dmp = s.damp || num('damp'), left = num('left') * Math.min(1, 0.35 + sway) * (s.loose ? 0.45 : 1);
      for (let i = 0; i < 3; i++) { const v = clamp((B[i] - s.B[i]) / dt, -22, 22) * (i === 1 ? 0.4 : 1), nv = s.v[i] + (v - s.v[i]) * f; dv[i] = (nv - s.v[i]) / n; s.v[i] = nv; s.B[i] = B[i]; }
      // the air it moves through pushes it back, and makes it flutter
      const air = [s.v[0] - (wind ? wind[0] : 0), 0, s.v[2] - (wind ? wind[2] : 0)], sp = Math.min(9, Math.hypot(air[0], air[2])), gust = num('flutter') * sp * 0.012 * Math.sin(time * 11 + s.phase) + num('breeze') * 0.012 * Math.sin(time * 1.7 + s.phase * 0.6), pull = -num('air') * (s.loose ? 2.2 : 1) * len * sway * (sp > 0.01 ? sp / Math.hypot(air[0], air[2]) : 0);
      const wa = [air[0] * pull + gust * len * (0.3 + sway) * 0.8, -Math.abs(gust) * len * 0.1, air[2] * pull + gust * len * (0.3 + sway)], t = [T[0] * len, T[1] * len, T[2] * len];
      for (let i = 0; i < n; i++) { swing(s.a, t, w0, dmp, left, dv, wa, h); swing(s.b, t, w0 * num('tip'), dmp, left, dv, wa, h); }
    }
    // keep its length, out of the body, off the floor, and not too far round
    const far = Math.min(s.max === undefined ? num('max') : s.max, s.max === undefined ? 24 + 90 * sway : 180) * Math.PI / 180, push = s.legs ? Math.max(0, s.legs * thigh[0], s.legs * thigh[1]) * 0.75 : 0, inward = s.free ? 1 : push > 0.12 ? -Math.sin(push) : Math.sin((s.inw === undefined ? num('inward') : s.inw) * Math.PI / 180);
    const ahead = Math.sin((s.thigh ? 60 : num('ahead')) * Math.PI / 180), legs = s.thigh && L && !rig.robe ? [L.legL, L.legR] : null, out = legs && unit(to(M, s.out));
    for (const p of [s.a, s.b]) {
      if (s.loose) { // with too little room to hang, its end curls over the floor; the upper half only gives way when that is not enough
        const v = unit(p.q), c = clamp((B[1] - floor - 0.012) / (p === s.a ? len * 0.5 : len), 0, 1), w = Math.min(1.45, Math.acos(c) * (p === s.a ? 1 : 1.45)); if (c < 1 && -v[1] > Math.cos(w)) { let x = v[0], z = v[2]; if (Math.hypot(x, z) < 0.02) { const o = to(M, s.out); x = o[0]; z = o[2]; } const k = Math.sin(w) / (Math.hypot(x, z) || 1); p.q = [x * k * len, -Math.cos(w) * len, z * k * len]; }
      } else if (p.q[1] + B[1] - floor < 0.03) p.q[1] = 0.03 + floor - B[1];
      let l = unit(back(M, p.q, sc)); const e = (l[0] - s.d0[0]) * s.out[0] + (l[1] - s.d0[1]) * s.out[1] + (l[2] - s.d0[2]) * s.out[2];
      const inn = s.loose ? clamp(1 - (dot(l, s.down0) - 0.55) * 3, -0.05, 1) : inward; // (a ribbon that lies along the foot stays outside it)
      let held = false; if (e < -inn) { const k = -inn - e; l = unit([l[0] + s.out[0] * k, l[1] + s.out[1] * k, l[2] + s.out[2] * k]); held = true; }
      if (!s.free) { const f = l[0] - s.d0[0], lim = Math.max(ahead, push > 0 ? Math.sin(push) : 0); if (f > lim) { l = unit([l[0] - f + lim, l[1], l[2]]); held = true; } } // (less far to the front than behind)
      turnTo(s.d0, l, p.r); const a = len3(p.r);
      if (a > far) { const k = far / a; p.r[0] *= k; p.r[1] *= k; p.r[2] *= k; const S = spinOf(p.r, _s), q = s.d0; l = [S[0] * q[0] + S[3] * q[1] + S[6] * q[2], S[1] * q[0] + S[4] * q[1] + S[7] * q[2], S[2] * q[0] + S[5] * q[1] + S[8] * q[2]]; held = true; }
      if (legs) { // a thigh under it pushes it outwards
        const f = p === s.a ? 0.62 : 1, D = to(M, l); let k = 0;
        for (const g of legs) {
          const w = g.world, gs = scaleOf(w), up = Math.hypot(w[4], w[5], w[6]) || 1, ax = [-w[4] / up, -w[5] / up, -w[6] / up], d = [0, 1, 2].map((i) => B[i] + D[i] * s.L * f + out[i] * k - w[12 + i]), t = clamp(dot(d, ax), 0, 0.42 * gs), R = s.thigh * gs;
          for (let i = 0; i < 3; i++) d[i] -= ax[i] * t;
          const q = dot(d, d) - R * R; if (q < 0) { const c = dot(d, out); k += Math.sqrt(c * c - q) - c; }
        }
        if (k > 0) { l = unit(back(M, [0, 1, 2].map((i) => D[i] * s.L * f + out[i] * k), sc)); turnTo(s.d0, l, p.r); held = true; }
      }
      const W = to(M, l), was = p.q; p.q = [W[0] * s.L, W[1] * s.L, W[2] * s.L];
      p.l = l;
      if (held && dt > 0 && !s.loose) for (let i = 0; i < 3; i++) p.v[i] += clamp((p.q[i] - was[i]) / dt, -9, 9) * 0.5; // (a soft stop)
    }
    for (const p of [s.a, s.b]) { const u = back(M, p.v, sc); p.u = [u[0] / s.L / sc, u[1] / s.L / sc, u[2] / s.L / sc]; } // (its speed as the body sees it)
    // the root takes half of the swing, the rest curves the strand
    const root = s.bends.length ? 0.5 : s.stiff ? 1 : 0.85, r = _r; for (let i = 0; i < 3; i++) r[i] = s.a.r[i] * root;
    spinOf(r, s.n.spin);
    for (const b of s.bends) b.r = back3(s.R0L || (s.R0L = localRest(s)), [s.b.r[0] - r[0], s.b.r[1] - r[1], s.b.r[2] - r[2]]);
    updateWorld(s.n, M);
  }
}
const _s = new Float32Array(9), _r = [0, 0, 0];
/** A strand's own rest turn (its "rot" in the model file), as a 3x3 matrix. */
function localRest(s) { const n = s.n, m = mat4.compose(mat4.create(), 0, 0, 0, n.base[0], n.base[1], n.base[2], 1, 1, 1); return to3(m, 1); }

/** Everything back to the shape in the model file (the Model editor's "still" pose). */
export function unhang(model, updateWorld) {
  for (const s of model.hangs || []) { spinOf([0, 0, 0], s.n.spin); for (const b of s.bends) b.r = [0, 0, 0]; s.B = null; updateWorld(s.n, s.up.world); }
}
