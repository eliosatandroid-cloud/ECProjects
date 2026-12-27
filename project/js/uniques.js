// v80: the unique items: what they do in a battle. The items: data/items/u_*.json (written by tools/gen_uniques.py), the spells they set off: data/skills/u_*.json, the looks: js/uniquefx.js.
// Each of their powers is a stat like any other (so it can be boosted at the wizard, if "boost" in data/game.json has it):
//   hpCast        an active skill that still recharges can be used for health as well as mana      novaSeismic, novaLightning  damage of the wave that a blocked hit sets off
//   critBolt      damage of the bolt when a basic attack crits (every 3 s)                          ghostDagger                 damage of the dagger that flies off with a basic attack
//   bowCooldown, bowMana   recharge and mana of skills that need a bow (-0.75 = 75% less)           lightningMana               mana for each point of lightning damage that it swallows
//   blockBeam     damage a second of the beam while a block is held                                 allArcane                   all damage becomes arcane, times this
//   bladeBow      more damage for skills that need a melee weapon ("handTags" of the item: what else it counts as)
//   manaToHp      health for each point of mana, while hurt                                         frostWake                   seconds the trail of a dodge lasts
//   echoCast      the chance that a spell goes off twice                                            fifthBlow                   seismic damage of every fifth basic attack
//   phoenix       the share of health one rises with instead of dying
// v81, each carried by one boss ("dropBoss" of the item):
//   critRain      fire damage of each arrow of the rain that a critical hit calls down (every 5 s)  critAnswer   the same (physical) on whoever lands a critical hit on you
//   orbDamage     arcane damage of the orb that circles you (two of these rings: one orb, the better one)
import { schoolOf, mastery, hitExtras, typeDamageStat } from './dmg.js';

const TAU = Math.PI * 2, R = Math.random, ECHOES = new Set(['projectile', 'rain', 'cloud', 'hex', 'meteor', 'healnova']);

