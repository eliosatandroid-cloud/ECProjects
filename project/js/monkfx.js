/* v58: how the Monk's Qi-Burst and the unarmed skills look. Methods added to the Scene (js/render.js). Only for the eye: the rules are in js/monk.js. */
import { hexToRgb } from './gl/math.js';
import * as Sfx from './sfx.js';

const TAU = Math.PI * 2, R = Math.random, WHITE = [1, 1, 1], GOLD = [1, 0.88, 0.45], deg = Math.PI / 180;
const EFFECTS = new Set(['qi', 'thunderfist', 'soulpalm', 'monkKick', 'taichi', 'sway', 'swayLunge', 'swayStrike']);
/** An open hand, seen from behind it: [across, up]. */
const HAND = [[-0.3, -0.35], [-0.32, -0.12], [-0.3, 0.1], [-0.1, -0.42], [0.1, -0.42], [0.3, -0.3], [0.32, -0.08], [0.3, 0.12], [-0.12, 0.1], [0.08, 0.1], [0, -0.16], [-0.3, 0.34], [-0.3, 0.52], [-0.11, 0.38], [-0.11, 0.62], [0.09, 0.38], [0.09, 0.6], [0.28, 0.32], [0.28, 0.48], [0.48, 0.02], [0.58, 0.18]];

