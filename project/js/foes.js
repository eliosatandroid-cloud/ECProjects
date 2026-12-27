// v39: monsters with skills. A monster file may have "skills": [{ "type", "name", "text", "cooldown", "first", "windup", "range", ... }].
// It uses the first one that is ready and makes sense; while it winds up it stands still, and a stun, a freeze or a disruption (arcane crit) breaks it off.
//   volley  a fan of shots ("count", "arc" in degrees, "speed", "model")            rain   a shower on a marked spot ("radius", "hits")
//   bomb    thrown at a tower first, bursts ("radius")                              call   brings helpers ("who", "count", "max" alive at once)
//   blink   jumps on along its way, over walls and towers ("tiles")                 hop    leaps back from a hero who is too near ("near", "force")
//   mend    heals the monsters around it ("radius", "heal" = share of their health)  ward   they take less damage for a while ("radius", "less", "time")
//   jam     towers in reach shoot slower ("radius" or "one": true, "slow", "time")   root   holds a hero to the spot ("range", "time")
// "damage" is always a multiple of the monster's own blow. Also here: at night one kind of monster from somewhere else joins in.
const TAU = Math.PI * 2;
const inR = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r;

const TAU2 = Math.PI * 2;
export const foeMethods = {
  /** v39: the stranger of the night: any monster that does not live here (no boss, nothing marked "noNight"). */
  pickNightGuest() {
    this.nightGuest = null; const R = this.region, C = this.G.night || {}; if (!this.night || this.remote || this.village || C.guest === false || R.nightGuest === false) return;
    const here = new Set((R.monsters || []).map((m) => m.type)), L = Object.values(this.data.monsters).filter((m) => m.tier !== 'boss' && !m.portal && !m.noNight && !m.called && !here.has(m.id) && m.cost > 0); if (!L.length) return;
    const m = L[Math.floor(Math.random() * L.length)], W = (R.monsters || []).map((q) => q.weight || 1), avg = W.reduce((a, b) => a + b, 0) / Math.max(1, W.length);
    this.nightGuest = { type: m.id, weight: avg * (C.guestWeight || 1.2) / Math.max(1, Math.sqrt(m.cost)), minWave: Math.min(m.minWave || 1, 3) };
  },

  /** What a skill is aimed at: the nearest hero, tower or defended point in reach ("prefer" looks for that kind first). */
  foeAim(e, range, prefer, kind) { // kind: how the height tells (heights.js: carry)
    const far = kind && this.heights ? (q, d) => d / this.carryTo(e, q, kind) : (q, d) => d;
    const L = { hero: null, tower: null, cavern: null }, D = { hero: range, tower: range, cavern: range };
    const shy = this.stoneFx.shy; if (!shy) for (const P of this.players.values()) { const h = P.hero, d = far(h, Math.hypot(h.x - e.x, h.z - e.z)); if (!h.dead && d < D.hero) { D.hero = d; L.hero = { kind: 'hero', pid: P.pid, x: h.x, z: h.z }; } }
    for (const m of this.minions.values()) { const d = far(m, Math.hypot(m.x - e.x, m.z - e.z)); if (!m.down && (!shy || m.taunt) && d < D.hero) { D.hero = d; L.hero = { kind: 'minion', id: m.id, x: m.x, z: m.z }; } }
    for (const t of this.towers.values()) { const d = far(t, Math.hypot(t.x - e.x, t.z - e.z)); if (d < D.tower) { D.tower = d; L.tower = { kind: 'tower', id: t.id, x: t.x, z: t.z }; } }
    const c = this.nearCavern(e.x, e.z); { const d = far(c, Math.hypot(c.x - e.x, c.z - e.z) - c.half); if (d < D.cavern) { D.cavern = d; L.cavern = { kind: 'cavern', c, x: c.x, z: c.z }; } }
    if (prefer && L[prefer]) return L[prefer]; let b = null; for (const k of ['hero', 'tower', 'cavern']) if (L[k] && (!b || D[k] < D[b])) b = k; return b && L[b];
  },
  foesNear(e, r) { return this.enemiesNear(e.x, e.z, r).filter((q) => !q.def.portal && q.inside && inR(q, e, r + q.r)); },

  /** v43: the Crazy Witch's flight: round and round a hero, throwing orbs at them, then off and away. Over everything, so nothing stops her on the way. */
  updateWhirl(e, dt) {
    const O = e.whirl, S = O.S; let P = this.players.get(O.pid), h = P && P.hero; e.moving = S.radius || 5;
    O.t += dt; const T = S.time || 1.5, f = Math.min(1, O.t / T);
    if (h && !h.dead) { const k = Math.min(1, dt * 4); O.cx += (h.x - O.cx) * k; O.cz += (h.z - O.cz) * k; } // the circle keeps up with the hero
    if (O.t <= T) {
      const R = S.radius || 5.5, a = O.a0 + O.dir * (S.turns || 1) * TAU2 * f, r = O.r0 + (R - O.r0) * Math.min(1, f / 0.2);
      e.x = O.cx + Math.cos(a) * r; e.z = O.cz + Math.sin(a) * r; e.face = a + (O.dir * Math.PI) / 2;
      while (O.fired < (S.shots || 6) && f >= (O.fired + 0.5) / (S.shots || 6)) {
        O.fired++; if (!h || h.dead) continue; const b = Math.atan2(h.z - e.z, h.x - e.x), sp = S.speed || 3.4;
        this.projs.push({ owner: 'enemy', x: e.x + Math.cos(b) * (e.r + 0.3), z: e.z + Math.sin(b) * (e.r + 0.3), y: 1.1, vx: Math.cos(b) * sp, vz: Math.sin(b) * sp, left: S.reach || 13, r: S.size || 0.45, dmg: this.foeDamage(e, S), type: S.damageType || 'arcane', model: S.model || 'proj_hex_orb', color: S.color || '#b04dff', size: 0.4, scale: 1, spin: [0, 300, 0], explode: 0, shooter: e.id, id: this.nextId++, t: 0 });
        this.emit({ k: 'whirlShot', x: e.x, z: e.z, color: S.color || '#b04dff' });
      }
      return true;
    }
    if (!O.to) { // away: the furthest open spot, rather straight on
      let best = null, bs = -1; for (let k = 0; k < 16; k++) { const a = e.face + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.39, d = S.away || 9; for (let q = d; q > 2; q -= 1.5) { const x = e.x + Math.cos(a) * q, z = e.z + Math.sin(a) * q, i = this.tileOf(x), j = this.tileOf(z), c = this.cellAt(i, j); if ((c === 0 || c === 4) && this.outBy(x, z) < -1.2) { const s = q - Math.ceil(k / 2) * 0.7 + (h ? Math.min(6, Math.hypot(x - h.x, z - h.z)) * 0.3 : 0); if (s > bs) { bs = s; best = { x, z }; } break; } } }
      O.to = best || { x: this.nearCavern(e.x, e.z).x + 4, z: this.nearCavern(e.x, e.z).z + 4 }; O.fx = e.x; O.fz = e.z; e.face = Math.atan2(O.to.z - e.z, O.to.x - e.x); this.emit({ k: 'whirlAway', id: e.id, x: e.x, z: e.z });
    }
    const A = S.awayTime || 0.45, u = Math.min(1, (O.t - T) / A), s = 1 - (1 - u) * (1 - u); e.x = O.fx + (O.to.x - O.fx) * s; e.z = O.fz + (O.to.z - O.fz) * s;
    if (u >= 1) { e.whirl = null; e.cd = Math.max(e.cd, 0.8); e.blockTower = 0; }
    return true;
  },

  /** Is there a reason to use it now? Returns what it is for (kept until it goes off), or null. */
  foeWants(e, S, h, heroD) {
    switch (S.type) {
      case 'volley': { const q = this.foeAim(e, S.range || 9, S.prefer || 'hero', 'straight'); return q && this.shotClear(e.x, e.z, q.x, q.z, q.c ? q.c.half : 0.4) ? q : null; } // v41: not into a rock
      case 'rain': return this.foeAim(e, S.range || 9, S.prefer || 'hero', 'high');
      case 'bomb': return this.foeAim(e, S.range || 8, S.prefer || 'tower', 'high');
      case 'root': return h && heroD < (S.range || 7) && !(this.t < (h.rootUntil || 0)) ? { kind: 'hero', pid: h.pid, x: h.x, z: h.z } : null;
      case 'whirl': return h && heroD < (S.range || 13) ? { kind: 'hero', pid: h.pid, x: h.x, z: h.z } : null;
      case 'hop': return h && heroD < (S.near || 3) ? { x: h.x, z: h.z } : null;
      case 'call': { let n = 0; for (const q of this.enemies.values()) if (q.caller === e.id) n++; return n < (S.max || 4) && this.enemies.size < ((this.G.waves || {}).maxAlive || 70) + 10 && (heroD < 16 || this.towerWithin(e.x, e.z, 14)) ? { n: Math.min(S.count || 2, (S.max || 4) - n) } : null; }
      case 'mend': { let n = 0; for (const q of this.foesNear(e, S.radius || 5)) if (q.hp < q.maxHp * 0.75) n++; return n >= (S.least || 1) ? {} : null; }
      case 'ward': { let n = 0; for (const q of this.foesNear(e, S.radius || 5)) if (!(this.t < q.wardUntil)) n++; return n >= (S.least || 2) && (heroD < 14 || this.towerWithin(e.x, e.z, 11)) ? {} : null; }
      case 'jam': return S.one ? (() => { const q = this.foeAim(e, S.range || 8, 'tower'); return q && q.kind === 'tower' ? q : null; })() : this.towerWithin(e.x, e.z, S.radius || 6) ? {} : null;
      case 'blink': return (this.towerWithin(e.x, e.z, S.when || 5) || e.hp < e.maxHp * 0.6) ? this.blinkSpot(e, S.tiles || 4) : null;
      default: return this.bossWants(e, S, h, heroD);
    }
  },

  /** Further along its way to the defended point: over towers and walls, but never into them. */
  blinkSpot(e, tiles) {
    const N = this.N, F = this.flowDirect; let i = this.tileOf(e.x), j = this.tileOf(e.z), last = null, n = 0; if (!F || !this.inGrid(i, j)) return null;
    for (; n < tiles; n++) {
      let b = F[j * N + i], bi = -1, bj = -1; for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) if (this.inGrid(a, c) && F[c * N + a] < b - 1e-3) { b = F[c * N + a]; bi = a; bj = c; }
      if (bi < 0) break; i = bi; j = bj; const cell = this.cells[j * N + i]; if (cell === 0 || cell === 4) last = { x: this.tx(i), z: this.tx(j), n };
    }
    return last && last.n >= 1 && Math.hypot(last.x - e.x, last.z - e.z) > 2.5 ? last : null;
  },

  /** One tick of a monster's skills. True: it is busy with one (it neither walks nor strikes). */
  foeSkills(e, dt, h, heroD) {
    const L = e.def.skills, K = e.sk || (e.sk = L.map((S) => (S.first === undefined ? (S.cooldown || 8) * 0.5 : S.first) * (0.7 + Math.random() * 0.6)));
    if (e.cast) { e.cast.t -= dt; e.moving = 0; const at = e.cast.at; if (at && at.x !== undefined) e.face = Math.atan2(at.z - e.z, at.x - e.x); if (e.cast.t <= 0) { const c = e.cast; e.cast = null; this.foeCast(e, c.S, c.at); } return true; }
    if (e.whirl) return this.updateWhirl(e, dt); if (e.big) return this.updateBig(e, dt); // (v70: bosses.js)
    if (this.t < e.disruptUntil || !e.inside || e.carry) return false;
    for (let k = 0; k < L.length; k++) { K[k] -= dt; if (K[k] > 0) continue; const S = L[k], at = this.foeWants(e, S, h, heroD); if (!at) { K[k] = 0.4; continue; }
      K[k] = (S.cooldown || 8) * (0.9 + Math.random() * 0.2); e.windup = 0; e.cast = { S, at, t: S.windup === undefined ? 0.6 : S.windup };
      if (S.type === 'rain') this.emit({ k: 'tele', id: 0, x: at.x, z: at.z, r: S.radius || 3, dur: e.cast.t, color: S.color || '#ff8a5a' });
      this.emit({ k: 'foeSkill', id: e.id, x: e.x, z: e.z, s: S.type, name: S.name, color: S.color || '#ffd0a0', anim: S.anim || null, dur: e.cast.t, boss: e.boss, r: S.radius || 0 }); return true; }
    return false;
  },

  foeDamage(e, S) { return ((e.def.attack && e.def.attack.damage) || 6) * (S.damage === undefined ? 1 : S.damage) * e.dmgM * this.weakMult(e); },

  foeCast(e, S, at) {
    const ty = S.damageType || e.atkType || (e.def.attack || {}).damageType || 'physical', col = S.color || '#ffd0a0';
    if (at.kind) { const q = this.targetPos(at); if (q && S.type !== 'rain') { at.x = q.x; at.z = q.z; } }
    switch (S.type) {
      case 'volley': {
        const n = S.count || 5, arc = ((S.arc || 40) * Math.PI) / 180, a0 = Math.atan2(at.z - e.z, at.x - e.x), sp = S.speed || 14, dmg = this.foeDamage(e, S);
        for (let k = 0; k < n; k++) { const a = a0 + (n > 1 ? (k / (n - 1) - 0.5) * arc : 0); this.projs.push({ owner: 'enemy', x: e.x + Math.cos(a) * (e.r + 0.3), z: e.z + Math.sin(a) * (e.r + 0.3), y: 1.1 * (e.scale || 1), vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, left: (S.range || 9) + 4, r: 0.3, dmg, type: ty, model: S.model || 'proj_arrow', color: col, size: 0.2, scale: S.scale || 1, explode: 0, shooter: e.id, id: this.nextId++, t: 0 }); }
        break;
      }
      case 'rain': {
        const r = S.radius || 3, n = S.hits || 3, dmg = this.foeDamage(e, S); this.emit({ k: 'foeRain', x: at.x, z: at.z, r, dur: n * 0.3, model: S.model || 'proj_arrow', color: col });
        for (let k = 0; k < n; k++) this.pending.push({ t: this.t + 0.2 + k * 0.3, fn: () => this.foeBlast(at.x, at.z, r, dmg, ty, e, true) }); break;
      }
      case 'bomb': {
        const d = Math.hypot(at.x - e.x, at.z - e.z); this.projs.push({ owner: 'enemy', kind: 'lob', x: e.x, z: e.z, y: 1.6, sx: e.x, sz: e.z, sy: 1.4 * (e.scale || 1), ex: at.x, ez: at.z, dur: Math.max(0.5, d / (S.speed || 9)), arc: 1.6 + d * 0.16, splash: S.radius || 2, dmg: this.foeDamage(e, S), type: ty, shooter: e.id, model: S.model || 'proj_bomb', scale: S.scale || 1, color: col, size: 0.25, id: this.nextId++, t: 0 });
        break;
      }
      case 'call': for (let k = 0; k < at.n; k++) {
        const who = [].concat(S.who)[Math.floor(Math.random() * [].concat(S.who).length)], n0 = this.nextId; this.spawnEnemy({ type: who, gate: e.gate }); const q = this.enemies.get(n0); if (!q) continue;
        const a = (k / at.n) * TAU + Math.random(), i = this.tileOf(e.x + Math.cos(a) * 1.8), j = this.tileOf(e.z + Math.sin(a) * 1.8), ok = this.inGrid(i, j) && !this.solid(i, j); q.x = ok ? e.x + Math.cos(a) * 1.8 : e.x; q.z = ok ? e.z + Math.sin(a) * 1.8 : e.z; q.inside = true; q.caller = e.id; q.wave = e.wave; q.gold *= 0.3; q.xp *= 0.3; q.maxHp *= 0.8; q.hp = q.maxHp; this.emit({ k: 'puff', x: q.x, z: q.z, color: col });
      } break;
      case 'blink': this.emit({ k: 'foeBlink', x: e.x, z: e.z, x2: at.x, z2: at.z, color: col }); e.x = at.x; e.z = at.z; e.kx = e.kz = 0; e.blockTower = 0; this.collide(e, true); break;
      case 'whirl': { const d = Math.max(0.5, Math.hypot(e.x - at.x, e.z - at.z)); e.whirl = { S, t: 0, pid: at.pid, cx: at.x, cz: at.z, a0: Math.atan2(e.z - at.z, e.x - at.x), r0: Math.min(d, (S.radius || 5.5) * 2), dir: Math.random() < 0.5 ? -1 : 1, fired: 0 }; break; }
      case 'hop': { const d = Math.hypot(e.x - at.x, e.z - at.z) || 1, f = S.force || 14; e.kx = ((e.x - at.x) / d) * f; e.kz = ((e.z - at.z) / d) * f; break; }
      case 'mend': for (const q of this.foesNear(e, S.radius || 5)) { const v = Math.min(q.maxHp - q.hp, q.maxHp * (S.heal || 0.15) * (q.boss ? 0.3 : 1)); if (v > 0) { q.hp += v; this.emit({ k: 'foeMend', id: q.id, x: q.x, z: q.z }); } } this.emit({ k: 'nova', x: e.x, z: e.z, r: S.radius || 5, color: col }); break;
      case 'ward': for (const q of this.foesNear(e, S.radius || 5)) { q.wardUntil = this.t + (S.time || 4); q.wardAmt = S.less || 0.4; this.emit({ k: 'foeWard', id: q.id, time: S.time || 4, color: col }); } this.emit({ k: 'nova', x: e.x, z: e.z, r: S.radius || 5, color: col }); break;
      case 'jam': {
        const L = S.one ? [this.towers.get(at.id)].filter(Boolean) : [...this.towers.values()].filter((t) => inR(t, e, (S.radius || 6) + 0.8)); for (const t of L) { if (!(t.pure > this.t)) t.jam = { until: this.t + (S.time || 3), amt: S.slow || 0.5 }; if (S.damage) this.damageTower(t, this.foeDamage(e, S), ty, e, true); }
        this.emit({ k: 'foeJam', ids: L.map((t) => t.id), time: S.time || 3, color: col }); if (S.one && L[0]) this.emit({ k: 'zap', pts: [[e.x, 1.6 * (e.scale || 1), e.z], [L[0].x, 1.8, L[0].z]], color: col }); else this.emit({ k: 'nova', x: e.x, z: e.z, r: S.radius || 6, color: col }); break;
      }
      case 'root': { const P = this.players.get(at.pid), h = P && P.hero; if (!h || h.dead || h.invuln > 0 || !inR(h, e, (S.range || 7) + 2)) break; const held = !this.swaying(h) && !(h.pure > this.t) && !this.immuneTo(P, ty); if (held) h.rootUntil = this.t + (S.time || 1.4); this.damageHero(P, this.foeDamage(e, S), ty, e.x, e.z, e); if (!held) break; this.emit({ k: 'foeRoot', pid: P.pid, x: h.x, z: h.z, time: S.time || 1.4, color: col }); break; }
      default: this.bossCast(e, S, at);
    }
  },

  /** A monster's blast hurts everything on the players' side. */
  foeBlast(x, z, r, dmg, type, e, quiet) {
    if (this.over) return; if (!quiet) this.emit({ k: 'boom', x, z, r, color: (this.G.damageColors || {})[type] || '#ffb070', small: true }); const at = { x, z };
    for (const P of this.players.values()) if (!P.hero.dead && inR(P.hero, at, r + P.hero.r) && this.sameLevel(x, z, P.hero.x, P.hero.z)) this.damageHero(P, dmg, type, x, z, e);
    for (const t of [...this.towers.values()]) if (inR(t, at, r + 0.8) && this.sameLevel(x, z, t.x, t.z)) this.damageTower(t, dmg, type, e, true);
    for (const m of [...this.minions.values()]) if (!m.down && inR(m, at, r + m.r) && this.sameLevel(x, z, m.x, m.z)) this.damageMinion(m, dmg, type);
    for (const c of this.caverns) if (this.distTo(x, z, { kind: 'cavern', c }) < r) this.damageCavern(dmg, c);
  },
};
