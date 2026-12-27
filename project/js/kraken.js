// v79: the Kraken of the Black Sea never comes aboard. Its giant head comes up beside the ship, now on one side, now on the other, spits ink and goes under again;
// its arms come up over the rail, stay there and strike the deck until they are cut down. All numbers: data/monsters/kraken.json "sea", kraken_arm.json "sea". The looks: js/krakenfx.js.
//   "up", "down": seconds with its head up / under water ("rise": how long it takes to come up)     "parts", "gap", "r": how many bodies lie along the rail, how far apart, how big (that is where it can be hit)
//   "arms": { "who", "first": how many at once at the start, "most", "every": seconds until the next one, "hurt": what a lost arm costs the Kraken (a share of its health) }
//   "ink": { "every", "count", "radius", "damage", "pool": { "time", "radius", "damage": a second }, "towers": how much of it towers take }   "guns": what a hit of a ship's cannon that works costs it (a share of its health)
//   an arm's "sea": { "wait": [from, to] seconds between two blows, "warn", "lie": how long it lies on the deck, "length", "width", "parts", "r", "damage", "towers", "mast" }
// "part" monsters are only bodies to hit: whatever strikes one strikes the Kraken (or the arm) it belongs to, and a blow that touches several of them counts once.
const R = Math.random, AWAY = 60;
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SLOTS = [[-0.43, -1], [0.41, -1], [-0.43, 1], [0.41, 1]]; // where arms come up: x as a share of half the field, side

