// v38: small animals. For looks only: they live in the picture, not in the game's rules. Nothing bumps into them, nothing can hurt them, and every
// player in co-op sees his own. Cats, dogs, hens and ducks belong to the village ("pets" in its region file). Everywhere else a few of the kinds named
// in the region's "critters" turn up near the camera now and then: { "butterfly": 3, "bird": 4, ... } = the most there may be at once.
// Numbers for all of them: data/game.json "critters". Switched off with the setting "Small animals".
import { mat4, hexToRgb } from './gl/math.js';
import { updateWorld } from './gl/model.js';

const TAU = Math.PI * 2, R = Math.random, between = (a) => a[0] + R() * (a[1] - a[0]), pick = (L) => L[Math.floor(R() * L.length)];
const turnTo = (from, to, k) => { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return from + d * Math.min(1, k); };
const COL = { butterfly: ['#f2a03a', '#f6d64a', '#6aa8f0', '#f4f0e6', '#e86a8a', '#b78af0'], dragonfly: ['#4ac8d8', '#5a8af0', '#e8584a'], bird: ['#b0764a', '#5a8ac8', '#d8b24a', '#8a8f98', '#c8583e'], rabbit: ['#b08a62', '#8f8478', '#ece4d6'] };

/** A flat wing from its root out along +Z, seen from both sides. */
function wing(P) { const pos = [], nrm = []; for (let i = 1; i + 1 < P.length; i++) for (const T of [[0, i, i + 1], [0, i + 1, i]]) for (const k of T) { pos.push(P[k][0], 0, P[k][1]); nrm.push(0, 1, 0); } return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), count: pos.length / 3, min: [-1, 0, 0], max: [1, 0, 1] }; }
const WINGS = {
  butterfly: [[0.02, 0], [0.24, 0.16], [0.2, 0.34], [0.02, 0.25], [-0.16, 0.27], [-0.2, 0.12], [-0.04, 0]],
  dragonfly: [[0.1, 0], [0.12, 0.38], [0.05, 0.4], [0.02, 0.05], [-0.06, 0.34], [-0.13, 0.32], [-0.04, 0]],
  bird: [[0.07, 0], [0.09, 0.14], [0.02, 0.32], [-0.06, 0.24], [-0.1, 0.1], [-0.07, 0]],
  bat: [[0.12, 0], [0.17, 0.2], [0.04, 0.52], [-0.05, 0.4], [-0.02, 0.28], [-0.12, 0.2], [-0.08, 0]],
};

