/* v54: how the mercenaries' skills look: volleys, arrows of fire, ice and venom, hail, a rolling boulder, songs, blessings and healing.
 * Methods added to the Scene (js/render.js). Only for the eye: the rules are in js/world.js (mercSkills), which reports each one as "mercFx". */
import { hexToRgb } from './gl/math.js';
import * as Sfx from './sfx.js';

const TAU = Math.PI * 2, R = Math.random, WHITE = [1, 1, 1];
/** Every song has a colour, and something that rises (or falls) round everyone who hears it. */
const SONGS = { might: ['#ffb070', 'spark'], flames: ['#ff7a3a', 'ember'], frost: ['#9fe3ff', 'snow'], storms: ['#ffe866', 'spit'], rest: ['#7dffb0', 'float'] };
/** What flying things leave behind: [colour, second colour, how many a second, size, seconds, gravity]. */
const TRAILS = {
  proj_frost_arrow: [[0.66, 0.9, 1], WHITE, 55, 0.12, 0.5, -1.2], proj_venom_arrow: [[0.55, 0.95, 0.25], [0.8, 1, 0.5], 45, 0.12, 0.45, -4.5], proj_fire_arrow: [[1, 0.55, 0.16], [1, 0.86, 0.4], 60, 0.13, 0.4, 1.5],
  proj_ice_lance: [[0.62, 0.88, 1], WHITE, 90, 0.17, 0.5, -0.8],
  proj_holy_bolt: [[1, 0.86, 0.45], [1, 0.98, 0.85], 42, 0.11, 0.45, 0.4], proj_boulder: [[0.55, 0.47, 0.36], [0.72, 0.64, 0.5], 34, 0.13, 0.5, -7],
};

