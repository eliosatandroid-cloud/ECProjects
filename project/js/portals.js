// v35: once the boss of wave 10 is beaten, the portals (and cave mouths) the monsters come out of can be destroyed. Each one gives every
// player a random gem; when the last one falls, the level is cleared. Leave one standing and the waves go on for ever.
// Numbers: data/game.json "portals"; a portal's health and size: data/monsters/portal_heart.json (its "heart" is a monster that never moves,
// so every blow, arrow and spell of a hero works on it, in co-op too).

/** Methods of the World (see world.js). */
export const portalMethods = {
  liveGates() { return this.gates.filter((g) => !g.dead && !g.locked); },

  /** The hearts of the portals lie bare. */
  openPortals(wave) {
    const C = this.G.portals; if (!C || this.portalsOpen || this.village || !this.data.monsters[C.monster || 'portal_heart'] || wave < (C.fromWave || 10)) return;
    this.portalsOpen = true;
    for (const g of this.liveGates()) this.spawnEnemy({ type: C.monster || 'portal_heart', gate: g });
    this.emit({ k: 'portalsOpen', n: this.liveGates().length, wave });
  },

  /** A heart just made by spawnEnemy: it stands in its gate, belongs to no wave and resists nothing. */
  placePortal(e) { if (e.def.fixture) { e.spireGold = e.gold; e.spireXp = e.xp; } e.x = e.gate.x; e.z = e.gate.z; e.inside = true; e.wave = -1; e.dres = null; e.critRes = 0; e.slam = null; e.gold = 0; e.xp = 0; e.sk = null; },

  /** The nearest heart in reach. asked: only one that a hero has hit in the last few seconds (minions and mercenaries join in, they never start). */
  nearestPortal(x, z, range, asked, kind) {
    if (!this.portalsOpen && !this.spires.length && !this.cart) return null;
    let best = null, bd = range;
    for (const e of this.enemies.values()) { if (!e.def.portal || (asked && !(this.t - (e.lastHeroT || -99) < 4)) || (e.def.gate && !this.gateOpenTo(e, z))) continue; const d = Math.hypot(e.x - x, e.z - z) - e.r; if (d < bd * (kind ? this.carry(x, z, e.x, e.z, kind) : 1)) { bd = d; best = e; } }
    return best;
  },

  /** What a hero turns on: monsters first, then a portal. */
  heroTarget(x, z, range, shot, near) { // shot: true for what flies straight, 'high' for what comes down from above (v48); near: a blow, which only reaches its own level (v47)
    if (shot !== true) return this.nearestEnemy(x, z, range, near && this.heights ? (e) => this.sameLevel(x, z, e.x, e.z) : undefined, shot) || this.nearestPortal(x, z, range, false, shot);
    const e = this.enemyInSight(x, z, range); if (e) return e; // v41: only what a shot can reach
    const p = this.nearestPortal(x, z, range, false, 'straight'); return p && this.shotClear(x, z, p.x, p.z, p.r) ? p : null;
  },

  portalDown(e) {
    const g = e.gate, C = this.G.portals || {}, ws = this.waveState; g.dead = true; g.active = false;
    const live = this.liveGates(), left = live.length;
    this.emit({ k: 'portalDown', x: g.x, z: g.z, gate: g.id, left });
    for (const P of this.players.values()) for (let i = 0; i < (C.gems === undefined ? 1 : C.gems); i++) { const m = this.pickGem(); P.run.gems[m] = (P.run.gems[m] || 0) + 1; this.emit({ k: 'portalGem', pid: P.pid, mat: m, left }); }
    if (this.night) this.mapLamps();
    if (!left) { if (this.tomb && !this.tomb.open) this.openTomb(); else if (this.cart && !this.cart.gone) { this.calm = true; this.sweep(); this.emit({ k: 'cartCalm' }); } else this.clearLevel(); return; } // (v73: the treasure still waits)
    // whoever was to come out of it takes another way
    const other = () => live[Math.floor(Math.random() * left)];
    for (const q of [...(ws.queue || []), ...((ws.next && ws.next.queue) || [])]) if (q.gate === g) q.gate = other();
    for (const p of [ws.next, ws.cur]) if (p && p.gates && p.gates.includes(g.id)) { p.gates = p.gates.filter((id) => id !== g.id); if (!p.gates.length) p.gates = [...new Set((p === ws.next ? p.queue : ws.queue || []).map((q) => q.gate.id))]; }
    this.markGates(ws.phase === 'break' ? ws.next : ws.cur);
    for (const m of this.enemies.values()) if (m.flee === g) { let bd = 1e9; for (const q of live) { const d = Math.hypot(q.x - m.x, q.z - m.z); if (d < bd) { bd = d; m.flee = q; } } }
  },

  /** The last portal is gone: the monsters go with it, everything on the ground comes to its owner, and the run ends in victory a moment later. */
  clearLevel() {
    this.clearing = this.t + ((this.G.portals && this.G.portals.outro) || 3); this.sweep();
    this.emit({ k: 'cleared' });
  },
  /** Every monster vanishes, nothing more is to come, and what lies about flies to its owner. */
  sweep() {
    for (const e of [...this.enemies.values()]) { this.enemies.delete(e.id); this.emit({ k: 'die', id: e.id, x: e.x, z: e.z, r: e.r, boss: false, ench: e.ench }); }
    this.projs = this.projs.filter((p) => p.owner !== 'enemy'); this.waveState.queue = []; for (const g of this.gates) g.active = false;
    for (const d of this.drops) d.fly = true;
  },
  finishClear() {
    for (const d of this.drops) { const P = this.players.get(d.owner); if (P) this.collect(P, d); }
    this.drops = []; this.endRun('cleared');
  },
};
