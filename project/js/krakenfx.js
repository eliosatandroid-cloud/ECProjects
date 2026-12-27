// v79: how the Kraken looks and sounds (its rules: js/kraken.js): the giant head beside the ship, its arms, the ink; and what becomes of the boarding ladders: they blow up, and a magic seal closes the gap in the rail.
// The arms have no model file: each is one smooth skin along a curve that is worked out anew as it moves, so it bends without joints. Its foot lies deep under water. All of it comes from events, so a co-op guest sees the same.
import { hexToRgb, mat4 } from './gl/math.js';
import { updateWorld } from './gl/model.js';
import * as Sfx from './sfx.js';

const TAU = Math.PI * 2, R = Math.random, IDENT = mat4.create(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const FOAM = [0.82, 0.95, 1], FOAM2 = [0.6, 0.85, 0.95], WOOD = [0.42, 0.28, 0.18], INK = [0.05, 0.27, 0.13], INK2 = [0.25, 0.75, 0.35], SEAL = [0.45, 0.92, 1], GOLD = [1, 0.85, 0.45];
const SKIN = hexToRgb('#a33c5a'), DARK = hexToRgb('#742843'), SPOT = hexToRgb('#b04a68'), PALE = hexToRgb('#e9b3aa'), CUP = hexToRgb('#ffe0d2'), HOLE = hexToRgb('#a85468');
const N = 30, SIDES = 10, FOOT = -6.4, OUT = 1.25, CUPS = 17, CS = 6; // rings, sides, how deep the foot is (m under the deck), how far outside the rail; suckers in a row, their sides

const circle = (n, f) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * TAU)), RC = circle(SIDES, Math.cos), RS = circle(SIDES, Math.sin).map((q) => q * 1.06), CC = circle(CS, Math.cos), CD = circle(CS, Math.sin);

/** The angle (from level) all along an arm that lies on the deck and reaches len metres inwards; and how long that arm is. Worked out once. */
function lieCurve(len) {
  const up = 0.75 - FOOT, bend = 2.7, dive = -0.5, ds = 0.05, th = (l, hold) => { l -= up; if (l < 0) return Math.PI / 2; if (l < bend) return Math.PI / 2 + (dive - Math.PI / 2) * ease(l / bend); l -= bend; if (l < hold) return dive; l -= hold; return l < 2 ? dive * (1 - ease(l / 2)) : 0; };
  const walk = (hold, L, stop) => { let x = -OUT, y = FOOT, l = 0; for (; l < L; l += ds) { const a = th(l, hold); x += Math.cos(a) * ds; y += Math.sin(a) * ds; if (stop && x >= stop) break; } return [x, y, l]; };
  let a = 0, b = 6; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (walk(m, 40, len * 0.8)[1] > 0.5) a = m; else b = m; } const L = walk(a, 60, len + 0.3)[2]; // (it comes to rest half a metre above the planks)
  return { L, up, th: Array.from({ length: N + 1 }, (_, i) => th((i / N) * L, a) + 0.14 * clamp((i / N - 0.86) / 0.14)) };
}

