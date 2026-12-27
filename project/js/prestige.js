/* v63: prestige towers: one for each pair of the nine towers, open when enough gems are spent in both trees (js/profile.js: prestigeOpen).
 * Mixed into World.prototype (js/world.js). Numbers live in data/towers/*.json (written by tools/gen_prestige.py): "attack": { "way": what it does, "p": its own numbers },
 * a special raises them with "p_<name>" (adds) or "m_<name>" (a share more). The pictures are in js/prestigefx.js.
 * FIRE: what happens when the tower shoots. TICK: what works all the time (fields and walls). */
import { factor } from './profile.js';
import { TYPES } from './dmg.js';

const TAU = Math.PI * 2, R = Math.random, BEAT = 0.25;
const FREE = 0;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** How far a point is from the line between two others. */
const offLine = (x, z, x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / l)); return Math.hypot(x - x0 - dx * k, z - z0 - dz * k); };

/** The numbers of a prestige tower, after gold, stones, trees and cards (from recalcTower). */
export function prestigeStats(S, t, { sp, add, mult, card, bonus }) {
  const A = t.def.attack || t.def.power || {}, p = S.p = {}; S.way = A.way;
  for (const [k, v] of Object.entries(A.p || {})) p[k] = v * Math.max(0.15, 1 + (sp['m_' + k] || 0) + (add['m_' + k] || 0)) + (sp['p_' + k] || 0) + (add['p_' + k] || 0); // (v64: its own tree uses the same names as the stones)
  if (A.type === 'field' && (add.auraRate || add.auraDamage)) S.aura = { rate: add.auraRate || 0, damage: add.auraDamage || 0, range: 0, crit: 0 };
  S.power = (1 + bonus('power')) * Math.sqrt(factor(mult.damage) * card('damage')) * factor(mult.heal); // (fields: the damage points of the trees count for half)
  S.also = A.also || null; if (A.stun) { S.stun += A.stun; S.stunDur += (A.stunDur || 0.8) - 0.8; } S.lasting = { dur: (sp.groundDuration || 0) + (add.groundDuration || 0), dps: (1 + (sp.groundDps || 0)) * factor(mult.groundDps) };
  if (!S.damage && A.damage) S.damage = A.damage * (1 + bonus('damage', sp.damageGold || 0)) * factor(mult.damage) * card('damage'); // (walls)
  if (!S.rate && A.rate) S.rate = A.rate * (1 + bonus('rate')) * factor(mult.rate) * card('rate');
}

/* ------------------------------------------------------------- a shot */

