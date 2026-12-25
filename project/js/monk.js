/* v58: the Monk's Qi-Burst (his dodge button) and the unarmed skills: Thunderfist, Soulpalm, Crescent Kick, Taichi Spin, Willow Sway.
 * Mixed into World.prototype (js/world.js). Numbers live in data/skills/*.json and data/skilltree/*.json (written by tools/gen_monk_class.py);
 * the pictures are in js/monkfx.js. */
import { factor } from './profile.js';
import { TYPES, typeDamageStat, schoolOf } from './dmg.js';

const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export const monkMethods = {
  /* ------------------------------------------------------------- Qi-Burst */

  /** Palms together: for a while mana comes back faster and skills recharge faster; investment adds a random kind of damage, critical hits and their strength. */
  qiBurst(P, sk) {
    const h = P.hero, mod = (k) => this.skillMod(P, sk, k), longer = mod('duration');
    h.cd.dash = sk.cooldown * factor(mod('cooldown')) * (1 + longer * (sk.longerCooldown || 0.6)); // (a longer burst also takes longer to come back)
    h.act = { skill: sk.id, t: 0, dur: sk.cast || 0.85, slow: 0.9 }; h.cd.attack = Math.max(h.cd.attack || 0, sk.cast || 0.85); h.invuln = Math.max(h.invuln, sk.invuln || 0.6);
    this.pending.push({ t: this.t + (sk.delay || 0.4), fn: () => {
      if (h.dead) return; const dur = sk.duration * (1 + longer), share = mod('element'), els = TYPES.filter((t) => t !== 'physical'), type = share > 0 ? els[Math.floor(Math.random() * els.length)] : null;
      h.qi = { until: this.t + dur, regen: sk.regen + mod('regen'), haste: sk.haste + mod('haste'), type, share, spell: mod('spellCrit'), attack: mod('attackCrit'), critDmg: mod('critDamage'), as: mod('as') };
      this.emit({ k: 'qi', pid: P.pid, x: h.x, z: h.z, dur, type, regen: h.qi.regen, haste: h.qi.haste, color: sk.color });
      this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: sk.name, color: sk.color, dur, own: true });
    } });
  },
  /** The burst that is going on, or null. */
  qiOf(h) { return h && h.qi && h.qi.until > this.t ? h.qi : null; },
  /** How fast this recharge runs now (skills only: not the dodge button, a block or the basic attack). */
  qiPace(q, k) { return q && k !== 'dash' && k !== 'attack' && k !== 'block' ? 1 + q.haste : 1; },
  /** What a burst adds to a blow (heroUse). */
  qiHit(P, sk, hit, st) {
    const q = this.qiOf(P.hero); if (!q) return; const sc = sk.school === 'both' ? 'both' : schoolOf(sk);
    if (sc !== 'attack') hit.crit += q.spell; if (sc !== 'spell') hit.crit += q.attack; hit.critMul += q.critDmg;
    if (q.type && q.share > 0) hit.extra.push({ type: q.type, share: q.share * (st[typeDamageStat(q.type)] || 1) / (st[typeDamageStat(hit.type)] || 1) });
  },

  /* ------------------------------------------------------------- unarmed skills */

  /** Every monster in an arc before (or all round) the hero, on the same level. */
  inArc(h, face, range, arc) {
    return [...this.enemiesNear(h.x, h.z, range)].filter((e) => Math.hypot(e.x - h.x, e.z - h.z) < range + e.r && (!this.heights || this.sameLevel(h.x, h.z, e.x, e.z)) && (arc >= 360 || Math.abs(angDiff(Math.atan2(e.z - h.z, e.x - h.x), face)) <= (arc * Math.PI) / 360 + 0.12 || Math.hypot(e.x - h.x, e.z - h.z) < e.r + 0.35));
  },
  /** The moment a blow lands: "delay" seconds after the button, if he is still standing. */
  landBlow(P, sk, t, fn) { const h = P.hero; h.act.dur = Math.max(h.act.dur, sk.cast || 0.5); h.act.slow = 0.75; h.cd.attack = Math.max(h.cd.attack || 0, (sk.cast || 0.5) * 0.85); /* (the fists are busy) */ this.pending.push({ t: this.t + t, fn: () => { if (!h.dead) fn(h); } }); },

  /** Thunderfist: a punch straight ahead; the lightning in it runs on through everything in a line. */
  thunderfist(P, sk, hit, area, face) {
    const mod = (k) => this.skillMod(P, sk, k), len = sk.range * area, w = sk.width * (0.5 + 0.5 * area), n = 1 + this.rollCount(mod('echo')), c = Math.cos(face), s = Math.sin(face);
    const punch = (share) => {
      const h = P.hero, x = h.x, z = h.z, seen = new Set(), steps = 6, dur = sk.waveTime || 0.16, h2 = share === 1 ? hit : { ...hit, dmg: hit.dmg * share };
      this.emit({ k: 'thunderfist', pid: P.pid, x, z, face, len, w, dur, color: sk.color });
      for (let i = 0; i < steps; i++) this.pending.push({ t: this.t + (i / steps) * dur, fn: () => {
        const far = ((i + 1) / steps) * len;
        for (const e of [...this.enemiesNear(x + (c * far) / 2, z + (s * far) / 2, far / 2 + w)]) {
          if (seen.has(e.id)) continue; const dx = e.x - x, dz = e.z - z, along = dx * c + dz * s, off = Math.abs(dz * c - dx * s);
          if (along < -e.r || along > far + e.r || off > w / 2 + e.r || (this.heights && !this.sameLevel(x, z, e.x, e.z))) continue; seen.add(e.id);
          const close = along < (sk.fist || 1.9) + e.r; this.damageEnemy(e, close ? { ...h2, dmg: h2.dmg * (1 + (sk.fistBonus || 0.4) + mod('fist')), kb: h2.kb * 1.8 } : h2, x, z); // (the fist itself hits harder than the shock)
          if (mod('chain') > 0) this.leap(P, sk, e, { ...h2, dmg: h2.dmg * 0.5, kb: 0 }, this.rollCount(mod('chain')), seen);
        }
      } });
    };
    this.landBlow(P, sk, sk.delay || 0.16, () => punch(1)); for (let i = 1; i < n; i++) this.pending.push({ t: this.t + (sk.delay || 0.16) + i * 0.22, fn: () => { if (!P.hero.dead) punch(0.6); } });
  },
  /** Lightning that jumps on from one monster to the nearest others. */
  leap(P, sk, from, hit, n, seen) {
    let a = from; for (let i = 0; i < n; i++) {
      let b = null, bd = sk.leap || 4.5; for (const e of this.enemiesNear(a.x, a.z, bd)) { const d = Math.hypot(e.x - a.x, e.z - a.z); if (!seen.has(e.id) && d < bd) { b = e; bd = d; } }
      if (!b) return; seen.add(b.id); this.emit({ k: 'zap', pts: [[a.x, 1.1, a.z], [b.x, 1.1, b.z]], color: sk.color }); this.damageEnemy(b, hit, a.x, a.z); a = b;
    }
  },

  /** Soulpalm: one powerful palm, short and narrow, all of it arcane. */
  soulpalm(P, sk, hit, area, face) {
    const mod = (k) => this.skillMod(P, sk, k), r = sk.range * area, arc = Math.min(200, sk.arc * (0.6 + 0.4 * area)), echo = this.rollCount(mod('echo')), seal = mod('seal'), pierce = mod('pierce'), sip = mod('sip');
    const h1 = { ...hit, pierceArm: Math.min(1, (hit.pierceArm || 0) + pierce) }; if (seal > 0) h1.mark = { chance: 1, dur: sk.sealTime || 4, amp: seal };
    const palm = (share) => { const h = P.hero, L = this.inArc(h, face, r, arc); this.emit({ k: 'soulpalm', pid: P.pid, x: h.x, z: h.z, face, r, arc, color: sk.color, echo: share < 1 }); for (const e of L) this.damageEnemy(e, share === 1 ? h1 : { ...h1, dmg: h1.dmg * share }, h.x, h.z); if (sip > 0 && L.length) h.mana = Math.min(h.maxMana, h.mana + sip * Math.min(5, L.length)); };
    this.landBlow(P, sk, sk.delay || 0.2, () => palm(1)); for (let i = 1; i <= echo; i++) this.pending.push({ t: this.t + (sk.delay || 0.2) + i * 0.2, fn: () => { if (!P.hero.dead) palm(0.5); } });
  },

  /** Crescent Kick: a wide kick. Whatever it meets is stunned and thrown back. */
  crescentKick(P, sk, hit, area, face) {
    const mod = (k) => this.skillMod(P, sk, k), r = sk.range * area, arc = Math.min(360, sk.arc + mod('arc')), stun = sk.stun * (1 + mod('stun')) * (1 + (P.stats.attackAilment || 0)), crush = mod('crush');
    this.landBlow(P, sk, sk.delay || 0.2, (h) => {
      const L = this.inArc(h, face, r, arc), h2 = { ...hit, kb: hit.kb * (1 + mod('push')) }; this.emit({ k: 'monkKick', pid: P.pid, x: h.x, z: h.z, face, r, arc, color: sk.color });
      for (const e of L) { this.damageEnemy(e, crush > 0 && (e.stunUntil > this.t || e.frozenUntil > this.t) ? { ...h2, dmg: h2.dmg * (1 + crush) } : h2, h.x, h.z); if (this.enemies.has(e.id)) this.stunEnemy(e, stun); }
      const back = mod('rhythm'); if (back > 0) for (const k of Object.keys(h.cd)) if (k !== sk.id && k !== 'dash' && k !== 'attack' && k !== 'block') h.cd[k] = Math.max(0, h.cd[k] - back * Math.min(4, L.length)); // Rhythm
    });
  },

  /** Taichi Spin: one turn on the spot. It always crits, and flings everything around him away. */
  taichiSpin(P, sk, hit, area) {
    const mod = (k) => this.skillMod(P, sk, k), r = sk.range * area, more = this.rollCount(mod('echo')), calm = mod('calm'), h2 = { ...hit, sureCrit: true, kb: hit.kb * (1 + mod('push')) };
    const turn = (share) => { const h = P.hero; this.emit({ k: 'taichi', pid: P.pid, x: h.x, z: h.z, r, color: sk.color }); for (const e of this.inArc(h, 0, r, 360)) this.damageEnemy(e, share === 1 ? h2 : { ...h2, dmg: h2.dmg * share }, h.x, h.z); };
    this.landBlow(P, sk, sk.delay || 0.2, (h) => { turn(1); if (calm > 0) h.shelter = { until: this.t + (sk.calmTime || 2.5), amt: Math.min(0.5, calm) }; });
    for (let i = 1; i <= more; i++) this.pending.push({ t: this.t + (sk.delay || 0.2) + i * 0.28, fn: () => { if (!P.hero.dead) turn(0.6); } });
  },

  /** Willow Sway: he leans back. Nothing hurts him in that moment, and whoever strikes at him (shots do not count) gets the answer at once. */
  willowSway(P, sk, hit) {
    const h = P.hero, mod = (k) => this.skillMod(P, sk, k), w = sk.window * (1 + mod('window'));
    h.act.dur = w; h.act.slow = 0.85; h.cd.attack = Math.max(h.cd.attack || 0, w); h.sway = { until: this.t + w, left: 1 + this.rollCount(mod('flow')), hit, sk };
    this.emit({ k: 'sway', pid: P.pid, x: h.x, z: h.z, dur: w });
  },
  swaying(h) { return !!(h && h.sway && h.sway.until > this.t); },
  /** Something would have hit him while he sways. shot: it came flying. */
  swayHit(P, by, shot) {
    const h = P.hero, S = h.sway; if (!(S.told > this.t - 0.25)) { S.told = this.t; this.emit({ k: 'dodge', pid: P.pid, x: h.x, z: h.z }); }
    if (shot || !(S.left > 0) || !by || !by.def || by.def.portal || !this.enemies.has(by.id) || h.dashT > 0 || (this.heights && !this.sameLevel(h.x, h.z, by.x, by.z))) return;
    const dx = by.x - h.x, dz = by.z - h.z, d = Math.hypot(dx, dz) || 1e-3, sk = S.sk, mod = (k) => this.skillMod(P, sk, k), go = Math.max(0, d - by.r - 0.7), t = 0.13; if (d > (sk.reach || 6) + by.r) return;
    S.left--; S.until = Math.max(S.until, this.t + t + 0.25); h.face = Math.atan2(dz, dx); h.act = { skill: sk.id, t: 0, dur: 0.42, slow: 0.7 }; h.cd.attack = Math.max(h.cd.attack || 0, 0.42);
    h.dashT = t; h.dashVx = (dx / d) * go / t; h.dashVz = (dz / d) * go / t; h.invuln = Math.max(h.invuln, t + 0.25);
    this.emit({ k: 'swayLunge', pid: P.pid, x: h.x, z: h.z, face: h.face, len: go });
    h.dashEnd = () => {
      if (h.dead || !this.enemies.has(by.id)) return; this.emit({ k: 'swayStrike', pid: P.pid, x: by.x, z: by.z, face: h.face, color: sk.color });
      const dealt = S.hit.dmg; this.damageEnemy(by, S.hit, h.x, h.z); if (this.enemies.has(by.id)) this.woundEnemy(by, dealt / Math.max(1, by.maxHp), S.hit.ce, 1 + mod('wound'));
      const mend = mod('mend'); if (mend > 0 && h.hp < h.maxHp) { const v = Math.min(h.maxHp - h.hp, h.maxHp * mend); h.hp += v; this.emit({ k: 'heal', pid: P.pid, x: h.x, z: h.z, v: Math.round(v), quiet: true }); }
      const quick = mod('quick'); if (quick > 0) h.cd[sk.id] = Math.max(0, (h.cd[sk.id] || 0) - quick);
    };
  },
};
