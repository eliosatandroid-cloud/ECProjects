// v73: the defended spot of a region can be a cart that drives where the players tell it to, one tile after the other, through gates that must be broken, to a
// treasure chest that its load blows open (the Black Citadel). Pictures: js/cartfx.js.
// Region file, "cart": {
//   "step": 1.3 (seconds for a tile), "mainFrom": 5 (the main gate can be broken once this wave is out; the boss of wave 10 throws it open if nobody did),
//   "chest": [x, z], "throne": [x, z] (fractions of half the field), "reach": 7 (metres from cart to chest), "boss": 10 (the boss of this wave must have fallen first; 0: none),
//   "fuse": 5 (seconds), "loot": { "stones": 5, "perDifficulty": 5 (one stone more for every so many levels), "items": 1 },
//   "lanes": [[x0, z0, x1, z1], ...]: strips that stay clear of rocks and wreckage, so that there is a way for it }
// "doors": one with "main": true is the main gate; all others open and shut in turns (js/doors.js) and have a winch on their far side ("back": -1 = north). Break it, and the gate stays open.
// "inside": the portals that nothing comes out of before the main gate is open. Health of gate and winch: data/monsters/citadel_main_gate.json, citadel_winch.json.
import { $x } from './lang.js';
import { richItem } from './profile.js';
import { SPIRE } from './spires.js';
const FREE = 0, ROCK = 1, CAVERN = 2, TOWER = 3, KEEP = 4;