const FIRE = {
  /** Siege Ballista: the bolt looks for the biggest one, pins it, and goes on through whoever stands behind. */
  siege(t, e, p, S) {
    const q = this.pShot(t, e, { model: 'proj_siege_bolt', speed: 27, left: S.range * 1.5 + 2, r: 0.5, pierce: 99, bolt: true, scale: 1.1 });
    q.onHit = (o) => { if (o.id !== e.id) return; q.kind = 'straight'; const d = this.enemies.has(o.id) ? this.holdEnemy(o, p.hold) : 0; if (d > 0) this.emit({ k: 'pin', id: o.id, x: o.x, z: o.z, dur: d }); };
    q.onEnd = () => { const r = p.r * S.aoe; this.emit({ k: 'quake', x: q.x, z: q.z, r }); this.pBlast(q.x, q.z, r, this.pHit(t, p.land, 'seismic')); };
  },
  /** Artillery Tower: burning arrows go up, and come down over a wide spot in waves. */
  artillery(t, e, p, S) {
    const [x, z] = this.leadTo(e, 0.6), r = p.r * S.aoe, n = Math.max(1, this.rollCount(p.waves)), dur = 0.28 * n; this.emit({ k: 'pVolley', id: t.id, x: t.x, z: t.z, tx: x, tz: z, r, dur });
    for (let i = 0; i < n; i++) this.pending.push({ t: this.t + 0.5 + i * 0.28, fn: () => this.pBlast(x, z, r, this.pHit(t)) });
  },
  /** Snaring Tower: thorns run out and hold as many as the tower can master. */
  snare(t, _, p, S) {
    const n = Math.max(1, this.rollCount(p.vines)), L = [...this.enemiesNear(t.x, t.z, S.radius)].filter((e) => !e.def.portal && dist(e, t) < S.radius + e.r && !(e.vine > this.t)).sort((a, b) => dist(a, t) - dist(b, t)).slice(0, n), hit = this.pHit(t), got = [];
    for (const e of L) {
      const d = this.holdEnemy(e, p.hold), dur = d > 0 ? d : p.hold * 0.6; e.vine = this.t + dur; got.push(e.id);
      for (let k = 0; k * 0.5 < dur; k++) this.pending.push({ t: this.t + 0.15 + k * 0.5, fn: () => { if (this.enemies.has(e.id)) this.damageEnemy(e, hit, t.x, t.z); } });
    }
    if (got.length) this.emit({ k: 'vines', id: t.id, x: t.x, z: t.z, L: got, dur: p.hold }); else t.cd = Math.min(t.cd, 0.4);
  },
  /** Ethereal Bolt Tower: nothing stops the arrow, and it feeds on everyone it passes through. */
  ether(t, e, p, S) {
    const q = this.pShot(t, e, { kind: 'straight', model: 'proj_ether_bolt', speed: 19, left: S.range * 1.6 + 2, r: 0.5, pierce: 99, ghost: true });
    q.onHit = () => { q.hit = { ...q.hit, dmg: q.hit.dmg * (1 + p.grow) }; };
  },
  /** Lightning Rods: the arrow stays in the ground; TICK.rods lets the lightning run between them. */
  rods(t, e, p) {
    const [ex, ez] = this.leadTo(e, 0.35), a = t.turnR = (t.turnR || R() * TAU) + 2.4, x = ex + Math.cos(a) * 1.3, z = ez + Math.sin(a) * 1.3; // (one after another round the target: so it stands between them)
    this.pLob(t, x, z, { model: 'proj_rod', speed: 20, arc: 2, splash: 1.5, hit: this.pHit(t, p.land, 'physical') }).onLand = () => {
      const L = t.rods || (t.rods = []); L.push({ x, z, until: this.t + p.last }); if (L.length > 9) L.shift(); this.emit({ k: 'rod', id: t.id, x, z, dur: p.last, reach: p.reach });
    };
  },
  /** Shatterfrost Tower: a big shard of ice that breaks into small ones. */
  shatter(t, e, p) {
    const q = this.pShot(t, e, { model: 'proj_ice_lance', speed: 17, scale: 0.85, r: 0.4 }); q.hit.chill = { amt: p.slow, dur: 1.6 };
    q.onHit = (o) => {
      const n = Math.min(10, this.rollCount(p.splinters)), seen = new Set([o.id]); this.emit({ k: 'shatterHit', x: o.x, z: o.z });
      for (let i = 0; i < n; i++) {
        const f = this.nearestEnemy(o.x, o.z, p.reach, (v) => !seen.has(v.id)); if (f) seen.add(f.id); const a = f ? Math.atan2(f.z - o.z, f.x - o.x) : R() * TAU;
        this.projs.push({ owner: 'tower', kind: f ? 'homing' : 'straight', child: true, tower: t.id, target: f ? f.id : 0, x: o.x, z: o.z, y: 1, vx: Math.cos(a) * 15, vz: Math.sin(a) * 15, speed: 15, left: p.reach + 1, r: 0.3, model: 'proj_ice_lance', scale: 0.4, color: q.color, size: 0.15, hit: { ...q.hit, dmg: q.hit.dmg * p.share }, hitSet: new Set([o.id]), id: this.nextId++, t: 0 });
      }
    };
  },
  /** Ramshot Tower: thick arrows that throw back whoever they hit (not the same one over and over). */
  ram(t, e, p) {
    const q = this.pShot(t, e, { model: 'proj_ram_arrow', speed: 21, r: 0.4 });
    q.onHit = (o) => { if (!this.enemies.has(o.id) || this.t < (o.pushFree || 0)) return; o.pushFree = this.t + 1.1; const a = Math.atan2(o.z - t.z, o.x - t.x), f = p.push * 9 * (1 - (o.def.knockbackResist || 0)) * (o.boss ? 0.3 : 1); o.kx += Math.cos(a) * f; o.kz += Math.sin(a) * f; this.emit({ k: 'rammed', x: o.x, z: o.z, face: a }); };
  },
  /** Cinder Gate: a ball of fire rolls out and over everyone. */
  wheel(t, e, p, S) {
    const s = Math.min(1.8, Math.sqrt(S.aoe)), q = this.pShot(t, e, { kind: 'straight', model: 'proj_rolling_fire', speed: p.speed, left: S.range * 1.7, r: 0.8 * s, scale: s, pierce: 99, spin: [0, 0, -430] }); q.y = 0.75 * s; let gone = 0;
    q.steer = (dt) => { gone += p.speed * dt; if (gone < 1.4) return; gone -= 1.4; this.grounds.push({ x: q.x, z: q.z, r: 0.85 * s, t: 0, dur: 1.6 + S.lasting.dur, dps: q.hit.dmg * p.trail * S.lasting.dps, type: 'fire', kind: 'fire', tick: 0, src: 'tower' }); };
    q.onEnd = () => { this.emit({ k: 'boom', x: q.x, z: q.z, r: 1.4 * s, color: '#ff7a2a' }); this.pBlast(q.x, q.z, 1.4 * s, { ...q.hit, dmg: q.hit.dmg * 0.5 }); };
  },
  /** Plague Catapult: throws the dead of this place; where one lands, the ground is poisoned. */
  corpse(t, e, p, S) {
    const L = (this.region.monsters || []).filter((m) => (m.minWave || 1) <= Math.max(1, this.wave)).map((m) => this.data.monsters[m.type]).filter((m) => m && !m.fly && !m.portal), m = L[Math.floor(R() * L.length)], [x, z] = this.leadTo(e, 0.8);
    this.pLob(t, x, z, { model: m ? m.model : 'proj_boulder', scale: m ? 0.85 * (m.scale || 1) : 1, speed: 11, arc: 3.4, splash: S.splash, hit: this.pHit(t) }).onLand = () => {
      this.emit({ k: 'corpse', x, z, r: S.splash }); this.grounds.push({ x, z, r: p.r * S.aoe, t: 0, dur: p.last + S.lasting.dur, dps: S.damage * p.pool * S.lasting.dps, type: 'poison', kind: 'poison', tick: 0, src: 'tower', ce: S.ce });
    };
  },
  /** Gravity Well: lifts a few off the ground; the heavier, the harder they come down. */
  gravity(t, e, p, S) {
    const r = p.r * S.aoe, x = e.x, z = e.z, got = [];
    for (const o of [...this.enemiesNear(x, z, r)].filter((q) => !q.def.portal && dist(q, e) < r + q.r).sort((a, b) => dist(a, e) - dist(b, e)).slice(0, Math.max(1, this.rollCount(p.lift)))) {
      const d = this.holdEnemy(o, p.time); if (!(d > 0)) continue; got.push([o.id, Math.round(d * 100) / 100]); const a = Math.atan2(z - o.z, x - o.x), f = dist(o, e) * 3.4; o.kx += Math.cos(a) * f; o.kz += Math.sin(a) * f;
      this.pending.push({ t: this.t + d, fn: () => { if (!this.enemies.has(o.id)) return; const w = 1 + Math.min(2.5, Math.max(0, o.r - 0.4) * 2.2 + (o.armour || 0) / 60), h = this.pHit(t, w); this.emit({ k: 'quake', x: o.x, z: o.z, r: 0.9 + 0.4 * w }); for (const q of [...this.enemiesNear(o.x, o.z, 1.5)]) if (q.id !== o.id && dist(q, o) < 1.4 + q.r) this.damageEnemy(q, { ...h, dmg: h.dmg * 0.35 }, o.x, o.z); this.damageEnemy(o, h, t.x, t.z); } });
    }
    if (got.length) this.emit({ k: 'lift', x, z, r, L: got, id: t.id }); else { t.cd = Math.min(t.cd, 0.6); this.damageEnemy(e, this.pHit(t, 0.4), t.x, t.z); }
  },
  /** Thunder Drum: every fourth beat, lightning strikes everyone who is stunned. */
  drum(t, _, p, S) {
    const n = t.beat = ((t.beat || 0) % 4) + 1, hit = this.pHit(t), r = S.radius; this.emit({ k: 'drum', id: t.id, x: t.x, z: t.z, r, n });
    for (const e of [...this.enemiesNear(t.x, t.z, r)]) if (dist(e, t) < r + e.r) { if (R() < S.stun) this.stunEnemy(e, S.stunDur * Math.max(1, S.stun)); this.damageEnemy(e, hit, t.x, t.z); }
    if (n < 4) return; const big = this.pHit(t, p.bolt, 'lightning');
    this.pending.push({ t: this.t + 0.12, fn: () => { for (const e of [...this.enemiesNear(t.x, t.z, r * 1.3)]) if (dist(e, t) < r * 1.3 + e.r && (e.stunUntil > this.t || e.frozenUntil > this.t)) { this.emit({ k: 'drumBolt', x: e.x, z: e.z }); this.damageEnemy(e, big, t.x, t.z); } } });
  },
  /** Iceberg Thrower: the block stays where it falls: nobody walks through it, no shot flies through it. */
  iceberg(t, e, p, S) {
    const [x, z] = this.leadTo(e, 1.1); this.pLob(t, x, z, { model: 'proj_iceberg', speed: 9, arc: 4.2, splash: S.splash, hit: { ...this.pHit(t), chill: { amt: 0.35, dur: 2 } } }).onLand = () => { this.emit({ k: 'iceberg', x, z, r: S.splash }); this.iceBlock(t, x, z, p); };
  },
  /** Fate Orb Tower: another element every time, and a gift for any friend it falls on. */
  fate(t, e, p, S) {
    const ty = TYPES[Math.floor(R() * TYPES.length)], col = (this.G.damageColors || {})[ty] || '#ffffff', [x, z] = this.leadTo(e, 0.7), r = S.splash;
    this.pLob(t, x, z, { model: null, size: 0.42, color: col, speed: 11, arc: 3, splash: r, hit: this.pHit(t, 1, ty) }).onLand = () => { this.emit({ k: 'fate', x, z, r, color: col }); this.gifts(x, z, r * 1.25, p.gift); };
  },
  /** Gasworks: a cloud that weakens; fire blows it up. */
  gas(t, e, p, S) {
    const [x, z] = this.leadTo(e, 0.7), r = p.r * S.aoe; this.pLob(t, x, z, { model: 'proj_gas_flask', speed: 11, arc: 3, splash: 0.6, hit: this.pHit(t, 0.1, 'poison') }).onLand = () => {
      const tick = this.pHit(t, p.tick, 'poison'); this.gasN = (this.gasN || 0) + 1;
      this.grounds.push({ x, z, r, t: 0, dur: p.last + S.lasting.dur, dps: 0, kind: 'gas', tick: 0, src: 'tower', boom: this.pHit(t), fn: (g, step, L) => { for (const q of L) { this.weakenEnemy(q, Math.min(p.max, (this.t < q.weakUntil ? q.weakAmt : 0) + p.weak * step), 1.4); this.damageEnemy(q, { ...tick, dmg: tick.dmg * step }, undefined, undefined, { dot: true, noCrit: true }); } } });
    };
  },
  /** Sunlens: the ray gets hotter the longer it stays on one. */
  lens(t, e, p, S) {
    const H = t.heat && t.heat.id === e.id && this.t - t.heat.at < 1 ? t.heat : (t.heat = { id: e.id, n: 0 }); H.at = this.t; const k = Math.min(p.max, 1 + H.n); H.n += (p.heat / S.rate) * (1 + (t.aura ? t.aura.rate : 0));
    this.emit({ k: 'beam', id: t.id, e: e.id, x: e.x, z: e.z, h: Math.round((100 * (k - 1)) / Math.max(0.1, p.max - 1)) / 100 }); this.damageEnemy(e, this.pHit(t, k), t.x, t.z);
  },
  /** Plasma Forge: a slow ball that drifts towards the monsters and strikes everyone near it. */
  plasma(t, e, p, S) {
    const q = this.pShot(t, e, { kind: 'straight', model: 'proj_plasma', speed: p.speed, left: 99, r: 0, scale: 1 }), end = this.t + p.life; q.y = 1.15; q.noHit = true; let next = this.t + 0.3;
    q.steer = (dt) => {
      const o = this.nearestEnemy(q.x, q.z, 12); if (o) { const a = Math.atan2(o.z - q.z, o.x - q.x), v = dist(o, q) < 1 ? 0.2 : p.speed, k = Math.min(1, dt * 1.6); q.vx += (Math.cos(a) * v - q.vx) * k; q.vz += (Math.sin(a) * v - q.vz) * k; }
      if (this.t >= next) { next += 0.45; const r = p.r * S.aoe, L = [...this.enemiesNear(q.x, q.z, r)].filter((f) => !f.def.portal && dist(f, q) < r + f.r).sort((a, b) => dist(a, q) - dist(b, q)).slice(0, Math.max(1, this.rollCount(p.arcs))); for (const f of L) { this.emit({ k: 'arc', x: q.x, y: 1.2, z: q.z, tx: f.x, tz: f.z, c: 1 }); this.damageEnemy(f, q.hit, q.x, q.z); } }
      if (this.t > end) q.left = 0;
    };
    q.onEnd = () => { this.emit({ k: 'plasmaEnd', x: q.x, z: q.z, r: 1.8 }); this.pBlast(q.x, q.z, 1.8, { ...q.hit, dmg: q.hit.dmg * 1.5 }); };
  },
  /** Geyser: fire and frost in turns; whoever has both on him bursts into steam. */
  geyser(t, e, p, S) {
    t.hot = !t.hot; const hot = t.hot, [x, z] = this.leadTo(e, 0.5), r = p.r * S.aoe, now = () => this.t; this.emit({ k: 'geyser', x, z, r, hot: hot ? 1 : 0, dur: 0.5 });
    this.pending.push({ t: this.t + 0.5, fn: () => {
      const hit = this.pHit(t, 1, hot ? 'fire' : 'cold'); let bursts = 0;
      for (const o of [...this.enemiesNear(x, z, r)]) {
        if (dist(o, { x, z }) > r + o.r || o.def.portal) continue; const both = hot ? now() < o.slowUntil || now() < o.gCold : (now() < o.burnUntil && o.burnDps > 0) || now() < o.gHot; o[hot ? 'gHot' : 'gCold'] = now() + 7; this.damageEnemy(o, hit, x, z); if (!hot && this.enemies.has(o.id)) this.slowEnemy(o, 0.35, 2.5);
        if (!both || bursts >= 4) continue; bursts++; o.gHot = o.gCold = 0; o.slowUntil = Math.min(o.slowUntil, now()); const at = { x: o.x, z: o.z }; this.emit({ k: 'steam', x: at.x, z: at.z, r: 2 }); this.pBlast(at.x, at.z, 1.8, this.pHit(t, p.burst, 'fire'));
        this.grounds.push({ x: at.x, z: at.z, r: 2, t: 0, dur: p.last, dps: 0, kind: 'steam', tick: 0, src: 'tower', fn: (g, step, L) => { for (const q of L) { q.blind = this.t + 0.8; q.miss = Math.min(0.85, p.miss); } } });
      }
    } });
  },
  /** Blightbolt Tower: a burst of green lightning forwards. */
  blight(t, e, p, S) {
    const face = Math.atan2(e.z - t.z, e.x - t.x), half = (Math.min(170, p.arc) * Math.PI) / 360, hit = this.pHit(t); this.emit({ k: 'blight', id: t.id, x: t.x, z: t.z, face, r: S.range, arc: p.arc });
    for (const o of [...this.enemiesNear(t.x, t.z, S.range)]) { const d = dist(o, t); if (d > S.range + o.r) continue; let a = Math.atan2(o.z - t.z, o.x - t.x) - face; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > half + Math.atan2(o.r, d)) continue; this.weakenEnemy(o, p.weak, p.last); this.damageEnemy(o, hit, t.x, t.z); }
  },
  /** Acid Rain Tower and Hailstorm Tower: a cloud over a spot. */
  rain(t, e, p, S) {
    const [x, z] = this.leadTo(e, 0.6), hit = this.pHit(t), A = t.def.attack; this.emit({ k: 'cloudUp', id: t.id, x: t.x, z: t.z, tx: x, tz: z, r: p.r * S.aoe, kind: A.cloud });
    this.pending.push({ t: this.t + 0.45, fn: () => this.grounds.push({ x, z, r: p.r * S.aoe, t: 0, dur: p.last + S.lasting.dur, dps: 0, kind: A.cloud, tick: 0, src: 'tower', fn: (g, step, L) => { for (const q of L) { if (p.slow) this.slowEnemy(q, Math.min(0.75, p.slow), 1.2); if (p.shred) q.shred = Math.min(q.armour + 40, q.shred + p.shred * step); this.damageEnemy(q, { ...hit, dmg: hit.dmg * step * 2 }, undefined, undefined, { noFx: true }); } } }) });
  },
  /** Overload Spire: a weak bolt that links one after another, then all of them blow up. */
  overload(t, e, p, S) {
    const L = [e], weak = this.pHit(t, p.weak, 'lightning'), n = Math.max(3, Math.round(p.time / 0.25)), most = Math.max(2, this.rollCount(p.links)), live = () => L.filter((q) => this.enemies.has(q.id));
    for (let i = 0; i < n; i++) this.pending.push({ t: this.t + i * 0.25, fn: () => {
      const on = live(); if (!on.length) return; if (i && L.length < most) { const last = on[on.length - 1], f = this.nearestEnemy(last.x, last.z, p.reach, (q) => !L.includes(q)) || this.nearestEnemy(on[0].x, on[0].z, p.reach, (q) => !L.includes(q)); if (f) { L.push(f); on.push(f); } }
      this.emit({ k: 'link', id: t.id, x: t.x, z: t.z, L: on.map((q) => q.id) }); for (const q of on) this.damageEnemy(q, weak, t.x, t.z, { noFx: true });
    } });
    this.pending.push({ t: this.t + n * 0.25 + 0.05, fn: () => {
      const on = live(); if (!on.length) return; const r = p.r * S.aoe, hit = this.pHit(t, 1 + p.per * (on.length - 1), 'arcane'), at = on.map((q) => [Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10]), seen = new Set(); this.emit({ k: 'overload', L: at, r });
      for (const [x, z] of at) for (const q of [...this.enemiesNear(x, z, r)]) if (!seen.has(q.id) && Math.hypot(q.x - x, q.z - z) < r + q.r) { seen.add(q.id); this.damageEnemy(q, hit, x, z); }
    } });
  },
};

