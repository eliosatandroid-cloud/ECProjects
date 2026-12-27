// v74: ship cannons (Act 2). They lie in pieces until a hero stands beside them for a while; then they fire on their own, wear out, and break again.
// Region file: "cannons": { "mode": "side" | "shore", "repair": 5 (seconds for one hero), "last": 60 (seconds of battle), "reach": 3.4 (metres), "every": 3 (seconds between shots), ... }
//   "side" (Crossing the Black Sea): they stand at the rail ("at": [[x, z], ...] directions from the middle, like the gates). Each one that works sinks its "share" of all boats
//     on its own side: those monsters never come aboard (bosses, elites and enchanted ones always do). What is sunk still pays its gold and experience.
//   "shore" (The Landing): they stand on the ship ("ship": { "model", "jetty", "off": metres from the shoreline, "x": [metres along it], "y": height of the deck, "z": their distance from its
//     middle }); you repair them from the jetty on the shore. They bombard the monsters within "range" of what you defend: "radius", "hit" = share of a monster's full health, "tough" (elites, enchanted), "boss".
const FREE = 0, KEEP = 4, SPIRE = 9;

export const cannonMethods = {
  /** After the walls, before the scenery is strewn about. */
  buildCannons() {
    const S = this.region.cannons; this.cannons = []; this.sinkAcc = {}; if (!S || this.village) return; const N = this.N;
    const keep = (x, z, r) => { for (let i = this.tileOf(x) - r; i <= this.tileOf(x) + r; i++) for (let j = this.tileOf(z) - r; j <= this.tileOf(z) + r; j++) if (this.inGrid(i, j) && this.cells[j * N + i] === FREE) this.cells[j * N + i] = KEEP; };
    const clear = (x, z, dx, dz) => { for (let n = 0; n < 12 && (this.solid(this.tileOf(x), this.tileOf(z)) || !this.inGrid(this.tileOf(x), this.tileOf(z))); n++) { x += dx * 0.25; z += dz * 0.25; } return [x, z]; }; // (where one stands to repair it: on open ground)
    const add = (o) => this.cannons.push({ n: this.cannons.length, hp: 0, on: false, cd: 1 + this.cannons.length * 0.45, near: 0, ...o });
    if (S.mode === 'shore') {
      const Q = S.ship || {}, cx = this.cavern.x, sz = this.shoreZ(cx) - (Q.off || 8.5); this.props.push({ model: Q.model || 'landing_ship', x: cx, z: sz, rot: 0, scale: 1, jitter: 0, outside: true, deco: true });
      for (const dx of Q.x || [-10.5, -3.5, 3.5, 10.5]) { const x = cx + dx, z = clear(x, this.shoreZ(x) + 1.3, 0, 1)[1]; add({ x: x, z: sz + (Q.z || 3), y: Q.y || 2.8, sx: x, sz: z, face: Math.PI / 2, side: 0 }); keep(x, z, 1); this.props.push({ model: Q.jetty || 'landing_jetty', x, z: this.shoreZ(x) + 0.5, rot: 0, scale: 1, jitter: 0, outside: true, deco: true }); }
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
  /** The share of the boats on one side that are sunk on their way. */
  sinkShare(side) { const S = this.region.cannons; return S && S.mode !== 'shore' ? Math.min(0.9, this.cannonsOn(side) * (S.share || 0.2)) : 0; },

  updateCannons(dt) {
    const S = this.region.cannons, ws = this.waveState; if (!this.cannonHint && this.t > 5) { this.cannonHint = true; this.emit({ k: 'cannonHint', shore: S.mode === 'shore' ? 1 : 0 }); }
    let foes = false; for (const e of this.enemies.values()) if (!e.def.portal) { foes = true; break; } const war = foes || ws.phase === 'spawning';
    for (const c of this.cannons) {
      let n = 0; for (const h of this.heroes()) if (!h.dead && Math.hypot(h.x - c.sx, h.z - c.sz) < (S.reach || 3.4)) n++; c.near = n;
      if (n) { if (c.hp < 1) c.hp = Math.min(1, c.hp + (dt / (S.repair || 5)) * (1 + 0.6 * (n - 1))); } else if (c.on && war) c.hp = Math.max(0, c.hp - dt / (S.last || 60));
      if (!c.on && c.hp >= 1) { c.on = true; c.cd = 0.8; this.emit({ k: 'cannonUp', n: c.n, x: c.sx, z: c.sz }); } else if (c.on && c.hp <= 0) this.breakCannon(c);
      if (!c.on || !war) continue; c.cd -= dt; if (c.cd > 0) continue;
      if (S.mode === 'shore') { c.cd = this.bombard(c, S) ? (S.every || 3.2) * (0.92 + Math.random() * 0.16) : 0.4; continue; }
      if (ws.phase !== 'spawning' || !ws.queue.some((q) => q.gate && this.shipSide(q.gate.z) === c.side)) { c.cd = 0.5; continue; } // (nobody left to shoot at on this side)
      c.cd = (S.every || 3.4) * (0.85 + Math.random() * 0.3); const a = c.face + (Math.random() - 0.5) * 0.7, d = 15 + Math.random() * 8; this.emit({ k: 'cannonShot', n: c.n, x: c.x, z: c.z, tx: c.x + Math.cos(a) * d, tz: c.z + Math.sin(a) * d, dur: 0.75, sea: 1 });
    }
  },
  breakCannon(c) { if (!c.on && c.hp <= 0) return; c.on = false; c.hp = 0; this.emit({ k: 'cannonDown', n: c.n, x: c.x, z: c.z }); },

  /** Somebody is about to climb aboard: sunk before that? */
  sunk(q) {
    if (!this.cannons.length || !q.gate || q.boss || q.elite || q.ench || q.gate.dead) return false; const side = this.shipSide(q.gate.z), share = this.sinkShare(side); if (!(share > 0)) return false;
    const a = (this.sinkAcc[side] || 0) + share; this.sinkAcc[side] = a >= 1 ? a - 1 : a; if (a < 1) return false;
    const def = this.data.monsters[q.type], W = this.G.waves || {}, g = def.gold ? ((def.gold[0] + def.gold[1]) / 2) * (1 + ((W.gold && W.gold.perWave) || 0) * (this.wave - 1)) * (1 + ((this.G.difficulty || {}).rewards || 0) * (this.difficulty - 1)) * this.mods.gold : 0;
    this.heroGainXp((def.xp || 5) * (1 + 0.04 * (this.wave - 1)) * this.mods.xp); this.kills++; const guns = this.cannons.filter((c) => c.on && c.side === side), c = guns[Math.floor(Math.random() * guns.length)], d = q.gate.dir;
    for (const P of this.players.values()) { const v = Math.max(1, Math.round(g * P.stats.goldFind * this.goldShare)); if (g) { P.run.gold += v; P.run.earnedGold += v; this.emit({ k: 'gold', pid: P.pid, x: c.sx, z: c.sz, v }); } }
    this.emit({ k: 'cannonShot', n: c.n, x: c.x, z: c.z, tx: q.gate.x - d[0] * 9, tz: q.gate.z - d[1] * 9, dur: 0.7, sea: 1, boat: 1 }); return true;
  },

  /** From the ship over the pier into the thick of them. */
  bombard(c, S) {
    const R = S.range || 17, r = S.radius || 2.6, D = this.cavern, L = []; for (const e of this.enemies.values()) if (!e.def.portal && !e.under && e.inside && Math.hypot(e.x - D.x, e.z - D.z) < R + e.r) L.push(e); if (!L.length) return false;
    let best = null, bv = -1; for (let i = 0; i < Math.min(9, L.length); i++) { const e = L[Math.floor(Math.random() * L.length)]; let v = Math.random() * 0.9; for (const o of L) if (Math.hypot(o.x - e.x, o.z - e.z) < r) v += o.boss ? 3 : o.elite ? 2 : 1; if (v > bv) { bv = v; best = e; } }
    const dur = 1, lead = best.moving > 0.05 ? best.speed * 0.6 : 0, x = best.x + Math.cos(best.face) * lead, z = best.z + Math.sin(best.face) * lead; this.emit({ k: 'cannonShot', n: c.n, x: c.x, z: c.z, tx: x, tz: z, dur, r });
    this.pending.push({ t: this.t + dur, fn: () => {
      for (const e of this.enemiesNear(x, z, r)) { if (e.def.portal || Math.hypot(e.x - x, e.z - z) > r + e.r * 0.6) continue; const k = e.boss ? S.boss || 0.012 : e.elite || e.ench ? S.tough || 0.12 : S.hit || 0.24; this.damageEnemy(e, { dmg: e.maxHp * k, type: 'physical', pierceArm: 1, crit: 0, kb: e.boss ? 0 : 0.35, src: 'cannon' }, x, z, { noCrit: true }); }
    } }); return true;
  },

  /** The line at the top of the screen. */
  cannonLine($t) {
    if (!this.cannons || !this.cannons.length) return ''; const S = this.region.cannons, all = this.cannons.length;
    if (S.mode === 'shore') return $t('💣 {0} of {1} ship cannons firing', this.cannonsOn(), all);
    const side = (s) => { const n = this.cannons.filter((c) => c.side === s).length, on = this.cannonsOn(s); return `${on}/${n}${on ? ` (−${Math.round(this.sinkShare(s) * 100)}%)` : ''}`; }; return $t('💣 Cannons · port {0} · starboard {1}', side(-1), side(1));
  },
};
