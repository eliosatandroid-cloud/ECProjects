/* v49: how the Nun's holy powers look: the cross that stands in the ground and flies home, novas of light, the ring of white fire, and ailments on heroes.
 * Methods added to the Scene (js/render.js). The rules are in js/holy.js. */
import { hexToRgb, mat4 } from './gl/math.js';
import { equipInfo } from './gl/anim.js';
import { updateWorld } from './gl/model.js';
import * as Sfx from './sfx.js';
import { $t, $n } from './lang.js';

const TAU = Math.PI * 2;
const AIL = { burn: [$n('Burning'), '#ff9a4a', [1, 0.55, 0.15]], poison: [$n('Poisoned'), '#9be564', [0.5, 1, 0.3]], chill: [$n('Chilled'), '#a9dcff', [0.75, 0.93, 1]], shock: [$n('Shocked'), '#fff08a', [1, 1, 0.6]], weak: [$n('Weakened'), '#d9b8ff', [0.8, 0.6, 1]] };
const WARD = [0.24, 0.2, 0.08]; // the glow of the small crosses round a Sanctuary
const EFFECTS = new Set(['crossPlant', 'crossPulse', 'crossFly', 'crossHome', 'crossStep', 'crossLand', 'holyNova', 'whiteFire', 'ail', 'purified', 'unjam']);

