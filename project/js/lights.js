// v33: light sources in dark places. The light on the ground is kept as one small picture seen from above (128 x 128 dots over the whole
// map); everything that is drawn looks its brightness up there once per dot of the screen. So sixty lamps cost the same as one.
//
// A region is dark when its file has "dark": { "light": 0.3 (how much of the normal light is left), "lamps": 1.7 (strength of all lamps),
// "hero": lamp, "tower": lamp, "shot": lamp, "monsters": 0..1 (how much monsters shine by themselves) }. A lamp is
// { "color": "#ff9a3d", "r": reach in metres, "power": 1, "flicker": 0..1 }. Models may have a "lamp" too: camp fires, lanterns, crystals, towers.
import { GROUNDS } from './prestigefx.js';
import { hexToRgb, clamp } from './gl/math.js';

const N = 128, EDGE = 6, STEP = 0.045; // dots across, metres of border, seconds between two pictures

/** Spells give light, arrows and stones do not. (A co-op partner's device is not told the damage type: there the colour decides.) */
function shines(p) {
  if (/^proj_(arrow|bone_arrow|rock|water_blob)$|stone|knife|dagger|axe/.test(p.model || '')) return false;
  const t = (p.hit && p.hit.type) || p.type; if (t) return t !== 'physical' && t !== 'seismic';
  const c = hexToRgb(p.color || '#ffffff'); return Math.max(...c) - Math.min(...c) > 0.25;
}

export class Lights {
  constructor(scene) { this.s = scene; this.on = false; this.want = true; this.flashes = []; this.px = new Uint8Array(N * N * 3); this.calm = null; this.fire = null; this.t = 0; this.next = 0; }

  /** Collect the lamps that never move and work out what they light. Called for every new map, and when the setting changes. */
  setWorld(w) {
    const D = w && w.region && w.region.dark; this.flashes.length = 0; this.heroC = null; this.on = !!(D && this.want && (!w.village || w.night)); this.D = D || null; this.w = w;
    const r = this.s.r; if (!this.on) { r.setLamps(null); this.calm = this.fire = null; return; }
    this.half = w.half + EDGE; this.span = this.half * 2; this.calm = new Float32Array(N * N * 3); this.fire = new Float32Array(N * N * 3); this.lit = 0;
    const add = (ref, x, z, s = 1, yaw = 0) => {
      const spec = this.s.lib.resolve(ref), L = spec && spec.lamp; if (!L) return;
      const o = L.offset || [0, 0], c = Math.cos(yaw), q = Math.sin(yaw); // (yaw as in the props: turned about the up axis)
      this.stamp(L.flicker ? this.fire : this.calm, { x: x + (o[0] * c + (o[1] || 0) * q) * s, z: z + (-o[0] * q + (o[1] || 0) * c) * s, r: (L.r || 4) * Math.sqrt(s), c: this.colour(L) }, true); this.lit++;
    };
    for (const p of w.props) add(p.model, p.x, p.z, p.scale || 1, (-(p.rot || 0) * Math.PI) / 180);
    for (const g of w.gates) if (!g.dead) add((w.region.gateModels && w.region.gateModels[g.id]) || w.region.gateModel || 'portal', g.x, g.z);
    for (const c of w.village || w.cart ? [] : w.caverns) add(c.model, c.x, c.z); if (w.chest) add('royal_chest', w.chest.x, w.chest.z); if (w.tomb) add(w.tomb.open ? 'tomb_open' : 'tomb_closed', w.tomb.x, w.tomb.z);
    this.next = 0;
  }

  colour(L, d = '#ffc27a') { const c = hexToRgb(L.color || d), p = L.power === undefined ? 1 : L.power; return [c[0] * c[0] * p * 1.5, c[1] * c[1] * p * 1.5, c[2] * c[2] * p * 1.5]; } // (squared: lights are purer than paint)

