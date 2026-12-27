// The game simulation: map, cavern, hero, monster waves, towers, projectiles, drops.
// Everything about content comes from data/ (see DATA_GUIDE.md); this file only holds the rules.
import { prestigeMethods, prestigeStats } from './prestige.js';
import { stoneMethods } from './mapstones.js';
import { prestigeOpen, towerPrice, weaponNeed, towerTreeMods, factor, mercStats, mercSkillList, mercTreeSpent, HERO_DEFAULTS, critOf } from './profile.js';
import { nightRegion, nightMethods } from './night.js';
import { portalMethods } from './portals.js';
import { spireMethods, SPIRE } from './spires.js';
import { cartMethods } from './cart.js';
import { cannonMethods } from './cannons.js';
import { krakenMethods } from './kraken.js';
import { uniqueMethods } from './uniques.js';
import { shipWorldMethods } from './ship.js';
import { TYPES, hitExtras, typeDamageStat, gainStat, mastery, schoolOf } from './dmg.js';
import { engineerMethods } from './engineer.js';
import { sceneryMethods } from './scenery.js';
import { shapeMethods, fieldSize, outline, OUT } from './shape.js';
import { terrainMethods } from './terrain.js';
import { heightMethods, CLIFF } from './heights.js';
import { blockMethods } from './block.js';
import { perkMethods } from './perks.js';
import { foeMethods } from './foes.js';
import { bossMethods } from './bosses.js';
import { doorMethods } from './doors.js';
import { holyMethods } from './holy.js';
import { gearMethods } from './gear.js';
import { monkMethods } from './monk.js';
import { witchMethods } from './witch.js';
import { spellMethods, shieldCost } from './spells.js';
import { $x } from './lang.js';

const TAU = Math.PI * 2;
const SKILL_SLOTS = 6; // (v49)
const FROM_ABOVE = new Set(['rain', 'cloud', 'hex', 'meteor']); // skills that come down on the spot: the height tells more on their reach (heights.js: carry)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const pickWeighted = (list, wf) => { const tot = list.reduce((s, x) => s + wf(x), 0); let r = Math.random() * tot; for (const x of list) { r -= wf(x); if (r <= 0) return x; } return list[list.length - 1]; };

function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// tile kinds
const FREE = 0, ROCK = 1, CAVERN = 2, TOWER = 3, KEEP = 4; // KEEP: walkable, never buildable (gate mouths)
const WATER = 5, VOID = 6; // v16: pools (shots fly over) and the cliff drop: nobody walks or builds there
const BLOCKS = (c) => c === ROCK || c === WATER || c === VOID || c === OUT || c === CLIFF || c === SPIRE; // walls for walking (towers and the cavern apart)

/** v47: a shot that is copied (split, bounce) looks for its height afresh. */
const again = (p) => (p.hb === undefined ? {} : { hb: undefined, y: p.ry });


/** Run modifiers from level-up choices that change the monsters (see game.json "levelUp"). */
export function newRunMods() {
  return { hp: 1, dmg: 1, speed: 1, count: 1, range: 1, projChance: 0, elem: {}, armour: 0, loot: 1, xp: 1, gold: 1 };
}

export class World {
  /**
   * players: [{ pid, name, classId, profile }] (one for solo; a profile object alone also works).
   * opts: { regionId, difficulty, classId, seed, me (local pid), coop (co-op rules), remote (a copy on a joined device: no simulation) }
   */
  constructor(data, players, opts) {
    if (!Array.isArray(players)) players = [{ pid: 'p1', name: players.name || '', classId: opts.classId || players.classId, profile: players }];
    this.data = data;
    this.G = data.game;
    this.DT = this.G.damageTypes || {};
    this.region = data.regions[opts.regionId];
    this.night = !!(opts.night && this.region && this.region.night && this.G.night); // v35: the same place after dark
    if (this.night) { this.region = nightRegion(data, this.region); this.nightRange = this.G.night.towerRange === undefined ? 0.8 : this.G.night.towerRange; }
    this.village = !!(this.region && this.region.village); // v13: the home village (no cavern, no waves; buildings and stations)
    this.difficulty = Math.max(1, opts.difficulty || 1);
    this.coop = !!opts.coop || players.length > 1;
    this.remote = !!opts.remote;
    this.events = [];
    this.nextId = 1;
    this.t = 0;
    this.over = null;
    this.enemies = new Map();
    this.towers = new Map();
    this.projs = [];
    this.grounds = [];
    this.minions = new Map(); // summoned minions and effigies (v12)
    this.drops = [];
    this.pending = []; // delayed hits (arrow rain, flurry pulses, boss slams)
    this.bigFx = []; // v70: cages, avalanches and towers on strings (bosses.js)
    this.buff = null;
    this.seed = opts.seed !== undefined ? opts.seed : (Math.random() * 1e9) | 0;
    this.players = new Map();
    for (const p of players) {
      const cls = data.classes[p.classId] || Object.values(data.classes)[0];
      this.players.set(p.pid, { pid: p.pid, name: p.name || '', classId: cls.id, cls, profile: p.profile, input: null, gen: -1 });
    }
    this.me = opts.me && this.players.has(opts.me) ? opts.me : players[0].pid;
    this.hostPid = players[0].pid;
    // co-op: more monsters and a little more health per extra player; every player gets their own (smaller) share of the loot
    const C = this.G.coop || {}, n = Math.max(1, players.length);
    this.budgetMult = 1 + (C.budgetPerPlayer === undefined ? 0.65 : C.budgetPerPlayer) * (n - 1);
    this.hpMult = 1 + (C.hpPerPlayer === undefined ? 0.12 : C.hpPerPlayer) * (n - 1);
    this.goldShare = n > 1 ? (C.goldShare === undefined ? 0.6 : C.goldShare) : 1;
    this.lootScale = 1 / this.budgetMult;
    this.nPlayers = n;
    this.dmgMult = 1 + (C.damagePerPlayer === undefined ? 0.1 : C.damagePerPlayer) * (n - 1);
    this.breakMult = Math.max(0.2, 1 - (C.breakPerPlayer === undefined ? 0.2 : C.breakPerPlayer) * (n - 1));
    this.setStones(opts.stones); // v64
    // extra enchanted monsters chosen on the mission screen: { fire: 1, ... }, at most difficulty / 100 in all
    const xe = opts.extraEnch || {}, allow = Math.floor(this.difficulty / 100);
    this.extraEnch = {}; let used = 0;
    for (const [t, c] of Object.entries(xe)) { const k = Math.max(0, Math.min(c | 0, allow - used)); if (k > 0 && TYPES.includes(t)) { this.extraEnch[t] = k; used += k; } }
    this.mods = newRunMods();
    this.rogue = opts.rogue !== false; // roguelike level ups (the 3x3 grid); off: levels only raise basic stats // level-up choices that change the monsters (shared by every player)
    this.heroGen = 0; // bumps when walls change: each hero's chase field is worked out again
    this.grid = new Map(); // monsters by area (cells of 4 m): near-enemy look-ups check only the cells around
    this.buildMap();
    this.initRun();
  }

  /** The local player and the old single-player names for their things. */
  get P() { return this.players.get(this.me); }
  get profile() { return this.P.profile; }
  get hero() { return this.P.hero; }
  get run() { return this.P.run; }
  get stats() { return this.P.stats; }
  get skills() { return this.P.skills || []; }
  get cls() { return this.P.cls; }
  get classId() { return this.P.classId; }
  heroes() { const out = []; for (const P of this.players.values()) if (P.hero) out.push(P.hero); return out; }

  emit(e) { this.events.push(e); }

  /* =============================================================== map */

