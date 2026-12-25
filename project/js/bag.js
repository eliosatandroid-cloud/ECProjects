/* v55: a bag with places: items take up room (width x height, in squares). Only arithmetic, no screen and no save: js/profile.js keeps the
 * bag and the stash with it, js/bagui.js draws them. An item's place is it.x, it.y (its top left square); in the stash also it.t (which tab).
 * It runs when a bag is opened or changed and when a hero comes home, never during a battle. */

const rules = (data) => (data.game.items || {}).bag || {};
/** How big the bag is, [columns, rows]: taller than it is wide. */
export const bagShape = (data) => { const R = rules(data); return [R.columns || 8, R.rows || 14]; };
export const stashTabs = (data) => rules(data).stashTabs || 5;
/** The room an item takes, [columns, rows]: "size" in its own file, else by its kind of slot ("sizes" in game.json). */
export function sizeOf(data, base) {
  const b = data.items[base] || {}, S = rules(data).sizes || {}, [W, H] = bagShape(data), s = b.size || (b.twoHanded && S.twoHanded) || S[b.slot] || [1, 1];
  return [Math.max(1, Math.min(W, s[0])), Math.max(1, Math.min(H, s[1]))];
}

/** An empty bag: one entry for every square, null or the item that covers it. */
export const emptyBag = (data) => { const [W, H] = bagShape(data); return { W, H, sq: new Array(W * H).fill(null) }; };
export function cover(data, G, it, on = it) { const [w, h] = sizeOf(data, it.base); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) G.sq[(it.y + j) * G.W + it.x + i] = on; }
/** What lies in this rectangle: null when it sticks out, else the items under it. */
export function under(G, x, y, w, h, but) {
  if (!(x >= 0 && y >= 0 && x + w <= G.W && y + h <= G.H) || x % 1 || y % 1) return null; const out = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = G.sq[(y + j) * G.W + x + i]; if (q && q !== but && !out.includes(q)) out.push(q); }
  return out;
}
/** The first free place for an item, from the top: [x, y], or null. */
export function freePlace(data, G, base) {
  const [w, h] = sizeOf(data, base);
  for (let y = 0; y + h <= G.H; y++) for (let x = 0; x + w <= G.W; x++) if (!G.sq[y * G.W + x] && !under(G, x, y, w, h).length) return [x, y];
  return null;
}
/** Lay out a bag: items keep their place if it is a good one, the others get a free one. Returns { G, left: those there is no room for (they have no x) }.
 *  An item marked "over" already waits beside the bag: it is not put in by itself. */
export function layOut(data, items) {
  const G = emptyBag(data), todo = [], left = [];
  for (const it of items) { const [w, h] = sizeOf(data, it.base), q = it.x === undefined ? null : under(G, it.x, it.y, w, h); if (q && !q.length) cover(data, G, it); else { delete it.x; delete it.y; (it.over ? left : todo).push(it); } }
  todo.sort((a, b) => area(data, b) - area(data, a)); // (the big ones first: more fits)
  for (const it of todo) { const p = freePlace(data, G, it.base); if (p) { [it.x, it.y] = p; cover(data, G, it); } else left.push(it); }
  return { G, left };
}
export const area = (data, it) => { const [w, h] = sizeOf(data, it.base); return w * h; };
const ORDER = { mainHand: 0, offHand: 1, quiver: 2, body: 3, head: 4, hands: 5, feet: 6, ring: 7, charm: 8 };
/** Tidy up: tall ones first, the same kinds together. Nothing changes (false) should less fit that way. */
export function tidy(data, items) {
  const was = items.map((it) => [it.x, it.y]), n0 = items.filter((it) => it.x !== undefined).length, b = (it) => data.items[it.base] || {}, G = emptyBag(data); let n = 0;
  const list = items.slice().sort((p, q) => sizeOf(data, q.base)[1] - sizeOf(data, p.base)[1] || area(data, q) - area(data, p) || (ORDER[b(p).slot] ?? 9) - (ORDER[b(q).slot] ?? 9) || String(b(p).kind).localeCompare(String(b(q).kind)) || String(p.base).localeCompare(String(q.base)));
  for (const it of list) { const p = freePlace(data, G, it.base); delete it.x; delete it.y; if (p) { [it.x, it.y] = p; cover(data, G, it); n++; } }
  if (n >= n0) return true; items.forEach((it, i) => { [it.x, it.y] = was[i]; if (it.x === undefined) { delete it.x; delete it.y; } }); return false;
}
/** Put an item down at a square. One item in the way changes places with it (or moves to a free place). items: all in this bag; from: where it came from, if from this bag.
 *  Returns '' or why not ('out': sticks out, 'full': no room); nothing is changed then. */
export function putDown(data, items, it, x, y) {
  const inside = items.filter((q) => q !== it && q.x !== undefined), G = emptyBag(data); for (const q of inside) cover(data, G, q);
  const [w, h] = sizeOf(data, it.base), hit = under(G, x, y, w, h), was = [it.x, it.y]; if (!hit) return 'out'; if (hit.length > 1) return 'full';
  const o = hit[0]; if (o) {
    const at = [o.x, o.y]; cover(data, G, o, null); cover(data, G, { base: it.base, x, y }, it); const [ow, oh] = sizeOf(data, o.base);
    const back = items.includes(it) && was[0] !== undefined && (under(G, was[0], was[1], ow, oh) || [o]).length === 0 ? was : freePlace(data, G, o.base); if (!back) { [o.x, o.y] = at; return 'full'; } [o.x, o.y] = back;
  }
  it.x = x; it.y = y; delete it.over; return '';
}