/* ------------------------------------------------------------- what works all the time */

const TICK = {
  rods(t, dt, S) {
    if (!t.rods || !t.rods.length) return; t.rods = t.rods.filter((q) => q.until > this.t); t.rodT = (t.rodT || 0) - dt; if (t.rodT > 0 || t.rods.length < 2) return; t.rodT = 0.5; const p = S.p, L = rodPairs(t.rods, p.reach), hit = this.pHit(t), struck = new Set(), arcs = [];
    for (const [a, b] of L) { let any = false; this.forNear((a.x + b.x) / 2, (a.z + b.z) / 2, dist(a, b) / 2 + 2, (e) => { if (e.def.portal || offLine(e.x, e.z, a.x, a.z, b.x, b.z) > 0.55 + e.r) return; any = true; struck.add(e); }); if (any) arcs.push([a.x, a.z, b.x, b.z].map((v) => Math.round(v * 10) / 10)); }
    if (arcs.length) this.emit({ k: 'rodArc', id: t.id, L: arcs }); for (const e of struck) if (this.enemies.has(e.id)) this.damageEnemy(e, hit, t.x, t.z);
  },
  /** Falconer's Lodge: finish off the nearly dead, fetch what lies about, look after the hero, or simply hunt. */
  falcon(t, dt, S, rm) {
    t.cd -= dt * rm; if (t.cd > 0 || this.t - t.built < 0.6) return; const p = S.p, P = this.players.get(t.owner) || this.P; let any = false;
    for (let i = Math.max(1, this.rollCount(p.birds)); i > 0; i--) {
      const weak = this.nearestEnemy(t.x, t.z, S.range, (e) => e.hp < e.maxHp * p.low && !(e.prey > this.t)), go = (x, z, job, fn, id) => { const dur = Math.max(0.25, Math.hypot(x - t.x, z - t.z) / 15); any = true; this.emit({ k: 'falcon', id: t.id, x, z, job, dur, e: id || 0 }); this.pending.push({ t: this.t + dur, fn }); };
      const strike = (e, mul) => { e.prey = this.t + 1.2; go(e.x, e.z, 'strike', () => { if (this.enemies.has(e.id)) this.damageEnemy(e, this.pHit(t, mul), t.x, t.z); }, e.id); };
      if (weak) { strike(weak, p.kill); continue; }
      const D = P ? this.drops.filter((d) => d.owner === P.pid && !d.fly && !d.bird && d.age > 0.4 && Math.hypot(d.x - t.x, d.z - t.z) < S.range) : [];
      if (D.length && !P.hero.dead) { const a = D[0], L = D.filter((d) => Math.hypot(d.x - a.x, d.z - a.z) < 2.5).slice(0, 6); for (const d of L) d.bird = true; go(a.x, a.z, 'fetch', () => { for (const d of L) { if (d.mat === 'gold') d.amount = Math.max(d.amount, Math.round(d.amount * (1 + p.more))); d.fly = true; } }); continue; }
      const hurt = this.heroes().filter((h) => !h.dead && h.hp < h.maxHp * 0.85 && dist(h, t) < S.range).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt) { go(hurt.x, hurt.z, 'heal', () => { if (hurt.dead) return; const v = Math.min(hurt.maxHp - hurt.hp, hurt.maxHp * p.heal); hurt.hp += v; this.emit({ k: 'healT', x: hurt.x, z: hurt.z, v: Math.round(v) }); }); continue; }
      const e = this.nearestEnemy(t.x, t.z, S.range, (q) => !(q.prey > this.t)); if (e) strike(e, 1);
    }
    t.cd = any ? 1 / (S.rate * (1 + (t.aura ? t.aura.rate : 0))) : 0.3;
  },
  /** Rockfall Bastion: a load of rocks for whoever stands next to it. */
  rockfall(t, dt, S, rm) {
    const p = S.p; t.loads = Math.min(p.loads, (t.loads === undefined ? 1 : t.loads) + dt * rm * S.rate); t.cd -= dt; if (t.loads < 1 || t.cd > 0 || this.t - t.built < 0.6) return; const near = this.tile / 2 + 1.3, e = this.nearestEnemy(t.x, t.z, near + 0.6, (q) => Math.max(Math.abs(q.x - t.x), Math.abs(q.z - t.z)) < near + q.r * 0.6); if (!e) { t.cd = 0.15; return; }
    t.loads -= 1; t.cd = 0.9; const a = Math.atan2(e.z - t.z, e.x - t.x), x = t.x + Math.cos(a) * 1.9, z = t.z + Math.sin(a) * 1.9, r = p.r * S.aoe; this.emit({ k: 'rockfall', id: t.id, x, z, r, left: Math.floor(t.loads), wait: (1 - (t.loads % 1)) / S.rate });
    this.pending.push({ t: this.t + 0.35, fn: () => { this.emit({ k: 'quake', x, z, r }); this.pBlast(x, z, r, this.pHit(t), (q) => this.stunEnemy(q, 0.4)); } });
  },
  /** Blazing Palisade: burns for a while after a blow. */
  pyre(t, dt, S) {
    if (!(t.lit > this.t)) return; t.burnT = (t.burnT || 0) - dt; if (t.burnT > 0) return; t.burnT = 0.5; const r = this.tile / 2 + S.p.r * S.aoe, hit = this.pHit(t);
    for (const e of [...this.enemiesNear(t.x, t.z, r + 1)]) if (Math.max(Math.abs(e.x - t.x), Math.abs(e.z - t.z)) < r + e.r) this.damageEnemy(e, hit, t.x, t.z);
  },
  /** Aegis Shrine: a shield for everyone on our side. */
  aegis(t, dt, S, rm) {
    t.cd -= dt * rm; if (t.cd > 0 || this.t - t.built < 0.6) return; t.cd = 1 / S.rate; const p = S.p, k = p.shield * S.power, until = this.t + p.last, ids = [], who = [];
    for (const q of this.towers.values()) if (!q.def.hidden && dist(q, t) <= S.range + 0.6) { q.sh = { v: Math.max(q.sh && q.sh.until > this.t ? q.sh.v : 0, q.maxHp * k), until }; ids.push(q.id); }
    for (const h of this.heroes()) if (!h.dead && dist(h, t) <= S.range) { h.shield = Math.max(h.shieldUntil > this.t ? h.shield || 0 : 0, h.maxHp * k); h.shieldUntil = Math.max(h.shieldUntil || 0, until); who.push([Math.round(h.x * 10) / 10, Math.round(h.z * 10) / 10]); }
    for (const m of this.minions.values()) if (!m.down && !m.decoy && dist(m, t) <= S.range) { m.sh = { v: Math.max(m.sh && m.sh.until > this.t ? m.sh.v : 0, m.maxHp * k), until }; who.push([Math.round(m.x * 10) / 10, Math.round(m.z * 10) / 10]); }
    this.emit({ k: 'aegis', id: t.id, x: t.x, z: t.z, r: S.range, ids, who, dur: p.last });
  },
  /** Dynamo Shrine: one tower at a time works beyond its limits. */
  dynamo(t, dt, S, rm) {
    t.cd -= dt * rm; if (t.cd > 0 || this.t - t.built < 0.6) return; const p = S.p, L = [...this.towers.values()].filter((q) => q !== t && q.def.attack && q.def.attack.type !== 'field' && dist(q, t) <= S.range + 0.6), fresh = L.filter((q) => !(q.od && q.od.until > this.t)); if (!L.length) { t.cd = 0.5; return; }
    t.cd = 1 / S.rate; for (let i = Math.max(1, this.rollCount(p.count)); i > 0; i--) { const from = fresh.length ? fresh : L, q = from.splice(Math.floor(R() * from.length), 1)[0]; if (!q) break; this.surge(q, p.boost * S.power, p.last); this.emit({ k: 'surge', id: q.id, from: t.id, x: q.x, z: q.z, dur: p.last }); }
  },
};
/** Each rod and the two nearest to it: [[a, b], ...], every pair once. */
export function rodPairs(L, reach) {
  const out = []; for (let i = 0; i < L.length; i++) { const N = L.map((q, j) => [j, dist(q, L[i])]).filter(([j, d]) => j !== i && d <= reach && d > 0.3).sort((a, b) => a[1] - b[1]).slice(0, 2); for (const [j] of N) if (!out.some(([a, b]) => (a === L[i] && b === L[j]) || (a === L[j] && b === L[i]))) out.push([L[i], L[j]]); } return out;
}

