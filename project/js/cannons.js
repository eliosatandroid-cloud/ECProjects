// v74: ship cannons (Act 2). They lie in pieces until a hero stands beside them for a while; then they fire on their own.
// Region file: "cannons": { "mode": "side" | "shore", "repair": 5 (seconds for one hero), "reach": 3.4 (metres), "every": 3 (seconds between shots), ... }
//   "side" (Crossing the Black Sea): they stand at the rail ("at": [[x, z], ...] directions from the middle, like the gates). While all are broken a wave has "full" (1.2 = 120%) of its monsters;
//     each one that works takes "share" (0.1 = 10%) off that: those boats are sunk on their way (bosses and enchanted ones always come), and still pay their gold and experience.
//     They do not wear out, but monsters go for them first; "hits" blows break one, however hard they are (v77).
//   "shore" (The Landing): they stand on the ship at the shore ("ship": js/ship.js); you load them from the jetties. Each has "ammo" shots and needs no repair; "repair" = seconds to load it full (v77).
//     They bombard the monsters within "range" of what you defend: "radius", "hit" = share of a monster's full health, always exactly that; "boss" = the same for bosses.
const FREE = 0, KEEP = 4, SPIRE = 9;

export const cannonMethods = {
  /** After the walls, before the scenery is strewn about. */
  buildCannons() {
    const S = this.region.cannons; this.cannons = []; this.sinkAcc = 0; if (!S || this.village) return; const N = this.N;
    const keep = (x, z, r) => { for (let i = this.tileOf(x) - r; i <= this.tileOf(x) + r; i++) for (let j = this.tileOf(z) - r; j <= this.tileOf(z) + r; j++) if (this.inGrid(i, j) && this.cells[j * N + i] === FREE) this.cells[j * N + i] = KEEP; };
    const clear = (x, z, dx, dz) => { for (let n = 0; n < 12 && (this.solid(this.tileOf(x), this.tileOf(z)) || !this.inGrid(this.tileOf(x), this.tileOf(z))); n++) { x += dx * 0.25; z += dz * 0.25; } return [x, z]; }; // (where one stands to repair it: on open ground)
    const add = (o) => this.cannons.push({ n: this.cannons.length, hp: 0, on: false, cd: 1 + this.cannons.length * 0.45, near: 0, ...o });
    if (S.mode === 'shore') {
      const Q = S.ship || {}, guns = this.moorShip(Q); // (js/ship.js)
      for (const g of guns) { const x = this.cavern.x + g.dx, z = clear(x, this.shoreZ(x) + 1.3, 0, 1)[1]; add({ x: g.x, z: g.z, y: g.y, sx: x, sz: z, face: Math.PI / 2, side: 0 }); keep(x, z, 1); this.props.push({ model: Q.jetty || 'landing_jetty', x, z: this.shoreZ(x) + 0.5, rot: 0, scale: 1, jitter: 0, outside: true, deco: true }); }
      return;
    }
    for (const [fx, fz] of S.at || []) {
      const a = Math.atan2(fz, fx), r = this.rimHit(a), e = this.rim[this.rimAt(Math.cos(a), Math.sin(a))], x = Math.cos(a) * r - e.nx * 1.1, z = Math.sin(a) * r - e.nz * 1.1, i = this.tileOf(x), j = this.tileOf(z);
      if (this.inGrid(i, j) && (this.cells[j * N + i] === FREE || this.cells[j * N + i] === KEEP)) { this.cells[j * N + i] = SPIRE; if (!this.gatesReachCavern()) this.cells[j * N + i] = KEEP; }
      const at = clear(x - e.nx * 1.4, z - e.nz * 1.4, -e.nx, -e.nz); keep(at[0], at[1], 0); for (const u of [-2, 0, 2]) keep(x - e.nz * u, z + e.nx * u, 0); // (v75.1: free are only the place beside it and its shot along the rail: the deck is narrow)
      add({ x, z, y: 0, sx: at[0], sz: at[1], face: Math.atan2(e.nz, e.nx), side: this.shipSide(z) });
    }
  },
  /** Which side of the ship: -1 = port (left when you look at the bow, towards -Z), 1 = starboard. */
  shipSide(z) { return z < 0 ? -1 : 1; },
  cannonsOn(side) { let n = 0; for (const c of this.cannons) if (c.on && (!side || c.side === side)) n++; return n; },
  /** v77: the size of a wave next to an ordinary one: 1.2 with every cannon broken, 0.1 less for each one that works. */
  cannonCrowd() { const S = this.region.cannons; return S && S.mode !== 'shore' ? Math.max(0, (S.full || 1) - this.cannonsOn() * (S.share || 0.1)) : 1; },
  /** The cannon a monster goes for: the nearest one that works. A hero or helper right beside it, or one who draws everybody, comes first; bosses and thieves have other plans. */
  cannonFor(e, tg, heroD) {
    if (e.boss || !e.inside || e.carry || this.region.cannons.mode === 'shore' || tg.kind === 'tower' || heroD < e.r + 1.5) return null;
    if (tg.kind === 'minion') { const m = this.minions.get(tg.id); if (m && (m.taunt || Math.hypot(m.x - e.x, m.z - e.z) < e.r + 1.5)) return null; }
    let b = null, bd = 1e9; for (const c of this.cannons) { if (!c.on) continue; const d = Math.hypot(c.sx - e.x, c.sz - e.z) - (e.gun === c.n ? 1.5 : 0); if (d < bd) { bd = d; b = c; } } // (it does not change its mind for a step)
    e.gun = b ? b.n : -1; return b && (b.aim = b.aim || { kind: 'cannon', n: b.n, x: b.x, z: b.z, sx: b.sx, sz: b.sz });
  },
  /** The way to a cannon (worked out again when walls change). */
  cannonField(tg) { const c = this.cannons[tg.n]; if (!c.flow || c.gen !== this.heroGen) { c.flow = this.field([this.tileOf(c.sz) * this.N + this.tileOf(c.sx)], this.breakCost(false)); c.gen = this.heroGen; } return c.flow; },
  /** A blow lands on a cannon: they all count the same. (One blow with several kinds of damage is still one.) */
  hitCannon(c, e) {
    const S = this.region.cannons; if (!c || !c.on || S.mode === 'shore' || (e && c.by === e.id && this.t - c.byT < 0.05)) return; c.by = e ? e.id : 0; c.byT = this.t;
    c.hp -= 1 / (S.hits || 5); if (c.hp < 0.01) this.breakCannon(c); else this.emit({ k: 'cannonHit', n: c.n, x: c.x, z: c.z });
  },

  updateCannons(dt) {
    const S = this.region.cannons, ws = this.waveState; if (!this.cannonHint && this.t > 5) { this.cannonHint = true; this.emit({ k: 'cannonHint', shore: S.mode === 'shore' ? 1 : 0 }); }
    let foes = false; for (const e of this.enemies.values()) if (!e.def.portal) { foes = true; break; } const war = foes || ws.phase === 'spawning';
    for (const c of this.cannons) {
      let n = 0; for (const h of this.heroes()) if (!h.dead && Math.hypot(h.x - c.sx, h.z - c.sz) < (S.reach || 3.4)) n++; c.near = n;
      if (n && c.hp < 1) c.hp = Math.min(1, c.hp + (dt / (S.repair || 5)) * (1 + 0.6 * (n - 1)));
      if (!c.on && c.hp >= (S.mode === 'shore' ? 1 / (S.ammo || 17) : 1) - 1e-6) { c.on = true; c.cd = 0.8; this.emit({ k: 'cannonUp', n: c.n, x: c.sx, z: c.sz }); }
      if (!c.on || !war) continue; c.cd -= dt; if (c.cd > 0) continue;
      if (S.mode === 'shore') { const shot = this.bombard(c, S); c.cd = shot ? (S.every || 3.2) * (0.92 + Math.random() * 0.16) : 0.4; if (shot) { c.hp -= 1 / (S.ammo || 17); if (c.hp < 0.5 / (S.ammo || 17)) this.breakCannon(c); } continue; }
      if (ws.phase !== 'spawning' || !ws.queue.some((q) => q.gate && this.shipSide(q.gate.z) === c.side)) { c.cd = 0.5; continue; } // (nobody left to shoot at on this side)
      c.cd = (S.every || 3.4) * (0.85 + Math.random() * 0.3); const a = c.face + (Math.random() - 0.5) * 0.7, d = 15 + Math.random() * 8; this.emit({ k: 'cannonShot', n: c.n, x: c.x, z: c.z, tx: c.x + Math.cos(a) * d, tz: c.z + Math.sin(a) * d, dur: 0.75, sea: 1 });
    }
  },
  breakCannon(c) { if (!c.on && c.hp <= 0) return; c.on = false; c.hp = 0; this.emit({ k: 'cannonDown', n: c.n, x: c.x, z: c.z }); },

  /** Somebody is about to climb aboard: sunk before that? */
  sunk(q) {
    if (!this.cannons.length || !q.gate || q.boss || q.ench || q.gate.dead || !this.cannonsOn()) return false; const S = this.region.cannons, side = this.shipSide(q.gate.z), share = 1 - this.cannonCrowd() / (S.full || 1); if (S.mode === 'shore' || !(share > 0)) return false;
    this.sinkAcc = (this.sinkAcc || 0) + share; if (this.sinkAcc < 1) return false; this.sinkAcc -= 1;
    const def = this.data.monsters[q.type], W = this.G.waves || {}, g = def.gold ? ((def.gold[0] + def.gold[1]) / 2) * (1 + ((W.gold && W.gold.perWave) || 0) * (this.wave - 1)) * (1 + ((this.G.difficulty || {}).rewards || 0) * (this.difficulty - 1)) * this.mods.gold : 0;
    this.heroGainXp((def.xp || 5) * (1 + 0.04 * (this.wave - 1)) * this.mods.xp); this.kills++; const near = this.cannons.filter((c) => c.on && c.side === side), guns = near.length ? near : this.cannons.filter((c) => c.on), c = guns[Math.floor(Math.random() * guns.length)], d = q.gate.dir, out = c.side === side ? 1 : -1; // (nobody on that side: one across fires, out to its own sea)
    for (const P of this.players.values()) { const v = Math.max(1, Math.round(g * P.stats.goldFind * this.goldShare)); if (g) { P.run.gold += v; P.run.earnedGold += v; this.emit({ k: 'gold', pid: P.pid, x: c.sx, z: c.sz, v }); } }
    this.emit({ k: 'cannonShot', n: c.n, x: c.x, z: c.z, tx: q.gate.x - d[0] * 9, tz: (q.gate.z - d[1] * 9) * out, dur: 0.7, sea: 1, boat: 1 }); return true;
  },

  /** From the ship over the pier into the thick of them. */
  bombard(c, S) {
    const R = S.range || 17, r = S.radius || 2.6, D = this.cavern, L = []; for (const e of this.enemies.values()) if (!e.def.portal && !e.under && e.inside && Math.hypot(e.x - D.x, e.z - D.z) < R + e.r) L.push(e); if (!L.length) return false;
    let best = null, bv = -1; for (let i = 0; i < Math.min(9, L.length); i++) { const e = L[Math.floor(Math.random() * L.length)]; let v = Math.random() * 0.9; for (const o of L) if (Math.hypot(o.x - e.x, o.z - e.z) < r) v += o.boss ? 3 : o.elite ? 2 : 1; if (v > bv) { bv = v; best = e; } }
    const dur = 1, lead = best.moving > 0.05 ? best.speed * 0.6 : 0, x = best.x + Math.cos(best.face) * lead, z = best.z + Math.sin(best.face) * lead; this.emit({ k: 'cannonShot', n: c.n, x: c.x, z: c.z, tx: x, tz: z, dur, r });
    this.pending.push({ t: this.t + dur, fn: () => {
      for (const e of this.enemiesNear(x, z, r)) { if (e.def.portal || Math.hypot(e.x - x, e.z - z) > r + e.r * 0.6) continue; this.dealDot(e, e.maxHp * (e.boss ? S.boss || 0.012 : S.hit || 0.2), 'physical'); if (e.boss || !this.enemies.has(e.id)) continue; e.flash = 0.12; const a = Math.atan2(e.z - z, e.x - x), f = 3 * (1 - (e.def.knockbackResist || 0)); e.kx += Math.cos(a) * f; e.kz += Math.sin(a) * f; } // (v77: past armour and resistances)
    } }); return true;
  },

  /** The line at the top of the screen. */
  cannonLine($t) {
    if (!this.cannons || !this.cannons.length) return ''; const S = this.region.cannons, all = this.cannons.length;
    if (S.mode === 'shore') return $t('💣 {0} of {1} ship cannons loaded', this.cannonsOn(), all);
    return $t('💣 {0} of {1} cannons working · {2}% monsters', this.cannonsOn(), all, Math.round(this.cannonCrowd() * 100));
  },
};
