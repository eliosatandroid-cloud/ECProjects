// v35: night. A region with "night": { ... } in its file can also be played after dark, once its wave 10 boss has been beaten.
// Rules in data/game.json "night": towers see less far in the dark, more monsters are enchanted, and they are a little tougher.
// The look: "night.look" in game.json for every region; "look", "props", "placed" and "path" (lights along the ways in) in the region's own "night".
const LIT = 0.85; // how much of a lamp's reach counts as lit

/** May this region be played at night? (Its boss of wave "from" must have been beaten, on any difficulty.) */
export function nightOpen(data, profile, region) {
  const N = data.game.night;
  if (!N || !region || !region.night) return false;
  if (profile.settings.unlockAll) return true;
  return Object.entries(profile.cleared || {}).some(([k, w]) => k.startsWith(region.id + ':') && w >= (N.from || 10));
}

/** The same region after dark: its own file with the night's light, and more lamps. */
export function nightRegion(data, R) {
  const N = data.game.night || {}, O = R.night || {};
  return { ...R, ...(N.look || {}), ...(O.look || {}), props: [...(R.props || []), ...(O.props || [])], placed: [...(R.placed || []), ...(O.placed || [])] };
}

/** Methods of the World (see world.js). */
export const nightMethods = {
  /** Lights along the way from every gate to the defended spot, turn and turn about on both sides. Nothing can be built on them. */
  lightPaths(rand) {
    const L = this.region.night && this.region.night.path; if (!L) return;
    this.lampCells = new Set();
    for (const g of this.gates) {
      const c = this.nearCavern(g.x, g.z);
      const dx = c.x - g.x, dz = c.z - g.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; let side = rand() < 0.5 ? 1 : -1;
      for (let d = L.from || 6; d < l - (L.keep || 7); d += L.every || 9, side = -side) {
        for (const off of [L.side || 2.6, 3.8, -2.6, 5, -3.8]) { // the first free spot beside the way
          const i = this.tileOf(g.x + ux * d - uz * off * side), j = this.tileOf(g.z + uz * d + ux * off * side), k = j * this.N + i;
          if (!this.inGrid(i, j) || this.cells[k] !== 0) continue;
          this.cells[k] = 4; this.lampCells.add(k); // KEEP: walkable, never buildable
          this.props.push({ model: L.model || 'brazier', x: this.tx(i), z: this.tx(j), rot: rand() * 360, scale: 1, jitter: 0 }); break;
        }
      }
    }
  },

  /** Which tiles the standing lamps light (lamps on props, at the gates and at the defended spot). */
  mapLamps() {
    const N = this.N, M = (this.litTiles = new Uint8Array(N * N)), R = this.region, D = this.data.models;
    const add = (ref, x, z, s = 1, yaw = 0) => {
      const L = D[ref] && D[ref].lamp; if (!L) return;
      const o = L.offset || [0, 0], q = Math.cos(yaw), p = Math.sin(yaw), r = (L.r || 4) * Math.sqrt(s) * LIT, lx = x + (o[0] * q + (o[1] || 0) * p) * s, lz = z + (-o[0] * p + (o[1] || 0) * q) * s;
      for (let j = Math.max(0, this.tileOf(lz - r)); j <= Math.min(N - 1, this.tileOf(lz + r)); j++) for (let i = Math.max(0, this.tileOf(lx - r)); i <= Math.min(N - 1, this.tileOf(lx + r)); i++) if (Math.hypot(this.tx(i) - lx, this.tx(j) - lz) < r) M[j * N + i] = 1;
    };
    for (const p of this.props) add(p.model, p.x, p.z, p.scale || 1, (-(p.rot || 0) * Math.PI) / 180);
    for (const g of this.gates) if (!g.dead) add((R.gateModels && R.gateModels[g.id]) || R.gateModel || 'portal', g.x, g.z);
    for (const c of this.caverns) add(c.model, c.x, c.z);
  },

  /** Can the towers see this monster well? In lamp light, beside a hero or a tower, burning, enchanted, or a boss (they glow). Looked up 4 times a second. */
  isLit(e) {
    if (e.litT > this.t) return e.lit;
    e.litT = this.t + 0.25;
    if (e.ench || e.boss || (this.t < e.burnUntil && e.burnDps > 0)) return (e.lit = true);
    const i = this.tileOf(e.x), j = this.tileOf(e.z);
    if (this.inGrid(i, j) && this.litTiles[j * this.N + i]) return (e.lit = true);
    const r = ((this.region.dark && this.region.dark.hero && this.region.dark.hero.r) || 4.5) * LIT;
    for (const P of this.players.values()) if (P.hero && !P.hero.dead && Math.hypot(P.hero.x - e.x, P.hero.z - e.z) < r * ((P.stats && P.stats.lightRadius) || 1)) return (e.lit = true);
    for (const m of this.minions.values()) if (m.light && !m.down && Math.hypot(m.x - e.x, m.z - e.z) < m.light * LIT) return (e.lit = true); // a mercenary with a torch
    return (e.lit = this.towerWithin(e.x, e.z, 2.6));
  },

  /** Is a monster within a tower's reach? At night that is shorter for monsters in the dark. */
  towerSees(t, e, range) {
    const d = Math.hypot(e.x - t.x, e.z - t.z) - e.r, ty = t.def.attack && t.def.attack.type; if (this.heights && ty !== 'nova') range *= this.carryTo(t, e, ty === 'lob' ? 'high' : 'straight'); // v48: farther downhill, less far uphill
    if (this.heights && ty !== 'lob' && !(ty === 'nova' ? this.sameLevel(t.x, t.z, e.x, e.z) : this.lineOver(t.x, t.z, e.x, e.z, 2.4))) return false; // v47: not through a cliff (High Arc throws over it)
    return d <= range && (!this.night || d <= range * this.nightRange || this.isLit(e));
  },
};