  /** Add a lamp to a picture. shade: walls and rocks in its way keep most of the light out. */
  stamp(A, l, shade) {
    const w = this.w, k = N / this.span, ci = (l.x + this.half) * k - 0.5, cj = (l.z + this.half) * k - 0.5, R = l.r * k, R2 = R * R;
    const a0 = Math.max(1, Math.ceil(ci - R)), a1 = Math.min(N - 2, Math.floor(ci + R)), b0 = Math.max(1, Math.ceil(cj - R)), b1 = Math.min(N - 2, Math.floor(cj + R));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const dx = a - ci, dy = b - cj, d2 = dx * dx + dy * dy; if (d2 >= R2) continue;
      const d = Math.sqrt(d2) / R; let v = 1 - d; v = v * v * (1.75 - 0.75 * v);
      if (shade) { const m = d * l.r, n = Math.ceil(m / 0.7); for (let q = 1; q < n; q++) { const f = q / n; if (m * f < 1.5) continue; const i = w.tileOf(l.x + (dx / k) * f), j = w.tileOf(l.z + (dy / k) * f); if (w.inGrid(i, j) && w.cellAt(i, j) === 1) { v *= 0.3; break; } } }
      const o = (b * N + a) * 3; A[o] += l.c[0] * v; A[o + 1] += l.c[1] * v; A[o + 2] += l.c[2] * v;
    }
  }

  /** A short flash: an explosion, a bolt of lightning. */
  flash(x, z, r, c, dur = 0.35, power = 1) { if (this.on && this.flashes.length < 24) this.flashes.push({ x, z, r: clamp(r, 1.5, 9), c: [c[0] * power * 1.6, c[1] * power * 1.6, c[2] * power * 1.6], t: 0, dur }); }

  /** Things that happen and light up the place for a moment. */
  event(e, colours) {
    switch (e.k) {
      case 'boom': this.flash(e.x, e.z, (e.r || 2) * 1.8, hexToRgb(e.color || '#ffd9a0'), e.small ? 0.22 : 0.4, e.small ? 0.7 : 1.1); break;
      case 'overdrive': this.flash(e.x, e.z, e.r * 1.3, hexToRgb(e.color), 0.6, 1.1); break; // v37
      case 'nova': this.flash(e.x, e.z, (e.r || 3) * 1.3, hexToRgb(e.color || '#ffffff'), 0.5, 0.9); break;
      case 'zap': { const c = hexToRgb(e.color || colours.lightning || '#fff36b'), P = e.pts || []; for (let i = 0; i < P.length && i < 6; i++) this.flash(P[i][0], P[i][2], 3.4, c, 0.24, 0.9); break; }
      case 'cacheOpen': this.flash(e.x, e.z, 5, [1, 0.8, 0.35], 0.7, 1); break;
      case 'level': case 'respawn': if (e.x !== undefined) this.flash(e.x, e.z, 6, [0.7, 0.95, 0.75], 0.8, 0.9); break;
      default: break;
    }
  }

  /** How bright it is at a spot, 0 .. 1 and more (for smoke, which is not drawn with the lit shaders). */
  at(x, z) {
    if (!this.on) return 1;
    const k = N / this.span, i = Math.round((x + this.half) * k - 0.5), j = Math.round((z + this.half) * k - 0.5), d = this.D.light || 0.3; if (i < 0 || j < 0 || i >= N || j >= N) return d;
    const o = (j * N + i) * 3; return Math.min(1.1, d + ((this.px[o] + this.px[o + 1] + this.px[o + 2]) / 765) * 1.4);
  }

  /** Once per frame: move the lamps that move, about 20 times a second. */
  update(dt) {
    if (!this.on) return;
    for (const f of this.flashes) f.t += dt; if (this.flashes.length) this.flashes = this.flashes.filter((f) => f.t < f.dur);
    this.t += dt; if (this.t < this.next) return; this.next = this.t + STEP;
    const s = this.s, w = this.w, D = this.D, P = this.px, A = this.calm, F = this.fire, t = this.t, wob = 1 + 0.05 * Math.sin(t * 11) + 0.04 * Math.sin(t * 17.3 + 1) + 0.03 * Math.sin(t * 5.1), M = this.M || (this.M = new Float32Array(N * N * 3));
    for (let i = 0; i < M.length; i++) M[i] = A[i] + F[i] * wob;
    let left = 60; const put = (x, z, r, c, p = 1) => { if (left-- > 0) this.stamp(M, { x, z, r, c: p === 1 ? c : [c[0] * p, c[1] * p, c[2] * p] }); };
    const near = (x, z) => Math.abs(x - s.cam.x) < 30 && Math.abs(z - s.cam.z) < 30, col = (h, d) => { const m = this.cols || (this.cols = new Map()), k = h || d; let c = m.get(k); if (!c) m.set(k, (c = this.colour({ color: k }))); return c; };
    const H = D.hero || {}; if (!this.heroC) this.heroC = this.colour(H, '#cfc3b0'); for (const Q of w.players.values()) { const h = Q.hero; if (h.dead) continue; const off = s.data.items[(Q.equip || {}).offHand], sp = off && s.lib.resolve(off.model), T = sp && sp.lamp; put(h.x, h.z, (H.r || 4) * ((Q.stats && Q.stats.lightRadius) || 1), T ? this.lampC(T) : this.heroC, T ? 0.85 * wob * wob : 1); } // v36: a torch lights more, and warmer
    for (const v of s.towerViews.values()) {
      if (!near(v.t.x, v.t.z)) continue;
      const spec = s.lib.resolve(v.t.def.model), L = (spec && spec.lamp) || D.tower; if (!L) continue;
      put(v.t.x, v.t.z, (L.r || 3.4) + Math.min(1.5, (v.t.evo || 0) * 0.05) + v.recoil, this.lampC(L, v.t.def.color), (0.75 + v.recoil * 0.8) * (L.flicker ? wob * wob : 1) * v.built);
    }
    if (w.cart && !w.cart.gone && near(w.cavern.x, w.cavern.z)) put(w.cavern.x, w.cavern.z, w.cart.fuse ? 9 : 7, col('#ffb45e'), 0.95 * wob); // v73
    const S = D.shot || {}; for (const p of w.projs) { // arrows and stones give no light, spells do
      if (p.shines === undefined) p.shines = shines(p); if (!p.shines || !near(p.x, p.z)) continue;
      put(p.x, p.z, (S.r || 3) * (1 + Math.min(1, (p.scale || 1) - 1) * 0.5), col(p.color, '#ffd9a0'), S.power || 1);
    }
    for (const g of w.grounds) if (g.kind !== 'quake' && near(g.x, g.z)) put(g.x, g.z, g.r * 1.7 + 1, col(GROUNDS[g.kind] ? GROUNDS[g.kind][1] : g.kind === 'poison' ? '#6fe05a' : g.kind === 'frost' ? '#9fd4ff' : '#ff7a26'), (GROUNDS[g.kind] || g.kind === 'poison' ? 0.55 : g.kind === 'frost' ? 0.6 : 1.05 * wob * wob) * Math.min(1, g.t * 4) * (1 - (g.t / g.dur) ** 2));
    for (const v of s.enemyViews.values()) if (left > 8 && (v.burning || v.e.boss || v.e.ench) && near(v.x, v.z)) { if (v.burning) put(v.x, v.z, 2.6, col('#ff7a26'), 0.8 * wob); else if (v.e.boss) put(v.x, v.z, 4.5, col('#ff5a48'), 0.7); else put(v.x, v.z, 2.4, col((s.data.game.damageColors || {})[v.e.ench], '#ffffff'), 0.6); }
    for (const v of s.minionViews.values()) if (left > 6 && near(v.x, v.z)) { if (v.merc) { const o = s.data.items[String(v.kind).split(':')[3]], sp = o && s.lib.resolve(o.model), T = sp && sp.lamp; if (T) put(v.x, v.z, 5.5, this.lampC(T), 0.75 * wob); else put(v.x, v.z, 2.6, this.heroC, 0.7); } else put(v.x, v.z, 2, [v.col[0], v.col[1], v.col[2]], 0.45); }
    for (const q of w.caches || []) if (near(q.x, q.z)) put(q.x, q.z, 3, col('#ffcf5a'), 0.9);
    for (const f of this.flashes) { const k = 1 - f.t / f.dur; put(f.x, f.z, f.r * (0.8 + 0.2 * k), f.c, k * k); }
    const q = 105; for (let i = 0; i < P.length; i++) { const v = M[i] * q; P[i] = v > 255 ? 255 : v; }
    s.r.setLamps(P, N, this.span, D.lamps || 1.7);
  }
  lampC(L, own) { const m = this.lc || (this.lc = new Map()), k = L.color || own; let e = m.get(L); if (!e) m.set(L, (e = {})); return e[k] || (e[k] = this.colour({ ...L, color: k })); }
}