export const mercFxMethods = {
  /** The colours of what a Bard is singing now. */
  songColors(m) { return String(m.singing || '').split(',').map((k) => SONGS[k] && SONGS[k][0]).filter(Boolean); },

  /** A mercenary used a skill. e: { id, s: the skill, emp: its stronger form, x, z, tx, tz, face, r, dur, to: [[x, z, pid]] }. */
  mercFx(e, other) {
    if (!this.inView(e.x, e.z, 420) && !this.inView(e.tx ?? e.x, e.tz ?? e.z, 420)) return;
    const k = Math.max(0.35, this.gfx.particles), c = Math.cos(e.face || 0), s = Math.sin(e.face || 0), hx = e.x + c * 0.7, hz = e.z + s * 0.7, big = e.emp ? 1.35 : 1, vol = other ? 0.6 : 1;
    const muzzle = (col, n = 9) => { for (let i = 0; i < n * k; i++) { const a = (e.face || 0) + (R() - 0.5) * 1.1, v = 2 + R() * 4.5; this.emit(hx, 1.15, hz, Math.cos(a) * v, 0.6 + R(), Math.sin(a) * v, 0.18 + R() * 0.2, 0.09 + R() * 0.07, i % 3 ? col : WHITE, 0); } };
    switch (e.s) {
      case 'rain': { // the volley goes up, and comes down much thicker than it hurts
        const n = Math.round((e.emp ? 12 : 7) * k), col = [0.95, 0.9, 0.78];
        for (let i = 0; i < n; i++) this.falls.push({ x: hx, z: hz, tx: hx + (e.tx - hx) * 0.45 + (R() - 0.5) * 1.6, tz: hz + (e.tz - hz) * 0.45 + (R() - 0.5) * 1.6, t: -i * 0.035, dur: 0.34, up: true, model: 'proj_arrow', color: col });
        for (let i = 0; i < (e.emp ? 26 : 14) * k; i++) { const a = R() * TAU, u = Math.sqrt(R()) * e.r; this.falls.push({ x: e.tx + Math.cos(a) * u, z: e.tz + Math.sin(a) * u, t: -0.35 - R() * (e.dur || 1.4), dur: 0.26, model: 'proj_arrow', color: col, dust: true }); }
        this.gust('breath', e.x, e.z, { r1: 1.7 * big, dur: 0.45, color: col, a: 0.7 }); this.gust('whirl', e.tx, e.tz, { r0: e.r, r1: e.r * 0.96, dur: (e.dur || 1.4) + 0.5, bowl: 0.05, inner: 0.72, color: col, a: 0.5, speed: 0.7 }); muzzle(col, 6); break;
      }
      case 'fire_arrow': muzzle([1, 0.6, 0.2], 14 * big); this.gust('breath', hx, hz, { r1: 1.3 * big, dur: 0.35, y: 0.8, color: [1, 0.7, 0.3], a: 0.7 }); break;
      case 'frost_arrow': muzzle([0.68, 0.92, 1], 14 * big); this.gust('breath', hx, hz, { r1: 1.4 * big, dur: 0.45, y: 0.6, color: [0.72, 0.93, 1], a: 0.8 }); Sfx.play('ice', { x: e.x, z: e.z, vol: 0.18 * vol }); break;
      case 'venom_arrow': muzzle([0.62, 1, 0.32], 14 * big); this.cloud(hx, 1, hz, 2, 0.15, { speed: 1.6, r0: 0.06, r1: 0.2, dur: 0.5, c0: [0.75, 0.95, 0.45], c1: [0.42, 0.62, 0.24], from: 0.2 }); break;
      case 'fan': { // the air is torn open in front of him; Arrow Nova: all round
        const col = [0.98, 0.95, 0.84]; if (e.emp) { this.breathe(e.x, e.z, 3.4, col, 0.5, 0.9); this.whirl(e.x, e.z, 1.1, col, 0.5); } else { this.gust('breath', e.x + c * 1.5, e.z + s * 1.5, { r1: 1.9, dur: 0.38, y: 0.5, bowl: 0.25, color: col, a: 0.85, speed: 1.5 }); }
        for (let i = 0; i < (e.emp ? 30 : 16) * k; i++) { const a = e.emp ? R() * TAU : (e.face || 0) + (R() - 0.5) * 0.9, v = 9 + R() * 8, q = Math.cos(a), p = Math.sin(a); this.emit(e.x + q * 0.8, 1.05, e.z + p * 0.8, q * v, 0.2, p * v, 0.16 + R() * 0.14, 0.08, i % 2 ? WHITE : col, 0); } break;
      }
      case 'hail': {
        (this.mercStorms || (this.mercStorms = [])).push({ x: e.tx, z: e.tz, r: e.r, t: 0, dur: (e.dur || 1.4) + 0.35 }); const D = (e.dur || 1.4) + 0.6, blue = [0.7, 0.9, 1];
        this.breathe(e.tx, e.tz, e.r, blue, 0.9, 0.9); this.gust('whirl', e.tx, e.tz, { r0: e.r * 0.95, r1: e.r * 1.04, dur: D, bowl: 0.22, inner: 0.35, color: blue, a: 0.6, speed: 1.1 }); this.gust('whirl', e.tx, e.tz, { r0: e.r * 0.6, r1: e.r * 0.72, dur: D, y: 0.6, bowl: 0.5, inner: 0.4, color: WHITE, a: 0.4, speed: 1.5 });
        const n = Math.round((5 + e.r * 1.5) * k); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R() * 0.5, u = e.r * (0.15 + R() * 0.55); this.puff(e.tx + Math.cos(a) * u, 3.5 + R() * 0.35, e.tz + Math.sin(a) * u, { vx: -Math.sin(a) * 0.5, vz: Math.cos(a) * 0.5, vy: 0, r0: 0.16, r1: 0.42 + R() * 0.16, dur: D * (0.85 + R() * 0.2), c0: [0.95, 0.97, 1], c1: [0.74, 0.8, 0.88], from: 0.55 }); } // the cloud it falls from
        muzzle(blue, 10); this.whirl(e.x, e.z, 0.95, blue, 0.7, 0.8); Sfx.play('ice', { x: e.tx, z: e.tz, vol: 0.4 * vol }); break;
      }
      case 'rolling_rock': this.cloud(hx, 0.15, hz, Math.round(5 * big), 0.4, { speed: 2.4, r0: 0.1, r1: 0.34, dur: 0.8, c0: [0.92, 0.86, 0.74], c1: [0.66, 0.58, 0.46], from: 0.25 }); this.burst(hx, 0.3, hz, [0.6, 0.52, 0.4], Math.round(12 * k * big), 3.6, 0.5, 0.17); this.gust('breath', hx, hz, { r1: 1.8 * big, dur: 0.45, color: [0.93, 0.86, 0.7], a: 0.8 }); this.shake = Math.max(this.shake, other ? 0.04 : 0.1); Sfx.play('thud', { x: e.x, z: e.z, vol: 0.7 * vol }); break;
      case 'haste': (this.blessed || (this.blessed = new Map())).set(e.id, { until: this.time + (e.dur || 8), r: e.r || 9, t: 0 }); this.breathe(e.x, e.z, Math.min(6, (e.r || 9) * 0.6), [0.72, 0.93, 1], 0.8, 1, [1, 0.95, 0.7]); this.whirl(e.x, e.z, 1.3, [0.75, 0.94, 1], 0.9, 1.2); Sfx.play('dash', { x: e.x, z: e.z, vol: 0.45 * vol }); Sfx.play('summon', { x: e.x, z: e.z, vol: 0.4 * vol }); break;
      case 'renew': { // light goes over to whoever is healed, and rises round them
        const green = [0.5, 1, 0.62], gold = [1, 0.95, 0.66]; this.whirl(e.x, e.z, 0.85, gold, 0.6, 0.8); if (e.emp) this.breathe(e.x, e.z, Math.min(7, (e.r || 10) * 0.6), gold, 1, 0.9, [0.85, 1, 0.88]);
        for (const [x, z, pid] of e.to || []) {
          const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz), n = Math.round((d > 1 ? 16 : 0) * k); for (let i = 0; i < n; i++) { const q = i / n, w = Math.sin(q * 9) * 0.25; this.emit(e.x + dx * q * 0.75 - (dz / d) * w, 1.2 + Math.sin(q * Math.PI) * 0.8, e.z + dz * q * 0.75 + (dx / d) * w, dx * 0.9, 0.3, dz * 0.9, 0.3 + q * 0.25, 0.13, i % 3 ? gold : green, 0); }
          this.gust('breath', x, z, { r1: 1.7, dur: 0.7, color: green, a: 0.9, wait: 0.12 }); this.whirl(x, z, 1.0, green, 1.1, 1.3, pid ? { pid } : {}); this.gust('whirl', x, z, { r0: 0.42, r1: 0.5, dur: 1.0, bowl: 5.5, inner: 0.1, color: gold, a: 0.55, speed: 0.9, wait: 0.1, ...(pid ? { pid } : {}) });
          for (let i = 0; i < 20 * k; i++) { const a = R() * TAU, u = 0.3 + R() * 0.5; this.emit(x + Math.cos(a) * u, 0.1 + R() * 0.5, z + Math.sin(a) * u, 0, 1.6 + R() * 1.8, 0, 0.6 + R() * 0.5, 0.1 + R() * 0.08, i % 3 ? green : gold, 0); }
        }
        Sfx.play('heal', { x: e.x, z: e.z, vol: 0.4 * vol }); break;
      }
      default: this.witchFx(e, other); // v60
    }
  },

  /** Where something from TRAILS stopped: it breaks, splashes or bursts. */
  mercImpact(q) {
    if (!this.inView(q.x, q.z, 160)) return; const { x, z } = q, y = Math.min(1, q.y), k = Math.max(0.35, this.gfx.particles);
    if (q.model === 'proj_frost_arrow') { this.burst(x, y, z, [0.7, 0.93, 1], Math.round(14 * k), 4.2, 0.5, 0.19); this.burst(x, y, z, WHITE, Math.round(4 * k), 2.4, 0.5, 0.1); this.gust('breath', x, z, { r1: 1.6, dur: 0.6, color: [0.66, 0.9, 1], a: 0.95 }); this.rings.push({ x, z, r0: 0.2, r1: 1.2, color: [0.75, 0.94, 1], t: 0, dur: 0.3, a: 0.6 }); }
    else if (q.model === 'proj_venom_arrow') { this.burst(x, y, z, [0.6, 0.98, 0.3], Math.round(14 * k), 3.6, 0.55, 0.19); this.cloud(x, y * 0.7, z, 4, 0.3, { speed: 1.1, r0: 0.1, r1: 0.34, dur: 0.75, vy: 0.7, c0: [0.72, 0.92, 0.42], c1: [0.36, 0.55, 0.22], from: 0.25 }); }
    else if (q.model === 'proj_holy_bolt') { this.burst(x, y, z, [1, 0.88, 0.5], Math.round(8 * k), 2.8, 0.35, 0.13, 0); this.rings.push({ x, z, r0: 0.15, r1: 0.95, color: [1, 0.9, 0.55], t: 0, dur: 0.25, a: 0.7 }); }
    else if (q.model === 'proj_boulder') { this.burst(x, 0.5, z, [0.56, 0.5, 0.42], Math.round(18 * k), 4.6, 0.65, 0.24); this.burst(x, 0.5, z, [0.72, 0.66, 0.55], Math.round(8 * k), 3.4, 0.55, 0.16); this.cloud(x, 0.2, z, 5, 0.4, { speed: 2.4, r0: 0.12, r1: 0.4, dur: 0.9, c0: [0.92, 0.86, 0.75], c1: [0.62, 0.55, 0.45], from: 0.22 }); this.gust('breath', x, z, { r1: 1.9, dur: 0.5, color: [0.93, 0.86, 0.7], a: 0.8 }); this.shake = Math.max(this.shake, 0.08); Sfx.play('thud', { x, z, vol: 0.6 }); }
  },

  /** Every frame: what flies leaves a trail, songs are heard, blessed ones are wrapped in wind, storms snow. */
  updateMercFx(dt) {
    const w = this.world, k = this.gfx.particles, live = this.mercShots || (this.mercShots = new Map()), f = this.time;
    for (const p of w.projs) {
      const T = p.model && TRAILS[p.model]; if (!T || p.id === undefined) continue; let q = live.get(p.id); if (!q) live.set(p.id, q = { model: p.model, x: p.x, z: p.z, y: p.y, acc: 0, dust: 0 });
      const ox = q.x, oz = q.z; q.x = p.x; q.z = p.z; q.y = p.y; q.f = f; if (!this.inView(p.x, p.z, 80)) continue; q.acc += dt * T[2];
      while (q.acc > 1) { q.acc -= 1; const u = R(), low = p.model === 'proj_boulder'; this.emit(ox + (p.x - ox) * u + (R() - 0.5) * (low ? 0.6 : 0.12), low ? 0.12 : p.y - this.gy(p.x, p.z) + (R() - 0.5) * 0.12, oz + (p.z - oz) * u + (R() - 0.5) * (low ? 0.6 : 0.12), (R() - 0.5) * (low ? 2.4 : 0.6), low ? 1.5 + R() * 2 : (R() - 0.3) * 0.6, (R() - 0.5) * (low ? 2.4 : 0.6), T[4] * (0.6 + R() * 0.6), T[3] * (0.7 + R() * 0.7), R() < 0.65 ? T[0] : T[1], T[5]); }
      if (p.model === 'proj_boulder' && (q.dust -= dt) < 0) { q.dust = 0.07; this.puff(p.x - p.vx * 0.05, 0.12, p.z - p.vz * 0.05, { vx: p.vx * 0.12, vz: p.vz * 0.12, vy: 0.5, r0: 0.14, r1: 0.36, dur: 0.75, c0: [0.9, 0.84, 0.72], c1: [0.64, 0.57, 0.46], from: 0.2 }); }
    }
    for (const [id, q] of live) if (q.f !== f) { live.delete(id); this.mercImpact(q); }
    // everyone a song or a blessing reaches
    const each = (x, z, r, fn) => { for (const P of w.players.values()) { const h = P.hero; if (!h.dead && Math.hypot(h.x - x, h.z - z) < r) fn(h.x, h.z, P.pid, h); } for (const v of this.minionViews.values()) if (v.merc && v.m && !v.m.down && Math.hypot(v.x - x, v.z - z) < r) fn(v.x, v.z, 0, v); };
    for (const v of this.minionViews.values()) {
      const m = v.m; if (!v.merc || !m || m.down || !m.singing) continue; const keys = String(m.singing).split(',').filter((q) => SONGS[q]); if (!keys.length || !this.inView(v.x, v.z, 300)) continue; const reach = m.songR || 9;
      if (v.song !== m.singing) { const c = hexToRgb(SONGS[keys[0]][0]); if (v.song !== undefined || !w.village) this.breathe(v.x, v.z, Math.min(6, reach * 0.6), c, 0.9, 0.8); v.song = m.singing; }
      v.beat = (v.beat || 0) - dt; if (v.beat <= 0) { v.beat = 1.05; const n = (v.beats = (v.beats || 0) + 1), c = hexToRgb(SONGS[keys[n % keys.length]][0]); this.gust('breath', v.x, v.z, { r0: 0.6, r1: Math.min(4.6, reach * 0.5), dur: 1.15, y: 0.15, bowl: 0.12, color: c, a: 0.42, speed: 0.8 }); if (!this.fx.on) this.floaters.push({ x: v.x, y: 1.9, z: v.z, text: '♪♫♩'[n % 3], color: SONGS[keys[n % keys.length]][0], age: 0, life: 1.5, size: 17, dx: (R() - 0.5) * 60 }); }
      if (R() < dt * 26 * k) { // sparks of the song spring from the strings
        const c = hexToRgb(SONGS[keys[Math.floor(R() * keys.length)]][0]), a = R() * TAU; this.emit(v.x + Math.cos(m.face || 0) * 0.35, 1.05, v.z + Math.sin(m.face || 0) * 0.35, Math.cos(a) * 1.2, 1 + R(), Math.sin(a) * 1.2, 0.7, 0.1, R() < 0.3 ? WHITE : c, 0); }
      for (const key of keys) { const [hex, how] = SONGS[key], c = hexToRgb(hex); each(v.x, v.z, reach, (x, z) => {
        if (R() > dt * (how === 'spit' ? 9 : 8) * k) return; const a = R() * TAU, u = 0.25 + R() * 0.5, px = x + Math.cos(a) * u, pz = z + Math.sin(a) * u;
        if (how === 'ember') this.emit(px, 0.2, pz, 0, 1.8 + R() * 1.4, 0, 0.7, 0.13, R() < 0.4 ? [1, 0.85, 0.35] : c, 1); else if (how === 'snow') this.emit(px, 2.1, pz, (R() - 0.5) * 0.5, -0.9, (R() - 0.5) * 0.5, 1.4, 0.12, R() < 0.5 ? WHITE : c, 0); else if (how === 'spit') for (let i = 0; i < 3; i++) this.emit(px, 0.4 + R() * 1.4, pz, (R() - 0.5) * 7, (R() - 0.5) * 5, (R() - 0.5) * 7, 0.13, 0.1, i ? c : WHITE, 0); else if (how === 'float') this.emit(px, 0.3, pz, 0, 0.7, 0, 1.3, 0.13, R() < 0.3 ? WHITE : c, 0); else this.emit(px, 0.15, pz, 0, 3 + R() * 1.5, 0, 0.4, 0.13, R() < 0.35 ? [1, 0.3, 0.2] : c, 0);
      }); }
    }
    for (const [id, b] of this.blessed || []) { // Haste: a small wind round everyone it reaches, and light behind those who run
      const v = this.minionViews.get(id); if (!v || b.until < this.time || (v.m && v.m.down)) { this.blessed.delete(id); continue; } b.t -= dt; const now = b.t <= 0; if (now) b.t = 0.62;
      each(v.x, v.z, b.r, (x, z, pid, o) => { if (now) this.gust('whirl', x, z, { r0: 0.55, r1: 0.8, dur: 0.75, y: 0.15, bowl: 2, inner: 0.5, color: [0.78, 0.95, 1], a: 0.5, speed: 2, ...(pid ? { pid } : {}) }); if (R() < dt * 22 * k) { const a = R() * TAU; this.emit(x + Math.cos(a) * 0.5, 0.15 + R() * 1.1, z + Math.sin(a) * 0.5, -Math.cos(o.face || 0) * 1.8, 0.2, -Math.sin(o.face || 0) * 1.8, 0.35, 0.09, R() < 0.4 ? [1, 0.92, 0.6] : [0.8, 0.95, 1], 0); } });
    }
    for (const q of this.mercStorms || []) { q.t += dt; q.acc = (q.acc || 0) + dt * 70 * k * Math.max(1, q.r / 3); while (q.acc > 1) { q.acc -= 1; if (q.t > q.dur) continue; const a = R() * TAU, u = Math.sqrt(R()) * q.r; this.emit(q.x + Math.cos(a) * u, 1.8 + R() * 1.7, q.z + Math.sin(a) * u, -Math.sin(a) * 1.6, -4.5, Math.cos(a) * 1.6, 0.6, 0.1 + R() * 0.07, R() < 0.5 ? WHITE : [0.75, 0.93, 1], 0); } }
    if (this.mercStorms) this.mercStorms = this.mercStorms.filter((q) => q.t < q.dur);
  },
};
