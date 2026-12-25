/* v60: how the BattleWitch's stance and spells look. Methods added to the Scene (js/render.js). Only for the eye: the rules are in js/witch.js,
 * which reports each one as "mercFx" (js/mercfx.js hands them on). */
import { mat4 } from './gl/math.js';
import { updateWorld } from './gl/model.js';
import * as Sfx from './sfx.js';

const TAU = Math.PI * 2, R = Math.random, WHITE = [1, 1, 1], deg = Math.PI / 180;
const RED = [1, 0.2, 0.24], ROSE = [1, 0.55, 0.58], ICE = [0.68, 0.9, 1], FIRE = [1, 0.55, 0.16], SKY = [1, 0.94, 0.5], LIGHT = [0.86, 0.92, 1], EARTH = [0.86, 0.66, 0.4];
const SHIELDS = 5, seen = {}; // (options for drawTree, used again and again)
const glass = (alpha, glow, flash) => { seen.alpha = alpha; seen.glow = glow; seen.flash = flash; seen.solid = true; return seen; };

export const witchFxMethods = {
  /** One of her events: { id, s, x, z, face, r, arc, dur, emp, to, v }. */
  witchFx(e, other) {
    const v = this.minionViews.get(e.id), k = Math.max(0.35, this.gfx.particles), c = Math.cos(e.face || 0), s = Math.sin(e.face || 0), vol = other ? 0.55 : 1, now = this.time, at = { x: e.x, z: e.z }, shake = (n) => { this.shake = Math.max(this.shake, other ? n * 0.4 : n); };
    const act = (id, dur, hold) => { const a = this.data.animations[id]; if (v && a) v.act = { anim: a, t: 0, dur: dur || a.duration, hold }; }, W = v && (v.witch || (v.witch = {}));
    if (!v && !['witch_bolt', 'witch_blast'].includes(e.s)) return;
    switch (e.s) {
      case 'crimson_guard': {
        W.from = now; W.until = now + e.dur; W.flame = W.spear = null; act('witch_guard', 0.5, true); this.holdHand(v, false);
        this.breathe(e.x, e.z, 2.6, RED, 0.7, 1, ROSE); this.whirl(e.x, e.z, 1.1, RED, 0.7, 1); this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: 1.7, color: RED, t: 0, dur: 0.4, a: 0.9 });
        for (let i = 0; i < 26 * k; i++) { const a = R() * TAU; this.emit(e.x + Math.cos(a) * 1.7, 0.2 + R() * 1.6, e.z + Math.sin(a) * 1.7, -Math.cos(a) * 2.2, 0.3, -Math.sin(a) * 2.2, 0.35 + R() * 0.2, 0.12, i % 3 ? RED : ROSE, 0); }
        if (this.lights.on) this.lights.flash(e.x, e.z, 5, RED, 0.5, 1); Sfx.play('summon', { ...at, vol: 0.45 * vol }); Sfx.play('clang', { ...at, vol: 0.35 * vol }); break;
      }
      case 'witch_block': { // a blow on her shields
        W.hit = now; W.at = Math.floor(R() * SHIELDS); if (!(W.noise > now)) { W.noise = now + 0.16; Sfx.play('clang', { ...at, vol: 0.22 * vol }); }
        const a = (v.face || 0) + (R() - 0.5) * 1.4, x = e.x + Math.cos(a) * 0.95, z = e.z + Math.sin(a) * 0.95; for (let i = 0; i < 7 * k; i++) this.emit(x, 0.7 + R() * 0.7, z, Math.cos(a) * 2 + (R() - 0.5) * 4, R() * 3, Math.sin(a) * 2 + (R() - 0.5) * 4, 0.2 + R() * 0.15, 0.1, i % 3 ? ROSE : WHITE, -3);
        for (let i = 0; i < 4 * k; i++) { const b = R() * TAU, u = 0.3 + R() * 0.2; this.emit(e.x + Math.cos(b) * u, 0.3 + R() * 0.8, e.z + Math.sin(b) * u, 0, 1.5 + R(), 0, 0.5, 0.1, [0.55, 1, 0.65], 0); } // (health comes back)
        if (!(W.word > now)) { W.word = now + 0.45; this.floaters.push({ x: e.x, y: 1.9, z: e.z, text: `+${W.sum || 0 ? W.sum + e.v : e.v}`, color: '#7dffa0', age: 0, life: 0.9, size: 15, dx: (R() - 0.5) * 40 }); W.sum = 0; } else W.sum = (W.sum || 0) + e.v; break;
      }
      case 'witch_ready': { // she shines: every spell is ready again
        W.until = Math.min(W.until || 0, now); W.shine = now; if (v.act && v.act.hold) v.act.hold = false; const gold = [1, 0.9, 0.6];
        this.whirl(e.x, e.z, 0.95, gold, 0.8, 1.1); this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: 1.5, color: gold, t: 0, dur: 0.5, a: 0.9 }); for (let i = 0; i < 30 * k; i++) { const a = R() * TAU, u = 0.3 + R() * 0.45; this.emit(e.x + Math.cos(a) * u, 0.1 + R() * 1.4, e.z + Math.sin(a) * u, 0, 1.2 + R() * 2, 0, 0.5 + R() * 0.5, 0.09 + R() * 0.07, i % 3 ? gold : ROSE, 0); }
        if (e.how === 'guard') for (let i = 0; i < SHIELDS; i++) { const a = (i / SHIELDS) * TAU + now * 0.9; this.burst(e.x + Math.cos(a) * 0.95, 0.9, e.z + Math.sin(a) * 0.95, RED, Math.round(6 * k), 2.2, 0.4, 0.13, -2); }
        if (this.lights.on) this.lights.flash(e.x, e.z, 4, gold, 0.5, 1); Sfx.play('heal', { ...at, vol: 0.32 * vol }); break;
      }
      case 'witch_flame': { act('witch_flame', e.dur + 0.12); W.flame = { until: now + e.dur, from: now + 0.12, r: e.r, arc: e.arc * deg, acc: 0, noise: 0, vol }; this.whirl(e.x, e.z, 0.8, FIRE, 0.5, 0.8); break; }
      case 'witch_ice': {
        act('witch_ice'); const half = (e.arc * deg) / 2, L = this.iceSpikes || (this.iceSpikes = []); let n = 0; const far = e.arc > 200 ? 1.55 : 0.95;
        for (let d = 1.05; d < e.r + 0.05; d += 0.78 * (far > 1 ? 1.3 : 1)) { const m = Math.max(1, Math.round((half * 2 * d) / far)); for (let i = 0; i < m; i++) { if (L.length > 90) break; const a = (e.face || 0) + (m > 1 ? -half + ((i + 0.5) / m) * half * 2 : 0) + (R() - 0.5) * 0.18, u = d + (R() - 0.5) * 0.3; L.push({ x: e.x + Math.cos(a) * u, z: e.z + Math.sin(a) * u, t: -e.dur - d * 0.05 - R() * 0.03, dur: 0.95 + R() * 0.25, size: (0.62 + 0.3 * (d / e.r)) * (0.8 + R() * 0.4), turn: R() * TAU, away: a, loud: n++ % 6 === 0 }); } }
        for (let i = 0; i < 16 * k; i++) { const a = (e.face || 0) + (R() - 0.5) * 1.2; this.emit(e.x + c * 0.6, 0.3 + R() * 0.8, e.z + s * 0.6, Math.cos(a) * 4, 0.6, Math.sin(a) * 4, 0.35, 0.12, i % 3 ? ICE : WHITE, 0); }
        this.gust('breath', e.x + c * e.r * 0.5, e.z + s * e.r * 0.5, { r1: e.r * 0.75, dur: 0.7, color: ICE, a: 0.8, wait: e.dur }); Sfx.play('ice', { ...at, vol: 0.55 * vol }); shake(0.08); break;
      }
      case 'witch_storm': { act('witch_storm'); this.whirl(e.x, e.z, 1.1, SKY, 0.6, 1); this.gust('whirl', e.x, e.z, { r0: 0.9, r1: 1.2, y: 3.2, dur: 0.9, bowl: 0.2, inner: 0.3, color: [0.72, 0.74, 0.86], a: 0.55, speed: 1.8 }); for (let i = 0; i < 12 * k; i++) { const a = R() * TAU; this.emit(e.x + Math.cos(a) * 0.3, 1.9, e.z + Math.sin(a) * 0.3, (R() - 0.5) * 4, 2 + R() * 3, (R() - 0.5) * 4, 0.25, 0.09, i % 2 ? SKY : WHITE, 0); } Sfx.play('zap', { ...at, vol: 0.3 * vol }); break; }
      case 'witch_bolt': {
        if (!this.inView(e.x, e.z, 300)) break; const bolt = (j, col, w, t) => { let x = e.x + (R() - 0.5) * 1.6, z = e.z + (R() - 0.5) * 1.2, y = 9; const segs = []; for (let i = 1; i <= 9; i++) { const f = i / 9, nx = e.x + (x - e.x) * (1 - f) * 0.9 + (i < 9 ? (R() - 0.5) * j : 0), nz = e.z + (z - e.z) * (1 - f) * 0.9 + (i < 9 ? (R() - 0.5) * j : 0), ny = 9 * (1 - f) + 0.1; segs.push([x, y, z, nx, ny, nz]); x = nx; y = ny; z = nz; } this.zaps.push({ segs, color: col, t: -t, dur: 0.3, w }); };
        bolt(0.7, [1, 0.96, 0.7], 0.7, 0); bolt(1, [1, 0.8, 0.2], 0.55, 0.03); this.burst(e.x, 0.3, e.z, SKY, Math.round(14 * k), 5, 0.35, 0.13, -4); this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: 1.3, color: SKY, t: 0, dur: 0.28, a: 0.9 }); this.gust('breath', e.x, e.z, { r1: 1.5, dur: 0.4, color: [1, 1, 0.85], a: 0.8 });
        if (this.lights.on) this.lights.flash(e.x, e.z, 6, SKY, 0.3, 1.2); Sfx.play('thunder', { ...at, vol: 0.38 * vol }); shake(0.1); break;
      }
      case 'witch_spear': {
        act('witch_thrust', 1); W.spear = { from: now, hit: now + e.t0, until: now + e.dur, len: e.len, face: e.face, struck: false }; this.holdHand(v, true); for (let i = 0; i < 22 * k; i++) { const a = R() * TAU, u = 0.5 + R() * 0.7; this.emit(e.x - s * -0.4 + Math.cos(a) * u, 1 + (R() - 0.5) * 0.9, e.z + c * 0.4 + Math.sin(a) * u, -Math.cos(a) * 3, 0, -Math.sin(a) * 3, 0.22, 0.11, i % 3 ? LIGHT : WHITE, 0); }
        Sfx.play('cast', { ...at, vol: 0.35 * vol }); break;
      }
      case 'witch_blast': {
        if (W && W.spear) { W.spear = null; this.holdHand(v, false); } if (!this.inView(e.x, e.z, 300)) break;
        this.breathe(e.x, e.z, e.r * 1.15, EARTH, 0.7, 1, LIGHT); this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: e.r, color: LIGHT, t: 0, dur: 0.35, a: 1, solid: true }, { x: e.x, z: e.z, r0: 0.2, r1: e.r * 1.1, color: EARTH, t: -0.08, dur: 0.45, a: 0.9 }); this.gust('whirl', e.x, e.z, { r0: e.r * 0.4, r1: e.r, dur: 0.6, bowl: 0.5, inner: 0.4, color: LIGHT, a: 0.7, speed: 2 });
        this.burst(e.x, 0.9, e.z, LIGHT, Math.round(26 * k), 7, 0.45, 0.17, -2); this.burst(e.x, 0.2, e.z, [0.56, 0.48, 0.38], Math.round(20 * k), 5.5, 0.6, 0.2); this.cloud(e.x, 0.2, e.z, 6, 0.6, { speed: 3.2, r0: 0.12, r1: 0.42, dur: 0.85, c0: [0.95, 0.9, 0.8], c1: [0.66, 0.58, 0.48], from: 0.25 });
        if (this.lights.on) this.lights.flash(e.x, e.z, 7, LIGHT, 0.4, 1.3); shake(0.26); Sfx.play('explosion', { ...at, vol: 0.55 * vol }); Sfx.play('thud', { ...at, vol: 0.6 * vol }); break;
      }
      case 'witch_ribbon': { act('witch_ribbon'); const L = this.silks || (this.silks = []); for (const [x, z, id] of e.to || []) L.push({ id: e.id, to: id, x, z, t: 0, from: now, until: now + (e.dur || 10), side: L.length % 2 ? -1 : 1 }); Sfx.play('swing', { ...at, vol: 0.45 * vol }); Sfx.play('slash_magic', { ...at, vol: 0.2 * vol }); break; }
      case 'witch_burst': { this.breathe(e.x, e.z, e.r * 1.1, RED, 0.7, 1, ROSE); this.rings.push({ x: e.x, z: e.z, r0: 0.6, r1: e.r, color: RED, t: 0, dur: 0.35, a: 1, solid: true }); this.burst(e.x, 0.9, e.z, RED, Math.round(40 * k), 8, 0.45, 0.18, -1); shake(0.2); Sfx.play('explosion', { ...at, vol: 0.35 * vol }); Sfx.play('clang', { ...at, vol: 0.4 * vol }); break; }
      default:
    }
  },
  /** What she holds in her right hand is out of sight while the spear of light is there. */
  holdHand(v, away) { const S = v.model && v.model.sockets && v.model.sockets.mainHand; for (const q of (S && S.children) || []) if (q.isHeld) { if (away) { if (!q.scl0) q.scl0 = q.scl; q.scl = [0, 0, 0]; } else if (q.scl0) { q.scl = q.scl0; q.scl0 = null; } } },

  /** The light on her when her spells come back (added to her picture), or null. */
  witchGlow(v) { const W = v.witch; if (!W || W.shine === undefined) return null; const a = (this.time - W.shine) / 0.9; if (a > 1) return null; const q = Math.sin(Math.PI * Math.min(1, a * 1.15 + 0.12)) * 0.75; return [q, q * 0.86, q * 0.6]; },

  /** Every frame: the flames from her hand, the spear's strike, and embers round her in the stance. */
  updateWitchFx(dt) {
    const k = this.gfx.particles, now = this.time;
    for (const v of this.minionViews.values()) {
      const W = v.witch; if (!W) continue; const m = v.m; if (!m || m.down) { W.until = 0; W.flame = null; if (W.spear) { W.spear = null; this.holdHand(v, false); } continue; }
      const S = v.model.sockets.mainHand, hw = S && S.world, hx = hw ? hw[12] : v.x, hz = hw ? hw[14] : v.z, hy = hw ? hw[13] - this.gy(hx, hz) : 1.2, F = W.flame;
      if (F) {
        if (now > F.until) W.flame = null;
        else if (now > F.from) {
          F.acc += dt * 130 * Math.max(0.35, k); const vr = F.r / 0.42;
          while (F.acc > 1) { F.acc--; const g = (R() + R() - 1) * 0.5 * F.arc, a = v.face + g, u = 0.75 + R() * 0.4, q = R(), hot = q < 0.42 ? [0.8, 0.28, 0.05] : q < 0.55 ? [0.75, 0.5, 0.14] : q < 0.76 ? [0.7, 0.13, 0.03] : [0.36, 0.13, 0.66]; this.emit(hx + Math.cos(a) * 0.12, hy + (R() - 0.5) * 0.1, hz + Math.sin(a) * 0.12, Math.cos(a) * vr * u, 0.2 + R() * 1.3, Math.sin(a) * vr * u, 0.32 + R() * 0.24, 0.15 + R() * 0.22, hot, 0.8); }
          if ((F.noise -= dt) < 0) { F.noise = 0.3; Sfx.play('fire', { x: v.x, z: v.z, vol: 0.34 * F.vol }); this.sectors.push({ x: v.x, z: v.z, face: v.face, range: F.r, arc: F.arc, color: [0.6, 0.2, 0.08], t: 0, dur: 0.36 }); if (this.lights.on) this.lights.flash(v.x + Math.cos(v.face) * F.r * 0.5, v.z + Math.sin(v.face) * F.r * 0.5, F.r + 1.5, FIRE, 0.35, 1); }
          if (R() < dt * 9 * k) { const a = v.face + (R() - 0.5) * F.arc, d = F.r * (0.6 + R() * 0.35); this.puff(v.x + Math.cos(a) * d, 0.6 + R() * 0.5, v.z + Math.sin(a) * d, { vy: 1, r0: 0.08, r1: 0.26, dur: 0.6, c0: [0.5, 0.42, 0.42], c1: [0.28, 0.24, 0.28], from: 0.15 }); }
        }
      }
      const Q = W.spear; if (Q) {
        if (!Q.struck && now >= Q.hit) { Q.struck = true; const c = Math.cos(Q.face), s = Math.sin(Q.face); this.lines.push({ x: v.x, z: v.z, face: Q.face, len: Q.len, w: 0.9, color: [0.75, 0.84, 1], t: 0, dur: 0.3 }); this.gust('breath', v.x + c * Q.len * 0.6, v.z + s * Q.len * 0.6, { r1: 1.5, dur: 0.35, y: 0.8, color: WHITE, a: 0.9 }); for (let i = 0; i < 24 * Math.max(0.35, k); i++) { const d = 0.8 + R() * Q.len, o = (R() - 0.5) * 0.7; this.emit(v.x + c * d - s * o, 0.8 + R() * 0.6, v.z + s * d + c * o, c * (5 + R() * 7), 0.3, s * (5 + R() * 7), 0.18 + R() * 0.15, 0.1, i % 3 ? LIGHT : WHITE, 0); } Sfx.play('stab', { x: v.x, z: v.z, vol: 0.7 }); Sfx.play('slash_magic', { x: v.x, z: v.z, vol: 0.45 }); this.shake = Math.max(this.shake, 0.08); }
        else if (Q.struck && R() < dt * 40 * k) { const d = R() * 2.3; this.emit(hx + Math.cos(Q.face) * d, hy + (R() - 0.5) * 0.15, hz + Math.sin(Q.face) * d, (R() - 0.5) * 2, R() * 1.5, (R() - 0.5) * 2, 0.25, 0.09, R() < 0.5 ? WHITE : EARTH, 0); }
        if (now > Q.until + 0.25) { W.spear = null; this.holdHand(v, false); }
      }
      if (W.until > now) { if (v.act && v.act.hold === undefined) v.act = null; if (R() < dt * 16 * k) { const a = R() * TAU; this.emit(v.x + Math.cos(a) * 0.95, 0.15 + R() * 1.4, v.z + Math.sin(a) * 0.95, -Math.sin(a) * 0.7, 0.7, Math.cos(a) * 0.7, 0.6, 0.09, R() < 0.3 ? ROSE : RED, 0); } } else if (v.act && v.act.hold) v.act.hold = false;
    }
    for (const q of this.iceSpikes || []) {
      const was = q.t; q.t += dt; if (was < 0 && q.t >= 0) { this.burst(q.x, 0.15, q.z, R() < 0.5 ? WHITE : ICE, Math.round(5 * k), 3, 0.35, 0.11); if (q.loud) Sfx.play('ice', { x: q.x, z: q.z, vol: 0.2 }); }
      if (was < q.dur && q.t >= q.dur) { this.burst(q.x, 0.5 * q.size, q.z, ICE, Math.round(6 * k), 2.6, 0.45, 0.13); }
    }
    if (this.iceSpikes) this.iceSpikes = this.iceSpikes.filter((q) => q.t < q.dur);
    for (const q of this.silks || []) { q.t += dt; const E = this.enemyViews.get(q.to); if (!E) { q.gone = q.gone || now; if (now - q.gone > 0.3) q.t = 99; } else { q.x = E.x; q.z = E.z; if (q.t > 0.5 && R() < dt * 5 * k) { const a = R() * TAU, u = (E.e ? E.e.r : 0.5) * 0.9; this.emit(E.x + Math.cos(a) * u, 0.4 + R() * 0.8, E.z + Math.sin(a) * u, 0, 0.3, 0, 0.55, 0.12, R() < 0.4 ? ROSE : [0.85, 0.08, 0.12], 5); } } }
    if (this.silks) this.silks = this.silks.filter((q) => now < q.until && q.t < 50);
  },

  /** The see-through things, drawn after everything solid: her shields, the spear, the ice and the silk. */
  drawWitchFx(m) {
    const r = this.r, now = this.time;
    for (const q of this.iceSpikes || []) {
      if (q.t < 0 || !this.inView(q.x, q.z, 80)) continue; const up = Math.min(1, q.t / 0.09), out = Math.max(0, (q.t - q.dur + 0.18) / 0.18), h = q.size * (up < 1 ? up * 1.12 : 1 + 0.12 * Math.max(0, 1 - (q.t - 0.09) / 0.1)), im = this.model('fx_ice_spike');
      mat4.compose(m, q.x, this.gy(q.x, q.z) - out * 0.4, q.z, 0, q.turn, 0, q.size, h * (1 - out * 0.5), q.size); updateWorld(im.root, m); this.drawTree(im.root, false, glass(0.88 * (1 - out * 0.7), 0.35, [0.05, 0.1, 0.14]));
    }
    for (const v of this.minionViews.values()) {
      const W = v.witch; if (!W || !v.m || v.m.down) continue; const Y = this.gy(v.x, v.z);
      if (W.until > now || (W.until && now - W.until < 0.25)) { // five shields that go round her
        const on = Math.min(1, (now - W.from) / 0.3), off = now > W.until ? 1 - (now - W.until) / 0.25 : 1, g = Math.max(0, 1 - (now - (W.hit || -9)) / 0.25), im = this.model('fx_crimson_shield'), rad = 1.0 + (1 - on) * 0.9 + (1 - off) * 0.8;
        for (let i = 0; i < SHIELDS; i++) { const a = (i / SHIELDS) * TAU + now * 0.9, z = 0.92 + 0.05 * Math.sin(now * 2.4 + i * 1.9), hot = g * (i === W.at ? 1 : 0.35); mat4.compose(m, v.x + Math.cos(a) * rad, Y + z, v.z + Math.sin(a) * rad, 0, -a, 0, 1.02 + hot * 0.12, 1.02 + hot * 0.12, 1.02 + hot * 0.12); updateWorld(im.root, m); this.drawTree(im.root, false, glass((0.36 + 0.07 * Math.sin(now * 4 + i) + hot * 0.4) * on * off, 0.7, [0.16 + hot * 0.7, 0.02 + hot * 0.4, 0.03 + hot * 0.4])); }
        mat4.compose(m, v.x, Y + 0.08, v.z, 0, now, 0, 1.15 * on, 1, 1.15 * on); r.draw(this.thinRing, m, RED, { glow: 1, alpha: 0.55 * on * off });
      }
      const Q = W.spear; if (Q) { const S = v.model.sockets.mainHand.world, on = Math.min(1, (now - Q.from) / 0.14), im = this.model('fx_ethereal_spear'), end = Math.max(0, 1 - (Q.until - now) / 0.3), w = 1.15 + 0.35 * end * Math.abs(Math.sin(now * 40)); mat4.compose(m, S[12], S[13], S[14], 0, -Q.face, 0, 1.12 * on, w * 1.45 * on, w * 1.45 * on); updateWorld(im.root, m); this.drawTree(im.root, false, glass(0.86, 1, [end * 0.5, end * 0.4, 0.06 + end * 0.2])); mat4.compose(m, S[12] - Math.cos(Q.face) * 0.06, S[13], S[14] - Math.sin(Q.face) * 0.06, 0, -Q.face, 0, 1.18 * on, w * 2.9 * on, w * 2.9 * on); updateWorld(im.root, m); this.drawTree(im.root, false, glass(0.22, 1, [0, 0, 0.3])); }
    }
    for (const q of this.silks || []) {
      const v = this.minionViews.get(q.id), E = this.enemyViews.get(q.to); if (E && this.inView(q.x, q.z, 80)) { const u = (E.e ? E.e.r : 0.5) * 1.12, k = Math.min(1, Math.max(0, (q.t - 0.25) / 0.3)), Y = this.gy(q.x, q.z), h = Math.max(0.5, (E.model.height || 1.5) * (E.scale || 1) * 0.42); if (k > 0) for (const o of [1, -1]) { mat4.compose(m, q.x, Y + h + o * 0.1, q.z, o * 0.34, now * 1.6 * o, 0.22 * o, u * k, 1, u * k); r.draw(this.thinRing, m, [0.86, 0.08, 0.13], { glow: 0.75, alpha: 0.85, solidBlend: true }); } } // the silk lies round it as long as the wound is open
      if (q.t > 1.0 || !v) continue; const S = v.model.sockets.mainHand.world, ax = S[12] * 0.5 + v.x * 0.5 - Math.sin(v.face) * 0.12, az = S[14] * 0.5 + v.z * 0.5 + Math.cos(v.face) * 0.12, ay = this.gy(v.x, v.z) + 0.95, by = this.gy(q.x, q.z) + 0.75, dx = q.x - ax, dz = q.z - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      const head = Math.min(1, q.t / 0.24), tail = Math.max(0, (q.t - 0.55) / 0.42), N = 22; for (const o of [1, -1]) {
        const P = (u) => { const w = Math.sin(u * 7.5 - now * 11 * o + (o > 0 ? 0 : 2.6)) * 0.3 * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)) * o; return [ax + dx * u + nx * w, ay + (by - ay) * u + 0.32 * Math.sin(Math.PI * u) + 0.12 * Math.cos(u * 9 - now * 8), az + dz * u + nz * w]; };
        for (let i = 0; i < N; i++) { const u0 = i / N, u1 = (i + 1.12) / N; if (u0 >= head || u1 <= tail) continue; const a = P(Math.max(tail, u0)), b = P(Math.min(head, u1)), ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], hl = Math.hypot(ex, ez), len = Math.hypot(hl, ey); if (len < 1e-3) continue; mat4.compose(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0.5 * Math.sin(u0 * 8 - now * 6), -Math.atan2(ez, ex), Math.atan2(ey, hl), len, 0.13 * (0.6 + 0.4 * Math.sin(Math.PI * u0)), 0.018); r.draw(this.cube, m, o > 0 ? [0.86, 0.1, 0.15] : [0.62, 0.05, 0.1], { glow: 0.55, alpha: 0.95, solidBlend: true }); }
      }
    }
  },
};
