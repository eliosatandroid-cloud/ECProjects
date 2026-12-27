/* v49: the Nun, holy crosses and the holy skills; and the ailments that a monster's critical hit leaves on a hero.
 * Mixed into World.prototype (js/world.js). Numbers live in data/skills/{sanctuary,healing_light,purify,white_fire}.json, data/skilltree/*.json
 * and data/game.json ("monsterCrit", "heroAilments"). */
import { hitExtras, mastery, typeDamageStat } from './dmg.js';
import { factor, heroStats, heroAttack, critOf } from './profile.js';

export const AILMENTS = ['burn', 'poison', 'chill', 'shock', 'weak'];

export const holyMethods = {
  /* ------------------------------------------------------------- monsters' critical hits and what they leave behind */

  /** A monster's blow on a hero: is it a critical one? by: the monster (or its chance). Holding a Bulwark Cross makes them rarer ("critGuard"). */
  foeCrit(P, by) {
    const C = this.G.monsterCrit || {}; if (!by || C.heroes === false) return 1; const c = (typeof by === 'number' ? by : by.crit || 0) * Math.max(0, 1 - (P.stats.critGuard || 0));
    return c > 0 && Math.random() < c ? C.heroMultiplier || 1.5 : 1;
  },
  /** Nothing of this kind touches this hero (the Nun and poison). */
  immuneTo(P, type) { return (this.bonusOf(P).immune || []).includes(type); },
  /** A critical hit of some element leaves an ailment on a hero, unless he is cleansed (Purify) or immune. d: the damage it did. */
  ailHero(P, type, d) {
    const h = P.hero, A = (this.G.heroAilments || {})[type]; if (!A || h.dead || h.pure > this.t || this.immuneTo(P, type)) return;
    const L = h.ail || (h.ail = {}), o = L[A.kind], on = o && o.until > this.t ? o : null, n = { until: this.t + (A.time || 3) };
    if (A.share) n.dps = Math.max(on ? on.dps : 0, (d * A.share) / (A.time || 3)); if (A.amount) n.amt = Math.max(on ? on.amt : 0, A.amount);
    L[A.kind] = n; this.emit({ k: 'ail', pid: P.pid, x: h.x, z: h.z, s: A.kind, dur: A.time || 3, amt: n.amt || 0 });
  },
  ailing(h, kind) { const o = h.ail && h.ail[kind]; return o && o.until > this.t ? o : null; },
  ailAmt(h, kind) { const o = this.ailing(h, kind); return o ? o.amt || 0 : 0; },
  /** Burns and poison work on. They never take the last bit of health. */
  updateAil(P, dt) {
    const h = P.hero; if (!h.ail) return;
    for (const k of ['burn', 'poison']) { const o = this.ailing(h, k); if (o && h.hp > 1) { h.hp = Math.max(1, h.hp - o.dps * dt); h.lastHurt = this.t; } }
  },
  /** Everything bad falls off a hero. Returns how many things did. pure: seconds in which nothing new sticks. */
  cleanseHero(P, pure = 0) {
    const h = P.hero; let n = 0; if (h.rootUntil > this.t) { h.rootUntil = 0; n++; } for (const k of AILMENTS) if (this.ailing(h, k)) n++; h.ail = null; if (pure > 0) h.pure = Math.max(h.pure || 0, this.t + pure); return n;
  },

  /* ------------------------------------------------------------- healing */

  /** Give health to everyone on our side near a spot: heroes, mercenaries and minions (share of their health + flat). fn(target, amount healed, amount over) for more. */
  healAround(x, z, r, share, flat, fn) {
    for (const Q of this.players.values()) {
      const o = Q.hero; if (o.dead || Math.hypot(o.x - x, o.z - z) > r + (o.r || 0.4)) continue;
      const v = o.maxHp * share + flat, got = Math.min(v, o.maxHp - o.hp); o.hp += got; if (got > 0.5) this.emit({ k: 'heal', pid: Q.pid, x: o.x, z: o.z, v: Math.round(got), quiet: true }); if (fn) fn(o, got, v - got, Q);
    }
    for (const m of this.minions.values()) { if (m.down || m.decoy || !(m.maxHp > 0) || Math.hypot(m.x - x, m.z - z) > r + (m.r || 0.4)) continue; const v = m.maxHp * share + flat, got = Math.min(v, m.maxHp - m.hp); m.hp += got; if (got > 0.5 && m.merc) this.emit({ k: 'heal', pid: m.owner, x: m.x, z: m.z, v: Math.round(got), quiet: true }); }
  },
  mendAround(x, z, r, share) {
    if (!(share > 0)) return; for (const t of this.towers.values()) { if (Math.hypot(t.x - x, t.z - z) > r + 0.6 || t.hp >= t.maxHp - 0.5) continue; const v = Math.min(t.maxHp - t.hp, t.maxHp * share); t.hp += v; this.emit({ k: 'healT', id: t.id, x: t.x, z: t.z, v: Math.round(v) }); }
  },

  /** Healing Light: a warm nova that heals everyone it reaches. */
  healingLight(P, sk, area) {
    const h = P.hero, st = P.stats, M = mastery(st, sk), mod = (k) => this.skillMod(P, sk, k), r = sk.radius * area, pw = (1 + mod('heal') + M.dmg) * (1 + 0.03 * (h.level - 1)), x = h.x, z = h.z;
    this.emit({ k: 'holyNova', pid: P.pid, x, z, r, color: sk.color, kind: 'heal' });
    this.pending.push({ t: this.t + 0.18, fn: () => {
      const linger = mod('linger'), over = mod('over');
      this.healAround(x, z, r, sk.share * pw, sk.flat * pw, (o, got, rest) => {
        if (linger > 0) o.renew = { until: this.t + (sk.lingerTime || 5), hps: (o.maxHp * sk.share + sk.flat) * pw * linger / (sk.lingerTime || 5) };
        if (over > 0 && rest > 0) { o.shield = Math.max(o.shield || 0, Math.min(o.maxHp * (sk.shieldMax || 0.3), rest * over)); o.shieldUntil = this.t + (sk.shieldTime || 8); }
      });
      this.mendAround(x, z, r, mod('stone') * (1 + M.dmg));
      const burn = mod('burn'); if (burn > 0) { // Burning Light: it hurts what is not ours
        const hit = this.holyHit(P, sk, burn, 'arcane', 0.3); for (const e of [...this.enemiesNear(x, z, r)]) if (Math.hypot(e.x - x, e.z - z) < r + e.r) this.damageEnemy(e, hit, x, z);
      }
    } });
  },

  /** Purify: every ailment, root and jam falls off; with Grace nothing new sticks for a moment. */
  purifyNova(P, sk, area) {
    const h = P.hero, M = mastery(P.stats, sk), mod = (k) => this.skillMod(P, sk, k), r = sk.radius * area, x = h.x, z = h.z, pure = mod('grace') * (1 + (M.ail || 0)), relief = mod('relief'), swift = mod('swift');
    this.emit({ k: 'holyNova', pid: P.pid, x, z, r, color: sk.color, kind: 'pure' });
    for (const Q of this.players.values()) {
      const o = Q.hero; if (o.dead || Math.hypot(o.x - x, o.z - z) > r + (o.r || 0.4)) continue; const n = this.cleanseHero(Q, pure);
      if (n && relief > 0) { const v = Math.min(o.maxHp - o.hp, o.maxHp * relief * Math.min(3, n)); o.hp += v; if (v > 0.5) this.emit({ k: 'heal', pid: Q.pid, x: o.x, z: o.z, v: Math.round(v), quiet: true }); }
      if (swift > 0) o.swift = { until: this.t + (sk.swiftTime || 4), amt: swift };
      this.emit({ k: 'purified', pid: Q.pid, x: o.x, z: o.z, n, dur: pure, swift: swift > 0 ? swift : 0, st: sk.swiftTime || 4 });
    }
    for (const t of this.towers.values()) if (Math.hypot(t.x - x, t.z - z) <= r + 0.6) { if (t.jam) { t.jam = null; this.emit({ k: 'unjam', id: t.id }); } if (pure > 0) t.pure = this.t + pure; }
    const dispel = mod('dispel'); if (dispel > 0) for (const e of this.enemiesNear(x, z, r)) if (Math.hypot(e.x - x, e.z - z) < r + e.r) { if (this.t < e.wardUntil) { e.wardUntil = 0; this.emit({ k: 'foeWard', id: e.id, time: 0, color: sk.color }); } if (this.enemies.has(e.id)) { e.weakAmt = Math.max(this.t < e.weakUntil ? e.weakAmt : 0, Math.min(0.5, dispel)); e.weakUntil = Math.max(e.weakUntil, this.t + (sk.weakTime || 4)); } }
  },

  /** A blow made of light: damage, its type and who dealt it, with this hero's bonuses of the moment. */
  holyHit(P, sk, dmg, ty, kb, st = P.stats) {
    const M = mastery(st, sk);
    return { mainShare: 1, dmg: dmg * (this.heroDamageMult(P, sk) / (P.stats.attackDamage || 1)) * (1 + M.dmg) * (st[typeDamageStat(ty)] || 1), type: ty, crit: critOf(st, (sk.critChance || 0) + (st.critChance || 0) + M.crit + this.skillMod(P, sk, 'crit')), critMul: 1.5 + (st.critDamage || 0) + M.critDmg + this.skillMod(P, sk, 'critDamage'), kb: kb || 0, src: 'hero', pid: P.pid, skill: sk.id, attack: false, extra: [], ce: hitExtras(st, ty).ce };
  },

  /** White Fire: the cross comes down, and a ring of white fire bursts out of the ground: it strikes everything it passes, once. */
  whiteFire(P, sk, hit, area) {
    const mod = (k) => this.skillMod(P, sk, k), r = sk.radius * area, dur = sk.ringTime || 0.35, rings = 1 + this.rollCount(mod('echo')), h = P.hero, blind = mod('blind'), embers = mod('embers');
    h.act.dur = Math.max(h.act.dur, 0.72); h.act.slow = 0.85;
    const burst = (share) => {
      if (h.dead) return; const x = h.x + Math.cos(h.face) * (sk.ahead || 0.7), z = h.z + Math.sin(h.face) * (sk.ahead || 0.7), seen = new Set(), n = 6, h2 = share === 1 ? hit : { ...hit, dmg: hit.dmg * share };
      this.emit({ k: 'whiteFire', pid: P.pid, x, z, r, dur, color: sk.color });
      for (let i = 0; i < n; i++) this.pending.push({ t: this.t + (i / n) * dur, fn: () => {
        const far = ((i + 1) / n) * r; for (const e of [...this.enemiesNear(x, z, far)]) if (!seen.has(e.id) && Math.hypot(e.x - x, e.z - z) < far + e.r) { seen.add(e.id); this.damageEnemy(e, h2, x, z); if (blind > 0 && this.enemies.has(e.id) && Math.random() < blind) this.stunEnemy(e, sk.blindTime || 0.8); }
      } });
      if (embers > 0) this.pending.push({ t: this.t + dur, fn: () => { this.grounds.push({ x, z, r: r * 0.85, t: 0, dur: sk.emberTime || 3, dps: hit.dmg * embers, type: 'fire', kind: 'fire', tick: 0, src: 'hero', pid: P.pid, crit: 0, critMul: 1.5, ce: null }); } });
    };
    for (let i = 0; i < rings; i++) this.pending.push({ t: this.t + (sk.delay || 0.3) + i * 0.45, fn: () => burst(i ? 0.6 : 1) });
  },

  /* ------------------------------------------------------------- Sanctuary (the Nun's dodge) */

  /** The holy cross goes into the ground. While it stands there it heals, mends and strikes once a second, and drinks her mana. */
  sanctuary(P, sk) {
    const h = P.hero, slot = this.slotNow(P, sk), st = P.stats, item = this.crossItem(P, slot), atk = P.backSk && P.backSk.has(sk.id) ? (this.data.items[item] || {}).attack : P.attack; h.cd.dash = sk.cast || 0.6; h.act = { skill: sk.id, t: 0, dur: sk.cast || 0.62, slow: 0.95 }; h.invuln = Math.max(h.invuln, sk.invuln || 0.45);
    h.cross = { mode: 'plant', slot, atk, x: h.x, z: h.z, tick: 0, st, busy: this.t + (sk.cast || 0.62) }; this.endBlock(P);
    this.pending.push({ t: this.t + (sk.delay || 0.3), fn: () => {
      const C = h.cross; if (!C || C.mode !== 'plant') return; if (h.dead) { h.cross = null; return; }
      let x = h.x + Math.cos(h.face) * (sk.ahead || 0.95), z = h.z + Math.sin(h.face) * (sk.ahead || 0.95); if (!this.inGrid(this.tileOf(x), this.tileOf(z)) || this.solid(this.tileOf(x), this.tileOf(z)) || !this.sameLevel(x, z, h.x, h.z)) { x = h.x; z = h.z; }
      Object.assign(C, { mode: 'up', x, z, face: h.face, tick: sk.pulse || 1, at: this.t }); this.armed(P, false, slot); h.drawnUntil = 0;
      this.emit({ k: 'crossPlant', pid: P.pid, x, z, face: h.face, slot, r: this.crossReach(P, sk), item });
    } });
  },
  /** Which cross it is (the item's id), for the picture of it. */
  crossItem(P, slot) { return (P.fullEquip || P.equip || {})[slot] || null; },
  crossReach(P, sk) { const st = (P.hero.cross && P.hero.cross.st) || P.stats; return sk.radius * (1 + this.skillMod(P, sk, 'area') + mastery(st, sk).area); },
  crossDrain(P, sk) { return sk.drain * factor(this.skillMod(P, sk, 'mana') + mastery(P.stats, sk).cost) * factor(this.skillMod(P, sk, 'drain')); },

  /** v50: how much of her mana regeneration is left while the cross stands: 60% slower, Steady Breath brings that down to 30% ("regenSlow", "regenSlowLeast"). */
  crossRegen(P) { const sk = this.data.skills[P.moveSkill] || {}, s = sk.regenSlow || 0; return 1 - Math.max(Math.min(s, sk.regenSlowLeast || 0), s - this.skillMod(P, sk, 'breath')); },

  /** v49, v64: a weapon leaves the hero (on: false; it stands in the ground, or was thrown) or comes home. slot: where it belongs, "mainHand", "offHand" (a shield, v78) or "quiver" (the back). All of them can be out at once. */
  armed(P, on, slot) { const O = P.out || (P.out = {}); if (on) delete O[slot]; else O[slot] = true; this.handsNow(P); },
  /** What the hands hold while something is out, and the numbers that go with it: what hangs on the back comes into empty hands (v54), else the other hand or bare hands fight. */
  handsNow(P) {
    const O = P.out || {}, D = this.data;
    if (!O.mainHand && !O.quiver && !O.offHand) { P.out = P.bareProfile = null; P.bareArm = false; if (!P.fullStats) return; P.stats = P.fullStats; P.equip = P.fullEquip; P.backSk = P.fullBackSk; if (!this.remote) P.attack = P.fullAttack; /* (a guest is told by the host) */ P.fullStats = P.fullEquip = P.fullAttack = null; return; }
    if (!P.fullStats) { P.fullStats = P.stats; P.fullEquip = P.equip; P.fullAttack = P.attack; P.fullBackSk = P.backSk; }
    const F = P.fullEquip || {}, inv = (P.profile || {}).inventory || {}, eq = { ...(inv.equip || {}) }, hold = { ...F }, arm = !!O.mainHand && !O.quiver && this.backArm(P);
    for (const k of ['mainHand', 'quiver', 'offHand']) if (O[k]) { delete eq[k]; delete hold[k]; } if (arm) for (const q of [eq, hold]) { q.mainHand = q.quiver; delete q.quiver; }
    P.bareArm = arm; P.bareProfile = { ...P.profile, inventory: { ...inv, equip: eq } }; P.equip = hold; P.backSk = O.quiver || arm ? new Set() : P.fullBackSk;
    if (!O.mainHand && !O.offHand) { P.stats = P.fullStats; if (!this.remote) P.attack = P.fullAttack; return; } // (one from the back: the hands keep what they hold)
    const S = heroStats(D, P.bareProfile, P.classId); for (const id of P.lvTaken || []) this.cardStats(S, this.levelCard(id)); for (const k of ['maxHp', 'maxMana', 'cavernHp', 'cavernRegen', 'pickupRadius']) S[k] = P.fullStats[k]; // (health, mana and the camp stay as they are)
    P.stats = S; if (this.remote) return; const off = D.items[hold.offHand]; P.attack = arm || hold.mainHand || (off && off.attack) || !D.skills.bare_hands ? heroAttack(D, P.bareProfile, P.classId) : 'bare_hands';
  },
  /** v54: is there a weapon on the back that can fight while the other one is out? A setting (Gameplay) can turn that off; a guest's comes with its profile. */
  backArm(P) { const F = P.profile || {}, on = F.backArm ?? (F.settings || {}).backArm, it = this.data.items[(P.fullEquip || P.equip || {}).quiver]; return on !== false && !!it && it.slot === 'mainHand' && !!it.attack; },
  /** Where the weapon belongs that this skill uses now: on the back, or in the hands (which may hold the one from the back). */
  slotNow(P, sk) { return (P.backSk && P.backSk.has(sk.id)) || P.bareArm ? 'quiver' : 'mainHand'; },
  /** What this hero holds right now, for "needs a ..." (see weaponNeed). */
  gearOf(P) { return P.bareProfile || P.profile; },

  /** Every step while the cross is away. Returns true when she must stand still (the cross is flying back to her). */
  updateCross(P, dt, input) {
    const h = P.hero, C = h.cross; if (!C) return false; const sk = this.data.skills[P.moveSkill]; if (!sk || sk.type !== 'sanctuary') { h.cross = null; this.armed(P, true, C.slot); return false; }
    if (C.mode === 'plant') return false; if (C.mode === 'step') return true; // (v78: she is on her way to it)
    if (C.mode === 'up') {
      h.mana -= this.crossDrain(P, sk) * dt; C.tick += dt;
      if (C.tick >= (sk.pulse || 1)) { C.tick -= sk.pulse || 1; this.crossPulse(P, sk, C); }
      const asked = input && input.dash && !(h.cd.dash > 0); if (input && asked) input.dash = false;
      if (h.mana <= 0.05 || asked) { h.mana = Math.max(0, h.mana); if (asked && h.mana > 0.05 && this.skillMod(P, sk, 'step') > 0 && !(P.profile || {}).noStep) this.stepToCross(P, sk); else this.recallCross(P, sk); return true; }
      return false;
    }
    // flying home, straight and at one speed
    const dx = h.x - C.x, dz = h.z - C.z, d = Math.hypot(dx, dz), step = (sk.flySpeed || 16) * dt; h.act = h.act || { skill: 'recall', t: 0, dur: 9, slow: 1 }; if (d > 0.1) h.face = Math.atan2(-dz, -dx);
    if (C.hit) for (const e of [...this.enemiesNear(C.x, C.z, C.hit.w)]) if (!C.hit.seen.has(e.id) && Math.hypot(e.x - C.x, e.z - C.z) < C.hit.w + e.r) { C.hit.seen.add(e.id); this.damageEnemy(e, C.hit.hit, C.x, C.z); if (C.hit.stun > 0 && this.enemies.has(e.id) && Math.random() < C.hit.stun) this.stunEnemy(e, sk.dazeTime || 0.8); }
    if (d <= step + 0.35) { this.crossHome(P, sk); return false; }
    C.x += (dx / d) * step; C.z += (dz / d) * step; return true;
  },
  crossPulse(P, sk, C) {
    const mod = (k) => this.skillMod(P, sk, k), M = mastery(C.st, sk), r = this.crossReach(P, sk), lv = 1 + 0.03 * (P.hero.level - 1), pw = (1 + mod('heal') + M.dmg) * lv;
    this.emit({ k: 'crossPulse', pid: P.pid, x: C.x, z: C.z, r, color: sk.color });
    const shelter = mod('shelter'); this.healAround(C.x, C.z, r, sk.healShare * pw, sk.healFlat * pw, shelter > 0 ? (o) => { o.shelter = { until: this.t + (sk.pulse || 1) + 0.3, amt: Math.min(0.5, shelter) }; } : null);
    this.mendAround(C.x, C.z, r, sk.mend * pw * (1 + mod('mend')));
    const hit = this.holyHit(P, sk, sk.damage * (1 + mod('damage')), 'seismic', sk.kb * (1 + mod('kb')), C.st); hit.extra = [{ type: 'arcane', share: (sk.arcane || 1) * (C.st.arcaneDamage || 1) / (C.st.seismicDamage || 1) }];
    for (const e of [...this.enemiesNear(C.x, C.z, r)]) if (Math.hypot(e.x - C.x, e.z - C.z) < r + e.r) this.damageEnemy(e, hit, C.x, C.z);
  },
  /** v52: what the flying cross does to everything in its way: the damage of one blow with it (her attack with it, its damage type and all that the cross adds); Homecoming makes it more. */
  flightHit(P, sk, C) {
    const it = this.data.items[this.crossItem(P, C.slot)] || {}, bs = this.data.skills[C.atk] || this.data.skills[it.attack] || this.data.skills.holy_smite, st = C.st, ty = bs.damageType || 'physical';
    const hit = this.holyHit(P, bs, bs.damage * (st.attackDamage || 1) * (1 + this.skillMod(P, sk, 'homecoming')), ty, sk.flyKb || 0.8, st); hit.crit += st.basicCrit || 0; hit.extra = hitExtras(st, ty).extra; hit.attack = true; hit.skill = sk.id; return hit;
  },
  /** v52: a great cross has ways of its own to strike (the item's "blows"), picked at random: { anim, time: how long, at: when it lands (0..1 of it), arc, range, damage, kb, kind }. */
  heavyBlow(P, cd) {
    const it = this.data.items[(P.equip || {}).mainHand], L = it && it.blows; if (!L || !L.length || P.merc) return null;
    const b = L[Math.floor(Math.random() * L.length)], time = Math.min(b.time || 0.9, cd * 0.94); return { ...b, time, land: time * (b.at || 0.5) };
  },
  /** v64: is she still heaving the cross into the ground? No other skill and no blow until it is done. */
  planting(P) { const C = P.hero.cross; return !!C && (C.mode === 'plant' || (C.mode === 'up' && C.busy > this.t)); },
  recallCross(P, sk) {
    const h = P.hero, C = h.cross; C.mode = 'fly'; C.fx = C.x; C.fz = C.z; this.endBlock(P); h.act = { skill: 'recall', t: 0, dur: 9, slow: 1 };
    C.hit = { hit: this.flightHit(P, sk, C), seen: new Set(), w: (sk.flyWidth || 1.1) * (1 + this.skillMod(P, sk, 'wake')), stun: this.skillMod(P, sk, 'daze') };
    this.emit({ k: 'crossFly', pid: P.pid, x: C.x, z: C.z, speed: sk.flySpeed || 16 });
  },
  /** v78: Grace Descending: she does not call the cross, she goes to it: gone in a flash of holy light, and down out of the light where it stands. The landing heals friends and shakes the ground.
   *  Numbers: "step" in data/skills/sanctuary.json. (When her mana runs out the cross still flies home by itself, with the Wheel of Judgement if she knows it.) */
  stepToCross(P, sk) {
    const h = P.hero, C = h.cross, S = sk.step, n = this.skillMod(P, sk, 'step'), st = C.st, M = mastery(st, sk), more = 1 + S.perPoint * (n - 1); C.mode = 'step'; this.endBlock(P); h.act = { skill: 'step', t: 0, dur: 9, slow: 1 }; h.invuln = Math.max(h.invuln, S.vanish + S.fall + 0.2);
    this.emit({ k: 'crossStep', pid: P.pid, x: h.x, z: h.z, tx: C.x, tz: C.z, dur: S.vanish });
    this.pending.push({ t: this.t + S.vanish, fn: () => {
      if (h.dead || h.cross !== C) return; const back = C.slot === 'quiver' && !(P.out && P.out.mainHand), r = S.radius * (1 + mastery(st, sk).area); h.x = C.x; h.z = C.z; h.face = C.face === undefined ? h.face : C.face; this.collide(h, false);
      h.cross = null; this.armed(P, true, C.slot); h.cd.dash = sk.cooldown * factor(this.skillMod(P, sk, 'cooldown') + mastery(P.stats, sk).cd); h.catchUntil = this.t + S.time; h.act = { skill: 'catch', t: 0, dur: S.time, slow: 1 };
      this.emit({ k: 'crossLand', pid: P.pid, x: h.x, z: h.z, face: h.face, back, slot: C.slot, time: S.time, fall: S.fall, r });
      this.pending.push({ t: this.t + S.fall, fn: () => {
        if (h.dead) return; const x = h.x, z = h.z, pw = (1 + this.skillMod(P, sk, 'heal') + M.dmg) * more * (1 + 0.03 * (h.level - 1)); this.healAround(x, z, r, S.heal * pw, S.healFlat * pw);
        const bs = this.data.skills[C.atk] || this.data.skills.holy_smite, hit = this.holyHit(P, bs, bs.damage * (st.attackDamage || 1) * S.damage * more * (1 + M.dmg), 'seismic', S.kb, st); hit.crit += st.basicCrit || 0; hit.skill = sk.id;
        for (const e of [...this.enemiesNear(x, z, r)]) if (Math.hypot(e.x - x, e.z - z) < r + e.r && (!this.heights || this.sameLevel(x, z, e.x, e.z))) this.damageEnemy(e, hit, x, z);
      } });
    } });
  },
  crossHome(P, sk) {
    const h = P.hero, C = h.cross, back = C.slot === 'quiver' && !(P.out && P.out.mainHand), hold = C && C.mode === 'fly' ? this.flingHit(P, sk, C, Math.hypot(C.fx - h.x, C.fz - h.z)) : null; h.cross = null; h.act = null; this.armed(P, true, C.slot); h.cd.dash = sk.cooldown * factor(this.skillMod(P, sk, 'cooldown') + mastery(P.stats, sk).cd);
    const fling = this.flingCross(P, sk, hold), time = (fling && sk.fling.time) || sk.catchTime || 0; // (v71: with the Wheel she does not catch it first, and is ready sooner)
    h.catchUntil = this.t + time; h.act = time ? { skill: 'catch', t: 0, dur: time, slow: 1 } : null;
    this.emit({ k: 'crossHome', pid: P.pid, x: h.x, z: h.z, back, slot: C.slot, face: h.face, time, ...(fling ? { fling } : {}) });
  },
  /** v61: Wheel of Judgement: how hard she flings the cross round. The way it came is measured once, when it arrives (it flies at one speed, so a longer way is also a longer flight). */
  flingHit(P, sk, C, away) {
    const F = sk.fling, n = this.skillMod(P, sk, 'fling'); if (!F || !(n > 0)) return null;
    const bs = this.data.skills[C.atk] || this.data.skills.holy_smite, st = C.st, far = Math.min(F.most, away), M = mastery(st, sk);
    const hit = this.holyHit(P, bs, bs.damage * (st.attackDamage || 1) * F.damage * (1 + F.perPoint * (n - 1)) * (1 + F.perMetre * far) * (1 + M.dmg), 'physical', F.kb, st); hit.crit += st.basicCrit || 0; hit.attack = true; hit.skill = sk.id;
    hit.extra = [...hitExtras(st, 'physical').extra, { type: 'seismic', share: F.seismic * (st.seismicDamage || 1) / (st.physicalDamage || 1) }]; hit.far = far / F.most; return hit;
  },
  /** ... and the fling itself: once round, starting before her and turning to her left. Everything near is struck when the cross comes past it. */
  flingCross(P, sk, hit) {
    if (!hit) return null; const h = P.hero, F = sk.fling, x = h.x, z = h.z, full = Math.PI * 2;
    this.pending.push({ t: this.t + F.at, fn: () => {
      if (h.dead) return;
      for (const e of [...this.enemiesNear(x, z, F.radius + 0.6)]) {
        const d = Math.hypot(e.x - x, e.z - z); if (d > F.radius + 0.6 + e.r || (this.heights && !this.sameLevel(x, z, e.x, e.z))) continue;
        const v = (((h.face - Math.atan2(e.z - z, e.x - x)) % full) + full) % full / full, u = 0.5 - Math.sin(Math.asin(1 - 2 * v) / 3); // (the turn starts and ends softly: when is it at this angle?)
        this.pending.push({ t: this.t + u * F.spin, fn: () => { if (!h.dead && this.enemies.has(e.id) && Math.hypot(e.x - x, e.z - z) < F.radius + 0.6 + e.r) this.damageEnemy(e, hit, x, z); } });
      }
    } });
    return { at: F.at, spin: F.spin, r: F.radius, far: Math.round(hit.far * 100) / 100 };
  },
  /** She fell, or the battle is over: the cross is simply hers again. */
  dropCross(P) { const h = P.hero, C = h.cross; if (!C) return; h.cross = null; if (h.act && (h.act.skill === 'recall' || h.act.skill === 'step')) h.act = null; this.armed(P, true, C.slot); this.emit({ k: 'crossHome', pid: P.pid, slot: C.slot, x: h.x, z: h.z, lost: true }); },
};