export const critterMethods = {
  /** A new map: the village's own animals; the wild ones come by themselves. */
  setCritters(w) {
    this.pets = []; this.wild = []; this.wildNext = {};
    if (this.gfx.critters === false) return;
    for (const p of w.region.pets || []) this.pets.push(this.makePet(p));
  },
  critterCfg() { return (this.world.G && this.world.G.critters) || {}; },

  makePet(p) {
    const model = this.lib.build(p.model), J = {}; for (const n of model.anims) J[n.anim] = n;
    if (p.kind !== 'duck') for (let r = 0; r < 6 && !this.petFree(p.x, p.z); r += 0.25) { const a = r * 9; if (this.petFree(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r)) p = { ...p, x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }; } // (something was built on its spot)
    return { ...p, model, J, hipY: J.hips ? J.hips.pos[1] : 0, x: p.x, z: p.z, hx: p.x, hz: p.z, face: R() * TAU, st: 'sit', t: 1 + R() * 5, walk: 0, move: 0, sit: 1, lie: 0, look: 0, v: 0, n: R() * 9 };
  },

  petFree(x, z) { const w = this.world, i = w.tileOf(x), j = w.tileOf(z); return w.inGrid(i, j) && !w.solid(i, j); },
  /** A spot it can walk to in a straight line, not too far from its home. */
  petGoal(p) {
    for (let k = 0; k < 12; k++) {
      const a = R() * TAU, d = 1.5 + R() * 6, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (Math.hypot(x - p.hx, z - p.hz) > (p.range || 9)) continue;
      let ok = true; for (let s = 0.4; s < d + 0.4 && ok; s += 0.4) ok = this.petFree(p.x + Math.cos(a) * s, p.z + Math.sin(a) * s); if (ok) return [x, z];
    }
    return null;
  },

  updatePet(p, dt) {
    const h = this.world.hero, dog = p.kind === 'dog', cat = p.kind === 'cat', dh = Math.hypot(h.x - p.x, h.z - p.z); p.t -= dt; p.n += dt;
    if (p.kind === 'duck') { // round and round on the pond, now and then the other way or under water
      const a = Math.atan2(p.z - p.hz, p.x - p.hx) + (p.dir || (p.dir = R() < 0.5 ? 1 : -1)) * 0.5, r = (p.range || 1.1) * (0.6 + 0.4 * Math.sin(p.n * 0.13 + p.hx)), v = 0.22 + 0.12 * Math.sin(p.n * 0.7);
      const f = Math.atan2(p.hz + Math.sin(a) * r - p.z, p.hx + Math.cos(a) * r - p.x); p.face = turnTo(p.face, f, dt * 1.6); p.x += Math.cos(p.face) * v * dt; p.z += Math.sin(p.face) * v * dt;
      if (p.t < 0) { p.t = 4 + R() * 9; if (R() < 0.3) p.dir = -p.dir; else p.dip = 1.2; } p.dip = Math.max(0, (p.dip || 0) - dt); return;
    }
    if (p.st === 'go') {
      if (p.friend) { p.to = [h.x, h.z]; if (dh < 1.7) { p.st = 'sit'; p.t = 3 + R() * 4; } if (dh > 12) p.friend = false; }
      const d = Math.hypot(p.to[0] - p.x, p.to[1] - p.z), want = p.run ? 3.4 : dog ? 1.5 : p.kind === 'hen' ? 0.7 : 1.05; p.v += (want - p.v) * Math.min(1, dt * 5);
      p.face = turnTo(p.face, Math.atan2(p.to[1] - p.z, p.to[0] - p.x), dt * 6);
      const nx = p.x + Math.cos(p.face) * p.v * dt, nz = p.z + Math.sin(p.face) * p.v * dt;
      if (d < 0.25 || p.t < 0) { p.st = 'sit'; p.friend = p.run = false; p.t = between(cat ? [4, 14] : [2, 8]); p.rest = cat ? R() < 0.35 : R() < 0.2; } else if (this.petFree(nx, nz)) { p.x = nx; p.z = nz; } else { p.st = 'sit'; p.friend = p.run = false; p.rest = false; p.t = 0.4 + R(); }
    } else {
      p.v += (0 - p.v) * Math.min(1, dt * 8);
      if (dh < 3) { p.look = turnTo(p.look, Math.max(-1, Math.min(1, turnTo(0, Math.atan2(h.z - p.z, h.x - p.x) - p.face, 1))), dt * 5); if (dog && !p.met) { p.met = true; p.t = Math.min(p.t, 0.6); } } else { p.look += (0.4 * Math.sin(p.n * 0.5 + p.hx) - p.look) * Math.min(1, dt * 2); if (dh > 9) p.met = false; }
      if (p.t < 0) {
        if (dog && dh < 8 && dh > 2 && R() < 0.65) { p.friend = true; p.st = 'go'; p.t = 9; p.to = [h.x, h.z]; } else { const g = this.petGoal(p); if (g) { p.to = g; p.st = 'go'; p.t = 14; p.run = (dog || cat) && R() < 0.15; } else p.t = 2; }
        p.rest = false;
      }
      if (p.kind === 'hen' && dh < 1.6) { const g = this.petGoal(p); if (g) { p.to = g; p.st = 'go'; p.run = true; p.t = 3; } } // out of the way, quickly
    }
    p.move += (Math.min(1, p.v / 0.8) - p.move) * Math.min(1, dt * 9); p.walk += p.v * dt * (p.kind === 'hen' ? 16 : 8.5);
    const down = p.st === 'sit' && p.v < 0.2; p.sit += ((down && !p.rest ? 1 : 0) - p.sit) * Math.min(1, dt * 5); p.lie += ((down && p.rest ? 1 : 0) - p.lie) * Math.min(1, dt * 3);
  },

  posePet(p, m) {
    const J = p.J, s = Math.sin(p.walk) * 0.62 * p.move, c = Math.sin(p.walk + 0.5) * 0.62 * p.move, put = (n, z, x = 0, y = 0) => { if (J[n]) { const q = J[n]; q.rot[0] = q.base[0] + x; q.rot[1] = q.base[1] + y; q.rot[2] = q.base[2] + z; } };
    if (p.kind === 'duck') { const d = Math.sin(Math.min(1, (p.dip || 0) / 1.2) * Math.PI); put('hips', -1.25 * d, Math.sin(p.n * 2) * 0.04); put('head', 0.06 * Math.sin(p.n * 2.6)); } else if (p.kind === 'hen') {
      const peck = p.st === 'sit' && Math.sin(p.n * 1.3 + p.hx) > 0.1 ? Math.max(0, Math.sin(p.n * 9)) : 0; put('hips', -0.35 * peck); put('head', -1.0 * peck + 0.12 * Math.sin(p.walk * 1.0) * p.move, 0, p.look * 0.8); put('legFL', s * 1.1 + 0.35 * peck); put('legFR', -s * 1.1 + 0.35 * peck);
    } else {
      const S = p.sit, L = p.lie, up = 0.62 * S, H = p.hipY, br = Math.sin(p.n * 2.2) * 0.008; J.hips.pos[1] = H * (1 - 0.56 * S - 0.6 * L) + Math.abs(Math.sin(p.walk)) * 0.02 * p.move + br;
      put('hips', up); put('legFL', s * (1 - S) - up + 1.45 * L); put('legFR', -s * (1 - S) - up + 1.4 * L); put('legBL', -c * (1 - S) + 0.9 * S + 1.3 * L); put('legBR', c * (1 - S) + 0.9 * S + 1.3 * L);
      put('head', -up * 0.8 - 0.28 * L + 0.05 * Math.sin(p.n * 1.1), 0, -p.look * 0.9); // (it looks at whoever comes near)
      put('tail', p.kind === 'dog' ? -0.1 : -0.5 * L - 0.35 * S, Math.sin(p.n * (p.kind === 'dog' ? (p.friend || p.met ? 15 : 7) : 1.7)) * (p.kind === 'dog' ? (p.friend || p.met ? 0.55 : 0.2) : 0.3));
    }
    mat4.compose(m, p.x, p.kind === 'duck' ? 0.07 : 0, p.z, 0, -p.face, 0, p.scale || 1, p.scale || 1, p.scale || 1); updateWorld(p.model.root, m);
  },

  /** Wild ones: at most so many of a kind, a few seconds between two of them, only near the camera, none when a big fight fills the screen. */
  updateCritters(dt) {
    const w = this.world; if (!this.pets) return; if (this.gfx.critters === false) { this.pets.length = this.wild.length = 0; this.critOff = true; return; } if (this.critOff) { this.critOff = false; this.setCritters(w); }
    for (const p of this.pets) if (this.inView(p.x, p.z, 260)) this.updatePet(p, dt);
    const C = this.critterCfg(), want = w.region.critters || {}, L = this.wild, far = this.zoom * Math.max(1, this.r.cssW / this.r.cssH) + 7;
    for (const k in want) {
      if (this.wildNext[k] === undefined) this.wildNext[k] = R() * 3; this.wildNext[k] -= dt; if (this.wildNext[k] > 0 || L.length >= (C.max || 14) || this.crowded) continue;
      const E = (C.every || {})[k] || [3, 9]; this.wildNext[k] = between(E); let n = 0; for (const q of L) if (q.k === k) n++; if (n < want[k]) this.addWild(k, want[k] - n, far);
    }
    for (const q of L) { this.moveWild(q, dt); if (Math.hypot(q.x - this.cam.x, q.z - this.cam.z) > far * 1.5 + 3 || q.t > q.life) q.gone = true; }
    let n = 0; for (const q of L) if (!q.gone) L[n++] = q; L.length = n;
  },

  addWild(k, room, far) {
    const w = this.world, C = this.cam, dry = (x, z) => { const c = w.cellAt(w.tileOf(x), w.tileOf(z)); return c === 0 || c === 4; }, c = COL[k] && hexToRgb(pick(COL[k]));
    if (k === 'bat') { // a few together, right across the view
      const a = R() * TAU, m = Math.min(room, 1 + Math.floor(R() * 3)), side = (R() - 0.5) * this.zoom; for (let i = 0; i < m; i++) this.wild.push({ k, x: C.x - Math.cos(a) * far + Math.sin(a) * (side + i * 1.3), z: C.z - Math.sin(a) * far - Math.cos(a) * (side + i * 1.3), y: 2.4 + R() * 1.6, a, s: R() * 9, t: 0, life: 30, c: hexToRgb('#6e5e8e') }); return;
    }
    for (let tries = 0; tries < 8; tries++) {
      const a = R() * TAU, d = (0.25 + 0.75 * R()) * far * 0.8, x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d, i = w.tileOf(x), j = w.tileOf(z); if (!w.inGrid(i, j)) continue;
      if (k === 'dragonfly') { if (w.cellAt(i, j) !== 5) continue; } else if (!dry(x, z)) continue;
      if ((k === 'bird' || k === 'rabbit') && this.scared(x, z, 6)) continue;
      const m = k === 'bird' ? Math.min(room, 1 + Math.floor(R() * 3)) : 1;
      for (let n = 0; n < m; n++) this.wild.push({ k, x: x + (n ? (R() - 0.5) * 2.2 : 0), z: z + (n ? (R() - 0.5) * 2.2 : 0), hx: x, hz: z, y: k === 'firefly' ? 0.5 + R() : k === 'bird' || k === 'rabbit' ? 0 : 0.7, a: R() * TAU, s: R() * 99, t: 0, life: k === 'firefly' ? 9 + R() * 9 : 20 + R() * 25, c, hop: R() * 2, up: 0 });
      return;
    }
  },

  /** Is anybody near who would frighten a bird? */
  scared(x, z, d) {
    const w = this.world; for (const P of w.players.values()) if (Math.hypot(P.hero.x - x, P.hero.z - z) < d) return P.hero;
    for (const v of this.enemyViews.values()) if (Math.abs(v.x - x) < d && Math.abs(v.z - z) < d) return v; return null;
  },

  moveWild(q, dt) {
    q.t += dt; const t = q.t + q.s;
    if (q.k === 'firefly') { q.a += (Math.sin(t * 0.9) + Math.sin(t * 2.3) * 0.6) * dt; q.x += Math.cos(q.a) * 0.45 * dt; q.z += Math.sin(q.a) * 0.45 * dt; q.y = 0.9 + 0.5 * Math.sin(t * 0.6); const b = Math.sin(t * 1.7) * Math.min(1, q.t, q.life - q.t); if (b > 0.05) { q.em = (q.em || 0) - dt; if (q.em <= 0) { q.em = 0.05; this.emit(q.x, q.y, q.z, 0, 0, 0, 0.13, 0.09 + 0.09 * b, [0.8 * b + 0.1, b, 0.4 * b], 0); } } return; }
    if (q.k === 'butterfly' || q.k === 'dragonfly') {
      const dr = q.k === 'dragonfly', back = Math.hypot(q.x - q.hx, q.z - q.hz) > (dr ? 3 : 6); q.a = back ? turnTo(q.a, Math.atan2(q.hz - q.z, q.hx - q.x), dt * 2) : q.a + (Math.sin(t * 1.3) * 1.8 + Math.sin(t * 3.7) * 1.4) * dt;
      const still = Math.sin(t * 0.45) > (dr ? 0.2 : 0.75), v = still ? 0.05 : dr ? 2.4 : 1.1; q.v = (q.v || 0) + (v - (q.v || 0)) * Math.min(1, dt * 5); q.x += Math.cos(q.a) * q.v * dt; q.z += Math.sin(q.a) * q.v * dt; q.y = still && !dr ? q.y + (0.32 - q.y) * Math.min(1, dt * 2) : q.y + (0.9 + 0.35 * Math.sin(t * 2.1) - q.y) * Math.min(1, dt * 3); q.flap = (still && !dr ? 0.9 : 0.1) + 0.85 * Math.sin(q.t * (dr ? 60 : still ? 3 : 19)); if (q.t > q.life - 3) q.y += (q.t - q.life + 3) * 1.5; return;
    }
    if (q.k === 'bat') { q.a += Math.sin(t * 2.7) * 1.6 * dt; const v = 4.6 + Math.sin(t * 1.9) * 1.2; q.x += Math.cos(q.a) * v * dt; q.z += Math.sin(q.a) * v * dt; q.y = 2.9 + 0.8 * Math.sin(t * 1.7) + 0.2 * Math.sin(t * 7); q.flap = 0.15 + 0.8 * Math.sin(q.t * 17 + q.s); return; }
    // birds and rabbits: on the ground until somebody comes too near
    q.look = (q.look || 0) - dt; if (!q.up && q.look < 0) { q.look = 0.2; const f = this.scared(q.x, q.z, q.k === 'bird' ? 3.6 : 4.2) || (q.t > q.life - 4 ? { x: q.x + Math.cos(q.a), z: q.z + Math.sin(q.a) } : null); if (f) { q.up = 0.01; q.a = Math.atan2(q.z - f.z, q.x - f.x) + (R() - 0.5) * 0.9; q.life = q.t + 6; } }
    if (q.k === 'bird' && q.up) { q.up += dt; const v = Math.min(6.5, 2 + q.up * 5); q.x += Math.cos(q.a) * v * dt; q.z += Math.sin(q.a) * v * dt; q.y += Math.min(4.2, 1.6 + q.up * 2.6) * dt; q.flap = 0.1 + 0.95 * Math.sin(q.t * 30); return; }
    q.hop -= dt; if (q.hop <= 0) { q.dur = q.k === 'bird' ? 0.18 : 0.3; q.air = q.dur; q.v = q.k === 'bird' ? 1.6 : q.up ? 5.2 : 2.2; if (!q.up) q.a += (R() - 0.5) * 1.8; q.hop = q.up ? q.dur + 0.03 : q.k === 'bird' ? 0.4 + R() * 1.8 : R() < 0.4 ? q.dur + 0.08 : 1.2 + R() * 3; }
    if (q.air > 0) { q.air -= dt; const nx = q.x + Math.cos(q.a) * q.v * dt, nz = q.z + Math.sin(q.a) * q.v * dt; if (this.petFree(nx, nz) || q.up) { q.x = nx; q.z = nz; } else q.a += 2; q.y = Math.max(0, Math.sin((1 - q.air / q.dur) * Math.PI)) * (q.k === 'bird' ? 0.12 : 0.26); } else q.y = 0;
    q.peck = q.k === 'bird' && q.hop > 0.35 ? Math.max(0, Math.sin(t * 11)) * 0.7 : 0;
  },

  critGeo(k) { const G = this.critG || (this.critG = {}); return G[k] || (G[k] = k === 'bird' || k === 'rabbit' ? this.lib.bake([{ ref: 'critter_' + k }]) : this.r.createGeometry(wing(WINGS[k.slice(5)]))); },

  /** Solid pass and shadow pass: a couple of small meshes each, drawn together with everything else (one draw call per kind). */
  drawCritters(m, shadow) {
    if (!this.wild) return; const draw = (g, c, glow) => { if (shadow) this.shadowDraw(g, m); else this.solidDraw(g, m, c, glow ? { flash: null, glow, alpha: 1 } : null); };
    for (const q of this.wild) {
      if (q.k === 'firefly' || !this.inView(q.x, q.z, 60)) continue; const y = (shadow && q.y > 0.4 ? 0.04 : q.y) + this.gy(q.x, q.z), s = Math.min(1, q.t * 3, (q.life - q.t) * 3);
      if (q.k === 'bird' || q.k === 'rabbit') { mat4.compose(m, q.x, y, q.z, 0, -q.a, -(q.peck || 0) + (q.k === 'rabbit' && q.air > 0 ? 0.25 * Math.cos((1 - q.air / q.dur) * Math.PI) : 0), 1.25 * s, 1.25 * s, 1.25 * s); draw(this.critGeo(q.k), q.c, 0.12); if (q.k === 'rabbit' || !q.up) continue; }
      const g = this.critGeo('wing_' + q.k), k = (q.k === 'butterfly' ? 1.45 : q.k === 'bat' ? 1.5 : q.k === 'dragonfly' ? 1.4 : 1.25) * s, w = q.k === 'bird' ? 0.16 : 0, f = q.flap || 0;
      for (const sd of [1, -1]) { wingTurn(m, q, y + w, f * sd, k, sd); draw(g, q.c, q.k === 'bat' ? 0.45 : 0.55); }
      if (!shadow && q.k !== 'bird') { const l = q.k === 'dragonfly' ? 0.42 : q.k === 'bat' ? 0.27 : 0.2, d = q.k === 'bat' ? 0.12 : 0.04; mat4.compose(m, q.x - (q.k === 'dragonfly' ? Math.cos(q.a) * 0.12 : 0), y, q.z - (q.k === 'dragonfly' ? Math.sin(q.a) * 0.12 : 0), 0, -q.a, 0, l * s, d * s, d * s); this.solidDraw(this.ball, m, q.k === 'dragonfly' ? q.c : q.k === 'bat' ? [0.2, 0.17, 0.28] : [0.16, 0.13, 0.12], q.k === 'bat' ? { flash: null, glow: 0.3, alpha: 1 } : null); }
    }
  },
};

/** A wing lifted by the angle f round the body's own axis (heading a), its length along the body's side sd. */
function wingTurn(m, q, y, f, k, sd) {
  const c = Math.cos(q.a), s = Math.sin(q.a), u = Math.cos(f), v = Math.abs(Math.sin(f)) * Math.sign(f * sd); // side direction (-s, c), lifted
  m[0] = c * k; m[1] = 0; m[2] = s * k; m[3] = 0; m[8] = -s * u * k * sd; m[9] = v * k; m[10] = c * u * k * sd; m[11] = 0; m[4] = s * v * k * sd; m[5] = u * k; m[6] = -c * v * k * sd; m[7] = 0; m[12] = q.x; m[13] = y; m[14] = q.z; m[15] = 1;
}
