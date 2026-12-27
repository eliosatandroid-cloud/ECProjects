/* v70: how the great moves of the bosses look (rules: js/bosses.js), and the gates of the Black Citadel (js/doors.js). Methods added to the Scene (js/render.js).
 * Everything comes from events, so a co-op guest sees the same. */
import { hexToRgb, mat4 } from './gl/math.js';
import { updateWorld } from './gl/model.js';
import * as Sfx from './sfx.js';
import { $t } from './lang.js';

const TAU = Math.PI * 2, R = Math.random, SNOW = [0.93, 0.97, 1], SKY = [1, 0.95, 0.55];
const EVENTS = new Set(['foeDive', 'foeErupt', 'foeSweep', 'foeShip', 'foeBall', 'foeCage', 'foeSlide', 'foeStrings', 'foeCut', 'foeBoard', 'foeTongue', 'foeCharge', 'foeStone', 'foeGrave', 'foeTentacle', 'foeTriad', 'door', 'doorsTurn']);

export const foeFxMethods = {
  foeBig() { const w = this.world; if (!this.fbV || this.fbV.w !== w) this.fbV = { w, L: [], leaf: new Map(), shutAt: 0, from: this.time }; return this.fbV; },

  foeBigEvent(e) {
    if (!EVENTS.has(e.k)) return false; const S = this.foeBig(), w = this.world, now = this.time, c = hexToRgb(e.color || '#ffffff'), v = e.id ? this.enemyViews.get(e.id) : null, k = Math.max(0.35, this.gfx.particles), snd = (id, vol = 1) => Sfx.play(id, { x: e.x, z: e.z, vol }), add = (o) => S.L.push({ from: now, until: now + (e.dur || 1), c, ...e, ...o });
    const dirt = (x, z, n, sp) => { this.burst(x, 0.3, z, [c[0] * 0.8, c[1] * 0.75, c[2] * 0.7], Math.round(n * k), sp, 0.7, 0.24); this.cloud(x, 0.2, z, Math.round(n / 5), 0.7, { speed: sp * 0.45, r0: 0.16, r1: 0.6, dur: 0.9, c0: c, c1: c.map((q) => q * 0.72), from: 0.2 }); };
    switch (e.k) {
      case 'foeDive': if (v) { v.sinkFrom = now; v.riseAt = now + e.dur; v.diveC = c; } dirt(e.x, e.z, 24, 4); snd('thud', 0.8); break;
      case 'foeErupt': if (v) { v.riseAt = now; v.sinkFrom = undefined; } dirt(e.x, e.z, 26 + e.r * 14, 4 + e.r); if (this.fx.on) this.fx.event({ k: 'slam', x: e.x, z: e.z, r: e.r }); this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: e.r * 1.1, color: c, t: 0, dur: 0.4, a: 0.9, solid: true }); if (e.r > 2.2) this.shake = Math.max(this.shake, 0.4); snd('explosion', Math.min(1, 0.3 + e.r * 0.2)); break;
      case 'foeSweep': add({ kind: 'sweep' }); snd('fireball', 0.9); break;
      case 'foeShip': add({ kind: 'ship', until: now + e.dur + 1.4 }); snd('warning', 0.6); break;
      case 'foeBall': this.falls.push({ x: e.x, z: e.z, t: 0, dur: 0.3, model: e.model, color: c }); break;
      case 'foeCage': add({ kind: 'cage', zap: 0 }); snd('zap', 1); break;
      case 'foeSlide': add({ kind: 'slide', from: now + e.wait, until: now + e.wait + e.far / e.v }); snd('warning'); snd('thunder', 0.5); break;
      case 'foeStrings': add({ kind: 'strings' }); snd('summon', 0.8); this.floaters.push({ x: e.x, y: 4, z: e.z, text: $t('A tower on strings!'), color: e.color, age: 0, life: 2, size: 16, dx: 0 }); break;
      case 'foeCut': S.L = S.L.filter((q) => !(q.kind === 'strings' && q.tower === e.tower)); this.burst(e.x, 2.2, e.z, [0.9, 0.85, 1], 12, 2.4, 0.6, 0.12); break;
      case 'foeBoard': add({ kind: 'board', until: now + e.beat * 2 + 0.35, hits: 0 }); snd('warning'); break;
      case 'foeTongue': add({ kind: 'tongue' }); { const P = w.players.get(e.pid); if (P && w.remote) P.hero.rootUntil = w.t + 0.4; } snd('stab', 0.9); break;
      case 'foeCharge': this.lines.push({ x: e.x, z: e.z, face: e.a, len: e.len, w: 1.2, color: c, t: 0, dur: Math.max(0.35, e.dur) }); add({ kind: 'dust' }); snd('dash', 0.9); break;
      case 'foeStone': if (v) v.stoneT = now + e.time; dirt(e.x, e.z, 14, 2.4); snd('clang', 0.7); break;
      case 'foeGrave': add({ kind: 'grave' }); break;
      case 'foeTentacle': add({ kind: 'arm', until: now + e.dur + 1.5 }); this.burst(e.x, -1, e.z, [0.75, 0.93, 1], Math.round(26 * k), 7, 0.9, 0.3); snd('splash', 1); break; // v74
      case 'foeTriad': add({ kind: 'triad', cs: e.cs.map(hexToRgb) }); snd('fireball', 0.9); snd('zap', 0.6); break;
      case 'door': snd(e.open ? 'clang' : 'thud', 1); if (!e.open) { snd('clang', 0.7); this.shake = Math.max(this.shake, Math.hypot(e.x - this.cam.x, e.z - this.cam.z) < 26 ? 0.22 : 0); dirt(e.x, e.z, 18, 2.6); } break;
      case 'doorsTurn': S.shutAt = now + ((w.region.doorTimes || {}).both || 3); S.shut = w.doors.filter((d) => d.open && d.was && !d.main && !d.broken); break;
      default: break;
    }
    return true;
  },

  /** After the monsters' pictures have been moved: who is under the ground, what flies about. */
  foeBigUpdate(dt) {
    const S = this.foeBig(), now = this.time, w = this.world; if (!(dt > 0)) return;
    for (const v of this.enemyViews.values()) {
      if (v.e.def.fixture || (v.sinkFrom === undefined && !(v.sunk > 0))) continue; const H = (v.model.height || 1.6) * v.scale + 0.3, under = v.sinkFrom !== undefined && now < v.riseAt + 0.4;
      if (v.sinkFrom !== undefined && now >= v.riseAt + 0.4) v.sinkFrom = undefined; // (the news of its coming up got lost)
      v.sunk = Math.max(0, Math.min(H, (v.sunk || 0) + (under ? H / 0.28 : -H / 0.16) * dt)); v.gone = v.sunk >= H * 0.98;
      if (under && R() < dt * 26) { const a = R() * TAU, r = v.e.r * 0.7, c = v.diveC; this.puff(v.x + Math.cos(a) * r, 0.12, v.z + Math.sin(a) * r, { vy: 0.5 + R(), r0: 0.18, r1: 0.4 + v.e.r * 0.25, dur: 0.6, c0: c, c1: c.map((q) => q * 0.7), from: 0.2 }); }
    }
    S.L = S.L.filter((q) => q.until > now);
    for (const q of S.L) {
      if (q.kind === 'sweep') {
        const v = this.enemyViews.get(q.id); if (!v) { q.until = 0; continue; } const f = (now - q.from) / (q.until - q.from), a = q.a0 + (q.a1 - q.a0) * f, h = Math.min(2.6, (v.model.height || 1.6) * v.scale * 0.6), half = (q.wide * Math.PI) / 400;
        for (let n = dt * 120 * Math.max(0.4, this.gfx.particles) + R(); n > 1; n--) { const b = a + (R() - 0.5) * 2 * half, u = v.e.r * 0.8, sp = q.len / 0.55; this.emit(v.x + Math.cos(b) * u, h, v.z + Math.sin(b) * u, Math.cos(b) * sp, -h / 0.6, Math.sin(b) * sp, 0.55, 0.24 + R() * 0.2, q.c, 0); }
        if (R() < dt * 16) { const u = (0.4 + R() * 0.6) * q.len; this.puff(v.x + Math.cos(a) * u, 0.25, v.z + Math.sin(a) * u, { vy: 0.4, r0: 0.25, r1: 0.9, dur: 0.9, c0: q.c, c1: q.c.map((x) => x * 0.6), from: 0.3 }); }
      } else if (q.kind === 'triad') { // v74: fire, frost and lightning out of three mouths
        const v = this.enemyViews.get(q.id); if (!v) { q.until = 0; continue; } const t = now - q.from - q.wait; if (t < 0) continue; const a = q.a + q.dir * q.spin * t, h = 1.7, half = (q.wide * Math.PI) / 400;
        q.cs.forEach((c3, i) => { const b0 = a + (i * TAU) / q.cs.length; for (let n = dt * 62 * Math.max(0.4, this.gfx.particles) + R(); n > 1; n--) { const b = b0 + (R() - 0.5) * 2 * half, u = v.e.r * 0.9, sp = q.len / 0.5; this.emit(v.x + Math.cos(b) * u, h, v.z + Math.sin(b) * u, Math.cos(b) * sp, -h / 0.55, Math.sin(b) * sp, 0.5, 0.24 + R() * 0.2, c3, 0); } if (i === 2 && R() < dt * 16) { const L = q.len * (0.5 + R() * 0.5); this.jag(v.x + Math.cos(b0), h, v.z + Math.sin(b0), v.x + Math.cos(b0) * L, 0.3, v.z + Math.sin(b0) * L, c3, 0.5, 0.16, 0.14, 5); } });
        if (now > (q.snd || 0)) { q.snd = now + 0.7; Sfx.play('fireball', { x: v.x, z: v.z, vol: 0.5 }); }
      } else if (q.kind === 'arm') { if (!q.hit && now > q.from + q.dur) { q.hit = true; this.shake = Math.max(this.shake, 0.35); Sfx.play('explosion', { x: q.x, z: q.z, vol: 0.7 }); Sfx.play('splash', { x: q.x, z: q.z, vol: 0.8 }); for (let i = 1; i < 7; i++) this.burst(q.x + Math.cos(q.a) * i * q.len / 6.5, 0.3, q.z + Math.sin(q.a) * i * q.len / 6.5, [0.75, 0.9, 1], Math.round(9 * this.gfx.particles) + 2, 5, 0.6, 0.26); } }
      else if (q.kind === 'cage') {
        q.zap -= dt; if (q.zap > 0) continue; q.zap = 0.06; const f = Math.min(1, (now - q.from) / q.dur), r = q.r0 + (q.r1 - q.r0) * f * f, g = q.a + q.spin * (now - q.from), n = Math.max(8, Math.round(r * 3)), free = TAU - q.gap;
        for (let i = 0; i < n; i++) { const a = g + q.gap / 2 + (free * i) / n, b = g + q.gap / 2 + (free * (i + 1)) / n, y = 0.3 + R() * 1.9; this.jag(q.x + Math.cos(a) * r, y, q.z + Math.sin(a) * r, q.x + Math.cos(b) * r, 0.3 + R() * 1.9, q.z + Math.sin(b) * r, R() < 0.6 ? q.c : SKY, 0.35, 0.14, 0.15, 3); }
      } else if (q.kind === 'dust') { const v = this.enemyViews.get(q.id); if (v && R() < dt * 30) this.puff(v.x, 0.2, v.z, { vy: 0.5, r0: 0.2, r1: 0.6, dur: 0.5, c0: [0.8, 0.75, 0.68], c1: [0.55, 0.5, 0.45], from: 0.2 }); }
      else if (q.kind === 'grave') { if (R() < dt * 22) { const a = R() * TAU; this.emit(q.x + Math.cos(a) * 0.6, 0.1, q.z + Math.sin(a) * 0.6, 0, 1.4, 0, 0.8, 0.15, q.c, 0); } }
      else if (q.kind === 'slide' && now > q.from) { // the front: snow that boils up, but not in the lanes
        const u = (now - q.from) * q.v, c = Math.cos(q.a), s = Math.sin(q.a); for (let n = dt * 70 * Math.max(0.4, this.gfx.particles) + R(); n > 1; n--) { const v = (R() - 0.5) * q.wide; if (q.lanes.some((l) => Math.abs(v - l) < q.lw / 2)) continue; const x = q.x + c * u - s * v, z = q.z + s * u + c * v; if (this.inView(x, z, 60)) this.puff(x, 0.4 + R(), z, { vx: c * q.v * 0.5, vz: s * q.v * 0.5, vy: 0.8 + R(), r0: 0.4, r1: 1.1 + R() * 0.5, dur: 0.7, c0: SNOW, c1: [0.7, 0.8, 0.92], from: 0.3 }); }
      } else if (q.kind === 'board') {
        const n = Math.floor((now - q.from) / q.beat); while (q.hits < Math.min(2, n)) { const odd = q.hits++; Sfx.play('explosion', { x: q.x, z: q.z, vol: 0.6 }); this.shake = Math.max(this.shake, 0.22); for (let i = 0; i < q.n; i++) for (let j = 0; j < q.n; j++) if (((i + j) & 1) === odd) { const x = q.x + (i + 0.5 - q.n / 2) * q.size, z = q.z + (j + 0.5 - q.n / 2) * q.size; this.burst(x, 0.3, z, odd ? [1, 0.95, 0.85] : [0.62, 0.3, 1], 3, 3.4, 0.45, 0.2, -2); } }
      }
    }
    for (const d of w.doors || []) { const f = d.open ? 1 : 0, h = S.leaf.has(d.n) ? S.leaf.get(d.n) : f; S.leaf.set(d.n, h + Math.max(-dt * 3.4, Math.min(dt * 0.9, f - h))); d.was = d.open && (d.was || now > S.shutAt + 1 || now - S.from < 1); if (!d.open) d.was = false; }
  },

  /** Solid things: the ghost ship, the gratings of the gates, the wall of snow. */
  foeBigActors(actors) {
    const S = this.foeBig(), w = this.world, now = this.time, m = this._fm || (this._fm = mat4.create());
    for (const q of S.L) if (q.kind === 'ship') {
      const M = this.ghostShip || (this.ghostShip = this.lib.build('ghost_ship')), f = (now - q.from) / (q.until - q.from), c = Math.cos(q.a), s = Math.sin(q.a), u = (f - 0.5) * (q.len + 10), side = 8, x = q.x + c * u - s * side, z = q.z + s * u + c * side;
      mat4.compose(m, x, this.gy(x, z) - 2.6 * Math.max(0, 1 - Math.min(f, 1 - f) * 7) + 0.25 * Math.sin(now * 2), z, 0.05 * Math.sin(now * 1.7), -q.a, 0.04 * Math.sin(now * 2.3), 1, 1, 1); updateWorld(M.root, m); actors.push({ root: M.root, flash: [0.05, 0.16, 0.16], glow: 0.35, ghost: true });
      if (R() < 0.3) this.emit(x - c * 2 + s * 0.8, 1, z - s * 2 - c * 0.8, 0, 0.5, 0, 0.9, 0.2, [0.55, 1, 0.9], 0);
    }
    let an = 0; for (const q of S.L) if (q.kind === 'arm') { // v74: it rears up beside the ship, falls along its lane, lies still for a moment and slips back
      const L = this.seaArms || (this.seaArms = []), M = L[an] || (L[an] = this.lib.build('kraken_tentacle')); an++; const t = now - q.from, up = Math.min(1, t / (q.dur * 0.7)), f = Math.max(0, Math.min(1, (t - q.dur * 0.82) / (q.dur * 0.18))), back = Math.max(0, (t - q.dur - 0.55) / 0.95), k = q.len / 13.6;
      const pitch = (1.45 + 0.08 * Math.sin(now * 5)) * (1 - f * f) , y = -4 * (1 - up) + 0.55 * k - 5 * back * back, slide = -q.len * 0.9 * back * back; mat4.compose(m, q.x + Math.cos(q.a) * (slide - 0.6), y, q.z + Math.sin(q.a) * (slide - 0.6), 0, -q.a, pitch, k, k, k); updateWorld(M.root, m); actors.push({ root: M.root, flash: null });
    }
    for (const d of w.doors || []) {
      if (d.main || !this.inView(d.x, d.z, 160)) continue; const L = this.gratings || (this.gratings = []), M = L[d.n] || (L[d.n] = this.lib.build(w.region.gratingModel || 'citadel_grating')), h = S.leaf.get(d.n) || 0, rattle = d.was && !d.broken && now < S.shutAt ? Math.sin(now * 50) * 0.03 : 0;
      mat4.compose(m, d.x, h * 3.35 + rattle, d.z, 0, d.alongX ? -Math.PI / 2 : 0, 0, 1, 1, 1); updateWorld(M.root, m); actors.push({ root: M.root, flash: null });
    }
  },

  /** What lies on the ground and shines. */
  drawFoeBig(m) {
    const S = this.foeBig(), r = this.r, w = this.world, now = this.time;
    const flat = (x, z, a, lx, lz, c, al, y = 0.13) => { mat4.compose(m, x, y, z, 0, -a, 0, lx, 0.02, lz); r.draw(this.cube, m, c, { glow: 1, alpha: al, solidBlend: true }); };
    const thick = (ax, ay, az, bx, by, bz, c, wd, a, glow = 1) => { const dx = bx - ax, dy = by - ay, dz = bz - az, hl = Math.hypot(dx, dz); mat4.compose(m, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 0, -Math.atan2(dz, dx), Math.atan2(dy, hl), Math.hypot(hl, dy), wd, wd); r.draw(this.cube, m, c, { glow, alpha: a, solidBlend: true }); };
    for (const q of S.L) {
      if (q.kind === 'sweep') { const v = this.enemyViews.get(q.id); if (!v) continue; const f = (now - q.from) / (q.until - q.from), a = q.a0 + (q.a1 - q.a0) * f, k = Math.round(q.wide), G = this.sectorGeos, key = 'sw' + k; let g = G.get(key); if (!g) { g = r.createGeometry(this.sectorShape((k * Math.PI) / 180, 8, 0.08)); G.set(key, g); } mat4.compose(m, v.x, 0.17, v.z, 0, -a, 0, q.len, 1, q.len); r.draw(g, m, q.c, { glow: 1, alpha: 0.42 * Math.min(1, f * 8, (1 - f) * 8), solidBlend: true }); }
      else if (q.kind === 'triad') { const v = this.enemyViews.get(q.id); if (!v) continue; const t = now - q.from - q.wait, a = q.a + q.dir * q.spin * Math.max(0, t), k = Math.round(q.wide), G = this.sectorGeos, key = 'sw' + k; let g = G.get(key); if (!g) { g = r.createGeometry(this.sectorShape((k * Math.PI) / 180, 8, 0.08)); G.set(key, g); } q.cs.forEach((c3, i) => { mat4.compose(m, v.x, 0.17, v.z, 0, -(a + (i * TAU) / q.cs.length), 0, q.len, 1, q.len); r.draw(g, m, c3, { glow: 1, alpha: t < 0 ? 0.16 + 0.12 * Math.sin(now * 14) : 0.58 * Math.min(1, (q.until - now) * 6), solidBlend: true }); }); } // v74
      else if (q.kind === 'cage') { const t = now - q.from, f = Math.min(1, t / q.dur), rr = q.r0 + (q.r1 - q.r0) * f * f, g = q.a + q.spin * t; mat4.compose(m, q.x, 0.14, q.z, 0, 0, 0, rr, 1, rr); r.draw(this.thinRing, m, q.c, { glow: 1, alpha: 0.55, solidBlend: true }); mat4.compose(m, q.x, 0.12, q.z, 0, 0, 0, q.r1 + 1.2, 1, q.r1 + 1.2); r.draw(this.disc, m, [1, 0.3, 0.2], { glow: 1, alpha: 0.1 + 0.25 * f }); flat(q.x + Math.cos(g) * (rr + 0.2), q.z + Math.sin(g) * (rr + 0.2), g, 1.3, 2 * rr * Math.sin(q.gap / 2), [0.4, 1, 0.6], 0.5, 0.15); } // (green: the way out)
      else if (q.kind === 'slide') {
        const c = Math.cos(q.a), s = Math.sin(q.a), f = Math.max(0, (now - q.from) * q.v), left = q.far - f, mid = f + left / 2, a = now < q.from ? 0.16 + 0.06 * Math.sin(now * 9) : 0.12; if (left <= 0) continue; flat(q.x + c * mid, q.z + s * mid, q.a, left, q.wide, [1, 0.35, 0.25], a, 0.12); for (const l of q.lanes) flat(q.x + c * mid - s * l, q.z + s * mid + c * l, q.a, left, q.lw, [0.35, 1, 0.55], 0.3, 0.14);
        if (now > q.from) { const n = Math.round(q.wide / 1.5), end = Math.min(1, left / 3); r.lift(false); for (let i = 0; i < n; i++) { const v = ((i + 0.5) / n - 0.5) * q.wide; if (q.lanes.some((l) => Math.abs(v - l) < q.lw / 2 + 0.3)) continue; const x = q.x + c * f - s * v, z = q.z + s * f + c * v, k = (0.95 + 0.35 * Math.sin(i * 2.4 + now * 9)) * end; if (!this.inView(x, z, 40)) continue; mat4.compose(m, x, this.gy(x, z) + 0.35 * k, z, 0, i, now * 5, 1.15 * k, 1.05 * k, 1.05 * k); r.draw(this.ball, m, i % 3 ? SNOW : [0.8, 0.89, 0.98], { glow: 0.25, alpha: 1, solidBlend: true }); } r.lift(true); }
      } else if (q.kind === 'strings') {
        const v = this.enemyViews.get(q.id), t = w.towers.get(q.tower); if (!v || !t) continue; r.lift(false); const y0 = this.gy(v.x, v.z) + (v.model.height || 2) * v.scale * 0.82, y1 = this.gy(t.x, t.z); for (let i = 0; i < 5; i++) { const a = i * 1.257 + now * 0.6, sw = Math.sin(now * 5 + i) * 0.15; thick(v.x, y0, v.z, t.x + Math.cos(a) * 0.75, y1 + 1.5 + (i % 3) * 0.6 + sw, t.z + Math.sin(a) * 0.75, i % 2 ? [1, 0.9, 1] : q.c, 0.05, 0.85); } r.lift(true);
        mat4.compose(m, t.x, 0.16, t.z, 0, now * 2, 0, 1.35, 1, 1.35); r.draw(this.thinRing, m, q.c, { glow: 1, alpha: 0.9, solidBlend: true });
      } else if (q.kind === 'tongue') { const v = this.enemyViews.get(q.id), h = this.heroOf(q.pid); if (!v || !h) continue; r.lift(false); const y = this.gy(v.x, v.z); thick(v.x, y + (v.model.height || 1.2) * v.scale * 0.55, v.z, h.x, this.gy(h.x, h.z) + 1, h.z, [1, 0.42, 0.5], 0.16, 1, 0.3); r.lift(true); }
      else if (q.kind === 'board') {
        const t = now - q.from; for (let i = 0; i < q.n; i++) for (let j = 0; j < q.n; j++) { const odd = (i + j) & 1, due = q.beat * (odd + 1), f = t / due, x = q.x + (i + 0.5 - q.n / 2) * q.size, z = q.z + (j + 0.5 - q.n / 2) * q.size, hit = t - due; if (hit > 0.3 || !this.inView(x, z, 60)) continue; const next = odd ? t > q.beat * 0.98 : true; // the ones that strike next glow up
          flat(x, z, 0, q.size * 0.96, q.size * 0.96, odd ? [0.96, 0.92, 0.82] : [0.1, 0.05, 0.16], 0.5, 0.12); if (hit > 0) { r.lift(false); const k = hit / 0.3; mat4.compose(m, x, this.gy(x, z) + 0.7 * (1 - k * 0.4), z, 0, 0, 0, q.size * 0.86, 1.4 * (1 - k * 0.4), q.size * 0.86); r.draw(this.cube, m, odd ? [1, 0.95, 0.8] : [0.55, 0.25, 1], { glow: 1, alpha: 0.6 * (1 - k), solidBlend: true }); r.lift(true); } else if (next) flat(x, z, 0, q.size * 0.9 * Math.min(1, odd ? (t - q.beat) / q.beat : f), q.size * 0.9 * Math.min(1, odd ? (t - q.beat) / q.beat : f), [1, 0.25, 0.2], 0.55, 0.145); }
      } else if (q.kind === 'grave') { const f = (now - q.from) / (q.until - q.from); mat4.compose(m, q.x, 0.13, q.z, 0, now * 2, 0, 0.9 * f, 1, 0.9 * f); r.draw(this.thinRing, m, q.c, { glow: 1, alpha: 0.8, solidBlend: true }); }
    }
    if (now < S.shutAt) for (const d of w.doors || []) if (d.was && d.open && !d.main && !d.broken && this.inView(d.x, d.z, 120)) flat(d.x, d.z, 0, d.alongX ? d.wide : 1.7, d.alongX ? 1.7 : d.wide, [1, 0.2, 0.15], 0.25 + 0.25 * Math.sin(now * 14), 0.14); // about to fall shut
  },
};
