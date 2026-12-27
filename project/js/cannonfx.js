// v74: how the ship cannons look and sound (what they do: js/cannons.js), and the sea that runs past the great ship.
import { mat4 } from './gl/math.js';
import { updateWorld } from './gl/model.js';
import * as Sfx from './sfx.js';
import { $t } from './lang.js';
const R = Math.random, SMOKE = [0.86, 0.85, 0.82], SMOKE2 = [0.45, 0.44, 0.46], WATER = [0.75, 0.93, 1];

export const cannonFxMethods = {
  cannonEvent(e) {
    if (!String(e.k).startsWith('cannon')) return false; const w = this.world, c = w.cannons && w.cannons[e.n], V = this.cannonV, v = V && V.L[e.n], k = Math.max(0.35, this.gfx.particles), snd = (id, vol = 1, x = e.x, z = e.z) => Sfx.play(id, { x, z, vol });
    const tell = (text, color) => this.floaters.push({ x: e.x, y: 3.2, z: e.z, text, color, age: 0, life: 1.8, size: 16, dx: 0 });
    switch (e.k) {
      case 'cannonUp': if (c && w.remote) { c.on = true; c.hp = 1; } tell(w.region.cannons.mode === 'shore' ? $t('Loading: it fires again!') : $t('Cannon repaired!'), '#9dffb0'); this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: 3.2, color: [0.5, 1, 0.6], t: 0, dur: 0.6, a: 0.9, solid: true }); snd('clang', 0.8); snd('levelup', 0.35); break;
      case 'cannonDown': if (c && w.remote) { c.on = false; c.hp = 0; } if (w.region.cannons.mode === 'shore') { tell($t('Out of ammunition'), '#ffcf8a'); snd('clang', 0.5); break; } tell($t('A cannon is broken'), '#ff9a8a'); this.burst(e.x, (c ? c.y : 0) + 0.8, e.z, [0.42, 0.28, 0.18], Math.round(18 * k), 5, 0.9, 0.24); this.cloud(e.x, (c ? c.y : 0) + 0.5, e.z, 5, 0.6, { speed: 1.6, r0: 0.25, r1: 0.8, dur: 1.3, c0: SMOKE2, c1: [0.2, 0.2, 0.22], from: 0.2 }); snd('clang', 0.9); snd('explosion', 0.35); break;
      case 'cannonHit': if (v) v.shake = 0.35; this.burst(e.x, 1, e.z, [1, 0.8, 0.45], Math.round(8 * k), 4, 0.35, 0.18); this.burst(e.x, 0.7, e.z, [0.42, 0.28, 0.18], Math.round(8 * k), 4, 0.7, 0.2); snd('clang', 0.6); break; // v77
      case 'cannonShot': {
        const y = (c ? c.y : 0) + 0.9, a = Math.atan2(e.tz - e.z, e.tx - e.x), x = e.x + Math.cos(a) * 1.3, z = e.z + Math.sin(a) * 1.3; if (v) { v.kick = 1; v.aim = a; }
        this.burst(x, y, z, [1, 0.75, 0.3], Math.round(12 * k), 5, 0.3, 0.26); this.cloud(x, y, z, Math.round(6 * k) + 2, 0.5, { speed: 2.4, r0: 0.25, r1: 0.95, dur: 1.4, c0: SMOKE, c1: SMOKE2, from: 0.1 }); this.lights.flash(x, z, 4.5, [1, 0.7, 0.3], 0.9, 0.25); snd('explosion', 0.5);
        if (V) V.B.push({ x, y, z, tx: e.tx, tz: e.tz, t: 0, dur: e.dur, r: e.r || 0, sea: e.sea && e.up === undefined, high: e.up, boat: e.boat, up: 1.6 + Math.hypot(e.tx - e.x, e.tz - e.z) * 0.12 }); if (e.r) this.teles.push({ x: e.tx, z: e.tz, r: e.r, t: 0, dur: e.dur, color: [1, 0.85, 0.4], id: 0 }); break;
      }
      case 'cannonHint': break; // (main.js)
      default: return false;
    }
    return true;
  },

  updateCannonView(dt) {
    const w = this.world; if (!w.cannons || !w.cannons.length) { this.cannonV = null; } else {
      let V = this.cannonV; if (!V || V.w !== w) V = this.cannonV = { w, B: [], L: w.cannons.map((c) => ({ ok: this.lib.build('ship_cannon'), bad: this.lib.build('ship_cannon_broken'), kick: 0, aim: c.face, face: c.face })) };
      w.cannons.forEach((c, i) => {
        const v = V.L[i]; v.kick = Math.max(0, v.kick - dt * 1.7); v.shake = Math.max(0, (v.shake || 0) - dt); const a = ((c.on ? v.aim : c.face) - v.face + Math.PI * 3) % (Math.PI * 2) - Math.PI; v.face += a * Math.min(1, dt * 6);
        if (c.near && c.hp < 1 && R() < dt * 9) { this.emit(c.x + (R() - 0.5) * 1.2, c.y + 0.5 + R() * 0.7, c.z + (R() - 0.5) * 1.2, (R() - 0.5) * 2, 1.5, (R() - 0.5) * 2, 0.4, 0.11, [1, 0.85, 0.4], 1); if (R() < 0.12) Sfx.play('clang', { x: c.x, z: c.z, vol: 0.28 }); }
        if (!c.on && R() < dt * 1.6 && this.inView(c.x, c.z, 40)) this.puff(c.x + (R() - 0.5) * 0.6, c.y + 0.6, c.z + (R() - 0.5) * 0.6, { vy: 0.7, r0: 0.12, r1: 0.45, dur: 1.4, c0: SMOKE2, c1: [0.25, 0.25, 0.27], from: 0.2 });
      });
      V.B = V.B.filter((b) => {
        b.t += dt; if (b.t < b.dur) { if (R() < 0.6) { const f = b.t / b.dur; this.emit(b.x + (b.tx - b.x) * f, b.y * (1 - f) + 4 * b.up * f * (1 - f), b.z + (b.tz - b.z) * f, 0, 0.2, 0, 0.35, 0.16, [0.6, 0.58, 0.56], 0); } return true; }
        const k = Math.max(0.35, this.gfx.particles);
        if (b.high !== undefined) { this.burst(b.tx, b.high, b.tz, [1, 0.62, 0.25], Math.round(18 * k), 6, 0.5, 0.32); this.burst(b.tx, b.high, b.tz, [0.75, 0.22, 0.38], Math.round(12 * k), 5, 0.7, 0.26); Sfx.play('explosion', { x: b.tx, z: b.tz, vol: 0.4 }); } else if (b.sea) { const y = -this.seaDeep(); this.burst(b.tx, y + 0.3, b.tz, WATER, Math.round(26 * k), 7, 0.8, 0.3); this.cloud(b.tx, y + 0.2, b.tz, 5, 0.8, { speed: 1.5, vy: 2, r0: 0.3, r1: 1, dur: 0.9, c0: [0.92, 0.98, 1], c1: WATER, from: 0.1 }); Sfx.play('splash', { x: b.tx, z: b.tz, vol: 0.5 }); if (b.boat) { this.burst(b.tx, y + 0.8, b.tz, [0.4, 0.27, 0.18], Math.round(20 * k), 7, 1, 0.3); this.burst(b.tx, y + 0.6, b.tz, [1, 0.6, 0.25], Math.round(14 * k), 6, 0.5, 0.3); Sfx.play('explosion', { x: b.tx, z: b.tz, vol: 0.45 }); } }
        else { if (this.fx.on) this.fx.event({ k: 'slam', x: b.tx, z: b.tz, r: b.r }); this.burst(b.tx, 0.4, b.tz, [1, 0.62, 0.25], Math.round(22 * k), 7, 0.6, 0.3); this.burst(b.tx, 0.4, b.tz, [0.75, 0.65, 0.45], Math.round(14 * k), 6, 0.8, 0.22); this.cloud(b.tx, 0.4, b.tz, Math.round(6 * k), 0.8, { speed: 3, r0: 0.35, r1: 1.2, dur: 1, c0: [1, 0.7, 0.35], c1: SMOKE2, hot0: 1, from: 0.1 }); this.rings.push({ x: b.tx, z: b.tz, r0: 0.4, r1: b.r, color: [1, 0.7, 0.3], t: 0, dur: 0.35, a: 0.9, solid: true }); this.lights.flash(b.tx, b.tz, 5, [1, 0.6, 0.25], 0.8, 0.3); this.shake = Math.max(this.shake, Math.hypot(b.tx - this.cam.x, b.tz - this.cam.z) < 14 ? 0.16 : 0); Sfx.play('explosion', { x: b.tx, z: b.tz, vol: 0.6 }); }
        return false;
      });
    }
    if (w.region.sailing) this.updateWake(dt); this.updateStorm(dt);
  },
  /** How far below the deck somebody is who is still climbing up the side. */
  climbing(x, z) { const o = this.world.outBy(x, z); return o > 0.1 ? Math.min(this.seaDeep() - 0.5, (o - 0.1) * 1.9) : 0; },

  /** The ship is under way: streaks of foam run past it, water breaks at the bow. */
  updateWake(dt) {
    const w = this.world, h = w.half, S = this.wake && this.wake.w === w ? this.wake : (this.wake = { w, L: Array.from({ length: 64 }, (_, i) => ({ x: (R() * 2 - 1) * (h + 26), z: 0, l: 2 + R() * 4.5, s: i & 1 ? 1 : -1, o: 0.8 + R() * R() * 24, v: 5.4 + R() * 1.4 })) });
    for (const q of S.L) { q.x -= q.v * dt; if (q.x < -h - 26) { q.x = h + 26; q.o = 0.8 + R() * R() * 24; q.l = 2 + R() * 4.5; } const x = Math.max(-h * 0.99, Math.min(h * 0.99, q.x)); let z = 0; if (Math.abs(q.x) < h) { let a = 0, b = h * 1.2; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (w.outBy(x, m) > 0) b = m; else a = m; } z = Math.max(0, a - 0.2); } q.z = q.s * (z + q.o); }
    if (R() < dt * 40) { const B = this.seaParts().bow, e = B[Math.floor(R() * B.length)], y = -this.seaDeep(), up = this.r.project(e.x, y, e.z)[1], out = this.r.project(e.x + e.nx, y, e.z + e.nz)[1]; if (out > up && this.inView(e.x, e.z, 60)) this.puff(e.x + e.nx * 0.5, y + 0.2, e.z + e.nz * 0.5, { vx: -3.6 + e.nx, vz: e.nz * (1.4 + R() * 1.4), vy: 0.5 + R() * 0.7, r0: 0.2, r1: 0.7, dur: 1, c0: [0.95, 0.99, 1], c1: WATER, from: 0.2 }); } // (v75.1: only on the side one sees: a puff is never hidden by the ship)
  },
  drawCannons(m) {
    const w = this.world, r = this.r, V = this.cannonV;
    if (w.region.sailing && this.wake && this.wake.w === w) { const y = -this.seaDeep() + 0.05; r.lift(false); for (const q of this.wake.L) { if (!this.inView(q.x, q.z, 60)) continue; mat4.compose(m, q.x, y, q.z, 0, 0, 0, q.l * 0.6, 1, 0.07 + q.l * 0.03); r.draw(this.disc, m, [0.72, 0.88, 0.96], { glow: 0.5, alpha: 0.24, solidBlend: true }); } r.lift(true); }
    if (!V || V.w !== w) return; const S = w.region.cannons;
    for (const c of w.cannons) {
      if (!this.inView(c.sx, c.sz, 40)) continue; const rr = S.reach || 3.4, on = c.on, col = on ? [0.4, 1, 0.55] : [1, 0.72, 0.25], beat = 0.5 + 0.5 * Math.sin(this.time * 3 + c.n);
      if (!on || c.near || (S.mode === 'shore' && c.hp < 0.35)) { mat4.compose(m, c.sx, 0.1, c.sz, 0, 0, 0, rr, 1, rr); r.draw(this.thinRing, m, col, { glow: 1, alpha: on ? 0.3 : 0.35 + 0.35 * beat, solidBlend: true }); if (!on) { mat4.compose(m, c.sx, 0.09, c.sz, 0, 0, 0, rr * Math.max(0.02, c.hp), 1, rr * Math.max(0.02, c.hp)); r.draw(this.disc, m, col, { glow: 1, alpha: 0.18 }); } }
    }
    if (V.B.length) { r.lift(false); for (const b of V.B) { const f = Math.min(1, b.t / b.dur), y1 = b.high !== undefined ? b.high : b.sea ? -this.seaDeep() : 0.2; mat4.compose(m, b.x + (b.tx - b.x) * f, b.y + (y1 - b.y) * f + 4 * b.up * f * (1 - f) * 0.7, b.z + (b.tz - b.z) * f, 0, this.time * 6, 0, 0.5, 0.5, 0.5); r.draw(this.ball, m, [0.12, 0.13, 0.15], { glow: 0, alpha: 1, solidBlend: true }); } r.lift(true); }
  },
  cannonActors(actors) {
    const w = this.world, V = this.cannonV; if (!V || V.w !== w) return; const m = this._km || (this._km = mat4.create());
    w.cannons.forEach((c, i) => { if (!this.inView(c.x, c.z, 80)) return; const v = V.L[i], M = c.on || w.region.cannons.mode === 'shore' ? v.ok : v.bad, k = v.kick * v.kick * 0.55 + (v.shake > 0 ? Math.sin(this.time * 70) * v.shake * 0.3 : 0), a = c.on ? v.face : c.face; mat4.compose(m, c.x - Math.cos(a) * k, c.y, c.z - Math.sin(a) * k, 0, -a, 0, 1, 1, 1); updateWorld(M.root, m); actors.push({ root: M.root, flash: c.near && !c.on ? [0.18, 0.13, 0.03] : null }); });
  },
  /** Bars over the cannons (on the 2D layer). */
  cannonBars(ctx, font) {
    const w = this.world, V = this.cannonV; if (!V || V.w !== w) return;
    for (const c of w.cannons) {
      const [sx, sy] = this.prj(c.x, c.y + 2.1, c.z); if (sx < -50 || sx > this.r.cssW + 50 || sy < -30 || sy > this.r.cssH + 30) continue; const S = w.region.cannons, shore = S.mode === 'shore', most = S.ammo || 17;
      if (shore) { // v77: a bar of shots
        this.bar(ctx, sx - 26, sy - 4, 52, 6, c.hp, c.hp < 0.3 ? '#ffb347' : '#8fd0ff'); ctx.font = font(12); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,16,0.9)'; const n = Math.round(c.hp * most), s = c.near && n < most ? $t('💣 Loading {0} / {1}', n, most) : n ? `💣 ${n} / ${most}` : $t('💣 No ammunition');
        ctx.strokeText(s, sx, sy - 9); ctx.fillStyle = c.near ? '#ffe9a0' : n ? '#dfefff' : '#ffb49a'; ctx.fillText(s, sx, sy - 9); continue;
      }
      if (c.on || c.hp > 0) this.bar(ctx, sx - 26, sy - 4, 52, 6, c.hp, c.on ? (c.hp < 0.45 ? '#ffb347' : '#6fe08a') : '#ffcf4d'); if (c.on) for (let i = 1; i < (S.hits || 5); i++) { ctx.fillStyle = 'rgba(8,10,16,0.85)'; ctx.fillRect(sx - 26.5 + (52 * i) / (S.hits || 5), sy - 4, 1.5, 6); } // (one part for each blow it can take)
      if (!c.on) { ctx.font = font(12); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,16,0.9)'; const s = c.near ? $t('🔧 Repairing …') : $t('🔧 Broken'); ctx.strokeText(s, sx, sy - 9); ctx.fillStyle = c.near ? '#ffe9a0' : '#ffb49a'; ctx.fillText(s, sx, sy - 9); }
    }
  },
};