export const cartMethods = {
  /** Called while the map is made, before the scenery. */
  buildCart() {
    const C = this.region.cart; this.cart = null; this.chest = null; if (!C || this.village) return; const N = this.N, T = this.tile, c = this.cavern;
    this.cart = { order: null, step: null, face: c.face, under: new Map(), fuse: 0, gone: false, told: 0 };
    for (let i = c.ci; i < c.ci + 2; i++) for (let j = c.cj; j < c.cj + 2; j++) this.cart.under.set(j * N + i, FREE);
    const put = (at) => { const i = Math.round(((at[0] + 1) / 2) * N) - 1, j = Math.round(((at[1] + 1) / 2) * N) - 1; for (let a = i; a < i + 2; a++) for (let b = j; b < j + 2; b++) if (this.inGrid(a, b)) this.cells[b * N + a] = SPIRE; return { x: -this.half + (i + 1) * T, z: -this.half + (j + 1) * T }; };
    if (C.throne) { const q = put(C.throne); this.props.push({ model: 'king_throne', x: q.x, z: q.z, rot: 90, scale: 1, jitter: 0 }); }
    this.chest = { ...put(C.chest), open: false };
  },
  /** The strips the cart needs stay free while the scenery is strewn about. */
  keepLanes(on) {
    const C = this.region.cart; if (!C || !this.cart) return; if (!on) { for (const k of this.laneCells) if (this.cells[k] === KEEP) this.cells[k] = FREE; this.laneCells = null; return; }
    this.laneCells = []; const h = this.half, N = this.N; for (const [x0, z0, x1, z1] of C.lanes || []) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = this.tx(i), z = this.tx(j), k = j * N + i; if (x > x0 * h && x < x1 * h && z > z0 * h && z < z1 * h && this.cells[k] === FREE) { this.cells[k] = KEEP; this.laneCells.push(k); } }
  },
  /** Everything stands: the main gate falls shut, and the portals behind it rest. */
  lockGates() { if (!this.cart) return; for (const d of this.doors) if (d.main) this.setDoor(d, false, true); for (const g of this.gates) g.locked = (this.region.inside || []).includes(g.id); },
  mainGate() { return this.cart ? (this.doors || []).find((d) => d.main) : null; },
  /** The main gate cannot be hurt before the last monster of this wave has come out. */
  mainSealed() { const F = (this.region.cart || {}).mainFrom ?? 5, ws = this.waveState; return this.wave < F || (this.wave === F && !(ws && ws.phase === 'break')); },
  /** A blow on a gate: does it count? The main gate: not too early. A winch: only from behind the gate. */
  gateHolds(e, hit) {
    if (e.def.gate === 'main') return this.mainSealed(); const P = hit.pid && this.players.get(hit.pid); if (!P || !e.door) return false; if (this.behind(e.door, P.hero.z)) return false;
    if (!(this.t < (e.tellT || 0))) { e.tellT = this.t + 2.5; this.emit({ k: 'gateFront', pid: P.pid, x: e.x, z: e.z }); } return true;
  },
  behind(d, z) { return (z - d.z) * (d.back || -1) > 0; },
  /** May a hero at this spot turn on this gate by himself? */
  gateOpenTo(e, z) { if (e.def.gate === 'main') return !this.mainSealed(); const d = e.door || (this.doors || []).find((q) => Math.abs(q.x - e.x) < 1 && Math.abs(q.z - e.z) < 3); return !d || this.behind(d, z); },
  raiseGate(d) {
    const id = this.nextId, z = d.z + (d.main ? 0 : (d.back || -1) * 1.9); this.spawnEnemy({ type: d.main ? 'citadel_main_gate' : 'citadel_winch', gate: { x: d.x, z, sx: d.x, sz: z, dir: [0, 1], within: true } });
    const e = this.enemies.get(id); if (!e) return; e.door = d; e.face = Math.PI / 2; if (d.hp !== undefined) e.hp = e.maxHp * d.hp; d.eid = id;
  },
  dropGateBody(d) { const e = this.enemies.get(d.eid); if (e) { d.hp = e.hp / e.maxHp; this.enemies.delete(d.eid); } d.eid = 0; },
  /** A gate gives way: it stays open for the rest of the battle. forced: the king did it. */
  gateDown(d, e, forced) {
    if (!d || d.broken) return; d.broken = true; if (d.eid) this.enemies.delete(d.eid); d.eid = 0; if (!d.open) this.setDoor(d, true, true); if (d.main) for (const g of this.gates) g.locked = false;
    if (e) { this.heroGainXp(e.spireXp || 0); for (const P of this.players.values()) if (e.spireGold > 0) for (let i = 0; i < 4; i++) this.addDrop('gold', Math.max(1, Math.round((e.spireGold * P.stats.goldFind * this.goldShare) / 4)), d.x - 2.4 + i * 1.6, d.z - (d.back || -1) * (d.main ? 2.4 : -3.2), P.pid); }
    this.emit({ k: 'gateBroken', n: d.n, x: d.x, z: d.z, main: d.main ? 1 : 0, ...(forced ? { forced: 1 } : {}) });
  },
  /** Nobody broke the main gate in time: the boss comes out through it. */
  cartPlan(w) { const E = (this.G.waves || {}).bossEvery, d = this.mainGate(); if (d && !d.broken && E && w % E === 0) this.gateDown(d, null, true); },

  /* ------------------------------------------------ driving */

  /** What stands in the way of the next tile: '' (nothing), 'gate' (shut: wait for it) or why not. */
  cartBlock(di, dj) {
    const c = this.cavern, N = this.N; let gate = false;
    for (let s = 0; s < 2; s++) {
      const i = di ? (di > 0 ? c.ci + 2 : c.ci - 1) : c.ci + s, j = dj ? (dj > 0 ? c.cj + 2 : c.cj - 1) : c.cj + s; if (!this.inGrid(i, j)) return $x('The cart cannot go any further'); const k = j * N + i, v = this.cells[k];
      if (v === FREE || v === KEEP) continue; if (v === TOWER) return $x('A tower stands in the way of the cart'); if (v === ROCK && (this.doors || []).some((d) => !d.open && d.tiles.includes(k))) { gate = true; continue; } return $x('The way of the cart is blocked');
    }
    return gate ? 'gate' : '';
  },
  /** An order from a player: a direction, or 0, 0 = stand still. Returns '' or why not. */
  orderCart(di, dj) {
    const q = this.cart; if (!q || q.gone) return $x('There is no cart here'); if (q.fuse) return $x('The fuse is burning!'); if (Math.abs(di) + Math.abs(dj) !== 1) { q.order = null; this.tellCart(); return ''; }
    if (!q.step) { const why = this.cartBlock(di, dj); if (why && why !== 'gate') return why; } q.order = [di, dj]; this.tellCart(); return '';
  },
  tellCart() { const o = this.cart.order; this.emit({ k: 'cartOrder', di: o ? o[0] : 0, dj: o ? o[1] : 0 }); },
  /** One tile further (the host decides it, a guest is told). */
  cartStep(i, j, di, dj, dur) {
    const c = this.cavern, q = this.cart, N = this.N; if (q.step) this.cartArrive();
    if (c.ci !== i || c.cj !== j) { for (const [k, v] of q.under) this.cells[k] = v; q.under.clear(); c.ci = i; c.cj = j; for (let a = i; a < i + 2; a++) for (let b = j; b < j + 2; b++) this.coverCart(b * N + a); } // (a guest that missed something)
    for (let s = 0; s < 2; s++) this.coverCart((dj ? (dj > 0 ? j + 2 : j - 1) : j + s) * N + (di ? (di > 0 ? i + 2 : i - 1) : i + s));
    q.step = { i, j, di, dj, from: this.t, dur }; q.face = c.face = Math.atan2(dj, di);
  },
  coverCart(k) { this.cart.under.set(k, this.cells[k] === CAVERN ? FREE : this.cells[k]); this.cells[k] = CAVERN; },
  cartArrive() {
    const c = this.cavern, q = this.cart, s = q.step, N = this.N; q.step = null; for (let n = 0; n < 2; n++) { const k = (s.dj ? (s.dj > 0 ? s.j : s.j + 1) : s.j + n) * N + (s.di ? (s.di > 0 ? s.i : s.i + 1) : s.i + n); if (q.under.has(k)) { this.cells[k] = q.under.get(k); q.under.delete(k); } }
    c.ci = s.i + s.di; c.cj = s.j + s.dj; c.x = -this.half + (c.ci + 1) * this.tile; c.z = -this.half + (c.cj + 1) * this.tile; this.flowDirty = true; this.heroFieldDirty = true; this.heroGen++;
  },
  /** Where it is between two tiles. */
  glideCart() {
    const q = this.cart; if (!q || !q.step) return; const s = q.step, u = (this.t - s.from) / s.dur, c = this.cavern; if (u >= 1) { this.cartArrive(); return; }
    c.x = -this.half + (s.i + 1 + s.di * u) * this.tile; c.z = -this.half + (s.j + 1 + s.dj * u) * this.tile;
  },
  cartInDoor(d) { return !!this.cart && d.tiles.some((k) => this.cells[k] === CAVERN); },
  updateCart() {
    const q = this.cart, C = this.region.cart, c = this.cavern; if (this.clearing) return;
    for (const d of this.doors) {
      if (d.broken) continue; if (d.main) { if (!d.free && !this.mainSealed()) { d.free = true; this.dropGateBody(d); d.hp = undefined; this.raiseGate(d); this.emit({ k: 'mainFree', x: d.x, z: d.z }); } else if (!d.eid) this.raiseGate(d); continue; } // (as strong as the wave it can be broken in)
      if (d.open) { if (d.eid) this.dropGateBody(d); } else if (!d.eid || !this.enemies.has(d.eid)) this.raiseGate(d);
    }
    if (q.gone) return; this.glideCart(); if (q.fuse) { if (!q.step && this.t >= q.fuse) this.blowCart(); return; }
    if (q.order && !q.step) {
      const [di, dj] = q.order, why = this.cartBlock(di, dj);
      if (!why) { const dur = C.step || 1.3; this.emit({ k: 'cartStep', i: c.ci, j: c.cj, di, dj, dur }); this.cartStep(c.ci, c.cj, di, dj, dur); q.told = 0; } else if (why === 'gate') { if (!q.told) { q.told = 1; this.emit({ k: 'cartWaits', x: c.x, z: c.z }); } } else { q.order = null; this.tellCart(); this.emit({ k: 'cartStuck', x: c.x, z: c.z, why }); }
    }
  },

  /* ------------------------------------------------ the chest */

  chestNear() { const c = this.cavern, h = this.chest; return !!h && Math.hypot(c.x - h.x, c.z - h.z) <= ((this.region.cart || {}).reach || 7); },
  chestSealed() { const B = (this.region.cart || {}).boss ?? 10; return (this.bossWave || 0) < B; },
  /** Light the fuse. */
  lightCart() {
    const q = this.cart; if (!q || q.gone) return $x('There is no cart here'); if (q.fuse) return $x('The fuse is burning!'); if (!this.chestNear()) return $x('Bring the cart to the treasure chest first'); if (this.chestSealed()) return $x('The seal of the king holds the chest. Beat him first!');
    q.order = null; const time = (this.region.cart || {}).fuse || 5; q.fuse = this.t + time; this.emit({ k: 'cartFuse', x: this.cavern.x, z: this.cavern.z, time }); return '';
  },
  blowCart() {
    const q = this.cart, C = this.region.cart, L = C.loot || {}, c = this.cavern; q.gone = true; this.chest.open = true; for (const [k, v] of q.under) this.cells[k] = v; q.under.clear(); this.flowDirty = true;
    const n = (L.stones ?? 5) + Math.floor(this.difficulty / (L.perDifficulty || 5)), lvl = this.wave + this.difficulty * 2, pool = Object.values(this.data.items).filter((b) => b.mapStone && b.mapStone.weight !== 0);
    this.emit({ k: 'cartBoom', x: c.x, z: c.z, cx: this.chest.x, cz: this.chest.z });
    for (const P of this.players.values()) {
      const got = (P.run.items = P.run.items || []), items = []; for (let i = 0; i < (L.items ?? 1); i++) { const it = richItem(this.data, lvl, this.difficulty); if (it) { items.push(it); got.push(it); } } // (the item first: it is sure of its place in the bag)
      for (let i = 0; i < n && pool.length; i++) got.push(pool[Math.floor(Math.random() * pool.length)].id); this.emit({ k: 'cartLoot', pid: P.pid, n, items });
    }
    this.clearLevel();
  },
};
