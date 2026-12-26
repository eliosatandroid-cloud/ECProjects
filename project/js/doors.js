// v70: walls across a level, with great gates that open and shut by themselves, so the way changes all the time (the Black Citadel).
// Region file: "walls": [{ "from": [x, z], "to": [x, z] }] (fractions of the field; along x or along z), "doors": [{ "at": [x, z], "tiles": 4, "group": 0 | 1 }] (on a wall),
// "doorTimes": { "hold": 18, "both": 3 }: the gates of one group stand open for "hold" seconds, then the others open, and "both" seconds later the first ones fall shut.
// "wallModel" (2 tiles long, along z), "doorModel" (the frame, over its tiles) and "gratingModel" (what comes down). Something is always open.
const ROCK = 1, KEEP = 4;

export const doorMethods = {
  buildWalls() {
    const R = this.region, N = this.N, T = this.tile; this.doors = []; this.wallTiles = []; if (!R.walls || this.village) return; const at = (f) => Math.max(0, Math.min(N - 1, Math.round(((f + 1) / 2) * N - 0.5))), taken = new Set();
    for (const D of R.doors || []) {
      const n = D.tiles || 4, ci = at(D.at[0]), cj = at(D.at[1]), W = R.walls.find((w) => (Math.abs(w.from[1] - w.to[1]) < 1e-6 ? at(w.from[1]) === cj : at(w.from[0]) === ci)) || R.walls[0], alongX = Math.abs(W.from[1] - W.to[1]) < 1e-6, k0 = (alongX ? ci : cj) - Math.floor(n / 2), tiles = [];
      for (let k = k0; k < k0 + n; k++) { const i = alongX ? k : ci, j = alongX ? cj : k; if (!this.inGrid(i, j)) continue; tiles.push(j * N + i); taken.add(j * N + i); this.cells[j * N + i] = KEEP; for (const d of [-2, -1, 1, 2]) { const a = alongX ? i : i + d, b = alongX ? j + d : j; if (this.inGrid(a, b) && this.cells[b * N + a] === 0) this.cells[b * N + a] = KEEP; } }
      const mid = -this.half + (k0 + n / 2) * T; this.doors.push({ n: this.doors.length, x: alongX ? mid : this.tx(ci), z: alongX ? this.tx(cj) : mid, alongX, wide: n * T, group: D.group || 0, tiles, open: true, main: !!D.main, back: D.back || -1 });
    }
    for (const w of R.walls) {
      const i0 = at(Math.min(w.from[0], w.to[0])), i1 = at(Math.max(w.from[0], w.to[0])), j0 = at(Math.min(w.from[1], w.to[1])), j1 = at(Math.max(w.from[1], w.to[1])), alongX = i1 - i0 >= j1 - j0;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = j * N + i; if (taken.has(k) || this.cells[k] !== 0) continue; this.cells[k] = ROCK; this.wallTiles.push(k); this.props.push({ model: R.wallModel || 'citadel_wall', x: this.tx(i), z: this.tx(j), rot: alongX ? 90 : 0, scale: 1, jitter: 0 }); }
    }
    for (const d of this.doors) this.props.push({ model: R.doorModel || 'citadel_gate', x: d.x, z: d.z, rot: d.alongX ? 90 : 0, scale: 1, jitter: 0 });
    this.doorPhase = 0; this.doorT = (R.doorTimes || {}).hold || 18;
  },
  /** The battle begins: the gates of the second group are shut. */
  firstDoors() { for (const d of this.doors || []) if (d.group !== 0 && !d.main) this.setDoor(d, false, true); this.lockGates(); },
  setDoor(d, open, quiet) {
    if (d.open === open) return; d.open = open; for (const k of d.tiles) this.cells[k] = open ? KEEP : ROCK; this.flowDirty = true; this.pathT = 0; this.heroGen++;
    if (!open) { const aside = (o) => { const u = d.alongX ? o.x - d.x : o.z - d.z, v = d.alongX ? o.z - d.z : o.x - d.x, r = (o.r || 0.4) + this.tile / 2 + 0.05; if (Math.abs(u) > d.wide / 2 || Math.abs(v) >= r) return; const q = (v < 0 ? -1 : 1) * r; if (d.alongX) o.z = d.z + q; else o.x = d.x + q; }; for (const h of this.heroes()) aside(h); if (!this.remote) { for (const e of this.enemies.values()) aside(e); for (const m of this.minions.values()) aside(m); } }
    if (!quiet) this.emit({ k: 'door', n: d.n, x: d.x, z: d.z, open });
  },
  updateDoors(dt) {
    if (!this.doors || !this.doors.length || this.remote) return; const C = this.region.doorTimes || {}, both = C.both || 3; this.doorT -= dt; if (this.doorT > 0) return;
    const G = this.doorPhase, turns = this.doors.filter((d) => !d.main && !d.broken); // the group that stands open (v73: the main gate and broken ones take no turns)
    if (!this.doorsBoth) { this.doorsBoth = true; for (const d of turns) if (d.group !== G) this.setDoor(d, true); this.doorT = both; this.emit({ k: 'doorsTurn' }); return; }
    this.doorsBoth = false; this.doorPhase = G ? 0 : 1; this.doorT = C.hold || 18; const shut = turns.filter((d) => d.group === G && d.open && !this.cartInDoor(d)); for (const d of shut) this.setDoor(d, false);
    if (!this.gatesReachCavern()) for (const d of shut) this.setDoor(d, true, true); // (never a map without a way)
  },
};