  buildMap() {
    const R = this.region, G = this.G;
    const T = (this.tile = G.tileSize || 2);
    // a little bigger with every difficulty above the region's own lowest one (shape.js), and room to spread out for every extra co-op player (that part may go past "max")
    let size = fieldSize(R, this.difficulty, G, ((R.size || {}).perPlayer || 0) * (this.players.size - 1)).size;
    // v39: an outline of its own: the field is made wider so that the ground inside the line stays as big as the square was
    const O = R.shape && (!R.village || R.shape.line) ? outline(R.shape, mulberry((this.seed ^ 0x5bd1e995) >>> 0)) : null; if (O && !O.fixed) size *= Math.sqrt(((R.shape.size || 1) * 4 * 0.94) / O.area);
    const own = O && !O.fixed; let N = Math.max(10, own ? Math.ceil(size / T - 0.02) : Math.round(size / T)); if (N & 1 && R.river) N++;
    this.N = N;
    this.half = (N * T) / 2;
    this.cells = new Uint8Array(N * N);
    this.towerAt = new Int32Array(N * N);
    const rand = mulberry(this.seed);
    this.rand = rand;
    this.setShape(O, own ? Math.min(this.half, size / 2) : this.half); this.cutTiles(); this.wayList = null; // (v71: the outline grows bit by bit, not a whole row of tiles at a time)

    // cavern (2x2 tiles) at the region's start position; v39: some levels have several ("defendPoints"), and losing one loses the level
    const ct = (G.cavern && G.cavern.tiles) || 2, D0 = R.defend || {};
    this.caverns = (R.defendPoints || [{ at: R.start || [0, 0] }]).map((q, n) => {
      const st = q.at, ci = clamp(Math.round(((st[0] + 1) / 2) * N - ct / 2), 1, N - ct - 1), cj = clamp(Math.round(((st[1] + 1) / 2) * N - ct / 2), 1, N - ct - 1);
      if (!R.village) for (let i = ci; i < ci + ct; i++) for (let j = cj; j < cj + ct; j++) this.cells[j * N + i] = CAVERN;
      const cx = -this.half + (ci + ct / 2) * T, cz = -this.half + (cj + ct / 2) * T;
      return { n, name: q.name || D0.name || $x('Cavern'), model: q.model || D0.model || (G.cavern && G.cavern.model) || 'cavern', x: cx, z: cz, ci, cj, n2: ct, half: (ct * T) / 2, hp: 1, maxHp: 1, lastHit: -99,
        // the entrance faces the middle of the map (or +X when the cavern is in the middle)
        face: q.face !== undefined ? (q.face * Math.PI) / 180 : Math.hypot(cx, cz) < T * 2 ? 0 : Math.round(Math.atan2(-cz, -cx) / (Math.PI / 2)) * (Math.PI / 2) };
    });
    this.cavern = this.caverns[0]; // (the first one: where everybody starts, unless the region has a "heroStart")

    this.raisePlateau(rand); // v47: high ground (heights.js)
    // gates on the map edge
    this.gates = [];
    for (const [id, p] of Object.entries(R.gates || {})) {
      if (!Array.isArray(p)) { // v47: one that stands inside the field: { "at": [x, z] (fractions of the field) }; it looks at the defended spot
        const gi = this.tileOf(p.at[0] * this.half), gj = this.tileOf(p.at[1] * this.half), x = this.tx(gi), z = this.tx(gj), dx = this.cavern.x - x, dz = this.cavern.z - z, dir = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz) || 1];
        this.gates.push({ id, i: gi, j: gj, x, z, dir, sx: x, sz: z, active: false, within: true });
        for (let i = gi - 1; i <= gi + 1; i++) for (let j = gj - 1; j <= gj + 1; j++) if (this.inGrid(i, j) && this.cells[j * N + i] === FREE) this.cells[j * N + i] = KEEP;
        continue;
      }
      if (this.rim) { // v39: on the outline, wherever the direction from the middle meets it; the way in points at the middle
        const a = Math.atan2(p[1], p[0]), c = Math.cos(a), q = Math.sin(a); let r = this.rimHit(a) - T * 0.5; const wet = (this.shoreZ && this.seaAt(c * r, q * r) > -T * 2) || (R.shape.form && !this.shoreZ); // (straight in from the side it is on)
        while (r > 4 && this.outBy(this.tx(this.tileOf(c * r)), this.tx(this.tileOf(q * r))) > -0.5) r -= 0.4;
        const gi = this.tileOf(c * r), gj = this.tileOf(q * r), x = this.tx(gi), z = this.tx(gj), E = wet && this.rim[this.rimAt(c, q)], dir = wet ? [-E.nx, -E.nz] : [-c, -q], g = { id, i: gi, j: gj, x, z, dir, sx: x - dir[0] * T * 1.6, sz: z - dir[1] * T * 1.6, active: false }; this.gates.push(g);
        for (let i = gi - 2; i <= gi + 2; i++) for (let j = gj - 2; j <= gj + 2; j++) if (this.inGrid(i, j) && this.cells[j * N + i] === FREE && Math.hypot(this.tx(i) - x - dir[0] * T * 0.5, this.tx(j) - z - dir[1] * T * 0.5) < T * 1.5) this.cells[j * N + i] = KEEP;
        continue;
      }
      const nx = clamp(p[0], -1, 1), nz = clamp(p[1], -1, 1);
      let gi, gj, dir;
      if (Math.abs(nx) >= Math.abs(nz)) { gi = nx > 0 ? N - 1 : 0; gj = clamp(Math.round(((nz + 1) / 2) * (N - 1)), 1, N - 2); dir = [nx > 0 ? -1 : 1, 0]; }
      else { gj = nz > 0 ? N - 1 : 0; gi = clamp(Math.round(((nx + 1) / 2) * (N - 1)), 1, N - 2); dir = [0, nz > 0 ? -1 : 1]; }
      const x = this.tx(gi), z = this.tx(gj);
      this.gates.push({ id, i: gi, j: gj, x, z, dir, sx: x - dir[0] * T * 1.6, sz: z - dir[1] * T * 1.6, active: false });
      // keep the mouth and two tiles inward walkable and unbuildable
      for (let k = 0; k < 2; k++) {
        const a = gi + dir[0] * k, b = gj + dir[1] * k;
        for (const [oi, oj] of [[0, 0], [dir[1], dir[0]], [-dir[1], -dir[0]]]) { const ii = a + oi, jj = b + oj; if (this.inGrid(ii, jj) && this.cells[jj * N + ii] === FREE) this.cells[jj * N + ii] = KEEP; }
      }
    }

    this.terrainFeatures(rand); this.digRiver(rand); this.placeTomb();


    // props: see scenery.js
    this.props = []; this.buildWalls(); this.buildCart(); this.buildSpires(); this.buildCannons(); // (v70: walls and gates of the Black Citadel; v72: its watchtowers)
    if (!R.village) { this.keepLanes(true); this.placeProps(rand); this.keepLanes(false); } // (in the village: once the houses stand)
    // the village (v13): buildings at fixed spots block the tiles they stand on; some are stations you walk up to
    this.stations = [];
    for (const pl0 of this.expandPlaced(R)) {
      const pl = { ...pl0 }; if (this.night && pl.night) pl.model = pl.night; // v53: a house with a light in its windows, or with none
      // v19: "footprint": [w, d] in tiles: the object sits squarely on exactly those tiles (and its model is scaled to fill them)
      if (pl.footprint && pl.blocks !== false) {
        const [fw, fd] = pl.footprint, snap = (v, n) => (n % 2 ? this.tx(this.tileOf(v)) : -this.half + Math.round((v + this.half) / T) * T);
        pl.x = snap(pl.x, fw); pl.z = snap(pl.z, fd);
        const i0 = Math.round((pl.x + this.half) / T - fw / 2), j0 = Math.round((pl.z + this.half) / T - fd / 2), took = [];
        for (let i = i0; i < i0 + fw; i++) for (let j = j0; j < j0 + fd; j++) if (this.inGrid(i, j) && this.cells[j * N + i] === FREE) { this.cells[j * N + i] = ROCK; took.push(j * N + i); }
        if (!this.gatesReachCavern()) for (const k of took) this.cells[k] = FREE;
        this.props.push({ model: pl.model, x: pl.x, z: pl.z, rot: pl.rot || 0, scale: pl.scale || 1, jitter: 0 });
        if (!pl.station) continue;
      } else this.props.push({ model: pl.model, x: pl.x, z: pl.z, rot: pl.rot || 0, scale: pl.scale || 1, jitter: 0 });
      if (pl.blocks !== false && !pl.footprint) {
        const rr = pl.radius || 0.5;
        for (let i = this.tileOf(pl.x - rr); i <= this.tileOf(pl.x + rr); i++) for (let j = this.tileOf(pl.z - rr); j <= this.tileOf(pl.z + rr); j++) {
          if (!this.inGrid(i, j)) continue;
          const dx = Math.max(0, Math.abs(this.tx(i) - pl.x) - T / 2), dz = Math.max(0, Math.abs(this.tx(j) - pl.z) - T / 2);
          if (Math.hypot(dx, dz) < rr * 0.75 && this.cells[j * N + i] === FREE) this.cells[j * N + i] = ROCK;
        }
      }
      if (pl.station) {
        const st = { id: pl.station, name: pl.stationName || pl.station, icon: pl.icon || '', x: pl.x, z: pl.z, r: pl.stationRadius || 3 };
        // a big building can also be used from a spot in front of its door, whatever stands around it (v16)
        if (pl.stationFront) { const a = (pl.rot || 0) * Math.PI / 180; st.fx = pl.x + Math.cos(a) * pl.stationFront; st.fz = pl.z + Math.sin(a) * pl.stationFront; st.fr = pl.stationFrontRadius || 3; }
        this.stations.push(st);
      }
    }
    if (R.village) this.placeProps(rand); else this.placeBorder(rand);
    if (this.bridge) this.props.push({ model: (R.river.bridge || {}).model || 'stone_bridge', x: this.bridge.x, z: this.bridge.z, rot: 0, scale: 1, jitter: 0 });
    // a wall running through the defended gate (the village palisade) closes right up to it: no way round the sides (v17)
    if ((R.rows || []).some((r) => r.atDefendZ && r.blocks)) {
      const c = this.cavern;
      for (let j = c.cj; j < c.cj + c.n2; j++) for (const i of [c.ci - 1, c.ci + c.n2]) if (this.inGrid(i, j) && this.cells[j * N + i] === FREE) this.cells[j * N + i] = ROCK;
    }
    if (this.night) { this.lightPaths(rand); this.mapLamps(); }
    this.firstDoors(); this.flowDirty = true;
    if (!R.village) this.computeFlow();
  }

  /** "placed" props with "rel": true use field fractions (-1..1 is the field, 1.2 is just outside) so they follow the
   *  map size; "rows" lay a model at a fixed step along a line (palisades, fences). v16. */
  expandPlaced(R) {
    const h = this.half, out = [];
    const abs = (pl) => (pl.rel ? { ...pl, x: pl.x * h + (pl.dx || 0), z: pl.z * h + (pl.dz || 0) } : pl);
    for (const pl of R.placed || []) out.push(abs(pl));
    for (const row of R.rows || []) {
      const a = row.rel ? [row.from[0] * h, row.from[1] * h] : row.from, b = row.rel ? [row.to[0] * h, row.to[1] * h] : row.to;
      if (row.atDefendZ) { a[1] = this.cavern.z; b[1] = this.cavern.z; } // a wall running through the defended gate
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), step = row.step || 2, n = Math.max(1, Math.round(len / step));
      const rot = row.rot !== undefined ? row.rot : (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      for (let k = 0; k <= n; k++) {
        const u = k / n, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
        if (row.skipNearDefend && Math.hypot(x - this.cavern.x, z - this.cavern.z) < this.cavern.half + 0.35) continue;
        out.push({ model: row.model, x, z, rot, scale: row.scale, radius: row.radius || step * 0.6, blocks: row.blocks });
      }
    }
    return out;
  }

  /** v16 terrain: a sheer drop along one side (VOID cells), pools of water (WATER cells). Nothing cuts the gates off. */
  terrainFeatures(rand) {
    const R = this.region, N = this.N;
    const D = R.drop;
    if (D) {
      // the ledge edge: a wavy line at "at" (field fraction from the middle) on side n/s/e/w; past it there is no ground
      const sgn = D.side === 's' || D.side === 'e' ? 1 : -1, alongZ = D.side === 'e' || D.side === 'w';
      const ph = rand() * 10;
      this.dropEdge = (u) => (D.at + (D.wander || 0) * Math.sin(u / (D.wavelength || 30) * Math.PI * 2 + ph) + (D.wander || 0) * 0.4 * Math.sin(u / ((D.wavelength || 30) * 0.43) + ph * 2)) * this.half;
      this.dropSide = { sgn, alongZ };
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x = this.tx(i), z = this.tx(j), u = alongZ ? z : x, v = (alongZ ? x : z) * sgn;
        if (v > this.dropEdge(u) && this.cells[j * N + i] === FREE) this.cells[j * N + i] = VOID;
      }
    }
    const P = R.pools;
    if (P) {
      const c = this.cavern, n = P.count ? P.count[0] + Math.floor(rand() * (P.count[1] - P.count[0] + 1)) : 3;
      let made = 0;
      for (let tries = 0; made < n && tries < n * 30; tries++) {
        const x = (rand() * 2 - 1) * this.half * 0.85, z = (rand() * 2 - 1) * this.half * 0.85;
        const r = (P.size ? P.size[0] + rand() * (P.size[1] - P.size[0]) : 3);
        if (Math.hypot(x - c.x, z - c.z) < r + (P.clear || 9)) continue;
        if (this.gates.some((g) => Math.hypot(g.x - x, g.z - z) < r + 8)) continue;
        // a blobby pool: tiles inside a wobbly circle
        const wob = [rand(), rand(), rand()], tiles = [];
        for (let i = this.tileOf(x - r * 1.4); i <= this.tileOf(x + r * 1.4); i++) for (let j = this.tileOf(z - r * 1.4); j <= this.tileOf(z + r * 1.4); j++) {
          if (!this.inGrid(i, j) || this.cells[j * N + i] !== FREE) continue;
          const dx = this.tx(i) - x, dz = this.tx(j) - z, a = Math.atan2(dz, dx);
          const rr = r * (1 + 0.22 * Math.sin(a * 2 + wob[0] * 6) + 0.14 * Math.sin(a * 3 + wob[1] * 6));
          if (Math.hypot(dx, dz) < rr) tiles.push(j * N + i);
        }
        for (const k of tiles) this.cells[k] = WATER;
        if (!this.gatesReachCavern()) { for (const k of tiles) this.cells[k] = FREE; continue; }
        made++;
      }
    }
  }

  /** Is this spot water (for the drawing and the minimap)? */
  isWater(i, j) { return this.cellAt(i, j) === WATER; }
  isVoid(i, j) { return this.cellAt(i, j) === VOID; }

  /** v72: the walkpaths in metres: "rel": true = fractions of half the field, "camp" = the defended spot. */
  ways() {
    const h = this.half, c = this.cavern; return (this.region.paths || []).map((p) => (p.rel ? { ...p, points: p.points.map((q) => (q === 'camp' ? [c.x, c.z] : [q[0] * h, q[1] * h])) } : p));
  }

  /** v23: how far a spot is from the edge of the nearest walkpath (region "paths": [{ points: [[x, z], ...], width }, { x, z, r }]); below 0: on it. */
  pathDist(x, z, paved) { // paved: only those with flagstones (v53: "dirt": true has none)
    let d = 99;
    for (const p of this.wayList || (this.wayList = this.ways())) {
      if (paved && p.dirt) continue;
      if (p.r) { d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r); continue; }
      for (let i = 1; i < p.points.length; i++) {
        const [ax, az] = p.points[i - 1], dx = p.points[i][0] - ax, dz = p.points[i][1] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        d = Math.min(d, Math.hypot(ax + dx * u - x, az + dz * u - z) - (p.width || 2) / 2);
      }
    }
    return d;
  }

  tx(i) { return -this.half + (i + 0.5) * this.tile; }
  tileOf(x) { return Math.floor((x + this.half) / this.tile); }
  inGrid(i, j) { return i >= 0 && j >= 0 && i < this.N && j < this.N; }
  cellAt(i, j) { return this.inGrid(i, j) ? this.cells[j * this.N + i] : -1; }
  solid(i, j) { const c = this.cellAt(i, j); return BLOCKS(c) || c === CAVERN || c === TOWER; }

  gatesReachCavern() {
    const N = this.N, seen = new Uint8Array(N * N), q = [];
    const { ci, cj, n2: n } = this.cavern;
    for (let i = ci - 1; i <= ci + n; i++) for (let j = cj - 1; j <= cj + n; j++) {
      if (!this.inGrid(i, j)) continue; const k = j * N + i;
      if (!BLOCKS(this.cells[k]) && this.cells[k] !== CAVERN) { seen[k] = 1; q.push(k); }
    }
    for (let h = 0; h < q.length; h++) {
      const k = q[h], i = k % N, j = (k / N) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj; if (!this.inGrid(a, b)) continue; const kk = b * N + a;
        if (seen[kk] || BLOCKS(this.cells[kk]) || this.cells[kk] === CAVERN) continue;
        seen[kk] = 1; q.push(kk);
      }
    }
    for (let c = 1; c < this.caverns.length; c++) { const C = this.caverns[c]; let ok = false; for (let i = C.ci - 1; i <= C.ci + n && !ok; i++) for (let j = C.cj - 1; j <= C.cj + n && !ok; j++) if (this.inGrid(i, j) && seen[j * N + i]) ok = true; if (!ok) return false; } // (v39: every defended point)
    return this.gates.every((g) => g.locked || seen[g.j * N + g.i]);
  }

  /** Distance field (Dijkstra) towards goal tiles. Towers can be walked "through" at a high price: monsters break them. */
  /** towerCost(k): extra cost of walking 'through' the tower on tile k (the time to break it, in tiles), or null: towers count as floor. */
  field(goals, towerCost, wide = 0) { // wide (v70): the radius of a big body: roads too narrow for it cost more
    const room = wide ? this.room : null, tight = (this.G.pathing && this.G.pathing.tight) || 4;
    const N = this.N, NN = N * N, cells = this.cells, dist = new Float32Array(NN).fill(1e9);
    // a binary heap in two flat arrays (no small arrays made per step: the paths are worked out often)
    const cap = NN * 8 + 16;
    if (!this._hc || this._hc.length < cap) { this._hc = new Float32Array(cap); this._hk = new Int32Array(cap); }
    const hc = this._hc, hk = this._hk;
    let n = 0;
    const push = (c, k) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (hc[p] <= c) break; hc[i] = hc[p]; hk[i] = hk[p]; i = p; } hc[i] = c; hk[i] = k; };
    const tcost = new Float32Array(NN); // the break cost of each tower tile, worked out once
    if (towerCost) for (const t of this.towers.values()) { const k = t.j * N + t.i; tcost[k] = towerCost(k); }
    for (const k of goals) { dist[k] = 0; push(0, k); }
    const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1], DW = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414];
    while (n > 0) {
      const c = hc[0], k = hk[0];
      // pop
      n--;
      if (n > 0) {
        const lc = hc[n], lk = hk[n];
        let i = 0;
        for (;;) { const l = i * 2 + 1, r = l + 1; let m = i, mc = lc; if (l < n && hc[l] < mc) { m = l; mc = hc[l]; } if (r < n && hc[r] < mc) m = r; if (m === i) break; hc[i] = hc[m]; hk[i] = hk[m]; i = m; }
        hc[i] = lc; hk[i] = lk;
      }
      if (c > dist[k]) continue;
      const i = k % N, j = (k / N) | 0;
      for (let d = 0; d < 8; d++) {
        const di = DI[d], dj = DJ[d], a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const kk = b * N + a, cell = cells[kk];
        if (BLOCKS(cell) || cell === CAVERN) continue;
        if (di && dj) { const s1 = cells[j * N + a], s2 = cells[b * N + i]; if (BLOCKS(s1) || BLOCKS(s2) || (towerCost && (s1 === TOWER || s2 === TOWER))) continue; } // no corner cutting
        const nc = c + DW[d] * ((cell === TOWER ? (towerCost ? 1 + tcost[kk] : 1) : 1) + (room && room[kk] < wide ? (wide - room[kk]) * tight : 0));
        if (nc < dist[kk]) { dist[kk] = nc; if (n < cap) push(nc, kk); }
      }
    }
    return dist;
  }

  computeFlow() {
    const N = this.N, goals = [];
    for (const { ci, cj, n2: n } of this.caverns) for (let i = ci; i < ci + n; i++) for (let j = cj; j < cj + n; j++) goals.push(j * N + i); // the cavern itself: walls around it cost their break time
    this.goals = goals;
    this.flowCavern = this.field(goals, this.breakCost(false));
    this.flowHeavy = this.field(goals, this.breakCost(true));
    this.flowDirect = this.field(goals, null); // ranged monsters: straight at the cavern, walls or not
    this.flowDirty = false; this.measureRoom(); this.flowWide = null;
    this.heroGen++;
  }

  /** v70: how much room a body has in the middle of every tile: metres to the nearest thing that stands in the way (at most 3). */
  measureRoom() {
    const N = this.N, T = this.tile, R = this.room && this.room.length === N * N ? this.room : (this.room = new Float32Array(N * N));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let r = T * 1.5; if (this.solid(i - 1, j) || this.solid(i + 1, j) || this.solid(i, j - 1) || this.solid(i, j + 1) || !i || !j || i === N - 1 || j === N - 1) r = T * 0.5;
      else if (this.solid(i - 1, j - 1) || this.solid(i + 1, j - 1) || this.solid(i - 1, j + 1) || this.solid(i + 1, j + 1)) r = T * 0.7071;
      R[j * N + i] = r;
    }
  }
  /** The way for a body wider than one tile. */
  wideFlow(e) { return this.flowWide || (this.flowWide = this.field(this.goals, this.breakCost(e.heavy), Math.max(1.3, e.r))); }
  /** How wide a monster is against rocks and walls: a big one pulls its elbows in where the way is narrow. In a fight it keeps its full size. */
  bodyR(e) {
    const r = e.r || 0.4, T = this.tile; if (r <= T * 0.45 || !this.room) return r; const N = this.N, i = this.tileOf(e.x), j = this.tileOf(e.z); let m = r;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) if (this.inGrid(a, b) && !this.solid(a, b)) { const q = this.room[b * N + a] * 0.94; if (q < m) m = q; }
    return Math.max(T * 0.45, m);
  }
  /** Can it walk straight there? (asked four times a second at most) */
  openWay(e, x, z) { if (!(e.openT > this.t) || e.openX !== this.tileOf(x) * 4096 + this.tileOf(z)) { e.openT = this.t + 0.25; e.openX = this.tileOf(x) * 4096 + this.tileOf(z); e.open = this.lineClear(e.x, e.z, x, z, Math.min(e.r, this.tile * 0.42)); } return e.open; }
  /** The way to a mercenary or a summoned one, for monsters with something in between. */
  minionField(m) {
    const N = this.N, k = clamp(this.tileOf(m.z), 0, N - 1) * N + clamp(this.tileOf(m.x), 0, N - 1);
    if (!m.flow || (m.flowAt !== k && this.t >= m.flowUntil) || m.flowGen !== this.heroGen) { m.flow = this.field([k], this.breakCost(false)); m.flowAt = k; m.flowUntil = this.t + ((this.G.pathing && this.G.pathing.interval) || 1); m.flowGen = this.heroGen; }
    return m.flow;
  }

  set heroFieldDirty(v) { if (v) this.heroGen++; }

  /** How long breaking the tower on a tile takes, as tiles of walking: monsters go round when that is quicker. */
  breakCost(heavy) {
    const P = this.G.pathing || {}, w = Math.max(1, this.wave || 1);
    const dps = (heavy ? P.heavyBreakDps || 40 : P.breakDps || 12) * this.waveMult(this.G.waves && this.G.waves.damage, w);
    const sp = P.speed || 2.4, T = this.tile;
    return (k) => { const t = this.towers.get(this.towerAt[k]); return t ? ((t.hp / dps) * sp) / T : 0; };
  }

  /** The way to one hero (monsters chasing them), worked out again at most once a second. */
  heroField(P) {
    const h = P.hero, i = clamp(this.tileOf(h.x), 0, this.N - 1), j = clamp(this.tileOf(h.z), 0, this.N - 1);
    if (P.flow && (P.flowAt === j * this.N + i || this.t < P.flowUntil) && P.gen === this.heroGen) return P.flow;
    P.flow = this.field([j * this.N + i], this.breakCost(false));
    P.flowUntil = this.t + ((this.G.pathing && this.G.pathing.interval) || 1);
    P.flowAt = j * this.N + i;
    P.gen = this.heroGen;
    return P.flow;
  }

  /* =============================================================== run setup */

  initRun() {
    const G = this.G;
    const HS = this.region.heroStart, c = HS ? { x: HS[0] * this.half, z: HS[1] * this.half, face: 0, half: 0 } : this.cavern, off = c.half + 1.2;
    let n = 0;
    for (const P of this.players.values()) {
      this.fitHero(P); const st = P.stats; // js/gear.js (v57: and again when gear is changed on the way)
      P.auraFx = {};
      const a = c.face + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.55; // side by side in front of the cavern
      P.hero = {
        pid: P.pid, x: c.x + Math.cos(a) * off, z: c.z + Math.sin(a) * off, face: c.face, r: 0.4,
        hp: st.maxHp, maxHp: st.maxHp, mana: st.maxMana || 0, auraOn: false, aura: null, maxMana: st.maxMana || 0, flask: { hp: Math.round(st.hpFlask * (st.flaskSize || 1)), mana: Math.round(st.manaFlask * (st.flaskSize || 1)) }, potCd: 0, shield: 0, shieldUntil: 0, resistUntil: 0, pbuff: null, level: 1, xp: 0, dead: false, respawn: 0,
        cd: {}, act: null, dashT: 0, dashVx: 0, dashVz: 0, invuln: 1.5, lastHurt: -9, moveX: 0, moveZ: 0, moving: false, aim: null,
      };
      P.hero.backFree = (this.bonusOf(P).noPenalty || []).includes(P.onBack); // v44: a Warrior's shield
      if (P.auraId && P.profile.auraOn !== false) this.setAura(P, true, true);
      P.run = { gold: Math.round(st.startGold * (this.region.startGold || 1)), gold0: Math.round(st.startGold * (this.region.startGold || 1)), stones: 0, gems: {}, kills: 0, wave: 0, bossesKilled: 0, earnedGold: 0, startTime: 0 };
      n++;
    }
    const host = this.players.get(this.hostPid);
    for (const q of this.caverns) q.maxHp = q.hp = Math.round(host.stats.cavernHp * (this.region.defendShare || 1) * (1 + ((G.coop && G.coop.cavernPerPlayer) || 0) * (this.players.size - 1)));
    this.kills = 0; this.wave = 0;
    this.waveState = { phase: 'break', timer: (G.waves && G.waves.firstDelay) || 25, queue: [], elapsed: 0, next: null };
    this.pickNightGuest(); // v39
    this.waveState.next = this.planWave(1);
    this.markGates(this.waveState.next);
    this.caches = [];
    if (!this.remote && !this.village) this.spawnCaches(((G.caches && G.caches.atStart) || 0));
  }

  /* =============================================================== treasure caches (a reason to roam the big maps) */

  /** Scatter caches on open, reachable tiles away from the cavern, the gates and each other. */
  spawnCaches(n) {
    const C = this.G.caches;
    if (!C || !n) return;
    const N = this.N, T = this.tile, minD = C.minFromCavern || 14, max = C.max || 4;
    const reach = this.heroReach(); // v17: only where a hero can walk (never behind the village palisade)
    for (let k = 0; k < n && this.caches.length < max; k++) {
      for (let tries = 0; tries < 60; tries++) {
        const i = 1 + Math.floor(Math.random() * (N - 2)), j = 1 + Math.floor(Math.random() * (N - 2)), kk = j * N + i;
        if (this.cells[kk] !== FREE || !reach[kk] || !(this.flowDirect[kk] < 1e8)) continue;
        const x = this.tx(i), z = this.tx(j);
        if (this.caverns.some((c) => Math.hypot(x - c.x, z - c.z) < minD)) continue;
        if (this.gates.some((g) => Math.hypot(g.x - x, g.z - z) < T * 5)) continue;
        if (this.caches.some((q) => Math.hypot(q.x - x, q.z - z) < minD * 0.8)) continue;
        if (this.heroes().some((h) => Math.hypot(h.x - x, h.z - z) < 6)) continue;
        const q = { id: this.nextId++, x, z, born: this.t };
        // a tiny chance the cache holds a gem: it shines, and monsters go for it
        if (Math.random() < (C.gemChance === undefined ? 0.06 : C.gemChance)) q.gem = this.pickGem();
        this.caches.push(q);
        this.emit({ k: 'cacheSpawn', id: q.id, x, z, gem: q.gem || null });
        break;
      }
    }
  }

  /** v68: where a fallen hero stands up again: somewhere round the cavern, on free ground on the side the gates (and the monsters) are on, never behind a fence. */
  backSpot() {
    const N = this.N, c = this.cavern, seen = new Uint8Array(N * N), q = this.gates.filter((g) => !g.locked).map((g) => g.j * N + g.i), ok = []; for (const k of q) seen[k] = 1;
    for (let n = 0; n < q.length; n++) { const i = q[n] % N, j = (q[n] / N) | 0; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const k = b * N + a; if (this.inGrid(a, b) && !seen[k] && (!this.solid(a, b) || this.cells[k] === TOWER)) { seen[k] = 1; q.push(k); } } } // (towers can be built all round: they do not count)
    const at = (a, d) => [c.x + Math.cos(a) * d, c.z + Math.sin(a) * d], a0 = Math.random() * TAU;
    for (let d = c.half + 1.2; !ok.length && d < c.half + 8; d += 1) for (let i = 0; i < 24; i++) { const p = at(a0 + (i / 24) * TAU, d), s = this.tileOf(p[0]), t = this.tileOf(p[1]); if (this.inGrid(s, t) && seen[t * N + s] && !this.solid(s, t)) ok.push(p); }
    return ok.length ? ok[(Math.random() * ok.length) | 0] : at(c.face || 0, c.half + 1.2);
  }

  /** Tiles a hero can walk to from where the heroes are (or from in front of the defended spot): 1 = reachable. */
  heroReach() {
    const N = this.N, out = new Uint8Array(N * N), q = [];
    const seed = (x, z) => { const i = this.tileOf(x), j = this.tileOf(z); if (this.inGrid(i, j) && !this.solid(i, j) && !out[j * N + i]) { out[j * N + i] = 1; q.push(j * N + i); } };
    for (const h of this.heroes()) seed(h.x, h.z);
    if (!q.length) { const c = this.cavern, f = c.face || 0; for (let d = 1; d < 6 && !q.length; d++) seed(c.x + Math.cos(f) * (c.half + d), c.z + Math.sin(f) * (c.half + d)); }
    while (q.length) {
      const k = q.pop(), i = k % N, j = (k - i) / N;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const a = i + di, b = j + dj;
        if (!this.inGrid(a, b) || out[b * N + a] || this.solid(a, b)) continue;
        if (di && dj && (this.solid(i + di, j) || this.solid(i, j + dj))) continue;
        out[b * N + a] = 1; q.push(b * N + a);
      }
    }
    return out;
  }

  /** A hero who walks up to a cache opens it: the loot is theirs (in co-op only they see it). */
  updateCaches() {
    const C = this.G.caches;
    if (!C || !this.caches.length) return;
    const rr = C.radius || 1.4;
    for (let n = this.caches.length - 1; n >= 0; n--) {
      const q = this.caches[n];
      for (const P of this.players.values()) {
        const h = P.hero;
        if (h.dead || Math.hypot(h.x - q.x, h.z - q.z) > rr + h.r) continue;
        this.caches.splice(n, 1);
        this.openCache(P, q);
        break;
      }
    }
  }

  openCache(P, q) {
    const C = this.G.caches || {}, Dif = this.G.difficulty || {}, rew = 1 + (Dif.rewards || 0) * (this.difficulty - 1), w = Math.max(1, this.wave);
    const st = P.stats, gold = Math.round(((C.gold && C.gold.base) || 20) + ((C.gold && C.gold.perWave) || 5) * w) * rew * (st.goldFind || 1);
    // a few piles so it bursts open
    const piles = 4;
    for (let i = 0; i < piles; i++) this.drops.push({ id: this.nextId++, owner: P.pid, mat: 'gold', amount: Math.max(1, Math.round(gold / piles)), x: q.x, z: q.z, vx: Math.cos((i / piles) * TAU) * 2.2, vz: Math.sin((i / piles) * TAU) * 2.2, age: 0, fly: false });
    const S = C.stones || {};
    if (Math.random() < (S.chance || 0) * (st.stoneFind || 1)) for (let i = 0, k = rndInt((S.amount || [1, 1])[0], (S.amount || [1, 1])[1]); i < k; i++) this.addDrop('energy_stone', 1, q.x, q.z, P.pid);
    if (q.gem) for (const Q of this.players.values()) this.addDrop(q.gem, 1, q.x, q.z, Q.pid); // a gem cache: every player gets the gem
    if (C.xp) this.heroGainXp(Math.round(C.xp * w));
    this.emit({ k: 'cacheOpen', id: q.id, pid: P.pid, x: q.x, z: q.z, v: Math.round(gold), gem: q.gem || null });
  }

  /** A player leaves a co-op game: their hero goes, their towers stay (anyone may now look after them). */
  removePlayer(pid) {
    const P = this.players.get(pid);
    if (!P || pid === this.hostPid) return;
    this.players.delete(pid);
    this.drops = this.drops.filter((d) => d.owner !== pid);
    for (const e of this.enemies.values()) if (e.target && e.target.pid === pid) { e.target = null; e.chasing = false; }
    this.emit({ k: 'leave', pid, name: P.name });
  }

  /* =============================================================== waves */

  waveMult(block, w) { return block ? (1 + (block.perWave || 0) * (w - 1)) * Math.pow(block.growth || 1, w - 1) : 1; }

  planWave(w) {
    if (this.cart) this.cartPlan(w); // v73
    const R = this.region, W = this.G.waves || {};
    const pats = (R.patterns || []).filter((p) => (p.minWave || 0) <= w);
    const pat = pats.length ? pickWeighted(pats, (p) => p.weight || 1) : { name: $x('All gates'), sets: [this.gates.map((g) => g.id)] };
    let set = pat.mode === 'cycle' ? pat.sets[(w - 1) % pat.sets.length] : pat.sets[Math.floor(Math.random() * pat.sets.length)];
    set = set.slice();
    if (pat.pick) { for (let i = set.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; } set = set.slice(0, pat.pick); }
    const BG = R.bossGate && this.gates.find((g) => g.id === R.bossGate && !g.dead && !g.locked); // v47: only bosses come out of this one
    let gates = this.gates.filter((g) => set.includes(g.id) && !g.dead && !g.locked);
    if (!gates.length) gates.push(...this.liveGates()); if (BG && gates.length > 1) gates = gates.filter((g) => g !== BG); // (v35: a destroyed portal lets nothing through)
    // the monsters: spend a budget that grows every wave
    const B = W.budget || { base: 10, perWave: 3, growth: 1.05 };
    let budget = (B.base + B.perWave * (w - 1)) * Math.pow(B.growth || 1, w - 1);
    const RT = R.waveTuning || {}; // v16: per mission (the Den: more monsters, faster, the boss alone)
    budget = Math.ceil(budget * (RT.budget || 1) * this.crowdFull() * (this.budgetMult || 1) * (this.mods ? this.mods.count : 1)); // co-op: +50% monsters per extra player (rounded up)
    const pool = [...(R.monsters || []), ...(this.nightGuest ? [this.nightGuest] : [])].filter((m) => this.data.monsters[m.type] && this.stoneLets(m.type) && (m.minWave || this.data.monsters[m.type].minWave || 0) <= w);
    const list = [];
    let guard = 0;
    while (budget > 0 && pool.length && guard++ < 400) {
      const pick = pickWeighted(pool, (m) => m.weight || 1);
      const def = this.data.monsters[pick.type];
      list.push({ type: pick.type });
      budget -= def.cost || 1;
    }
    if (this.stoneFx.bandits) for (const b of this.stoneBandits(list.length, w)) list.splice(Math.floor(Math.random() * (list.length + 1)), 0, b); // v70
    const isBoss = W.bossEvery && w % W.bossEvery === 0;
    if (isBoss && (R.bosses || []).length) {
      if (RT.bossAlone) list.length = 0; // the boss comes on its own (and is stronger for it)
      const nb = w >= W.bossEvery * 3 ? 2 : 1;
      for (let i = 0; i < nb; i++) list.push({ type: R.bosses[Math.floor(Math.random() * R.bosses.length)], boss: true, hpMult: RT.bossHp || 1, dmgMult: RT.bossDamage || 1 });
    }
    const ec = W.eliteChance || { base: 0, perWave: 0, max: 0 };
    const eliteP = Math.min(ec.max || 0, (ec.base || 0) + (ec.perWave || 0) * (w - 1));
    const dur = (W.spawnDuration || 12) * (RT.spawn || 1);
    const q = list.map((e, i) => ({ ...e, elite: !e.boss && Math.random() < eliteP, gate: e.boss && BG ? BG : gates[i % gates.length], at: e.boss ? dur * 0.5 : (i / Math.max(1, list.length)) * dur + rnd(-0.3, 0.3) }));
    // enchanted monsters: (difficulty + wave) % per wave; over 100% = that many for sure plus a chance of one more
    const En = this.G.enchanted;
    let ench = 0;
    if (En) {
      const p = (En.perDifficulty === undefined ? 0.01 : En.perDifficulty) * this.difficulty + (En.perWave === undefined ? 0.01 : En.perWave) * w;
      const n = this.rollCount(p * (this.night ? this.G.night.enchanted || 2 : 1)); // v35: twice as many at night
      const cands = q.filter((e) => !e.boss);
      for (let k = 0; k < n && cands.length; k++) { const c = cands.splice(Math.floor(Math.random() * cands.length), 1)[0]; c.ench = this.pickElement(); ench++; }
    }
    // extra enchanted monsters picked on the mission screen: on top of the wave
    const normal = pool.length ? pool : [];
    for (const [t, c] of Object.entries(this.extraEnch || {})) for (let k = 0; k < c && normal.length; k++) {
      const pick = pickWeighted(normal, (m) => m.weight || 1);
      if (RT.bossAlone && isBoss) break;
      q.push({ type: pick.type, ench: t, gate: gates[Math.floor(Math.random() * gates.length)], at: rnd(0.2, 0.9) * dur });
      ench++;
    }
    const XB = this.stoneBoss(w); if (XB) q.push({ ...XB, gate: gates[Math.floor(Math.random() * gates.length)], at: dur * 0.75 }); // v64: Challenger's Stone
    q.sort((a, b) => a.at - b.at);
    if (BG && q.some((e) => e.gate === BG) && !gates.includes(BG)) gates.push(BG);
    return { wave: w, pattern: pat.name, gates: gates.map((g) => g.id), queue: q, boss: isBoss, ench, extra: !!XB };
  }

  /** A damage type for an enchanted monster, weighted by the region's gems (each gem belongs to one type). */
  pickElement() {
    const gems = this.region.gems || {}, M = this.data.materials;
    const opts = Object.keys(gems).filter((g) => M[g] && M[g].element && this.DT[M[g].element]);
    if (!opts.length) return TYPES[Math.floor(Math.random() * TYPES.length)];
    return M[pickWeighted(opts, (g) => gems[g])].element;
  }

  /** The wave reward: any gem, each as likely (the region's weights only decide which enchanted monsters show up). */
  pickGem() {
    const ids = Object.values(this.data.materials).filter((m) => m.kind === 'gem' && m.element).map((m) => m.id);
    return ids.length ? ids[Math.floor(Math.random() * ids.length)] : 'diamond';
  }

  markGates(plan) { for (const g of this.gates) g.active = !!plan && plan.gates.includes(g.id); }

  startWave() {
    const ws = this.waveState;
    const plan = ws.next || this.planWave(this.wave + 1);
    this.wave = plan.wave;
    for (const P of this.players.values()) P.run.wave = plan.wave;
    if (this.stoneFx.few < 1) this.thinQueue(plan.queue, 1 - this.stoneFx.few); // v80: Stone of the Few
    { const less = 1 - this.spireShare(); if (less > 0) this.thinQueue(plan.queue, less); } // v72: watchtowers that are down call nobody
    ws.phase = 'spawning'; ws.queue = plan.queue; ws.elapsed = 0; ws.cur = plan; ws.next = null;
    this.markGates(plan);
    this.emit({ k: 'wave', wave: plan.wave, pattern: plan.pattern, boss: plan.boss, gates: plan.gates, ...(plan.extra ? { extra: 1 } : {}) });
  }

  callEarlyBonus() { const W = this.G.waves || {}; return Math.round(this.waveState.timer * (W.callEarlyGoldPerSecond || 1) * (1 + 0.1 * this.wave)); }

  /** Skip the rest of the break for bonus gold (every player gets it). */
  callEarly() {
    const ws = this.waveState;
    if (ws.phase !== 'break' || this.over) return 0;
    const bonus = this.callEarlyBonus();
    for (const P of this.players.values()) {
      P.run.gold += bonus; P.run.earnedGold += bonus;
      if (bonus > 0) this.emit({ k: 'gold', pid: P.pid, x: P.hero.x, z: P.hero.z, v: bonus });
    }
    this.startWave();
    return bonus;
  }

  /** Waves whose every monster is defeated: hand out the gem reward. */
  checkWaveRewards() {
    const En = this.G.enchanted;
    if (!this.waveRewards || !this.waveRewards.length || !En || !En.waveReward) return;
    for (let i = this.waveRewards.length - 1; i >= 0; i--) {
      const w = this.waveRewards[i];
      let left = false;
      for (const e of this.enemies.values()) if (e.wave === w) { left = true; break; }
      if (left) continue;
      this.waveRewards.splice(i, 1);
      for (const P of this.players.values()) {
        const g = this.pickGem();
        P.run.gems[g] = (P.run.gems[g] || 0) + En.waveReward;
        this.emit({ k: 'waveGem', pid: P.pid, mat: g, v: En.waveReward, x: P.hero.x, z: P.hero.z, wave: w });
      }
    }
  }

  /** v47: "bossStream": { "every": 5, "count": [2, 3] }: as long as a boss lives, small packs keep coming out of the other portals. */
  streamMinions(dt, maxAlive) {
    const S = this.region.bossStream; let boss = false; for (const e of this.enemies.values()) if (e.boss && !e.extra) { boss = true; break; } if (!boss) { this.streamT = S.every || 5; return; }
    this.streamT = (this.streamT === undefined ? S.every || 5 : this.streamT) - dt; if (this.streamT > 0 || this.enemies.size >= maxAlive * 0.7) return; this.streamT = S.every || 5;
    const gates = this.liveGates().filter((g) => g.id !== this.region.bossGate), pool = (this.region.monsters || []).filter((m) => this.data.monsters[m.type] && (m.minWave || 0) <= this.wave); if (!gates.length || !pool.length) return;
    const g = gates[Math.floor(Math.random() * gates.length)], c = S.count || [2, 3], n = this.rollCount(rndInt(c[0], c[1]) * (this.budgetMult || 1) * this.spireCrowd()); for (let i = 0; i < n; i++) this.spawnEnemy({ type: pickWeighted(pool, (m) => m.weight || 1).type, gate: g });
  }

  updateWaves(dt) {
    this.checkWaveRewards();
    const ws = this.waveState, W = this.G.waves || {};
    if (this.region.bossStream && !this.clearing) this.streamMinions(dt, W.maxAlive || 70);
    if (ws.phase === 'break') {
      ws.timer -= dt;
      if (ws.timer <= 0) this.startWave();
      return;
    }
    ws.elapsed += dt;
    const maxAlive = W.maxAlive || 70;
    while (ws.queue.length && ws.queue[0].at <= ws.elapsed && this.enemies.size < maxAlive + (this.portalsOpen ? this.gates.length : 0) + this.spires.length + (this.cart ? this.doors.length : 0)) { const q = ws.queue.shift(); if (!this.sunk(q)) this.spawnEnemy(q); }
    if (!ws.queue.length) {
      // v67: every wave: every player gets one random gem, once all its monsters are defeated (each enchanted monster drops its own gem besides)
      if (ws.cur) (this.waveRewards = this.waveRewards || []).push(ws.cur.wave);
      ws.phase = 'break';
      ws.timer = (W.breakTime || 15) * (this.breakMult || 1); // co-op: 20% shorter breaks per extra player
      ws.next = this.planWave(this.wave + 1);
      this.markGates(ws.next);
      const C = this.G.caches; // every break a cache or two turns up somewhere on the map
      if (C && this.wave >= (C.fromWave || 1)) this.spawnCaches(rndInt((C.perBreak || [1, 1])[0], (C.perBreak || [1, 1])[1]));
      this.emit({ k: 'break', next: ws.next.wave, pattern: ws.next.pattern, gates: ws.next.gates, boss: ws.next.boss });
    }
  }

  /** Chance of a monster's blow on a tower being a critical hit (towers resist it with crit resistance). */
  monsterCrit(def, w, elite, boss) {
    const C = this.G.monsterCrit || {};
    if (def.critChance !== undefined) return def.critChance;
    return Math.min(C.max || 0.3, (C.chance || 0) + (C.perWave || 0) * (w - 1)) + (elite ? C.elite || 0 : 0) + (boss ? C.boss || 0 : 0);
  }

  spawnEnemy(q) {
    const def = this.data.monsters[q.type];
    if (!def) return;
    const W = this.G.waves || {}, Dif = this.G.difficulty || {}, w = this.wave, d = this.difficulty - 1;
    const el = q.elite ? (W.elite || {}) : null;
    const En = q.ench ? (this.G.enchanted || {}) : null, eh = En ? En.hp || 2.4 : 1, ed = En ? En.damage || 1.3 : 1, eg = En ? En.gold || 3 : 1, ex = En ? En.xp || 3 : 1, es = En ? En.scale || 1.15 : 1;
    const hpM = this.waveMult(W.hp, w) * (1 + (Dif.hp || 0) * d) * (el ? el.hp || 3 : 1) * (this.hpMult || 1) * eh * ((this.mods && this.mods.hp) || 1) * (q.hpMult || 1) * (this.night ? this.G.night.monsterHp || 1 : 1) * (def.portal ? 1 : this.stoneHp(q));
    const MD = this.mods || newRunMods();
    const dmgM = this.waveMult(W.damage, w) * (1 + (Dif.damage || 0) * d) * (el ? el.damage || 1.4 : 1) * ed * (this.dmgMult || 1) * MD.dmg * (q.dmgMult || 1) * (this.night ? this.G.night.monsterDamage || 1 : 1);
    const spM = Math.min((W.speed && W.speed.max) || 1.3, 1 + ((W.speed && W.speed.perWave) || 0) * (w - 1));
    const goldM = (1 + ((W.gold && W.gold.perWave) || 0) * (w - 1)) * (1 + (Dif.rewards || 0) * d) * (el ? el.gold || 4 : 1) * eg;
    const g = q.gate, spread = this.tile * 0.7;
    const side = (Math.random() - 0.5) * 2 * spread;
    const e = {
      id: this.nextId++, def, type: q.type, boss: !!q.boss, extra: !!q.extra, elite: !!q.elite, wave: this.wave,
      x: g.sx - g.dir[1] * side, z: g.sz + g.dir[0] * side, face: Math.atan2(g.dir[1], g.dir[0]),
      r: (def.radius || 0.45) * (el ? el.scale || 1.25 : 1) * es, scale: (def.scale || 1) * (el ? el.scale || 1.25 : 1) * es,
      hp: def.hp * hpM, maxHp: def.hp * hpM, dmgM, speed: (def.speed || 2.5) * spM * MD.speed, armour: (def.armour || 0) + MD.armour,
      gold: def.gold ? rnd(def.gold[0], def.gold[1]) * goldM * MD.gold : 0, xp: (def.xp || 5) * (el ? el.xp || 3 : 1) * ex * (1 + 0.04 * (w - 1)) * MD.xp,
      gate: g, inside: !!g.within, heavy: !!q.boss || (def.scale || 1) >= 1.5, detourUntil: 0, cd: rnd(0.2, 0.8), windup: 0, windupMax: 0, slamCd: 0, slamT: 0,
      slowAmt: 0, slowUntil: 0, frozenUntil: 0, stunUntil: 0, kx: 0, kz: 0, target: null, chasing: false, blockTower: 0, flash: 0, moving: 0, lastBurn: 0,
      markUntil: 0, markAmp: 0, shred: 0, burnedBy: 0, burnUntil: 0, burnDps: 0, shockUntil: 0, shockAmp: 0, weakUntil: 0, weakAmt: 0, disruptUntil: 0, woundUntil: 0, woundAmp: 0, poison: [], dotT: 0,
      crit: this.monsterCrit(def, w, !!q.elite, !!q.boss), lastTower: 0,
      ench: q.ench || null, atkType: q.ench || null,
    };
    // the strong skill: a boss slam, or the elemental burst of an enchanted monster
    e.slam = def.slam ? { ...def.slam, type: def.slam.type || 'physical' } : En ? { ...(En.burst || {}), type: q.ench, color: (this.G.damageColors || {})[q.ench] || '#ffffff' } : null;
    if (e.slam) e.slamCd = (e.slam.cooldown || 6) * 0.6;
    if (def.portal) this.placePortal(e); else this.rollResists(e);
    this.enemies.set(e.id, e);
    if (e.r > (this.maxR || 0)) this.maxR = e.r; // the biggest monster so far: area look-ups pad by it (v14)
    if (def.sea || def.part) return; // (v79: it does not come in by the gate)
    this.emit({ k: 'spawn', id: e.id, x: e.x, z: e.z, boss: e.boss, elite: e.elite, ench: e.ench, type: e.type });
  }

  /* =============================================================== main update */

  /** inputs: { pid: input } (or one input: the local player's). */
  update(dt, inputs) {
    if (this.over || this.remote) return;
    if (!inputs || inputs.mx !== undefined || inputs.dash !== undefined) inputs = { [this.me]: inputs };
    this.t += dt; if (this.nightGuest && !this.nightGuest.told) { this.nightGuest.told = true; this.emit({ k: 'nightGuest', type: this.nightGuest.type }); }
    this.pathT = (this.pathT || 0) - dt; // paths are worked out again about once a second, not every tick
    if (this.pathT <= 0 && !this.village) { this.pathT = (this.G.pathing && this.G.pathing.interval) || 1; if (this.flowDirty || this.wallsChanged) { this.wallsChanged = false; this.computeFlow(); } }
    if (this.spires.length && !this.clearing && !this.calm) this.updateSpires(dt); // v72
    if (this.cart) this.updateCart(); // v73
    if (this.cannons.length && !this.clearing) this.updateCannons(dt); // v74
    if (this.stoneFx.storm && !this.clearing) this.updateStoneStorm(dt); // v80
    if (!this.village && !this.clearing && !this.calm && !(this.tomb && this.tomb.open)) this.updateWaves(dt); // (v39: once the tomb stands open nobody comes any more)
    this.updateGrid();
    this.updateAuras();
    for (const P of this.players.values()) this.updateHero(P, dt, inputs[P.pid] || P.input);
    this.updateMinions(dt);
    this.updateEnemies(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateGrounds(dt);
    this.updateBigFx(dt); this.updateDoors(dt); this.updatePending(dt); if (this.heights) for (const p of this.projs) this.aimShot(p); // (whatever was let fly just now: before it is drawn or sent)
    this.updateDrops(dt);
    this.updateCaches();
    this.updateCavern(dt); if (this.tomb) this.updateTomb();
    if (this.buff && this.t >= this.buff.until) { this.buff = null; this.emit({ k: 'buffEnd' }); }
    if (this.clearing) { if (this.t >= this.clearing && !this.over) this.finishClear(); return; } // v35: the last portal fell: nothing can go wrong now
    if (!this.over) {
      const hs = this.heroes();
      if (!this.coop && hs.some((h) => h.dead)) this.endRun('hero');
      else if (this.coop && hs.length && hs.every((h) => h.dead)) this.endRun('heroes');
    }
    if (!this.over) { const lost = this.caverns.find((c) => c.hp <= 0); if (lost) this.endRun('cavern', lost.name); }
  }

  endRun(reason, what) {
    const per = {};
    for (const P of this.players.values()) per[P.pid] = { name: P.name, gems: { ...P.run.gems }, items: [...(P.run.items || [])], kills: P.run.kills, level: P.hero.level };
    this.over = { reason, what: what || null, wave: this.wave, bossWave: this.bossWave || 0, kills: this.kills, gems: { ...this.run.gems }, per, time: this.t, region: this.region.id, difficulty: this.difficulty, night: this.night, coop: this.coop };
    this.emit({ k: 'over', reason });
  }

  /* =============================================================== monster look-ups by area */

  updateGrid() {
    const g = this.grid; g.clear();
    for (const e of this.enemies.values()) {
      const key = (Math.floor(e.x / 4) + 512) * 4096 + (Math.floor(e.z / 4) + 512);
      let c = g.get(key); if (!c) { c = []; g.set(key, c); } c.push(e);
    }
  }

  /** Calls fn(e) for each monster whose cell is within `range` of (x, z) (a coarse filter: check the distance yourself). */
  /** Monsters that may be within r (+ their own radius) of (x, z): a snapshot from the area grid, so callers can kill
   *  monsters while looping. Callers still check the exact distance (v14: area hits no longer scan every monster). */
  enemiesNear(x, z, r) {
    const out = [];
    const H = this.heights, y0 = H ? H.y(x, z) : 0, up = H && this.blowReach(), put = H ? (e) => { if (Math.abs(H.y(e.x, e.z) - y0) <= up) out.push(e); } : (e) => out.push(e); // (v47: a blast on the plain does not reach up a cliff)
    if (this.enemies.size < 24) { for (const e of this.enemies.values()) put(e); return out; }
    this.forNear(x, z, r + (this.maxR || 1), put);
    return out;
  }

  /** Is any tower within r of (x, z)? Squared distances, no array (v14). */
  towerWithin(x, z, r) {
    const r2 = r * r;
    for (const t of this.towers.values()) { const dx = t.x - x, dz = t.z - z; if (dx * dx + dz * dz < r2) return true; }
    return false;
  }

  forNear(x, z, range, fn) {
    if (this.enemies.size < 24) { for (const e of this.enemies.values()) fn(e); return; } // few monsters: a plain loop is cheaper
    const r = range + 2, i0 = Math.floor((x - r) / 4), i1 = Math.floor((x + r) / 4), j0 = Math.floor((z - r) / 4), j1 = Math.floor((z + r) / 4);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = this.grid.get((i + 512) * 4096 + (j + 512)); if (c) for (const e of c) if (this.enemies.has(e.id)) fn(e); }
  }

  /* =============================================================== hero */

  heroDamageMult(P, skill) {
    const lv = (this.G.hero && this.G.hero.perLevel) || {};
    let m = P.stats.damage * (1 + (lv.damage || 0) * (P.hero.level - 1)) * this.auraMult(P, 'damage') * this.wrathOf(P.hero, 'damage');
    if (P.hero.boon && P.hero.boon.until > this.t) m *= 1 + P.hero.boon.dmg; // v63: Fate Orb
    if (P.hero.ail) m *= 1 - this.ailAmt(P.hero, 'weak'); // v49
    return m * (P.stats.attackDamage || 1);
  }

  /** kind (v48): how the height tells on the reach: 'straight' or 'high' (heights.js: carry). */
  nearestEnemy(x, z, range, filter, kind) {
    const far = kind && this.heights; let best = null, bd = far ? 1e9 : range;
    this.forNear(x, z, far ? range * this.carryMost() : range, (e) => {
      if (e.def.portal || e.under || (filter && !filter(e))) return; // (portals: nearestPortal; under: a burrowed one)
      const d = Math.hypot(e.x - x, e.z - z) - e.r;
      if (d < bd && (!far || d < range * this.carry(x, z, e.x, e.z, kind))) { bd = d; best = e; }
    });
    return best;
  }

  /** v41: can a shot fly from one spot to another? Only rocks, trees and houses stop one: it passes over water, over a drop, over your own towers. `near`: how far short of the end it may stop (the body it is meant for). */
  shotClear(x0, z0, x1, z1, near = 0) {
    const L = Math.hypot(x1 - x0, z1 - z0), end = L - near; if (end <= 0.3) return true;
    const ux = (x1 - x0) / L, uz = (z1 - z0) / L, N = this.N; let last = -1;
    for (let d = 0.3; ; d += 0.3) { if (d > end) d = end; const i = this.tileOf(x0 + ux * d), j = this.tileOf(z0 + uz * d), k = j * N + i; if (k !== last) { last = k; if (this.inGrid(i, j) && this.cells[k] === ROCK) return false; } if (d >= end) return this.lineOver(x0, z0, x1, z1); }
  }
  /** The nearest monster that a shot can reach from here. */
  enemyInSight(x, z, range, filter) {
    const see = (e) => this.shotClear(x, z, e.x, e.z, e.r), e = this.nearestEnemy(x, z, range, filter, 'straight'); if (!e || see(e)) return e;
    return this.nearestEnemy(x, z, range, (q) => q !== e && (!filter || filter(q)) && see(q), 'straight');
  }
  /** Does this minion have a clear shot at its target? (Looked at ten times a second.) */
  minionSees(m, tg) {
    if (m.seeFor !== tg.id || this.t >= m.seeT) { m.seeFor = tg.id; m.seeT = this.t + 0.1; m.sees = this.shotClear(m.x, m.z, tg.x, tg.z, tg.r); }
    return m.sees;
  }

  /** input: { mx, mz (world move vector, length <= 1), dash, skill: [bool, bool], aim: {x,z}|null } */
  updateHero(P, dt, input) {
    const h = P.hero, st = P.stats, data = this.data;
    if (h.rage && (h.dead || h.rage.until <= this.t)) this.endRage(P); // v29: she shrinks back
    if (h.dead) {
      this.dropCross(P); this.endSpells(P); h.ail = null; h.qi = h.sway = null;
      if (this.coop) { // co-op: back at the cavern after a while
        h.respawn -= dt;
        if (h.respawn <= 0) {
          h.dead = false; h.hp = h.maxHp; h.invuln = 2.5; [h.x, h.z] = this.backSpot();
          this.collide(h, false);
          this.emit({ k: 'respawn', pid: P.pid, x: h.x, z: h.z });
        }
      }
      return;
    }
    h.invuln = Math.max(0, h.invuln - dt);
    const qi = this.qiOf(h); // v58 (Monk)
    for (const k of Object.keys(h.cd)) h.cd[k] = Math.max(0, h.cd[k] - dt * this.qiPace(qi, k));
    // regen
    const H = this.G.hero || {};
    const regen = st.hpRegen + (this.t - h.lastHurt > (H.outOfCombatAfter || 4) ? H.regenOutOfCombat || 0 : 0); // catch your breath between fights
    if (h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + regen * dt);
    const mcap = this.manaCap(P); h.reserve = h.maxMana - mcap; h.auraId = P.auraId; h.auraId2 = P.auraId2;
    if (h.renew) { if (h.renew.until > this.t) h.hp = Math.min(h.maxHp, h.hp + h.renew.hps * dt); else h.renew = null; } // v49: Lingering Light
    this.updateAil(P, dt);
    if (h.mana < mcap && !this.shieldOf(P)) h.mana = Math.min(mcap, h.mana + this.manaRegen(P) * (h.cross && h.cross.mode === 'up' ? this.crossRegen(P) : 1) * (qi ? 1 + qi.regen : 1) * dt);
    if (h.mana > mcap) h.mana = mcap; // an aura's reserve
    if (h.auraOn) { h.mana -= this.auraCost(P).drain * dt; if (h.mana <= 0.05) { h.mana = 0; this.setAura(P, false); this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: $x('Out of mana: the aura fades') }); } }
    const afx = P.auraFx || {};
    if ((afx.healFlat || afx.healPct) && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + ((afx.healFlat || 0) + (afx.healPct || 0) * h.maxHp) * dt); // Song of Rest
    if (input && input.aura) { input.aura = false; this.setAura(P, !h.auraOn); } // used up at once: a frame can run the world twice
    if (input && input.stance) { input.stance = false; P.mercStance = P.mercStance === 'defend' ? 'follow' : 'defend'; this.emit({ k: 'stance', pid: P.pid, v: P.mercStance }); }
    if (h.act) { h.act.t += dt; if (h.act.t >= h.act.dur) h.act = null; }
    this.updateSpells(P, dt); this.wellFlow(P, dt); this.orbStep(P); // v62, v80, v81

    // dash
    if (h.dashT > 0) {
      h.dashT -= dt;
      this.moveCircle(h, h.dashVx * dt, h.dashVz * dt, false);
      if (h.dashStrike) this.dashStrikeHits(P); this.frostStep(P);
      if (h.dashT <= 0) { h.dashStrike = null; if (h.dashEnd) { const f = h.dashEnd; h.dashEnd = null; f(); } }
      return;
    }
    if (h.cross && this.updateCross(P, dt, input)) { h.moving = false; this.updateFlasks(P, dt); if (input && input.potion) for (const [k, kind] of [[0, 'hp'], [1, 'mana']]) if (input.potion[k]) this.drinkPotion(P, kind); return; } // v49: she waits for her cross
    if (h.catchUntil > this.t) { h.moving = false; this.updateFlasks(P, dt); if (input && input.potion) for (const [k, kind] of [[0, 'hp'], [1, 'mana']]) if (input.potion[k]) this.drinkPotion(P, kind); return; } // v53: catching the heavy cross takes all she has: no step, no turn, no blow until she stands upright again
    const mx = input ? input.mx || 0 : 0, mz = input ? input.mz || 0 : 0;
    const ml = Math.hypot(mx, mz);
    h.moving = ml > 0.05;
    const slow = this.t < (h.rootUntil || 0) ? 0 : (h.act && h.act.slow ? 1 - h.act.slow : 1) * this.backSlow(h); // (v39: held by roots)
    if (h.moving) {
      const sp = st.moveSpeed * slow * Math.min(1, ml) * (1 + ((P.auraFx || {}).moveSpeed || 0)) * (1 - this.ailAmt(h, 'chill')) * (h.swift && h.swift.until > this.t ? 1 + h.swift.amt : 1);
      this.moveCircle(h, (mx / ml) * sp * dt, (mz / ml) * sp * dt, false);
      if (!h.act && !h.block) h.face = Math.atan2(mz, mx);
    }
    if (input && input.dash && !(h.cd.dash > 0)) { this.endBlock(P); this.heroDodge(P, input); this.frostDodge(P); }
    const busy = this.planting(P); // v64: both hands are on the cross until it stands
    this.updateBlock(P, !!(input && input.block) && !busy, dt); // v43
    // potions: each flask refills a point a second (Quick Brew: faster); drink one when it is full, 5 s apart
    this.updateFlasks(P, dt);
    if (input && input.potion) for (const [k, kind] of [[0, 'hp'], [1, 'mana']]) if (input.potion[k]) this.drinkPotion(P, kind);

    if (busy) { this.pushOutOfEnemies(h); return; }
    // active skills (six of them: three buttons on a ring, keys 1-6): need mana, and some need a weapon
    for (let s = 0; s < SKILL_SLOTS; s++) {
      if (!(input && input.skill && input.skill[s])) continue;
      const sk = data.skills[(P.actives || [])[s]];
      if (!sk || this.spellPress(P, sk)) continue; // (v62: one that is at work already: put out, called back)
      const cost = this.castCost(P, sk), early = h.cd[sk.id] > 0; if (cost === null || (early && this.t < (h.castAt || {})[sk.id] + 0.35)) continue; // (v44: a Mage can cast before the recharge is over; not by a double tap)
      const why = weaponNeed(data, this.gearOf(P), P.classId, sk);
      if (why) { this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: why }); continue; }
      const blood = this.castHp(P, sk); if (blood > 0 && h.hp <= blood + 1) { this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: $x('Still recharging: {0} health to use it now', Math.ceil(blood)) }); continue; } // v80: The Blood Debt
      if (h.mana < cost) { this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: early ? $x('Still recharging: {0} mana to cast it now', Math.ceil(cost)) : $x('Not enough mana') }); continue; }
      h.mana -= cost; this.endBlock(P); (h.castAt || (h.castAt = {}))[sk.id] = this.t; if (blood > 0) { h.hp -= blood; this.emit({ k: 'uBlood', pid: P.pid, x: h.x, z: h.z, v: Math.round(blood) }); } else if (early) this.emit({ k: 'overcast', pid: P.pid, x: h.x, z: h.z });
      this.heroUse(P, sk, input.aim, true); this.echoSpell(P, sk, input.aim);
    }
    // the attack: automatic at the nearest enemy in reach (or wherever the mouse aims while held)
    const basic = data.skills[P.attack] || data.skills[P.cls.basic];
    const BK = (this.G.hero && this.G.hero.back) || {}; // (what was drawn from the back stays in the hands for a moment)
    if (basic && !h.block && !(h.cd.attack > 0) && !(h.drawnUntil > this.t && this.t < h.drawnAt + (BK.min || 0.55))) {
      const auto = input ? input.autoAttack !== false : true;
      if (input && input.aim && input.fire) this.heroUse(P, basic, input.aim);
      else if (auto) {
        const rng = (basic.range || 2) * (st.attackRange || 1);
        const reach = basic.type === 'melee' ? rng + 0.3 : rng * ((this.G.hero && this.G.hero.autoAttackRange) || 1);
        const tgt = this.heroTarget(h.x, h.z, reach, basic.type === 'projectile', basic.type === 'melee'); // v41: no shooting at rocks
        if (tgt) this.heroUse(P, basic, { x: tgt.x, z: tgt.z, id: tgt.id });
      }
    }
    this.pushOutOfEnemies(h);
  }

  flaskCap(P, kind) { const st = P.stats; return Math.round((kind === 'hp' ? st.hpFlask : st.manaFlask) * (st.flaskSize || 1)); }
  updateFlasks(P, dt) {
    const h = P.hero, Pt = this.G.potions || {}, rate = (Pt.refill || 1) * (P.stats.flaskRefill || 1);
    if (!h.flask) h.flask = { hp: 0, mana: 0 };
    for (const kind of ['hp', 'mana']) h.flask[kind] = Math.min(this.flaskCap(P, kind), h.flask[kind] + rate * dt);
    h.potCd = Math.max(0, (h.potCd || 0) - dt);
    if (h.pbuff && h.pbuff.until <= this.t) h.pbuff = null;
    if (h.shield > 0 && h.shieldUntil <= this.t) h.shield = 0;
  }
  /** Drink a potion (v10): from any flask with something in it, at most every 5 s (both together). It gives what it holds;
   *  shields, resistance and battle buffs are scaled by how full it was. */
  drinkPotion(P, kind) {
    const h = P.hero, st = P.stats, Pt = this.G.potions || {}, cap = this.flaskCap(P, kind);
    if (h.dead) return;
    if (h.potCd > 0) { this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: $x('Potions are still settling') }); return; }
    const amt = h.flask[kind], f = cap > 0 ? Math.min(1, amt / cap) : 0;
    if (amt < 1) { this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: $x('The flask is empty') }); return; }
    h.potCd = Pt.cooldown || 5;
    if (!(Math.random() < Math.min(Pt.saveMax || 0.5, st.flaskSave || 0))) h.flask[kind] = 0; // Bottomless: sometimes it stays as it was
    if (kind === 'hp') {
      h.hp = Math.min(h.maxHp, h.hp + amt);
      const dur = (Pt.hpDuration || 6) * (1 + (st.hpPotionDuration || 0));
      if (st.hpPotionShield > 0) { h.shield = h.maxHp * st.hpPotionShield * f; h.shieldUntil = this.t + dur; }
      if (st.hpPotionResist > 0) { h.resistUntil = this.t + dur; h.resistAmt = st.hpPotionResist * f; }
    } else {
      h.mana = Math.min(this.manaCap(P), h.mana + amt);
      if (Math.random() < Math.min(1, st.manaPotionBuff || 0)) {
        const B = Pt.buffs || [], b = B[Math.floor(Math.random() * B.length)];
        if (b) {
          const el = TYPES.filter((t) => t !== 'physical')[Math.floor(Math.random() * 6)];
          h.pbuff = { id: b.id, name: b.name, stat: b.stat, value: b.value * (1 + (st.manaPotionPower || 0)) * f, el, color: b.color, until: this.t + (Pt.buffDuration || 6) * (1 + (st.manaPotionDuration || 0)) };
          this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: b.stat === 'elemental' ? `${b.name}: ${el}` : b.name, color: b.color, dur: h.pbuff.until - this.t, own: true });
        }
      }
    }
    this.emit({ k: 'potion', pid: P.pid, kind, x: h.x, z: h.z, v: Math.round(amt) });
  }

  /** A gem thief (v10): it picks the nearest gate and runs for it, a little faster than usual. */
  startFlee(e) {
    let best = null, bd = 1e9;
    for (const g of this.liveGates()) { const d = Math.hypot(g.x - e.x, g.z - e.z); if (d < bd) { bd = d; best = g; } }
    if (!best) return;
    e.flee = best; e.speed *= 1.25; e.chasing = false;
  }
  /** The way to a gate (worked out once per gate, again when walls change). */
  gateField(g) {
    this.gateFields = this.gateFields || {};
    const c = this.gateFields[g.id];
    if (c && c.gen === this.heroGen) return c.f;
    const f = this.field([g.j * this.N + g.i], this.breakCost(false));
    this.gateFields[g.id] = { f, gen: this.heroGen };
    return f;
  }

  /* =============================================================== minions (v12) */

  /** How many minions of a summon can be out at once: its own number, Legion, Endless Horde. */
  minionCap(P, sk) { return Math.max(1, Math.floor((sk.minion.cap || 1) + this.skillMod(P, sk, 'cap') + (P.stats.minionCap || 0) + (this.bonusOf(P).minions || 0))); }

  /** Call minions: a few per cast, up to the cap (the oldest makes way). */
  summon(P, sk, tx, tz) {
    const h = P.hero, mn = sk.minion, st = P.stats, mod = (k) => this.skillMod(P, sk, k), M = mastery(st, sk);
    const cap = this.minionCap(P, sk), lv = 1 + 0.06 * (h.level - 1);
    const n = Math.max(1, (mn.count || 1) + (this.bonusOf(P).minions || 0) + this.rollCount(mod('count')));
    for (let k = 0; k < n; k++) {
      const mine = [...this.minions.values()].filter((m) => m.owner === P.pid && m.kind === sk.id && !m.merc).sort((a, b) => a.born - b.born);
      while (mine.length >= cap) { const old = mine.shift(); this.minions.delete(old.id); this.emit({ k: 'minionGone', id: old.id, x: old.x, z: old.z, quiet: true }); }
      const a = h.face + Math.PI + (k - (n - 1) / 2) * 0.9 + (Math.random() - 0.5) * 0.4, d = 1.6 + Math.random() * 0.6;
      const hp = mn.hp * lv * (1 + mod('hp')) * (st.minionLife || 1);
      const m = {
        id: this.nextId++, owner: P.pid, kind: sk.id, born: this.t, x: h.x + Math.cos(a) * d, z: h.z + Math.sin(a) * d, face: h.face, r: mn.r || 0.4, inside: true,
        hp, maxHp: hp, dmg: mn.damage * (this.heroDamageMult(P, sk) / (st.attackDamage || 1) / this.wrathOf(h, 'damage')) * (1 + mod('damage') + M.dmg) * (st.minionDamage || 1),
        type: mn.damageType || sk.damageType || 'physical', rate: (mn.rate || 1) * (1 + mod('rate')) * (st.minionRate || 1), range: (mn.range || 1.4) * (1 + mod('range')),
        speed: (mn.speed || 4.5) * (1 + mod('speed')) * (st.minionSpeed || 1), ranged: !!mn.ranged, proj: mn.proj, projSpeed: mn.projSpeed || 15, fly: !!mn.fly, taunt: mn.taunt || 0,
        leech: st.minionLeech || 0, cd: 0.4 + Math.random() * 0.4, moving: 0, act: 0, color: sk.color,
      };
      this.collide(m, false);
      this.minions.set(m.id, m);
      this.emit({ k: 'minionSpawn', id: m.id, kind: m.kind, x: m.x, z: m.z, color: sk.color });
    }
  }

  damageMinion(m, d, type) {
    if (!this.minions.has(m.id) || m.down) return; // a fainted mercenary is left alone
    if (m.witch) d = this.witchBlock(m, d); // v60: a stance behind the shield
    { const ar = (m.armour || 0) + ((m.auraFx && m.auraFx.armour) || 0); if (ar > 0) d *= 50 / (50 + ar); } // mercenaries wear armour; auras add some
    if (m.sh) { if (m.sh.until > this.t && m.sh.v > 0) { const a = Math.min(m.sh.v, d); m.sh.v -= a; d -= a; } else m.sh = null; } // v63: Aegis Shrine
    m.hp -= d; m.flash = 0.15;
    this.emit({ k: 'minionHurt', id: m.id, x: m.x, z: m.z, d: Math.round(d), type });
    if (m.witch) this.witchHeal(m);
    if (m.hp <= 0) this.minionDie(m);
  }
  minionDie(m) {
    if (m.merc) { // v17: a mercenary faints where it stands (stars over its head) and gets back up later
      if (m.witch) this.witchReset(m); m.down = true; m.hp = 0; m.tgt = 0; m.moving = 0; m.downUntil = this.t + (m.downTime || 10);
      this.emit({ k: 'mercDown', pid: m.owner, id: m.id, name: m.name, x: m.x, z: m.z, t: Math.round(m.downTime || 10) });
      return;
    }
    this.minions.delete(m.id);
    this.emit({ k: 'minionGone', id: m.id, x: m.x, z: m.z, decoy: !!m.decoy });
    if (m.merc) { const rt = ((this.G.tavern || {}).reviveTime || 25) * (m.reviveMult || 1), P = this.players.get(m.owner); if (P) P.mercDownUntil = this.t + rt; this.emit({ k: 'mercDown', pid: m.owner, name: m.name, x: m.x, z: m.z, t: Math.round(rt) }); }
    if (m.burst) { // Rotten Stuffing: the effigy bursts in poison
      const r = 2.6; this.emit({ k: 'boom', x: m.x, z: m.z, r, color: '#8be36a' });
      for (const e of this.enemiesNear(m.x, m.z, r)) if (Math.hypot(e.x - m.x, e.z - m.z) < r + e.r) this.damageEnemy(e, m.burst, m.x, m.z);
    }
  }

  /** Minions follow their hero, go for the nearest monster near them or their hero, and hit or shoot it. */
  /** A hired mercenary (v13): joins its hero's battles (and walks round the village), wears gear from the hero's bag. */
  spawnMerc(P) {
    const M = P.profile.merc, def = M && this.data.mercenaries[M.type], h = P.hero; if (!def || !h) return;
    const st = mercStats(this.data, P.profile, h.level) || {}, A = def.attack || {};
    const lvd = 1 + 0.04 * (h.level - 1);
    const off = (() => { const inv = P.profile.inventory; const it = inv && inv.bag.find((x) => x.uid === ((M.equip || {}).offHand)); return it ? it.base : null; })();
    const m = {
      id: this.nextId++, owner: P.pid, kind: `merc:${M.type}:${st.weapon || ''}:${off || ''}`, merc: true, mercType: M.type, name: M.name, born: this.t, light: off && this.data.models[(this.data.items[off] || {}).model] && this.data.models[this.data.items[off].model].lamp ? 5.5 : 0,
      x: h.x - Math.cos(h.face) * 1.6, z: h.z - Math.sin(h.face) * 1.6, face: h.face, r: 0.42, inside: true,
      hp: st.maxHp || 90, maxHp: st.maxHp || 90, armour: st.armour || 0,
      dmg: (A.damage || 10) * (st.damage || 1) * (st.basicDamage || 1) * lvd * (1 + ((st[(A.damageType || 'physical') + 'Damage'] || 1) - 1)) * (this.dmgBoostMerc || 1),
      type: A.damageType || 'physical', rate: (A.rate || 1) * (st.attackSpeed || 1) * (st.basicRate || 1), range: (A.range || 1.5) * (A.ranged ? (st.attackRange || 1) : 1), speed: (st.moveSpeed || 5.4) * 1.05,
      ranged: !!A.ranged, proj: A.proj, projSpeed: A.projSpeed || 16, crit: (st.critChance || 0) + 0.05, ability: def.ability || null, abCd: 3, song: M.song || null,
      cd: 0.5, moving: 0, act: 0, color: def.color || '#ffffff', leech: st.lifeLeech || 0,
    };
    // v16: its rolled skills (cast ones go through the hero's skill code with the merc as the caster), songs, revive time
    m.ability = null; m.song = null;
    m.reviveMult = factor(st.reviveTime || 0);
    { // fainting time: 10 s, +1 s per 100 gems spent on its tree, less Second Wind (v17)
      const spent = Object.values(mercTreeSpent(this.data, P.profile)).reduce((a, b) => a + b, 0), T = this.G.tavern || {};
      m.downTime = ((T.faintTime || 10) + Math.floor(spent / (T.faintGemsPerSecond || 100))) * m.reviveMult;
    }
    m.skills = mercSkillList(this.data, P.profile).map((s) => ({ ...s, cd: 2 + Math.random() * 3 }));
    m.mst = st;
    m.pstats = { ...HERO_DEFAULTS, damage: st.damage || 1, critChance: st.critChance || 0, critKeep: st.critKeep, critDamage: st.critDamage || 0, attackSpeed: st.attackSpeed || 1, spellCooldown: st.cooldown || 0, attackCooldown: st.cooldown || 0, armourPierce: st.armourPierce || 0, armourPierceFlat: st.armourPierceFlat || 0 };
    for (const [k, v] of Object.entries(st)) if (k.startsWith('skill_') || /(Flat|Damage|CritPower)$/.test(k) || k.startsWith('gain')) m.pstats[k] = v; // v17: damage gifts and crits reach its skills
    { // ... and its basic attack: flat damage of each type, "infused" types, crits and crit effects
      const A0 = def.attack || {}, ty0 = A0.damageType || 'physical', lv0 = lvd;
      const hx = hitExtras(st, ty0), ex = hx.extra.slice();
      for (const t of TYPES) { const f = st[t + 'Flat'] || 0; if (f <= 0) continue; const v = f * lv0 * (st.damage || 1) * (st[t + 'Damage'] || 1); if (t === ty0) m.dmg += v; else ex.push({ type: t, share: v / Math.max(1, m.dmg) }); }
      m.hitExtra = ex; m.hitCe = hx.ce; m.crit = critOf(st, 0.05 + (st.critChance || 0)); m.critMul = 1.5 + (st.critDamage || 0); m.pierceArm = st.armourPierce || 0; m.pierceFlat = st.armourPierceFlat || 0;
    }
    for (const s of m.skills) if (s.sk) for (const [k, v] of Object.entries(s.stats || {})) m.pstats[`skill_${s.sk.id}_${k}`] = (m.pstats[`skill_${s.sk.id}_${k}`] || 0) + v; // empowered
    this.witchInit(m); // v60
    this.collide(m, false);
    this.minions.set(m.id, m);
    this.emit({ k: 'minionSpawn', id: m.id, kind: m.kind, x: m.x, z: m.z, color: m.color });
  }
  /** v78: the hero has gained a level: the mercenary grows with him (data/mercenaries/*.json "perLevel", and 4% damage a level), and gets the new health at once. */
  growMerc(P) {
    const old = [...this.minions.values()].find((m) => m.merc && m.owner === P.pid); if (!old) return; const id = this.nextId, n = this.events.length; this.spawnMerc(P); const m = this.minions.get(id); if (!m) return;
    this.minions.delete(id); this.events.length = n; const more = Math.max(0, m.maxHp - old.maxHp); // (a new one is worked out, and only its numbers are kept)
    for (const k of ['maxHp', 'armour', 'dmg', 'crit', 'critMul', 'leech', 'mst', 'pstats', 'hitExtra', 'hitCe', 'pierceArm', 'pierceFlat']) old[k] = m[k];
    if (old.proxy) old.proxy.stats = old.pstats; if (!old.down) { old.hp = Math.min(old.maxHp, old.hp + more); this.emit({ k: 'mercLevel', pid: P.pid, id: old.id, x: old.x, z: old.z, level: P.hero.level }); }
  }
  /** A mercenary's special: an arrow volley, or a heal for the most hurt friend near it (the Bard's song is an aura: updateAuras). */
  mercAbility(m, tg) {
    const a = m.ability; if (!a || a.type === 'song') return;
    if (a.type === 'volley' && tg && Math.hypot(tg.x - m.x, tg.z - m.z) < (m.range + 1) * this.carryTo(m, tg, 'straight') && this.minionSees(m, tg)) {
      const base = Math.atan2(tg.z - m.z, tg.x - m.x), n = a.count || 5;
      for (let k = 0; k < n; k++) { const ang = base + (k - (n - 1) / 2) * ((a.spread || 0.5) / Math.max(1, n - 1)) * 2; this.projs.push({ id: this.nextId++, owner: 'hero', kind: 'straight', x: m.x, z: m.z, y: 1.1, vx: Math.cos(ang) * m.projSpeed, vz: Math.sin(ang) * m.projSpeed, speed: m.projSpeed, left: m.range + 3, r: 0.25, model: m.proj, color: m.color, hit: { mainShare: 1, dmg: m.dmg * 0.8, type: m.type, crit: m.crit, critMul: 1.5, src: 'minion', pid: m.owner, extra: [] }, pid: m.owner }); }
      this.emit({ k: 'minionAtk', id: m.id, face: base, ranged: true }); m.abCd = a.cooldown || 9; return;
    }
    if (a.type === 'heal') {
      let best = null, bf = 0.92;
      for (const P of this.players.values()) { const o = P.hero; if (!o.dead && Math.hypot(o.x - m.x, o.z - m.z) < (a.range || 10) && o.hp / o.maxHp < bf) { bf = o.hp / o.maxHp; best = o; } }
      for (const o of this.minions.values()) if (o.merc && !o.down && o.hp / o.maxHp < bf && Math.hypot(o.x - m.x, o.z - m.z) < (a.range || 10)) { bf = o.hp / o.maxHp; best = o; }
      if (!best) return;
      const v = best.maxHp * (a.share || 0.12) + (a.flat || 8);
      best.hp = Math.min(best.maxHp, best.hp + v);
      this.emit({ k: 'heal', pid: best.pid || m.owner, x: best.x, z: best.z, v: Math.round(v) });
      this.emit({ k: 'minionAtk', id: m.id, face: m.face, ranged: true });
      m.abCd = a.cooldown || 6;
    }
  }

  /** A minion's (or mercenary's) own attack: a swing, or a homing shot, when ready. */
  minionStrike(m, tg) {
    if (m.cd > 0) return;
    m.cd = 1 / m.rate; m.act = 0.3; if (m.witch) m.witch.last = this.t;
    const AF = m.auraFx || {}, dmg = m.dmg * (1 + (AF.damage || 0));
    const hit = { mainShare: 1, dmg, type: m.type, crit: m.crit || 0.05, critMul: m.critMul || 1.5, kb: m.ranged ? 0 : 0.15, src: 'minion', pid: m.owner, pierceArm: m.pierceArm || 0, pierceFlat: m.pierceFlat || 0, extra: m.hitExtra ? m.hitExtra.slice() : [], ce: m.hitCe };
    for (const t of TYPES) { const f = AF[t + 'Flat']; if (!f) continue; if (t === m.type) hit.dmg += f; else hit.extra.push({ type: t, share: f / Math.max(1, dmg) }); } // songs and auras (v18)
    if (m.ranged) {
      const sp = m.projSpeed;
      this.projs.push({ id: this.nextId++, owner: 'hero', kind: 'homing', target: tg.id, x: m.x, z: m.z, y: m.fly ? 1.3 : 1, vx: Math.cos(m.face) * sp, vz: Math.sin(m.face) * sp, speed: sp, left: m.range + 3, r: 0.25, model: m.proj, color: m.color, hit, pid: m.owner, minion: m.id });
    } else {
      const done = this.damageEnemy(tg, hit, m.x, m.z) || 0;
      if (m.leech && done > 0) m.hp = Math.min(m.maxHp, m.hp + done * m.leech);
    }
    this.emit({ k: 'minionAtk', id: m.id, face: m.face, ranged: m.ranged });
  }

  /** A stand-in "player" so a mercenary can cast hero skills: its own stats, the owner's id (kills, loot) and auras. */
  mercProxy(m, P) {
    if (!m.proxy) m.proxy = { pid: P.pid, merc: true, mercId: m.id, hero: { cd: {}, act: null, mana: 1e9, maxMana: 1e9, level: 1, pid: P.pid }, stats: m.pstats, auraFx: {} };
    const ph = m.proxy.hero;
    ph.x = m.x; ph.z = m.z; ph.face = m.face; ph.level = P.hero.level; ph.hp = m.hp; ph.maxHp = m.maxHp;
    m.proxy.auraFx = m.auraFx || {};
    return m.proxy;
  }
  /** The mercenary's two rolled skills: cast when ready and there is something to use them on (v16). */
  mercSkills(m, P, tg, dt) {
    if (m.witch) { this.witchSkills(m, P, tg, dt); return; } // v60: js/witch.js
    const st = m.mst || {};
    for (const s of m.skills || []) {
      s.cd -= dt;
      if (s.cd > 0 || s.kind === 'song') continue;
      const cdOf = (base) => base * factor((st[`mskill_${s.key}_cooldown`] || 0) + (st.cooldown || 0));
      if (s.kind === 'cast') {
        const reach = (s.sk.range || 10) + 1;
        const shot = s.sk.type === 'projectile'; // v41: what flies straight needs a clear line; hail and the like come down from above
        const how = shot ? 'straight' : FROM_ABOVE.has(s.sk.type) ? 'high' : undefined, t1 = tg && Math.hypot(tg.x - m.x, tg.z - m.z) <= reach * this.carryTo(m, tg, how) && (!shot || this.minionSees(m, tg)) ? tg : shot ? this.enemyInSight(m.x, m.z, reach) : this.nearestEnemy(m.x, m.z, reach, undefined, how); // its own target, or the nearest in the skill's range
        if (!t1) { s.cd = 0.25; continue; }
        const px = this.mercProxy(m, P);
        const n0 = this.events.length; this.heroUse(px, s.sk, { x: t1.x, z: t1.z }, true); const rain = s.sk.type === 'rain' && this.events.slice(n0).find((q) => q.k === 'mark');
        s.cd = px.hero.cd[s.sk.id] || s.sk.cooldown || 8;
        m.face = px.hero.face; m.act = 0.35;
        this.emit({ k: 'mercFx', id: m.id, pid: m.owner, s: s.key, emp: s.empowered ? 1 : 0, x: m.x, z: m.z, tx: t1.x, tz: t1.z, face: m.face, r: rain ? rain.r : 0, dur: s.sk.duration || 0 }); // v54: for the eye (js/mercfx.js)
      } else if (s.kind === 'heal') {
        const sp = s.spec, pw = 1 + (st[`mskill_${s.key}_power`] || 0) + ((s.stats || {}).power || 0), range = (sp.range || 10) * (1 + (st[`mskill_${s.key}_area`] || 0));
        const hurt = [];
        for (const Q of this.players.values()) { const o = Q.hero; if (!o.dead && Math.hypot(o.x - m.x, o.z - m.z) < range && o.hp < o.maxHp * 0.92) hurt.push(o); }
        for (const o of this.minions.values()) if (o.merc && !o.down && o.hp < o.maxHp * 0.92 && Math.hypot(o.x - m.x, o.z - m.z) < range) hurt.push(o);
        if (!hurt.length) { s.cd = 0.5; continue; }
        hurt.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp); const to = [];
        for (const o of s.empowered ? hurt : hurt.slice(0, 1)) { // Sanctuary: everyone at once
          const v = (o.maxHp * (sp.share || 0.12) + (sp.flat || 8)) * pw;
          o.hp = Math.min(o.maxHp, o.hp + v);
          this.emit({ k: 'heal', pid: o.pid || m.owner, x: o.x, z: o.z, v: Math.round(v), quiet: true }); to.push([o.x, o.z, this.players.has(o.pid) && !o.merc ? o.pid : 0]);
        }
        this.emit({ k: 'mercFx', id: m.id, pid: m.owner, s: s.key, emp: s.empowered ? 1 : 0, x: m.x, z: m.z, face: m.face, r: range, to });
        this.emit({ k: 'minionAtk', id: m.id, face: m.face, ranged: true });
        s.cd = cdOf(sp.cooldown || 6);
      } else if (s.kind === 'bless') {
        if (!tg) continue; // only when there is a fight
        const sp = s.spec, dur = (sp.duration || 8) * (1 + ((s.stats || {}).duration || 0));
        m.bless = { sk: this.data.skills[sp.bless], until: this.t + dur, power: 0.9 * (1 + (st[`mskill_${s.key}_power`] || 0) + ((s.stats || {}).power || 0)), r: 9 * (1 + (st[`mskill_${s.key}_area`] || 0)) };
        this.emit({ k: 'mercFx', id: m.id, pid: m.owner, s: s.key, emp: s.empowered ? 1 : 0, x: m.x, z: m.z, face: m.face, r: m.bless.r, dur });
        this.emit({ k: 'minionAtk', id: m.id, face: m.face, ranged: true });
        s.cd = cdOf(sp.cooldown || 16);
      }
    }
  }

  /** v18: where a mercenary on "Defend" stands — just outside the cavern, on the side of the nearest threat (else toward the middle of the map). */
  guardSpot() {
    if (this.guardT === this.t && this.guard) return this.guard;
    // (v39: of several points, the one with a monster closest to it; when all is quiet the one nearest to the hero)
    let c = this.nearCavern(this.hero ? this.hero.x : 0, this.hero ? this.hero.z : 0), bd = Infinity; if (this.caverns.length > 1) for (const q of this.caverns) { const m = this.nearestEnemy(q.x, q.z, q.half + 14, (r) => r.inside), d = m ? Math.hypot(m.x - q.x, m.z - q.z) : Infinity; if (d < bd) { bd = d; c = q; } }
    let tx = -c.x, tz = -c.z;
    const e = this.nearestEnemy(c.x, c.z, c.half + 14, (q) => q.inside);
    if (e) { tx = e.x - c.x; tz = e.z - c.z; }
    const l = Math.hypot(tx, tz) || 1, d = c.half + 2.2, f = Math.atan2(tz, tx);
    this.guardT = this.t; this.guard = { x: c.x + (tx / l) * d, z: c.z + (tz / l) * d, face: f, dead: false };
    return this.guard;
  }

  updateMinions(dt) {
    // mercenaries join (and get back up a while after falling)
    for (const P of this.players.values()) {
      const M = P.profile && P.profile.merc;
      if (!M || !this.data.mercenaries[M.type] || !P.hero || P.hero.dead) continue;
      if (P.mercDownUntil > this.t) continue;
      let has = false; for (const m of this.minions.values()) if (m.merc && m.owner === P.pid) { has = true; break; }
      if (!has) this.spawnMerc(P);
    }
    for (const m of [...this.minions.values()]) {
      m.flash = Math.max(0, (m.flash || 0) - dt); m.act = Math.max(0, m.act - dt);
      if (m.down) { // fainted: back on its feet when the time is up, at full health
        if (this.t >= m.downUntil) { m.down = false; m.hp = m.maxHp; this.emit({ k: 'mercUp', pid: m.owner, id: m.id, name: m.name, x: m.x, z: m.z }); }
        else { m.moving = 0; continue; }
      }
      if (m.until && this.t >= m.until) { this.minionDie(m); continue; }
      const P = this.players.get(m.owner);
      if (!P) { this.minions.delete(m.id); continue; }
      if (m.decoy) continue; // an effigy just stands there
      const AF = m.auraFx || {};
      if ((AF.healFlat || AF.healPct) && m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + ((AF.healFlat || 0) + (AF.healPct || 0) * m.maxHp) * dt); // Song of Rest
      m.spMul = 1 + (AF.moveSpeed || 0);
      // v18: a mercenary on "Defend" stays by the defended spot instead of following its hero
      let h = P.hero;
      if (m.merc && P.mercStance === 'defend' && !this.village && this.cavern) h = this.guardSpot();
      m.cd = Math.max(0, m.cd - dt * (1 + (AF.attackSpeed || 0)));
      if (m.merc) m.abCd = Math.max(0, (m.abCd || 0) - dt);
      if (m.merc && m.skills) { const t0 = m.tgt && this.enemies.get(m.tgt); this.mercSkills(m, P, t0 || this.nearestEnemy(m.x, m.z, 12), dt); }
      const dh = Math.hypot(h.x - m.x, h.z - m.z);
      // a target: near the minion, or near the hero it guards
      let tg = m.tgt && this.enemies.get(m.tgt);
      // give up on a monster it cannot get closer to (behind something solid) for a few seconds
      if (tg && !m.ranged) { const d0 = Math.hypot(tg.x - m.x, tg.z - m.z), mv = m.lastP ? Math.hypot(m.x - m.lastP[0], m.z - m.lastP[1]) : 1; m.lastP = [m.x, m.z]; if (m.lastD !== undefined && d0 > m.range + tg.r + m.r && d0 > m.lastD - 0.02 && (!m.path || mv < 0.01)) m.stuckT = (m.stuckT || 0) + dt; else m.stuckT = 0; m.lastD = d0; // v19: walking round on a path is not being stuck
      if (m.stuckT > 1.2) { (m.skip || (m.skip = new Map())).set(tg.id, this.t + 4); tg = null; m.tgt = 0; m.stuckT = 0; m.lastD = undefined; } }
      if (!tg || !tg.inside || Math.hypot(tg.x - m.x, tg.z - m.z) > 12 || dh > 16) {
        const ok = (e) => e.inside && !(m.skip && m.skip.get(e.id) > this.t) && (m.ranged || !this.heights || this.sameLevel(m.x, m.z, e.x, e.z));
        const reach = m.ranged ? m.range + 3 : 7;
        tg = (m.ranged && this.enemyInSight(m.x, m.z, reach, ok)) || this.nearestEnemy(m.x, m.z, reach, ok) || (!h.dead && this.nearestEnemy(h.x, h.z, m.ranged ? 11 : 8, ok)) || this.nearestPortal(m.x, m.z, 10, true) || null;
        m.tgt = tg ? tg.id : 0; m.lastD = undefined;
      } else if (m.ranged && !tg.def.portal && this.t >= (m.lookT || 0) && !this.minionSees(m, tg)) { // v41: its target went behind a rock: another one that it can hit?
        m.lookT = this.t + 0.3; const q = this.enemyInSight(m.x, m.z, m.range + 1, (e) => e.inside && !(m.skip && m.skip.get(e.id) > this.t)); if (q) { tg = q; m.tgt = q.id; }
      }
      if (m.witch && this.witchMove(m, h, dh, tg, dt)) continue; // v60
      let dx = 0, dz = 0;
      if (m.merc && !tg && m.abCd <= 0 && m.ability && m.ability.type === 'heal') this.mercAbility(m, null);
      if (dh > 30 && !h.dead && !(m.merc && P.mercStance === 'defend')) { m.x = h.x - Math.cos(h.face) * 1.5; m.z = h.z - Math.sin(h.face) * 1.5; if (!m.fly && this.solid(this.tileOf(m.x), this.tileOf(m.z))) { m.x = h.x; m.z = h.z; } } // far behind: catch up at once (v68: not into a fence)
      if (m.ranged && !m.fly) {
        // v17, as in the original game: stay close to the hero, back away from monsters that come up to it, and step
        // closer only when the target is out of reach; it keeps shooting while it moves
        const T = this.G.mercAI || {}, KA = T.keepAway || 4.2, FD0 = T.followDistance || 3.2;
        if (tg && !h.dead && this.t >= (m.outAt || 0)) { m.outAt = this.t + 0.3; if (!this.minionSees(m, tg) || !this.shotClear(h.x, h.z, tg.x, tg.z, tg.r)) m.outT = this.t + 0.7; } // v41: something is in the way: it may go further from the hero to get round it
        const FD = FD0 + (tg && m.outT > this.t ? 4.5 : 0);
        let vx = 0, vz = 0;
        if (!h.dead && dh > FD) { const k = Math.min(1.5, (dh - FD) / 2), [sx, sz] = this.steer(m, h.x, h.z), sl = Math.hypot(sx, sz) || 1; vx += (sx / sl) * k; vz += (sz / sl) * k; } // v19: around walls and the base
        else if (!h.dead && dh < 1.1) { vx -= ((h.x - m.x) / Math.max(dh, 0.1)) * 0.5; vz -= ((h.z - m.z) / Math.max(dh, 0.1)) * 0.5; } // not inside the hero
        const near = this.nearestEnemy(m.x, m.z, KA + 1.5, (e) => e.inside && !(e.def.attack && e.def.attack.type === 'projectile'));
        if (near) { const nd = Math.max(0.1, Math.hypot(near.x - m.x, near.z - m.z) - near.r); if (nd < KA) { const k = ((KA - nd) / KA) * 1.6; vx += ((m.x - near.x) / nd) * k; vz += ((m.z - near.z) / nd) * k; } }
        if (tg) {
          const td = Math.hypot(tg.x - m.x, tg.z - m.z) || 1e-3, d = td - tg.r - m.r;
          m.face = Math.atan2(tg.z - m.z, tg.x - m.x);
          if (m.merc && m.abCd <= 0) this.mercAbility(m, tg);
          if (d <= m.range * this.carryTo(m, tg, 'straight') && this.minionSees(m, tg)) this.minionStrike(m, tg);
          else if (dh < FD0 + 6 || h.dead) { /* out of reach, or something in the way (v41): walk on until it has a clear shot */ const [sx, sz] = this.steer(m, tg.x, tg.z), sl = Math.hypot(sx, sz) || 1; vx += (sx / sl) * 0.7; vz += (sz / sl) * 0.7; }
        }
        const len = Math.hypot(vx, vz);
        if (len > 0.15) { const sp = m.speed * (m.spMul || 1) * Math.min(1, len) * dt; if (!tg) m.face = Math.atan2(vz, vx); this.moveCircle(m, (vx / len) * sp, (vz / len) * sp, false); m.moving = 1; }
        else m.moving = 0;
        continue;
      }
      if (dh > 14 || (!tg && dh > 3.2)) [dx, dz] = this.steer(m, h.x, h.z); // keep up (v19: around walls and the base)
      else if (tg) {
        const d = Math.hypot(tg.x - m.x, tg.z - m.z) - tg.r - m.r;
        m.face = Math.atan2(tg.z - m.z, tg.x - m.x);
        if (m.merc && m.abCd <= 0) this.mercAbility(m, tg);
        if (d <= (m.ranged ? m.range * this.carryTo(m, tg, 'straight') : m.range) && (m.ranged ? this.minionSees(m, tg) : this.sameLevel(m.x, m.z, tg.x, tg.z))) this.minionStrike(m, tg);
        else [dx, dz] = this.steer(m, tg.x, tg.z);
      }
      const l = Math.hypot(dx, dz);
      if (l > 0.05) { const sp = m.speed * (m.spMul || 1) * dt; m.face = Math.atan2(dz, dx); if (m.fly) { m.x += dx / l * sp; m.z += dz / l * sp; this.collide(m, false); } else this.moveCircle(m, dx / l * sp, dz / l * sp, false); m.moving = 1; }
      else m.moving = 0;
    }
    this.separateMinions();
  }

  /** v19: every mercenary and summon has a body: they push each other apart (and step out of the heroes), so they can't stand on
   *  one spot. Fainted ones lie where they fell; an effigy stands firm and only pushes. Flying wisps float over walls but not
   *  through each other. */
  separateMinions() {
    const L = [];
    for (const m of this.minions.values()) if (!m.down) L.push(m);
    if (!L.length) return;
    const heroes = []; for (const P of this.players.values()) if (P.hero && !P.hero.dead) heroes.push(P.hero);
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < L.length; a++) {
        const A = L[a];
        for (let b = a + 1; b < L.length; b++) {
          const B = L[b], dx = B.x - A.x, dz = B.z - A.z, need = ((A.r || 0.4) + (B.r || 0.4)) * 0.95;
          if (Math.abs(dx) > need || Math.abs(dz) > need) continue;
          let d = Math.hypot(dx, dz);
          if (d >= need) continue;
          let nx, nz;
          if (d < 1e-4) { const ang = (A.id * 2.399 + B.id) % (Math.PI * 2); nx = Math.cos(ang); nz = Math.sin(ang); d = 0; } else { nx = dx / d; nz = dz / d; }
          const push = need - d, wa = A.decoy ? 0 : B.decoy ? 1 : 0.5, wb = 1 - wa;
          A.x -= nx * push * wa; A.z -= nz * push * wa; B.x += nx * push * wb; B.z += nz * push * wb;
        }
        if (!A.decoy) for (const h of heroes) { // never inside a hero (the hero is not pushed)
          const dx = A.x - h.x, dz = A.z - h.z, need = ((A.r || 0.4) + (h.r || 0.45)) * 0.9, d = Math.hypot(dx, dz);
          if (d < need) { const nx = d > 1e-4 ? dx / d : Math.cos(A.id), nz = d > 1e-4 ? dz / d : Math.sin(A.id); A.x = h.x + nx * need; A.z = h.z + nz * need; }
        }
      }
    }
    for (const m of L) if (!m.decoy) this.collide(m, false);
  }

  /* =============================================================== minion paths (v19) */

  /** Can a body of radius r go in a straight line from (x0, z0) to (x1, z1) without touching a solid tile? */
  lineClear(x0, z0, x1, z1, r) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.35)), rr = r * 0.9;
    for (let s = 1; s <= n; s++) {
      const x = x0 + ((x1 - x0) * s) / n, z = z0 + ((z1 - z0) * s) / n;
      if (this.solid(this.tileOf(x - rr), this.tileOf(z - rr)) || this.solid(this.tileOf(x + rr), this.tileOf(z - rr)) || this.solid(this.tileOf(x - rr), this.tileOf(z + rr)) || this.solid(this.tileOf(x + rr), this.tileOf(z + rr))) return false;
    }
    return true;
  }

  /** A* over the tiles from one point to another (solid tiles, towers and the cavern block; no cutting corners).
   *  Returns tile centres to walk through, or null. Stops next to the goal when the goal itself is solid. */
  gridPath(x0, z0, x1, z1) {
    const N = this.N, si = this.tileOf(x0), sj = this.tileOf(z0), gi = this.tileOf(x1), gj = this.tileOf(z1);
    if (!this.inGrid(si, sj) || !this.inGrid(gi, gj)) return null;
    const gSolid = this.solid(gi, gj), NN = N * N;
    if (!this._pg || this._pg.length < NN) { this._pg = new Float32Array(NN); this._pf = new Int32Array(NN); this._ps = new Uint32Array(NN); this._pstamp = 0; }
    const G = this._pg, from = this._pf, seen = this._ps; const stamp = ++this._pstamp;
    const open = [], push = (f, k) => { open.push([f, k]); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= f) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
    const hfn = (i, j) => { const dx = Math.abs(i - gi), dj = Math.abs(j - gj); return Math.max(dx, dj) + 0.414 * Math.min(dx, dj); };
    const sk = sj * N + si; G[sk] = 0; from[sk] = -1; seen[sk] = stamp; push(hfn(si, sj), sk);
    const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1], DW = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414];
    let end = -1, budget = Math.min(NN, 2500);
    while (open.length && budget-- > 0) {
      const [, k] = pop(), i = k % N, j = (k / N) | 0;
      if ((i === gi && j === gj) || (gSolid && Math.max(Math.abs(i - gi), Math.abs(j - gj)) <= 1)) { end = k; break; }
      for (let d = 0; d < 8; d++) {
        const a = i + DI[d], b = j + DJ[d];
        if (!this.inGrid(a, b) || this.solid(a, b)) continue;
        if (DI[d] && DJ[d] && (this.solid(a, j) || this.solid(i, b))) continue;
        const kk = b * N + a, g = G[k] + DW[d];
        if (seen[kk] === stamp && G[kk] <= g) continue;
        seen[kk] = stamp; G[kk] = g; from[kk] = k; push(g + hfn(a, b), kk);
      }
    }
    if (end < 0) return null;
    const pts = [];
    for (let k = end; k !== sk && k >= 0; k = from[k]) pts.push([this.tx(k % N), this.tx((k / N) | 0)]);
    pts.reverse();
    if (!gSolid) pts.push([x1, z1]);
    return pts;
  }

  /** Where a walking minion should head to reach (gx, gz): straight there when nothing is in the way, otherwise the
   *  furthest point of a tile path it can see. Paths are kept for a moment and redone when the goal moves. */
  steer(m, gx, gz) {
    if (m.fly || this.lineClear(m.x, m.z, gx, gz, m.r || 0.4)) { m.path = null; return [gx - m.x, gz - m.z]; }
    const gk = this.tileOf(gx) * 7919 + this.tileOf(gz);
    if (!m.path || m.pathKey !== gk || this.t > m.pathT + 0.8) { m.path = this.gridPath(m.x, m.z, gx, gz); m.pathKey = gk; m.pathT = this.t; m.pathI = 0; }
    const P = m.path;
    if (!P || !P.length) return [gx - m.x, gz - m.z];
    // skip ahead to the furthest point in sight (a few at most)
    let best = m.pathI || 0;
    for (let k = best; k < Math.min(P.length, best + 6); k++) if (this.lineClear(m.x, m.z, P[k][0], P[k][1], m.r || 0.4)) best = k;
    m.pathI = best;
    const [wx, wz] = P[best];
    if (Math.hypot(wx - m.x, wz - m.z) < 0.35 && best < P.length - 1) m.pathI = best + 1;
    return [wx - m.x, wz - m.z];
  }

  /* =============================================================== auras (v10) */

  /** Mana an aura reserves (flat) and drains a second: its own numbers plus every point in its branch (never less). */
  auraCost(P, list = this.songs(P)) {
    const out = { reserve: 0, drain: 0 };
    for (const id of list) { const sk = this.data.skills[id]; if (sk) { out.reserve += (sk.reserve || 0) + this.skillMod(P, sk, 'reserve'); out.drain += (sk.drain || 0) + this.skillMod(P, sk, 'drain'); } }
    return out;
  }
  /** The mana the hero can hold right now: the pool less the aura's reserve. */
  manaCap(P) { const h = P.hero; return Math.max(0, h.maxMana - (h.auraOn ? this.auraCost(P).reserve : 0)); }
  setAura(P, on, quiet) {
    const h = P.hero, sk = this.data.skills[P.auraId]; let two = on ? P.auraId2 : null;
    if (two && this.auraCost(P, [P.auraId, two]).reserve >= h.maxMana) { two = null; if (!quiet) this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: $x('Enough mana for one song only') }); }
    if (on && !sk) { if (!quiet) this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: $x('Pick an aura in the Active tab of the hero tree') }); return; }
    if (on && this.auraCost(P, [P.auraId]).reserve >= h.maxMana) { if (!quiet) this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: $x('Not enough mana to reserve for the aura') }); return; }
    h.auraOn = !!on; h.aura = on ? sk.id : null; h.aura2 = two;
    if (!quiet) this.emit({ k: 'aura', pid: P.pid, x: h.x, z: h.z, on: !!on, name: sk ? sk.name : '', color: sk ? sk.color : '#fff' });
  }
  /** Every hero (and, for the Anthem, every tower) in reach of an aura gets its effects; the same aura twice counts once (the strongest). */
  updateAuras() {
    for (const P of this.players.values()) P.auraFx = {};
    for (const m of this.minions.values()) m.auraFx = {}; // v18: auras and songs reach mercenaries and summons too
    const toMinions = (x, z, r, fx) => { for (const m of this.minions.values()) { if (m.down || m.decoy || Math.hypot(m.x - x, m.z - z) > r) continue; for (const [k, v] of Object.entries(fx)) if (!k.startsWith('tower')) m.auraFx[k] = Math.max(m.auraFx[k] || 0, v); } };
    this.towerAura = null;
    for (const P of this.players.values()) {
      const h = P.hero; if (!h.auraOn || h.dead) continue;
      for (const sk of [this.data.skills[h.aura], this.data.skills[h.aura2]]) { if (!sk) continue;
      const pw = 1 + this.skillMod(P, sk, 'power'), r = (sk.radius || 9) * (1 + this.skillMod(P, sk, 'area'));
      const fx = Object.fromEntries(Object.entries(sk.effects || {}).map(([k, v]) => [k, v * pw]));
      for (const Q of this.players.values()) {
        const o = Q.hero; if (o.dead || Math.hypot(o.x - h.x, o.z - h.z) > r) continue;
        for (const [k, v] of Object.entries(fx)) if (!k.startsWith('tower')) Q.auraFx[k] = Math.max(Q.auraFx[k] || 0, v);
      }
      toMinions(h.x, h.z, r, fx);
      if (fx.towerRate || fx.towerDamage) (this.towerAura = this.towerAura || []).push({ x: h.x, z: h.z, r, rate: fx.towerRate || 0, damage: fx.towerDamage || 0 });
      }
    }
    // a Bard mercenary's songs (v16: she switches between her two; an empowered song is always on) and a Cleric's blessing
    for (const m of this.minions.values()) {
      if (!m.merc || m.down) continue;
      const st = m.mst || {}, on = [];
      const songs = (m.skills || []).filter((s) => s.kind === 'song');
      if (songs.length) {
        const plain = songs.filter((s) => !s.empowered);
        if (plain.length) { const hold = (k) => 12 * (1 + (st[`mskill_${k.key}_hold`] || 0)); const cyc = plain.reduce((a, k) => a + hold(k), 0); let t = (this.t + m.id * 3.1) % cyc; for (const k of plain) { if (t < hold(k)) { on.push(k); break; } t -= hold(k); } }
        for (const k of songs) if (k.empowered) on.push(k);
        m.singing = on.map((k) => k.key).join(',');
      }
      const list = on.map((k) => ({ sk: this.data.skills[k.spec.song], pw: 0.8 * (1 + (st[`mskill_${k.key}_power`] || 0) + ((k.stats || {}).power || 0)), r: (this.data.skills[k.spec.song] || {}).radius * (1 + (st[`mskill_${k.key}_area`] || 0)) || 9 }));
      m.songR = list.reduce((a, q) => Math.max(a, q.r), 0); // (for the notes on screen)
      if (m.bless && m.bless.until > this.t && m.bless.sk) list.push({ sk: m.bless.sk, pw: m.bless.power, r: m.bless.r });
      for (const { sk, pw, r } of list) {
      if (!sk) continue;
      toMinions(m.x, m.z, r, Object.fromEntries(Object.entries(sk.effects || {}).map(([k, v]) => [k, v * pw])));
      for (const Q of this.players.values()) { const o = Q.hero; if (o.dead || Math.hypot(o.x - m.x, o.z - m.z) > r) continue; for (const [k, v] of Object.entries(sk.effects || {})) if (!k.startsWith('tower')) Q.auraFx[k] = Math.max(Q.auraFx[k] || 0, v * pw); }
      }
    }
  }
  auraMult(P, k) { return 1 + ((P.auraFx || {})[k] || 0); }

  /* =============================================================== class dodge skills (v10): the dodge button */

  /** v42: what hangs on the back comes into the hands. */
  drawBack(h) { if (!(h.drawnUntil > this.t)) h.drawnAt = this.t; h.drawnUntil = this.t + (((this.G.hero || {}).back || {}).time || 1.5); }
  backSlow(h) { return (h.drawnUntil > this.t && !h.backFree ? 1 - (((this.G.hero || {}).back || {}).slow || 0) : 1) * (h.block ? 1 - h.block.slow : 1) * (h.cross && h.cross.mode === 'fly' ? 0 : 1) * (h.flung && h.flung.pace ? h.flung.pace : 1) * (h.flungOff && h.flungOff.pace ? h.flungOff.pace : 1); } // (v43: and while blocking; v49: not a step while the cross flies home)

  /** The dodge: the class's own skill (Shield Charge, Power of Earth, Escape, Spinning Dance, Blast), or a plain sidestep
   *  when the hero lacks the gear for it or the mana. */
  heroDodge(P, input) {
    const h = P.hero, data = this.data, sk = data.skills[P.moveSkill]; if (h.cross) return;
    let dx = input.mx || 0, dz = input.mz || 0;
    if (Math.hypot(dx, dz) < 0.05) { dx = Math.cos(h.face); dz = Math.sin(h.face); }
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let why = sk ? weaponNeed(data, this.gearOf(P), P.classId, sk) : 'none';
    const cost = sk ? this.skillCost(P, sk) : 0;
    if (!why && h.mana < cost) why = $x('Not enough mana');
    if (why) { if (sk && !(h.noDodgeAt > this.t - 4)) { h.noDodgeAt = this.t; this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: $x('{0}: sidestep', why) }); } return this.heroDash(P, { mx: dx, mz: dz }); }
    h.mana -= cost;
    const mod = (k) => this.skillMod(P, sk, k), st = P.stats, M = mastery(st, sk);
    if (P.backSk && P.backSk.has(sk.id)) this.drawBack(h);
    if (sk.type === 'beastrage') return this.beastRage(P, sk, M);
    if (sk.type === 'sanctuary') { this.emit({ k: 'heroAtk', pid: P.pid, skill: sk.id, face: h.face, x: h.x, z: h.z, sound: sk.sound }); return this.sanctuary(P, sk); } // v49 (Nun)
    if (sk.type === 'qiburst') { this.emit({ k: 'heroAtk', pid: P.pid, skill: sk.id, face: h.face, x: h.x, z: h.z, sound: sk.sound }); return this.qiBurst(P, sk); } // v58 (Monk)
    h.cd.dash = sk.cooldown * factor(mod('cooldown'));
    h.face = Math.atan2(dz, dx);
    const ty = sk.damageType || 'physical';
    const mkHit = (dmg, kb) => ({ mainShare: 1, pierceArm: st.armourPierce || 0, pierceFlat: st.armourPierceFlat || 0, dmg: dmg * (this.heroDamageMult(P, sk) / (st.attackDamage || 1)) * (1 + mod('damage') + M.dmg) * (st[typeDamageStat(ty)] || 1), // v24: the mastery of its school counts for a dodge skill too
      type: ty, crit: (st.critChance || 0) + M.crit, critMul: 1.5 + (st.critDamage || 0) + M.critDmg, kb: kb || 0, src: 'hero', pid: P.pid, skill: sk.id, attack: schoolOf(sk) === 'attack', extra: [], ce: hitExtras(st, ty).ce });
    const dashTo = (dist, dur) => { h.dashT = dur; h.dashVx = dx * dist / dur; h.dashVz = dz * dist / dur; h.invuln = Math.max(h.invuln, dur + 0.1); };
    const buffFor = (o) => { const pw = 1 + mod('power'); h.mbuff = { until: this.t + (sk.duration || 0.2) + (sk.buffTime || 2) * (1 + mod('duration')), guard: ((o.guard || 0) + mod('guard')) * pw, dodge: ((o.dodge || 0) + mod('dodge')) * pw, as: ((o.as || 0) + mod('as')) * pw, crit: ((o.crit || 0) + mod('crit')) * pw, color: sk.color, name: sk.name }; };
    this.emit({ k: 'heroAtk', pid: P.pid, skill: sk.id, face: h.face, x: h.x, z: h.z, sound: sk.sound });
    switch (sk.type) {
      case 'charge': { // Shield Charge: shove aside along the way, then a shockwave
        const dist = sk.distance * (1 + mod('distance')), ar = 1 + mod('area') + M.area, kb = 1 + mod('kb');
        dashTo(dist, sk.duration);
        h.dashStrike = { hit: mkHit(sk.damage, sk.sideKb * kb), w: sk.width * ar, hitSet: new Set(), quake: mod('quake') > 0 ? (() => { const q = mkHit(sk.damage * 0.5 * (1 + 0.12 * (mod('quake') - 1)), 0.35); return { ...q, type: 'seismic', dmg: q.dmg * (st.seismicDamage || 1) / (st[typeDamageStat(ty)] || 1), ce: hitExtras(st, 'seismic').ce, r: 1.8 * (1 + M.area) }; })() : null }; // v80: Rolling Thunder
        this.emit({ k: 'streak', x: h.x, z: h.z, face: h.face, len: dist, w: sk.width * ar, color: sk.color });
        h.dashEnd = () => {
          const r = sk.blastRadius * ar, hit = mkHit(sk.blastDamage, sk.blastKb * kb);
          this.emit({ k: 'slam', x: h.x, z: h.z, r, color: sk.color });
          for (const e of this.enemiesNear(h.x, h.z, r)) if (Math.hypot(e.x - h.x, e.z - h.z) < r + e.r) this.damageEnemy(e, hit, h.x, h.z);
          const wd = mod('ward'); if (wd > 0) { const dur = 5 + 0.25 * (wd - 1), lure = mod('lure') > 0; h.rampart = { until: this.t + dur, flat: 6 + 2 * (wd - 1), lure }; this.emit({ k: 'rampart', pid: P.pid, x: h.x, z: h.z, dur, lure: lure ? 1 : 0 }); this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: this.data.skilltree.mv_charge_ward.name, color: '#ffffff', dur, own: true }); } // v80: Rampart
        };
        break;
      }
      case 'earthwall': { // Power of Earth: a line of rock walls across your path, a blast that throws monsters back
        const n = (sk.length || 3) + this.rollCount(mod('count')), px = -dz, pz = dx, T = this.tile;
        const cx = h.x + dx * (sk.ahead || 2.2), cz = h.z + dz * (sk.ahead || 2.2), done = new Set(), struck = new Set();
        const hit = mkHit(sk.damage, sk.kb * (1 + mod('kb'))), r = sk.radius * (1 + mod('area') + M.area);
        const life = (sk.life || 3) * (1 + mod('duration')), hp = (sk.wallHp || 150) * (1 + mod('hp')) * (1 + 0.04 * (h.level - 1));
        for (let k = 0; k < n; k++) {
          const off = (k - (n - 1) / 2) * T, x = cx + px * off, z = cz + pz * off, i = this.tileOf(x), j = this.tileOf(z), key = j * this.N + i;
          if (done.has(key) || !this.inGrid(i, j) || this.cells[key] !== FREE) continue;
          if (this.heroes().some((o) => Math.abs(o.x - this.tx(i)) < T / 2 + o.r && Math.abs(o.z - this.tx(j)) < T / 2 + o.r)) continue;
          done.add(key);
          const wx = this.tx(i), wz = this.tx(j);
          // monsters standing there are thrown clear first
          for (const e of this.enemies.values()) if (Math.abs(e.x - wx) < T / 2 + e.r && Math.abs(e.z - wz) < T / 2 + e.r) { e.x += dx * (T * 0.9); e.z += dz * (T * 0.9); }
          if (this.data.towers.earth_wall) {
            const t = this.makeTower({ id: this.nextId++, type: 'earth_wall', i, j, owner: P.pid, invested: 0, built: this.t });
            this.recalcTower(t, true); t.maxHp = t.hp = hp; t.expires = this.t + life; t.summoned = true;
            this.placeTower(t);
            this.emit({ k: 'build', id: t.id, pid: P.pid, x: t.x, z: t.z, type: 'earth_wall', quiet: true });
          }
          this.emit({ k: 'boom', x: wx, z: wz, r, color: sk.color, small: true });
          for (const e of this.enemiesNear(wx, wz, r)) if (!struck.has(e.id) && Math.hypot(e.x - wx, e.z - wz) < r + e.r) { struck.add(e.id); this.damageEnemy(e, hit, wx - dx, wz - dz); }
        }
        this.pathT = Math.min(this.pathT || 0, 0.1);
        break;
      }
      case 'escape': { // Escape: a long quick dash, then a moment of guard / dodge, and a little health
        dashTo(sk.distance * (1 + mod('distance')), sk.duration);
        buffFor({ guard: sk.guard, dodge: sk.dodge });
        if (mod('heal') > 0) { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * mod('heal')); this.emit({ k: 'heal', pid: P.pid, x: h.x, z: h.z, v: Math.round(h.maxHp * mod('heal')) }); }
        this.emit({ k: 'dash', pid: P.pid, x: h.x, z: h.z, sound: sk.sound });
        this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: sk.name, color: sk.color, dur: h.mbuff.until - this.t, own: true });
        break;
      }
      case 'spindance': { // Spinning Dance: spin away nicking monsters, then faster attacks and sharper crits
        const dist = sk.distance * (1 + mod('distance'));
        dashTo(dist, sk.duration);
        h.dashStrike = { hit: mkHit(sk.damage, 0), w: sk.width * (1 + mod('area') + M.area), hitSet: new Set() };
        buffFor({ as: sk.attackSpeed, crit: sk.crit });
        this.emit({ k: 'spinWind', pid: P.pid, x: h.x, z: h.z, r: h.dashStrike.w, dur: sk.duration, color: sk.color }); // v47: the whirl shows how far the blades reach
        this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: sk.name, color: sk.color, dur: h.mbuff.until - this.t, own: true });
        break;
      }
      case 'blast': { // Blast: stun everything around; Shove knocks some back; deep nodes heal heroes in it
        const r = sk.radius * (1 + mod('area') + M.area), stun = sk.stun * (1 + mod('stun')), kbC = (sk.kbChance || 0) + mod('kbChance');
        const hit = mkHit(sk.damage, 0), hitKb = mkHit(sk.damage, sk.kb * (1 + mod('kb')));
        h.invuln = Math.max(h.invuln, 0.25);
        this.emit({ k: 'boom', x: h.x, z: h.z, r, color: sk.color });
        this.emit({ k: 'swing', pid: P.pid, x: h.x, z: h.z, face: h.face, range: r, arc: 360, color: sk.color, ring: true });
        for (const e of this.enemiesNear(h.x, h.z, r)) if (Math.hypot(e.x - h.x, e.z - h.z) < r + e.r) { this.damageEnemy(e, Math.random() < kbC ? hitKb : hit, h.x, h.z); if (this.enemies.has(e.id)) this.stunEnemy(e, stun); }
        const hl = mod('heal'), mn = mod('manaHeal');
        if (hl > 0 || mn > 0) for (const Q of this.players.values()) { const o = Q.hero; if (o.dead || Math.hypot(o.x - h.x, o.z - h.z) > r + o.r) continue; if (hl > 0) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * hl); if (mn > 0) o.mana = Math.min(this.manaCap(Q), o.mana + o.maxMana * mn); this.emit({ k: 'heal', pid: Q.pid, x: o.x, z: o.z, v: Math.round(o.maxHp * hl) }); }
        break;
      }
      case 'decoy': { // Effigy (Summoner): leave a straw double behind that monsters go for, and hop backwards
        const ex = h.x, ez = h.z, hp = h.maxHp * (sk.decoyHp || 0.4) * (1 + mod('hp'));
        const m = { id: this.nextId++, owner: P.pid, kind: sk.id, decoy: true, born: this.t, until: this.t + (sk.life || 4) * (1 + mod('duration')), x: ex, z: ez, face: h.face, r: h.r || 0.45, inside: true,
          hp, maxHp: hp, taunt: (sk.taunt || 7) * (1 + mod('area')), moving: 0, act: 0, color: sk.color, classId: P.classId,
          burst: mod('damage') > 0 ? mkHit(sk.damage || 14, 0) : null };
        for (const o of [...this.minions.values()]) if (o.owner === P.pid && o.decoy) this.minions.delete(o.id); // one effigy at a time
        this.minions.set(m.id, m);
        this.emit({ k: 'minionSpawn', id: m.id, kind: sk.id, x: ex, z: ez, color: sk.color, decoy: true });
        // hop back: away from the nearest monster (else back from where you were going)
        { const ne = this.nearestEnemy(h.x, h.z, 12); if (ne) { const l2 = Math.hypot(h.x - ne.x, h.z - ne.z) || 1; dx = (h.x - ne.x) / l2; dz = (h.z - ne.z) / l2; } else { dx = -dx; dz = -dz; } }
        h.face = Math.atan2(-dz, -dx);
        h.dashT = sk.duration; h.dashVx = dx * sk.distance * (1 + mod('distance')) / sk.duration; h.dashVz = dz * sk.distance * (1 + mod('distance')) / sk.duration; h.invuln = Math.max(h.invuln, sk.duration + 0.15);
        this.emit({ k: 'dash', pid: P.pid, x: h.x, z: h.z, sound: sk.sound });
        break;
      }
      case 'quickfix': this.quickFix(P, sk, mkHit, dashTo); break; // v37 (Engineer)
      default: return this.heroDash(P, { mx: dx, mz: dz });
    }
  }

  /* ------------------------------------------------------------- Beast Rage and the roars (v29) */

  /** Beast Rage (Beastmaster's dodge): a roar sends out a shockwave of physical and arcane damage, then she grows: more reach and damage, slower blows. */
  beastRage(P, sk, M) {
    const h = P.hero, st = P.stats, mod = (k) => this.skillMod(P, sk, k), R = sk.rage || {};
    if (h.rage) this.endRage(P);
    h.cd.dash = sk.cooldown * factor(mod('cooldown'));
    h.act = { skill: sk.id, t: 0, dur: 0.7, slow: 0.85 };
    h.invuln = Math.max(h.invuln, sk.invuln || 0.5); // the "dodge" of it: nothing hurts her while she roars
    const hd = this.heroDamageMult(P, sk) / (st.attackDamage || 1), A = mastery(st, { school: 'attack' }), S = mastery(st, { school: 'spell' }), wave = 1 + mod('damage');
    const phys = sk.damage * hd * (1 + A.dmg) * wave * (st.physicalDamage || 1), arc = sk.magic * hd * (1 + S.dmg) * wave * (st.arcaneDamage || 1); // Attack Mastery helps the blow, Spell Mastery the magic
    const hit = { mainShare: 1, pierceArm: st.armourPierce || 0, pierceFlat: st.armourPierceFlat || 0, dmg: phys, type: 'physical', crit: (sk.critChance || 0) + (st.critChance || 0) + Math.max(A.crit, S.crit), critMul: 1.5 + (st.critDamage || 0) + Math.max(A.critDmg, S.critDmg), kb: sk.kb || 0, src: 'hero', pid: P.pid, skill: sk.id, attack: true, extra: [{ type: 'arcane', share: arc / Math.max(0.01, phys) }], ce: hitExtras(st, 'physical').ce };
    const r = sk.radius * (1 + M.area) * (1 + mod('wave'));
    this.emit({ k: 'heroAtk', pid: P.pid, skill: sk.id, face: h.face, x: h.x, z: h.z, sound: sk.sound });
    this.emit({ k: 'roar', pid: P.pid, x: h.x, z: h.z, r, color: sk.color });
    for (const e of this.enemiesNear(h.x, h.z, r)) if (Math.hypot(e.x - h.x, e.z - h.z) < r + e.r) this.damageEnemy(e, hit, h.x, h.z);
    const dur = (sk.duration || 5) * (1 + mod('duration')), size = mod('area'), slow = (R.slow || 0) + mod('slow'), pw = 1 + mod('power');
    const g = { until: this.t + dur, name: sk.name, color: sk.color, area: (R.area || 0) * pw + size, dmg: ((R.damage || 0) + mod('might')) * pw, flat: (R.flat || 0) + mod('flat'), guard: (R.guard || 0) + mod('guard'), as: 1 / (1 + slow) - 1, grow: Math.min(sk.maxGrow || 1.9, 1 + (R.grow || 0.2) + size * (R.growShare || 1)), hp: mod('hp'), mana: mod('manaPool') };
    h.rage = g;
    if (g.hp > 0) { h.bonusHp = g.hp; h.maxHp += g.hp; h.hp += g.hp; }
    if (g.mana > 0) { h.bonusMana = g.mana; h.maxMana += g.mana; h.mana += g.mana; }
    this.emit({ k: 'grow', pid: P.pid, dur, scale: g.grow });
    this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: sk.name, color: sk.color, dur, own: true });
  }
  endRage(P) {
    const h = P.hero; h.rage = null;
    if (h.bonusHp) { h.maxHp -= h.bonusHp; h.hp = Math.min(h.hp, h.maxHp); h.bonusHp = 0; }
    if (h.bonusMana) { h.maxMana -= h.bonusMana; h.mana = Math.min(h.mana, h.maxMana); h.bonusMana = 0; }
    this.emit({ k: 'grow', pid: P.pid, dur: 0, scale: 1 });
  }
  /** Beast Calling, Primal Rage: a roar that strengthens her (and, for a call, the heroes who hear it). */
  roarBuff(P, sk, area) {
    const h = P.hero, mod = (k) => this.skillMod(P, sk, k), dur = (sk.duration || 8) * (1 + mod('duration')), r = (sk.radius || 8) * area;
    this.emit({ k: 'roar', pid: P.pid, x: h.x, z: h.z, r, color: sk.color, soft: true });
    const tell = (Q) => this.emit({ k: 'buff', pid: Q.pid, x: Q.hero.x, z: Q.hero.z, name: sk.name, color: sk.color, dur, own: true });
    if (sk.call) for (const Q of this.players.values()) { const o = Q.hero; if (o.dead || (Q !== P && Math.hypot(o.x - h.x, o.z - h.z) > r)) continue; o.call = { until: this.t + dur, dmg: sk.call * (1 + mod('damage')) }; tell(Q); }
    if (sk.ward) { h.ward = { until: this.t + dur, type: sk.ward.type, share: sk.ward.share, flat: (sk.ward.flat || 0) + mod('guard') }; tell(P); }
  }

  /** The plain sidestep. */
  heroDash(P, input) {
    const h = P.hero, sk = this.data.skills.dash || { distance: 5, duration: 0.2, cooldown: 4 };
    let dx = input.mx || 0, dz = input.mz || 0;
    if (Math.hypot(dx, dz) < 0.05) { dx = Math.cos(h.face); dz = Math.sin(h.face); }
    const l = Math.hypot(dx, dz) || 1;
    const dist = sk.distance;
    h.dashT = sk.duration; h.dashVx = (dx / l) * dist / sk.duration; h.dashVz = (dz / l) * dist / sk.duration;
    h.invuln = Math.max(h.invuln, sk.duration + 0.05);
    h.cd.dash = sk.cooldown;
    h.face = Math.atan2(dz, dx);
    this.emit({ k: 'dash', pid: P.pid, x: h.x, z: h.z, sound: sk.sound });
  }

  manaRegen(P) {
    const lv = (this.G.hero && this.G.hero.perLevel) || {};
    return (P.stats.manaRegen || 0) * (1 + (lv.manaRegen || 0) * (P.hero.level - 1));
  }

  /** Mana one attack costs: the attack's own cost plus what the damage passives add, times the cost cuts. */
  attackCost(P, sk) { return Math.max(0, ((sk.mana || 0) + (P.stats.attackManaCost || 0)) * (P.stats.manaCost || 1) * factor(mastery(P.stats, sk).cost)); }

  /** A per-skill bonus from the active skill tree (skill_<id>_<what>, all "add"). */
  skillMod(P, sk, what) { return (P.stats && P.stats[`skill_${sk.id}_${what}`]) || 0; }
  /** Mana an active skill costs: its own cost; Focus makes it cheaper, damage points a little dearer. */
  skillCost(P, sk) { return Math.max(0, (sk.mana || 0) * this.bowPrice(P, sk) * factor(this.skillMod(P, sk, 'mana') + mastery(P.stats, sk).cost)) * shieldCost(this.shieldOf(P)); }

  /** The hero's attack towards aim ({x, z} or null: the nearest enemy, else straight ahead). Costs mana; with too little, a weak free attack. */
  heroUse(P, sk, aim, isSkill = false) {
    const h = P.hero, st = P.stats, H = this.G.hero || {}, M = mastery(st, sk); // v24: Attack or Spell Mastery, whichever fits this skill or basic attack
    let tx, tz;
    if (aim) { tx = aim.x; tz = aim.z; } else {
      const rg0 = (sk.range || 6) + 2, t = (sk.type === 'projectile' && this.heroTarget(h.x, h.z, rg0, true)) || this.heroTarget(h.x, h.z, rg0, FROM_ABOVE.has(sk.type) ? 'high' : false);
      if (t) { tx = t.x; tz = t.z; } else { tx = h.x + Math.cos(h.face) * 3; tz = h.z + Math.sin(h.face) * 3; }
    }
    const face = Math.atan2(tz - h.z, tx - h.x);
    h.face = face;
    const pb = h.pbuff && h.pbuff.until > this.t ? h.pbuff : null; // a battle buff from the mana potion
    const mb = h.mbuff && h.mbuff.until > this.t ? h.mbuff : null; // Spinning Dance
    const rg = h.rage && h.rage.until > this.t ? h.rage : null; // v29: Beast Rage: bigger, stronger, slower
    const as = st.attackSpeed * this.wrathOf(h, 'attackSpeed') * (rg ? 1 + rg.as : 1) * (this.buff ? 1 + (this.buff.attackSpeed || 0) : 1) * (pb && pb.stat === 'attackSpeed' ? 1 + pb.value : 1) * (mb ? 1 + (mb.as || 0) : 1) * (this.qiOf(h) ? 1 + h.qi.as : 1) * (h.infuse && h.infuse.until > this.t ? 1 + h.infuse.as : 1) * (this.auraMult ? this.auraMult(P, 'attackSpeed') : 1);
    const ms = isSkill ? this.shieldOf(P) : null; // v62: behind a Mana Shield
    const cd = isSkill ? sk.cooldown * this.bowPace(P, sk) * (st.cooldown || 1) * factor(this.skillMod(P, sk, 'cooldown') + M.cd) * (ms ? factor(-ms.quick) : 1) / (rg ? 1 + rg.as : 1) : (sk.cooldown / as) * factor(M.cd);
    if (isSkill) { h.cd[sk.id] = cd; if (P.backSk && P.backSk.has(sk.id)) this.drawBack(h); } else { h.cd.attack = cd; h.drawnUntil = 0; } // v42: a normal attack: back to the weapon in hand
    h.act = { skill: sk.id, t: 0, dur: Math.min(0.5, Math.max(0.18, (isSkill ? 0.6 : cd) * 0.8)), slow: isSkill ? 0.5 : 0.2 };
    if (sk.roar) { h.act.dur = 0.7; h.act.slow = 0.8; }
    const BW = !isSkill && sk.type === 'melee' ? this.heavyBlow(P, cd) : null; if (BW) { h.act.dur = Math.max(h.act.dur, BW.land + 0.1); h.act.slow = 0.4; } // v52: a great cross: the blow lands when the swing gets there
    const cost = isSkill ? 0 : this.attackCost(P, sk), weak = !isSkill && h.mana < cost;
    if (!isSkill && !weak) h.mana -= cost;
    else if (isSkill) { /* paid by the caller */ } else if (!(h.noManaAt > this.t - 3)) { h.noManaAt = this.t; this.emit({ k: 'noMana', pid: P.pid, x: h.x, z: h.z }); }
    const ty = sk.damageType || 'physical', hx = hitExtras(st, ty);
    const area = isSkill ? 1 + this.skillMod(P, sk, 'area') + M.area + (rg ? rg.area : 0) : 1, more = isSkill ? this.skillMod(P, sk, 'count') : 0;
    const aArea = isSkill ? 1 : 1 + M.area + (rg ? rg.area : 0); // the basic attack's reach and blasts
    const dm = (isSkill ? this.heroDamageMult(P, sk) / (st.attackDamage || 1) * (1 + this.skillMod(P, sk, 'damage') + M.dmg) * (ms ? 1 + ms.dmg : 1) : this.heroDamageMult(P, sk) * (1 + M.dmg)) * (st[typeDamageStat(ty)] || 1) // + the tree's bonus for this damage type
      * (rg ? 1 + rg.dmg : 1) * (isSkill && st.clawSkill && (sk.weapon || []).includes('claw') ? 1 + st.clawSkill : 1) * (isSkill && st.bladeBow && (sk.weapon || []).includes('melee') ? 1 + st.bladeBow : 1); // v29: Beast Rage; claws make claw skills stronger
    const wk = weak ? (H.weakAttack === undefined ? 0.4 : H.weakAttack) : 1;
    let base = (sk.damage || 0) * dm * (BW ? BW.damage || 1 : 1);
    if (rg && rg.flat && sk.damage) base += rg.flat * this.heroDamageMult(P, sk) * (st[typeDamageStat(ty)] || 1);
    const extra = weak ? [] : hx.extra.slice();
    // flat damage of each type (element branches): raised by the damage bonuses; part of the attack, or an extra hit of that type
    const flats = [];
    for (const t of TYPES) { const f = (st[t + 'Flat'] || 0) + ((P.auraFx || {})[t + 'Flat'] || 0); if (f > 0) flats.push([t, f * this.heroDamageMult(P, sk) * (st[typeDamageStat(t)] || 1)]); }
    for (const [t, f] of flats) if (t === ty) base += f;
    for (const [t, f] of flats) if (t !== ty && base > 0) extra.push({ type: t, share: f / base });
    // conversion (items such as the Ember Blade): part of the damage becomes another type
    let mainShare = 1;
    const cap1 = (x) => x[0].toUpperCase() + x.slice(1);
    for (const t of TYPES) {
      if (t === ty) continue;
      const conv = st['convert' + cap1(ty) + cap1(t)] || 0, c0 = Math.min(mainShare, conv), c = c0 > 0 ? c0 + Math.max(0, conv - 1) : 0; // v42: 120% = all of it, and a fifth more
      if (c > 0) { mainShare -= c0; extra.push({ type: t, share: c * (st[typeDamageStat(t)] || 1) / (st[typeDamageStat(ty)] || 1) }); }
    }
    if (pb && pb.stat === 'elemental') extra.push({ type: pb.el, share: pb.value });
    for (const q of sk.also ? [].concat(sk.also) : []) extra.push({ type: q.type, share: q.share * (st[typeDamageStat(q.type)] || 1) / (st[typeDamageStat(ty)] || 1) }); // v37: a skill of two damage types (Slam)
    const hit = { mainShare, pierceArm: st.armourPierce || 0, pierceFlat: st.armourPierceFlat || 0, dmg: base * wk, type: ty, crit: weak ? 0 : (sk.critChance || 0) + st.critChance + (pb && pb.stat === 'critChance' ? pb.value : 0) + (mb ? mb.crit || 0 : 0), critMul: (sk.critMultiplier || 1.5) + st.critDamage, kb: sk.knockback || 0, src: 'hero', pid: P.pid, skill: sk.id, extra, ce: hx.ce, attack: schoolOf(sk) === 'attack', basic: !isSkill };
    if (!isSkill && !weak) hit.crit += (st.basicCrit || 0) + M.crit; // the Basic Attack branch's crit passives: the basic attack only
    if (!isSkill) hit.critMul += M.critDmg;
    // v19: a skill's own crit nodes, the mastery's, and its ailments (chill, freeze, stun) made longer or likelier
    if (isSkill) { hit.crit += this.skillMod(P, sk, 'crit') + M.crit; hit.critMul += this.skillMod(P, sk, 'critDamage') + M.critDmg; }
    if (BW && BW.kb) hit.kb *= BW.kb;
    const ail = 1 + M.ail;
    const slowDur = sk.slow ? sk.slow.duration * ail * (1 + (isSkill ? this.skillMod(P, sk, 'chill') : 0)) : 0;
    const frzChance = sk.freeze ? sk.freeze.chance + (isSkill ? this.skillMod(P, sk, 'freezeChance') : 0) : 0;
    const frzDur = sk.freeze ? sk.freeze.duration * ail * (1 + (isSkill ? this.skillMod(P, sk, 'freezeDuration') : 0)) : 0;
    const stunDur = sk.stun ? sk.stun * ail * (1 + (isSkill ? this.skillMod(P, sk, 'stun') : 0)) : 0;
    const brittle = isSkill ? this.skillMod(P, sk, 'brittle') : 0; // more damage to chilled or frozen monsters
    if (isSkill) { // v20: the skill's own crit ailment nodes (stronger/longer effect of its type, and Overwhelm) and poison Virulence
      const ap = this.skillMod(P, sk, 'ailment'), ov = this.skillMod(P, sk, 'overwhelm'), vir = this.skillMod(P, sk, 'dot');
      if (ap || ov) { const ce = hit.ce || {}; hit.ce = { ...ce, eff: (ce.eff || 0) + ov, pow: { ...(ce.pow || {}), [ty]: ((ce.pow || {})[ty] || 0) + ap } }; }
      if (vir) { hit.dotMul = 1 + vir; hit.dotFast = 1 + vir * 0.625; }
    }
    this.qiHit(P, sk, hit, st); // v58
    if (ms) hit.crit += ms.crit; if (!weak) this.infuseHit(P, sk, hit, st, isSkill); // v62
    if (isSkill) { const ap = this.skillMod(P, sk, 'pierceArm'); if (ap) hit.pierceArm = Math.min(1, hit.pierceArm + ap); if (sk.slow && sk.type === 'projectile') hit.chill = { amt: sk.slow.amount, dur: slowDur }; }
    const vsWound = (sk.vsWounded || 0) + (isSkill ? this.skillMod(P, sk, 'tear') : 0); // Tearing Claws: more damage to wounded monsters
    if (sk.roar && sk.type === 'melee') this.emit({ k: 'roar', pid: P.pid, x: h.x, z: h.z, r: sk.range * area, color: sk.color });
    const range = (BW ? BW.range || 1 : 1) * (isSkill ? (sk.range || 2) * (sk.type === 'melee' ? area : 1) : (sk.range || 2) * (st.attackRange || 1) * (sk.type === 'melee' ? aArea : 1));
    if (P.merc) { hit.merc = true; this.emit({ k: 'minionAtk', id: P.mercId, face, ranged: true }); } // a mercenary casting (v16): its own swing, not the hero's
    else this.emit({ k: 'heroAtk', pid: P.pid, skill: sk.id, face, x: h.x, z: h.z, sound: BW ? 'swing' : sk.sound, ...(BW ? { a: BW.anim, ad: Math.round(BW.time * 1000) / 1000 } : {}) });
    if (!isSkill && !weak && !P.merc && (st.ghostDagger > 0 || st.fifthBlow > 0)) this.afterBasic(P, sk, face, tx, tz, range); // v80
    switch (sk.type) {
      case 'melee': {
        const pulses = (sk.pulses || 1) + (isSkill ? this.rollCount(more) : weak ? 0 : this.rollCount(st.extraHits || 0));
        const arc = Math.min(360, ((BW && BW.arc) || sk.arc || 120) + (isSkill ? 0 : st.attackArc || 0)), splash = isSkill || weak ? 0 : (st.splash || 0) * aArea;
        const worn = P.equip;
        for (let p = 0; p < pulses; p++) {
          const fire = () => {
            this.emit({ k: 'swing', pid: P.pid, x: h.x, z: h.z, face: h.face, range, arc, color: sk.color, ring: sk.hitEffect === 'ring', skill: sk.id, type: ty, ...(BW ? { heavy: BW.kind || 'swing', sound: sk.sound } : {}) });
            const struck = [];
            for (const e of [...this.enemies.values()]) {
              const d = Math.hypot(e.x - h.x, e.z - h.z);
              if (d > range + e.r || (this.heights && !this.sameLevel(h.x, h.z, e.x, e.z))) continue;
              if (arc < 360 && Math.abs(angDiff(Math.atan2(e.z - h.z, e.x - h.x), h.face)) > (arc * Math.PI) / 360 + 0.15) continue;
              const cold = brittle > 0 && (e.frozenUntil > this.t || e.slowUntil > this.t), torn = vsWound > 0 && e.woundUntil > this.t, mul = (cold ? 1 + brittle : 1) * (torn ? 1 + vsWound : 1);
              this.damageEnemy(e, mul > 1 ? { ...hit, dmg: hit.dmg * mul } : hit, h.x, h.z); struck.push(e);
              if (sk.wound && this.enemies.has(e.id)) this.woundEnemy(e, hit.dmg / Math.max(1, e.maxHp), hit.ce, 1 + (isSkill ? this.skillMod(P, sk, 'wound') : 0)); // Rending Roar: wounds for sure
              if (sk.slow) this.slowEnemy(e, sk.slow.amount, slowDur);
              if (sk.freeze && Math.random() < frzChance) this.freezeEnemy(e, frzDur * Math.max(1, frzChance));
              if (sk.stun) this.stunEnemy(e, stunDur);
            }
            // Shockwave: each struck monster bursts around itself (half damage)
            if (splash > 0) for (const e of struck) { const x = e.x, z = e.z; this.emit({ k: 'boom', x, z, r: splash, color: sk.color }); for (const q of this.enemiesNear(x, z, splash)) if (q !== e && Math.hypot(q.x - x, q.z - z) < splash + q.r) this.damageEnemy(q, { ...hit, dmg: hit.dmg * 0.5, kb: 0 }, x, z, { noFx: true }); }
          };
          if (BW) this.pending.push({ t: this.t + BW.land + p * 0.15, fn: () => { if (!h.dead && P.equip === worn && !(h.cross && h.cross.mode !== 'up')) fire(); } }); // (not if the weapon has left her hands meanwhile; v57: a second great cross from her back strikes while the first one stands)
          else if (p === 0) fire(); else this.pending.push({ t: this.t + p * (sk.pulseGap || 0.15), fn: fire });
        }
        break;
      }
      case 'projectile': {
        const n = (sk.amount || 1) + (isSkill ? this.rollCount(more) : weak ? 0 : this.rollCount(st.extraProj || 0));
        const reach = 1 + (isSkill ? this.skillMod(P, sk, 'reach') : 0), splinter = isSkill ? this.skillMod(P, sk, 'splinter') : 0; // v62: Ice Lance
        const spread = (Math.max(sk.spread || 0, n > 1 ? 10 * (n - 1) : 0) * Math.PI) / 180;
        const ex = isSkill ? (sk.explode ? { r: sk.explode.radius * area, mul: sk.explode.damage } : null)
          : sk.explode ? { r: (sk.explode.radius + (weak ? 0 : st.splash || 0)) * aArea, mul: sk.explode.damage } : (!weak && st.splash > 0 ? { r: st.splash * aArea, mul: 0.5 } : null);
        for (let i = 0; i < n; i++) {
          const a = face + (n > 1 ? -spread / 2 + (spread * i) / (n - 1) : 0);
          this.projs.push({ owner: 'hero', pid: P.pid, x: h.x + Math.cos(a) * 0.6, z: h.z + Math.sin(a) * 0.6, y: 1.1, vx: Math.cos(a) * sk.speed, vz: Math.sin(a) * sk.speed, left: range * reach, r: (sk.radius || 0.3) * reach, hit, splinter, scale: reach > 1 ? 1 + (reach - 1) * 0.6 : 1, model: sk.model, color: sk.color, size: sk.size || 0.2, spin: sk.spin, bob: sk.bob, explode: ex, ground: sk.ground ? { ...sk.ground, dps: sk.ground.dps * hit.dmg } : null, pierce: (sk.pierce || 0) + (isSkill || weak ? 0 : this.rollCount(st.pierce || 0)), hitSet: new Set(), id: this.nextId++, t: 0 });
        }
        break;
      }
      case 'rain': {
        // Wide Volley: a wider landing zone; every 3 of its points raise the Downpour cap by 2 (more arrows, but over a larger area: thinner per patch)
        const sz = this.skillMod(P, sk, 'size'), cap = (sk.maxExtra || 20) + 2 * Math.floor(sz / 0.08 / 3 + 1e-6);
        const cx = tx, cz = tz, rad = sk.radius * area * (1 + sz), cnt = Math.round(sk.count + Math.min(more, cap));
        this.emit({ k: 'mark', x: cx, z: cz, r: rad, color: sk.color, dur: sk.duration + 0.4 });
        for (let i = 0; i < cnt; i++) {
          const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * rad, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
          this.pending.push({ t: this.t + 0.3 + (i / cnt) * sk.duration, fn: () => {
            this.emit({ k: 'drop', x, z, color: sk.color, model: sk.model || 'proj_arrow' });
            for (const e of this.enemiesNear(x, z, sk.hitRadius)) if (Math.hypot(e.x - x, e.z - z) < sk.hitRadius + e.r) this.damageEnemy(e, hit, x, z);
          } });
        }
        break;
      }
      case 'dash_strike': {
        const d = Math.min(sk.distance * area, Math.hypot(tx - h.x, tz - h.z) + 1);
        const dur = 0.22;
        h.dashT = dur; h.dashVx = (Math.cos(face) * d) / dur; h.dashVz = (Math.sin(face) * d) / dur; h.invuln = Math.max(h.invuln, dur + 0.1);
        h.dashStrike = { hit, w: sk.width || 1.4, hitSet: new Set() };
        this.emit({ k: 'streak', x: h.x, z: h.z, face, len: d, w: sk.width || 1.4, color: sk.color });
        break;
      }
      case 'summon': { // v12: minions
        this.summon(P, sk, tx, tz);
        break;
      }
      case 'cloud': { // Plague Cloud: a poison cloud where you aim
        const r = (sk.radius || 3) * area, x = tx, z = tz;
        this.grounds.push({ x, z, r, t: 0, dur: (sk.duration || 6) * (1 + this.skillMod(P, sk, 'duration')), dps: (base / (sk.tick || 0.5)) * (hit.dotMul || 1), kind: 'poison', tick: 0, src: 'hero', pid: P.pid, crit: hit.crit, critMul: hit.critMul, ce: hit.ce }); // v20: its ticks can crit too
        this.emit({ k: 'boom', x, z, r, color: sk.color, small: true });
        break;
      }
      case 'hex': { // Hex of Rot: poison and a curse (more damage from everything) on every monster where you aim
        const r = (sk.radius || 3) * area, x = tx, z = tz, dur = (sk.duration || 6) * (1 + this.skillMod(P, sk, 'duration'));
        const hx2 = { ...hit, mark: { chance: 1, dur, amp: (sk.amp || 0.25) * (1 + this.skillMod(P, sk, 'damage') * 0.5) } };
        this.emit({ k: 'boom', x, z, r, color: sk.color });
        this.emit({ k: 'swing', x, z, face: 0, range: r, arc: 360, color: sk.color, ring: true, skill: sk.id, type: sk.damageType });
        for (const e of this.enemiesNear(x, z, r)) if (Math.hypot(e.x - x, e.z - z) < r + e.r) this.damageEnemy(e, hx2, x, z);
        break;
      }
      case 'roar': this.roarBuff(P, sk, area); break;
      case 'wave': this.slamWave(P, sk, hit, area, face); break; // v37
      case 'whitefire': this.whiteFire(P, sk, hit, area); break; // v49
      case 'thunderfist': this.thunderfist(P, sk, hit, area, face); break; // v58: unarmed
      case 'soulpalm': this.soulpalm(P, sk, hit, area, face); break;
      case 'crescent': this.crescentKick(P, sk, hit, area, face); break;
      case 'taichi': this.taichiSpin(P, sk, hit, area); break;
      case 'sway': this.willowSway(P, sk, hit); break;
      case 'witch': this.witchSpell(P, sk, hit, area, face); break; // v60: the BattleWitch's spells
      case 'stormseal': this.stormSeal(P, sk, hit, area); break; // v62
      case 'firering': this.fireRing(P, sk, hit, area); break;
      case 'meteor': this.meteor(P, sk, hit, area, tx, tz); break;
      case 'infuse': this.infuseWeapon(P, sk); break;
      case 'manashield': this.manaShield(P, sk); break;
      case 'hurl': this.hurlWeapon(P, sk, hit, area, face); break;
      case 'wildswing': this.wildSwing(P, sk, hit, area, face); break;
      case 'healnova': this.healingLight(P, sk, area); break;
      case 'cleanse': this.purifyNova(P, sk, area); break;
      case 'counter': this.counterWave(P, sk, hit, area, face); break; // v43
      case 'overdrive': this.overdrive(P, sk, area); break; // v37
      case 'buff': {
        const pw = 1 + this.skillMod(P, sk, 'damage'), dur = sk.duration * (1 + this.skillMod(P, sk, 'duration'));
        const b = { ...sk.buff }; for (const k of Object.keys(b)) if (typeof b[k] === 'number') b[k] *= pw;
        this.buff = { until: this.t + dur, ...b, name: sk.name, color: sk.color };
        this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: sk.name, color: sk.color, dur });
        break;
      }
      default: break;
    }
  }

  dashStrikeHits(P) {
    const h = P.hero, ds = h.dashStrike;
    for (const e of this.enemiesNear(h.x, h.z, ds.w)) {
      if (ds.hitSet.has(e.id)) continue;
      if (Math.hypot(e.x - h.x, e.z - h.z) < ds.w + e.r) { ds.hitSet.add(e.id); this.damageEnemy(e, ds.hit, h.x, h.z); if (ds.quake) { const x = e.x, z = e.z, q = ds.quake; this.emit({ k: 'uQuake', pid: P.pid, x, z, r: q.r, small: 1 }); this.pending.push({ t: this.t + 0.05, fn: () => this.uniqueBlast(x, z, q.r, [q]) }); } }
    }
  }

  /* =============================================================== roguelike level ups (game.json "levelUp") */

  /** The kind of attack the hero uses: 'melee' or 'ranged' (for weapon-aware cards). */
  attackKind(P) { const sk = this.data.skills[P.attack]; return sk && (sk.type === 'melee' || sk.type === 'dash_strike') ? 'melee' : 'ranged'; }

  /** Deal a 3x3 grid for this hero: columns of [row 1, row 2, row 3] card ids. */
  rollLevelChoice(P) {
    const L = this.G.levelUp, picks = (P.profile && P.profile.levelUpPicks) || {}, kind = this.attackKind(P);
    const cols = [[], [], []];
    L.rows.forEach((row, ri) => {
      let pool = row.options.filter((o) => (!o.weapon || o.weapon === kind) && (!o.school || o.school === schoolOf(this.data.skills[P.attack])));
      for (let c = 0; c < 3 && pool.length; c++) {
        const wts = pool.map((o) => (o.w || 1) * (1 + (L.repeatBoost || 0) * Math.min(L.repeatCap || 5, picks[o.id] || 0)));
        let r = Math.random() * wts.reduce((a, b) => a + b, 0), k = 0;
        while (k < pool.length - 1 && (r -= wts[k]) > 0) k++;
        cols[c][ri] = pool[k].id; pool = pool.filter((_, i) => i !== k);
      }
    });
    P.lvChoice = cols;
    P.lvPending = Math.max(0, (P.lvPending || 1) - 1);
    this.emit({ k: 'lvChoice', pid: P.pid });
  }

  /** The local player's open grid (a co-op client keeps the host's copy in lvMe). */
  myLevelChoice() { if (this.remote) return this.lvMe || null; const P = this.players.get(this.me); return (P && P.lvChoice) || null; }
  myLevelTaken() { if (this.remote) return this.lvTakenMe || []; const P = this.players.get(this.me); return (P && P.lvTaken) || []; }

  /** A card by id. */
  levelCard(id) { for (const row of (this.G.levelUp || {}).rows || []) { const o = row.options.find((x) => x.id === id); if (o) return o; } return null; }

  /** Take one column of the grid: its three cards apply for the rest of the run. */
  pickLevel(P, col) {
    if (!P || !P.lvChoice || !(col >= 0 && col < 3)) return false;
    const ids = P.lvChoice[col].filter(Boolean), st = P.fullStats || P.stats, h = P.hero, lv = (this.G.hero && this.G.hero.perLevel) || {};
    P.lm = P.lm || { dmgTaken: 1 };
    for (const id of ids) {
      const o = this.levelCard(id); if (!o) continue;
      this.cardStats(st, o); if (st !== P.stats) this.cardStats(P.stats, o); // (v62: a card picked while the weapon is away counts for both hands: with it and without)
      if (o.hero && o.hero.dmgTaken) P.lm.dmgTaken *= o.hero.dmgTaken;
      if (o.tower) this.addTowerCard(P, o.tower); // v37: the middle row strengthens this player's towers
      // curses and rewards add up (two +20% health cards give +40%), each total kept within game.json "levelUp.caps"
      const M = this.mods, C = (this.G.levelUp && this.G.levelUp.caps) || {}, clamp = (k, v) => (C[k] ? Math.min(C[k][1], Math.max(C[k][0], v)) : v);
      for (const [k, v] of Object.entries({ ...(o.mods || {}), ...(o.reward || {}) })) {
        if (k === 'elem') { for (const [t, x] of Object.entries(v)) M.elem[t] = clamp('elem', (M.elem[t] || 0) + x); }
        else if (k === 'projChance' || k === 'armour') M[k] = clamp(k, M[k] + v); else M[k] = clamp(k, M[k] + (v - 1));
      }
    }
    // health and mana pools follow the new numbers (same share filled)
    const hpS = h.maxHp ? h.hp / h.maxHp : 1, mnS = h.maxMana ? h.mana / h.maxMana : 1;
    h.maxHp = st.maxHp * (1 + (lv.maxHp || 0) * (h.level - 1)) + (h.bonusHp || 0); if (!h.dead) h.hp = h.maxHp * hpS;
    h.maxMana = (st.maxMana || 0) * (1 + (lv.maxMana || 0) * (h.level - 1)) + (h.bonusMana || 0); h.mana = h.maxMana * mnS;
    P.lvTaken = (P.lvTaken || []).concat(ids);
    P.lvChoice = null;
    this.emit({ k: 'lvPick', pid: P.pid, ids, x: h.x, z: h.z });
    if (P.lvPending > 0) this.rollLevelChoice(P);
    return true;
  }

  /** Every hero gains the experience of every kill. */
  heroGainXp(v) {
    const X = (this.G.hero && this.G.hero.xp) || { base: 18, growth: 1.22 }, lv = (this.G.hero && this.G.hero.perLevel) || {};
    for (const P of this.players.values()) {
      const h = P.hero;
      h.xp += v * (P.stats.xpGain || 1);
      let need = X.base * Math.pow(X.growth, h.level - 1);
      while (h.xp >= need) {
        h.xp -= need; h.level++;
        const old = h.maxHp;
        h.maxHp = P.stats.maxHp * (1 + (lv.maxHp || 0) * (h.level - 1)) + (h.bonusHp || 0);
        if (!h.dead) h.hp = Math.min(h.maxHp, h.hp + (h.maxHp - old) + h.maxHp * ((this.G.hero && this.G.hero.levelHeal) || 0.3));
        const oldM = h.maxMana;
        h.maxMana = (P.stats.maxMana || 0) * (1 + (lv.maxMana || 0) * (h.level - 1)) + (h.bonusMana || 0);
        h.mana = Math.min(h.maxMana, h.mana + (h.maxMana - oldM));
        this.emit({ k: 'level', pid: P.pid, x: h.x, z: h.z, level: h.level });
        if (this.G.levelUp && this.rogue) { P.lvPending = (P.lvPending || 0) + 1; if (!P.lvChoice) this.rollLevelChoice(P); }
        need = X.base * Math.pow(X.growth, h.level - 1);
      }
      if (h.level > (P.mercLv || 1)) { P.mercLv = h.level; this.growMerc(P); } // v78
    }
  }

  xpNeeded(P = this.P) { const X = (this.G.hero && this.G.hero.xp) || { base: 18, growth: 1.22 }; return X.base * Math.pow(X.growth, P.hero.level - 1); }

  /** by (v49): the monster that did it (its critical hits hurt more and leave ailments), or its crit chance. shot (v58): it came flying. */
  damageHero(P, amount, type, x, z, by, shot) {
    const h = P.hero;
    if (h.dead || h.invuln > 0 || h.dashT > 0) return;
    if (this.swaying(h)) { this.swayHit(P, by, shot); return; } // v58
    if (this.immuneTo(P, type)) { if (!(h.immuneAt > this.t - 1.2)) { h.immuneAt = this.t; this.emit({ k: 'immune', pid: P.pid, x: h.x, z: h.z }); } return; }
    const guard = this.inGuard(h, x, z) ? h.block : null; if (guard && this.guardHit(P, amount, x, z)) return; // v43: a perfect block
    const mb = h.mbuff && h.mbuff.until > this.t ? h.mbuff : null; // after a dodge skill: guard and dodge
    const dodge = Math.min(mb && mb.dodge ? 0.6 : (this.G.hero && this.G.hero.maxDodge) || 0.5, (P.stats.dodge || 0) + (mb ? mb.dodge : 0));
    if (dodge > 0 && Math.random() < dodge) { this.emit({ k: 'dodge', pid: P.pid, x: h.x, z: h.z }); return; }
    const k = (this.G.armour && this.G.armour.k) || 50;
    const arm = Math.max(0, (P.stats.armour || 0) + ((P.auraFx || {}).armour || 0));
    const crit = this.foeCrit(P, by); let d = amount * crit * (1 + this.ailAmt(h, 'shock')) * (1 - arm / (arm + k)) * ((this.G.hero && this.G.hero.damageTaken) || 1);
    if (h.shelter && h.shelter.until > this.t) d *= 1 - h.shelter.amt; // v49: beside the holy cross
    if (guard) { d = d * (1 - guard.less) - guard.flat; if (d <= 0) return; }
    if (h.resistUntil > this.t) d *= 1 - Math.min(((this.G.potions || {}).resistMax) || 0.5, h.resistAmt === undefined ? P.stats.hpPotionResist || 0 : h.resistAmt); // Stoneflesh
    if (h.shield > 0) { const a = Math.min(h.shield, d); h.shield -= a; d -= a; } // Iron Tonic shield soaks it first
    if (mb && mb.guard) d = Math.max(0, d - mb.guard); // Escape: every hit a little smaller
    const wd = h.ward && h.ward.until > this.t ? h.ward : null, fl = (h.rage && h.rage.until > this.t ? h.rage.guard : 0) + (wd ? wd.flat : 0) + (h.rampart && h.rampart.until > this.t ? h.rampart.flat : 0); // v29: Primal Rage, Beast Rage
    if (wd && type === wd.type) d *= 1 - wd.share;
    if (fl > 0) d = Math.max(d * 0.1, d - fl); // a flat cut never takes more than nine tenths of a hit
    if (P.lm && P.lm.dmgTaken) d *= P.lm.dmgTaken; // level-up choices
    if (type === 'lightning') { d = this.drinkLightning(P, d); if (!(d > 0)) return; } // v80
    if (h.ms) { d = this.shieldTakes(P, d); if (!(d > 0)) return; } // v62: Mana Shield
    h.hp -= d; h.lastHurt = this.t; if (d > 0 && h.hp > 0) this.hurtWrath(P); // (v44: Beastmaster)
    this.emit({ k: 'hurt', pid: P.pid, x: h.x, z: h.z, d: Math.round(d), type, crit: crit > 1 }); if (crit > 1 && d > 0) this.ailHero(P, type, d); if (crit > 1) this.critAnswer(P, by); // v81
    if (h.hp <= 0 && this.phoenixRise(P)) return; // v80
    if (h.hp <= 0) {
      h.hp = 0; h.dead = true; if (h.block) { h.block = null; h.cd.block = this.blockRules().cooldown || 5; this.emit({ k: 'blockEnd', pid: P.pid }); }
      const C = this.G.coop || {};
      h.respawn = Math.min(C.respawnMax || 30, (C.respawnTime || 10) + (C.respawnPerWave || 0.5) * this.wave);
      this.emit({ k: 'heroDie', pid: P.pid, x: h.x, z: h.z, respawn: this.coop ? h.respawn : 0 });
    }
  }

  /* =============================================================== movement & collision */

  /** Move a circle (hero or monster) and keep it out of rocks, towers and the cavern. */
  moveCircle(o, dx, dz, monster) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.4));
    for (let s = 0; s < steps; s++) {
      o.x += dx / steps; o.z += dz / steps;
      this.collide(o, monster);
    }
  }

  collide(o, monster) {
    const T = this.tile, h = this.half, r = monster ? this.bodyR(o) : o.r || 0.4;
    if (!monster || o.inside) {
      if (this.rim) this.keepIn(o, r); else { o.x = clamp(o.x, -h + r, h - r); o.z = clamp(o.z, -h + r, h - r); }
    } else if (this.outBy(o.x, o.z) < -r) o.inside = true;
    const i0 = this.tileOf(o.x - r), i1 = this.tileOf(o.x + r), j0 = this.tileOf(o.z - r), j1 = this.tileOf(o.z + r);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      if (!this.solid(i, j) || this.cells[j * this.N + i] === OUT) continue; // (the outline itself keeps things in, not its tiles)
      const x0 = -h + i * T, z0 = -h + j * T, x1 = x0 + T, z1 = z0 + T;
      const px = clamp(o.x, x0, x1), pz = clamp(o.z, z0, z1);
      let ddx = o.x - px, ddz = o.z - pz, d = Math.hypot(ddx, ddz);
      if (d >= r) continue;
      if (d < 1e-6) { // centre inside the tile: push out the nearest side
        const l = o.x - x0, rr = x1 - o.x, t = o.z - z0, b = z1 - o.z, m = Math.min(l, rr, t, b);
        if (m === l) o.x = x0 - r; else if (m === rr) o.x = x1 + r; else if (m === t) o.z = z0 - r; else o.z = z1 + r;
        continue;
      }
      o.x = px + (ddx / d) * r; o.z = pz + (ddz / d) * r;
    }
  }

  pushOutOfEnemies(h) {
    for (const e of this.enemies.values()) {
      const dx = h.x - e.x, dz = h.z - e.z, d = Math.hypot(dx, dz), m = h.r + e.r * 0.8;
      if (d < m && d > 1e-4) { const k = (m - d) * 0.5; h.x += (dx / d) * k; h.z += (dz / d) * k; }
    }
    this.collide(h, false);
  }

  /* =============================================================== monsters */

  /** Distance from a point to the surface of a target ({kind: 'hero'|'cavern'|'tower', ...}). */
  heroOf(pid) { const P = this.players.get(pid); return P ? P.hero : null; }

  distTo(x, z, tg) {
    if (tg.kind === 'hero') { const h = this.heroOf(tg.pid); return h ? Math.hypot(h.x - x, h.z - z) - h.r : 1e9; }
    if (tg.kind === 'minion') { const m = this.minions.get(tg.id); return m && !m.down ? Math.hypot(m.x - x, m.z - z) - m.r : 1e9; }
    if (tg.kind === 'spot') return Math.hypot(tg.x - x, tg.z - z);
    if (tg.kind === 'cannon') return Math.max(0, Math.hypot(tg.x - x, tg.z - z) - 0.9); // v77
    if (tg.kind === 'cavern') { const c = tg.c || this.nearCavern(x, z); return Math.max(0, Math.hypot(Math.max(0, Math.abs(x - c.x) - c.half), Math.max(0, Math.abs(z - c.z) - c.half))); }
    const t = this.towers.get(tg.id);
    if (!t) return 1e9;
    const hh = this.tile / 2;
    return Math.hypot(Math.max(0, Math.abs(x - t.x) - hh), Math.max(0, Math.abs(z - t.z) - hh));
  }

  targetPos(tg) {
    if (tg.kind === 'hero') return this.heroOf(tg.pid);
    if (tg.kind === 'minion') return this.minions.get(tg.id) || null;
    if (tg.kind === 'cavern') return tg.c || this.cavern;
    if (tg.kind === 'spot' || tg.kind === 'cannon') return tg;
    return this.towers.get(tg.id) || null;
  }

  targetAlive(tg) { if (!tg) return false; if (tg.kind === 'minion') return this.minions.has(tg.id); if (tg.kind === 'hero') { const h = this.heroOf(tg.pid); return !!h && !h.dead; } if (tg.kind === 'cannon') return this.cannons[tg.n].on; return tg.kind === 'cavern' ? (tg.c || this.cavern).hp > 0 : this.towers.has(tg.id); }

  updateEnemies(dt) {
    const N = this.N, shy = this.stoneFx.shy, heroes = shy ? [] : this.heroes().filter((q) => !q.dead); // (v64: Stone of Shadows: they do not even look at heroes)
    const list = [...this.enemies.values()], lures = this.heroes().filter((q) => !q.dead && q.rampart && q.rampart.lure && q.rampart.until > this.t); // (v80: whoever calls them all)
    for (const e of list) {
      const def = e.def, A = def.attack || {};
      e.flash = Math.max(0, e.flash - dt);
      this.updateStatus(e, dt);
      if (!this.enemies.has(e.id)) continue; // died of poison or burning
      if (def.portal) { e.x = e.gate.x; e.z = e.gate.z; e.kx = e.kz = 0; e.moving = 0; continue; } // v35: a portal's heart stays where it is
      if (def.sea || def.part) { this.updateSea(e, dt); continue; } // v79: the Kraken, its arms (kraken.js)
      // knockback
      if (e.kx || e.kz) { this.moveCircle(e, e.kx * dt, e.kz * dt, true); e.kx *= Math.max(0, 1 - dt * 8); e.kz *= Math.max(0, 1 - dt * 8); if (Math.abs(e.kx) + Math.abs(e.kz) < 0.05) e.kx = e.kz = 0; }
      if (this.t < e.frozenUntil || this.t < e.stunUntil) { e.windup = 0; e.slamT = 0; e.cast = null; if (e.big && !e.under) e.big = null; e.moving = 0; continue; }
      const slow = this.t < e.slowUntil ? e.slowAmt : 0;
      e.cd = Math.max(0, e.cd - dt);
      e.slamCd = Math.max(0, e.slamCd - dt);

      // the nearest living hero
      let h = null, heroD = 1e9;
      for (const q of heroes) { const d = Math.hypot(q.x - e.x, q.z - e.z); if (d < heroD) { heroD = d; h = q; } }
      let lure = false; for (const q of lures) { const d = Math.hypot(q.x - e.x, q.z - e.z); if (!lure || d < heroD) { heroD = d; h = q; lure = !e.carry; } }
      // boss slam: wind up, then hit everything around
      if (e.slamT > 0) {
        e.slamT -= dt;
        if (e.slamT <= 0) this.bossSlam(e);
        continue;
      }
      const SL = e.slam;
      if (SL && !e.big && e.slamCd <= 0 && !(this.t < e.disruptUntil)) { // disrupted (arcane crit): no strong skills
        const near = (h && heroD < SL.radius * 0.8) || this.distTo(e.x, e.z, { kind: 'cavern' }) < SL.radius * 0.6 || this.towerWithin(e.x, e.z, SL.radius * 0.7);
        if (near) { e.slamT = SL.windup; e.slamCd = SL.cooldown; e.windup = 0; this.emit({ k: 'tele', id: e.id, x: e.x, z: e.z, r: SL.radius * (e.scale / (def.scale || 1)), dur: SL.windup, color: SL.color }); continue; }
      }

      if (def.skills && this.foeSkills(e, dt, h, heroD)) continue; // v39

      // attack in progress
      if (e.windup > 0) {
        e.windup -= dt;
        const tp = e.target && this.targetPos(e.target);
        if (tp) e.face = Math.atan2(tp.z - e.z, tp.x - e.x);
        if (e.windup <= 0) this.monsterAttack(e);
        continue;
      }

      // choose what to go for
      const aggro = (def.aggro || 5) * (e.chasing ? 1.7 : 1);
      if (lure) e.chasing = true;
      else if (def.focus !== 'cavern' && heroD < aggro && e.inside && (!this.heights || this.sameLevel(e.x, e.z, h.x, h.z) || (A.type === 'projectile' && this.lineOver(e.x, e.z, h.x, h.z)))) e.chasing = true;
      else if (e.chasing && (heroD > aggro || !h)) e.chasing = false;
      if (def.focus === 'cavern' && heroD < Math.min(2.2, def.aggro || 2)) e.chasing = true; // even raiders swat at a hero right next to them
      const home = this.nearCavern(e.x, e.z); let tg = e.chasing && h ? { kind: 'hero', pid: h.pid } : { kind: 'cavern', c: home };
      // a shiny cache: one in three monsters (not bosses) that come within 22 m go and steal its gem
      if (!e.chasing && !e.carry && !e.boss && e.inside && e.id % 3 === 0 && this.caches.length) {
        const gq = this.caches.find((q) => q.gem && Math.hypot(q.x - e.x, q.z - e.z) < 22 && this.sameLevel(q.x, q.z, e.x, e.z));
        if (gq) {
          if (Math.hypot(gq.x - e.x, gq.z - e.z) < 1.2 + e.r) { e.carry = gq.gem; gq.gem = null; this.startFlee(e); this.emit({ k: 'gemStolen', id: e.id, cache: gq.id, mat: e.carry, x: gq.x, z: gq.z }); }
          else tg = { kind: 'spot', x: gq.x, z: gq.z };
        }
      }
      // a thief with a gem runs for the nearest gate and is gone once it gets there
      if (e.carry && e.flee) {
        e.chasing = false; tg = { kind: 'spot', x: e.flee.x, z: e.flee.z, flee: true };
        if (Math.hypot(e.flee.x - e.x, e.flee.z - e.z) < this.tile * 1.3) { this.emit({ k: 'gemEscaped', id: e.id, mat: e.carry, x: e.x, z: e.z }); this.enemies.delete(e.id); continue; }
      }
      // minions (v12): a monster goes for the closest minion near it when it is closer than any hero; an effigy or a
      // golem with "taunt" pulls every monster within its taunt radius
      if (this.minions.size && e.inside && !e.carry && !lure && def.focus !== 'cavern') {
        let mt = null, md = 1e9;
        for (const m of this.minions.values()) {
          if (m.down || (this.heights && !this.sameLevel(e.x, e.z, m.x, m.z))) continue; // a fainted mercenary is not worth hitting
          const d = Math.hypot(m.x - e.x, m.z - e.z);
          if (m.taunt && d < m.taunt) { if (!mt || !mt.taunt || d < md) { mt = m; md = d; } continue; }
          if (shy || (mt && mt.taunt)) continue;
          if (d < aggro && d < heroD && d < md) { mt = m; md = d; }
        }
        if (mt) { tg = { kind: 'minion', id: mt.id }; e.chasing = false; }
      }
      if (this.cannons.length && !lure) { const q = this.cannonFor(e, tg, heroD); if (q) { tg = q; e.chasing = false; } } // v77
      if (e.blockTower && this.towers.has(e.blockTower) && !e.carry) tg = { kind: 'tower', id: e.blockTower };
      else e.blockTower = 0;
      e.target = tg;
      let reach = (A.range || 1.2) * (A.type === 'projectile' ? ((this.mods && this.mods.range) || 1) : 1); if (this.heights && A.type === 'projectile') { const q = this.targetPos(tg); if (q) reach *= this.carryTo(e, q, 'straight'); } // v48
      const dTarget = this.distTo(e.x, e.z, tg) - e.r * 0.5;
      let hid = false; // v41: an archer or caster with a rock in front of it walks on until it can see its target
      if (A.type === 'projectile' && dTarget <= reach && e.inside && tg.kind !== 'spot') {
        if (this.t >= (e.hidT || 0)) { e.hidT = this.t + 0.2; const q = this.targetPos(tg); e.hid = !!q && !this.shotClear(e.x, e.z, q.x, q.z, tg.kind === 'cavern' ? q.half || 1 : 0.4); }
        hid = e.hid;
      } else if (this.heights && dTarget <= reach + 1 && e.inside && tg.kind !== 'spot') { const q = this.targetPos(tg); hid = !!q && !this.sameLevel(e.x, e.z, q.x, q.z); } // v47: a cliff between them
      if (dTarget <= reach && e.inside && tg.kind !== 'spot' && !hid) {
        // turn and swing (or shoot)
        const tp = this.targetPos(tg);
        if (tp) e.face = Math.atan2(tp.z - e.z, tp.x - e.x);
        // v17: an archer or caster keeps its distance from a hero or minion between shots: it backs off when they get close
        // and sidesteps otherwise (as in the original game), so it does not just stand there to be hit
        if (A.type === 'projectile' && tp && (tg.kind === 'hero' || tg.kind === 'minion') && e.cd > 0 && !e.boss) {
          const dd = Math.hypot(tp.x - e.x, tp.z - e.z) || 1e-3, close = Math.max(2.4, reach - 2.5);
          let mx, mz;
          if (dd < close) { mx = ((e.x - tp.x) / dd) * 0.8; mz = ((e.z - tp.z) / dd) * 0.8; }
          else {
            e.strafeT = (e.strafeT || 0) - dt;
            if (e.strafeT <= 0) { e.strafe = -(e.strafe || 1); e.strafeT = 1.5 + Math.random() * 3; }
            mx = (-(tp.z - e.z) / dd) * e.strafe * 0.5; mz = ((tp.x - e.x) / dd) * e.strafe * 0.5;
          }
          const sp = e.speed * (1 - slow);
          this.moveCircle(e, mx * sp * dt, mz * sp * dt, true);
          e.moving = sp * Math.hypot(mx, mz);
          continue;
        }
        e.moving = 0;
        if (e.cd <= 0) { e.windup = e.windupMax = A.windup || 0.3; this.emit({ k: 'windup', id: e.id, anim: A.anim || null, dur: A.windup || 0.3 }); }
        continue;
      }
      // ranged monsters also shoot a tower that stands right in their way
      // move along the field (or straight at the hero when close and nothing is in between)
      let dirx = 0, dirz = 0;
      const i = this.tileOf(e.x), j = this.tileOf(e.z);
      if (!e.inside || !this.inGrid(i, j)) {
        // walk in through the gate to a point a body-width inside the map (big bosses used to stop on the gate itself and never count as inside)
        const gl = Math.hypot(e.gate.x, e.gate.z) || 1, inward = (e.r || 0.4) + 1.2;
        dirx = e.gate.x - (e.gate.x / gl) * inward - e.x; dirz = e.gate.z - (e.gate.z / gl) * inward - e.z;
        if (Math.hypot(dirx, dirz) < 0.4) e.inside = true;
      } else if (e.unstickUntil > this.t) { // stuck on a corner: head straight for the cavern for a moment
        dirx = home.x - e.x + e.unstickX; dirz = home.z - e.z + e.unstickZ;
      } else {
        let F = e.r > this.tile * 0.5 ? this.wideFlow(e) : e.heavy ? this.flowHeavy : this.flowCavern; // (v70)
        // ranged monsters walk straight at the cavern (they shoot over walls) unless a wall keeps them out of range
        if (tg.kind === 'cavern' && A.type === 'projectile' && !(e.detourUntil > this.t)) F = this.flowDirect;
        if (tg.kind === 'hero') F = this.heroField(this.players.get(h.pid));
        if (tg.kind === 'spot' && tg.flee) F = this.gateField(e.flee);
        else if (tg.kind === 'spot') { // a path to the shiny cache (worked out once per cache)
          const gq = this.caches.find((q) => q.x === tg.x && q.z === tg.z);
          if (gq && (!gq.flow || gq.gen !== this.heroGen)) { gq.flow = this.field([this.tileOf(gq.z) * N + this.tileOf(gq.x)], this.breakCost(false)); gq.gen = this.heroGen; }
          F = gq && gq.flow ? gq.flow : F;
        }
        if (tg.kind === 'cannon') F = this.cannonField(tg);
        const foe = tg.kind === 'minion' ? this.minions.get(tg.id) : null; if (foe) F = this.minionField(foe);
        if (foe && !hid && (Math.hypot(foe.x - e.x, foe.z - e.z) < e.r + foe.r + 0.6 || this.openWay(e, foe.x, foe.z))) { dirx = foe.x - e.x; dirz = foe.z - e.z; }
        else if (tg.kind === 'spot' && Math.hypot(tg.x - e.x, tg.z - e.z) < this.tile * 1.5) { dirx = tg.x - e.x; dirz = tg.z - e.z; }
        else if (tg.kind === 'cannon' && !hid && Math.hypot(tg.sx - e.x, tg.sz - e.z) < this.tile * 1.3) { dirx = tg.x - e.x; dirz = tg.z - e.z; } // (the last steps, up to its wheels)
        else if (tg.kind === 'tower' && !hid) {
          const t = this.towers.get(tg.id); dirx = t.x - e.x; dirz = t.z - e.z;
        } else if (tg.kind === 'hero' && heroD < this.tile * 1.5 && !hid && (heroD < e.r + 0.9 || this.openWay(e, h.x, h.z))) {
          dirx = h.x - e.x; dirz = h.z - e.z;
        } else {
          let best = F[j * N + i], bi = -1, bj = -1;
          for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
            if (!di && !dj) continue;
            const a = i + di, b = j + dj;
            if (!this.inGrid(a, b)) continue;
            const c = this.cells[b * N + a];
            if (BLOCKS(c) || c === CAVERN) continue;
            if (di && dj && (this.solid(i + di, j) || this.solid(i, j + dj))) continue;
            const v = F[b * N + a];
            if (v < best - 1e-3) { best = v; bi = a; bj = b; }
          }
          if (bi >= 0) {
            if (this.cells[bj * N + bi] === TOWER) {
              if (F === this.flowDirect) { e.detourUntil = this.t + 4; continue; } // out of range behind a wall: find a way round (or through) for a while
              e.blockTower = this.towerAt[bj * N + bi]; continue;
            }
            dirx = this.tx(bi) - e.x; dirz = this.tx(bj) - e.z;
          } else if (tg.kind === 'cavern') { dirx = home.x - e.x; dirz = home.z - e.z; }
          else { const q = foe || (tg.kind === 'cannon' ? tg : h) || home; dirx = q.x - e.x; dirz = q.z - e.z; }
        }
      }
      const l = Math.hypot(dirx, dirz);
      if (l > 1e-3) {
        const sp = e.speed * (1 - slow) * (e.windup > 0 ? 0 : 1);
        const want = Math.atan2(dirz, dirx);
        e.face += angDiff(want, e.face) * Math.min(1, dt * 10);
        this.moveCircle(e, (dirx / l) * sp * dt, (dirz / l) * sp * dt, true);
        e.moving = sp;
        // stuck check: wanting to walk but hardly moving for 2 s
        if (!(e.stuckT > 0)) { e.stuckT = 2; e.stuckX = e.x; e.stuckZ = e.z; }
        e.stuckT -= dt;
        if (e.stuckT <= 0) {
          if (sp > 0.2 && Math.hypot(e.x - e.stuckX, e.z - e.stuckZ) < 0.4) {
            if (!e.inside) e.inside = this.outBy(e.x, e.z) < 0;
            e.ghostUntil = this.t + 2.5; e.jams = (e.jams || 0) + 1; // v70: first let it slip past the others that crowd it ...
            if (e.jams % 2 === 0) { e.unstickUntil = this.t + 1.2; e.unstickX = (Math.random() - 0.5) * 6; e.unstickZ = (Math.random() - 0.5) * 6; } // ... then try another way
          } else e.jams = 0;
          e.stuckT = 0;
        }
      } else e.moving = 0;
    }
    // keep monsters from piling into one spot (only neighbours in the same or the next cells are compared)
    const sep = (e, f) => {
      if (e.def.portal || f.def.portal || e.def.sea || f.def.sea || e.def.part || f.def.part || e.whirl || f.whirl || e.under || f.under || e.ghostUntil > this.t || f.ghostUntil > this.t) return;
      const dx = f.x - e.x, dz = f.z - e.z, m = (e.r + f.r) * 0.85;
      if (Math.abs(dx) > m || Math.abs(dz) > m) return;
      const d = Math.hypot(dx, dz);
      if (d >= m || d < 1e-4) return;
      const k = (m - d) * 0.5, wa = e.boss ? 0.1 : 1, wb = f.boss ? 0.1 : 1;
      e.x -= (dx / d) * k * wa; e.z -= (dz / d) * k * wa; f.x += (dx / d) * k * wb; f.z += (dz / d) * k * wb;
    };
    if (list.length < 24) { for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) sep(list[a], list[b]); }
    else {
      this.updateGrid();
      for (const [key, c] of this.grid) {
        for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) sep(c[a], c[b]);
        for (const off of [4096, 1, 4097, 4095]) { const o = this.grid.get(key + off); if (o) for (const e of c) for (const f of o) sep(e, f); } // right, down, and both diagonals: each pair once
      }
    }
    for (const e of list) if (e.inside && !e.def.portal && !e.whirl && !e.under && !e.def.sea && !e.def.part) this.collide(e, true);
  }

  monsterAttack(e) {
    const def = e.def, A = def.attack || {};
    e.cd = A.cooldown || 1;
    const tg = e.target;
    if (!this.targetAlive(tg)) return;
    const dmg = (A.damage || 5) * e.dmgM * this.weakMult(e), type = e.atkType || A.damageType || 'physical';
    this.emit({ k: 'matk', id: e.id, x: e.x, z: e.z, face: e.face, sound: A.sound, color: A.color, range: A.range, arc: A.arc || 120, type: A.type });
    if (A.type === 'projectile') {
      const tp = this.targetPos(tg);
      const ang = Math.atan2(tp.z - e.z, tp.x - e.x);
      const sp = A.speed || 9, MD = this.mods || newRunMods();
      const xe = Object.entries(MD.elem || {}).filter(([, v]) => v > 0).map(([t, v]) => [t, dmg * v]); // level-up curses: extra elemental damage
      const shots = 1 + this.rollCount(MD.projChance || 0);
      for (let s = 0; s < shots; s++) {
      const a2 = ang + (s ? (s % 2 ? 1 : -1) * Math.ceil(s / 2) * 0.22 : 0);
      this.projs.push({ xe, owner: 'enemy', x: e.x + Math.cos(a2) * (e.r + 0.3), z: e.z + Math.sin(a2) * (e.r + 0.3), y: 1.0 * (e.scale || 1), vx: Math.cos(a2) * sp, vz: Math.sin(a2) * sp, left: (A.range || 7) * MD.range + 3, r: 0.3, dmg, type, model: A.model, color: e.ench ? (this.G.damageColors || {})[e.ench] || A.color : A.color, size: 0.2 * (A.scale || 1), scale: A.scale || 1, explode: A.explode || 0, shooter: e.id, id: this.nextId++, t: 0 });
      }
      return;
    }
    // melee: the target must still be in reach
    if (this.distTo(e.x, e.z, tg) - e.r * 0.5 <= (A.range || 1.2) + 0.5) {
      this.hitFriendly(tg, dmg, type, e.x, e.z, e);
      for (const [t, v] of Object.entries((this.mods && this.mods.elem) || {})) if (v > 0) this.hitFriendly(tg, dmg * v, t, e.x, e.z, e); // level-up curses
    }
  }

  bossSlam(e) {
    if (this.t < e.disruptUntil) return; // disrupted while winding up: the skill fizzles
    const S = e.slam || e.def.slam, ty = S.type || 'physical', r = S.radius * (e.scale / (e.def.scale || 1)), dmg = ((e.def.attack && e.def.attack.damage) || 20) * (S.damage || 1.5) * e.dmgM * this.weakMult(e);
    this.emit({ k: 'slam', x: e.x, z: e.z, r, color: S.color, type: ty });
    for (const P of this.players.values()) { const h = P.hero; if (!h.dead && Math.hypot(h.x - e.x, h.z - e.z) < r + h.r && this.sameLevel(h.x, h.z, e.x, e.z)) this.damageHero(P, dmg, ty, e.x, e.z, e); }
    for (const t of [...this.towers.values()]) if (Math.hypot(t.x - e.x, t.z - e.z) < r + 0.8 && this.sameLevel(t.x, t.z, e.x, e.z)) this.damageTower(t, dmg, ty, e);
    for (const m of [...this.minions.values()]) if (!m.down && Math.hypot(m.x - e.x, m.z - e.z) < r + m.r && this.sameLevel(m.x, m.z, e.x, e.z)) this.damageMinion(m, dmg, ty);
    for (const c of this.caverns) if (this.distTo(e.x, e.z, { kind: 'cavern', c }) < r) this.damageCavern(dmg, c);
  }

  hitFriendly(tg, dmg, type, x, z, attacker, ranged) {
    if (attacker && attacker.blind > this.t && Math.random() < attacker.miss) { this.emit({ k: 'missed', x: attacker.x, z: attacker.z }); return; } // v63: in the steam of a Geyser
    if (tg.kind === 'hero') { const P = this.players.get(tg.pid); if (P) this.damageHero(P, dmg, type, x, z, attacker, ranged); }
    else if (tg.kind === 'minion') { const m = this.minions.get(tg.id); if (m) this.damageMinion(m, dmg, type); }
    else if (tg.kind === 'cannon') this.hitCannon(this.cannons[tg.n], attacker);
    else if (tg.kind === 'cavern') this.damageCavern(dmg, tg.c || this.nearCavern(x, z));
    else { const t = this.towers.get(tg.id); if (t) this.damageTower(t, dmg, type, attacker, ranged); }
  }

  damageCavern(d, c = this.cavern) {
    c.hp = Math.max(0, c.hp - d); c.lastHit = this.t;
    this.emit({ k: 'cavernHit', d: Math.round(d), x: c.x, z: c.z, n: c.n });
  }

  updateCavern(dt) {
    const C = this.G.cavern || {}, base = this.players.get(this.hostPid).stats.cavernRegen || 0;
    for (const c of this.caverns) { const regen = base + (this.t - c.lastHit > 6 ? C.regenOutOfCombat || 0 : 0); if (c.hp > 0 && c.hp < c.maxHp) c.hp = Math.min(c.maxHp, c.hp + regen * dt); }
  }

  /** v17: each difficulty level gives the monster 1% resistance to one of 8 things at random (the 7 damage types and
   *  critical hits). A kind tops out at 99%; points over that go to another kind; once all 8 are full the rest is lost. */
  rollResists(e) {
    const Dif = this.G.difficulty || {}, per = Dif.resistPerLevel === undefined ? 0.01 : Dif.resistPerLevel, cap = Dif.resistCap || 0.99;
    const n = Math.round(this.difficulty * (per / 0.01)); // points of 1%
    if (!(n > 0) || !(per > 0)) return;
    const kinds = [...TYPES, 'crit'], capPts = Math.round(cap * 100), pts = {};
    for (const k of kinds) pts[k] = 0;
    let left = n, open = kinds.slice();
    if (n >= capPts * kinds.length) { for (const k of kinds) pts[k] = capPts; left = 0; }
    while (left > 0 && open.length) {
      const k = open[Math.floor(Math.random() * open.length)];
      pts[k]++; left--;
      if (pts[k] >= capPts) open = open.filter((x) => x !== k);
    }
    e.dres = {};
    for (const k of TYPES) if (pts[k]) e.dres[k] = pts[k] / 100;
    e.critRes = pts.crit / 100;
  }

  /** How much damage of one type a monster takes (1 = normal): its traits, its enchantment, its states (chilled, frozen, burning, shocked). */
  typeMult(e, type) {
    const G = this.G, TR = G.traits || {}, SR = G.statusRules || {};
    let m = type === 'lightning' && this.stoneFx.lightning ? Math.max(0.1, 1 - this.stoneFx.lightning) : 1; // (v80: Stone of the Storm)
    for (const tr of (e.def && e.def.traits) || []) { const r = TR[tr]; if (r && r[type] !== undefined) m *= r[type]; }
    if (e.ench) {
      const En = G.enchanted || {};
      if (e.ench === type) m *= En.resistOwn === undefined ? 0.5 : En.resistOwn;
      else if (En.opposite && En.opposite[e.ench] === type) m *= En.oppositeTakes === undefined ? 0.5 : En.oppositeTakes;
    }
    const st = (name) => { const r = SR[name]; if (r && r[type] !== undefined) m *= r[type]; };
    if (this.t < e.frozenUntil) st('frozen'); else if (this.t < e.slowUntil) st('chilled');
    if (this.t < e.burnUntil && e.burnDps > 0) st('burning');
    if (this.t < e.shockUntil) m *= 1 + e.shockAmp;
    if (e.dres && e.dres[type]) m *= 1 - e.dres[type]; // difficulty resistance (v17)
    return m;
  }

  /** Weakened monsters (poison crits) hit for less. */
  weakMult(e) { return this.t < (e.weakUntil || 0) ? 1 - (e.weakAmt || 0) : 1; }

  /**
   * hit: { dmg, type, crit, critMul, kb, src, pid?, tower?, mark?, shred?, shatter?, extra?: [{type, share}], ce?: crit-effect params }
   * Each damage type in the hit (the main one plus gained ones) is worked out on its own: resistances, armour, crit effect.
   */
  damageEnemy(e, hit, fx, fz, opts = {}) {
    if (!this.enemies.has(e.id) || e.under || (e.def.portal && hit.src === 'tower') || (e.def.gate && this.gateHolds(e, hit))) return 0; // v35: only heroes and those who fight beside them can break a portal
    if (e.def.part || (e.bodies && !opts.whole)) return this.partHit(e, hit, (o) => this.damageEnemy(o, hit, fx, fz, { ...opts, whole: true })); // v79
    const k = (this.G.armour && this.G.armour.k) || 50;
    // crit chance over 100%: always a crit, and the rest is the chance of one more (115% = 1 crit + 15% for a double)
    let cc = opts.noCrit ? 0 : (hit.crit || 0) * (1 - (e.critRes || 0)) * (this.t < e.woundUntil ? 1 + e.woundAmp : 1);
    if (!opts.noCrit && hit.src === 'hero' && hit.pid && !hit.merc) { const C = this.players.get(hit.pid); cc = Math.max(critOf(C && C.stats, cc), this.leastCrit(hit.pid)); } // v47: Gambler's Charm; the Harlequin's own least (v44) comes after everything (v48)
    if (hit.sureCrit) cc += 1; // v58: Taichi Spin: always a crit, and the crit chance is the chance of a double one
    // difficulty: resists being crit (v17); wounded monsters are crit more often (v29)
    const crit = Math.floor(cc) + (Math.random() < cc % 1 ? 1 : 0);
    let base = hit.dmg * (1 + ((hit.critMul || 1.5) - 1) * crit);
    if (this.t < e.frozenUntil && hit.shatter) base *= 1 + hit.shatter;
    if (this.t < e.wardUntil) base *= 1 - (e.wardAmt || 0); // v39: a shieldbearer's cover
    if (this.t < e.markUntil) base *= 1 + e.markAmp; // Hunter's Mark: everything hits it harder
    if (hit.elite && (e.elite || e.boss || e.ench)) base *= 1 + hit.elite;
    if (hit.execute && e.hp < e.maxHp * 0.35) base *= 1 + hit.execute;
    if (hit.tower) e.lastTower = hit.tower;
    else if (hit.pid) { const C = this.players.get(hit.pid), c = C && C.hero.call; if (c && c.until > this.t) base *= 1 + c.dmg; } // v29: Beast Calling: the hero and whoever fights for them
    // Fury (v14): conditional bonuses on the hero's own hits
    let FP = null;
    if (hit.src === 'hero' && hit.pid && !hit.merc) { // (a mercenary's hits use its own stats, not the owner's Fury)
      FP = this.players.get(hit.pid);
      const fs = FP && FP.stats;
      if (fs) {
        let m = 1;
        if (fs.furyBurning && this.t < e.burnUntil && e.burnDps > 0) m += fs.furyBurning;
        if (fs.furyLowHp && FP.hero.hp < FP.hero.maxHp * 0.5) m += fs.furyLowHp;
        if (fs.woundDamage && this.t < e.woundUntil) m += fs.woundDamage;
        if (fs.execute && e.hp < e.maxHp * 0.35) m += fs.execute;
        if (FP.fury && FP.fury.n && this.t < FP.fury.until) m += FP.fury.n * 0.02;
        base *= m;
      }
    }
    if (hit.src === 'hero' && hit.pid && !opts.dot && !hit.merc) {
      e.lastHero = hit.pid; e.lastHeroT = this.t;
      const P = this.players.get(hit.pid);
      if (P && P.stats.manaOnHit && hit.attack && !opts.noFx) P.hero.mana = Math.min(P.hero.maxMana, P.hero.mana + P.stats.manaOnHit);
    }
    const arm = Math.max(0, e.armour * (1 - (hit.pierceArm || 0)) - (hit.pierceFlat || 0) - e.shred);
    const comps = [[hit.type || 'physical', hit.mainShare === undefined ? 1 : hit.mainShare]];
    for (const g of hit.extra || []) comps.push([g.type, g.share]);
    if (this.pf) this.fieldAdds(e, hit, comps, opts); // v63: Eternal Hearth, Venomlight Spire
    const VP = hit.src === 'hero' && hit.pid && !hit.merc ? this.players.get(hit.pid) : null; if (VP && VP.stats.allArcane > 0) comps.splice(0, comps.length, ...this.toArcane(VP, comps)); // v80: Violet Eclipse
    let now = 0, total = 0;
    for (const [ty, share] of comps) {
      const T = this.DT[ty] || {};
      let d = base * share * this.typeMult(e, ty);
      if (T.armour !== false) d *= 1 - arm / (arm + k);
      if (!(d > 0)) continue;
      total += d;
      if (T.dot && !opts.dot) this.addPoison(e, d, T.dot, hit); // poison works over time
      else { e.hp -= d; now += d; if (this.pf && ty === 'poison') this.bleed(e, d); }
      if (crit && !opts.noFx) this.critEffect(e, ty, d, hit, fx, fz);
    }
    if (this.gasN && comps.some((q) => q[0] === 'fire')) this.igniteGas(e.x, e.z); // v63: Gasworks
    e.flash = 0.12;
    if (hit.kb && fx !== undefined) {
      const res = e.def.knockbackResist || 0, a = Math.atan2(e.z - fz, e.x - fx), f = hit.kb * 9 * (1 - res);
      if (f > 0) { e.kx += Math.cos(a) * f; e.kz += Math.sin(a) * f; }
    }
    // evolution effects carried by tower hits
    if (hit.mark && Math.random() < hit.mark.chance) { e.markUntil = this.t + hit.mark.dur; e.markAmp = Math.max(this.t < e.markUntil ? e.markAmp : 0, hit.mark.amp); this.emit({ k: 'marked', id: e.id, x: e.x, z: e.z }); }
    if (hit.chill) this.slowEnemy(e, hit.chill.amt, hit.chill.dur); if (hit.infuse && !opts.dot && !opts.noFx) this.infuseLands(e, hit); // v62
    if (hit.shred) e.shred = Math.min(e.armour + 40, e.shred + hit.shred);
    if (hit.combust) { e.burnedBy = hit.combust; e.pyreUntil = this.t + 1.5; } // Pyre: dies within a moment -> bursts
    if (crit && FP && hit.basic && !opts.dot && !opts.noFx && total > 0 && FP.stats.critBolt > 0) this.critBolt(FP, e); // v80
    if (crit && FP && !hit.unique && !opts.dot && !opts.noFx && total > 0 && FP.stats.critRain > 0) this.critRain(FP, e); // v81
    if (crit && FP && !opts.dot && total > 0 && FP.stats.critIgnite && Math.random() < FP.stats.critIgnite) { // Ignition
      e.burnDps = Math.max(this.t < e.burnUntil ? e.burnDps : 0, total * 0.25); e.burnUntil = Math.max(e.burnUntil, this.t + 3); e.burnTower = 0; e.burnHero = hit.pid;
      this.emit({ k: 'status', id: e.id, x: e.x, z: e.z, s: 'burn', dur: 3 });
    }
    if (hit.src === 'hero' && hit.pid && !opts.dot && total > 0 && !hit.merc) { const P = this.players.get(hit.pid); if (P && P.stats.lifeLeech && !P.hero.dead) P.hero.hp = Math.min(P.hero.maxHp, P.hero.hp + total * P.stats.lifeLeech); }
    this.emit({ k: 'hit', id: e.id, x: e.x, z: e.z, d: Math.round(now), crit, type: comps[0][0], dot: !!opts.dot, src: hit.src, ex: comps.length > 1 ? comps[1][0] : undefined });
    if (e.hp <= 0) this.killEnemy(e);
    return total;
  }

  /** Poison: the damage arrives over `dur` seconds (stacks add up). */
  addPoison(e, d, dur, hit) {
    if (hit.dotMul) { d *= hit.dotMul; dur /= hit.dotFast || 1; } // v20: Virulence
    e.poison.push({ dps: d / dur, until: this.t + dur, tower: hit.tower || 0 });
    if (e.poison.length > 12) { e.poison.sort((a, b) => b.dps * (b.until - this.t) - a.dps * (a.until - this.t)); e.poison.length = 12; }
  }

  /** Damage that ignores resistances again (it was worked out when the effect started): poison and burning ticks. */
  dealDot(e, d, type, tower) {
    if (!(d > 0) || !this.enemies.has(e.id)) return; if (e.def.part) { this.partHit(e, `${type}|${tower || 0}`, (o) => this.dealDot(o, d, type, tower)); return; } // v79
    e.hp -= d; if (this.pf && type === 'poison') this.bleed(e, d); if (this.gasN && type === 'fire') this.igniteGas(e.x, e.z); // v63
    if (tower) e.lastTower = tower;
    this.emit({ k: 'hit', id: e.id, x: e.x, z: e.z, d: Math.round(d), crit: 0, type, dot: true });
    if (e.hp <= 0) this.killEnemy(e);
  }

  /** Poison and burning tick twice a second. */
  updateStatus(e, dt) {
    e.dotT += dt;
    if (e.dotT < 0.5) return;
    const step = e.dotT; e.dotT = 0;
    if (e.poison.length) {
      let d = 0, tw = 0;
      for (const p of e.poison) { const left = Math.max(0, Math.min(step, p.until - (this.t - step))); d += p.dps * left; tw = p.tower || tw; }
      e.poison = e.poison.filter((p) => p.until > this.t);
      this.dealDot(e, d, 'poison', tw);
    }
    if (e.burnDps > 0 && this.enemies.has(e.id)) {
      if (this.t < e.burnUntil) this.dealDot(e, e.burnDps * step, 'fire', e.burnTower || 0);
      else e.burnDps = 0;
    }
  }

  /**
   * A critical hit's effect, by damage type. Its strength: the damage compared to the target's max health
   * (under critEffects.min nothing, at critEffects.full or more all of it), raised by the attacker's critEffect.
   */
  critEffect(e, type, d, hit, fx, fz) {
    const T = this.DT[type];
    if (!T || !T.crit || !this.enemies.has(e.id)) return;
    if (type === ((this.G.wounded || {}).type || 'physical')) this.woundEnemy(e, d / Math.max(1, e.maxHp), hit.ce); // v29
    const CE = this.G.critEffects || {}, P = hit.ce || {};
    const s = (d / Math.max(1, e.maxHp)) * (1 + (P.eff || 0));
    if (s < (CE.min === undefined ? 0.01 : CE.min)) return;
    const kf = Math.min(1, s / (CE.full || 0.1));
    const pow = 1 + ((P.pow && P.pow[type]) || 0);
    const C = T.crit, boss = e.boss ? (CE.bossMult === undefined ? 0.5 : CE.bossMult) : 1;
    const dur = (C.max || 1) * kf * (1 + (P.dur || 0)) * pow * boss;
    const now = this.t;
    switch (C.effect) {
      case 'stun': e.stunUntil = Math.max(e.stunUntil, now + dur); this.emit({ k: 'stun', id: e.id, x: e.x, z: e.z }); break;
      case 'disrupt':
        e.disruptUntil = Math.max(e.disruptUntil, now + dur);
        if (e.slamT > 0 || e.cast) { e.slamT = 0; e.cast = null; this.emit({ k: 'fizzle', id: e.id, x: e.x, z: e.z }); } // a strong skill being wound up is broken off
        break;
      case 'weaken': {
        const amt = Math.min(0.8, (C.amount || 0.3) * kf * pow);
        e.weakAmt = Math.max(now < e.weakUntil ? e.weakAmt : 0, amt); e.weakUntil = Math.max(e.weakUntil, now + dur);
        break;
      }
      case 'burn': {
        const dps = d * (C.dps || 0.25) * pow;
        e.burnDps = Math.max(now < e.burnUntil ? e.burnDps : 0, dps); e.burnUntil = Math.max(e.burnUntil, now + dur); e.burnTower = hit.tower || 0;
        // the fire melts cold: as many seconds of chill and freeze as the burn lasts
        if (e.frozenUntil > now) e.frozenUntil = Math.max(now, e.frozenUntil - dur);
        if (e.slowUntil > now) e.slowUntil = Math.max(now, e.slowUntil - dur);
        break;
      }
      case 'chill': {
        // a burning monster: the cold and the fire cancel out, second for second
        let cd = dur;
        if (e.burnUntil > now && e.burnDps > 0) { const left = e.burnUntil - now, used = Math.min(left, cd); e.burnUntil -= used; cd -= used; if (cd <= 0.05) { this.emit({ k: 'status', id: e.id, x: e.x, z: e.z, s: 'melt', dur: 0 }); return; } }
        if (P.freeze > 0 && Math.random() < P.freeze) this.freezeEnemy(e, Math.min(cd, (C.freezeMax || 2) * kf * (1 + (P.dur || 0)) * pow * boss), true);
        else this.slowEnemy(e, Math.min(0.8, (C.slow || 0.4) * (0.5 + 0.5 * kf) * pow), cd);
        break;
      }
      case 'shock': {
        const amt = Math.min(0.75, (C.amount || 0.25) * kf * pow);
        e.shockAmp = Math.max(now < e.shockUntil ? e.shockAmp : 0, amt); e.shockUntil = Math.max(e.shockUntil, now + dur);
        break;
      }
      case 'quake': {
        if (fx !== undefined) {
          const res = e.def.knockbackResist || 0, a = Math.atan2(e.z - fz, e.x - fx), f = (C.knockback || 1) * kf * 9 * (1 - res) * (e.boss ? 0.3 : 1);
          if (f > 0) { e.kx += Math.cos(a) * f; e.kz += Math.sin(a) * f; }
        }
        e.stunUntil = Math.max(e.stunUntil, now + dur);
        if (C.nova) this.quakeNova(e, d * (C.nova.damage || 0.4), C.nova, (C.nova.chain || 0) + this.rollCount(P.chain || 0), new Set([e.id]), hit);
        break;
      }
      default: break;
    }
    this.emit({ k: 'status', id: e.id, x: e.x, z: e.z, s: C.effect, dur });
  }

  /** Wounded (v29): critical hits land more often. 1 to 3 seconds, by how big a share of its health the blow took (game.json "wounded"). */
  woundEnemy(e, share, ce, mul = 1) {
    const W = this.G.wounded || {}, P = ce || {}, k = Math.min(1, (share * (1 + (P.eff || 0))) / (W.full || 0.2)), min = W.min === undefined ? 1 : W.min;
    const dur = (min + ((W.max || 3) - min) * k) * (1 + (P.wd || 0)) * mul, amp = (W.crit === undefined ? 0.5 : W.crit) + (P.wp || 0), on = this.t < e.woundUntil;
    e.woundAmp = Math.max(on ? e.woundAmp : 0, amp); e.woundUntil = Math.max(e.woundUntil, this.t + dur);
    if (!on) this.emit({ k: 'status', id: e.id, x: e.x, z: e.z, s: 'wound', dur });
  }

  /** A trembling monster sends out a seismic ring; monsters it catches may tremble in turn (a chain through a crowd). */
  quakeNova(src, dmg, N, chainsLeft, seen, hit) {
    const x = src.x, z = src.z, r = N.radius || 2.2;
    this.pending.push({ t: this.t + (N.delay || 0.12), fn: () => {
      this.emit({ k: 'quake', x, z, r });
      const caught = [];
      this.forNear(x, z, r + 1, (q) => { if (!seen.has(q.id) && Math.hypot(q.x - x, q.z - z) < r + q.r) caught.push(q); });
      const nh = { dmg, type: 'seismic', crit: 0, src: hit.src, tower: hit.tower, pid: hit.pid };
      for (const q of caught) {
        seen.add(q.id);
        this.damageEnemy(q, nh, x, z, { noCrit: true });
        if (this.enemies.has(q.id)) {
          const a = Math.atan2(q.z - z, q.x - x), f = 4 * (1 - (q.def.knockbackResist || 0)) * (q.boss ? 0.3 : 1);
          q.kx += Math.cos(a) * f; q.kz += Math.sin(a) * f;
          q.stunUntil = Math.max(q.stunUntil, this.t + 0.25);
          if (chainsLeft > 0) this.quakeNova(q, dmg * (N.falloff || 0.65), N, chainsLeft - 1, seen, hit);
        }
      }
    } });
  }

  slowEnemy(e, amount, dur) { if (amount >= e.slowAmt || this.t >= e.slowUntil) e.slowAmt = Math.min(0.85, amount); e.slowUntil = Math.max(e.slowUntil, this.t + dur); }
  freezeEnemy(e, dur, scaled) { if (e.boss && !scaled) dur *= 0.35; dur = Math.max(0, dur); e.frozenUntil = Math.max(e.frozenUntil, this.t + dur); this.emit({ k: 'freeze', id: e.id, x: e.x, z: e.z }); }
  stunEnemy(e, dur) { if (e.def.part) { e = this.enemies.get(e.partOf); if (!e) return; } if (e.boss) dur *= 0.35; e.stunUntil = Math.max(e.stunUntil, this.t + dur); this.emit({ k: 'stun', id: e.id, x: e.x, z: e.z }); }

  /** A random item for a player: any that the wave and difficulty (plus "luck") allow. */
  giveItem(P, x, z, luck = 0) {
    const lvl = this.wave + this.difficulty * 2 + luck, pool = Object.values(this.data.items).filter((it) => (it.minDropLevel || 1) <= lvl && it.dropWeight !== 0); if (!pool.length) return;
    const it = pool[Math.floor(Math.random() * pool.length)]; (P.run.items = P.run.items || []).push(it.id); this.emit({ k: 'itemDrop', pid: P.pid, item: it.id, x, z });
  }

  killEnemy(e) {
    this.enemies.delete(e.id); if (e.def.sea) this.seaDown(e); // v79
    if (e.def.portal) { if (e.def.spire) this.spireDown(e); else if (e.def.gate) this.gateDown(e.door, e); else this.portalDown(e); return; }
    if (e.boss && !e.extra) { // v16: the wave's boss beaten (all of them, if there were two): campaign areas open on this
      let left = false;
      for (const o of this.enemies.values()) if (o.boss && !o.extra && o.wave === e.wave) { left = true; break; }
      const ws = this.waveState;
      if (!left && ws && ws.queue && ws.cur && ws.cur.wave === e.wave && ws.queue.some((q) => q.boss && !q.extra)) left = true;
      if (!left && e.wave > (this.bossWave || 0)) { this.bossWave = e.wave; this.emit({ k: 'bossBeaten', wave: e.wave }); this.openPortals(e.wave); }
    }
    this.kills++; this.mayRise(e);
    if (e.lastTower) this.overdriveKill(this.towers.get(e.lastTower)); // v37: Chain Reaction
    for (const P of this.players.values()) { P.run.kills++; if (e.boss) P.run.bossesKilled++; }
    this.emit({ k: 'die', id: e.id, x: e.x, z: e.z, r: e.r, boss: e.boss, ench: e.ench });
    if (e.lastHero && this.t - (e.lastHeroT || 0) < 3) { const P = this.players.get(e.lastHero); if (P && P.stats.manaOnKill) P.hero.mana = Math.min(P.hero.maxMana, P.hero.mana + P.stats.manaOnKill); if (P && P.stats.lifeOnKill && !P.hero.dead) P.hero.hp = Math.min(P.hero.maxHp, P.hero.hp + P.stats.lifeOnKill); }
    if (e.lastHero && this.t - (e.lastHeroT || 0) < 3) { // Fury (v14): Bloodlust stacks and Cauterize
      const P = this.players.get(e.lastHero), fs = P && P.stats;
      if (fs && !P.hero.dead) {
        if (fs.bloodlust > 0) {
          const cap = Math.floor(fs.bloodlust), live = P.fury && this.t < P.fury.until ? P.fury.n : 0;
          P.fury = { n: Math.min(cap, live + 1), until: this.t + 5 + (fs.furyDuration || 0), cap };
          if (P.fury.n === cap && live < cap) this.emit({ k: 'fury', pid: P.pid, x: P.hero.x, z: P.hero.z, n: cap });
        }
        if (fs.burnKillHeal && this.t < e.burnUntil && e.burnDps > 0) { const v = P.hero.maxHp * fs.burnKillHeal; P.hero.hp = Math.min(P.hero.maxHp, P.hero.hp + v); }
      }
    }
    this.heroGainXp(e.xp);
    // Pyre (Fire Tower evolution): a monster that dies burning bursts into flame
    if (e.burnedBy && this.t < (e.pyreUntil || 0)) {
      const c = e.burnedBy, r = c.radius || 2.2;
      this.emit({ k: 'boom', x: e.x, z: e.z, r, color: '#ff7a2a' });
      const hit = { dmg: e.maxHp * c.pct, type: 'fire', crit: 0, src: 'tower', tower: c.tower };
      this.pending.push({ t: this.t + 0.05, fn: () => { for (const q of this.enemiesNear(e.x, e.z, r)) if (Math.hypot(q.x - e.x, q.z - e.z) < r + q.r) this.damageEnemy(q, hit, e.x, e.z, { noCrit: true }); } });
    }
    // drops: each player gets their own (in co-op a share of the gold; gems and stones as often as alone)
    const Dr = this.G.drops || {}, Dif = this.G.difficulty || {}, rew = 1 + (Dif.rewards || 0) * (this.difficulty - 1);
    const S = Dr.energy_stone || {}, En = this.G.enchanted || {}; this.stoneDrops(e); // v64
    const killer = e.lastTower && this.towers.get(e.lastTower), bounty = 1 + ((killer && killer.S && killer.S.bounty) || 0); // the tower that landed the last hit
    for (const P of this.players.values()) {
      const st = P.stats;
      if (e.gold > 0) this.addDrop('gold', Math.max(1, Math.round(e.gold * st.goldFind * this.goldShare * bounty)), e.x, e.z, P.pid);
      const roll = (spec, find) => {
        if (e.boss && spec.boss) return rndInt(spec.boss[0], spec.boss[1]);
        const p = (e.elite ? spec.elite || spec.chance : spec.chance || 0) * find * rew * this.lootScale;
        return Math.random() < p ? 1 : 0;
      };
      const ns = roll(S, st.stoneFind || 1);
      for (let i = 0; i < ns; i++) this.addDrop('energy_stone', 1, e.x, e.z, P.pid);
      this.uniqueDrop(e, P); // v80
      // bosses can drop an item (game.json itemDrops): base chance + 1% per difficulty above 1 + 1% per wave
      if (e.boss && !e.extra) {
        const I = this.G.itemDrops || {}, ch = (I.bossBase === undefined ? 0.3 : I.bossBase) + (I.perDifficulty === undefined ? 0.01 : I.perDifficulty) * (this.difficulty - 1) + (I.perWave === undefined ? 0.01 : I.perWave) * this.wave;
        // co-op: +100% chance per extra player (over 100%: one for sure and the rest is the chance of another)
        const nItems = this.rollCount(ch * (this.nPlayers || 1) * ((this.mods && this.mods.loot) || 1));
        for (let ni = 0; ni < nItems; ni++) {
          this.giveItem(P, e.x, e.z);
        }
      }
      // a monster that stole a cache's gem drops it again
      if (e.carry && this.data.materials[e.carry]) this.addDrop(e.carry, 1, e.x, e.z, P.pid);
      // every enchanted monster drops the gem of its damage type, besides the one for the wave (Gem Hunter: a chance of one more)
      if (e.ench) {
        const gem = (this.DT[e.ench] || {}).gem;
        const ng = (En.gems || 1) + this.rollCount(Math.max(0, (st.gemFind || 1) - 1));
        if (gem && this.data.materials[gem]) for (let i = 0; i < ng; i++) this.addDrop(gem, 1, e.x, e.z, P.pid);
      }
    }
  }

  addDrop(mat, amount, x, z, owner = this.me) {
    if (mat === 'gold') { // coins dropped close together become one pile (fewer things to draw and to send in co-op)
      for (let i = this.drops.length - 1, n = 0; i >= 0 && n < 40; i--, n++) {
        const d = this.drops[i];
        if (d.owner === owner && d.mat === 'gold' && !d.fly && d.age < 4 && Math.abs(d.x - x) < 1.6 && Math.abs(d.z - z) < 1.6) { d.amount += amount; return; }
      }
    }
    const a = Math.random() * TAU, sp = rnd(1, 2.6);
    this.drops.push({ id: this.nextId++, owner, mat, amount, x, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, age: 0, fly: false });
  }

  /** Drops belong to one player and only fly to them. */
  updateDrops(dt) {
    const H = this.G.hero || {};
    const auto = H.autoCollectAfter || 7, ms = H.magnetSpeed || 16;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i], P = this.players.get(d.owner);
      if (!P) { this.drops.splice(i, 1); continue; }
      const h = P.hero, pr = P.stats.pickupRadius || 2.5;
      d.age += dt;
      if (!d.fly) {
        d.x += d.vx * dt; d.z += d.vz * dt; d.vx *= Math.max(0, 1 - dt * 4); d.vz *= Math.max(0, 1 - dt * 4);
        const dist = Math.hypot(h.x - d.x, h.z - d.z);
        if (!h.dead && d.age > 0.35 && (dist < pr || d.age > auto)) d.fly = true;
        continue;
      }
      const dx = h.x - d.x, dz = h.z - d.z, dist = Math.hypot(dx, dz);
      const sp = ms + d.age * 2;
      if (dist < 0.5) { this.collect(P, d); this.drops.splice(i, 1); continue; }
      d.x += (dx / dist) * Math.min(dist, sp * dt); d.z += (dz / dist) * Math.min(dist, sp * dt);
    }
  }

  collect(P, d) {
    const R = P.run;
    if (d.mat === 'gold') { R.gold += d.amount; R.earnedGold += d.amount; }
    else if (d.mat === 'energy_stone') R.stones += d.amount;
    else R.gems[d.mat] = (R.gems[d.mat] || 0) + d.amount;
    this.emit({ k: 'pick', pid: P.pid, mat: d.mat, v: d.amount, x: P.hero.x, z: P.hero.z });
  }

  /* =============================================================== towers */

  canBuildAt(i, j) {
    if (this.stoneFx.noTowers) return $x('The Stone of the Deep: no towers in this battle'); // v77
    if (!this.inGrid(i, j)) return $x('Outside the map');
    const c = this.cells[j * this.N + i];
    if (c === ROCK || c === SPIRE) return $x('Blocked');
    if (c === WATER) return $x('Water');
    if (c === VOID) return $x('A sheer drop');
    if (c === CLIFF) return $x('A steep cliff');
    if (c === CAVERN) return $x('The {0} is here', (this.region.defend && this.region.defend.short) || 'cavern');
    if (c === TOWER || (this.towerAt[j * this.N + i] && this.towers.has(this.towerAt[j * this.N + i]))) return $x('A tower is here'); // (a Veil Wall can be walked through)
    if (c === KEEP && this.heights && this.heights.slopeAt(this.tx(i), this.tx(j))) return $x('Keep the slope clear');
    if (c === KEEP) return this.lampCells && this.lampCells.has(j * this.N + i) ? $x('A light stands here') : $x('Keep the gate clear');
    const x = this.tx(i), z = this.tx(j), hh = this.tile / 2;
    for (const e of this.enemies.values()) if (Math.abs(e.x - x) < hh + e.r && Math.abs(e.z - z) < hh + e.r) return $x('An enemy is in the way');
    return '';
  }

  playerOf(pid) { return this.players.get(pid) || this.P; }

  /** Metres from the hero that towers can be built (game.json towers.buildRange). A dead hero can build anywhere. */
  buildRange() { return (this.G.towers && this.G.towers.buildRange) || 12; }
  inBuildRange(P, i, j) {
    const h = P && P.hero;
    if (!h || h.dead) return true;
    return Math.hypot(this.tx(i) - h.x, this.tx(j) - h.z) <= this.buildRange() + this.tile * 0.5;
  }
  /** Your own towers, or towers of a player who has left. */
  canModify(t, pid = this.me) { return !t.def.hidden && this.isOwn(t, pid); }
  /** v74: yours, or left behind by a player who has gone. (Blocks of ice and walls of earth can be taken away again, for nothing.) */
  isOwn(t, pid = this.me) { return t.owner === pid || !this.players.has(t.owner); }

  /** v17: discounts (%, flat) against the creep that power points add (+1% per point in a tower's tree, +1 gold per point in
   *  the all-towers tree); never below 1 gold. */
  buildCost(def, pid = this.me) {
    return towerPrice(this.data, this.playerOf(pid).profile, def);
  }

  build(towerId, i, j, pid = this.me) {
    const def = this.data.towers[towerId], P = this.players.get(pid);
    if (!def) return $x('Unknown tower');
    if (!P) return $x('Not in this game');
    if (def.hidden || !prestigeOpen(this.data, P.profile, def)) return $x('This tower is still locked');
    const why = this.canBuildAt(i, j);
    if (why) return why;
    if (!this.inBuildRange(P, i, j)) return $x('Too far away: build near your hero');
    const cost = this.buildCost(def, pid);
    if (P.run.gold < cost) return $x('Not enough gold');
    P.run.gold -= cost;
    const t = this.makeTower({ id: this.nextId++, type: towerId, i, j, owner: pid, invested: cost, built: this.t });
    this.recalcTower(t, true);
    this.placeTower(t);
    // nudge heroes out if standing there
    for (const h of this.heroes()) this.collide(h, false);
    this.emit({ k: 'build', id: t.id, pid, x: t.x, z: t.z, type: towerId });
    return '';
  }

  /** A tower record (also used by joined devices to rebuild the host's towers). */
  makeTower(o) {
    const def = this.data.towers[o.type];
    const owner = this.players.get(o.owner);
    const t = { id: o.id, def, type: o.type, i: o.i, j: o.j, x: this.tx(o.i), z: this.tx(o.j), owner: o.owner, ownerName: owner ? owner.name : '',
      levels: o.levels || Object.fromEntries(Object.keys(def.upgrades || {}).map((k) => [k, 0])), specials: o.specials || {}, invested: o.invested || 0, stones: o.stones || 0,
      cd: 0.4, aim: o.aim || 0, hp: 1, maxHp: 1, lastHit: -99, built: o.built === undefined ? this.t : o.built, kills: 0, dealt: 0, target: 0, flash: 0, ver: o.ver || 0, scanT: 0, spikeT: 0 };
    t.mods = towerTreeMods(this.data, (owner || this.players.get(this.hostPid)).profile, o.type);
    t.cards = (owner && owner.towerCards) || null; // v37: level-up cards for towers
    return t;
  }

  placeTower(t) {
    this.towers.set(t.id, t);
    if (!t.def.walkable) this.cells[t.j * this.N + t.i] = TOWER;
    this.towerAt[t.j * this.N + t.i] = t.id;
    this.flowDirty = true; this.heroFieldDirty = true;
  }

  /** Effective tower stats: base attack, gold levels, energy stone specials, permanent trees (primary + evolution). */
  recalcTower(t, fresh) {
    const def = t.def, A = def.attack || {}, U = def.upgrades || {}, M = t.mods, V = t.cards, mult = M.mult, card = (k) => (V ? factor(V.mult[k]) : 1); // (v37: the level-up cards multiply what the trees give)
    const add = V ? { ...M.add } : M.add; if (V) for (const [k, v] of Object.entries(V.add)) add[k] = (add[k] || 0) + v;
    const sp = {}; // summed special effects
    for (const s of def.specials || []) {
      const rk = t.specials[s.id] || 0;
      if (rk > 0) { for (const [k, v] of Object.entries(s.effects || {})) sp[k] = (sp[k] || 0) + v * rk; for (const [k, v] of Object.entries(s.base || {})) sp[k] = Math.max(sp[k] || 0, v); }
    }
    // gold upgrades (v78): the same step every time, no limit ("perLevel": 0.1 = +10%); more: a special that makes each of them count for more
    const bonus = (key, more = 0) => { const u = U[key]; return u ? (u.perLevel || 0.1) * (t.levels[key] || 0) * (1 + more) : 0; };
    const S = {};
    S.damage = (A.damage || 0) * (1 + bonus('damage', sp.damageGold || 0)) * factor(mult.damage) * card('damage');
    S.range = (A.range || 0) * (1 + bonus('range', sp.rangeGold || 0)) * factor(mult.range) * card('range');
    S.rate = (A.rate || 0) * (1 + bonus('rate', sp.rateGold || 0)) * factor(mult.rate) * card('rate');
    S.aoe = (1 + (sp.aoe || 0)) * factor(mult.aoe) * card('aoe');
    S.crit = (A.critChance || 0) + (add.critChance || 0);
    S.critMul = (A.critMultiplier || 1.5) + (add.critDamage || 0);
    S.extraShots = (sp.extraProjChance || 0) + (add.extraProjChance || 0);
    S.split = (sp.splitChance || 0) + (add.splitChance || 0);
    S.bounce = (sp.bounceChance || 0) + (add.bounceChance || 0);
    S.stun = (sp.stunChance || 0) + (add.stunChance || 0); S.stunDur = (sp.stunDuration || 0.8) + (add.stunDuration || 0);
    S.freeze = (sp.freezeChance || 0) + (add.freezeChance || 0); S.freezeDur = (sp.freezeDuration || 1.2) + (add.freezeDuration || 0);
    S.slow = A.slow ? Math.min(0.85, A.slow.amount + (sp.slow || 0) + (add.slow || 0)) : 0; // more than 85% slow would be a freeze
    S.slowDur = A.slow ? A.slow.duration + (sp.slowDuration || 0) + (add.slowDuration || 0) : 0;
    S.splash = (A.splash || 0) * S.aoe;
    S.explode = (A.explode || 0) * S.aoe;
    if (A.type === 'nova') S.radius = S.range * (1 + (sp.aoe || 0)) * factor(mult.aoe) * card('aoe'); // Frost Reach grows the ring besides the gold upgrades
    S.ground = A.ground ? { radius: A.ground.radius * S.aoe, duration: A.ground.duration + (sp.groundDuration || 0) + (add.groundDuration || 0), dps: A.ground.dps * (1 + (sp.groundDps || 0)) * factor(mult.groundDps), kind: A.ground.kind } : null;
    // resistances (Stone Walls): per damage type plus "all", never above 90%; reflection of melee damage
    const all = (sp.resistAll || 0) + (add.resistAll || 0);
    S.resist = {};
    for (const ty of TYPES) S.resist[ty] = Math.min(0.9, all + (add['resist' + ty[0].toUpperCase() + ty.slice(1)] || 0));
    S.reflect = (sp.reflect || 0) + (add.reflect || 0);
    // toughness and the finer points of killing (see DATA_GUIDE.md, "Tower stats")
    S.critResist = Math.min(0.9, (sp.critResist || 0) + (add.critResist || 0)); // monster crits on it: that much rarer and softer
    S.regen = add.regen || 0;                                                // extra health per second out of combat (share of max)
    S.execute = add.execute || 0;                                            // more damage to monsters under 35% health
    S.elite = add.eliteDamage || 0;                                          // more damage to elites and bosses
    S.armourPierce = Math.min(1, add.armourPierce || 0);                     // share of monster armour ignored
    S.bounty = add.bounty || 0;                                              // more gold from monsters it kills
    S.chains = (A.chains || 0) + (sp.chains || 0) + (add.chains || 0);       // Storm Tower: extra jumps of each bolt
    S.turn = (A.turnSpeed || (this.G.towers && this.G.towers.turnSpeed) || 240) * factor(mult.turnSpeed) * (1 + (sp.turnSpeed || 0)) * card('turnSpeed'); // degrees a second the turret turns
    if (A.type === 'heal') { // Healing Tower: share of max health per pulse; evolution: an aura for the towers around it
      S.heal = (A.heal || 0.05) * (1 + bonus('heal', sp.healGold || 0)) * factor(mult.heal) * card('damage');
      S.healFlat = (A.healFlat || 0) * (1 + bonus('heal', sp.healGold || 0));
      S.healHero = (A.healHeroes || 0) * (1 + (sp.heroHeal || 0)) * factor(mult.heal);
      S.guard = (sp.guard || 0) + (add.guard || 0);
      S.aura = { rate: add.auraRate || 0, damage: add.auraDamage || 0, range: add.auraRange || 0, crit: add.auraCrit || 0 };
    }
    // crit effects and gained damage types (tree points: critEffect, critDuration, <type>CritPower, gain<From><To> ...)
    const crAdd = { ...add };
    for (const [k, v] of Object.entries(sp)) if (k.startsWith('gain') || k.startsWith('crit') || k.endsWith('CritPower') || k === 'novaChain') crAdd[k] = (crAdd[k] || 0) + v;
    if (V) for (const [k, v] of Object.entries(V.gain)) { const own = A.damageType || 'physical'; if (k === own) S.damage *= 1 + v; else { const g = gainStat(own, k); crAdd[g] = (crAdd[g] || 0) + v; } } // "Burning Shots": a share of each hit again as fire
    const hx = hitExtras(crAdd, A.damageType || 'physical');
    S.ce = hx.ce; S.extra = hx.extra;
    // evolution trees (the wilder side): see DATA_GUIDE.md
    S.mark = add.markChance ? { chance: add.markChance, amp: add.markAmp || 0.15, dur: 3 + (add.markDuration || 0) } : null;
    S.pierce = add.pierceChance || 0;
    S.shred = add.shred || 0;
    S.aftershock = add.aftershock || 0;
    S.flight = factor(mult.flight);                                          // v41, High Arc: how much longer a stone stays in the air ...
    S.minRange = A.minRange || add.deadZone ? (A.minRange || 1) + (add.deadZone || 0) : 0; // ... and how close is too close (metres from the middle of the tower)
    S.shards = add.shards || 0;
    S.combust = add.combust || 0;
    S.shatter = add.shatter || 0;
    S.chillField = add.chillField || 0;
    S.echo = add.echo || 0;
    S.spikes = add.spikes || 0;
    S.regenCombat = add.regenCombat || 0;
    S.reflectRanged = add.reflectRanged || 0;
    if (def.prestige) prestigeStats(S, t, { sp, add, mult, card, bonus }); // v63
    t.evo = M.evo || 0;
    const lv = (t.levels.damage || 0) + (t.levels.range || 0) + (t.levels.rate || 0);
    const maxHp = def.hp * factor(mult.hp) * card('hp') * (1 + 0.03 * lv) * (1 + bonus('hp'));
    if (fresh) t.hp = maxHp; else t.hp = Math.min(maxHp, t.hp + Math.max(0, maxHp - t.maxHp));
    t.maxHp = maxHp;
    t.S = S;
    this.towerAuraT = 0; // a changed tower: auras are worked out again next tick
  }

  upgradeCost(t, key) {
    const u = t.def.upgrades[key];
    const A = t.mods.add || {};
    return Math.max(1, Math.round(u.cost.base * Math.pow(u.cost.growth || 1.14, t.levels[key] || 0) * factor(t.mods.mult.upgradeCost) * (t.cards ? factor(t.cards.mult.upgradeCost) : 1) * (1 + (A.upgradeCostPct || 0)) * (1 - Math.min(0.9, A.upgradeCostCut || 0)) + (A.upgradeCostFlat || 0)));
  }

  upgrade(t, key, pid = this.me) {
    const P = this.players.get(pid);
    if (!t.def.upgrades[key]) return $x('No such upgrade');
    if (!P || !this.canModify(t, pid)) return $x('{0}\'s tower', t.ownerName || $x('Another player'));
    const c = this.upgradeCost(t, key);
    if (P.run.gold < c) return $x('Not enough gold');
    P.run.gold -= c; t.invested += c;
    t.levels[key] = (t.levels[key] || 0) + 1;
    t.ver++;
    this.recalcTower(t, false);
    this.wallsChanged = true;
    this.emit({ k: 'upgrade', id: t.id, x: t.x, z: t.z });
    return '';
  }

  specialCost(t, s) { const rk = t.specials[s.id] || 0; return Math.max(1, Math.round(s.cost.base * Math.pow(s.cost.growth || 1.5, rk) * factor(t.mods.mult.specialCost))); }

  buySpecial(t, sid, pid = this.me) {
    const P = this.players.get(pid);
    const s = (t.def.specials || []).find((q) => q.id === sid);
    if (!s) return $x('Unknown');
    if (!P || !this.canModify(t, pid)) return $x('{0}\'s tower', t.ownerName || $x('Another player'));
    if (s.max && (t.specials[sid] || 0) >= s.max) return $x('Maxed'); // no limit unless the file sets "max"
    const c = this.specialCost(t, s);
    if (P.run.stones < c) return $x('Not enough energy stones');
    P.run.stones -= c; t.stones += c;
    t.specials[sid] = (t.specials[sid] || 0) + 1;
    t.ver++;
    this.recalcTower(t, false);
    this.emit({ k: 'special', id: t.id, x: t.x, z: t.z });
    return '';
  }

  /** Gold to bring a tower back to full health: a share of what was spent on it, for the share of health missing. */
  repairCost(t) {
    if (t.hp >= t.maxHp - 0.5) return 0;
    const k = (this.G.towers && this.G.towers.repairCost) || 0.5;
    return Math.max(1, Math.ceil(((t.maxHp - t.hp) / t.maxHp) * t.invested * k * factor(t.mods.mult.repairCost) * (t.cards ? factor(t.cards.mult.repairCost) : 1)));
  }

  /** Anyone may repair any tower (paying from their own gold). */
  repair(t, pid = this.me, budget) {
    const P = this.players.get(pid);
    if (!P) return 0;
    if (budget === undefined) budget = P.run.gold;
    const c = this.repairCost(t);
    if (!c) return 0;
    const pay = Math.min(c, Math.floor(budget), Math.floor(P.run.gold));
    if (pay <= 0) return 0;
    t.hp = Math.min(t.maxHp, t.hp + (t.maxHp - t.hp) * (pay / c));
    P.run.gold -= pay;
    this.wallsChanged = true;
    this.emit({ k: 'repair', id: t.id, x: t.x, z: t.z });
    return pay;
  }

  /** Repair every damaged tower of yours (in co-op: yours and those left behind), the most damaged first, as far as the gold goes. */
  repairAll(pid = this.me) {
    const P = this.players.get(pid);
    if (!P) return 0;
    const list = this.repairList(pid);
    let spent = 0;
    for (const t of list) { spent += this.repairWithMana(t, pid); if (P.run.gold > 0) spent += this.repair(t, pid); } // (v44: an Engineer pays with mana first)
    return spent;
  }

  repairList(pid) { return [...this.towers.values()].filter((t) => this.canModify(t, pid) && this.repairCost(t) > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp); }
  repairAllCost(pid = this.me) { let c = 0; for (const t of this.towers.values()) if (this.canModify(t, pid)) c += this.repairCost(t); return c; }

  sell(t, pid = this.me) {
    const P = this.players.get(pid);
    if (!P || !this.isOwn(t, pid)) return -1;
    const refund = this.sellValue(t);
    P.run.gold += refund;
    this.removeTower(t, false);
    if (refund) this.emit({ k: 'gold', pid, x: t.x, z: t.z, v: refund });
    return refund;
  }

  sellValue(t) { return Math.round(t.invested * Math.min(0.95, ((this.G.towers && this.G.towers.sellRefund) || 0.6) + (t.mods.add.sellRefund || 0)) * (t.hp / t.maxHp > 0.5 ? 1 : 0.5 + t.hp / t.maxHp)); }

  removeTower(t, destroyed) {
    this.towers.delete(t.id);
    const k = t.j * this.N + t.i;
    this.cells[k] = FREE; this.towerAt[k] = 0;
    this.flowDirty = true; this.heroFieldDirty = true; this.pathT = Math.min(this.pathT || 0, 0.15); // a gap opens: paths catch up quickly
    for (const e of this.enemies.values()) if (e.blockTower === t.id) e.blockTower = 0;
    this.emit({ k: t.def.model === 'ice_block' || (destroyed && t.S && t.S.way === 'glacier') ? 'iceDie' : destroyed ? 'towerDie' : 'towerSold', id: t.id, x: t.x, z: t.z });
    if (destroyed && t.S && t.S.way === 'glacier') this.glacierFalls(t); // v63
  }

  /** type: damage type (resistances), attacker: the monster that hit (reflection), ranged: it was a shot. */
  damageTower(t, d, type = 'physical', attacker = null, ranged = false) {
    if (!this.towers.has(t.id)) return;
    if (type === 'poison') { this.emit({ k: 'immune', id: t.id, x: t.x, z: t.z }); return; } // stone and timber cannot be poisoned
    const S = t.S || {};
    if (t.guardUntil > this.t) d *= 1 - Math.min(0.5, t.guard || 0); // Bulwark (Healing Tower)
    if (t.od && t.od.guardUntil > this.t) { const k = (this.G.armour && this.G.armour.k) || 50; d *= (k / (k + t.od.armour)) * (1 - Math.min(0.75, t.od.resist)); } // v37: Tower Overdrive
    // a monster's blow can be a critical hit; crit resistance makes that rarer and softer
    let crit = 0;
    if (attacker && attacker.crit > 0) {
      const cr = S.critResist || 0;
      if (Math.random() < attacker.crit * (1 - cr)) { crit = 1; d *= 1 + (((this.G.monsterCrit && this.G.monsterCrit.multiplier) || 1.5) - 1) * (1 - cr); }
    }
    d *= 1 - ((S.resist && S.resist[type]) || 0);
    if (t.sh || t.iced || S.way) { d = this.prestigeHurt(t, d, attacker, ranged); if (!(d > 0)) { this.emit({ k: 'towerSafe', id: t.id, x: t.x, z: t.z }); return; } } // v63
    const joined = t.cit && this.sharedHurt(t, d); if (!joined) t.hp -= d; t.lastHit = this.t; t.flash = 0.12;
    this.wallsChanged = true;
    this.emit({ k: 'towerHit', id: t.id, x: t.x, z: t.z, d: Math.round(d), crit });
    if (S.reflect > 0 && attacker && this.enemies.has(attacker.id)) {
      const near = Math.hypot(attacker.x - t.x, attacker.z - t.z) < 4;
      const share = ranged ? (S.reflectRanged > 0 ? S.reflect * Math.min(1, S.reflectRanged) : 0) : near ? S.reflect : 0; // Mirror Stone: shots bounce back too
      if (share > 0) this.damageEnemy(attacker, { dmg: d * share, type: 'physical', crit: 0, src: 'tower', tower: t.id }, t.x, t.z, { noCrit: true });
    }
    if (t.hp <= 0 && this.towers.has(t.id) && !this.saved(t)) this.removeTower(t, true);
  }

  towerRateMult() { return this.buff ? 1 + (this.buff.towerRate || 0) : 1; }

  updateTowers(dt) {
    const T = this.G.towers || {};
    const rm = this.towerRateMult();
    // Power of Earth walls crumble when their time is up
    let gone = null;
    for (const t of this.towers.values()) if (t.expires && t.expires <= this.t) (gone || (gone = [])).push(t);
    if (gone) for (const t of gone) this.removeTower(t, true);
    // tower auras change slowly: worked out 4 times a second, or at once when towers come or go (v14)
    this.towerAuraT = (this.towerAuraT || 0) - dt;
    if (this.towerAuraT <= 0 || this.towers.size !== this.towerAuraN) { this.towerAuraT = 0.25; this.towerAuraN = this.towers.size; this.computeTowerAuras(); }
    this.updatePrestige(dt); // v63
    this.updateTowerList(dt, T, rm);
  }

  /** Healing Tower (War Shrine) auras and the hero's Anthem: each tower's best bonus, cached on t.aura. */
  computeTowerAuras() {
    // Healing Tower auras (evolution): every tower in range of one gets its best bonus
    for (const t of this.towers.values()) t.aura = null;
    for (const hTw of this.towers.values()) {
      const au = hTw.S && hTw.S.aura;
      if (!au || !(au.rate || au.damage || au.range || au.crit)) continue;
      const R = hTw.S.range;
      for (const t of this.towers.values()) {
        if (t === hTw || !t.def.attack || t.def.attack.type === 'heal') continue;
        const ddx = t.x - hTw.x, ddz = t.z - hTw.z; if (ddx * ddx + ddz * ddz > R * R) continue;
        const a = t.aura || (t.aura = { rate: 0, damage: 0, range: 0, crit: 0 });
        a.rate = Math.max(a.rate, au.rate); a.damage = Math.max(a.damage, au.damage); a.range = Math.max(a.range, au.range); a.crit = Math.max(a.crit, au.crit);
      }
    }
    // Anthem of Heroes (hero aura): towers near the hero fire faster and hit harder, on top of any shrine
    if (this.towerAura) for (const t of this.towers.values()) {
      if (!t.def.attack || t.def.attack.type === 'heal') continue;
      let r = 0, d = 0; for (const A of this.towerAura) if (Math.hypot(t.x - A.x, t.z - A.z) <= A.r) { r = Math.max(r, A.rate); d = Math.max(d, A.damage); }
      if (r || d) { const a = t.aura || (t.aura = { rate: 0, damage: 0, range: 0, crit: 0 }); a.rate += r; a.damage += d; }
    }
  }

  updateTowerList(dt, T, rm) {
    for (const t of this.towers.values()) {
      t.flash = Math.max(0, t.flash - dt);
      const S = t.S, O = t.od ? (t.od = this.t < t.od.until ? t.od : null) : null, J = t.jury ? (t.jury = this.t < t.jury.until ? t.jury : null) : null, fast = (O ? 1 + O.rate : 1) * (J ? 1 + J.rate : 1) * (t.jam && this.t < t.jam.until ? 1 - t.jam.amt : 1); // v37: Tower Overdrive, Quick Fix
      if (O && O.mend > 0 && t.hp < t.maxHp) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * O.mend * dt);
      if (this.t - t.lastHit > (T.regenAfter || 5) && t.hp < t.maxHp) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * ((T.regen || 0.03) + (S.regen || 0)) * dt);
      if (S.regenCombat > 0 && t.hp < t.maxHp) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * S.regenCombat * dt); // Living Stone
      if (S.spikes > 0) { // Earthspikes: hurts whatever stands against the wall
        t.spikeT -= dt;
        if (t.spikeT <= 0) {
          t.spikeT = 0.5;
          const hit = { dmg: S.spikes * t.maxHp * 0.5, type: 'physical', crit: 0, src: 'tower', tower: t.id }, reach = this.tile / 2 + 0.9;
          let any = false;
          this.forNear(t.x, t.z, reach + 1, (e) => { if (Math.abs(e.x - t.x) < reach + e.r * 0.5 && Math.abs(e.z - t.z) < reach + e.r * 0.5) { this.damageEnemy(e, hit, t.x, t.z, { noCrit: true, dot: true }); any = true; } });
          if (any) this.emit({ k: 'spikes', x: t.x, z: t.z });
        }
      }
      if (S.way && this.prestigeTick(t, dt, rm * fast)) continue; // v63
      if (!t.def.attack) continue; // Stone Walls only stand there
      if (t.def.attack.type === 'heal') { this.healPulse(t, dt, rm * fast); continue; }
      const built = this.t - t.built < ((T.buildTime) || 0.6);
      t.cd -= dt * rm * fast;
      const A = t.def.attack;
      const range = (A.type === 'nova' ? S.radius : S.range) * (1 + (t.aura ? t.aura.range : 0));
      // keep aiming at the current target; with none, look again 5 times a second (not every tick)
      let tgt = t.target && this.enemies.get(t.target);
      const tooClose = S.minRange ? (e) => Math.hypot(e.x - t.x, e.z - t.z) < S.minRange : null; // v41: the dead zone of a tower that throws high
      if (tgt && (!this.towerSees(t, tgt, range) || (tooClose && tooClose(tgt)))) tgt = null;
      if (!tgt) {
        t.scanT -= dt;
        if (t.scanT <= 0 || t.cd <= 0) { t.scanT = 0.2; tgt = this.nearestEnemy(t.x, t.z, this.heights && A.type !== 'nova' ? range * this.carryMost() : range, this.night || tooClose || this.heights ? (e) => (!tooClose || !tooClose(e)) && this.towerSees(t, e, range) : undefined); if (tgt && A.pick) tgt = this.biggest(t, tgt, range, (e) => !tooClose || !tooClose(e)); } // v35: towers see less far in the dark
      }
      t.target = tgt ? tgt.id : 0;
      // the turret turns at its own speed (tree: Swivel Mount ...); it fires once it points at the target
      let aimed = true;
      if (tgt && A.type !== 'nova') {
        const want = Math.atan2(tgt.z - t.z, tgt.x - t.x), d = angDiff(want, t.aim), step = ((S.turn || 240) * (O ? 1 + O.turn : 1) * Math.PI / 180) * dt;
        t.aim += Math.max(-step, Math.min(step, d));
        aimed = Math.abs(angDiff(want, t.aim)) < 0.22;
      }
      if (built || t.cd > 0 || !tgt || !aimed) continue;
      t.cd = 1 / (S.rate * (1 + (t.aura ? t.aura.rate : 0)));
      this.towerFire(t, tgt);
    }
  }

  /** Healing Tower: every 1 / rate seconds mend the towers around (a share of their health) and heroes standing close. */
  healPulse(t, dt, rm) {
    const S = t.S;
    t.cd -= dt * rm;
    if (this.t - t.built < 0.6 || t.cd > 0) return;
    let any = false;
    for (const q of this.towers.values()) {
      if (q === t || Math.hypot(q.x - t.x, q.z - t.z) > S.range) continue;
      if (S.guard > 0) { q.guard = S.guard; q.guardUntil = this.t + 3; }
      if (q.hp >= q.maxHp) continue;
      const v = Math.min(q.maxHp - q.hp, q.maxHp * S.heal + S.healFlat);
      q.hp += v; any = true;
      this.emit({ k: 'healT', id: q.id, x: q.x, z: q.z, v: Math.round(v) });
    }
    for (const P of this.players.values()) {
      const h = P.hero;
      if (h.dead || h.hp >= h.maxHp || Math.hypot(h.x - t.x, h.z - t.z) > S.range) continue;
      const v = Math.min(h.maxHp - h.hp, h.maxHp * S.healHero); h.hp += v; any = true;
      this.emit({ k: 'healT', pid: P.pid, x: h.x, z: h.z, v: Math.round(v) });
    }
    for (const m of this.minions.values()) { // v18: mercenaries and summons get the heroes' share
      if (m.down || m.decoy || m.hp >= m.maxHp || Math.hypot(m.x - t.x, m.z - t.z) > S.range) continue;
      const v = Math.min(m.maxHp - m.hp, m.maxHp * S.healHero); m.hp += v; any = true;
      this.emit({ k: 'healT', x: m.x, z: m.z, v: Math.round(v) });
    }
    t.cd = 1 / S.rate;
    if (any) this.emit({ k: 'heal', id: t.id, x: t.x, z: t.z, r: S.range, sound: 'heal' });
  }

  towerHit(t) {
    const S = t.S;
    const O = t.od, h = { dmg: S.damage * (1 + (t.aura ? t.aura.damage : 0)) * (O ? 1 + O.dmg : 1), type: t.def.attack.damageType || 'physical', crit: S.crit + (t.aura ? t.aura.crit : 0) + (O ? O.crit : 0), critMul: S.critMul, kb: 0, src: 'tower', tower: t.id, ce: S.ce, extra: S.extra };
    if (S.mark) h.mark = S.mark;
    if (S.shred) h.shred = S.shred;
    if (S.shatter) h.shatter = S.shatter;
    if (S.combust) h.combust = { pct: S.combust, radius: 2.2, tower: t.id };
    if (S.execute) h.execute = S.execute;
    if (S.elite) h.elite = S.elite;
    if (S.armourPierce) h.pierceArm = S.armourPierce;
    return h;
  }

  /** Whole number plus a chance of one more (over 100% = guaranteed and a chance of another). */
  rollCount(v) { return Math.floor(v) + (Math.random() < v % 1 ? 1 : 0); }

  /** The main target plus extra projectiles at other enemies (chance over 100% = guaranteed + chance of one more). */
  moreTargets(t, tgt) {
    const A = t.def.attack, S = t.S;
    const targets = [tgt];
    const extra = this.rollCount(S.extraShots);
    if (extra > 0) {
      // the `extra` nearest other monsters in range, kept in a small sorted list (no full sort, v14)
      const near = [], nd = [], how = A.type === 'lob' ? 'high' : 'straight';
      this.forNear(t.x, t.z, S.range * this.carryMost(), (e) => {
        if (e === tgt) return;
        const dx = e.x - t.x, dz = e.z - t.z, d2 = dx * dx + dz * dz, lim = S.range * this.carryTo(t, e, how) + e.r;
        if (d2 > lim * lim || (S.minRange && d2 < S.minRange * S.minRange) || (this.heights && !this.towerSees(t, e, S.range))) return;
        if (near.length === extra && d2 >= nd[extra - 1]) return;
        let i = near.length < extra ? near.length : extra - 1;
        while (i > 0 && nd[i - 1] > d2) { near[i] = near[i - 1]; nd[i] = nd[i - 1]; i--; }
        near[i] = e; nd[i] = d2;
      });
      for (let i = 0; i < extra; i++) targets.push(near[i] || tgt);
    }
    return targets;
  }

  towerFire(t, tgt) {
    if (t.S.way) { this.prestigeFire(t, tgt); return; } // v63
    const A = t.def.attack, S = t.S;
    const top = t.def.attack.type === 'nova' ? 2.9 : 2.3;
    this.emit({ k: 'shot', id: t.id, type: t.type, sound: A.sound, x: t.x, z: t.z });
    if (A.type === 'nova') {
      this.novaPulse(t, 1);
      if (S.echo && Math.random() < S.echo) this.pending.push({ t: this.t + 0.35, fn: () => { if (this.towers.has(t.id)) this.novaPulse(t, 0.6); } }); // Echoing Frost
      return;
    }
    const targets = this.moreTargets(t, tgt);
    targets.forEach((e, n) => {
      const P = A.projectile || {};
      if (A.type === 'chain') { this.zap(t, e); return; }
      if (A.type === 'lob') {
        const dist = Math.hypot(e.x - t.x, e.z - t.z), F = S.flight || 1, fl = Math.max(0.35, dist / (P.speed || 10)) * F; // (High Arc: longer in the air)
        const sp = e.moving || 0, ex = e.x + Math.cos(e.face) * sp * fl * 0.85, ez = e.z + Math.sin(e.face) * sp * fl * 0.85; // lead the target
        this.projs.push({ owner: 'tower', kind: 'lob', tower: t.id, sx: t.x, sz: t.z, sy: top, ex, ez, x: t.x, z: t.z, y: top, t: 0, dur: fl, arc: (P.arc || 3) * Math.pow(F, 1.5), model: P.model, scale: (P.scale || 1) * (1 + Math.min(0.5, t.evo * 0.03)), color: A.color, hit: this.towerHit(t), splash: Math.max(0.6, S.splash), stun: S.stun, stunDur: S.stunDur, aftershock: S.aftershock, shards: S.shards, id: this.nextId++ });
      } else if (S.pierce && Math.random() < S.pierce) { // Ballista Bolt: a heavy bolt straight through the whole line
        const a = Math.atan2(e.z - t.z, e.x - t.x), spd = (P.speed || 20) * 1.3;
        const hit = this.towerHit(t); hit.dmg *= 1.5; // (v37: shrines, songs and Overdrive count for the bolt too)
        this.projs.push({ owner: 'tower', kind: 'straight', bolt: true, child: true, tower: t.id, x: t.x + Math.cos(a) * 0.5, z: t.z + Math.sin(a) * 0.5, y: top, vx: Math.cos(a) * spd, vz: Math.sin(a) * spd, speed: spd, left: S.range * 1.7 + 2, r: 0.45, model: P.model, scale: (P.scale || 1) * 1.8, spin: P.spin, color: '#ffe9a8', size: 0.3, hit, pierce: 99, hitSet: new Set(), id: this.nextId++, t: 0 });
        this.emit({ k: 'bolt', x: t.x, z: t.z });
      } else {
        const a = Math.atan2(e.z - t.z, e.x - t.x) + (n ? rnd(-0.1, 0.1) : 0);
        this.projs.push({ owner: 'tower', kind: 'homing', tower: t.id, target: e.id, x: t.x + Math.cos(a) * 0.5, z: t.z + Math.sin(a) * 0.5, y: top, vx: Math.cos(a) * (P.speed || 20), vz: Math.sin(a) * (P.speed || 20), speed: P.speed || 20, left: S.range * 1.8 + 4, r: 0.35, model: P.model, scale: (P.scale || 1) * (1 + Math.min(0.4, t.evo * 0.025)), spin: P.spin, color: A.color, size: 0.2, hit: this.towerHit(t), explode: S.explode ? { r: S.explode, mul: 1 } : null, ground: S.ground ? { ...S.ground, dps: S.ground.dps * S.damage } : null, split: S.split, bounce: S.bounce, bounces: 0, hitSet: new Set(), id: this.nextId++, t: 0 });
      }
    });
  }

  /** Storm Tower: a bolt that jumps from monster to monster, a little weaker each jump. */
  zap(t, first) {
    const A = t.def.attack, S = t.S, base = this.towerHit(t);
    const jumps = this.rollCount(S.chains), seen = new Set(), pts = [[t.x, 2.6, t.z]];
    let cur = first, fx = t.x, fz = t.z, mul = 1;
    for (let i = 0; i <= jumps && cur; i++) {
      seen.add(cur.id);
      pts.push([cur.x, 1 * (cur.scale || 1), cur.z]);
      this.damageEnemy(cur, { ...base, dmg: base.dmg * mul }, fx, fz);
      mul *= A.falloff || 0.75;
      fx = cur.x; fz = cur.z;
      cur = this.nearestEnemy(fx, fz, A.chainRange || 3.6, (q) => !seen.has(q.id));
    }
    this.emit({ k: 'zap', pts, color: A.color });
  }

  novaPulse(t, mul) {
    const A = t.def.attack, S = t.S;
    this.emit({ k: 'nova', x: t.x, z: t.z, r: S.radius, color: A.color });
    const hit = this.towerHit(t);
    if (mul !== 1) hit.dmg *= mul;
    for (const e of this.enemiesNear(t.x, t.z, S.radius)) {
      if (Math.hypot(e.x - t.x, e.z - t.z) > S.radius + e.r) continue;
      if (S.slow) this.slowEnemy(e, S.slow, S.slowDur);
      if (S.freeze && Math.random() < S.freeze) this.freezeEnemy(e, S.freezeDur * Math.max(1, S.freeze)); // over 100%: always, and longer
      this.damageEnemy(e, hit, t.x, t.z, { tower: t });
    }
    if (S.chillField > 0 && mul === 1) this.grounds.push({ x: t.x, z: t.z, r: S.radius * 0.75, t: 0, dur: S.chillField, dps: 0, kind: 'frost', slow: Math.min(0.6, 0.25 + S.slow * 0.5), tick: 0, src: 'tower' }); // Permafrost
  }

  /* =============================================================== projectiles */

  updateProjectiles(dt) {
    const H = this.heights;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      if (H) this.aimShot(p);
      const slow = p.owner === 'enemy' && this.pf && this.pf.hour.length ? this.timeAt(p.x, p.z) : 1; // v63: Hourglass Spire
      p.t += dt * slow; if (p.steer) p.steer(dt);
      if (p.kind === 'lob') {
        const k = Math.min(1, p.t / p.dur);
        p.x = p.sx + (p.ex - p.sx) * k; p.z = p.sz + (p.ez - p.sz) * k;
        p.y = p.sy * (1 - k) + 0.2 * k + p.arc * 4 * k * (1 - k) + (H ? p.hb + (p.ht - p.hb) * k : 0);
        if (k >= 1) {
          if (p.owner === 'enemy') { if (p.ink) this.inkPool(p); else this.foeBlast(p.ex, p.ez, p.splash, p.dmg, p.type, this.enemies.get(p.shooter)); this.projs.splice(i, 1); continue; } // v39: a monster's bomb
          this.lobImpact(p, p.ex, p.ez, p.hit, p.splash); if (p.onLand) p.onLand();
          if (p.aftershock > 0) { // Aftershock: the ground heaves again a moment later
            const ah = { ...p.hit, dmg: p.hit.dmg * p.aftershock };
            this.pending.push({ t: this.t + 0.45, fn: () => this.lobImpact({ ...p, stun: 0, color: '#a8865a' }, p.ex, p.ez, ah, p.splash * 1.35) });
          }
          const ns = this.rollCount(p.shards || 0); // Rockfall: shards fly off at nearby monsters
          for (let s = 0; s < Math.min(6, ns); s++) {
            const q = this.nearestEnemy(p.ex + rnd(-2, 2), p.ez + rnd(-2, 2), 5);
            if (!q) break;
            const a = Math.atan2(q.z - p.ez, q.x - p.ex);
            this.projs.push({ owner: 'tower', kind: 'homing', child: true, tower: p.tower, target: q.id, x: p.ex, z: p.ez, y: 0.6, vx: Math.cos(a) * 14, vz: Math.sin(a) * 14, speed: 14, left: 7, r: 0.3, model: p.model, scale: (p.scale || 1) * 0.45, color: p.color, size: 0.15, hit: { ...p.hit, dmg: p.hit.dmg * 0.35 }, hitSet: new Set(), id: this.nextId++, t: 0 });
          }
          this.projs.splice(i, 1);
        }
        continue;
      }
      if (p.kind === 'homing') {
        const e = this.enemies.get(p.target);
        if (e) { const a = Math.atan2(e.z - p.z, e.x - p.x); p.vx = Math.cos(a) * p.speed; p.vz = Math.sin(a) * p.speed; }
      }
      const sx = p.vx * dt * slow, sz = p.vz * dt * slow;
      p.x += sx; p.z += sz; p.left -= Math.hypot(sx, sz);
      let done = p.left <= 0; const flies = !H || this.rideShot(p, Math.hypot(sx, sz)) || p.ghost;
      if (!flies) { done = true; p.x -= sx; p.z -= sz; if (p.explode && p.owner !== 'enemy') this.explode(p, p.x, p.z); this.emit({ k: 'puff', x: p.x, z: p.z, color: p.color }); } // v47: against a cliff
      else if (p.owner === 'enemy') {
        // hits a hero, a tower or the cavern
        let hitHero = null, hitMin = null;
        for (const P of this.players.values()) { const h = P.hero; if (!h.dead && Math.hypot(h.x - p.x, h.z - p.z) < h.r + p.r && (!H || this.shotLevel(p, h.x, h.z))) { hitHero = P; break; } }
        if (!hitHero) for (const m of this.minions.values()) if (!m.fly && !m.down && Math.hypot(m.x - p.x, m.z - p.z) < m.r + p.r && (!H || this.shotLevel(p, m.x, m.z))) { hitMin = m; break; }
        if (hitMin) { this.enemyProjHit(p, { kind: 'minion', id: hitMin.id }); done = true; }
        else if (hitHero) { this.enemyProjHit(p, { kind: 'hero', pid: hitHero.pid }); done = true; }
        else {
          const ti = this.tileOf(p.x), tj = this.tileOf(p.z), c = this.cellAt(ti, tj);
          if (H && !this.shotLevel(p, p.x, p.z)) { /* high over it */ }
          else if (c === TOWER || (c === FREE && this.towerAt[tj * this.N + ti])) { this.enemyProjHit(p, { kind: 'tower', id: this.towerAt[tj * this.N + ti] }); done = true; } // a wall in the way takes the shot
          else if (c === CAVERN) { this.enemyProjHit(p, { kind: 'cavern' }); done = true; }
          else if (c === SPIRE && this.cannons.length) { const q = this.cannons.find((k) => k.on && !k.y && Math.hypot(k.x - p.x, k.z - p.z) < 1.3); if (q) { this.enemyProjHit(p, { kind: 'cannon', n: q.n, x: q.x, z: q.z }); done = true; } } // v77
          else if (c === ROCK) done = true;
        }
      } else {
        if (!p.noHit) this.forNear(p.x, p.z, p.r + 1.5, (e) => {
          if (done || (p.hitSet && p.hitSet.has(e.id)) || (e.def.portal && p.owner === 'tower')) return;
          if (Math.hypot(e.x - p.x, e.z - p.z) > e.r + p.r || (H && !this.shotLevel(p, e.x, e.z))) return;
          if (p.hitSet) p.hitSet.add(e.id);
          this.friendlyProjHit(p, e);
          if (p.pierce > 0) { p.pierce--; return; }
          done = true;
        });
        if (!done && p.owner === 'hero' && this.cellAt(this.tileOf(p.x), this.tileOf(p.z)) === ROCK) done = true;
        if (done && p.left <= 0 && p.explode) this.explode(p, p.x, p.z); // a fireball that reaches the end of its flight still bursts
      }
      if (done) { this.projs.splice(i, 1); if (p.onEnd) p.onEnd(); }
    }
  }

  lobImpact(p, x, z, hit, splash) {
    this.emit({ k: 'boom', x, z, r: splash, color: p.color, small: true });
    for (const e of this.enemiesNear(x, z, splash)) {
      if (Math.hypot(e.x - x, e.z - z) > splash + e.r) continue;
      if (p.stun && Math.random() < p.stun) this.stunEnemy(e, p.stunDur * Math.max(1, p.stun));
      this.damageEnemy(e, hit, x, z);
    }
  }

  enemyProjHit(p, tg) {
    const shooter = p.shooter && this.enemies.get(p.shooter);
    if (p.explode) {
      this.emit({ k: 'boom', x: p.x, z: p.z, r: p.explode, color: p.color, small: true });
      for (const P of this.players.values()) { const h = P.hero; if (!h.dead && Math.hypot(h.x - p.x, h.z - p.z) < p.explode + h.r) this.damageHero(P, p.dmg, p.type, p.x, p.z, shooter, true); }
      if (tg.kind !== 'hero') this.hitFriendly(tg, p.dmg, p.type, p.x, p.z, shooter, true);
      return;
    }
    this.hitFriendly(tg, p.dmg, p.type, p.x, p.z, shooter, true);
    for (const [t, d] of p.xe || []) if (this.targetAlive(tg)) this.hitFriendly(tg, d, t, p.x, p.z, shooter, true);
    this.emit({ k: 'puff', x: p.x, z: p.z, color: p.color });
  }

  friendlyProjHit(p, e) {
    this.damageEnemy(e, p.hit, p.x - p.vx * 0.02, p.z - p.vz * 0.02); if (p.onHit) p.onHit(e);
    if (p.explode) this.explode(p, e.x, e.z, e.id); if (p.splinter > 0) this.iceSplinters(p, e);
    // arrows: split in two, or bounce on to another enemy
    if (p.owner === 'tower') {
      const nSplit = p.child ? 0 : this.rollCount(p.split || 0); // over 100%: more pairs
      for (let sp = 0; sp < Math.min(4, nSplit); sp++) {
        const a = Math.atan2(p.vz, p.vx);
        for (const s of [-0.6 - sp * 0.3, 0.6 + sp * 0.3]) {
          const near = this.nearestEnemy(e.x + Math.cos(a + s) * 2, e.z + Math.sin(a + s) * 2, 5, (q) => q !== e);
          this.projs.push({ ...p, id: this.nextId++, child: true, target: near ? near.id : 0, kind: near ? 'homing' : 'straight', x: e.x, z: e.z, vx: Math.cos(a + s) * p.speed, vz: Math.sin(a + s) * p.speed, left: 6, hitSet: new Set([e.id]), hit: { ...p.hit, dmg: p.hit.dmg * 0.6 }, ...again(p) });
        }
        this.emit({ k: 'split', x: e.x, z: e.z });
      }
      if (p.bounce && !p.bolt && p.bounces < 3 + Math.floor(p.bounce) && Math.random() < p.bounce) { // over 100%: always bounces, and more times
        const next = this.nearestEnemy(e.x, e.z, 5, (q) => q !== e && !p.hitSet.has(q.id));
        if (next) {
          const a = Math.atan2(next.z - e.z, next.x - e.x);
          this.projs.push({ ...p, id: this.nextId++, target: next.id, kind: 'homing', x: e.x, z: e.z, vx: Math.cos(a) * p.speed, vz: Math.sin(a) * p.speed, left: 7, bounces: p.bounces + 1, hitSet: new Set(p.hitSet), ...again(p) });
          this.emit({ k: 'bounce', x: e.x, z: e.z });
        }
      }
    }
  }

  explode(p, x, z, skipId) {
    const r = p.explode.r;
    this.emit({ k: 'boom', x, z, r, color: p.color });
    const hit = { ...p.hit, dmg: p.hit.dmg * (p.explode.mul || 1), kb: 0.2 };
    for (const e of this.enemiesNear(x, z, r)) if (e.id !== skipId && Math.hypot(e.x - x, e.z - z) < r + e.r) this.damageEnemy(e, hit, x, z);
    if (p.ground) this.grounds.push({ x, z, r: p.ground.radius, t: 0, dur: p.ground.duration, dps: p.ground.dps, kind: p.ground.kind, tick: 0, src: p.owner, combust: p.hit && p.hit.combust });
  }

  updateGrounds(dt) {
    for (let i = this.grounds.length - 1; i >= 0; i--) {
      const g = this.grounds[i];
      g.t += dt; g.tick += dt;
      if (g.tick >= 0.33) {
        const step = g.tick; g.tick = 0;
        if (g.fn) g.fn(g, step, this.enemiesNear(g.x, g.z, g.r).filter((e) => !e.def.portal && Math.hypot(e.x - g.x, e.z - g.z) < g.r + e.r * 0.5)); // v63: rain, gas, steam
        else if (g.kind === 'frost') { // Permafrost: a cold field that slows, no damage
          for (const e of this.enemiesNear(g.x, g.z, g.r)) if (Math.hypot(e.x - g.x, e.z - g.z) < g.r + e.r * 0.5) this.slowEnemy(e, g.slow, 0.6);
        } else {
          const hit = { dmg: g.dps * step, type: g.type || (g.kind === 'poison' ? 'poison' : 'fire'), crit: g.crit || 0, critMul: g.critMul || 1.5, ce: g.ce, src: g.src, combust: g.combust };
          for (const e of this.enemiesNear(g.x, g.z, g.r)) if (Math.hypot(e.x - g.x, e.z - g.z) < g.r + e.r * 0.5) { if (g.slow) this.slowEnemy(e, g.slow, 0.6); this.damageEnemy(e, hit, undefined, undefined, { dot: true, noCrit: !g.crit }); }
        }
      }
      if (g.t >= g.dur) { this.grounds.splice(i, 1); if (g.kind === 'gas') this.gasN--; }
    }
  }

  updatePending() {
    if (!this.pending.length) return;
    const now = this.t, keep = [];
    for (const p of this.pending) { if (p.t <= now) p.fn(); else keep.push(p); }
    this.pending = keep;
  }
}

/** v64: the numbers of one tower as it would stand in a battle now, without gold or stones (for the menus). */
export function towerNumbers(data, profile, id) {
  const def = data.towers[id], t = { def, mods: towerTreeMods(data, profile, id), levels: {}, specials: {}, hp: 0, maxHp: 0 }; World.prototype.recalcTower.call({ data, G: data.game }, t, true); return t;
}

Object.assign(World.prototype, stoneMethods, nightMethods, portalMethods, spireMethods, cartMethods, cannonMethods, krakenMethods, uniqueMethods, engineerMethods, sceneryMethods, shapeMethods, terrainMethods, heightMethods, foeMethods, blockMethods, perkMethods, holyMethods, gearMethods, monkMethods, witchMethods, spellMethods, prestigeMethods, bossMethods, doorMethods, shipWorldMethods);