export const uniqueMethods = {
  /** A blow of a unique item: with everything that helps a spell (or an attack: the "school" of the skill). */
  uniqueHit(P, id, dmg, type, kb = 0) {
    const sk = this.data.skills['u_' + id] || {}, st = P.stats, hit = this.holyHit(P, sk, dmg, type, kb), ms = this.shieldOf(P); hit.pierceArm = st.armourPierce || 0; hit.pierceFlat = st.armourPierceFlat || 0; hit.extra = hitExtras(st, type).extra; hit.attack = schoolOf(sk) === 'attack'; hit.unique = true;
    if (ms) { hit.dmg *= 1 + ms.dmg; hit.crit += ms.crit; } return hit;
  },
  uniqueArea(P, id) { return 1 + mastery(P.stats, this.data.skills['u_' + id] || {}).area; },
  /** Everything within r of a spot, once. */
  uniqueBlast(x, z, r, hits) { for (const e of [...this.enemiesNear(x, z, r)]) if (!e.def.portal && Math.hypot(e.x - x, e.z - z) < r + e.r && this.sameLevel(x, z, e.x, e.z)) for (const h of hits) if (this.enemies.has(e.id)) this.damageEnemy(e, h, x, z); },

  /* ---- The Blood Debt: a skill before it is ready, for health */
  /** Health it takes to use this skill right now (0: none; it is ready, or he does not wear the ring). */
  castHp(P, sk) { const left = P.hero.cd[sk.id] || 0; return left > 0 && P.stats.hpCast > 0 ? this.skillCost(P, sk) * Math.min(1, left / Math.max(0.1, this.skillRecharge(P, sk))) : 0; },
  /** Galewhisper: how much shorter the recharge of a bow skill is. */
  bowPace(P, sk) { return P.stats.bowCooldown && (sk.weapon || []).includes('bow') ? Math.max(0.05, 1 + P.stats.bowCooldown) : 1; },
  bowPrice(P, sk) { return P.stats.bowMana && (sk.weapon || []).includes('bow') ? 1 + P.stats.bowMana : 1; },

  /* ---- Stormglass Aegis */
  blockNova(P) {
    const st = P.stats, h = P.hero, sk = this.data.skills.u_nova; if (!sk || !(st.novaSeismic > 0 || st.novaLightning > 0) || h.novaAt > this.t) return; h.novaAt = this.t + (sk.every || 0.25); const r = sk.radius * this.uniqueArea(P, 'nova'), x = h.x, z = h.z;
    this.emit({ k: 'uNova', pid: P.pid, x, z, r }); this.pending.push({ t: this.t + 0.06, fn: () => this.uniqueBlast(x, z, r, [st.novaSeismic > 0 && this.uniqueHit(P, 'nova', st.novaSeismic, 'seismic', sk.knockback), st.novaLightning > 0 && this.uniqueHit(P, 'nova', st.novaLightning, 'lightning')].filter(Boolean)) });
  },

  /* ---- Verdict of the Storm */
  critBolt(P, e) {
    const h = P.hero, sk = this.data.skills.u_bolt; if (!sk || h.boltAt > this.t) return; h.boltAt = this.t + (sk.every || 3); const r = sk.radius * this.uniqueArea(P, 'bolt'), x = e.x, z = e.z;
    this.pending.push({ t: this.t + 0.12, fn: () => { this.emit({ k: 'uBolt', pid: P.pid, x, z, r }); this.uniqueBlast(x, z, r, [this.uniqueHit(P, 'bolt', P.stats.critBolt, 'lightning')]); } });
  },

  /* ---- v81: The Queen's Ember, The King's Reprisal: arrows out of the sky */
  arrowRain(P, id, x, z, dmg, type) {
    const sk = this.data.skills['u_' + id]; if (!sk) return; const rad = sk.radius * this.uniqueArea(P, id), n = sk.count || 14, hit = this.uniqueHit(P, id, dmg, type); this.emit({ k: 'uRain', pid: P.pid, x, z, r: rad, dur: sk.duration + 0.3, fire: type === 'fire' ? 1 : 0 });
    for (let i = 0; i < n; i++) { const a = R() * TAU, q = Math.sqrt(R()) * rad, ax = x + Math.cos(a) * q, az = z + Math.sin(a) * q; this.pending.push({ t: this.t + 0.25 + (i / n) * sk.duration, fn: () => { this.emit({ k: 'drop', x: ax, z: az, color: sk.color, model: sk.model }); this.uniqueBlast(ax, az, sk.hitRadius, [hit]); } }); }
  },
  critRain(P, e) { const h = P.hero, sk = this.data.skills.u_ember_rain; if (!sk || h.rainAt > this.t) return; h.rainAt = this.t + (sk.every || 5); this.arrowRain(P, 'ember_rain', e.x, e.z, P.stats.critRain, 'fire'); },
  /** by: whoever landed the critical hit (it may be dead by the time its arrow arrives: then they fall where it stood). */
  critAnswer(P, by) { const h = P.hero, sk = this.data.skills.u_reprisal; if (!(P.stats.critAnswer > 0) || !sk || !by || by.x === undefined || h.answerAt > this.t) return; h.answerAt = this.t + (sk.every || 5); this.arrowRain(P, 'reprisal', by.x, by.z, P.stats.critAnswer, 'physical'); },

  /* ---- v81: The Herald's Orbit */
  /** Where the orb of a hero is at a time t. */
  orbAt(h, t) { const sk = this.data.skills.u_orbit || {}, a = t * (sk.turn || 3.4); return [h.x + Math.cos(a) * (sk.radius || 2.1), h.z + Math.sin(a) * (sk.radius || 2.1)]; },
  orbStep(P) {
    const h = P.hero, dmg = P.stats.orbDamage, sk = this.data.skills.u_orbit; if (!(dmg > 0) || h.dead || !sk) return; const [x, z] = this.orbAt(h, this.t), r = (sk.size || 0.45) * this.uniqueArea(P, 'orbit'), M = h.orbHits || (h.orbHits = new Map());
    for (const e of [...this.enemiesNear(x, z, r + 1)]) { if (e.def.portal || M.get(e.id) > this.t || Math.hypot(e.x - x, e.z - z) > r + e.r || !this.sameLevel(x, z, e.x, e.z)) continue; M.set(e.id, this.t + (sk.every || 0.9)); this.emit({ k: 'uOrb', pid: P.pid, x, z }); this.damageEnemy(e, this.uniqueHit(P, 'orbit', dmg, 'arcane'), x, z); }
    if (M.size > 60) for (const [id, t] of M) if (t <= this.t) M.delete(id);
  },

  /* ---- after every basic attack: Ghostfang, the Gauntlets of the Fifth Blow */
  afterBasic(P, sk, face, tx, tz, range) {
    const st = P.stats, h = P.hero;
    if (st.ghostDagger > 0) this.throwGhost(P, face);
    if (st.fifthBlow > 0) { h.blows = ((h.blows || 0) + 1) % 5; if (!h.blows) {
      const d = Math.hypot(tx - h.x, tz - h.z), far = sk.type === 'melee' ? Math.min(d, range * 0.8) : d, x = h.x + Math.cos(face) * far, z = h.z + Math.sin(face) * far, K = this.data.skills.u_fifth, r = K.radius * this.uniqueArea(P, 'fifth');
      this.pending.push({ t: this.t + 0.14 + (sk.type === 'melee' ? 0 : Math.min(0.5, far / 18)), fn: () => { this.emit({ k: 'uQuake', pid: P.pid, x, z, r }); this.uniqueBlast(x, z, r, [this.uniqueHit(P, 'fifth', st.fifthBlow, 'seismic', K.knockback)]); } });
    } }
  },
  /** The spectral dagger: ahead, and round and round while it goes. What it meets first breaks it into shards. */
  throwGhost(P, face) {
    const h = P.hero, sk = this.data.skills.u_ghost; if (!sk) return; const hit = this.uniqueHit(P, 'ghost', P.stats.ghostDagger, 'arcane', 0.1), c = Math.cos(face), s = Math.sin(face), side = (h.ghostSide = -(h.ghostSide || 1)), id = this.nextId++; let t = 0;
    const q = { owner: 'hero', pid: P.pid, x: h.x + c * 0.8, z: h.z + s * 0.8, y: 1.05, vx: c * sk.speed, vz: s * sk.speed, left: sk.range * 1.75, r: sk.wide, hit, model: 'proj_ghost_dagger', color: sk.color, size: 0.18, scale: 1, pierce: 0, hitSet: new Set(), id, t: 0 };
    q.steer = (dt) => { t += dt; const a = side * sk.turn * t, k = 6.2 * Math.min(1, t * 5); q.vx = c * sk.speed - Math.sin(face + a) * side * k; q.vz = s * sk.speed + Math.cos(face + a) * side * k; if (t * sk.speed > sk.range) q.left = 0; }; // (a circle that moves ahead: a spiral)
    q.onHit = (e) => {
      this.emit({ k: 'uShatter', x: q.x, z: q.z }); const n = sk.shards || 5, a0 = R() * TAU, h2 = { ...hit, dmg: hit.dmg * (sk.shardShare || 0.34), kb: 0 };
      for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; this.projs.push({ owner: 'hero', pid: P.pid, x: q.x, z: q.z, y: 1, vx: Math.cos(a) * 11, vz: Math.sin(a) * 11, left: sk.shardRange || 2.6, r: 0.3, hit: h2, model: 'proj_ghost_shard', color: sk.color, size: 0.1, scale: 1, pierce: 0, hitSet: new Set([e.id]), id: this.nextId++, t: 0 }); }
    };
    this.projs.push(q);
  },

  /* ---- Thunderdrinker Mail: what is left of a blow of lightning after it has drunk */
  drinkLightning(P, d) {
    const k = P.stats.lightningMana, h = P.hero; if (!(k > 0) || !(d > 0)) return d; const room = Math.max(0, this.manaCap(P) - h.mana), take = Math.min(d, room / k); if (!(take > 0)) return d;
    h.mana += take * k; this.emit({ k: 'uDrink', pid: P.pid, x: h.x, z: h.z, v: Math.round(take * k) }); return d - take < 0.01 ? 0 : d - take;
  },

  /* ---- Seraph's Echo: every tick of a held block */
  blockBeam(P, dt) {
    const h = P.hero, st = P.stats, sk = this.data.skills.u_beam; if (!sk || !(st.blockBeam > 0) || !h.block) return; h.beamT = (h.beamT ?? 0) - dt; if (h.beamT > 0) return; h.beamT += sk.tick || 0.2; if (h.beamT < 0) h.beamT = sk.tick || 0.2;
    const c = Math.cos(h.face), s = Math.sin(h.face), most = sk.length * this.uniqueArea(P, 'beam'); let len = 0.6; for (; len < most; len += 0.4) { const x = h.x + c * len, z = h.z + s * len; if (!this.shotClear(h.x, h.z, x, z) || !this.sameLevel(h.x, h.z, x, z)) break; } len = Math.min(len, most); // (a rock stops it)
    this.emit({ k: 'uBeam', pid: P.pid, x: h.x, z: h.z, face: h.face, len, w: sk.width, dur: (sk.tick || 0.2) + 0.08 }); const half = this.uniqueHit(P, 'beam', (st.blockBeam * (sk.tick || 0.2)) / 2, 'lightning'); half.extra = [...half.extra, { type: 'arcane', share: (st.arcaneDamage || 1) / (st.lightningDamage || 1) }];
    for (const e of [...this.enemiesNear(h.x + (c * len) / 2, h.z + (s * len) / 2, len / 2 + 1.5)]) { if (e.def.portal) continue; const dx = e.x - h.x, dz = e.z - h.z, u = dx * c + dz * s, v = Math.abs(dz * c - dx * s); if (u > -e.r && u < len + e.r && v < sk.width + e.r) this.damageEnemy(e, half, h.x, h.z); }
  },

  /* ---- Violet Eclipse: the parts of a blow, all turned into arcane damage */
  toArcane(P, comps) {
    const st = P.stats, k = st.allArcane; if (!(k > 0)) return comps; let sum = 0; const main = comps[0][0], own = st[typeDamageStat(main)] || 1;
    for (const [ty, share] of comps) sum += ty === 'arcane' ? share : (share * k * (st.arcaneDamage || 1)) / (ty === main ? own : st[typeDamageStat(ty)] || 1); return [['arcane', sum]];
  },

  /* ---- The Bloodwell: mana becomes health while he is hurt */
  wellFlow(P, dt) {
    const k = P.stats.manaToHp, h = P.hero; if (!(k > 0) || h.dead || h.hp >= h.maxHp - 0.01 || h.mana <= 0) return; const use = Math.min(10 * dt, h.mana, (h.maxHp - h.hp) / k); h.mana -= use; h.hp = Math.min(h.maxHp, h.hp + use * k);
    if (!(h.wellAt > this.t)) { h.wellAt = this.t + 0.5; this.emit({ k: 'uWell', pid: P.pid, x: h.x, z: h.z }); }
  },

  /* ---- Frostwake Treads: the trail of a dodge */
  frostSpot(P, x, z, r) { this.grounds.push({ x, z, r, t: 0, dur: P.stats.frostWake, dps: 0, kind: 'frost', slow: 0.45, tick: 0.3, src: 'hero', pid: P.pid }); },
  frostDodge(P) { const h = P.hero; if (!(P.stats.frostWake > 0)) return; if (h.dashT > 0) { h.wakeX = h.x; h.wakeZ = h.z; this.frostSpot(P, h.x, h.z, 1.2); } else this.frostSpot(P, h.x, h.z, 2.8); },
  frostStep(P) { const h = P.hero; if (!(P.stats.frostWake > 0) || h.wakeX === undefined || Math.hypot(h.x - h.wakeX, h.z - h.wakeZ) < 1.3) return; h.wakeX = h.x; h.wakeZ = h.z; this.frostSpot(P, h.x, h.z, 1.2); },

  /* ---- Crown of Echoes */
  echoSpell(P, sk, aim) {
    if (!(P.stats.echoCast > 0) || schoolOf(sk) !== 'spell' || !ECHOES.has(sk.type) || !(R() < P.stats.echoCast)) return; const h = P.hero, at = aim ? { ...aim } : null;
    this.pending.push({ t: this.t + 0.35, fn: () => { if (h.dead || this.over) return; const cd = h.cd[sk.id], atk = h.cd.attack; this.emit({ k: 'uEcho', pid: P.pid, x: h.x, z: h.z }); this.heroUse(P, sk, at, true); h.cd[sk.id] = Math.max(0, (cd || 0)); h.cd.attack = atk; } });
  },

  /* ---- Ember of the Phoenix: true when it wakes and he does not fall */
  phoenixRise(P) {
    const h = P.hero, k = P.stats.phoenix, sk = this.data.skills.u_phoenix; if (!(k > 0) || h.phoenixAt > this.t || !sk) return false; h.phoenixAt = this.t + (sk.rest || 120); h.hp = h.maxHp * Math.min(1, k); h.invuln = Math.max(h.invuln, 1.6); const r = sk.radius * this.uniqueArea(P, 'phoenix');
    this.emit({ k: 'uPhoenix', pid: P.pid, x: h.x, z: h.z, r }); this.uniqueBlast(h.x, h.z, r, [this.uniqueHit(P, 'phoenix', sk.damage, 'fire', sk.knockback)]); return true;
  },

  /* ---- how one is found */
  /** A boss: 5%, an enchanted monster: 1% ("itemDrops" > "unique" in data/game.json). v81: a boss with an item of its own ("dropBoss") drops that one a third of the time ("special"); nobody else ever drops it. */
  uniqueDrop(e, P) {
    const U = (this.G.itemDrops || {}).unique || {}, p = e.boss && !e.extra ? U.boss ?? 0.05 : e.ench ? U.enchanted ?? 0.01 : 0; if (!(p > 0) || R() >= p) return; const A = Object.values(this.data.items).filter((b) => b.unique), L = A.filter((b) => !b.dropBoss), own = e.boss ? A.filter((b) => b.dropBoss === e.type) : []; if (!L.length) return;
    const Q = own.length && R() < (U.special ?? 0.33) ? own : L, it = Q[Math.floor(R() * Q.length)]; (P.run.items = P.run.items || []).push(it.id); this.emit({ k: 'itemDrop', pid: P.pid, item: it.id, x: e.x, z: e.z, unique: 1 });
  },
};