export const krakenFxMethods = {
  krakens() { const w = this.world; if (!this.krV || this.krV.w !== w) { for (const A of (this.krV && this.krV.arms.values()) || []) if (A.geo) this.r.freeGeometry(A.geo); this.krV = { w, heads: new Map(), arms: new Map(), seals: new Map(), n: 0 }; } return this.krV; },

  krakenEvent(e) {
    const w = this.world, now = this.time, k = Math.max(0.35, this.gfx.particles), snd = (id, vol = 1) => Sfx.play(id, { x: e.x, z: e.z, vol });
    if (e.k === 'portalDown' && w.region.gateBroken) { this.boatBlows(e, k); return true; }
    if (!/^(sea|arm|ink)[A-Z]/.test(e.k)) return false; const S = this.krakens(), H = S.heads.get(e.id), A = S.arms.get(e.id), near = Math.hypot(e.x - this.cam.x, e.z - this.cam.z) < 34;
    const spray = (x, z, n, sp) => { const y = -this.seaDeep(); this.burst(x, y + 0.4, z, FOAM, Math.round(n * k), sp, 1.1, 0.36); this.cloud(x, y + 0.3, z, Math.round(n / 7), 1.6, { speed: sp * 0.35, vy: sp * 0.35, r0: 0.4, r1: 1.5, dur: 1.3, c0: FOAM, c1: FOAM2, from: 0.15 }); };
    switch (e.k) {
      case 'seaRise': { const o = H || {}; Object.assign(o, { id: e.id, x: e.x, z: e.z, a: e.a, to: 1, dur: e.dur, spit: -9 }); if (!H) { o.up = 0; o.model = this.lib.build('kraken_head'); o.nodes = {}; const look = (n) => { if (n.name) o.nodes[n.name] = n; n.children.forEach(look); }; look(o.model.root); S.heads.set(e.id, o); } o.up = 0; const c = Math.cos(e.a), s = Math.sin(e.a); for (const u of [-5, -2, 2, 5]) spray(e.x - c * 5 - s * u, e.z - s * 5 + c * u, 26, 9); if (near) this.shake = Math.max(this.shake, 0.55); snd('splash', 1); snd('warning', 0.9); snd('monster_death', 0.7); break; }
      case 'seaDive': if (H) { H.to = 0; H.dur = 1.3; spray(H.x - Math.cos(H.a) * 5, H.z - Math.sin(H.a) * 5, 44, 8); } snd('splash', 0.9); break;
      case 'seaSpit': if (H) H.spit = now; snd('wind', 0.5); break;
      case 'seaDead': if (H) { H.to = 0; H.dur = 3.4; H.dead = now; } for (let i = 0; i < 5; i++) this.later(i * 0.3, () => { if (H) { const u = (R() - 0.5) * 9, c = Math.cos(H.a), s = Math.sin(H.a); this.burst(H.x - c * 2.5 - s * u, 2 + R() * 4, H.z - s * 2.5 + c * u, i & 1 ? INK2 : [0.75, 0.25, 0.4], Math.round(34 * k), 8, 1.1, 0.4); Sfx.play('explosion', { x: H.x, z: H.z, vol: 0.6 }); } }); this.shake = 0.8; snd('monster_death', 1); break;
      case 'armUp': S.arms.set(e.id, { id: e.id, n: S.n++, x: e.x, z: e.z, a0: e.a, a: e.a, to: e.a, born: now, up: 0, t0: -99, dur: 1, lie: 1, ph: R() * 9 }); spray(e.x - Math.cos(e.a) * OUT, e.z - Math.sin(e.a) * OUT, 34, 8); if (near) this.shake = Math.max(this.shake, 0.2); snd('splash', 0.9); break;
      case 'armSlam': if (A) Object.assign(A, { t0: now, dur: e.dur, lie: e.lie, to: e.a, hit: false }); snd('wind', 0.5); break;
      case 'armDown': if (A && !A.dead) A.dead = now; if (e.quiet) break; this.burst(e.x, 1.6, e.z, [0.75, 0.22, 0.38], Math.round(40 * k), 7, 0.9, 0.32); spray(e.x, e.z, 30, 7); if (near) this.shake = Math.max(this.shake, 0.3); snd('monster_death', 0.9); snd('splash', 0.8); break;
      case 'inkSplash': this.burst(e.x, 0.3, e.z, INK2, Math.round(20 * k), 5, 0.6, 0.24); this.burst(e.x, 0.3, e.z, INK, Math.round(22 * k), 4, 0.7, 0.34); this.cloud(e.x, 0.25, e.z, Math.round(7 * k), 0.8, { speed: 2.6, r0: 0.25, r1: 0.95, dur: 0.9, c0: [0.16, 0.5, 0.24], c1: INK, from: 0.2 }); this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: e.r, color: INK2, t: 0, dur: 0.35, a: 0.9 }); snd('splash', 0.6); snd('fizzle', 0.4); break;
      default: return false;
    }
    return true;
  },
  /** Something a moment later (on the picture's own clock). */
  later(t, fn) { (this.krLater || (this.krLater = [])).push({ at: this.time + t, fn, w: this.world }); },

  /** A boarding ladder destroyed: the longboat below blows up, the ladder flies to pieces, and light closes the gap. */
  boatBlows(e, k) {
    const g = this.world.gates.find((q) => q.id === e.gate) || { dir: [0, 1] }, [dx, dz] = g.dir, y = -this.seaDeep(), bx = e.x - dx * 4, bz = e.z - dz * 4, snd = (id, vol) => Sfx.play(id, { x: e.x, z: e.z, vol }), dark = [0.3, 0.27, 0.27];
    for (const [x, h, z, n] of [[bx, y + 1, bz, 60], [e.x - dx * 2, y / 2, e.z - dz * 2, 34], [e.x - dx * 1.2, 0.6, e.z - dz * 1.2, 34]]) { this.burst(x, h, z, WOOD, Math.round(n * k), 9, 1.4, 0.36); this.burst(x, h, z, [1, 0.6, 0.22], Math.round(n * 0.7 * k), 8, 0.7, 0.4); this.cloud(x, h, z, Math.round(n / 6), 1.2, { speed: 4, vy: 2.5, r0: 0.5, r1: 1.9, dur: 1.3, c0: [1, 0.66, 0.3], c1: dark, hot0: 1, from: 0.1 }); }
    this.burst(bx, y + 0.3, bz, FOAM, Math.round(60 * k), 10, 1.2, 0.4); this.later(0.18, () => { this.burst(bx + dz * 1.8, y + 1, bz + dx * 1.8, [1, 0.7, 0.3], Math.round(40 * k), 9, 0.7, 0.36); this.burst(bx - dz * 1.8, y + 1, bz - dx * 1.8, WOOD, Math.round(40 * k), 9, 1.2, 0.34); Sfx.play('explosion', { x: bx, z: bz, vol: 0.8 }); });
    this.lights.flash(bx, bz, 11, [1, 0.6, 0.25], 0.9, 1.2); this.shake = 0.8; snd('explosion', 1); snd('splash', 0.9);
    this.later(0.7, () => { const x = e.x - dx * 1.6, z = e.z - dz * 1.6; for (const [r, d] of [[4.5, 0.55], [2.6, 0.85]]) this.rings.push({ x, z, r0: 0.3, r1: r, color: SEAL, t: 0, dur: d, a: 0.95, solid: true }); this.burst(x, 1.5, z, SEAL, Math.round(40 * k), 4, 1, 0.22, 1); this.burst(x, 1.5, z, GOLD, Math.round(20 * k), 3, 1, 0.2, 1); Sfx.play('summon', { x, z, vol: 0.9 }); });
  },

  updateKraken(dt) {
    const w = this.world, S = this.krakens(), now = this.time; if (this.krLater && this.krLater.length) { const L = this.krLater; this.krLater = L.filter((q) => q.at > now && q.w === w); for (const q of L) if (q.at <= now && q.w === w) q.fn(); }
    if (w.region.gateBroken) for (const g of w.gates) if (g.dead && !S.seals.has(g.id)) S.seals.set(g.id, now + (w.t < 1 ? -9 : 0.7));
    if (!(dt > 0)) return; const more = Math.max(0.4, this.gfx.particles);
    for (const v of this.enemyViews.values()) if (v.e.def.sea || v.e.def.part) v.gone = true; // (drawn here, not as an ordinary monster)
    for (const H of S.heads.values()) {
      if (H.to && !w.enemies.has(H.id)) { H.to = 0; H.dur = 2; } H.up = clamp(H.up + (H.to ? dt : -dt) / H.dur); if (!H.up && !H.to) { if (!w.enemies.has(H.id)) S.heads.delete(H.id); continue; }
      const c = Math.cos(H.a), s = Math.sin(H.a), y = -this.seaDeep(); if (R() < dt * 26 * more * (H.up < 1 ? 2.4 : 0.6)) { const b = R() * TAU, x = H.x - c * (5.8 - Math.cos(b) * 4.8) - s * Math.sin(b) * 5.6, z = H.z - s * (5.8 - Math.cos(b) * 4.8) + c * Math.sin(b) * 5.6; this.puff(x, y + 0.2, z, { vy: 0.8 + R() * 1.6, r0: 0.3, r1: 1.1, dur: 1, c0: FOAM, c1: FOAM2, from: 0.2 }); }
      if (H.up > 0.3 && H.up < 1) for (let i = 0; i < 3; i++) { const u = (R() - 0.5) * 9; this.emit(H.x - c * (0.6 + R() * 2) - s * u, 1 + R() * 6 * H.up, H.z - s * (0.6 + R() * 2) + c * u, 0, -3, 0, 0.7, 0.2, FOAM, 6); } // (water runs off it)
    }
    for (const A of S.arms.values()) {
      if (!A.dead && now - A.born > 1 && !w.enemies.has(A.id)) A.dead = now; A.up = A.dead ? A.up - dt / 1.3 : Math.min(1, A.up + dt / 1.2); if (A.up <= 0) { if (A.geo) this.r.freeGeometry(A.geo); S.arms.delete(A.id); continue; }
      const t = now - A.t0, down = t > A.dur - 0.16 && t < A.dur + A.lie, back = t - A.dur - A.lie; let d = (t < A.dur + A.lie ? A.to : A.a0 + 0.25 * Math.sin(now * 0.5 + A.ph)) - A.a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; A.a += d * Math.min(1, dt * (t < A.dur ? 6 : 2)); if (down) A.a = A.to;
      A.rear = t < A.dur ? ease(t / (A.dur * 0.6)) : 0; A.lay = t < A.dur - 0.17 ? 0 : t < A.dur ? ((t - A.dur + 0.17) / 0.17) ** 2 : back < 0 ? 1 : 1 - ease(back / 1);
      if (!A.hit && t >= A.dur && t < A.dur + 0.5) { A.hit = true; const c = Math.cos(A.to), s = Math.sin(A.to); if (Math.hypot(A.x - this.cam.x, A.z - this.cam.z) < 34) this.shake = Math.max(this.shake, 0.38); Sfx.play('explosion', { x: A.x, z: A.z, vol: 0.65 }); Sfx.play('splash', { x: A.x, z: A.z, vol: 0.6 }); for (let i = 1; i < 7; i++) this.burst(A.x + c * i * 1.9, 0.3, A.z + s * i * 1.9, i & 1 ? FOAM : WOOD, Math.round(9 * more) + 2, 5, 0.7, 0.24); }
      if (R() < dt * 5 * more) { const b = R() * TAU; this.puff(A.x - Math.cos(A.a0) * OUT + Math.cos(b), -this.seaDeep() + 0.2, A.z - Math.sin(A.a0) * OUT + Math.sin(b), { vy: 0.7 + R(), r0: 0.2, r1: 0.7, dur: 0.9, c0: FOAM, c1: FOAM2, from: 0.2 }); }
    }
    for (const p of w.projs) if (p.model === 'proj_ink' && R() < dt * 40 * more) this.emit(p.x + (R() - 0.5) * 0.4, p.y, p.z + (R() - 0.5) * 0.4, 0, -0.6, 0, 0.6, 0.26, R() < 0.3 ? INK2 : INK, 3);
    for (const g of w.grounds) if (g.kind === 'ink' && R() < dt * 7 * more) { const b = R() * TAU, u = Math.sqrt(R()) * g.r * 0.85; this.emit(g.x + Math.cos(b) * u, 0.15, g.z + Math.sin(b) * u, 0, 0.8, 0, 0.7, 0.2, INK2, 0); }
  },

  /** The skin of an arm, as it is bent right now. */
  bendArm(A) {
    const len = ((this.data.monsters.kraken_arm || {}).sea || {}).length || 12, C = this.lieC && this.lieC.len === len ? this.lieC : (this.lieC = Object.assign(lieCurve(len), { len })), now = this.time, L = C.L, ds = L / N, vu = C.up / L, dead = A.dead ? now - A.dead : 0;
    const cnt = N * SIDES * 6 + CUPS * 2 * CS * 9; if (!A.geo) { A.pos = new Float32Array(cnt * 3); A.nrm = new Float32Array(cnt * 3); A.ring = Array.from({ length: N + 1 }, () => ({})); A.geo = this.r.createGeometry({ pos: A.pos, nrm: A.nrm, col: this.armColours(cnt), count: cnt, min: [-20, -20, -20], max: [20, 20, 20] }); }
    const ca = Math.cos(A.a), sa = Math.sin(A.a), c0 = Math.cos(A.a0), s0 = Math.sin(A.a0), sink = (1 - ease(A.up)) * (L - 1.5), live = 1 - A.lay, t = now * 1.15 + A.ph; let x = A.x - c0 * OUT, y = FOOT - sink, z = A.z - s0 * OUT;
    for (let i = 0; i <= N; i++) {
      const u = i / N, v = clamp((u - vu) / (1 - vu)), idle = Math.PI / 2 + 0.1 * Math.sin(t) * u + v * (0.62 * Math.sin(Math.PI * Math.min(1, v * 1.25)) + 0.2 * Math.sin(t * 1.3 - v * 5)) - 3.7 * v ** 2.7, rear = Math.PI / 2 + 0.55 * Math.sin(Math.PI * Math.min(1, v * 1.1)) - 1.5 * v ** 3 + 0.05 * Math.sin(now * 26 + v * 9);
      let th = idle + (rear - idle) * A.rear; th += (C.th[i] - th) * A.lay; if (dead) th += Math.sin(now * 13 + u * 9) * 0.35 * v; const side = (0.3 * Math.sin(t * 0.8 + v * 3.4) * v * (1 - A.rear * 0.7) + (dead ? Math.sin(now * 11) * 0.4 * v : 0)) * live, yaw = Math.cos(side), yq = Math.sin(side), hx = ca * yaw - sa * yq, hz = sa * yaw + ca * yq, ct = Math.cos(th), st = Math.sin(th);
      const q = A.ring[i]; q.x = x; q.y = y; q.z = z; q.r = (0.1 + 1.02 * (1 - u) ** 0.85) * (1 + 0.035 * Math.sin(i * 2.4)) * (A.lay > 0.9 ? 1.05 : 1); // t: along it, d: its underside, b: sideways
      q.tx = hx * ct; q.ty = st; q.tz = hz * ct; q.dx = hx * st; q.dy = -ct; q.dz = hz * st; q.bx = -hz; q.bz = hx; x += q.tx * ds; y += q.ty * ds; z += q.tz * ds; if (A.lay > 0 && y < 0.3 && v > 0.1) y += (0.3 - y) * A.lay;
    }
    const P = A.pos, M = A.nrm; let o = 0; const put = (px, py, pz, nx, ny, nz) => { P[o] = px; P[o + 1] = py; P[o + 2] = pz; M[o] = nx; M[o + 1] = ny; M[o + 2] = nz; o += 3; };
    const at = (q, j) => { const c = RC[j], s = RS[j], nx = q.dx * c + q.bx * s, ny = q.dy * c, nz = q.dz * c + q.bz * s; put(q.x + nx * q.r, q.y + ny * q.r, q.z + nz * q.r, nx, ny, nz); };
    for (let i = 0; i < N; i++) { const a = A.ring[i], b = A.ring[i + 1]; for (let j = 0; j < SIDES; j++) { at(a, j); at(b, j); at(b, j + 1); at(a, j); at(b, j + 1); at(a, j + 1); } }
    for (let k = 0; k < CUPS; k++) { // suckers: two rows along the underside, smaller and closer towards the tip
      const f = (vu * 0.8 + (0.985 - vu * 0.8) * (1 - (1 - k / (CUPS - 1)) ** 1.25)) * N, i = Math.min(N - 1, Math.floor(f)), m = f - i, a = A.ring[i], b = A.ring[i + 1], w = (n) => a[n] + (b[n] - a[n]) * m, r = w('r');
      for (const sd of [-1, 1]) {
        const g = 0.52 * sd, c = Math.cos(g), s = Math.sin(g), nx = w('dx') * c + w('bx') * s, ny = w('dy') * c, nz = w('dz') * c + w('bz') * s, ex = w('bx') * c - w('dx') * s, ey = -w('dy') * s, ez = w('bz') * c - w('dz') * s, tx = w('tx'), ty = w('ty'), tz = w('tz'), R0 = r * 0.34, R1 = r * 0.25, X = w('x') + nx * r * 0.93, Y = w('y') + ny * r * 0.93, Z = w('z') + nz * r * 0.93, up = r * 0.2;
        const rim = (j, rr, l) => { const cc = CC[j] * rr, ss = CD[j] * rr, ec = CC[j] * 0.8, es = CD[j] * 0.8; put(X + tx * cc + ex * ss + nx * l, Y + ty * cc + ey * ss + ny * l, Z + tz * cc + ez * ss + nz * l, tx * ec + ex * es + nx * 0.6, ty * ec + ey * es + ny * 0.6, tz * ec + ez * es + nz * 0.6); };
        for (let j = 0; j < CS; j++) { rim(j, R0, 0); rim(j, R1, up); rim(j + 1, R1, up); rim(j, R0, 0); rim(j + 1, R1, up); rim(j + 1, R0, 0); rim(j, R1, up); put(X + nx * up * 0.35, Y + ny * up * 0.35, Z + nz * up * 0.35, nx, ny, nz); rim(j + 1, R1, up); }
      }
    }
    this.r.refill(A.geo, P, M);
  },
  armColours(cnt) {
    if (this.armCol) return this.armCol; const C = new Float32Array(cnt * 4); let o = 0; const put = (c) => { C[o] = c[0]; C[o + 1] = c[1]; C[o + 2] = c[2]; o += 4; }, spot = (i, j) => { const h = Math.sin(i * 12.9 + (j % SIDES) * 78.2) * 43758.5; return h - Math.floor(h); };
    const at = (i, j) => { const c = Math.cos((j / SIDES) * TAU); put(c > 0.7 ? PALE : c > 0.2 ? SKIN.map((q, k) => (q + PALE[k]) / 2) : c < -0.7 ? DARK : spot(i, j) > 0.8 ? SPOT : SKIN); };
    for (let i = 0; i < N; i++) for (let j = 0; j < SIDES; j++) { at(i, j); at(i + 1, j); at(i + 1, j + 1); at(i, j); at(i + 1, j + 1); at(i, j + 1); }
    for (let k = 0; k < CUPS * 2 * CS; k++) { for (let q = 0; q < 6; q++) put(CUP); put(CUP); put(HOLE); put(CUP); } return (this.armCol = C);
  },

  krakenActors(actors) {
    const S = this.krakens(), w = this.world, now = this.time, m = this._qm || (this._qm = mat4.create()); if (!S.heads.size && !S.arms.size && !S.seals.size) return;
    for (const H of S.heads.values()) {
      if (H.up <= 0) continue; const c = Math.cos(H.a), s = Math.sin(H.a), f = ease(H.up), v = this.enemyViews.get(H.id), sp = now - H.spit, puffUp = sp < 0.4 ? ease(sp / 0.4) : sp < 1.1 ? 1 - ease((sp - 0.4) / 0.7) : 0, lean = sp > 0.35 && sp < 1 ? Math.sin(((sp - 0.35) / 0.65) * Math.PI) : 0, off = 1.3 - lean * 0.5, n = H.nodes, k = this.nearSide(H) ? 0.86 : 1;
      mat4.compose(m, H.x - c * off, -19 * (1 - f) + 0.3 * Math.sin(now * 1.1) - (k < 1 ? 1.2 : 0) + (H.up < 1 && H.to ? Math.sin(H.up * Math.PI) * 1.2 : 0), H.z - s * off, 0.03 * Math.sin(now * 0.8), -H.a, 0.03 * Math.sin(now * 0.9) - lean * 0.1 + (H.dead ? 0.35 * (1 - f) : 0), k * (1 + 0.012 * Math.sin(now * 2.2)), k, k * (1 + 0.02 * Math.sin(now * 2.2 + 1)));
      if (n.mantle) { const q = 1 + 0.025 * Math.sin(now * 2.2) + puffUp * 0.09 - lean * 0.06; n.mantle.scl = [q, 2 - q, q]; } if (n.maw) n.maw.scl = [1, 0.75 + puffUp * 0.9 + lean * 0.5, 1]; for (let i = 0; i < 6; i++) if (n['curl' + i]) { n['curl' + i].rot[2] = 0.14 * Math.sin(now * 1.6 + i * 1.7); n['curl' + i].rot[1] = 0.12 * Math.sin(now * 1.1 + i * 2.3); }
      const blink = Math.sin(now * 0.9 + H.id) > 0.985; for (const q of ['lid0', 'lid1']) if (n[q]) n[q].pos[1] = n[q].part.pos[1] - (blink || H.dead ? 1.3 : puffUp * 0.35); updateWorld(H.model.root, m); const me = w.hero, hid = k < 1 && H.up > 0.4 && me && !me.dead && Math.abs(me.x - H.x) < 11 && Math.hypot(me.x - H.x, me.z - H.z) < 11 && this.r.project(me.x, 1, me.z)[1] > this.r.project(H.x - c * 5, 7.5, H.z - s * 5)[1]; H.thin = clamp((H.thin || 0) + (hid ? 0.12 : -0.12)); actors.push({ root: H.model.root, flash: H.dead ? [-0.08, -0.08, -0.06] : v ? this.tint(v) : null, ghost: H.thin > 0.5 });
    }
    for (const A of S.arms.values()) {
      if (!this.inView(A.x, A.z, 420)) continue; const busy = A.up < 1 || A.dead || now - A.t0 < A.dur + A.lie + 1.1; if (!A.geo || busy || (((this.frameNo || 0) + A.n) & 1)) this.bendArm(A);
      const v = this.enemyViews.get(A.id), root = A.root || (A.root = { mesh: { geo: A.geo, color: [1, 1, 1], glow: 0 }, world: IDENT, children: [] }); actors.push({ root, flash: v ? this.tint(v) : A.dead ? [-0.08, -0.06, -0.05] : null });
    }
    for (const g of w.gates) { const t = now - (S.seals.get(g.id) ?? 1e9); if (t < 0 || !this.inView(g.x, g.z, 120)) continue; const L = S.sealM || (S.sealM = {}), M = L[g.id] || (L[g.id] = this.lib.build('ship_seal')), a = Math.atan2(g.dir[1], g.dir[0]), k = t < 0.5 ? ease(t / 0.5) * (1.25 - 0.25 * (t / 0.5)) : 1, [x, z] = this.sealSpot(g); if (!M.turn) { M.turn = []; const look = (n) => { if (/^turn/.test(n.name)) M.turn.push(n); n.children.forEach(look); }; look(M.root); }
      M.turn.forEach((n, i) => { n.rot[0] = now * (i & 1 ? -0.5 : 0.35); }); mat4.compose(m, x, 1.45 + 0.04 * Math.sin(now * 1.7), z, 0, -a, 0, k, k, k); updateWorld(M.root, m); actors.push({ root: M.root, flash: null }); }
  },
  /** The middle of the gap in the rail that belongs to a gate. */
  sealSpot(g) { return [g.x - g.dir[0] * (this.world.tile * 0.5 + 1.5), g.z - g.dir[1] * (this.world.tile * 0.5 + 1.5)]; },
  /** Is it between us and the ship? (Then it keeps its head a little lower, and is seen through when it hides somebody.) */
  nearSide(H) { return this.r.project(H.x - Math.cos(H.a), 0, H.z - Math.sin(H.a))[1] > this.r.project(H.x, 0, H.z)[1]; },

  drawKraken(m) {
    const S = this.krakens(), r = this.r, w = this.world, now = this.time, sea = -this.seaDeep() + 0.07; if (!S.heads.size && !S.arms.size && !S.seals.size && !w.grounds.length) return;
    const flat = (x, y, z, a, lx, lz, c, al, geo = this.disc) => { mat4.compose(m, x, y, z, 0, -a, 0, lx, 1, lz); r.draw(geo, m, c, { glow: 0.7, alpha: al, solidBlend: true }); };
    for (const g of w.grounds) if (g.kind === 'ink') { const f = Math.min(1, g.t * 6, (g.dur - g.t) * 1.6), h = g.x * 7.3 + g.z * 3.1; for (let i = 0; i < 4; i++) { const a = h + i * 2.1, u = i ? g.r * 0.42 : 0, rr = g.r * (i ? 0.62 : 0.8) * (0.6 + 0.4 * f) * (1 + 0.03 * Math.sin(now * 3 + i)); mat4.compose(m, g.x + Math.cos(a) * u, 0.075 + i * 0.006, g.z + Math.sin(a) * u, 0, a, 0, rr, 1, rr); r.draw(this.disc, m, i === 3 ? [0.1, 0.42, 0.2] : INK, { glow: 0.35, alpha: 0.62 * f, solidBlend: true }); } mat4.compose(m, g.x, 0.12, g.z, 0, 0, 0, g.r, 1, g.r); r.draw(this.thinRing, m, INK2, { glow: 1, alpha: 0.55 * f, solidBlend: true }); }
    r.lift(false);
    for (const H of S.heads.values()) if (H.up > 0) { const c = Math.cos(H.a), s = Math.sin(H.a), k = H.up * (1 + 0.03 * Math.sin(now * 2)); flat(H.x - c * 6.3, sea, H.z - s * 6.3, H.a, 6.2 * k, 6.9 * k, FOAM, 0.34); flat(H.x - c * 6.3, sea + 0.02, H.z - s * 6.3, H.a, 7.2 * k, 8 * k, FOAM, 0.4, this.thinRing); }
    for (const A of S.arms.values()) { const x = A.x - Math.cos(A.a0) * OUT, z = A.z - Math.sin(A.a0) * OUT, k = clamp(A.up * 2) * (1 + 0.07 * Math.sin(now * 2.3 + A.ph)); flat(x, sea, z, 0, 1.7 * k, 1.7 * k, FOAM, 0.4); flat(x, sea + 0.02, z, 0, 2.3 * k, 2.3 * k, FOAM, 0.45, this.thinRing); }
    for (const g of w.gates) { const t = now - (S.seals.get(g.id) ?? 1e9); if (t < 0 || !this.inView(g.x, g.z, 80)) continue; const [x, z] = this.sealSpot(g), k = ease(t / 0.5) * 1.66; mat4.compose(m, x, 1.45, z, 0, -Math.atan2(g.dir[1], g.dir[0]), Math.PI / 2, k, 1, k); r.draw(this.disc, m, SEAL, { glow: 1, alpha: 0.3 + 0.07 * Math.sin(now * 2.6), solidBlend: true }); }
    r.lift(true);
    const D = (this.data.monsters.kraken || {}).sea || {}, n = (D.parts || 6) + 1; for (const H of S.heads.values()) if (H.to && H.up > 0.6 && w.enemies.has(H.id)) { // where it can be struck: a glowing edge along the rail
      const s = H.z < 0 ? -1 : 1, al = 0.3 + 0.16 * Math.sin(now * 5); for (let i = 0; i < n; i++) { const p = w.railSpot(H.x + (i - (n - 1) / 2) * (D.gap || 2.3), s); mat4.compose(m, p.x - p.nx * 0.75, 0.13, p.z - p.nz * 0.75, 0, -Math.atan2(p.nz, p.nx), 0, 0.34, 0.02, (D.gap || 2.3) * 0.94); r.draw(this.cube, m, [1, 0.35, 0.3], { glow: 1, alpha: al, solidBlend: true }); }
    }
  },
  /** Bars over the arms (on the 2D layer). */
  krakenBars(ctx) {
    const S = this.krakens(); for (const A of S.arms.values()) { const e = this.world.enemies.get(A.id); if (!e || A.dead || A.up < 1) continue; const [sx, sy] = this.prj(A.x, 3.1, A.z); if (sx < -40 || sx > this.r.cssW + 40 || sy < -20 || sy > this.r.cssH + 20) continue; this.bar(ctx, sx - 30, sy - 4, 60, 6, e.hp / e.maxHp, '#ff6f91'); }
  },
};
