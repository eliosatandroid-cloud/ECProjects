/* v49: how the Nun's holy powers look: the cross that stands in the ground and flies home, novas of light, the ring of white fire, and ailments on heroes.
 * Methods added to the Scene (js/render.js). The rules are in js/holy.js. */
import { hexToRgb, mat4 } from './gl/math.js';
import { equipInfo } from './gl/anim.js';
import { updateWorld } from './gl/model.js';
import * as Sfx from './sfx.js';
import { $t, $n } from './lang.js';

const TAU = Math.PI * 2;
const AIL = { burn: [$n('Burning'), '#ff9a4a', [1, 0.55, 0.15]], poison: [$n('Poisoned'), '#9be564', [0.5, 1, 0.3]], chill: [$n('Chilled'), '#a9dcff', [0.75, 0.93, 1]], shock: [$n('Shocked'), '#fff08a', [1, 1, 0.6]], weak: [$n('Weakened'), '#d9b8ff', [0.8, 0.6, 1]] };
const EFFECTS = new Set(['crossPlant', 'crossPulse', 'crossFly', 'crossHome', 'holyNova', 'whiteFire', 'ail', 'purified', 'unjam']);

export const holyFxMethods = {
  /** One of these events? Shows it and says so. On a guest's screen they also keep its picture of the world right. */
  holyEvent(e, other) {
    if (!EFFECTS.has(e.k)) return false; const w = this.world, P = e.pid && w.players.get(e.pid), h = P && P.hero, guest = w.remote;
    switch (e.k) {
      case 'crossPlant': {
        if (guest && h) { h.cross = { mode: 'up', x: e.x, z: e.z, back: e.back }; w.armed(P, false, e.back); h.drawnUntil = 0; }
        const it = this.data.items[e.item], v = this.heroViewFor(P); (this.crosses || (this.crosses = new Map())).set(e.pid, { x: e.x, z: e.z, face: e.face, r: e.r, model: it ? this.lib.build(it.model) : null, t: 0, fly: false, spin: 0, glow: 1, back: e.back });
        this.bareHands(P, v, e.back); const c = [1, 0.9, 0.6];
        this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: 1.8, color: c, t: 0, dur: 0.35, a: 0.9, solid: true }); this.burst(e.x, 0.3, e.z, [0.8, 0.72, 0.55], 22, 4.5, 0.55, 0.2); this.cloud(e.x, 0.15, e.z, 7, 0.4, { speed: 2.2, r0: 0.16, r1: 0.45, dur: 0.8, c0: [1, 0.97, 0.88], c1: [0.85, 0.8, 0.75], from: 0.25 });
        Sfx.play('thunder', { x: e.x, z: e.z, vol: 0.4 }); this.shake = Math.max(this.shake, other ? 0.1 : 0.28); break;
      }
      case 'crossPulse': {
        const C = this.crosses && this.crosses.get(e.pid); if (C) { C.glow = 1; C.r = e.r; } const c = hexToRgb(e.color || '#ffe9a8');
        for (let i = 0; i < 2; i++) this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: e.r * (1 - i * 0.16), color: i ? [0.86, 0.72, 1] : c, t: -i * 0.08, dur: 0.6, a: i ? 0.55 : 0.8, solid: true });
        const n = Math.round(10 * Math.max(0.3, this.gfx.particles)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.random() * 0.3, u = e.r * (0.35 + Math.random() * 0.6); this.emit(e.x + Math.cos(a) * u, 0.15, e.z + Math.sin(a) * u, 0, 1.3 + Math.random(), 0, 0.8, 0.12, c, 0); }
        Sfx.play('heal', { x: e.x, z: e.z, vol: 0.28 }); break;
      }
      case 'crossFly': { if (guest && h && h.cross) { h.cross.mode = 'fly'; h.cross.speed = e.speed; } const C = this.crosses && this.crosses.get(e.pid); if (C) C.fly = true; this.recallPose(P); Sfx.play('summon', { x: e.x, z: e.z, vol: 0.5 }); this.burst(e.x, 1, e.z, [1, 0.92, 0.7], 14, 3, 0.5, 0.15); break; }
      case 'crossHome': {
        if (guest && h) { h.cross = null; w.armed(P, true); } if (this.crosses) this.crosses.delete(e.pid); const v = this.heroViewFor(P); if (v) { v.bare = null; this.putBack(P, v); if (v.act && v.act.recall) v.act = null; }
        if (!e.lost) { this.rings.push({ x: e.x, z: e.z, r0: 1.4, r1: 0.4, color: [1, 0.92, 0.7], t: 0, dur: 0.25, a: 0.8, follow: e.pid }); this.burst(e.x, 1.2, e.z, [1, 0.92, 0.7], 10, 2.4, 0.4, 0.13); Sfx.play('clang', { x: e.x, z: e.z, vol: 0.4 }); } break;
      }
      case 'holyNova': {
        const c = hexToRgb(e.color), heal = e.kind === 'heal'; for (let i = 0; i < 3; i++) this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: e.r * (1 - i * 0.14), color: i === 1 ? [1, 1, 0.95] : c, t: -i * 0.07, dur: 0.55, a: 0.8, solid: true });
        const n = Math.round(26 * Math.max(0.3, this.gfx.particles)); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = e.r * Math.sqrt(Math.random()); this.emit(e.x + Math.cos(a) * u, 0.2, e.z + Math.sin(a) * u, 0, heal ? 1.6 + Math.random() : 2.2 + Math.random() * 1.5, 0, 0.9, heal ? 0.15 : 0.11, i % 3 ? c : [1, 1, 1], 0); }
        this.burst(e.x, 1.6, e.z, c, 16, 3.4, 0.6, 0.16, -1); Sfx.play(heal ? 'heal' : 'ice', { x: e.x, z: e.z, vol: heal ? 0.7 : 0.45 }); Sfx.play('summon', { x: e.x, z: e.z, vol: 0.35 }); break;
      }
      case 'whiteFire': {
        (this.whiteFires || (this.whiteFires = [])).push({ x: e.x, z: e.z, r: e.r, t: 0, dur: e.dur, acc: 0 }); this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: e.r, color: [1, 0.97, 0.86], t: 0, dur: e.dur * 1.15, a: 0.95, solid: true }, { x: e.x, z: e.z, r0: 0.2, r1: e.r * 0.86, color: [1, 0.72, 0.35], t: -0.05, dur: e.dur * 1.2, a: 0.7, solid: true });
        this.burst(e.x, 0.3, e.z, [1, 0.95, 0.8], 24, 5, 0.5, 0.2); Sfx.play('fire', { x: e.x, z: e.z, vol: 0.8 }); Sfx.play('thunder', { x: e.x, z: e.z, vol: 0.4 }); this.shake = Math.max(this.shake, other ? 0.12 : 0.34); break;
      }
      case 'ail': { if (guest && h) { const L = h.ail || (h.ail = {}); L[e.s] = { until: w.t + e.dur, amt: e.amt, dps: 0 }; } const A = AIL[e.s]; if (A) { this.burst(e.x, 1.1, e.z, A[2], 8, 2, 0.4, 0.13); if (!other) this.floaters.push({ x: e.x, y: 2.6, z: e.z, text: $t(A[0]), color: A[1], age: 0, life: 1, size: 13, dx: 0 }); } break; }
      case 'purified': {
        if (guest && h) { h.ail = null; h.rootUntil = 0; if (e.dur > 0) h.pure = w.t + e.dur; if (e.swift > 0) h.swift = { until: w.t + e.st, amt: e.swift }; } if (h) h.pureView = w.t + e.dur;
        this.rings.push({ x: e.x, z: e.z, r0: 0.9, r1: 0.5, color: [0.75, 0.92, 1], t: 0, dur: 0.5, a: 0.8, follow: e.pid }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; this.emit(e.x + Math.cos(a) * 0.5, 0.2, e.z + Math.sin(a) * 0.5, 0, 2.4, 0, 0.7, 0.11, [0.85, 0.97, 1], 0); } break;
      }
      case 'unjam': { const t = w.towers.get(e.id); if (t) this.burst(t.x, 2.2, t.z, [0.8, 0.95, 1], 10, 2, 0.6, 0.13, 1); const v = this.towerViews.get(e.id); if (v) v.jamT = 0; break; }
      default:
    }
    return true;
  },

  /** Her hands (or her back) without the cross. */
  bareHands(P, v, back) {
    const eq = P.equip || {}, D = this.data; v.bare = back ? 'back' : 'hands'; v.drawn = 0;
    this.lib.attachItem(v.model, 'mainHand', back ? D.items[eq.mainHand] || null : null); this.lib.attachItem(v.model, 'offHand', D.items[eq.offHand] || null); this.lib.attachItem(v.model, 'quiver', back ? null : D.items[eq.quiver] || null); v.eqInfo = equipInfo(D, { mainHand: back ? eq.mainHand : null, offHand: eq.offHand });
  },
  /** An arm stretched out towards the cross, until it is there. */
  recallPose(P) { const v = P && this.heroViewFor(P), a = this.data.animations.cross_recall; if (v && a) v.act = { anim: a, t: 0, dur: 0.5, hold: true, recall: true }; },

  /** Every frame. */
  updateHoly(dt) {
    const w = this.world;
    for (const P of w.players.values()) {
      const h = P.hero; if (h.dead) continue; const k = this.gfx.particles;
      if (h.ail) for (const s in h.ail) if (h.ail[s] && h.ail[s].until > w.t && AIL[s] && Math.random() < dt * (s === 'burn' ? 12 : 7) * k) this.emit(h.x + (Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 1.1, h.z + (Math.random() - 0.5) * 0.6, 0, s === 'burn' ? 1.4 : s === 'chill' ? -0.3 : 0.5, 0, 0.5, 0.12, AIL[s][2], s === 'burn' ? 1 : 0);
      if (h.pureView > w.t && Math.random() < dt * 9 * k) { const a = this.time * 3 + Math.random() * 0.5; this.emit(h.x + Math.cos(a) * 0.55, 0.3 + Math.random() * 1.4, h.z + Math.sin(a) * 0.55, 0, 0.6, 0, 0.6, 0.09, [0.85, 0.97, 1], 0); }
    }
    for (const [pid, C] of this.crosses || []) {
      const P = w.players.get(pid), R = P && P.hero.cross; if (!R) { this.crosses.delete(pid); const v = P && this.heroViews.get(pid); if (v && v.bare) { v.bare = null; this.putBack(P, v); } continue; }
      C.t += dt; C.glow = Math.max(0, C.glow - dt * 1.4);
      if (w.remote && R.mode === 'fly') { const dx = P.hero.x - R.x, dz = P.hero.z - R.z, d = Math.hypot(dx, dz), s = (R.speed || 16) * dt; if (d > s + 0.3) { R.x += (dx / d) * s; R.z += (dz / d) * s; } }
      C.x = R.x; C.z = R.z; C.fly = R.mode === 'fly';
      if (C.fly) { C.spin += dt * 15; for (let i = 0; i < 2; i++) this.emit(C.x + (Math.random() - 0.5) * 0.5, 1 + Math.random() * 0.7, C.z + (Math.random() - 0.5) * 0.5, 0, 0.2, 0, 0.5, 0.16, i ? [1, 0.92, 0.68] : [0.86, 0.74, 1], 0); }
      else if (Math.random() < dt * 10 * this.gfx.particles) { const a = Math.random() * TAU, u = Math.random() * 0.5; this.emit(C.x + Math.cos(a) * u, 0.2 + Math.random() * 1.6, C.z + Math.sin(a) * u, 0, 0.9, 0, 0.8, 0.1, [1, 0.93, 0.7], 0); }
    }
    for (const q of this.whiteFires || []) { // flames run outwards with the ring
      q.t += dt; q.acc += dt * 460 * Math.max(0.35, this.gfx.particles); const u = Math.min(1, q.t / q.dur), rr = q.r * u;
      while (q.acc > 1) { q.acc -= 1; if (u >= 1) continue; const a = Math.random() * TAU, d = rr * (0.92 + Math.random() * 0.1), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, white = Math.random() < 0.65; this.emit(x, 0.15, z, Math.cos(a) * 1.4, 2 + Math.random() * 2.2, Math.sin(a) * 1.4, 0.45, white ? 0.24 : 0.18, white ? [1, 0.98, 0.9] : [1, 0.66, 0.24], 1); if (Math.random() < 0.3) this.puff(x, 0.2, z, { vx: Math.cos(a) * 1.2, vz: Math.sin(a) * 1.2, vy: 1.7, r0: 0.24, r1: 0.5, dur: 0.55, c0: [1, 0.98, 0.9], c1: [0.95, 0.72, 0.5], hot0: 0.6, from: 0.3 }); }
    }
    if (this.whiteFires) this.whiteFires = this.whiteFires.filter((q) => q.t < q.dur + 0.1);
  },

  /** The crosses that stand or fly, for the list of everything that is drawn. */
  crossActors(actors) {
    for (const [pid, C] of this.crosses || []) {
      if (!C.model || !this.inView(C.x, C.z, 160)) continue; const m = this._cm || (this._cm = mat4.create()), y = this.gy(C.x, C.z), root = C.model.root, sink = Math.min(1, C.t / 0.08);
      if (C.fly) { const h = this.world.players.get(pid).hero, a = Math.atan2(h.z - C.z, h.x - C.x); mat4.compose(m, C.x, y + 1.35 + (this.gy(h.x, h.z) - y) * 0.5, C.z, 0, -a, -Math.PI / 2 - 0.15 + Math.sin(C.spin) * 0.12, 1, 1, 1); root.rot[1] = C.spin; root.pos[1] = -0.75; } // it flies head first, turning about its long beam
      else { root.rot[1] = 0; root.pos[1] = 0; mat4.compose(m, C.x, y + 0.2 + (1 - sink) * 0.8, C.z, 0.06, -C.face, -0.05, 1, 1, 1); }
      updateWorld(root, m); const g = C.glow * 0.22; actors.push({ root, flash: g > 0.01 ? [g, g * 0.9, g * 0.55] : null, glow: 0 });
    }
  },
  /** The ground it guards: a faint circle of light. */
  drawSanctuary(m) {
    for (const C of (this.crosses || new Map()).values()) {
      if (C.fly || !this.inView(C.x, C.z, 300)) continue; const k = Math.min(1, C.t * 3), rr = C.r * k; mat4.compose(m, C.x, 0.13, C.z, 0, this.time * 0.2, 0, rr, 1, rr); this.r.draw(this.disc, m, [1, 0.9, 0.6], { glow: 1, alpha: 0.05 + 0.07 * C.glow }); this.r.draw(this.thinRing, m, [1, 0.92, 0.66], { glow: 1, alpha: 0.35 + 0.3 * C.glow, solidBlend: true });
    }
  },
};