export const monkFxMethods = {
  /** One of these events? Shows it and says so. */
  monkEvent(e, other) {
    if (!EFFECTS.has(e.k)) return false;
    const w = this.world, P = w.players.get(e.pid), h = P && P.hero, v = P && this.heroViewFor(P), k = Math.max(0.35, this.gfx.particles), vol = other ? 0.55 : 1;
    const col = hexToRgb(e.color || '#ffffff'), c = Math.cos(e.face || 0), s = Math.sin(e.face || 0), shake = (n) => { this.shake = Math.max(this.shake, other ? n * 0.4 : n); };
    switch (e.k) {
      case 'qi': {
        const el = e.type ? hexToRgb(((this.data.game || {}).damageColors || {})[e.type] || '#ffe27a') : null;
        if (w.remote && h) h.qi = { until: w.t + e.dur, regen: e.regen || 0, haste: e.haste || 0, type: e.type, as: 0 };
        if (v) v.qi = { until: this.time + e.dur, from: this.time, el };
        this.breathe(e.x, e.z, 3.4, GOLD, 0.9, 1, el || WHITE); this.whirl(e.x, e.z, 1.2, GOLD, 1.1, 1.3, { pid: e.pid }); for (const [r, t] of [[2, 0], [3.2, 0.08], [4.4, 0.18]]) this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: r, color: t === 0.08 && el ? el : GOLD, t: -t, dur: 0.6, a: 0.85 });
        for (let i = 0; i < 46 * k; i++) { const a = R() * TAU, u = 0.35 + R() * 0.7; this.emit(e.x + Math.cos(a) * u, 0.1 + R() * 1.2, e.z + Math.sin(a) * u, Math.cos(a) * 1.4, 1.5 + R() * 3, Math.sin(a) * 1.4, 0.6 + R() * 0.6, 0.1 + R() * 0.1, i % 3 ? GOLD : el || WHITE, 0); }
        if (this.lights.on) this.lights.flash(e.x, e.z, 8, GOLD, 1, 1.3); shake(0.15); Sfx.play('heal', { x: e.x, z: e.z, vol: 0.6 * vol }); Sfx.play('thunder', { x: e.x, z: e.z, vol: 0.25 * vol }); break;
      }
      case 'thunderfist': {
        const side = (d, o) => [e.x + c * d - s * o, e.z + s * d + c * o], y = (d) => 1.15 - 0.75 * Math.max(0, d / e.len - 0.25);
        const bolt = (d0, o0, d1, o1, j, col2, w, t = 0) => { // a jagged bolt from one spot before him to another
          const n = Math.max(3, Math.round((d1 - d0) / 0.75)), segs = []; let [px, pz] = side(d0, o0), py = y(d0); for (let i = 1; i <= n; i++) { const f = i / n, d = d0 + (d1 - d0) * f, [qx, qz] = side(d, o0 + (o1 - o0) * f + (i < n ? (R() - 0.5) * j : 0)), qy = y(d) + (i < n ? (R() - 0.5) * j * 0.8 : 0); segs.push([px, py, pz, qx, qy, qz]); px = qx; py = qy; pz = qz; }
          this.zaps.push({ segs, color: col2, t: -t, dur: 0.3, w });
        };
        const amber = [1, 0.72, 0.08], pale = [1, 0.92, 0.45]; // (light adds up: strong colours stay yellow)
        bolt(0.8, 0, e.len, 0, 0.8, pale, 0.65); bolt(0.8, 0, e.len, 0, 1.1, amber, 0.6, 0.06); for (const q of [-1, 1]) { bolt(0.9, 0.1 * q, e.len * 0.92, e.w * 0.62 * q, 0.8, amber, 0.5, 0.02); bolt(e.len * (0.3 + R() * 0.2), 0, e.len * 0.75, (e.w * 0.75 + 0.3) * q, 0.5, pale, 0.35, 0.04); }
        this.lines.push({ x: e.x, z: e.z, face: e.face, len: e.len, w: e.w * 0.3, color: [0.8, 0.5, 0.05], t: 0, dur: 0.3 }); if (this.lights.on) for (const d of [1, 3, 5]) this.lights.flash(...side(d, 0), 4, col, 0.3, 1);
        const [fx, fz] = side(1.1, 0); this.gust('breath', fx, fz, { r1: 1.5, dur: 0.32, y: 0.9, color: [1, 1, 0.8], a: 0.9 });
        for (let i = 0; i < 40 * k; i++) { const d = 0.9 + R() * e.len, o = (R() - 0.5) * e.w, [x, z] = side(d, o), sp = 3 + R() * 7; this.emit(x, 0.3 + R() * 1.1, z, c * sp + (R() - 0.5) * 3, 0.6 + R() * 2.4, s * sp + (R() - 0.5) * 3, 0.16 + R() * 0.28, 0.07 + R() * 0.08, i % 3 ? col : WHITE, 0); }
        shake(0.24); Sfx.play('zap', { x: e.x, z: e.z, vol: 0.8 * vol }); Sfx.play('thunder', { x: e.x, z: e.z, vol: 0.45 * vol }); break;
      }
      case 'soulpalm': { // a hand of light goes out from his own and breaks up
        const big = (e.echo ? 0.85 : 1.1) * Math.max(1, e.r / 2.5), sp = e.r / 0.26, x0 = e.x + c * 0.9, z0 = e.z + s * 0.9;
        for (const [q, u] of HAND) for (let i = 0; i < (k > 0.6 ? 2 : 1); i++) { const o = (q + (R() - 0.5) * 0.09) * big, y = 1.25 + (u + (R() - 0.5) * 0.09) * big; this.emit(x0 - s * o, y, z0 + c * o, c * sp, 0, s * sp, 0.2 + R() * 0.1, 0.12, i ? [0.4, 0.12, 0.85] : [0.55, 0.25, 0.95], 0); }
        this.waves.push({ x: e.x, z: e.z, face: e.face, r: e.r + 0.3, arc: e.arc * deg, dur: 0.42, t: 0, seed: Math.floor(R() * 40), color: [0.5, 0.2, 0.95] }); this.sectors.push({ x: e.x, z: e.z, face: e.face, range: e.r + 0.2, arc: e.arc * deg, color: [0.42, 0.12, 0.8], t: 0, dur: 0.26 });
        const ex = e.x + c * e.r * 0.7, ez = e.z + s * e.r * 0.7; this.gust('breath', ex, ez, { r1: 1.9 * big, dur: 0.5, y: 0.6, color: [0.5, 0.2, 0.95], a: 1, wait: 0.05 }); this.burst(ex, 1.1, ez, col, Math.round(16 * k), 4, 0.45, 0.15, -1); if (this.lights.on) this.lights.flash(ex, ez, 5, col, 0.4, 1);
        shake(0.2); Sfx.play('slash_magic', { x: e.x, z: e.z, vol: 0.7 * vol }); Sfx.play('thud', { x: e.x, z: e.z, vol: 0.5 * vol }); break;
      }
      case 'monkKick': {
        this.waves.push({ x: e.x, z: e.z, face: e.face, r: e.r + 0.2, arc: Math.min(340, e.arc) * deg, dur: 0.36, t: 0, seed: Math.floor(R() * 40), color: [1, 0.9, 0.74] });
        const n = Math.round(30 * k), half = (e.arc * deg) / 2; for (let i = 0; i < n; i++) { const a = e.face + half * (1 - (2 * i) / Math.max(1, n - 1)), d = e.r * (0.7 + R() * 0.32), q = Math.cos(a), p = Math.sin(a); this.emit(e.x + q * d, 0.7 + R() * 0.5, e.z + p * d, p * 4 + q * 2, 0.5, -q * 4 + p * 2, 0.24 + R() * 0.18, 0.12, i % 3 ? col : WHITE, 0); }
        this.cloud(e.x, 0.12, e.z, 4, 0.5, { speed: 2.8, r0: 0.08, r1: 0.22, dur: 0.6, c0: [0.95, 0.9, 0.8], c1: [0.78, 0.72, 0.62], from: 0.2 }); shake(0.16); Sfx.play('swing_heavy', { x: e.x, z: e.z, vol: 0.7 * vol }); Sfx.play('thud', { x: e.x, z: e.z, vol: 0.45 * vol }); break;
      }
      case 'taichi': { // light and dark wind round each other
        this.breathe(e.x, e.z, e.r * 1.1, [0.9, 0.97, 1], 0.6, 1); this.whirl(e.x, e.z, e.r * 0.62, WHITE, 0.6, 1.2); this.gust('whirl', e.x, e.z, { r0: e.r * 0.35, r1: e.r, dur: 0.55, bowl: 0.35, inner: 0.3, color: [0.3, 0.34, 0.46], a: 0.7, speed: 2.4 });
        for (let i = 0; i < 44 * k; i++) { const g = i % 2, a = (i / 44) * TAU * 1.5 + g * Math.PI, d = 0.5 + (i / 44) * (e.r - 0.4), q = Math.cos(a), p = Math.sin(a); this.emit(e.x + q * d, 0.4 + R() * 0.9, e.z + p * d, p * -5 + q * 3.4, 0.5, q * 5 + p * 3.4, 0.3 + R() * 0.2, 0.14, g ? WHITE : [0.24, 0.27, 0.38], 0); }
        this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: e.r, color: col, t: 0, dur: 0.32, a: 0.9, solid: true }); shake(0.2); Sfx.play('swing_heavy', { x: e.x, z: e.z, vol: 0.8 * vol }); Sfx.play('dash', { x: e.x, z: e.z, vol: 0.5 * vol }); break;
      }
      case 'sway': { this.whirl(e.x, e.z, 0.9, [0.72, 1, 0.86], e.dur, 0.8, { pid: e.pid }); for (let i = 0; i < 9 * k; i++) { const a = R() * TAU; this.emit(e.x + Math.cos(a) * 0.6, 0.6 + R(), e.z + Math.sin(a) * 0.6, -Math.sin(a) * 1.6, 0.3, Math.cos(a) * 1.6, 0.6 + R() * 0.3, 0.11, i % 2 ? [0.55, 0.88, 0.5] : [0.8, 1, 0.9], 0.6); } break; }
      case 'swayLunge': { const a = this.data.animations.sway_strike; if (v && a) v.act = { anim: a, t: 0, dur: a.duration }; if (e.len > 0.6) this.lines.push({ x: e.x, z: e.z, face: e.face, len: e.len, w: 1, color: [0.75, 1, 0.88], t: 0, dur: 0.35 }); Sfx.play('dash', { x: e.x, z: e.z, vol: 0.7 * vol }); break; }
      case 'swayStrike': {
        const y = 1.1, red = [1, 0.36, 0.3]; this.burst(e.x, y, e.z, red, Math.round(18 * k), 5, 0.45, 0.16); this.burst(e.x, y, e.z, WHITE, Math.round(8 * k), 6, 0.25, 0.13, 0); this.gust('breath', e.x, e.z, { r1: 1.7, dur: 0.4, y: 0.8, color: [0.8, 1, 0.9], a: 0.95 }); this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: 1.7, color: hexToRgb(e.color || '#a6ffd6'), t: 0, dur: 0.3, a: 0.9 });
        shake(0.26); Sfx.play('thud', { x: e.x, z: e.z, vol: 0.9 * vol }); Sfx.play('clang', { x: e.x, z: e.z, vol: 0.25 * vol }); break;
      }
      default:
    }
    return true;
  },

  /** The glow on him while the burst lasts (added to the picture of the hero), or null. */
  qiGlow(v) {
    const q = v && v.qi; if (!q) return null; if (q.until < this.time) { v.qi = null; return null; }
    const on = Math.max(0, 1 - (this.time - q.from) / 0.9), k = 0.1 + 0.05 * Math.sin(this.time * 5) + on * 0.5, end = Math.min(1, (q.until - this.time) / 0.6); return [k * end, 0.82 * k * end, 0.36 * k * end];
  },
  /** Every frame: light that rises from him. */
  updateMonks(dt) {
    for (const P of this.world.players.values()) {
      const v = this.heroViews.get(P.pid), q = v && v.qi, h = P.hero; if (!q || h.dead) continue; q.acc = (q.acc || 0) + dt * 26 * this.gfx.particles;
      while (q.acc >= 1) { q.acc--; const a = R() * TAU, u = 0.3 + R() * 0.35; this.emit(h.x + Math.cos(a) * u, 0.1 + R() * 1.3, h.z + Math.sin(a) * u, 0, 1 + R() * 1.2, 0, 0.5 + R() * 0.4, 0.08 + R() * 0.06, q.el && R() < 0.45 ? q.el : GOLD, 0); }
    }
  },
};
