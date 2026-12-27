// v76: the great ship of "Crossing the Black Sea" lies at a shore as well ("The Landing"): the same outline, hull, deck, masts and cabin, taken from its own region.
// Region "cannons": { "mode": "shore", "ship": { "like": "black_sea" (the region it comes from), "off": metres from the shoreline to its middle line, "y": height of the deck above the water,
//   "x": [where its cannons stand, in metres from the pier] } }. Nobody can go aboard: it lies outside the field. What the cannons do: js/cannons.js.
import { shapeMethods, outline } from './shape.js';

/** A stand-in for the world of a ship, with only what the outline, hull and deck need. */
export function shipWorld(R) {
  const S = R.shape, W = { region: R, half: S.half, tile: 2, N: S.half, setShape: shapeMethods.setShape, rimAt: shapeMethods.rimAt, outBy: shapeMethods.outBy, cellAt: () => 0, overEdge(x, z) { return this.outBy(x, z) - 0.95; } };
  W.setShape(outline(S), S.half); return W;
}
/** The stretch of the rail beside x on one side (s: 1 or -1), with the z of the line there. */
export function shipSideAt(W, x, s) { for (const e of W.rim) { const a = Math.min(e.x, e.x2), b = Math.max(e.x, e.x2); if (x >= a && x <= b && b - a > 0.01 && (e.z + e.z2) * s > 0) return { z: e.z + ((e.z2 - e.z) * (x - e.x)) / (e.x2 - e.x), nx: e.nx, nz: e.nz }; } return { z: 0, nx: 0, nz: s }; }
/** The turn of a prop that stands along the rail (its own Z towards the rail or away from it). */
const along = (e) => (Math.atan2(e.nz, e.nx) * 180) / Math.PI;

export const shipWorldMethods = {
  /** Lay the ship at the shore: everything on it becomes scenery. Returns the places of its cannons. */
  moorShip(Q) {
    const R = this.data.regions[Q.like], W = shipWorld(R), cx = this.cavern.x, cz = this.shoreZ(cx) - (Q.off || 16), y = Q.y || 4.2; this.ship = { W, x: cx, z: cz, y };
    const put = (model, x, z, rot = 0) => this.props.push({ model, x: cx + x, z: cz + z, y, rot, scale: 1, jitter: 0, outside: true, deco: true });
    put(R.defend.model, 0, 0); for (const p of R.placed || []) if (!/^ship_(shotrack|powder)$/.test(p.model)) put(p.model, p.x, p.z, p.rot || 0);
    for (const e of W.rim) { const n = Math.max(1, Math.round(e.l / 2)); for (let k = 0; k < n; k++) { const t = ((k + 0.5) / n) * e.l; put(R.border.wall.model, e.x + e.dx * t + e.nx * 0.75, e.z + e.dz * t + e.nz * 0.75, along(e)); } }
    const guns = (Q.x || [-10.5, -3.5, 3.5, 10.5]).map((x) => ({ x, e: shipSideAt(W, x, 1) })), T = (x, s, model, back) => { const e = shipSideAt(W, x, s); put(model, x - e.nx * back, e.z - e.nz * back, along(e) - 90 + (model === 'ship_powder' ? 180 : 0)); };
    for (const g of guns) { T(g.x + 1.9, 1, 'ship_shotrack', 0.9); T(g.x - 1.9, 1, 'ship_powder', 1); }
    for (const x of [-7, 0, 7]) { const e = shipSideAt(W, x, -1); put('ship_cannon', x - e.nx * 1.1, e.z - e.nz * 1.1, along(e)); T(x + 1.9, -1, 'ship_shotrack', 0.9); }
    for (const [m, x, z, r] of [['ship_hatch', 7.5, 0, 0], ['ship_crates', -8.5, 2.4, 20], ['ship_barrels', 4, -4.4, 0], ['ship_planks', -5, -3.6, 80], ['ship_coil', 4, 3.4, 0], ['ship_sailroll', -14.6, 1.2, 70]]) put(m, x, z, r);
    return guns.map((g) => ({ x: cx + g.x - g.e.nx * 1.1, z: cz + g.e.z - g.e.nz * 1.1, y, dx: g.x }));
  },
};

export const shipViewMethods = {
  /** The hull and the deck of a ship at the shore, into the meshes of the ground. */
  layMoored(at, rgb, hash) {
    const s = this.world.ship; if (!s) return; const W = s.W, R = W.region, mv = (p) => [p[0] + s.x, p[1] + s.y, p[2] + s.z];
    const over = (x, z) => { const M = at(x + s.x, z + s.z); return { tri: (a, b, c, col, want, soft) => M.tri(mv(a), mv(b), mv(c), col, want, soft), poly: (P, y, c) => M.poly(P.map((p) => [p[0] + s.x, p[1] + s.z]), y + s.y, c) }; };
    this.layHull(over, rgb, W, s.y + 0.4); this.layPlanks(W, over, rgb(R.ground.planks[0]), rgb(R.ground.planks[1]), (x, z) => W.overEdge(x, z), hash);
    const K = this.hullLine(0.02, W), dark = rgb('#3a2a20'); K.forEach((p, i) => { const q = K[(i + 1) % K.length]; at(p.x * 0.6 + s.x, p.z * 0.6 + s.z).poly([[s.x, s.z], [p.x + s.x, p.z + s.z], [q.x + s.x, q.z + s.z]], s.y - 0.02, dark); }); // (under the gaps between the planks)
    const o = this.hullAt(s.y, W), L = this.hullLine(o, W), foam = rgb((this.world.region.water || {}).foam || '#e0f0f4'); let run = 0; // a line of foam round it
    L.forEach((p, i) => { const q = L[(i + 1) % L.length], a = 0.3 + 0.16 * Math.sin(run * 0.9), b = 0.3 + 0.16 * Math.sin((run += Math.hypot(q.x - p.x, q.z - p.z)) * 0.9), V = (e, u) => [e.x + e.nx * u + s.x, e.z + e.nz * u + s.z]; at(p.x + s.x, p.z + s.z).poly([V(p, -0.3), V(q, -0.3), V(q, b), V(p, a)], 0.03, foam); });
  },
};
