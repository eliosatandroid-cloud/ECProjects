// v80: how the unique items look and sound at work (the rules: js/uniques.js), the white shields of the Warrior's Rampart, the bolts of the Stone of the Storm, and the throwing arms of the catapults.
import { mat4 } from './gl/math.js';
import { updateWorld } from './gl/model.js';
import * as Sfx from './sfx.js';

const TAU = Math.PI * 2, R = Math.random, ICE = [0.78, 0.92, 1], YEL = [1, 0.95, 0.45], VIO = [0.85, 0.7, 1], WHITE = [1, 1, 1], STONE = [0.74, 0.62, 0.45], RED = [0.95, 0.15, 0.25], BLUE = [0.45, 0.75, 1], FIRE = [1, 0.55, 0.18];
const EV = /^(u[A-Z]|rampart$|stoneBolt$)/;

export const uniqueFxMethods = {
  uniqueViews() { const w = this.world; if (!this.uqV || this.uqV.w !== w) this.uqV = { w, beams: new Map(), ward: new Map() }; return this.uqV; },
  /** A bolt out of the clouds. */
  skyBolt(x, z, r, k) {
    const b = [x + (R() - 0.5) * 2, 8, z + (R() - 0.5) * 2]; this.jag(x + (R() - 0.5) * 6, 26, z + (R() - 0.5) * 6, ...b, [0.86, 0.93, 1], 1.7, 0.9, 0.3, 8); this.jag(...b, x, 0.1, z, WHITE, 1.6, 0.5, 0.3, 6); this.jag(...b, x, 0.1, z, YEL, 0.8, 0.8, 0.24, 6);
    for (let i = 0; i < 5; i++) { const a = R() * TAU; this.jag(x, 0.2, z, x + Math.cos(a) * r, 0.15, z + Math.sin(a) * r, YEL, 0.5, 0.25, 0.22, 4); }
    this.rings.push({ x, z, r0: 0.3, r1: r, color: YEL, t: 0, dur: 0.32, a: 1, solid: true }); this.burst(x, 0.4, z, YEL, Math.round(26 * k), 6, 0.5, 0.2); this.cloud(x, 0.2, z, Math.round(5 * k), 0.6, { speed: 2, r0: 0.2, r1: 0.7, dur: 0.7, c0: [0.9, 0.93, 1], c1: [0.5, 0.5, 0.56], from: 0.2 }); this.lights.flash(x, z, 9, [0.85, 0.92, 1], 1.1, 0.35);
  },
  uniqueEvent(e) {
    if (!EV.test(e.k)) return false; const w = this.world, S = this.uniqueViews(), k = Math.max(0.35, this.gfx.particles), snd = (id, vol = 1) => Sfx.play(id, { x: e.x, z: e.z, vol }), mine = e.pid === w.me, shake = (n) => { this.shake = Math.max(this.shake, mine ? n : n * 0.4); }, ring = (r0, r1, c, d, a = 1, t = 0, solid) => this.rings.push({ x: e.x, z: e.z, r0, r1, color: c, t: -t, dur: d, a, solid });
    switch (e.k) {
      case 'uNova': ring(0.4, e.r, ICE, 0.32, 1, 0, true); ring(0.3, e.r * 1.05, STONE, 0.45, 0.8, 0.06); ring(0.3, e.r * 0.8, YEL, 0.28, 0.9, 0.03); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + R() * 0.5; this.jag(e.x + Math.cos(a) * 0.6, 1.1, e.z + Math.sin(a) * 0.6, e.x + Math.cos(a) * e.r * 0.95, 0.2, e.z + Math.sin(a) * e.r * 0.95, i & 1 ? YEL : ICE, 0.7, 0.4, 0.24, 5); } this.burst(e.x, 0.3, e.z, STONE, Math.round(22 * k), 6, 0.6, 0.22); this.burst(e.x, 1.1, e.z, ICE, Math.round(16 * k), 5, 0.5, 0.16); if (this.fx.on) this.fx.event({ k: 'slam', x: e.x, z: e.z, r: e.r * 0.7 }); this.lights.flash(e.x, e.z, 7, ICE, 0.9, 0.3); shake(0.14); snd('zap', 0.7); snd('thud', 0.6); break;
      case 'uBolt': this.skyBolt(e.x, e.z, e.r, k); shake(0.2); snd('thunder', 0.7); snd('zap', 0.8); break;
      case 'stoneBolt': this.skyBolt(e.x, e.z, e.r, k); if (Math.hypot(e.x - this.cam.x, e.z - this.cam.z) < 24) this.shake = Math.max(this.shake, 0.22); snd('thunder', 0.9); snd('explosion', 0.35); break;
      case 'uShatter': this.burst(e.x, 1, e.z, WHITE, Math.round(14 * k), 5, 0.4, 0.13); this.burst(e.x, 1, e.z, VIO, Math.round(10 * k), 3.4, 0.5, 0.16); this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: 1, color: VIO, t: 0, dur: 0.22, a: 0.9 }); snd('ice', 0.35); break;
      case 'uBlood': ring(1.5, 0.3, RED, 0.3, 0.9); this.burst(e.x, 1.2, e.z, RED, Math.round(18 * k), 3.2, 0.6, 0.16); if (e.v > 0) this.floaters.push({ x: e.x, y: 2.1, z: e.z, text: `−${e.v}`, color: '#ff4a5c', age: 0, life: 1, size: 15, dx: (R() - 0.5) * 20 }); snd('stab', 0.4); break;
      case 'uDrink': this.jag(e.x + (R() - 0.5) * 3, 2.6, e.z + (R() - 0.5) * 3, e.x, 1.1, e.z, BLUE, 0.7, 0.4, 0.2, 5); this.burst(e.x, 1.1, e.z, BLUE, Math.round(12 * k), 2.4, 0.6, 0.16, 1); if (e.v > 0) this.floaters.push({ x: e.x, y: 2.1, z: e.z, text: `+${e.v}`, color: '#7fc0ff', age: 0, life: 1, size: 15, dx: (R() - 0.5) * 20 }); snd('zap', 0.35); break;
      case 'uBeam': S.beams.set(e.pid, { ...e, until: this.time + e.dur, from: (S.beams.get(e.pid) && S.beams.get(e.pid).until > this.time ? S.beams.get(e.pid).from : this.time) }); if (!(S.hum > this.time)) { S.hum = this.time + 0.4; snd('zap', 0.4); } break;
      case 'uQuake': { const s = e.small ? 0.6 : 1; ring(0.2, e.r, e.small ? STONE : FIRE, 0.3, 1, 0, true); ring(0.2, e.r * 1.1, STONE, 0.42, 0.7, 0.05); this.burst(e.x, 0.25, e.z, STONE, Math.round(20 * k * s), 5, 0.6, 0.22); this.cloud(e.x, 0.15, e.z, Math.round(5 * k * s), 0.5, { speed: 2.6, r0: 0.15, r1: 0.55, dur: 0.6, c0: [0.86, 0.78, 0.66], c1: [0.55, 0.48, 0.4], from: 0.2 }); if (this.fx.on) this.fx.event({ k: 'slam', x: e.x, z: e.z, r: e.r }); shake(0.16 * s); snd('thud', 0.7 * s); break; }
      case 'uRain': ring(0.3, e.r, e.fire ? FIRE : WHITE, 0.4, 1, 0, true); this.rings.push({ x: e.x, z: e.z, r0: e.r, r1: e.r, color: e.fire ? FIRE : STONE, t: 0, dur: e.dur, a: 0.8 }); if (e.fire) { this.burst(e.x, 0.6, e.z, FIRE, Math.round(16 * k), 4, 0.6, 0.18); this.lights.flash(e.x, e.z, 6, FIRE, 0.7, e.dur); } snd('bow', 0.8); if (e.fire) snd('fire', 0.6); break;
      case 'uOrb': this.burst(e.x, 1.1, e.z, VIO, Math.round(12 * k), 3.4, 0.4, 0.14); this.rings.push({ x: e.x, z: e.z, r0: 0.1, r1: 0.7, color: VIO, t: 0, dur: 0.2, a: 0.9 }); snd('hit_magic', 0.35); break;
      case 'uWell': { const h = this.heroOf(e.pid); if (h && this.inView(h.x, h.z, 40)) for (let i = 0; i < 5; i++) { const a = R() * TAU; this.emit(h.x + Math.cos(a) * 0.8, 0.4 + R() * 1.4, h.z + Math.sin(a) * 0.8, -Math.cos(a) * 1.2, 0.5, -Math.sin(a) * 1.2, 0.6, 0.13, i & 1 ? RED : BLUE, 0); } break; }
      case 'uEcho': ring(0.3, 2.2, VIO, 0.4, 0.8); ring(0.3, 2.9, VIO, 0.5, 0.5, 0.1); this.burst(e.x, 2.1, e.z, VIO, Math.round(12 * k), 2, 0.6, 0.14); snd('hit_magic', 0.5); break;
      case 'uPhoenix': ring(0.4, e.r, FIRE, 0.45, 1, 0, true); ring(0.4, e.r * 0.8, YEL, 0.55, 0.9, 0.08); this.burst(e.x, 0.8, e.z, FIRE, Math.round(80 * k), 8, 1, 0.34); this.burst(e.x, 1.4, e.z, YEL, Math.round(40 * k), 5, 1.1, 0.24, 3); this.cloud(e.x, 0.5, e.z, Math.round(10 * k), 1, { speed: 4, vy: 2.5, r0: 0.4, r1: 1.4, dur: 1, c0: [1, 0.72, 0.3], c1: [0.4, 0.2, 0.15], hot0: 1, from: 0.1 }); this.lights.flash(e.x, e.z, 11, FIRE, 1, 1); shake(0.5); this.floaters.push({ x: e.x, y: 2.8, z: e.z, text: `🔥 ${(this.data.items.u_phoenix_ember || {}).name || ''}`, color: '#ffc27a', age: 0, life: 2, size: 18, dx: 0 }); snd('explosion', 0.9); snd('fire', 1); snd('levelup', 0.6); break;
      case 'rampart': { const P = w.players.get(e.pid); S.ward.set(e.pid, { from: this.time, until: this.time + e.dur, lure: e.lure }); if (w.remote && P) P.hero.rampart = { until: w.t + e.dur, flat: 0 }; ring(0.4, 2.4, WHITE, 0.4, 1, 0, true); this.burst(e.x, 1, e.z, WHITE, Math.round(20 * k), 3, 0.7, 0.16, 1); if (e.lure) { ring(0.5, 14, [1, 0.4, 0.35], 0.8, 0.8); snd('roar', 0.6); } snd('clang', 0.7); snd('summon', 0.4); break; }
      default: return false;
    }
    return true;
  },
  /** The white shields: five of them, see-through, round and round; they come one after the other and go the same way. */
  uniqueActors(actors) {
    const S = this.uniqueViews(), now = this.time, m = this._um || (this._um = mat4.create());
    for (const [pid, W] of S.ward) {
      const v = this.heroViews.get(pid), h = this.heroOf(pid); if (!h || h.dead || now >= W.until) { S.ward.delete(pid); continue; } const x = pid === this.world.me ? h.x : v ? v.x ?? h.x : h.x, z = pid === this.world.me ? h.z : v ? v.z ?? h.z : h.z; if (!this.inView(x, z, 80)) continue;
      const L = W.L || (W.L = Array.from({ length: 5 }, () => this.lib.build('fx_white_shield'))), n = L.length;
      for (let i = 0; i < n; i++) { const k = Math.min(1, Math.max(0, (now - W.from - i * 0.06) * 6), Math.max(0, (W.until - now - i * 0.05) * 5)); if (k <= 0) continue; const a = now * 2.6 + (i / n) * TAU; mat4.compose(m, x + Math.cos(a) * 1.15, this.gy(x, z) + 1.1 + 0.08 * Math.sin(now * 3 + i), z + Math.sin(a) * 1.15, 0, -a, 0, 0.78 * k, 0.78 * k, 0.78 * k); updateWorld(L[i].root, m); actors.push({ root: L[i].root, flash: null, glow: 0.3 }); }
    }
  },
  /** v81: the orb of the Herald's Orbit, with a tail of light. */
  orbActors(actors) {
    const w = this.world, m = this._um || (this._um = mat4.create()); if (!this.data.skills.u_orbit) return;
    for (const P of w.players.values()) {
      const h = P.hero; if (!(P.stats && P.stats.orbDamage > 0) || h.dead || w.village || this.menu) continue; const v = this.heroViews.get(P.pid), at = P.pid === w.me || !v || v.x === undefined ? h : v, [x, z] = w.orbAt(at, w.t); if (!this.inView(x, z, 60)) continue;
      const q = this.orbM || (this.orbM = new Map()); let o = q.get(P.pid); if (!o) q.set(P.pid, (o = this.lib.build(this.data.skills.u_orbit.model))); const y = this.gy(x, z) + 1.1 + 0.12 * Math.sin(this.time * 2.3); mat4.compose(m, x, y, z, 0, this.time * 3, 0, 1.15, 1.15, 1.15); updateWorld(o.root, m); actors.push({ root: o.root, flash: null, glow: 0.6 });
      if (this.dt > 0 && R() < this.dt * 34 * this.gfx.particles) this.emit(x, y, z, (R() - 0.5) * 0.4, 0.1, (R() - 0.5) * 0.4, 0.45, 0.17, R() < 0.5 ? VIO : [0.72, 0.5, 1], 0);
    }
  },
  /** The beam of Seraph's Echo: a white heart, a wide pale lane, and lightning that runs along it. */
  drawUniques(m) {
    const S = this.uniqueViews(), r = this.r, now = this.time; for (const [pid, B] of S.beams) {
      if (now >= B.until) { S.beams.delete(pid); continue; } const h = this.heroOf(pid); if (!h || h.dead) continue; const c = Math.cos(B.face), s = Math.sin(B.face), x0 = h.x + c * 0.7, z0 = h.z + s * 0.7, L = B.len - 0.7, x = x0 + (c * L) / 2, z = z0 + (s * L) / 2, y = this.gy(h.x, h.z) + 1.05, f = Math.min(1, (now - B.from) * 8), w = B.w * 2 * f * (1 + 0.08 * Math.sin(now * 40)); r.lift(false);
      for (const [hh, ww, col, al] of [[0.5, 1, [0.62, 0.6, 1.1], 0.16], [0.32, 0.5, [0.85, 0.68, 1.2], 0.3], [0.2, 0.24, [1.1, 1.05, 0.7], 0.5], [0.14, 0.12, [1.2, 1.25, 1.4], 1]]) { mat4.compose(m, x, y, z, 0, -B.face, 0, L, hh * f, w * ww); r.draw(this.cube, m, col, { glow: 1, alpha: al, solidBlend: true }); } r.lift(true);
      if (R() < 0.8) { const a = (R() - 0.5) * B.w * 1.4, b = (R() - 0.5) * B.w * 1.4; this.jag(x0 - s * a, 1.1, z0 + c * a, x0 + c * L - s * b, 0.9, z0 + s * L + c * b, R() < 0.5 ? YEL : VIO, 0.45, 0.35, 0.1, 7); } if (R() < 0.7) { const u = R() * L; this.emit(x0 + c * u + (R() - 0.5), 1.1, z0 + s * u + (R() - 0.5), c * 3, 1, s * 3, 0.4, 0.14, R() < 0.5 ? WHITE : VIO, 0); } this.emit(x0 + c * L, 1, z0 + s * L, (R() - 0.5) * 4, 2, (R() - 0.5) * 4, 0.35, 0.18, WHITE, 2);
    }
  },

  /** v80.2: white smoke that puffs out of an item ("smoke" in its model's "emitters"): Seraph's Echo. It comes in soft breaths. Not with Effects: Basic or Particles: Few. */
  itemSmoke(world, e, dt) {
    if (!(dt > 0) || !this.fx.on || this.gfx.particles < 0.5) return; const beat = 0.35 + 1.3 * Math.max(0, Math.sin(this.time * 3.4)) ** 2; if (R() > dt * (e.rate || 6) * beat) return;
    const p = mat4.transform(world, ...e.offset), q = e.spread || 0.1, a = R() * TAU, k = 0.8 + R() * 0.4; this.puff(p[0] + (R() - 0.5) * q, p[1] - this.gy(p[0], p[2]) + (R() - 0.5) * q, p[2] + (R() - 0.5) * q, { vx: Math.cos(a) * 0.22, vz: Math.sin(a) * 0.22, vy: (e.rise || 0.5) * k, r0: 0.06, r1: (e.size || 0.2) * k, dur: (e.life || 1) * k, c0: [1.24, 1.16, 1.04], c1: [1.2, 1.12, 1.02], from: 0.55 });
  },
  /** The same for an item that is not in a hand: a cross that stands or flies. */
  modelSmoke(model, dt) { for (const e of (model && model.spec && model.spec.emitters) || []) if (e.smoke) this.itemSmoke(model.root.world, e, dt); },

  /* ---- the catapults: the arm swings over, lets go, and is winched back */
  /** The angle of the arm (added to how it lies when it is ready, in radians), and whether there is a stone in it. */
  armSwing(v) { const t = this.time - (v.threw ?? -99), back = Math.max(0.5, Math.min(1.6, 0.75 / Math.max(0.2, (v.t.S && v.t.S.rate) || 1))); if (t < 0.11) return [-2.05 * (t / 0.11) ** 1.6, false]; if (t < 0.32) return [-2.05 + 0.16 * Math.sin((t - 0.11) * 40) * (1 - (t - 0.11) / 0.21), false]; const q = Math.min(1, (t - 0.32) / back); return [-2.05 * (1 - q * q * (3 - 2 * q)), q > 0.86]; },
};
