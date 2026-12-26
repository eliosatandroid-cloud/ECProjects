// v38: how the scenery gets onto a map: single props, clumps, stands of trees on whole tiles, small plants, and little scenes.
// A region's "props" are rules, worked through from top to bottom (all random numbers come from the map's seed, so co-op partners see the same):
//   what:   "model": "bush"  or  "set": "forest_trees" (one of several, see data/props.json)  or  "scene": "old_battle" (several things that belong together)
//   where:  "zone": "inside" | "outside" (beyond the field's edge) | "foot" (beside things that stand in the way) | "water" | "bank" (dry tiles beside water)
//   how many: "density" (share of all tiles) or "count" (a number, or [least, most])
//   "blocks": true: it takes its tile (towers cannot stand there, monsters walk round) and "cluster": [min, max] makes clumps.
//   "footprint": [w, d]: it takes whole tiles. "blocks": false: only for the eye; "patch": [min, max] and "spread" (metres) sow it in patches.
const FREE = 0, ROCK = 1, WATER = 5;
const TURN = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]]; // quarter turns, tile for tile

export const sceneryMethods = {
  /** The model (and its own size factor) for a rule: its "model", or one drawn from its "set". */
  propPick(pr, rand) {
    const L = pr.set && ((this.data.props || {}).sets || {})[pr.set]; if (!L) return { model: pr.model, k: 1 };
    let n = 0; for (const e of L) n += e[1]; n *= rand(); for (const e of L) if ((n -= e[1]) < 0) return { model: e[0], k: e[2] || 1 }; return { model: L[0][0], k: L[0][2] || 1 };
  },
  propCount(pr, rand) { const c = pr.count; return Array.isArray(c) ? c[0] + Math.floor(rand() * (c[1] - c[0] + 1)) : c || Math.round((pr.density || 0) * this.N * this.N); },
  propScale(pr, rand) { return pr.scale ? (Array.isArray(pr.scale) ? pr.scale[0] + rand() * (pr.scale[1] - pr.scale[0]) : pr.scale) : 1; },

  /** Everything in the region's "props". */
  placeProps(rand) {
    const R = this.region, N = this.N, T = this.tile, clear = R.clearRadius === undefined ? 2.5 : R.clearRadius; // tiles kept open around the cavern for building
    const near = (i, j, r) => this.caverns.some(({ ci, cj }) => Math.abs(i - (ci + 0.5)) <= r + 0.5 && Math.abs(j - (cj + 0.5)) <= r + 0.5) || (this.bridge && r >= 0 && i >= this.bridge.i0 - 2 && i <= this.bridge.i1 + 2 && j >= this.bridge.j0 - 3 && j <= this.bridge.j1 + 3), nearGate = (i, j) => this.gates.some((g) => Math.abs(g.i - i) + Math.abs(g.j - j) < 4);
    for (const pr of R.props || []) {
      if (pr.zone === 'outside') { this.scatterOutside(pr, rand); continue; }
      if (pr.scene) { this.placeScenes(pr, rand); continue; }
      if (pr.footprint) { this.placeFootprints(pr, rand); continue; } // v20: big props on whole tiles (tents, log piles)
      const count = this.propCount(pr, rand);
      if (pr.blocks) { // blocking ones take a whole tile; they never cut a gate off from the cavern
        const placeRock = (i, j, sc) => {
          const k = j * N + i;
          if (!this.inGrid(i, j) || this.cells[k] !== FREE || near(i, j, clear) || nearGate(i, j) || this.nearCliff(i, j)) return;
          this.cells[k] = ROCK;
          if (!this.gatesReachCavern()) { this.cells[k] = FREE; return; }
          const q = this.propPick(pr, rand);
          this.props.push({ model: q.model, x: this.tx(i) + (rand() - 0.5) * 0.3, z: this.tx(j) + (rand() - 0.5) * 0.3, rot: rand() * 360, scale: sc * q.k * (T / 2), jitter: ((rand() - 0.5) * 2) * (pr.jitter || 0) });
        };
        for (let n = 0; n < count;) { // a clump: a short random walk from the first tile
          let i = Math.floor(rand() * N), j = Math.floor(rand() * N); const cl = pr.cluster ? pr.cluster[0] + Math.floor(rand() * (pr.cluster[1] - pr.cluster[0] + 1)) : 1;
          for (let c = 0; c < cl && n < count; c++, n++) { if (c > 0) { const d = Math.floor(rand() * 4); i += [1, -1, 0, 0][d]; j += [0, 0, 1, -1][d]; } placeRock(i, j, this.propScale(pr, rand)); }
        }
        continue;
      }
      // only for the eye: nothing is changed on the tiles
      const put = (x, z, want) => {
        const i = this.tileOf(x), j = this.tileOf(z); if (!this.inGrid(i, j) || this.cells[j * N + i] !== want || (want === FREE && near(i, j, pr.near === undefined ? 1.5 : pr.near)) || (R.paths && this.pathDist(x, z) < 0.35)) return;
        const q = this.propPick(pr, rand); this.props.push({ model: q.model, x, z, rot: rand() * 360, scale: this.propScale(pr, rand) * q.k, jitter: ((rand() - 0.5) * 2) * (pr.jitter || 0), deco: true });
      };
      if (pr.zone === 'slope') { // v47: stones along both sides of the slopes, so that the way up is easy to see
        const H = this.heights; for (const s of (H || { slopes: [] }).slopes) for (const d of [-1, 1]) for (let u = s.a + rand(); u < s.b; u += (pr.step || 1.5) * (0.5 + rand() * rand() * 2.6)) { const t = (u - s.a) / (s.b - s.a), v = H.middle(s, t) + d * (H.halfWidth(s, t) - 0.25 - rand() * rand() * 0.9), q = this.propPick(pr, rand); this.props.push({ model: q.model, x: s.alongX ? s.sg * u : v, z: s.alongX ? v : s.sg * u, rot: rand() * 360, scale: this.propScale(pr, rand) * q.k, jitter: ((rand() - 0.5) * 2) * (pr.jitter || 0), deco: true }); } continue;
      }
      if (pr.zone === 'cliff') { // v47: rubble at the foot of the cliffs: on the cliffs' own tiles, on the low side
        const L = []; for (let k = 0; k < N * N; k++) if (this.cells[k] === 8) { const x = this.tx(k % N), z = this.tx((k / N) | 0); for (let q = 0; q < 6; q++) { const a = x + (rand() - 0.5) * T, b = z + (rand() - 0.5) * T; if (this.groundY(a, b) === 0 && this.heights.edge(a, b) > 0.85 && !this.heights.slopeAt(a, b, 0.9)) { L.push([a, b]); break; } } }
        for (let n = 0; n < count && L.length; n++) { const [x, z] = L.splice(Math.floor(rand() * L.length), 1)[0], q = this.propPick(pr, rand); this.props.push({ model: q.model, x, z, rot: rand() * 360, scale: this.propScale(pr, rand) * q.k, jitter: ((rand() - 0.5) * 2) * (pr.jitter || 0), deco: true }); } continue;
      }
      const feet = pr.zone === 'foot' ? this.props.filter((p) => !p.deco && !p.outside) : null, want = pr.zone === 'water' ? WATER : FREE;
      const spots = pr.zone === 'water' || pr.zone === 'bank' ? this.waterSpots(pr.zone) : null; if ((feet && !feet.length) || (spots && !spots.length)) continue;
      for (let n = 0; n < count;) {
        let x, z;
        if (feet) { const p = feet[Math.floor(rand() * feet.length)], a = rand() * 6.283, d = 0.85 + rand() * 0.9; x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; n++; const i = this.tileOf(x), j = this.tileOf(z); put(x, z, this.inGrid(i, j) && this.cells[j * N + i] === ROCK ? ROCK : FREE); continue; }
        if (spots) { const k = spots[Math.floor(rand() * spots.length)]; x = this.tx(k % N) + (rand() - 0.5) * T * 0.8; z = this.tx((k / N) | 0) + (rand() - 0.5) * T * 0.8; } else { x = (rand() * 2 - 1) * this.half; z = (rand() * 2 - 1) * this.half; }
        const m = pr.patch ? pr.patch[0] + Math.floor(rand() * (pr.patch[1] - pr.patch[0] + 1)) : 1, sp = pr.spread || 2;
        for (let c = 0; c < m && n < count; c++, n++) { const a = rand() * 6.283, d = c ? sp * Math.sqrt(rand()) : 0; put(x + Math.cos(a) * d, z + Math.sin(a) * d, want); }
      }
    }
  },

  /** Water tiles, or the dry tiles beside them. */
  waterSpots(zone) {
    const N = this.N, out = [];
    for (let k = 0; k < N * N; k++) {
      if (zone === 'water') { if (this.cells[k] === WATER) out.push(k); continue; }
      if (this.cells[k] !== FREE) continue; const i = k % N, j = (k / N) | 0;
      if (this.cellAt(i + 1, j) === WATER || this.cellAt(i - 1, j) === WATER || this.cellAt(i, j + 1) === WATER || this.cellAt(i, j - 1) === WATER) out.push(k);
    }
    return out;
  },

  /** The tiles in front of the entrance (the side the defended spot faces), two deep: nothing may stand there. */
  entranceTiles() {
    const N = this.N, front = new Set();
    for (const c of this.caverns) { const fx = Math.round(Math.cos(c.face)), fz = Math.round(Math.sin(c.face)); for (let k = 1; k <= 2; k++) for (let s2 = -1; s2 <= c.n2; s2++) {
      const i = fx ? (fx > 0 ? c.ci + c.n2 - 1 + k : c.ci - k) : c.ci + s2, j = fz ? (fz > 0 ? c.cj + c.n2 - 1 + k : c.cj - k) : c.cj + s2;
      front.add(j * N + i);
    } }
    if (this.bridge) { const B = this.bridge; for (let i = B.i0 - 1; i <= B.i1 + 1; i++) for (const j of [B.j0 - 1, B.j0 - 2, B.j1 + 1, B.j1 + 2]) front.add(j * N + i); }
    return front;
  },

  /** May this block of tiles be taken? All free, not in front of the entrance, and "gap" clear tiles away from the defended spot, its entrance and the gates. */
  boxFree(i0, j0, i1, j1, gap, big, front) {
    const N = this.N, gapRect = (a0, b0, a1, b1) => Math.max(a0 - i1 - 1, i0 - a1 - 1, b0 - j1 - 1, j0 - b1 - 1); // tiles between two boxes
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (!this.inGrid(i, j) || this.cells[j * N + i] !== FREE || front.has(j * N + i) || this.nearCliff(i, j)) return false;
    if (this.caverns.some((c) => gapRect(c.ci, c.cj, c.ci + c.n2 - 1, c.cj + c.n2 - 1) < gap)) return false;
    if (this.gates.some((g) => gapRect(g.i - 1, g.j - 1, g.i + 1, g.j + 1) < Math.max(1, gap))) return false;
    if (big) for (const k of front) { const fi = k % N, fj = (k / N) | 0; if (gapRect(fi, fj, fi, fj) < gap) return false; }
    return true;
  },

  /** v20: props that cover a block of tiles ("footprint": [w, d]), at random spots. 2 x 2 (and bigger) ones keep at least
   *  2 clear tiles from the defended spot, the gates and the entrance; 1 x 2 ones may stand right beside the defended spot,
   *  but never in front of its entrance or in a gate's mouth. They never cut a gate off. */
  placeFootprints(pr, rand) {
    const N = this.N, T = this.tile, [W0, D0] = pr.footprint, big = W0 >= 2 && D0 >= 2, gap = pr.clearance !== undefined ? pr.clearance : big ? 2 : 0;
    const n = this.propCount(pr, rand), front = this.entranceTiles();
    let made = 0;
    for (let tries = 0; made < n && tries < n * 60; tries++) {
      const swap = W0 !== D0 && rand() < 0.5, w = swap ? D0 : W0, d = swap ? W0 : D0;
      const i0 = Math.floor(rand() * (N - w)), j0 = Math.floor(rand() * (N - d)), i1 = i0 + w - 1, j1 = j0 + d - 1;
      if (!this.boxFree(i0, j0, i1, j1, gap, big, front)) continue;
      const took = [];
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { this.cells[j * N + i] = ROCK; took.push(j * N + i); }
      if (!this.gatesReachCavern()) { for (const k of took) this.cells[k] = FREE; continue; }
      const q = this.propPick(pr, rand), x = -this.half + ((i0 + i1 + 1) / 2) * T, z = -this.half + ((j0 + j1 + 1) / 2) * T;
      const turns = W0 === D0 ? Math.floor(rand() * 4) * 90 : (swap ? 90 : 0) + (rand() < 0.5 ? 180 : 0);
      this.props.push({ model: q.model, x, z, rot: turns + (pr.rot || 0), scale: this.propScale(pr, rand) * q.k, jitter: ((rand() - 0.5) * 2) * (pr.jitter || 0) });
      made++;
    }
  },

  /** Little scenes: data/props.json "scenes": { id: { size: [w, d] in tiles, parts: [{ model | set, at: [x, z] in tiles from the scene's corner, "tiles": [w, d] when it stands in the way, rot, scale }] } }. */
  placeScenes(pr, rand) {
    const S = ((this.data.props || {}).scenes || {}), ids = [].concat(pr.scene).filter((id) => S[id]), N = this.N, T = this.tile, n = this.propCount(pr, rand), front = this.entranceTiles(); if (!ids.length) return;
    let made = 0, last = -1;
    for (let tries = 0; made < n && tries < n * 50; tries++) {
      let w = Math.floor(rand() * ids.length); if (w === last && ids.length > 1) w = (w + 1) % ids.length; // (not twice the same in a row)
      const s = S[ids[w]], [W, D] = s.size, q = Math.floor(rand() * 4), M = TURN[q], w1 = q & 1 ? D : W, d1 = q & 1 ? W : D, i0 = Math.floor(rand() * (N - w1)), j0 = Math.floor(rand() * (N - d1));
      if (!this.boxFree(i0, j0, i0 + w1 - 1, j0 + d1 - 1, 2, true, front)) continue;
      const at = (x, z) => { const a = x - W / 2, b = z - D / 2; return [-this.half + (i0 + w1 / 2 + a * M[0] + b * M[1]) * T, -this.half + (j0 + d1 / 2 + a * M[2] + b * M[3]) * T]; }, took = [];
      for (const p of s.parts) if (p.tiles) for (let a = 0; a < p.tiles[0]; a++) for (let b = 0; b < p.tiles[1]; b++) { const [x, z] = at(p.at[0] + a + 0.5, p.at[1] + b + 0.5), k = this.tileOf(z) * N + this.tileOf(x); this.cells[k] = ROCK; took.push(k); }
      if (!this.gatesReachCavern()) { for (const k of took) this.cells[k] = FREE; continue; }
      for (const p of s.parts) { // "at" is the corner tile of a thing that stands in the way, the exact spot of all others
        const [x, z] = p.tiles ? at(p.at[0] + p.tiles[0] / 2, p.at[1] + p.tiles[1] / 2) : at(p.at[0], p.at[1]), v = this.propPick(p, rand);
        this.props.push({ model: v.model, x, z, rot: (p.rot === undefined ? (p.tiles ? 0 : rand() * 360) : p.rot) + q * 90, scale: (p.scale || 1) * v.k, jitter: (rand() - 0.5) * 0.1, ...(p.tiles ? {} : { deco: true }) });
      }
      last = w; made++;
    }
  },

  /** Decoration beyond the walls (never in the way). */
  scatterOutside(pr, rand) {
    const h = this.half, R = this.region, count = Math.round((pr.count || 0) * Math.max(1, h / 25)); // counts in the data are for a 50 m field: longer edges get more
    for (let n = 0; n < count; n++) {
      const side = Math.floor(rand() * 4), along = (rand() * 2 - 1) * (h + 12), out = h + 2 + rand() * 13;
      let x, z;
      if (this.rim) { const a = rand() * 6.2832, r = this.rimHit(a) + 2 + rand() * 15; x = Math.cos(a) * r; z = Math.sin(a) * r; } // v39
      else if (side === 0) { x = along; z = -out; } else if (side === 1) { x = out; z = along; } else if (side === 2) { x = along; z = out; } else { x = -out; z = along; }
      if (R.sea === 'north' && this.seaAt(x, z) > (this.shoreZ ? -1.5 : 0) && pr.notSea !== false) continue; // nothing grows in the sea
      if (pr.belt) { const u = this.inland(x, z) + (rand() - 0.5) * 0.14; if (u < pr.belt[0] || u > pr.belt[1]) continue; } // v72
      { const sd = this.rim ? this.sideOf(x, z) : ['n', 'e', 's', 'w'][side]; if ((R.mountains || []).some((m) => m.side === sd) || (R.drop && R.drop.side === sd) || (this.dropSide && (this.dropSide.alongZ ? x : z) * this.dropSide.sgn > this.dropEdge(this.dropSide.alongZ ? z : x) - 1.5) || (R.shape && R.shape.outside === 'void') || (pr.sides && !pr.sides.includes(sd))) continue; } // v16: not on a mountain or over the drop
      if (R.paths && this.pathDist(x, z) < 1.2) continue; // v23: no trees on a walkpath
      if (this.riverRow && this.wetAt(x, z) > 0.02) continue; // v41
      if (this.gates.some((g) => Math.hypot(g.sx - x, g.sz - z) < 5)) continue; // keep the paths to the gates clear
      const q = this.propPick(pr, rand), sc = this.propScale(pr, rand) * q.k;
      this.props.push({ model: q.model, x, z, rot: rand() * 360, scale: sc, jitter: ((rand() - 0.5) * 2) * (pr.jitter || 0), outside: true });
    }
  },
};
