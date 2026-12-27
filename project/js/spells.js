/* v62: six spells (Ice Lance, Storm Seal, Ring of Fire, Meteor, Arcane Infusion, Mana Shield) and three attacks (Hurl Weapon, Wild Swing, and since v78 Shield Throw, which works like Hurl Weapon: "what": "shield").
 * Mixed into World.prototype (js/world.js). Numbers live in data/skills/*.json and data/skilltree/*.json (written by tools/gen_spells.py);
 * the pictures are in js/spellfx.js. What goes on for a while stands in the hero: h.seal, h.ring, h.infuse, h.ms (the shield), h.flung (the weapon that is out), h.flungOff (the shield that is out: both can be). */
import { factor, branchSpent } from './profile.js';
import { TYPES, typeDamageStat, schoolOf } from './dmg.js';
import { $x } from './lang.js';

const TAU = Math.PI * 2, R = Math.random;
/** Where a thrown thing is kept: the weapon and the shield each have a place. */
export const flungKey = (sk) => (sk.what === 'shield' ? 'flungOff' : 'flung');
const LASTING = { stormseal: 'seal', firering: 'ring', manashield: 'ms', infuse: 'infuse' };

export const spellMethods = {
  /** A lasting skill's state on this hero, or null: for the buttons, too. */
  skillOn(h, sk) { const k = LASTING[sk.type], q = k ? h[k] : sk.type === 'hurl' ? h[flungKey(sk)] : null; return q && !(q.until <= this.t) ? q : null; },

  /** The button of a skill that is already at work: put it out, call the weapon back, or nothing. True: that was all. */
  spellPress(P, sk) {
    const h = P.hero, on = this.skillOn(h, sk), no = (text) => { this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text }); return true; };
    if (!on || sk.type === 'infuse' || this.t < ((h.castAt || {})[sk.id] || -9) + 0.35) return !!on && sk.type !== 'infuse'; // (not by a double tap)
    if (sk.type === 'firering') this.endRing(P); else if (sk.type === 'manashield') this.endShield(P, 'off');
    else if (sk.type === 'hurl' && on.mode === 'down') {
      const need = sk.recall.points, has = this.recallPoints(P, sk); if (has < need) return no(sk.what === 'shield' ? $x('Walk to your shield ({0}/{1} points in Spell Mastery to call it back)', has, need) : $x('Walk to your weapon ({0}/{1} points in Spell Mastery to call it back)', has, need));
      const cost = this.skillCost(P, sk); if (h.mana < cost) return no($x('Not enough mana'));
      h.mana -= cost; (h.castAt || (h.castAt = {}))[sk.id] = this.t; this.recallWeapon(P, sk);
    }
    return true;
  },
  /** Points in the branch that lets a hero call the weapon back. */
  recallPoints(P, sk) { return branchSpent(this.data.skilltree, (P.profile || {}).hero, { id: '', branch: sk.recall.branch }); },

  /** Every step, for a hero who stands (also in the middle of a dash). */
  updateSpells(P, dt) {
    const h = P.hero; if (h.seal) this.updateSeal(P); if (h.ring) this.updateRing(P, dt); if (h.ms && h.ms.until <= this.t) this.endShield(P, 'time'); if (h.infuse && h.infuse.until <= this.t) h.infuse = null; if (h.flung) this.updateFlung(P, dt, 'flung'); if (h.flungOff) this.updateFlung(P, dt, 'flungOff');
  },
  /** He fell, or puts on other gear: it is all over. gear: only the weapon comes back. */
  endSpells(P, gear) {
    const h = P.hero; this.dropFlung(P); if (gear) return; if (h.seal) this.endSeal(P); if (h.ring) this.endRing(P, true); if (h.ms) this.endShield(P, 'fell'); h.infuse = null;
  },

  /* ------------------------------------------------------------- Ice Lance: a projectile (heroUse); here only its splinters */
  iceSplinters(p, e) {
    const n = Math.min(4, this.rollCount(p.splinter)), a0 = Math.atan2(p.vz, p.vx), s0 = R() < 0.5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i % 2 ? -s0 : s0) * (0.6 + R() * 0.7), v = 15;
      this.projs.push({ owner: 'hero', pid: p.pid, x: e.x, z: e.z, y: 1, vx: Math.cos(a) * v, vz: Math.sin(a) * v, left: 5, r: 0.3, hit: { ...p.hit, dmg: p.hit.dmg * 0.35, kb: 0 }, model: p.model, scale: 0.42, color: p.color, size: 0.15, pierce: 0, hitSet: new Set([e.id]), id: this.nextId++, t: 0 });
    }
  },

  /* ------------------------------------------------------------- Storm Seal */
  stormSeal(P, sk, hit, area) {
    const h = P.hero, mod = (k) => this.skillMod(P, sk, k), cd = h.cd[sk.id], dur = sk.duration * (1 + mod('duration')); h.act.dur = sk.cast; h.act.slow = 0.9; h.cd.attack = Math.max(h.cd.attack || 0, sk.cast * 0.9);
    this.pending.push({ t: this.t + sk.delay, fn: () => {
      if (h.dead) return; h.cd[sk.id] = 0; h.seal = { id: sk.id, x: h.x, z: h.z, r: sk.radius * area, until: this.t + dur, next: this.t + 0.25, cd, hit, count: sk.count + mod('count'), leap: mod('leap'), beat: sk.beat };
      this.emit({ k: 'seal', pid: P.pid, x: h.x, z: h.z, r: h.seal.r, dur, color: sk.color }); this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: sk.name, color: sk.color, dur, own: true });
    } });
  },
  updateSeal(P) {
    const S = P.hero.seal; if (this.t >= S.until) { this.endSeal(P); return; } if (this.t < S.next) return; S.next += S.beat;
    const L = [...this.enemiesNear(S.x, S.z, S.r)].filter((e) => e.inside !== false && Math.hypot(e.x - S.x, e.z - S.z) < S.r + e.r), n = this.rollCount(S.count), sk = this.data.skills[S.id];
    for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    for (let i = 0; i < Math.min(n, L.length); i++) this.pending.push({ t: this.t + i * 0.08, fn: () => { // (never two bolts on one monster in the same beat)
      const e = L[i]; if (!this.enemies.has(e.id)) return; const from = { id: e.id, x: e.x, z: e.z }; this.emit({ k: 'sealBolt', pid: P.pid, x: e.x, z: e.z, color: sk.color }); this.damageEnemy(e, S.hit, S.x, S.z);
      if (S.leap > 0) this.leap(P, sk, from, { ...S.hit, dmg: S.hit.dmg * 0.5 }, this.rollCount(S.leap), new Set([e.id]));
    } });
  },
  endSeal(P) { const h = P.hero, S = h.seal; h.seal = null; h.cd[S.id] = S.cd; this.emit({ k: 'sealEnd', pid: P.pid, x: S.x, z: S.z }); },

  /* ------------------------------------------------------------- Ring of Fire */
  fireRing(P, sk, hit, area) {
    const h = P.hero, mod = (k) => this.skillMod(P, sk, k), cd = h.cd[sk.id]; h.cd[sk.id] = 0;
    h.ring = { id: sk.id, r: sk.radius * area, from: this.t, next: this.t + 0.2, cd, hit, drain: sk.drain * (this.skillCost(P, sk) / Math.max(0.1, sk.mana)), heat: mod('heat'), burst: mod('burst'), slow: Math.min(0.6, mod('slow')) };
    this.emit({ k: 'fireRing', pid: P.pid, x: h.x, z: h.z, r: h.ring.r, on: 1, color: sk.color });
  },
  /** How long it has burnt counts for ten seconds at most. */
  ringAge(Q) { return Math.min(this.data.skills[Q.id].heatTime || 10, this.t - Q.from); },
  ringHit(P, hit, slow) {
    const h = P.hero, Q = h.ring; for (const e of [...this.enemiesNear(h.x, h.z, Q.r)]) if (Math.hypot(e.x - h.x, e.z - h.z) < Q.r + e.r && (!this.heights || this.sameLevel(h.x, h.z, e.x, e.z))) { this.damageEnemy(e, hit, h.x, h.z); if (slow > 0 && this.enemies.has(e.id)) this.slowEnemy(e, slow, 0.7); }
  },
  updateRing(P, dt) {
    const h = P.hero, Q = h.ring, sk = this.data.skills[Q.id]; h.mana -= Q.drain * dt; if (h.mana <= 0.05) { h.mana = Math.max(0, h.mana); this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: $x('Out of mana: the ring goes out') }); this.endRing(P); return; }
    if (this.t < Q.next) return; Q.next += sk.beat; this.ringHit(P, Q.heat > 0 ? { ...Q.hit, dmg: Q.hit.dmg * (1 + Q.heat * this.ringAge(Q)) } : Q.hit, Q.slow);
  },
  endRing(P, fell) {
    const h = P.hero, Q = h.ring; if (!Q) return; const sk = this.data.skills[Q.id], age = this.ringAge(Q), burst = !fell && Q.burst > 0;
    if (burst) this.ringHit(P, { ...Q.hit, dmg: Q.hit.dmg * (1 + Q.heat * age) * Q.burst * (1 + 2 * age / (sk.heatTime || 10)), kb: 0.8 }, 0);
    h.ring = null; h.cd[Q.id] = Q.cd; this.emit({ k: 'fireRing', pid: P.pid, x: h.x, z: h.z, r: Q.r, on: 0, burst: burst ? 1 : 0, color: sk.color });
  },

  /* ------------------------------------------------------------- Meteor */
  meteor(P, sk, hit, area, x, z) {
    const mod = (k) => this.skillMod(P, sk, k), more = this.rollCount(mod('shower')), stun = sk.stun * (1 + mod('stun')) * (1 + (P.stats.ailmentDuration || 0)), r = sk.radius * area, C = sk.crater; P.hero.act.slow = 0.7;
    const rock = (x1, z1, r1, share, wait) => {
      this.pending.push({ t: this.t + wait, fn: () => this.emit({ k: 'meteor', pid: P.pid, x: x1, z: z1, r: r1, dur: sk.delay, small: share < 1 ? 1 : 0, color: sk.color }) });
      this.pending.push({ t: this.t + wait + sk.delay, fn: () => {
        this.emit({ k: 'meteorHit', pid: P.pid, x: x1, z: z1, r: r1, small: share < 1 ? 1 : 0, color: sk.color });
        for (const e of [...this.enemiesNear(x1, z1, r1)]) if (Math.hypot(e.x - x1, e.z - z1) < r1 + e.r) { this.damageEnemy(e, share < 1 ? { ...hit, dmg: hit.dmg * share } : hit, x1, z1); if (this.enemies.has(e.id)) this.stunEnemy(e, stun * (share < 1 ? 0.6 : 1)); }
        if (C) this.grounds.push({ x: x1, z: z1, r: r1 * 0.8, t: 0, dur: C.time * (1 + mod('crater') / 3), dps: hit.dmg * share * C.dps * (1 + mod('crater')), type: 'fire', kind: 'fire', tick: 0, src: 'hero', pid: P.pid, crit: 0, critMul: 1.5, ce: null });
      } });
    };
    rock(x, z, r, 1, 0); for (let i = 1; i <= more; i++) { const a = R() * TAU, d = r * (0.5 + R() * 0.7); rock(x + Math.cos(a) * d, z + Math.sin(a) * d, r * 0.65, 0.5, 0.2 + i * 0.22); }
  },

  /* ------------------------------------------------------------- Arcane Infusion */
  infuseWeapon(P, sk) {
    const h = P.hero, mod = (k) => this.skillMod(P, sk, k), dur = sk.duration * (1 + mod('duration')); h.act.dur = 0.5;
    h.infuse = { id: sk.id, until: this.t + dur, share: sk.share + mod('share'), crit: mod('crit'), burst: mod('burst'), sip: mod('sip'), as: mod('as') };
    this.emit({ k: 'infuse', pid: P.pid, x: h.x, z: h.z, dur, color: sk.color }); this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: sk.name, color: sk.color, dur, own: true });
  },
  /** What an infused weapon adds to a blow (heroUse): basic attacks and attack skills. */
  infuseHit(P, sk, hit, st, isSkill) {
    const I = P.hero.infuse; if (!I || I.until <= this.t || (isSkill && schoolOf(sk) !== 'attack')) return;
    hit.extra.push({ type: 'arcane', share: I.share * (st.arcaneDamage || 1) / (st[typeDamageStat(hit.type)] || 1) }); hit.crit += I.crit; if (I.burst > 0 || I.sip > 0) hit.infuse = I;
  },
  /** ... and what happens when it lands (damageEnemy). */
  infuseLands(e, hit) {
    const I = hit.infuse, P = this.players.get(hit.pid), sk = this.data.skills[I.id]; if (!P) return; if (I.sip > 0 && !P.hero.dead) P.hero.mana = Math.min(this.manaCap(P), P.hero.mana + I.sip);
    if (!(R() < I.burst)) return; const st = P.stats, r = sk.burstRadius, h2 = { ...hit, infuse: null, type: 'arcane', mainShare: 1, extra: [], kb: 0, dmg: hit.dmg * sk.burstShare * (st.arcaneDamage || 1) / (st[typeDamageStat(hit.type)] || 1) }, x = e.x, z = e.z;
    this.emit({ k: 'infuseBurst', pid: P.pid, x, z, r, color: sk.color }); for (const q of [...this.enemiesNear(x, z, r)]) if (q.id !== e.id && Math.hypot(q.x - x, q.z - z) < r + q.r) this.damageEnemy(q, h2, x, z, { noFx: true });
  },

  /* ------------------------------------------------------------- Mana Shield */
  manaShield(P, sk) {
    const h = P.hero, mod = (k) => this.skillMod(P, sk, k), dur = sk.duration * (1 + mod('duration')); h.ms = { id: sk.id, until: this.t + dur, per: sk.perMana + mod('per'), took: 0, dmg: mod('dmg'), crit: mod('sharp'), quick: mod('quick'), cost: mod('cost') };
    this.emit({ k: 'manaShield', pid: P.pid, x: h.x, z: h.z, on: 1, dur, color: sk.color }); this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: sk.name, color: sk.color, dur, own: true });
  },
  /** The shield that is up, or null. */
  shieldOf(P) { const q = P.hero && P.hero.ms; return q && q.until > this.t ? q : null; },
  /** The mana takes what it can. Returns the damage that is left. */
  shieldTakes(P, d) {
    const h = P.hero, S = this.shieldOf(P); if (!S || !(d > 0)) return d; const v = Math.min(d, h.mana * S.per); h.mana = Math.max(0, h.mana - v / S.per); S.took += v; h.lastHurt = this.t;
    this.emit({ k: 'shieldHit', pid: P.pid, x: h.x, z: h.z, d: Math.round(v) }); if (h.mana <= 0.05) this.endShield(P, 'broke'); return d - v;
  },
  /** why: 'time', 'off' (put away), 'broke', 'fell'. */
  endShield(P, why) {
    const h = P.hero, S = h.ms; if (!S) return; h.ms = null; const sk = this.data.skills[S.id], nova = this.skillMod(P, sk, 'nova'), calm = this.skillMod(P, sk, 'calm'), burst = nova > 0 && S.took > 0 && why !== 'fell', r = sk.novaRadius * (1 + (P.stats.spellArea || 0));
    this.emit({ k: 'manaShield', pid: P.pid, x: h.x, z: h.z, on: 0, why, r: burst ? r : 0, color: sk.color, name: sk.name });
    if (why === 'time' && calm > 0) h.mana += Math.max(0, this.manaCap(P) - h.mana) * Math.min(0.9, calm);
    if (burst) { const hit = this.holyHit(P, sk, S.took * nova, 'arcane', 0.8); for (const e of [...this.enemiesNear(h.x, h.z, r)]) if (Math.hypot(e.x - h.x, e.z - h.z) < r + e.r) this.damageEnemy(e, hit, h.x, h.z); }
  },

  /* ------------------------------------------------------------- Hurl Weapon */
  hurlWeapon(P, sk, hit, area, face) {
    const h = P.hero, key = flungKey(sk), shield = key === 'flungOff', mod = (k) => this.skillMod(P, sk, k), st = P.stats, cd = h.cd[sk.id]; h.act.dur = sk.cast; h.act.slow = 0.85; h.cd.attack = Math.max(h.cd.attack || 0, sk.cast);
    this.pending.push({ t: this.t + sk.delay, fn: () => {
      if (h.dead || h[key]) return; if (this.planting(P)) { h.cd[sk.id] = 0; return; } const slot = shield ? (P.backSk && P.backSk.has(sk.id) ? 'quiver' : 'offHand') : this.slotNow(P, sk), item = this.crossItem(P, slot); if (!item || (P.out && P.out[slot])) return; // (v64: one cross may stand in the ground meanwhile)
      const d = this.flightWay(h.x, h.z, face, sk.range * (1 + mod('reach')));
      this.armed(P, false, slot); h.drawnUntil = 0; if (shield && h.block) this.endBlock(P); // (what the other hand holds, or the back, still strikes)
      h.cd[sk.id] = 0; const seis = (st.seismicDamage || 1) / (st[typeDamageStat(hit.type)] || 1);
      h[key] = { id: sk.id, mode: 'fly', slot, item, x: h.x, z: h.z, face, left: d, cd, hit, seen: new Set(), at: this.t, pace: 1 + mod('bare'), land: { ...hit, type: 'seismic', mainShare: 1, extra: [], infuse: null, dmg: hit.dmg * sk.land * (1 + mod('land')) * seis, kb: 0.9 }, r: sk.landRadius * area, stun: shield ? 0 : mod('stun'), home: sk.back * (1 + mod('back')),
        ring: shield ? (sk.ring || 0) + mod('stun') : 0, hops: shield ? (sk.hops || 0) + this.rollCount(mod('hops')) : 0 }; // (v78: a shield stuns what it strikes, now and then, and glances off to somebody else)
      this.emit({ k: 'hurl', pid: P.pid, x: h.x, z: h.z, face, d, speed: sk.speed, item, slot, pace: h[key].pace, color: sk.color, ...(shield ? { off: 1 } : {}) });
    } });
  },
  /** How far something thrown from here flies: until a wall stops it, and down where somebody can walk to (not on a tower). */
  flightWay(x0, z0, face, far) {
    const c = Math.cos(face), s = Math.sin(face); let d = 0;
    for (let u = 0.25; u <= far; u += 0.25) { const x = x0 + c * u, z = z0 + s * u, i = this.tileOf(x), j = this.tileOf(z), v = this.cellAt(i, j); if (v < 0 || (this.solid(i, j) && v !== 3) || (this.heights && !this.sameLevel(x0, z0, x, z))) break; if (v !== 3) d = u; }
    return d;
  },
  /** Everything the flying weapon touches is struck once each way. */
  flungStrikes(P, F, hit, w) { for (const e of [...this.enemiesNear(F.x, F.z, w)]) if (!F.seen.has(e.id) && Math.hypot(e.x - F.x, e.z - F.z) < w + e.r) { F.seen.add(e.id); this.damageEnemy(e, hit, F.x - Math.cos(F.face), F.z - Math.sin(F.face)); if (F.ring > 0 && this.enemies.has(e.id) && R() < F.ring) this.stunEnemy(e, 0.7); } },
  /** v78: at the end of its way a shield glances off to the nearest monster it is not touching. True: it flies on. */
  glance(P, F, sk) {
    if (!(F.hops > 0)) return false; let b = null, bd = sk.hopRange || 6; for (const e of this.enemiesNear(F.x, F.z, bd)) { if (e.def.portal || e.inside === false) continue; const d = Math.hypot(e.x - F.x, e.z - F.z); if (d > sk.width + e.r + 0.3 && d < bd && this.shotClear(F.x, F.z, e.x, e.z, e.r)) { bd = d; b = e; } }
    if (!b) return false; const face = Math.atan2(b.z - F.z, b.x - F.x), way = this.flightWay(F.x, F.z, face, bd + 0.9); if (way < 0.75) return false;
    F.hops--; F.face = face; F.left = way; F.seen = new Set(); F.hit = { ...F.hit, dmg: F.hit.dmg * (sk.hopShare || 0.8) }; this.emit({ k: 'hurlHop', pid: P.pid, x: F.x, z: F.z, face, d: way, off: 1, color: sk.color }); return true;
  },
  updateFlung(P, dt, key) {
    const h = P.hero, F = h[key], sk = this.data.skills[F.id], off = key === 'flungOff' ? { off: 1 } : {};
    if (F.mode === 'fly') {
      const step = Math.min(F.left, sk.speed * dt); F.x += Math.cos(F.face) * step; F.z += Math.sin(F.face) * step; F.left -= step; this.flungStrikes(P, F, F.hit, sk.width); if (F.left > 0.01 || this.glance(P, F, sk)) return;
      F.mode = 'down'; F.at = this.t; this.emit({ k: 'hurlLand', pid: P.pid, x: F.x, z: F.z, r: F.r, call: this.recallPoints(P, sk) >= sk.recall.points ? 1 : 0, color: sk.color, ...off });
      for (const e of [...this.enemiesNear(F.x, F.z, F.r)]) if (Math.hypot(e.x - F.x, e.z - F.z) < F.r + e.r) { this.damageEnemy(e, F.land, F.x, F.z); if (F.stun > 0 && this.enemies.has(e.id) && R() < F.stun) this.stunEnemy(e, 0.8); }
    } else if (F.mode === 'down') { if (this.t > F.at + 0.4 && Math.hypot(h.x - F.x, h.z - F.z) < sk.pick) this.weaponHome(P, sk); } else {
      const dx = h.x - F.x, dz = h.z - F.z, d = Math.hypot(dx, dz), step = sk.speed * 1.15 * dt; F.face = Math.atan2(dz, dx); if (d <= step + 0.4) { this.weaponHome(P, sk); return; }
      F.x += (dx / d) * step; F.z += (dz / d) * step; this.flungStrikes(P, F, F.homeHit, sk.width);
    }
  },
  recallWeapon(P, sk) { const h = P.hero, key = flungKey(sk), F = h[key]; F.mode = 'back'; F.seen = new Set(); F.homeHit = { ...F.hit, dmg: F.hit.dmg * F.home }; this.emit({ k: 'hurlBack', pid: P.pid, x: F.x, z: F.z, speed: sk.speed * 1.15, ...(key === 'flungOff' ? { off: 1 } : {}) }); },
  weaponHome(P, sk) { const h = P.hero, key = flungKey(sk), F = h[key]; h[key] = null; this.armed(P, true, F.slot); h.cd[sk.id] = F.cd; if (key === 'flung') h.cd.attack = Math.max(h.cd.attack || 0, 0.25); this.emit({ k: 'hurlHome', pid: P.pid, slot: F.slot, x: h.x, z: h.z, called: F.mode === 'back' ? 1 : 0, ...(key === 'flungOff' ? { off: 1 } : {}) }); },
  /** The weapon (and the shield) is simply his again (he fell, or changed his gear). */
  dropFlung(P) { const h = P.hero; for (const key of ['flung', 'flungOff']) { const F = h[key]; if (!F) continue; h[key] = null; this.armed(P, true, F.slot); this.emit({ k: 'hurlHome', pid: P.pid, slot: F.slot, x: h.x, z: h.z, lost: 1, ...(key === 'flungOff' ? { off: 1 } : {}) }); } },

  /* ------------------------------------------------------------- Wild Swing */
  wildSwing(P, sk, hit, area, face) {
    const mod = (k) => this.skillMod(P, sk, k), st = P.stats, r = sk.range * area, els = TYPES.filter((t) => t !== 'physical'), n = Math.min(3, 1 + this.rollCount(mod('two'))), lucky = R() < mod('surge') ? 2 : 1, got = [];
    for (let i = 0; i < n; i++) got.push(els.splice(Math.floor(R() * els.length), 1)[0]);
    const h2 = { ...hit, extra: [...hit.extra, ...got.map((t) => ({ type: t, share: (sk.wild[0] + R() * (sk.wild[1] - sk.wild[0]) + mod('wild')) * lucky * (st[typeDamageStat(t)] || 1) / (st[typeDamageStat(hit.type)] || 1) }))] };
    this.landBlow(P, sk, sk.delay, (h) => { this.emit({ k: 'wildSwing', pid: P.pid, x: h.x, z: h.z, face, r, arc: sk.arc, els: got.join(), lucky: lucky > 1 ? 1 : 0, color: sk.color }); for (const e of this.inArc(h, face, r, sk.arc)) this.damageEnemy(e, h2, h.x, h.z); });
  },
};

/** What the shield does for skills used behind it, as a share of the cost (js/world.js). */
export const shieldCost = (S) => (S && S.cost > 0 ? factor(-S.cost) : 1);
