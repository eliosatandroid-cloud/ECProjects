// v72: watchtowers of the enemy that stand inside a level (the Black Citadel). As long as one stands it throws fire at whoever comes near, and calls its share of
// every wave; a hero can tear it down (your towers cannot, just like portals), and after a while it is built again.
// Region file: "watchtowers": { "at": [[x, z], ...] (fractions of the field, 2 x 2 tiles each), "monster": "citadel_watchtower", "ruin": "watchtower_ruin",
//   "full": 1.5 (the size of a wave while all of them stand), "share": 0.25 (what each tower that is down takes off that; both as shares of an ordinary wave), "rebuild": 100 (seconds), "shot": { range, every, speed, radius, damage, model, color, scale } }.
// Health, gold and xp: data/monsters/citadel_watchtower.json. Its body is a monster that never moves, so every blow and spell works on it, in co-op too.
const FREE = 0, KEEP = 4;
/** The tiles a watchtower stands on: nobody walks or builds there, shots pass. */
export const SPIRE = 9;

export const spireMethods = {
  /** Set the ruins they stand on (always there), before the scenery is strewn about. */
  buildSpires() {
    const S = this.region.watchtowers; this.spires = []; if (!S || this.village) return; const N = this.N, T = this.tile;
    for (const [fx, fz] of S.at) {
      const i = Math.round(((fx + 1) / 2) * N) - 1, j = Math.round(((fz + 1) / 2) * N) - 1, own = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]];
      if (own.some(([a, b]) => !this.inGrid(a, b) || (this.cells[b * N + a] !== FREE && this.cells[b * N + a] !== KEEP))) continue;
      for (const [a, b] of own) this.cells[b * N + a] = SPIRE;
      if (!this.gatesReachCavern()) { for (const [a, b] of own) this.cells[b * N + a] = FREE; continue; }
      for (let a = i - 2; a <= i + 3; a++) for (let b = j - 2; b <= j + 3; b++) if (this.inGrid(a, b) && this.cells[b * N + a] === FREE) this.cells[b * N + a] = KEEP; // (nothing else grows or is built right beside it)
      const x = -this.half + (i + 1) * T, z = -this.half + (j + 1) * T; this.spires.push({ n: this.spires.length, x, z, id: 0, back: 0 });
      this.props.push({ model: S.ruin || 'watchtower_ruin', x, z, rot: 0, scale: 1, jitter: 0 });
    }
  },
  spiresDown() { let n = 0; for (const s of this.spires || []) if (s.back > this.t) n++; return n; },
  /** v77: how big a wave is now, next to an ordinary one (1): the towers that stand call more, the ones that are down less. */
  spireCrowd() { const S = this.region.watchtowers; return S && this.spires && this.spires.length ? Math.max(0, (S.full || 1) - (S.share || 0.12) * this.spiresDown()) : 1; },
  /** The share of a planned wave (planned for all towers standing) that still comes. */
  spireShare() { const S = this.region.watchtowers; return S && this.spires && this.spires.length ? this.spireCrowd() / (S.full || 1) : 1; },
  /** v77: waves are planned for the most that can come: all watchtowers standing, all ship cannons broken. */
  crowdFull() { const S = this.region.watchtowers, C = this.region.cannons; return (S && this.spires && this.spires.length ? S.full || 1 : 1) * (C && this.cannons && this.cannons.length ? C.full || 1 : 1); },
  /** Strike a share of the plain monsters out of a queue (bosses and enchanted ones always come). */
  thinQueue(q, share) {
    const L = q.filter((e) => !e.boss && !e.ench); let n = this.rollCount(L.length * share);
    while (n-- > 0 && L.length) q.splice(q.indexOf(L.splice(Math.floor(Math.random() * L.length), 1)[0]), 1);
  },
  raiseSpire(s, quiet) {
    const S = this.region.watchtowers, id = this.nextId; this.spawnEnemy({ type: S.monster || 'citadel_watchtower', gate: { x: s.x, z: s.z, sx: s.x, sz: s.z, dir: [0, 1], within: true } });
    const e = this.enemies.get(id); if (!e) return; e.spire = s; s.id = id; s.back = 0; s.cd = 2; if (!quiet) this.emit({ k: 'spireUp', n: s.n, x: s.x, z: s.z });
  },
  updateSpires(dt) {
    const S = this.region.watchtowers, Q = S.shot || {};
    for (const s of this.spires) {
      const e = this.enemies.get(s.id);
      if (!e) { if (!s.id || (s.back && this.t >= s.back)) this.raiseSpire(s, !s.id); continue; }
      s.cd -= dt * (this.t < e.slowUntil ? 1 - e.slowAmt : 1); if (s.cd > 0 || this.t < e.stunUntil || this.t < e.frozenUntil || this.t < e.disruptUntil) continue;
      let q = null, bd = Q.range || 10; const look = (o, r) => { const d = Math.hypot(o.x - s.x, o.z - s.z) - r; if (d < bd && this.shotClear(s.x, s.z, o.x, o.z, r)) { bd = d; q = o; } };
      if (!this.stoneFx.shy) { for (const h of this.heroes()) if (!h.dead) look(h, h.r || 0.4); for (const m of this.minions.values()) if (!m.down && !m.fly) look(m, m.r || 0.4); } // (Stone of Shadows: they do not look at heroes)
      if (!q) for (const t of this.towers.values()) look(t, 0.9);
      if (!q) { s.cd = 0.25; continue; }
      s.cd = Q.every || 2.6; const d = Math.hypot(q.x - s.x, q.z - s.z), top = Q.top || 5, dmg = (Q.damage || 12) * e.dmgM * this.weakMult(e);
      this.projs.push({ owner: 'enemy', kind: 'lob', x: s.x, z: s.z, y: top, sx: s.x, sz: s.z, sy: top, ex: q.x, ez: q.z, dur: Math.max(0.55, d / (Q.speed || 10)), arc: 0.6 + d * 0.06, splash: Q.radius || 1.5, dmg, type: Q.type || 'fire', shooter: e.id, model: Q.model || 'proj_fireball', scale: Q.scale || 1.2, color: Q.color || '#ff7a3a', size: 0.3, id: this.nextId++, t: 0 });
      this.emit({ k: 'spireShot', n: s.n, x: s.x, z: s.z, tx: q.x, tz: q.z, r: Q.radius || 1.5, dur: Math.max(0.55, d / (Q.speed || 10)) });
    }
  },
  /** One falls: gold for everybody, fewer monsters, and the clock starts. */
  spireDown(e) {
    const S = this.region.watchtowers, s = e.spire, ws = this.waveState; if (!s) return; const before = this.spireShare(); s.id = -1; s.back = this.t + (S.rebuild || 100);
    if (ws.phase === 'spawning' && before > 0) this.thinQueue(ws.queue, 1 - this.spireShare() / before); // (what has not come out yet of this wave)
    this.heroGainXp(e.spireXp || 0); for (const P of this.players.values()) if (e.spireGold > 0) for (let i = 0; i < 4; i++) this.addDrop('gold', Math.max(1, Math.round((e.spireGold * P.stats.goldFind * this.goldShare) / 4)), s.x + (i % 2 ? 2.6 : -2.6), s.z + (i < 2 ? 2.6 : -2.6), P.pid);
    this.emit({ k: 'spireDown', n: s.n, x: s.x, z: s.z, time: S.rebuild || 100, pct: Math.round(this.spireCrowd() * 100) });
  },
  /** The line at the top of the screen. */
  spireLine($t) {
    if (!this.spires || !this.spires.length) return ''; const n = this.spires.length, d = this.spiresDown(); if (!d) return $t('🗼 {0} watchtowers · {1}% monsters', n, Math.round(this.spireCrowd() * 100));
    const next = Math.min(...this.spires.filter((s) => s.back > this.t).map((s) => s.back)) - this.t; return $t('🗼 {0} of {1} watchtowers · {2}% monsters · next one back in {3}s', n - d, n, Math.round(this.spireCrowd() * 100), Math.ceil(next));
  },
};