export const prestigeMethods = {
  /* ------------------------------------------------------------- called by js/world.js */

  prestigeFire(t, tgt) { const A = t.def.attack, S = t.S, L = A.single ? [tgt] : this.moreTargets(t, tgt); if (!A.quiet) this.emit({ k: 'shot', id: t.id, type: t.type, sound: A.sound, x: t.x, z: t.z }); for (const e of L) FIRE[A.way].call(this, t, e, S.p, S); },
  /** Every step. True: this tower does not aim and shoot like the others. */
  prestigeTick(t, dt, rm) { const w = t.S.way, f = TICK[w]; if (f) f.call(this, t, dt, t.S, rm); return !t.def.attack || t.def.attack.type === 'field'; },
  /** The tower that goes for the biggest one. */
  biggest(t, tgt, range, ok) { let best = tgt; this.forNear(t.x, t.z, range * this.carryMost(), (e) => { if (!e.def.portal && e.maxHp > best.maxHp && ok(e) && this.towerSees(t, e, range)) best = e; }); return best; },

  /** Four times a second: the fields that lie over the map. this.pf: what they are, or null when there is none. */
  updatePrestige(dt) {
    this.pfT = (this.pfT || 0) - dt; if (this.pf) this.fences(dt); if (this.pfT > 0) return; this.pfT = BEAT;
    const F = { hour: [], venom: [], hearth: [], garden: [], sanct: [], cit: [], tesla: 0 }, K = { hourglass: 'hour', venomlight: 'venom', hearth: 'hearth', garden: 'garden', sanctum: 'sanct', citadel: 'cit' }; let any = false;
    for (const t of this.towers.values()) { if (!t.def.prestige || !t.S) continue; any = true; const k = K[t.S.way]; if (k) F[k].push(t); if (t.S.way === 'tesla') F.tesla++; }
    if (!any) { if (this.pf) { for (const t of this.towers.values()) t.cit = null; for (const h of this.heroes()) h.hearth = 0; for (const m of this.minions.values()) m.hearth = 0; } this.pf = null; return; }
    this.pf = F; const within = (t, o) => dist(o, t) <= t.S.range + 0.4;
    for (const t of F.hour) for (const e of this.enemiesNear(t.x, t.z, t.S.range)) if (!e.def.portal && within(t, e)) { const s = this.sand(t) * (e.boss ? 0.6 : 1); this.slowEnemy(e, s, BEAT * 2); e.cd += BEAT * s; }
    for (const t of F.venom) if (t.S.p.weak > 0) for (const e of this.enemiesNear(t.x, t.z, t.S.range)) if (!e.def.portal && within(t, e)) this.weakenEnemy(e, t.S.p.weak, BEAT * 2);
    const warm = (o) => { let v = 0; for (const t of F.hearth) if (within(t, o)) v = Math.max(v, t.S.p.share * t.S.power); return v; };
    for (const h of this.heroes()) h.hearth = h.dead ? 0 : warm(h);
    for (const m of this.minions.values()) { m.hearth = warm(m); if (m.down && m.hearth && m.downUntil) for (const t of F.hearth) if (within(t, m)) { m.downUntil -= BEAT * t.S.p.wake; break; } }
    for (const t of F.garden) this.gardenGives(t); this.joinWalls(F.cit);
  },
  /** How much slower time runs under an Hourglass Spire. */
  sand(t) { return Math.min(0.75, t.S.p.slow * t.S.power); },
  timeAt(x, z) { let s = 0; for (const t of this.pf.hour) if (Math.hypot(x - t.x, z - t.z) <= t.S.range) s = Math.max(s, this.sand(t)); return 1 - s; },

  /** Something hits a monster (damageEnemy): what the fields add to it. comps: [[type, share], ...]. */
  fieldAdds(e, hit, comps, opts) {
    const F = this.pf; for (const t of F.garden) if (t.S.p.rot > 0 && dist(e, t) <= t.S.range + e.r) { for (const c of comps) if (c[0] === 'poison') c[1] *= 1 + t.S.p.rot; break; } if (opts.dot) return;
    if (F.hearth.length && hit.src === 'hero') { const P = this.players.get(hit.pid), o = hit.merc ? [...this.minions.values()].find((m) => m.owner === hit.pid && m.merc) : P && P.hero; if (o && o.hearth > 0) { comps.push(['fire', o.hearth]); } }
    if (F.venom.length) { let g = 0; for (const t of F.venom) if (dist(e, t) <= t.S.range + e.r) g = Math.max(g, t.S.p.gain * t.S.power); if (g > 0) for (const [ty, share] of [...comps]) if (ty === 'arcane') comps.push(['poison', share * g]); }
  },
  /** Fire reaches a cloud of gas. */
  igniteGas(x, z) {
    for (const g of this.grounds) if (g.kind === 'gas' && !g.lit && Math.hypot(g.x - x, g.z - z) < g.r + 0.3) {
      g.lit = true; this.pending.push({ t: this.t + 0.12, fn: () => { g.dur = g.t; this.emit({ k: 'gasBoom', x: g.x, z: g.z, r: g.r }); this.pBlast(g.x, g.z, g.r, g.boom); for (const q of this.grounds) if (q.kind === 'gas' && !q.lit && dist(q, g) < q.r + g.r) this.igniteGas(q.x, q.z); } });
    }
  },
  /** Poison did its work on a monster inside a Blood Garden. */
  bleed(e, d) { for (const t of this.pf.garden) if (dist(e, t) <= t.S.range + e.r) t.pool = (t.pool || 0) + d * t.S.p.share * t.S.power; },
  gardenGives(t) {
    t.giveT = (t.giveT || 0) - BEAT; if (t.giveT > 0 || !(t.pool > 1)) return; t.giveT = 1; const L = [];
    for (const q of this.towers.values()) if (q.hp < q.maxHp - 0.5 && !q.def.hidden && dist(q, t) <= t.S.range + 0.6) L.push(q); for (const h of this.heroes()) if (!h.dead && h.hp < h.maxHp - 0.5 && dist(h, t) <= t.S.range) L.push(h); for (const m of this.minions.values()) if (!m.down && !m.decoy && m.hp < m.maxHp - 0.5 && dist(m, t) <= t.S.range) L.push(m);
    if (!L.length) { t.pool = Math.min(t.pool, t.maxHp * 0.5); return; } const each = t.pool / L.length; t.pool = 0; for (const o of L) { const v = Math.min(o.maxHp - o.hp, each); o.hp += v; this.emit({ k: 'healT', x: o.x, z: o.z, v: Math.round(v) }); } this.emit({ k: 'garden', id: t.id, x: t.x, z: t.z, L: L.slice(0, 8).map((o) => [Math.round(o.x * 10) / 10, Math.round(o.z * 10) / 10]) });
  },

  /** A tower is hit (damageTower): what is left of the blow. */
  prestigeHurt(t, d, attacker, ranged) {
    if (t.iced > this.t) return 0; if (t.sh) { if (t.sh.until > this.t && t.sh.v > 0) { const a = Math.min(t.sh.v, d); t.sh.v -= a; d -= a; } else t.sh = null; }
    const w = t.S.way, p = t.S.p; if (!w || !(d > 0)) return d;
    if (w === 'pyre' && !(t.ready > this.t)) { t.lit = this.t + p.burn; t.ready = t.lit + p.wait; t.burnT = 0; this.emit({ k: 'pyre', id: t.id, x: t.x, z: t.z, dur: p.burn }); }
    if (w === 'miasma' && !(t.ready > this.t)) { t.ready = this.t + p.wait; const r = p.r * t.S.aoe, hit = this.pHit(t); this.emit({ k: 'miasma', id: t.id, x: t.x, z: t.z, r }); this.grounds.push({ x: t.x, z: t.z, r, t: 0, dur: p.last + t.S.lasting.dur, dps: hit.dmg * t.S.lasting.dps, type: 'poison', kind: 'poison', tick: 0, src: 'tower', ce: t.S.ce }); }
    if (w === 'veil' && ranged) { this.emit({ k: 'veil', id: t.id, x: t.x, z: t.z }); if (p.mirror > 0 && attacker && this.enemies.has(attacker.id)) this.damageEnemy(attacker, this.pHit(t, 0, 'arcane', d * p.mirror), t.x, t.z, { noCrit: true }); }
    return d;
  },
  /** Walls joined to a Citadel: everyone carries a share of the blow. True: done. */
  sharedHurt(t, d) { const G = t.cit; if (!G || G.L.length < 2) return false; const L = G.L.filter((q) => this.towers.has(q.id)), max = L.reduce((a, q) => a + q.maxHp, 0); for (const q of L) { q.hp -= (d * q.maxHp) / max; q.lastHit = this.t; if (q.hp <= 0 && !this.saved(q)) this.removeTower(q, true); } return true; },
  joinWalls(C) {
    for (const t of this.towers.values()) t.cit = null; const isWall = (q) => q && q.def.wall && !q.def.hidden && !q.def.walkable;
    for (const c of C) {
      if (c.cit) { c.cit.mend = Math.max(c.cit.mend, c.S.p.mend * c.S.power); continue; } const L = [c], seen = new Set([c.id]); // (all walls that touch it, and those that touch them)
      for (let k = 0; k < L.length && L.length < 80; k++) for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const i = L[k].i + di, j = L[k].j + dj; if (!this.inGrid(i, j)) continue; const q = this.towers.get(this.towerAt[j * this.N + i]); if (isWall(q) && !seen.has(q.id)) { seen.add(q.id); L.push(q); } }
      const G = { L, mend: c.S.p.mend * c.S.power }; for (const q of L) q.cit = G;
    }
    for (const G of new Set(C.map((c) => c.cit))) { let hp = 0, max = 0; for (const q of G.L) { hp += q.hp; max += q.maxHp; } const f = Math.min(1, hp / max + G.mend * BEAT); if (G.L.length > 1 || f < 1) for (const q of G.L) { if (Math.abs(q.hp / q.maxHp - f) > 0.02) this.wallsChanged = true; q.hp = q.maxHp * f; } }
  },
  /** Would this tower fall? A Frost Sanctum near it may close the ice round it. */
  saved(t) {
    if (!this.pf || !this.pf.sanct.length || t.def.hidden || t.saved > this.t) return false; const s = this.pf.sanct.find((q) => q !== t && this.towers.has(q.id) && dist(q, t) <= q.S.range + 0.6); if (!s) return false; const p = s.S.p;
    t.hp = t.maxHp * Math.min(0.9, p.back * s.S.power); t.iced = this.t + p.ice; t.saved = this.t + p.again; this.wallsChanged = true; this.emit({ k: 'iced', id: t.id, x: t.x, z: t.z, dur: p.ice }); for (const e of [...this.enemiesNear(t.x, t.z, 2.6)]) if (dist(e, t) < 2.6 + e.r) this.freezeEnemy(e, 1); return true;
  },
  /** A Glacier Wall broke: it freezes who stands there, and grows again. */
  glacierFalls(t) {
    const p = t.S.p, r = p.r * t.S.aoe, hit = this.pHit(t); this.emit({ k: 'glacier', x: t.x, z: t.z, r, wait: p.regrow }); for (const e of [...this.enemiesNear(t.x, t.z, r)]) if (dist(e, t) < r + e.r) { this.freezeEnemy(e, p.freeze); this.damageEnemy(e, hit, t.x, t.z); }
    const again = (n) => this.pending.push({ t: this.t + (n ? 1 : p.regrow), fn: () => {
      if (this.canBuildAt(t.i, t.j) || this.heroes().some((h) => !h.dead && Math.abs(h.x - t.x) < this.tile / 2 + h.r && Math.abs(h.z - t.z) < this.tile / 2 + h.r)) { if (n < 40) again(n + 1); return; }
      const q = this.makeTower({ id: this.nextId++, type: t.type, i: t.i, j: t.j, owner: t.owner, invested: t.invested, stones: t.stones, levels: t.levels, specials: t.specials, built: this.t }); this.recalcTower(q, true); q.hp = q.maxHp * p.back; this.placeTower(q); this.emit({ k: 'regrow', id: q.id, x: q.x, z: q.z });
    } }); again(0);
  },

  /** Tesla Fences: which posts are joined: [[a, b], ...]. Also asked by the picture on every device. */
  teslaLinks() {
    const T = [...this.towers.values()].filter((t) => t.S && t.S.way === 'tesla'), out = []; if (T.length < 2) return out;
    for (const a of T) for (const [b] of T.filter((b) => b !== a).map((b) => [b, dist(a, b)]).filter(([b, d]) => d <= Math.max(a.S.p.link, b.S.p.link) + 0.01).sort((p, q) => p[1] - q[1]).slice(0, 3)) if (!out.some(([p, q]) => (p === a && q === b) || (p === b && q === a)) && this.shotClear(a.x, a.z, b.x, b.z)) out.push([a, b]);
    return out;
  },
  fences(dt) {
    if (!this.pf.tesla) return; this.fenceT = (this.fenceT || 0) - dt; if (this.fenceT > 0) return; this.fenceT = 0.4; const struck = new Map();
    for (const [a, b] of this.teslaLinks()) { const t = a.S.damage >= b.S.damage ? a : b; let n = 0; this.forNear((a.x + b.x) / 2, (a.z + b.z) / 2, dist(a, b) / 2 + 2, (e) => { if (e.def.portal || offLine(e.x, e.z, a.x, a.z, b.x, b.z) > 0.5 + e.r) return; n++; if (!struck.has(e)) struck.set(e, t); }); if (n) this.emit({ k: 'fence', a: a.id, b: b.id }); }
    for (const [e, t] of struck) { if (!this.enemies.has(e.id)) continue; if (!(e.teslaT > this.t)) { e.teslaT = this.t + 3; this.stunEnemy(e, t.S.p.stun); } this.damageEnemy(e, this.pHit(t), t.x, t.z); }
  },

  /* ------------------------------------------------------------- helpers */

  /** A blow of this tower: mul times its damage, as another type if need be. flat: exactly this much. */
  pHit(t, mul = 1, type = '', flat = 0) {
    const S = t.S, A = t.def.attack || t.def.power, O = t.od, ty = type || A.damageType || 'physical', main = ty === (A.damageType || 'physical');
    const h = t.def.attack ? this.towerHit(t) : { dmg: S.damage * (O ? 1 + O.dmg : 1), crit: S.crit, critMul: S.critMul, kb: 0, src: 'tower', tower: t.id, ce: S.ce, extra: S.extra }; h.type = ty; h.dmg = flat || h.dmg * mul; h.extra = main ? [...(S.extra || []), ...(S.also || [])] : []; return h;
  },
  /** Everyone within r of a spot is hit once. */
  pBlast(x, z, r, hit, then) { for (const e of [...this.enemiesNear(x, z, r)]) if (Math.hypot(e.x - x, e.z - z) < r + e.r) { this.damageEnemy(e, hit, x, z); if (then && this.enemies.has(e.id)) then(e); } },
  /** Where a monster will be in a moment. */
  leadTo(e, s) { const v = e.stunUntil > this.t || e.frozenUntil > this.t ? 0 : (e.moving || 0) * s * 0.85; return [e.x + Math.cos(e.face) * v, e.z + Math.sin(e.face) * v]; },
  pShot(t, e, o) {
    const a = Math.atan2(e.z - t.z, e.x - t.x), v = o.speed, q = { owner: 'tower', kind: 'homing', tower: t.id, target: e.id, x: t.x + Math.cos(a) * 0.6, z: t.z + Math.sin(a) * 0.6, y: 2.3, vx: Math.cos(a) * v, vz: Math.sin(a) * v, left: t.S.range * 1.8 + 4, r: 0.35, scale: 1, color: t.def.attack.color, size: 0.2, hit: this.pHit(t), child: true, hitSet: new Set(), id: this.nextId++, t: 0, ...o }; this.projs.push(q); return q;
  },
  pLob(t, x, z, o) { const d = Math.hypot(x - t.x, z - t.z), q = { owner: 'tower', kind: 'lob', tower: t.id, sx: t.x, sz: t.z, sy: 2.4, ex: x, ez: z, x: t.x, z: t.z, y: 2.4, t: 0, dur: Math.max(0.35, d / o.speed), arc: 3, scale: 1, color: t.def.attack.color, size: 0.2, stun: t.S.stun, stunDur: t.S.stunDur, id: this.nextId++, ...o }; this.projs.push(q); return q; },
  /** Holds a monster in its place. The same one cannot be held again and again: for some seconds it shakes everything off. Returns how long it is held (0: not at all). */
  holdEnemy(e, dur) { if (e.def.portal || this.t < (e.holdFree || 0)) return 0; if (e.boss) dur *= 0.35; e.stunUntil = Math.max(e.stunUntil, this.t + dur); e.holdFree = this.t + dur + 2.5; return dur; },
  weakenEnemy(e, amt, dur) { e.weakAmt = Math.max(this.t < e.weakUntil ? e.weakAmt : 0, Math.min(0.7, amt)); e.weakUntil = Math.max(e.weakUntil, this.t + dur); },
  /** A tower works harder for a while (as with the Engineer's Tower Overdrive). */
  surge(q, k, dur) { const o = q.od && q.od.until > this.t ? q.od : { guardUntil: 0, armour: 0, resist: 0, crit: 0, mend: 0, chain: 0, left: 0, dmg: 0, rate: 0, turn: 0, until: 0 }; q.od = { ...o, until: Math.max(o.until, this.t + dur), dmg: Math.max(o.dmg, k), rate: Math.max(o.rate, k), turn: Math.max(o.turn, 0.5) }; },
  /** The Fate Orb falls on friends. */
  gifts(x, z, r, k) {
    const near = (o) => Math.hypot(o.x - x, o.z - z) < r + (o.r || 0.8), pick = (L) => L[Math.floor(R() * L.length)], tell = (o, what) => this.emit({ k: 'gift', x: o.x, z: o.z, what }), heal = (o, v) => { const d = Math.min(o.maxHp - o.hp, v); o.hp += d; this.emit({ k: 'healT', x: o.x, z: o.z, v: Math.round(d) }); };
    for (const h of this.heroes()) if (!h.dead && near(h)) { const w = pick(['heal', 'shield', 'might']); tell(h, w); if (w === 'heal') heal(h, h.maxHp * 0.12 * k); else if (w === 'shield') { h.shield = Math.max(h.shieldUntil > this.t ? h.shield || 0 : 0, h.maxHp * 0.15 * k); h.shieldUntil = this.t + 8; } else h.boon = { until: this.t + 8, dmg: 0.25 * k }; }
    for (const m of this.minions.values()) if (!m.down && !m.decoy && near(m)) { const w = pick(['heal', 'shield']); tell(m, w); if (w === 'heal') heal(m, m.maxHp * 0.15 * k); else m.sh = { v: m.maxHp * 0.15 * k, until: this.t + 8 }; }
    for (const q of this.towers.values()) if (!q.def.hidden && near(q)) { const w = pick(q.def.attack && q.def.attack.type !== 'field' ? ['heal', 'haste'] : ['heal']); tell(q, w); if (w === 'heal') heal(q, q.maxHp * 0.12 * k); else this.surge(q, 0.25 * k, 6); }
  },
  /** A block of ice that stands in the way (a hidden tower, like the Mage's walls of earth). */
  iceBlock(t, x, z, p) {
    if (!this.data.towers.ice_block) return; const T = this.tile; let best = null, bd = 1e9;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const i = this.tileOf(x) + di, j = this.tileOf(z) + dj; if (!this.inGrid(i, j) || this.cells[j * this.N + i] !== FREE || this.towerAt[j * this.N + i]) continue; const wx = this.tx(i), wz = this.tx(j); if (this.heroes().some((o) => !o.dead && Math.abs(o.x - wx) < T / 2 + o.r && Math.abs(o.z - wz) < T / 2 + o.r)) continue; const d = Math.hypot(wx - x, wz - z); if (d < bd) { bd = d; best = [i, j, wx, wz]; } }
    if (!best) return; const [i, j, wx, wz] = best;
    for (const e of this.enemies.values()) if (!e.def.portal && Math.abs(e.x - wx) < T / 2 + e.r && Math.abs(e.z - wz) < T / 2 + e.r) { const a = Math.atan2(e.z - wz, e.x - wx) || R() * TAU, s = T * 0.72 + e.r; e.x = wx + Math.cos(a) * s; e.z = wz + Math.sin(a) * s; this.collide(e, true); }
    const L = (t.blocks || []).filter((id) => this.towers.has(id)); while (L.length >= 3) { const old = this.towers.get(L.shift()); if (old) this.removeTower(old, true); }
    const b = this.makeTower({ id: this.nextId++, type: 'ice_block', i, j, owner: t.owner, invested: 0, built: this.t }); this.recalcTower(b, true); b.maxHp = b.hp = t.S.damage * p.tough; b.expires = this.t + p.last; b.summoned = true; this.placeTower(b); L.push(b.id); t.blocks = L; this.pathT = Math.min(this.pathT || 0, 0.1);
  },
};