export const krakenMethods = {
  /** The spot on the edge of the field at x, on one side (-1 or 1), and which way is out. */
  railSpot(x, s) {
    let a = 0, b = this.half * 1.5; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (this.outBy(x, m * s) > 0) b = m; else a = m; }
    const z = a * s, q = this.rim ? this.rim[this.rimAt(x, z)] : { nx: 0, nz: s }; return { x, z, nx: q.nx, nz: q.nz };
  },

  /** Every tick instead of walking and fighting like the others. */
  updateSea(e, dt) {
    e.kx = e.kz = 0; e.moving = 0; e.windup = 0;
    if (e.def.part) { const o = this.enemies.get(e.partOf); if (!o) this.enemies.delete(e.id); else e.hp = Math.max(1, (o.hp / o.maxHp) * e.maxHp); return; }
    const C = e.def.sea, M = e.sea || (e.sea = this.seaBorn(e, C)); if (e.def.boss === false) this.updateArm(e, C, M, dt); else this.updateHead(e, C, M, dt);
  },
  /** Under water: nothing can touch it, and it is nowhere near. */
  seaHide(e) { e.under = true; e.x = e.sea ? e.sea.x : e.x; e.z = (e.sea ? e.sea.s : 1) * (this.half + AWAY); for (const id of e.bodies || []) { const q = this.enemies.get(id); if (q) { q.under = true; q.x = e.x; q.z = e.z; } } },
  seaBorn(e, C) {
    e.bodies = []; e.inside = true; for (let k = 0; k < (C.parts || 0); k++) { const n = this.nextId; this.spawnEnemy({ type: 'kraken_side', gate: e.gate }); const q = this.enemies.get(n); if (!q) break; Object.assign(q, { partOf: e.id, inside: true, under: true, wave: -1, gold: 0, xp: 0, r: C.r || 1.4, maxHp: 1e4, hp: 1e4, dres: null, armour: 0 }); if (q.r > (this.maxR || 0)) this.maxR = q.r; e.bodies.push(n); }
    if (e.def.boss === false) return { mode: 'rise', t: 1.2, wait: 0, x: e.x, s: 1 };
    e.r = C.r || 1.5; const M = { mode: 'under', t: 1.6, x: 0, s: R() < 0.5 ? 1 : -1, arm: 0.8, left: (C.arms || {}).first || 2, ink: 0, call: 6, gun: 0 }; e.sea = M; this.seaHide(e); return M;
  },

  /* ------------------------------------------------------------- the head */
  updateHead(e, C, M, dt) {
    const A = C.arms || {}, held = this.t < e.frozenUntil || this.t < e.stunUntil; M.t -= dt; M.arm -= dt;
    if (M.arm <= 0) { let n = 0; for (const q of this.enemies.values()) if (q.armOf === e.id) n++; if (n < (A.most || 4) && this.growArm(e, A)) { M.left--; M.arm = M.left > 0 ? 1.1 : A.every || 12; } else M.arm = 1; }
    if (M.mode === 'under') { this.seaHide(e); if (M.t <= 0) this.surface(e, C, M); return; }
    if (M.mode === 'rise') { if (M.t <= (C.rise || 1.5) * 0.45 && e.under) this.layBodies(e, C, M); if (M.t <= 0) { M.mode = 'up'; M.t = C.up || 15; M.ink = 0.5; } return; }
    if (M.t <= 0) { M.mode = 'under'; M.t = C.down || 5; M.s = -M.s * (R() < 0.8 ? 1 : -1); const x = e.x, z = e.z; this.seaHide(e); this.emit({ k: 'seaDive', id: e.id, x, z }); return; } // (as a rule it comes up on the other side next)
    const y = this.railSpot(M.x, M.s); e.x = y.x + y.nx * 0.2; e.z = y.z + y.nz * 0.2; if (held) return; M.ink -= dt; M.call -= dt; M.gun -= dt;
    if (M.ink <= 0) { M.ink = ((C.ink || {}).every || 3.4) * (0.9 + R() * 0.2); this.spitInk(e, C.ink || {}, M); }
    if (M.call <= 0) { const S = (e.def.skills || []).find((q) => q.type === 'call'), at = S && this.foeWants(e, S, null, 0); M.call = at ? S.cooldown || 17 : 2; if (at) { this.emit({ k: 'foeSkill', id: e.id, x: e.x, z: e.z, s: 'call', name: S.name, color: S.color, dur: 0.6, boss: true, r: 0 }); this.foeCast(e, S, at); } }
    if (C.guns && M.gun <= 0) { M.gun = 1.1; const L = (this.cannons || []).filter((c) => c.on && c.side === M.s && !(c.hitK > this.t)), c = L[Math.floor(R() * L.length)]; if (c && (this.region.cannons || {}).mode !== 'shore') { // the ship's own cannons on that side fire at it, too
      c.hitK = this.t + (this.region.cannons.every || 3.2); const x = y.x + y.nx * 4 + (R() - 0.5) * 5, z = y.z + y.nz * 4; this.emit({ k: 'cannonShot', n: c.n, x: c.x, z: c.z, tx: x, tz: z, dur: 0.45, sea: 1, up: 4 }); this.pending.push({ t: this.t + 0.45, fn: () => { if (this.enemies.has(e.id) && !e.under) this.dealDot(e, e.maxHp * C.guns, 'physical', 0); } }); } }
  },
  /** It comes up: in the middle of a side, near a hero there. */
  surface(e, C, M) {
    for (const q of this.enemies.values()) if (q !== e && q.sea && q.def.id === e.def.id && q.sea.mode !== 'under' && q.sea.s === M.s) M.s = -M.s; // (two of them: not on one side)
    let h = null, bd = 1e9; for (const q of this.heroes()) { const d = Math.abs(q.x); if (!q.dead && d < bd) { bd = d; h = q; } } const w = this.half * 0.17; M.x = Math.max(-w, Math.min(w, (h ? h.x : 0) + (R() - 0.5) * 4));
    const y = this.railSpot(M.x, M.s); M.mode = 'rise'; M.t = C.rise || 1.5; e.face = Math.atan2(-y.nz, -y.nx); this.emit({ k: 'seaRise', id: e.id, x: y.x, z: y.z, a: e.face, dur: M.t });
  },
  layBodies(e, C, M) {
    const n = e.bodies.length, g = C.gap || 2.3; e.under = false; const y = this.railSpot(M.x, M.s); e.x = y.x + y.nx * 0.2; e.z = y.z + y.nz * 0.2;
    e.bodies.forEach((id, i) => { const q = this.enemies.get(id); if (!q) return; const u = i < n / 2 ? i - n / 2 : i - n / 2 + 1, p = this.railSpot(M.x + u * g, M.s); q.x = p.x + p.nx * 0.2; q.z = p.z + p.nz * 0.2; q.under = false; });
  },
  /** Blobs of ink: one for every hero, the others for towers, helpers or just the deck. Each leaves a puddle that burns for a while. */
  spitInk(e, I, M) {
    const n = I.count || 3, dmg = this.foeDamage(e, { damage: I.damage || 0.6 }), pool = this.foeDamage(e, { damage: (I.pool || {}).damage || 0.2 }), y = this.railSpot(M.x, M.s), L = this.heroes().filter((h) => !h.dead).map((h) => ({ x: h.x + (R() - 0.5) * 1.6, z: h.z + (R() - 0.5) * 1.6 }));
    const T = [...this.towers.values()].filter((t) => !t.def.hidden), H = [...this.minions.values()].filter((m) => !m.down); while (L.length < n) { const P = R() < 0.6 && T.length ? T : H.length ? H : T, q = P[Math.floor(R() * P.length)], x = (R() * 2 - 1) * this.half * 0.55; L.push(q ? { x: q.x + (R() - 0.5) * 2, z: q.z + (R() - 0.5) * 2 } : { x, z: (R() * 2 - 1) * Math.abs(this.railSpot(x, 1).z) * 0.8 }); }
    this.emit({ k: 'seaSpit', id: e.id, x: y.x, z: y.z, n: L.length });
    L.forEach((q, i) => this.pending.push({ t: this.t + 0.45 + i * 0.16, fn: () => {
      if (this.over || !this.enemies.has(e.id)) return; const sx = y.x + y.nx * 0.9, sz = y.z + y.nz * 0.9, d = Math.hypot(q.x - sx, q.z - sz), dur = 0.75 + d * 0.035, r = I.radius || 2;
      this.projs.push({ owner: 'enemy', kind: 'lob', x: sx, z: sz, y: 2.4, sx, sz, sy: 2.4, ex: q.x, ez: q.z, dur, arc: 2.6 + d * 0.16, splash: r, dmg, type: 'poison', shooter: e.id, model: 'proj_ink', scale: 1, color: '#1f7a3a', size: 0.3, id: this.nextId++, t: 0, ink: { dps: pool, ...(I.pool || {}), towers: I.towers ?? 0.4, by: e } });
      this.emit({ k: 'tele', id: 0, x: q.x, z: q.z, r, dur, color: '#3fbf5a' });
    } }));
  },
  /** One has come down: the puddle. */
  inkPool(p) {
    const Q = p.ink, r = Q.radius || 2.3; this.emit({ k: 'inkSplash', x: p.ex, z: p.ez, r }); const hit = (q, a) => Math.hypot(q.x - p.ex, q.z - p.ez) < p.splash + a; // (it does the mast no harm)
    for (const P of this.players.values()) if (!P.hero.dead && hit(P.hero, P.hero.r)) this.damageHero(P, p.dmg, 'poison', p.ex, p.ez, Q.by); for (const t of [...this.towers.values()]) if (hit(t, 0.8)) this.damageTower(t, p.dmg * Q.towers, 'poison', Q.by, true); for (const m of [...this.minions.values()]) if (!m.down && hit(m, m.r)) this.damageMinion(m, p.dmg, 'poison');
    this.grounds.push({ x: p.ex, z: p.ez, r, t: 0, dur: Q.time || 5, dps: 0, kind: 'ink', tick: 0, src: 'enemy', fn: (g, step) => {
      const d = Q.dps * step, on = (q, a) => Math.hypot(q.x - g.x, q.z - g.z) < g.r + a; for (const P of this.players.values()) if (!P.hero.dead && on(P.hero, 0)) this.damageHero(P, d, 'poison', g.x, g.z, Q.by);
      for (const t of [...this.towers.values()]) if (on(t, 0.5)) this.damageTower(t, d * Q.towers, 'poison', Q.by, true); for (const m of [...this.minions.values()]) if (!m.down && on(m, 0)) this.damageMinion(m, d, 'poison');
    } });
  },

  /* ------------------------------------------------------------- the arms */
  growArm(e, A) {
    const free = SLOTS.filter(([x, s]) => { for (const q of this.enemies.values()) if (q.armOf && q.sea && q.sea.s === s && Math.abs(q.sea.x - x * this.half) < 5) return false; return true; }); if (!free.length) return false;
    const [u, s] = free[Math.floor(R() * free.length)], x = u * this.half + (R() - 0.5) * 1.6, n = this.nextId; this.spawnEnemy({ type: A.who || 'kraken_arm', gate: e.gate }); const q = this.enemies.get(n); if (!q) return false;
    const y = this.railSpot(x, s); q.armOf = e.id; q.wave = -1; q.sea = this.seaBorn(q, q.def.sea); Object.assign(q.sea, { x, s }); q.face = Math.atan2(-y.nz, -y.nx); this.seaHide(q); this.emit({ k: 'armUp', id: n, x: y.x, z: y.z, a: q.face }); return true;
  },
  updateArm(e, C, M, dt) {
    const y = M.y || (M.y = this.railSpot(M.x, M.s)); M.t -= dt; if (!e.under) { e.x = y.x + y.nx * 0.1; e.z = y.z + y.nz * 0.1; }
    if (M.mode === 'rise') { if (M.t < 0.7) e.under = false; if (M.t <= 0) { M.mode = 'wait'; M.t = 0.8 + R(); } return; }
    if (M.mode === 'wait') {
      if (this.t < e.frozenUntil || this.t < e.stunUntil) { M.t += dt; return; } if (M.t > 0) return; const a = this.armAim(e, C, y); e.face = a; M.mode = 'warn'; M.t = C.warn || 1.3; M.a = a;
      const len = C.length || 12, wd = C.width || 2.4, n = Math.max(2, Math.round(len / wd)); this.emit({ k: 'armSlam', id: e.id, x: y.x, z: y.z, a, dur: M.t, lie: C.lie || 1.4 }); for (let k = 0; k < n; k++) this.emit({ k: 'tele', id: 0, x: y.x + Math.cos(a) * (k + 0.6) * wd, z: y.z + Math.sin(a) * (k + 0.6) * wd, r: wd * 0.55, dur: M.t, color: '#ff7a9a', quiet: k ? 1 : 0 }); return;
    }
    if (M.mode === 'warn') { if (M.t <= 0) { M.mode = 'lie'; M.t = C.lie || 1.4; this.armBlow(e, C, y, M.a); } return; }
    if (M.t <= 0) { M.mode = 'wait'; const w = C.wait || [3.5, 6]; M.t = w[0] + R() * (w[1] - w[0]); for (const id of e.bodies) { const q = this.enemies.get(id); if (q) { q.under = true; q.z = M.s * (this.half + AWAY); } } }
  },
  /** Where an arm strikes: mostly at a hero in reach, else at a tower, a cannon, a helper or the mast. */
  armAim(e, C, y) {
    const len = (C.length || 12) + 0.5, H = this.heroes().filter((h) => !h.dead && near(h, y) < len), L = [...this.towers.values(), ...(this.cannons || []).filter((c) => c.on), ...[...this.minions.values()].filter((m) => !m.down), ...this.caverns].filter((q) => near(q, y) < len);
    const q = H.length && (R() < 0.6 || !L.length) ? H[Math.floor(R() * H.length)] : L[Math.floor(R() * L.length)], straight = Math.atan2(-y.nz, -y.nx); if (!q) return straight + (R() - 0.5) * 0.9;
    let d = Math.atan2(q.z - y.z, q.x - y.x) - straight; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return straight + Math.max(-1.25, Math.min(1.25, d)); // (it cannot lie along the rail)
  },
  armBlow(e, C, y, a) {
    if (this.over) return; const c = Math.cos(a), s = Math.sin(a), len = C.length || 12, wd = C.width || 2.4, dmg = this.foeDamage(e, { damage: C.damage || 1 }), ty = 'seismic', on = (q, r) => { const u = (q.x - y.x) * c + (q.z - y.z) * s, v = Math.abs((q.z - y.z) * c - (q.x - y.x) * s); return u > -1 && u < len + r && v < wd * 0.55 + r; };
    for (const P of this.players.values()) if (!P.hero.dead && on(P.hero, P.hero.r)) this.damageHero(P, dmg, ty, P.hero.x + s, P.hero.z - c, e);
    for (const t of [...this.towers.values()]) if (on(t, 0.6)) this.damageTower(t, dmg * (C.towers ?? 0.7), ty, e, true); for (const q of [...this.minions.values()]) if (!q.down && on(q, q.r)) this.damageMinion(q, dmg, ty);
    for (const q of this.caverns) if (on(q, q.half * 0.7)) this.damageCavern(dmg * (C.mast ?? 0.4), q); for (const q of this.cannons || []) if (on(q, 0.9)) this.hitCannon(q, e);
    e.bodies.forEach((id, i) => { const q = this.enemies.get(id); if (!q) return; const u = ((i + 1) / (e.bodies.length + 0.4)) * len; q.x = y.x + c * u; q.z = y.z + s * u; q.under = false; });
  },

  /* ------------------------------------------------------------- hits and the end */
  /** Whom a blow on this body hurts; null: it has already felt this one, on another of its bodies. */
  bodyHit(e, key, T = 0.12) {
    const o = e.def.part ? this.enemies.get(e.partOf) : e; if (!o || o.under) return null; const L = o.felt || (o.felt = []); let n = 0; for (const q of L) if (this.t - q.t < 0.12) L[n++] = q; L.length = n;
    for (const q of L) if (q.id !== e.id && (q.key === key || (q.t === this.t && typeof key === 'object' && typeof q.key === 'object' && q.key.src === key.src && q.key.pid === key.pid && q.key.tower === key.tower && q.key.skill === key.skill && q.key.type === key.type)) && this.t - q.t < T) return null;
    L.push({ id: e.id, key, t: this.t }); return o;
  },
  /** A blow lands on one of its bodies: felt by the whole, seen where it landed. */
  partHit(e, key, fn) { const o = this.bodyHit(e, key); if (!o) return 0; const x = o.x, z = o.z; o.x = e.x; o.z = e.z; const v = fn(o); if (this.enemies.has(o.id)) { o.x = x; o.z = z; } return v; },
  /** The Kraken or an arm is dead. */
  seaDown(e) {
    for (const id of e.bodies || []) this.enemies.delete(id); const y = e.sea && this.railSpot(e.sea.x, e.sea.s); if (y) { e.x = y.x - y.nx * 1.6; e.z = y.z - y.nz * 1.6; } // (what it drops lies on the deck)
    if (e.armOf) {
      const o = this.enemies.get(e.armOf), A = (o && o.def.sea && o.def.sea.arms) || {}; this.emit({ k: 'armDown', id: e.id, x: e.x, z: e.z }); if (!o || !o.sea) return; o.sea.arm = Math.max(o.sea.arm, A.every || 12);
      const d = Math.min(o.maxHp * (A.hurt || 0), o.hp - 1); if (d > 0) { o.hp -= d; this.emit({ k: 'hit', id: o.id, x: e.x, z: e.z, d: Math.round(d), crit: 1, type: 'physical', dot: false }); } return; // it hurts the Kraken as well, but never kills it
    }
    for (const q of [...this.enemies.values()]) if (q.armOf === e.id) { this.enemies.delete(q.id); for (const id of q.bodies || []) this.enemies.delete(id); this.emit({ k: 'armDown', id: q.id, x: q.x, z: q.z, quiet: 1 }); } // its arms go down with it
    this.emit({ k: 'seaDead', id: e.id, x: e.x, z: e.z });
  },
};