export const holyFxMethods = {
  /** v50: moving air. kind 'breath': wisps that stream outwards and thin out; 'whirl': air that winds up round a spot. r0, r1: its size from .. to; bowl: how high the outside is lifted; wait: seconds until it starts. */
  gust(kind, x, z, o) { const L = this.gusts || (this.gusts = []); if (L.length < 40) L.push({ kind, x, z, y: 0.12, r0: 0.4, r1: 4, dur: 0.9, bowl: 0.1, a: 0.8, color: [1, 1, 1], inner: 0.05, speed: 1, glow: 0.3, seed: Math.random() * 90, ...o, t: -(o.wait || 0) }); },
  /** Air that rushes out from a spot, in layers: along the ground, knee high, and a lighter one above; feathers of light fly along. */
  breathe(x, z, r, color, dur = 0.9, k = 1, pale = [1, 1, 1]) {
    this.gust('breath', x, z, { r1: r * 1.12, dur, color, a: 0.95 * k }); this.gust('breath', x, z, { r1: r * 1.02, dur: dur * 1.05, y: 0.3, bowl: 0.55, color: pale, a: 0.6 * k, wait: 0.06 }); if (this.gfx.particles > 0.6) this.gust('breath', x, z, { r1: r * 0.84, dur: dur * 1.1, y: 0.55, bowl: 1.1, color, a: 0.42 * k, wait: 0.12 });
    const n = Math.round(r * 5 * Math.max(0.3, this.gfx.particles)); for (let i = 0; i < n; i++) { const b = Math.random() * TAU, c = Math.cos(b), q = Math.sin(b), sp = (r / dur) * (0.55 + Math.random() * 0.5), d = 0.3 + Math.random() * r * 0.25; this.emit(x + c * d, 0.25 + Math.random() * 0.7, z + q * d, c * sp - q * sp * 0.35, 0.5 + Math.random() * 1.1, q * sp + c * sp * 0.35, dur * (0.55 + Math.random() * 0.4), 0.07 + Math.random() * 0.07, i % 3 ? pale : color, -0.4); }
  },
  /** Air that winds up round someone or something. */
  whirl(x, z, r, color, dur = 0.7, k = 1, o = {}) { this.gust('whirl', x, z, { r0: r * 0.55, r1: r, dur, bowl: 1.9 / Math.max(0.4, r), inner: 0.45, color, a: 0.55 * k, speed: 1.6, ...o }); this.gust('whirl', x, z, { r0: r * 0.4, r1: r * 0.78, dur: dur * 1.1, y: 0.7, bowl: 1.8 / Math.max(0.4, r), inner: 0.5, color: [1, 1, 1], a: 0.34 * k, speed: 1.9, wait: 0.05, ...o }); },
  drawGusts(m) {
    const L = this.gusts, r = this.r, dt = this.dt || 0.016; let n = 0;
    for (const q of L || []) {
      q.t += dt; if (q.t <= 0) continue; const k = Math.min(1, q.t / q.dur), e = 1 - (1 - k) * (1 - k), R = q.r0 + (q.r1 - q.r0) * e; if (q.pid !== undefined) { const h = this.heroOf(q.pid); if (h) { q.x = h.x; q.z = h.z; } }
      if (!this.inView(q.x, q.z, 260)) continue; const br = q.kind === 'breath', fade = Math.min(1, k * 7) * (1 - k * k) * (br ? 1 : 1 - k * 0.4);
      mat4.compose(m, q.x, q.y, q.z, 0, 0, 0, R, 1, R); r.drawVeil(m, { kind: br ? 3 : 2, half: 0, bowl: q.bowl, inner: q.inner, t: q.t * q.speed + (br ? 0 : q.seed), color: q.color, a: q.a * fade, glow: q.glow, x: br ? [k * k * 0.75 - 0.2, q.seed] : [0, q.seed] }); n++;
    }
    for (const C of (this.crosses || new Map()).values()) { // round a cross that stands: air winds up along the beam, and a slow wind goes round the ground it guards
      if (C.fly || !this.inView(C.x, C.z, 300)) continue; const k = Math.min(1, C.t * 2), t = this.time, g = 0.55 + 0.45 * C.glow, T = (kind, y, R, bowl, inner, sp, col, a, x0) => { mat4.compose(m, C.x, y, C.z, 0, 0, 0, R, 1, R); r.drawVeil(m, { kind, half: 0, bowl, inner, t: (t * sp) % 97, color: col, a: a * k, glow: 0.25, x: [x0, 3] }); n++; };
      T(2, 0.15, 0.95, 1.7, 0.4, 0.75, [1, 0.94, 0.74], 0.42 * g, 0); T(2, 0.12, C.r, 0.16, 0.74, 0.16, [1, 0.96, 0.82], 0.5 * g, 0); if (this.gfx.particles > 0.6) T(3, 0.1, C.r * 1.02, 0.06, 0.05, 0.34, [1, 0.95, 0.8], 0.24, 0);
    }
    if (n) r.useMain(); if (L && L.length) this.gusts = L.filter((q) => q.t < q.dur);
  },

  /** One of these events? Shows it and says so. On a guest's screen they also keep its picture of the world right. */
  holyEvent(e, other) {
    if (!EFFECTS.has(e.k)) return false; const w = this.world, P = e.pid && w.players.get(e.pid), h = P && P.hero, guest = w.remote;
    switch (e.k) {
      case 'crossPlant': {
        if (guest && h) { h.cross = { mode: 'up', x: e.x, z: e.z, slot: e.slot, busy: 0 }; w.armed(P, false, e.slot); h.drawnUntil = 0; }
        const it = this.data.items[e.item], v = this.heroViewFor(P); (this.crosses || (this.crosses = new Map())).set(e.pid, { x: e.x, z: e.z, face: e.face, r: e.r, model: it ? this.lib.build(it.model) : null, t: 0, fly: false, spin: 0, glow: 1 });
        this.dressHands(P, v); const c = [1, 0.9, 0.6];
        this.breathe(e.x, e.z, 2.6, c, 0.6); this.burst(e.x, 0.3, e.z, [0.8, 0.72, 0.55], 16, 4.5, 0.55, 0.2); this.cloud(e.x, 0.15, e.z, 4, 0.4, { speed: 2.6, r0: 0.1, r1: 0.24, dur: 0.8, c0: [1, 0.97, 0.88], c1: [0.85, 0.8, 0.75], from: 0.25 });
        Sfx.play('thunder', { x: e.x, z: e.z, vol: 0.45 }); Sfx.play('thud', { x: e.x, z: e.z, vol: 0.9 }); this.shake = Math.max(this.shake, other ? 0.12 : 0.36); break;
      }
      case 'crossPulse': {
        const C = this.crosses && this.crosses.get(e.pid); if (C) { C.glow = 1; C.r = e.r; } const c = hexToRgb(e.color || '#ffe9a8');
        this.breathe(e.x, e.z, e.r, c, 0.95, 0.9, [0.97, 0.95, 1]); this.whirl(e.x, e.z, 1.1, c, 0.8, 0.8);
        const n = Math.round(10 * Math.max(0.3, this.gfx.particles)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.random() * 0.3, u = e.r * (0.35 + Math.random() * 0.6); this.emit(e.x + Math.cos(a) * u, 0.15, e.z + Math.sin(a) * u, 0, 1.3 + Math.random(), 0, 0.8, 0.12, c, 0); }
        Sfx.play('heal', { x: e.x, z: e.z, vol: 0.28 }); break;
      }
      case 'crossFly': { if (guest && h && h.cross) { h.cross.mode = 'fly'; h.cross.speed = e.speed; } const C = this.crosses && this.crosses.get(e.pid); if (C) C.fly = true; this.recallPose(P); Sfx.play('summon', { x: e.x, z: e.z, vol: 0.5 }); this.burst(e.x, 1, e.z, [1, 0.92, 0.7], 14, 3, 0.5, 0.15); break; }
      case 'crossStep': { // v78: she goes up in a pillar of holy light ...
        if (guest && h && h.cross) h.cross.mode = 'fly'; const v = this.heroViewFor(P), g = [1, 0.93, 0.68], k = Math.max(0.35, this.gfx.particles); if (v) { v.gone = this.time + e.dur + 0.6; v.goneFrom = this.time + 0.1; } this.holyPillar(e.x, e.z, k, 1);
        this.rings.push({ x: e.x, z: e.z, r0: 1.5, r1: 0.2, color: g, t: 0, dur: 0.3, a: 1 }); const C = this.crosses && this.crosses.get(e.pid); if (C) C.glow = 1; this.breathe(e.tx, e.tz, 2.4, g, 0.5, 0.8, [1, 1, 1]); this.whirl(e.tx, e.tz, 1.3, g, 0.7, 1.2);
        Sfx.play('summon', { x: e.x, z: e.z, vol: 0.6 }); Sfx.play('heal', { x: e.x, z: e.z, vol: 0.4 }); if (this.lights.on) this.lights.flash(e.x, e.z, 6, g, 1.2, 0.4); break;
      }
      case 'crossLand': { // ... and comes down out of it beside the cross, which is hers again
        if (guest && h) { h.cross = null; w.armed(P, true, e.slot); h.catchUntil = w.t + e.time; h.x = e.x; h.z = e.z; h.face = e.face; h.jump = true; } if (this.crosses) this.crosses.delete(e.pid); const v = this.heroViewFor(P), a = this.data.animations.cross_land, g = [1, 0.93, 0.68], k = Math.max(0.35, this.gfx.particles);
        if (v) { v.gone = 0; v.x = e.x; v.z = e.z; v.face = e.face; this.dressHands(P, v); if (a && !P.hero.dead) { v.act = { anim: a, t: 0, dur: e.time + 0.1, chain: true }; if (e.back) this.drawBack(P, v, this.data.skills[P.moveSkill], e.time * 0.9); } } this.holyPillar(e.x, e.z, k, -1); if (this.lights.on) this.lights.flash(e.x, e.z, 8, g, 1.5, 0.6);
        const at = this.time + e.fall; (this.landings || (this.landings = [])).push({ at, x: e.x, z: e.z, r: e.r, other }); Sfx.play('dash', { x: e.x, z: e.z, vol: 0.4 }); break;
      }
      case 'crossHome': {
        if (guest && h) { h.cross = null; w.armed(P, true, e.slot); h.catchUntil = e.lost ? 0 : w.t + (e.time || 0); } if (this.crosses) this.crosses.delete(e.pid); const v = this.heroViewFor(P); if (v) { v.gone = 0; this.dressHands(P, v); if (v.act && v.act.recall) v.act = null; const F = !e.lost && !P.hero.dead && e.fling, a = this.data.animations[F ? (e.back ? 'cross_fling_back' : 'cross_fling') : e.back ? 'cross_shoulder' : 'cross_catch']; if (a && !e.lost && !P.hero.dead) v.act = { anim: a, t: 0, dur: (e.time || a.duration) + 0.12, chain: true }; if (F) { if (e.back) this.drawBack(P, v, this.data.skills[P.moveSkill], ((e.time || 1.5) + 0.12) * 0.74); v.fling = { from: this.time + F.at, until: this.time + F.at + F.spin, r: F.r, far: F.far, face: e.face || 0, other }; } } // v51: its weight throws her back a little
        if (!e.lost) this.catchBoom(e, other); break;
      }
      case 'holyNova': {
        const c = hexToRgb(e.color), heal = e.kind === 'heal'; this.breathe(e.x, e.z, e.r, c, heal ? 1.1 : 0.9, 1, heal ? [1, 1, 0.92] : [0.94, 0.99, 1]); this.whirl(e.x, e.z, 1.5, c, heal ? 1 : 0.8);
        const n = Math.round(26 * Math.max(0.3, this.gfx.particles)); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = e.r * Math.sqrt(Math.random()); this.emit(e.x + Math.cos(a) * u, 0.2, e.z + Math.sin(a) * u, 0, heal ? 1.6 + Math.random() : 2.2 + Math.random() * 1.5, 0, 0.9, heal ? 0.15 : 0.11, i % 3 ? c : [1, 1, 1], 0); }
        this.burst(e.x, 1.6, e.z, c, 16, 3.4, 0.6, 0.16, -1); Sfx.play(heal ? 'heal' : 'ice', { x: e.x, z: e.z, vol: heal ? 0.7 : 0.45 }); Sfx.play('summon', { x: e.x, z: e.z, vol: 0.35 }); break;
      }
      case 'whiteFire': {
        (this.whiteFires || (this.whiteFires = [])).push({ x: e.x, z: e.z, r: e.r, t: 0, dur: e.dur, acc: 0 }); this.breathe(e.x, e.z, e.r, [1, 0.8, 0.46], e.dur * 1.9, 1, [1, 0.98, 0.9]); this.gust('breath', e.x, e.z, { r1: e.r * 1.1, dur: e.dur * 1.7, y: 0.2, bowl: 0.8, color: [1, 0.96, 0.84], a: 0.9, speed: 1.6 }); this.whirl(e.x, e.z, 1.2, [1, 0.9, 0.66], 0.6);
        this.burst(e.x, 0.3, e.z, [1, 0.95, 0.8], 24, 5, 0.5, 0.2); Sfx.play('fire', { x: e.x, z: e.z, vol: 0.8 }); Sfx.play('thunder', { x: e.x, z: e.z, vol: 0.4 }); this.shake = Math.max(this.shake, other ? 0.12 : 0.34); break;
      }
      case 'ail': { if (guest && h) { const L = h.ail || (h.ail = {}); L[e.s] = { until: w.t + e.dur, amt: e.amt, dps: 0 }; } const A = AIL[e.s]; if (A) { this.burst(e.x, 1.1, e.z, A[2], 8, 2, 0.4, 0.13); if (!other) this.floaters.push({ x: e.x, y: 2.6, z: e.z, text: $t(A[0]), color: A[1], age: 0, life: 1, size: 13, dx: 0 }); } break; }
      case 'purified': {
        if (guest && h) { h.ail = null; h.rootUntil = 0; if (e.dur > 0) h.pure = w.t + e.dur; if (e.swift > 0) h.swift = { until: w.t + e.st, amt: e.swift }; } if (h) h.pureView = w.t + e.dur;
        this.whirl(e.x, e.z, 0.95, [0.78, 0.93, 1], 0.9, 1.1, { pid: e.pid }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; this.emit(e.x + Math.cos(a) * 0.5, 0.2, e.z + Math.sin(a) * 0.5, 0, 2.4, 0, 0.7, 0.11, [0.85, 0.97, 1], 0); } break;
      }
      case 'unjam': { const t = w.towers.get(e.id); if (t) this.burst(t.x, 2.2, t.z, [0.8, 0.95, 1], 10, 2, 0.6, 0.13, 1); const v = this.towerViews.get(e.id); if (v) v.jamT = 0; break; }
      default:
    }
    return true;
  },

  /** v78: a pillar of light with sparks that rise (up: 1) or fall (-1) in it. */
  holyPillar(x, z, k, up) {
    const g = [1, 0.93, 0.68], white = [1, 1, 1]; for (const [r, d, a] of [[0.9, 0.55, 0.95], [1.5, 0.75, 0.55]]) this.gust('whirl', x, z, { r0: r, r1: r * 0.8, dur: d, y: 0.1, bowl: 2.6, inner: 0.25, color: a > 0.9 ? white : g, a, speed: 2.2, glow: 0.6 });
    const n = Math.round(70 * k); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = Math.sqrt(Math.random()) * 0.85, y = Math.random() * 3.4; this.emit(x + Math.cos(a) * u, y, z + Math.sin(a) * u, (Math.random() - 0.5) * 0.7, up * (1.8 + Math.random() * 3.4), (Math.random() - 0.5) * 0.7, 0.4 + Math.random() * 0.45, 0.09 + Math.random() * 0.1, i % 3 ? g : white, 0); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + Math.random(), dx = Math.cos(a) * 0.62, dz = Math.sin(a) * 0.62; this.zaps.push({ segs: [[x + dx, 0.1, z + dz, x + dx * 0.9, 4.6, z + dz * 0.9]], color: i & 1 ? g : white, t: -i * 0.03, dur: 0.26, w: 0.4 }); }
  },
  /** v78: the moment her feet and the cross touch the ground. */
  updateLandings() {
    const L = this.landings; if (!L || !L.length) return; for (const q of L) {
      if (this.time < q.at) continue; q.done = true; const { x, z, r } = q, g = [1, 0.9, 0.6], heal = [0.62, 1, 0.7], white = [1, 1, 1], k = Math.max(0.35, this.gfx.particles);
      this.breathe(x, z, r, g, 0.9, 1, white); this.rings.push({ x, z, r0: 0.4, r1: r, color: g, t: 0, dur: 0.38, a: 1, solid: true }, { x, z, r0: 0.3, r1: r * 1.15, color: [0.86, 0.72, 0.5], t: -0.07, dur: 0.5, a: 0.8 }, { x, z, r0: 0.3, r1: r, color: heal, t: -0.12, dur: 0.6, a: 0.8 });
      this.burst(x, 0.2, z, [0.62, 0.52, 0.4], Math.round(30 * k), 6.5, 0.6, 0.2); this.cloud(x, 0.12, z, 6, 0.6, { speed: 3.6, r0: 0.1, r1: 0.32, dur: 0.8, c0: [1, 0.97, 0.88], c1: [0.8, 0.74, 0.66], from: 0.22 }); if (this.fx.on) this.fx.event({ k: 'slam', x, z, r });
      const n = Math.round(40 * k); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = r * Math.sqrt(Math.random()); this.emit(x + Math.cos(a) * u, 0.15, z + Math.sin(a) * u, 0, 1.2 + Math.random() * 1.4, 0, 0.9, 0.13, i % 3 ? heal : g, 0); }
      this.shake = Math.max(this.shake, q.other ? 0.12 : 0.34); Sfx.play('thud', { x, z, vol: 0.9 }); Sfx.play('thunder', { x, z, vol: 0.4 }); Sfx.play('heal', { x, z, vol: 0.6 });
    } this.landings = L.filter((q) => !q.done);
  },

  /** v53: the heavy cross is caught: the air it drove along bursts past her. Only for the eye. */
  catchBoom(e, other) {
    const x = e.x, z = e.z, f = (e.face || 0) + Math.PI, c = Math.cos(f), s = Math.sin(f), gold = [1, 0.94, 0.76], white = [1, 1, 1], k = Math.max(0.35, this.gfx.particles); // (f: the way the cross was flying)
    for (const [r, wait, a] of [[2.6, 0, 0.9], [4.4, 0.05, 0.65], [5.6, 0.13, 0.35]]) this.rings.push({ x, z, r0: 0.4, r1: r, color: wait ? gold : white, t: -wait, dur: 0.42, a }); // the bang
    this.gust('breath', x, z, { r1: 5.2, dur: 0.6, color: white, a: 1, speed: 1.7, glow: 0.4 }); this.gust('breath', x, z, { r1: 4.4, dur: 0.75, y: 0.4, bowl: 0.8, color: gold, a: 0.8, speed: 1.5, wait: 0.04 });
    for (let i = 1; i <= 3; i++) this.gust('breath', x + c * i * 1.3, z + s * i * 1.3, { r0: 0.3, r1: 2.5 - i * 0.45, dur: 0.5, y: 0.75, bowl: 0.6, color: i & 1 ? white : gold, a: 0.75 - i * 0.12, speed: 1.6, wait: i * 0.055 }); // the rest of it rushes on behind her
    this.whirl(x, z, 1.35, gold, 0.95, 1, { pid: e.pid });
    const n = Math.round(34 * k); for (let i = 0; i < n; i++) { const a = f + (Math.random() - 0.5) * (i % 3 ? 1.3 : 6.28), v = 5 + Math.random() * 8, q = Math.cos(a), p = Math.sin(a); this.emit(x + q * 0.4, 0.5 + Math.random() * 1.1, z + p * 0.4, q * v, 0.3 + Math.random(), p * v, 0.28 + Math.random() * 0.3, 0.08 + Math.random() * 0.08, i % 2 ? white : gold, 0); }
    this.cloud(x, 0.12, z, 6, 0.5, { speed: 4, r0: 0.1, r1: 0.28, dur: 0.8, c0: [1, 0.97, 0.88], c1: [0.85, 0.8, 0.75], from: 0.22 }); this.shake = Math.max(this.shake, other ? 0.1 : 0.3);
    Sfx.play('clang', { x, z, vol: 0.5 }); Sfx.play('thunder', { x, z, vol: 0.32 }); Sfx.play('dash', { x, z, vol: 0.6 });
  },

  /** v61: Wheel of Judgement: the cross goes round with her: a ring of torn air, stones out of the ground, light behind the head of the cross. */
  updateFlings(dt) {
    this.updateLandings();
    for (const [pid, v] of this.heroViews) {
      const F = v.fling; if (!F || this.time < F.from) continue; const h = this.heroOf(pid); if (!h || h.dead) { v.fling = null; continue; }
      const k = Math.max(0.35, this.gfx.particles), x = h.x, z = h.z, gold = [1, 0.92, 0.66], white = [1, 1, 1], stone = [0.62, 0.52, 0.4], big = 1 + F.far * 0.6, vol = F.other ? 0.5 : 1;
      if (!F.on) {
        F.on = true; F.n = 0; this.gust('whirl', x, z, { r0: F.r * 0.55, r1: F.r * 1.08, dur: F.until - F.from + 0.25, y: 0.7, bowl: 0.12, inner: 0.35, color: gold, a: 0.75 * big, speed: 2.6 }); this.gust('whirl', x, z, { r0: F.r * 0.4, r1: F.r, dur: F.until - F.from + 0.2, y: 0.12, bowl: 0.05, inner: 0.3, color: [0.86, 0.76, 0.6], a: 0.6 * big, speed: 1.9 });
        Sfx.play('swing_heavy', { x, z, vol: 0.9 * vol }); Sfx.play('dash', { x, z, vol: 0.5 * vol });
      }
      const u = Math.min(1, (this.time - F.from) / (F.until - F.from)), a = F.face - TAU * u * u * (3 - 2 * u), c = Math.cos(a), s = Math.sin(a), sp = 7 * u * (1 - u) * 4; // (the head of the cross, and how fast it goes)
      for (let i = 0; i < 90 * dt * k * big + 0.5; i++) { const d = F.r * (0.62 + Math.random() * 0.36), g = Math.random() * 0.3; this.emit(x + Math.cos(a + g) * d, 0.7 + Math.random() * 0.8, z + Math.sin(a + g) * d, s * sp + c * 1.5, Math.random() * 0.8, -c * sp + s * 1.5, 0.22 + Math.random() * 0.2, 0.11 + Math.random() * 0.09, i % 3 ? gold : white, 0); }
      while (F.n < 8 && u >= (F.n + 0.5) / 8) { // stones jump where it passes
        F.n++; const d = F.r * 0.85, px = x + c * d, pz = z + s * d; this.burst(px, 0.15, pz, stone, Math.round(6 * k * big), 4.2 * big, 0.5, 0.16); this.waves.push({ x, z, face: a, r: F.r + 0.2, arc: 1.1, dur: 0.34, t: 0, seed: F.n * 5, color: F.n & 1 ? [1, 0.86, 0.5] : [0.9, 0.72, 0.46] }); if (F.n % 2) this.puff(px, 0.12, pz, { vx: c * 1.5, vz: s * 1.5, vy: 0.5, r0: 0.1, r1: 0.32 * big, dur: 0.6, c0: [0.94, 0.88, 0.76], c1: [0.68, 0.6, 0.48], from: 0.2 }); this.shake = Math.max(this.shake, F.other ? 0.04 : 0.1 * big);
      }
      if (u >= 1) { v.fling = null; this.rings.push({ x, z, r0: 0.6, r1: F.r * 1.1, color: gold, t: 0, dur: 0.35, a: 0.8 }); Sfx.play('thud', { x, z, vol: 0.8 * vol }); Sfx.play('thunder', { x, z, vol: 0.25 * vol * big }); }
    }
  },

  /** v52: a blow with a great cross lands. "chop": into the ground in front of her; else a wide swing that drives the air before it. */
  heavyLands(e, other) {
    const c = Math.cos(e.face), s = Math.sin(e.face), col = hexToRgb(e.color || '#ffe9b0'), k = Math.max(0.35, this.gfx.particles);
    if (e.heavy === 'chop') {
      const x = e.x + c * e.range * 0.72, z = e.z + s * e.range * 0.72; this.burst(x, 0.25, z, [0.62, 0.54, 0.4], Math.round(16 * k), 4.2, 0.5, 0.19); this.burst(x, 0.4, z, col, Math.round(9 * k), 3.4, 0.4, 0.15); this.gust('breath', x, z, { r1: 1.9, dur: 0.5, color: col, a: 0.8 });
      this.cloud(x, 0.12, z, 3, 0.3, { speed: 2.2, r0: 0.09, r1: 0.2, dur: 0.6, c0: [0.95, 0.9, 0.8], c1: [0.78, 0.72, 0.62], from: 0.2 }); this.shake = Math.max(this.shake, other ? 0.05 : 0.17);
    } else {
      const n = Math.round(16 * k), half = ((e.arc || 150) * Math.PI) / 360; for (let i = 0; i < n; i++) { const a = e.face + half * (1 - (2 * i) / Math.max(1, n - 1)), d = e.range * (0.75 + Math.random() * 0.3), q = Math.cos(a), p = Math.sin(a); this.emit(e.x + q * d, 0.7 + Math.random() * 0.4, e.z + p * d, p * 3.4 + q, 0.5, -q * 3.4 + p, 0.32 + Math.random() * 0.15, 0.12, i % 3 ? col : [1, 1, 1], 0); }
      this.shake = Math.max(this.shake, other ? 0.03 : 0.08);
    }
    Sfx.play(e.sound || 'thud', { x: e.x, z: e.z, vol: (e.heavy === 'chop' ? 0.85 : 0.6) * (other ? 0.6 : 1) });
  },

  /** What the hero holds now, with one or two weapons out, or all of them home again (P.equip knows). */
  dressHands(P, v) {
    const eq = P.equip || {}, D = this.data; v.drawn = 0; for (const k of ['mainHand', 'offHand', 'quiver']) this.lib.attachItem(v.model, k, D.items[eq[k]] || null);
    v.eqInfo = equipInfo(D, P.out ? { mainHand: eq.mainHand || null, offHand: eq.offHand } : eq);
  },
  /** An arm stretched out towards the cross, until it is there. */
  recallPose(P) { const v = P && this.heroViewFor(P), a = this.data.animations.cross_recall; if (v && a) v.act = { anim: a, t: 0, dur: 0.5, hold: true, recall: true }; },

  /** Every frame. */
  updateHoly(dt) {
    const w = this.world; this.updateFlings(dt);
    for (const P of w.players.values()) {
      const h = P.hero; if (h.dead) continue; const k = this.gfx.particles;
      if (h.ail) for (const s in h.ail) if (h.ail[s] && h.ail[s].until > w.t && AIL[s] && Math.random() < dt * (s === 'burn' ? 12 : 7) * k) this.emit(h.x + (Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 1.1, h.z + (Math.random() - 0.5) * 0.6, 0, s === 'burn' ? 1.4 : s === 'chill' ? -0.3 : 0.5, 0, 0.5, 0.12, AIL[s][2], s === 'burn' ? 1 : 0);
      if (h.pureView > w.t && Math.random() < dt * 9 * k) { const a = this.time * 3 + Math.random() * 0.5; this.emit(h.x + Math.cos(a) * 0.55, 0.3 + Math.random() * 1.4, h.z + Math.sin(a) * 0.55, 0, 0.6, 0, 0.6, 0.09, [0.85, 0.97, 1], 0); }
    }
    for (const [pid, C] of this.crosses || []) {
      const P = w.players.get(pid), R = P && P.hero.cross; if (!R) { this.crosses.delete(pid); const v = P && this.heroViews.get(pid); if (v) this.dressHands(P, v); continue; }
      C.t += dt; C.glow = Math.max(0, C.glow - dt * 1.4);
      if (w.remote && R.mode === 'fly') { const dx = P.hero.x - R.x, dz = P.hero.z - R.z, d = Math.hypot(dx, dz), s = (R.speed || 16) * dt; if (d > s + 0.3) { R.x += (dx / d) * s; R.z += (dz / d) * s; } }
      C.x = R.x; C.z = R.z; C.fly = R.mode === 'fly';
      if (C.fly) { C.spin += dt * 15; for (let i = 0; i < 2; i++) this.emit(C.x + (Math.random() - 0.5) * 0.5, 1 + Math.random() * 0.7, C.z + (Math.random() - 0.5) * 0.5, 0, 0.2, 0, 0.5, 0.16, i ? [1, 0.92, 0.68] : [0.86, 0.74, 1], 0); }
      else if (C.r && Math.random() < dt * 9 * this.gfx.particles) { const a = this.time * 0.55 + (Math.random() < 0.5 ? Math.PI : 0); this.emit(C.x + Math.cos(a) * C.r, 0.4 + Math.random() * 0.8, C.z + Math.sin(a) * C.r, 0, 0.25, 0, 0.9, 0.08, [1, 0.94, 0.72], 0); } // (light that the small crosses leave behind)
      if (!C.fly && Math.random() < dt * 10 * this.gfx.particles) { const a = Math.random() * TAU, u = Math.random() * 0.5; this.emit(C.x + Math.cos(a) * u, 0.2 + Math.random() * 1.6, C.z + Math.sin(a) * u, 0, 0.9, 0, 0.8, 0.1, [1, 0.93, 0.7], 0); }
    }
    for (const q of this.whiteFires || []) { // flames run outwards with the ring
      q.t += dt; q.acc += dt * 340 * Math.max(0.35, this.gfx.particles); const u = Math.min(1, q.t / q.dur), rr = q.r * u;
      while (q.acc > 1) { q.acc -= 1; if (u >= 1) continue; const a = Math.random() * TAU, d = rr * (0.92 + Math.random() * 0.1), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, white = Math.random() < 0.45; this.emit(x, 0.15, z, Math.cos(a) * 1.4, 2.2 + Math.random() * 3, Math.sin(a) * 1.4, 0.5, white ? 0.19 : 0.23, white ? [1, 0.98, 0.9] : [1, 0.62, 0.2], 1); if (Math.random() < 0.05) this.puff(x, 0.2, z, { vx: Math.cos(a) * 1.6, vz: Math.sin(a) * 1.6, vy: 2.4, r0: 0.1, r1: 0.2, dur: 0.4, c0: [1, 0.99, 0.93], c1: [1, 0.84, 0.55], hot0: 0.8, from: 0.15 }); }
    }
    if (this.whiteFires) this.whiteFires = this.whiteFires.filter((q) => q.t < q.dur + 0.1);
  },

  /** The crosses that stand or fly, for the list of everything that is drawn. */
  crossActors(actors) {
    for (const [pid, C] of this.crosses || []) {
      if (!C.model || !this.inView(C.x, C.z, 160)) continue; const m = this._cm || (this._cm = mat4.create()), y = this.gy(C.x, C.z), root = C.model.root, sink = Math.min(1, C.t / 0.08);
      const W = this.data.models.holy_ward && (C.ward || (C.ward = [this.lib.build('holy_ward'), this.lib.build('holy_ward')])); C.wardK = Math.max(0, Math.min(1, (C.wardK || 0) + (C.fly ? -0.06 : 0.03)));
      if (W && C.wardK > 0) for (let i = 0; i < 2; i++) { // v51: two see-through crosses walk round the edge of the ground it guards, each turning about itself
        const a = this.time * 0.55 + i * Math.PI, x = C.x + Math.cos(a) * C.r, z = C.z + Math.sin(a) * C.r, k = C.wardK * (2 - C.wardK), w = W[i].root; mat4.compose(m, x, this.gy(x, z) + 0.84 + Math.sin(this.time * 1.7 + i * 2) * 0.09, z, 0, this.time * 1.5 + i, 0, k, k, k); updateWorld(w, m);
        actors.push({ root: w, flash: WARD, glow: 0, ghost: true, blob: 0.01, x, z });
      }
      if (C.fly) { const h = this.world.players.get(pid).hero, a = Math.atan2(h.z - C.z, h.x - C.x); mat4.compose(m, C.x, y + 1.35 + (this.gy(h.x, h.z) - y) * 0.5, C.z, 0, -a, -Math.PI / 2 - 0.15 + Math.sin(C.spin) * 0.12, 1, 1, 1); root.rot[1] = C.spin; root.pos[1] = -0.75; } // it flies head first, turning about its long beam
      else { root.rot[1] = 0; root.pos[1] = 0; mat4.compose(m, C.x, y + 0.2 + (1 - sink) * 0.8, C.z, 0.06, -C.face, -0.05, 1, 1, 1); }
      updateWorld(root, m); this.modelSmoke(C.model, this.dt || 0); const g = C.glow * 0.22; actors.push({ root, flash: g > 0.01 ? [g, g * 0.9, g * 0.55] : null, glow: 0 });
    }
  },
};
