// Draws the world with the small WebGL renderer: ground, props, cavern, towers, hero, monsters, effects, and a 2D overlay.
import { Renderer, InstanceBatch, CLASSIC } from './gl/renderer.js';
import { ModelLibrary, updateWorld, flatten, updateFlat, animate, blink } from './gl/model.js';
import { hang } from './gl/hang.js';
import { Lights } from './lights.js';
import { equipInfo, resolveAnim } from './gl/anim.js';
import * as G from './gl/geometry.js';
import { mat4, hexToRgb, deg, clamp, lerp } from './gl/math.js';
import * as Sfx from './sfx.js';
import { FxLayer } from './fx.js';
import { highGround } from './heights.js';
import { smokeMethods } from './smoke.js';
import { holyFxMethods } from './holyfx.js';
import { monkFxMethods } from './monkfx.js';
import { witchFxMethods } from './witchfx.js';
import { spellFxMethods } from './spellfx.js';
import { prestigeFxMethods, GROUNDS, SHEER_SHOT } from './prestigefx.js';
import { mercFxMethods } from './mercfx.js';
import { foeFxMethods } from './foefx.js';
import { krakenFxMethods } from './krakenfx.js';
import { uniqueFxMethods } from './uniquefx.js';
import { mapMethods } from './worldterrain.js';
import { cartFxMethods } from './cartfx.js';
import { cannonFxMethods } from './cannonfx.js';
import { stormMethods } from './storm.js';
import { shipViewMethods } from './ship.js';
import { skyMethods } from './sky.js';
import { critterMethods } from './critters.js';

const TAU = Math.PI * 2;
const MAX_PARTICLES = 2200;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
/** 1 -> I, 4 -> IV, 14 -> XIV ... */
function roman(n) { let out = ''; for (const [v, s] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { out += s; n -= v; } return out; }

import { cutPoly, rockFace, edgeLines, mountainSkin } from './terrain.js';
import { $t, say } from './lang.js';
const SND_HIT = { physical: 'hit', fire: 'hit_fire', cold: 'hit_ice', lightning: 'zap', arcane: 'hit_magic', poison: 'splat', seismic: 'hit_heavy' };

function hash2(x, z) { const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return h - Math.floor(h); }
/** v25: the level-up chevrons: how many, how long each lives (s), the gap between them, how far they rise and how wide they are (m). */
const CHEV = { n: 3, dur: 0.6, gap: 0.09, rise: 2.7, width: 0.62 };
const STRIDE = 2.6; // v30: how far a hero's steps carry (radians of the walk per metre; 2 pi = two steps)
const CROWD = 60; // v22: with more monsters than this on screen, their limbs move every second frame

function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, s = (t) => t * t * (3 - 2 * t);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), s(xf)), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), s(xf)), s(zf));
}

class Mesh {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.ylo = 0; this.yhi = 0; }
  quad(x0, z0, x1, z1, y, c) { // flat, facing up
    if (y < this.ylo) this.ylo = y;
    const p = [[x0, y, z0], [x1, y, z1], [x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1]];
    for (const q of p) { this.pos.push(...q); this.nrm.push(0, 1, 0); this.col.push(c[0], c[1], c[2], 0); }
  }
  /** v41: one flat triangle, turned so that it faces `want`. */
  tri(a, b, c, col, want, soft = 0) { // soft: how much of its light it takes from `want` itself (0..1)
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-7) return;
    if (nx * want[0] + ny * want[1] + nz * want[2] < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
    nx /= l; ny /= l; nz /= l; if (soft) { const w = Math.hypot(want[0], want[1], want[2]); nx += (want[0] / w - nx) * soft; ny += (want[1] / w - ny) * soft; nz += (want[2] / w - nz) * soft; const q = Math.hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q; }
    for (const p of [a, b, c]) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(nx, ny, nz); this.col.push(col[0], col[1], col[2], 0); if (p[1] < this.ylo) this.ylo = p[1]; if (p[1] > this.yhi) this.yhi = p[1]; }
  }
  /** v41: a flat piece of ground with a corner cut off: points [x, z, ...], facing up; c: one colour, or one for each point. */
  poly(P, y, c) {
    if (y < this.ylo) this.ylo = y; const each = Array.isArray(c[0]);
    for (let i = 1; i < P.length - 1; i++) { const a = P[0], b = P[i], d = P[i + 1], up = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]) > 0; for (const k of up ? [0, i, i + 1] : [0, i + 1, i]) { const p = P[k], q = each ? c[k] : c; this.pos.push(p[0], y, p[1]); this.nrm.push(0, 1, 0); this.col.push(q[0], q[1], q[2], 0); } }
  }
  box(cx, cy, cz, sx, sy, sz, c, glow = 0) {
    if (cy - sy / 2 < this.ylo) this.ylo = cy - sy / 2; if (cy + sy / 2 > this.yhi) this.yhi = cy + sy / 2;
    const g = G.box(sx, sy, sz);
    for (let i = 0; i < g.count; i++) { this.pos.push(g.pos[i * 3] + cx, g.pos[i * 3 + 1] + cy, g.pos[i * 3 + 2] + cz); this.nrm.push(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]); this.col.push(c[0], c[1], c[2], glow); }
  }
  build(r) { const pos = new Float32Array(this.pos); return pos.length ? slim(r.createGeometry({ pos, nrm: new Float32Array(this.nrm), col: new Float32Array(this.col), count: pos.length / 3, min: [0, 0, 0], max: [0, 0, 0] })) : null; }
}


/** Drop the items failing `keep`, in place (no new array each frame, v14). */
/** A mesh that is only ever drawn does not need its copy in the program's own memory (v38). */
const slim = (g) => { g.pos = g.nrm = g.col = null; return g; };
function keepIf(arr, keep) { let n = 0; for (let i = 0; i < arr.length; i++) if (keep(arr[i])) arr[n++] = arr[i]; arr.length = n; }

export class Scene {
  constructor(glCanvas, overlay, smooth = true) {
    this.canvas = glCanvas; this.overlay = overlay; this.ctx = overlay.getContext('2d');
    this.r = new Renderer(glCanvas, { antialias: smooth });
    this.lights = new Lights(this); // v33: lamps in dark places
    this.fx = new FxLayer(this); // v21: the optional full effects
    this.puffs = []; this.cutBuf = new Float32Array(32);
    this.lib = new ModelLibrary(this.r); this.lib.merge = true;
    this.gfx = { renderScale: 1, shadows: true, particles: 1, damageNumbers: true, showGrid: true };
    this.zoom = 9.5; this.tilt = CLASSIC; this.photo = null; /* v57: js/photo.js holds the camera */ this.yaw = Math.PI / 4; this.yawTarget = this.yaw;
    this.cam = { x: 0, z: 0 };
    this.time = 0; this.shake = 0; this.hurt = 0;
    this.enemyViews = new Map(); this.towerViews = new Map(); this.modelCache = new Map(); this.minionViews = new Map();
    this.rings = []; this.sectors = []; this.floaters = []; this.lines = []; this.teles = []; this.waves = []; this.falls = []; this.zaps = []; this.chevrons = []; this.quakes = []; this.odT = new Map();
    this.parts = { n: 0, px: new Float32Array(MAX_PARTICLES), py: new Float32Array(MAX_PARTICLES), pz: new Float32Array(MAX_PARTICLES), vx: new Float32Array(MAX_PARTICLES), vy: new Float32Array(MAX_PARTICLES), vz: new Float32Array(MAX_PARTICLES), life: new Float32Array(MAX_PARTICLES), max: new Float32Array(MAX_PARTICLES), size: new Float32Array(MAX_PARTICLES), grav: new Float32Array(MAX_PARTICLES), col: new Float32Array(MAX_PARTICLES * 3) };
    this.pbuf = new Float32Array((MAX_PARTICLES + 400) * 8);
    this.emitters = [];
    this.select = null; // { i, j, ok, range, tower }
    this.hover = null;
    this.world = null;
    this.resize();
  }

  setData(data) {
    this.data = data;
    this.lib.clearCache();
    this.kits = new Map(); this.marks = {};
    this.lib.setData(data.models, '', data.motion);
    this.modelCache.clear();
    this.ball = this.r.createGeometry(G.sphere(1, 8));
    this.ring = this.r.createGeometry(G.sector(TAU, 40, 0.82));
    this.thinRing = this.r.createGeometry(G.sector(TAU, 48, 0.94));
    this.disc = this.r.createGeometry(G.sector(TAU, 32, 0));
    this.coin = this.r.createGeometry(G.cylinder(1, 1, 0.16, 14));
    this.octa = this.r.createGeometry(G.octa(1));
    this.ico = this.r.createGeometry(G.ico(1, 0));
    this.cube = this.r.createGeometry(G.box(1, 1, 1));
    this.arrowGeo = this.r.createGeometry(G.arrow());
    this.sectorGeos = new Map();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.r.resize(w, h, Math.max(0.35, this.dpr * (this.gfx.renderScale || 1)));
    this.overlay.width = Math.floor(w * this.dpr); this.overlay.height = Math.floor(h * this.dpr);
    this.overlay.style.width = w + 'px'; this.overlay.style.height = h + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setGfx(g) { this.gfx = { ...this.gfx, ...g }; this.resize(); if (this.lights && this.lights.want !== (this.gfx.lamps !== false)) { this.lights.want = this.gfx.lamps !== false; if (this.world) this.setLight(this.world); } }

  /** v21: the look ('classic' | 'comic' | 'light'), full effects on or off, outline strength and brightness. Returns the look in use. */
  setLook(look, full, lines, bright) {
    const r = this.r;
    if (r.look !== look) { r.setLook(look); this.puffs.length = 0; }
    if (this.fx.on !== !!full) this.fx.setOn(!!full);
    const L = { off: [0, 1], soft: [0.55, 1], normal: [1, 1], bold: [1, 1.6] }[lines] || [0.55, 1]; r.lines = L[0]; r.lineW = L[1];
    r.bright = bright || 1;
    return r.look;
  }

  model(id) { let m = this.modelCache.get(id); if (!m) { m = this.lib.build(id); this.modelCache.set(id, m); } return m; }

  /** The light of a region: sun, sky, and in dark places the lamps (v33). */
  setLight(w) {
    const R = w.region, L = R.light || {}, amb = L.ambient === undefined ? 0.62 : L.ambient; this.lights.setWorld(w);
    const D = this.lights.on ? this.lights.D : null, k = D ? D.light || 0.3 : 1, cool = D ? [0.8, 0.9, 1.15] : [1, 1, 1];
    this.r.setLight({ sky: hexToRgb(L.sky || '#cfe6ff').map((v, i) => v * amb * k * cool[i]), bounce: hexToRgb(L.bounce || '#6b6a4a').map((v) => v * amb * 0.85 * k), sun: hexToRgb(L.sun || '#fff2d0').map((v) => v * (L.sunStrength === undefined ? 0.8 : L.sunStrength) * (D ? k * 0.8 : 1)), dir: L.sunDir || [-0.5, 0.85, 0.4], shadow: D ? 0.2 : 0.3 });
    this.r.clear = hexToRgb(R.sky || '#8fb8c9').map((v) => v * (D ? 0.5 : 1));
  }

  /* ------------------------------------------------------------ world setup */

  setWorld(w) {
    this.world = w; if (!w.region.worldMap) this.mapCam = null; // (v81)
    this.setLight(w);
    this.enemyViews.clear(); this.towerViews.clear();
    this.rings = []; this.sectors = []; this.floaters = []; this.lines = []; this.teles = []; this.waves = []; this.falls = []; this.zaps = []; this.chevrons = []; this.quakes = []; this.odT = new Map(); this.parts.n = 0; this.puffs = []; this.fx.clear(); this.iceSpikes = []; this.silks = []; this.myBuffs = new Map();
    // the ground and the props are cut into square chunks: only the chunks on screen are drawn (big maps stay quick on phones)
    for (const ch of this.chunks || []) { if (ch.ground) this.r.freeGeometry(ch.ground); if (ch.props) this.r.freeGeometry(ch.props); }
    if (this.wallGeo) this.r.freeGeometry(this.wallGeo); if (this.cliffShade) { this.r.freeGeometry(this.cliffShade); this.cliffShade = null; }
    { const H = w.heights; if (H) { const lo = -w.half - 6, step = 0.5, n = Math.ceil((w.half + 6) * 2 / step), px = new Uint8Array(n * n); for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) px[b * n + a] = Math.round(H.y(lo + a * step, lo + b * step) / H.top * 255); this.r.setHeights(px, n, lo, step, H.top); } else this.r.setHeights(null); } // v47
    this.crosses = new Map(); this.whiteFires = []; this.gusts = []; this.mercShots = new Map(); this.mercStorms = []; this.blessed = new Map(); // v49, v50, v54
    if (this.reachMesh) this.reachMesh.key = ''; // (another map: made anew)
    this.chunks = this.buildGround(w);
    const inst = w.props.map((p) => ({ x: p.x, z: p.z, ref: p.model, matrix: mat4.compose(mat4.create(), p.x, this.gy(p.x, p.z) + (p.y || 0), p.z, 0, -p.rot * deg, 0, p.scale, p.scale, p.scale), jitter: p.jitter, deco: p.deco }));
    // gate arches
    for (const g of w.gates) { g.gone = false;
      const ang = Math.atan2(g.dir[1], g.dir[0]), x = g.x - g.dir[0] * w.tile * 0.5, z = g.z - g.dir[1] * w.tile * 0.5;
      const gm = (w.region.gateModels && w.region.gateModels[g.id]) || w.region.gateModel || 'portal', gs = gm === 'portal' ? 0.95 : 1; // v16: cave mouths etc.
      inst.push({ x, z, ref: gm, matrix: mat4.compose(mat4.create(), x, this.gy(g.x, g.z), z, 0, -ang, 0, gs, gs, gs), jitter: 0, gate: g });
    }
    // v37: figures with joints that stand about (the hired heroes in the village) are not baked into the ground's mesh: they breathe, blink and their clothes hang
    this.folk = []; for (let i = inst.length - 1; i >= 0; i--) { const q = inst[i], sp = !q.gate && this.lib.resolve(q.ref); if (!sp || !(sp.rig || sp.live)) continue; const p = w.props[i]; inst.splice(i, 1); this.folk.push({ model: this.lib.build(q.ref), x: q.x, z: q.z, face: p.rot * deg, scale: p.scale, walk: 0, move: 0, id: 11 + i * 3 }); }
    this.tall = []; for (const q of inst) { const B = this.tallBox(q.ref); if (B) this.tall.push({ x: q.x, z: q.z, m: q.matrix, s: q.matrix[5], y: q.matrix[13], B }); } // v48
    const byChunk = (this.propsIn = new Map()); // (kept: a destroyed portal is taken out again, v35)
    for (const q of inst) { const k = this.chunkIndex(q.x, q.z); if (!byChunk.has(k)) byChunk.set(k, []); byChunk.get(k).push(q); }
    for (const [k, list] of byChunk) if (this.chunks[k]) { this.chunks[k].props = this.lib.bake(list, this.r.light.dir); for (const q of list) this.chunks[k].yhi = Math.max(this.chunks[k].yhi, ((this.lib.resolve(q.ref) || {}).slim || 0) + q.matrix[13]); }
    this.emitters = [];
    this.swirls = []; for (const q of inst) if (q.gate) { const sp = this.lib.resolve(q.ref) || {}, k = q.matrix[5]; for (const S of sp.swirl || []) this.swirls.push({ gate: q.gate, x: q.x, z: q.z, m: q.matrix, S: { ...S, c: S.colors.map(hexToRgb) }, p: 0 }); for (const e of sp.emitters || []) this.emitters.push({ x: q.x, z: q.z, s: k, e, acc: Math.random(), yaw: -Math.atan2(q.gate.dir[1], q.gate.dir[0]), gate: q.gate }); } // v40: the spirals in the portals
    for (const p of w.props) {
      const spec = this.lib.resolve(p.model);
      for (const e of (spec && (spec.emitters || (spec.emitter ? [spec.emitter] : []))) || []) this.emitters.push({ x: p.x, z: p.z, s: p.scale, e, acc: Math.random(), yaw: -p.rot * deg });
    }
    // cavern
    for (const q of this.cavViews || []) if (q.geo) this.r.freeGeometry(q.geo); // v16: the village gate, a campsite...; v39: there may be several
    this.cavViews = (w.village ? [] : w.caverns).map((c) => {
      if (w.cart) return { flash: 0, geo: null }; // v73: it moves (cartfx.js)
      const spec = this.lib.resolve(c.model); for (const e of (spec && spec.emitters) || []) this.emitters.push({ x: c.x, z: c.z, s: 1, e, acc: 0, yaw: -c.face });
      return { flash: 0, geo: this.lib.bake([{ ref: c.model, matrix: mat4.compose(mat4.create(), c.x, 0, c.z, 0, -c.face, 0, 1, 1, 1), jitter: 0 }]) }; // one static mesh each
    });
    this.tombOpen = null; if (w.tomb) this.showTomb();
    // heroes (one per player)
    this.heroViews = new Map();
    this.heroView = this.heroViewFor(w.P);
    this.cam.x = w.hero.x; this.cam.z = w.hero.z; this.r.camY = this.gy(w.hero.x, w.hero.z); this.setCritters(w); // v38
  }

  sectorShape(arc, seg, inner) { return G.sector(arc, seg, inner); }

  /** v39: the tomb of the Forest Shrine, sealed or open. */
  showTomb() {
    const q = this.world.tomb; this.tombOpen = q.open; const n = this.cavViews.findIndex((v) => v.tomb); if (n >= 0) { this.r.freeGeometry(this.cavViews[n].geo); this.cavViews.splice(n, 1); }
    this.cavViews.push({ tomb: true, flash: 0, geo: this.lib.bake([{ ref: q.open ? 'tomb_open' : 'tomb_closed', matrix: mat4.compose(mat4.create(), q.x, 0, q.z, 0, -q.face, 0, 1, 1, 1), jitter: 0 }]) }); if (this.lights.on) this.lights.setWorld(this.world);
  }

  /** v35: a portal has been destroyed: its arch is replaced by the ruin (a cave mouth is filled with rubble), in that chunk only. */
  dropGate(g) {
    g.gone = true;
    for (const [k, list] of this.propsIn || []) {
      const i = list.findIndex((q) => q.gate === g); if (i < 0) continue;
      const q = list[i], own = this.world.region.gateBroken, cave = !own && q.ref !== 'portal', ref = own || (cave ? 'cave_rubble' : 'portal_broken'); // (v79: a region can have ruins of its own)
      if (cave) list.push({ ...q, ref, gate: null }); else list[i] = { ...q, ref, gate: null };
      if (this.chunks[k].props) this.r.freeGeometry(this.chunks[k].props);
      this.chunks[k].props = this.lib.bake(list, this.r.light.dir);
    }
    if (this.lights.on) this.lights.setWorld(this.world);
  }

  /** v38: a new tower flattens the grass and the bits and pieces on its tile (only the picture changes: those never were in the way). */
  clearSpot(x, z) {
    const h = this.world.tile / 2 + 0.15, seen = new Set(); for (const a of [x - h, x + h]) for (const b of [z - h, z + h]) seen.add(this.chunkIndex(a, b));
    for (const k of seen) {
      const list = this.propsIn && this.propsIn.get(k), ch = this.chunks[k]; if (!list || !ch) continue;
      const n = list.length; keepIf(list, (q) => !(q.deco && Math.abs(q.x - x) < h && Math.abs(q.z - z) < h)); if (list.length === n) continue;
      if (ch.props) this.r.freeGeometry(ch.props); ch.props = this.lib.bake(list, this.r.light.dir);
    }
  }

  heroViewFor(P) {
    let v = this.heroViews.get(P.pid);
    if (v) return v;
    const cls = P.cls;
    v = { pid: P.pid, model: this.lib.build(cls.model), walk: 0, move: 0, act: null, flash: 0, lie: 0, face: P.hero.face };
    const eq = P.equip || cls.items || {};
    for (const [slot, id] of Object.entries(eq)) this.lib.attachItem(v.model, slot, this.data.items[id] || null);
    v.eqInfo = equipInfo(this.data, eq);
    this.heroViews.set(P.pid, v);
    return v;
  }

  /** v57: other gear: the figure is put together anew (it stands and does what it did). */
  redress(P) {
    const v = P && this.heroViews.get(P.pid); if (!v) return; const eq = P.equip || {}, m = this.lib.build(P.cls.model); v.drawn = 0; this.crosses.delete(P.pid);
    for (const [slot, id] of Object.entries(eq)) this.lib.attachItem(m, slot, this.data.items[id] || null); v.model = m; v.eqInfo = equipInfo(this.data, eq);
  }

  /** v36, v42, v67: what is carried on the back is drawn for a skill that needs it and goes back a moment later; what the hands held waits meanwhile. */
  drawBack(P, v, sk, hold) {
    if (!P.backSk || !sk || !P.backSk.has(sk.id)) { if (v.drawn > 0 && sk && !sk.active && !sk.movement) this.putBack(P, v); return; } // (a normal attack: back to the weapon in hand)
    const eq = P.equip || {}, D = this.data, it = D.items[eq.quiver], use = it && it.slot === 'mainHand' ? (it.twoHanded ? { mainHand: eq.quiver } : { ...eq, mainHand: eq.quiver }) : { ...eq, offHand: eq.quiver };
    if (!(v.drawn > 0)) { this.lib.attachItem(v.model, 'quiver', null); this.lib.attachItem(v.model, 'mainHand', D.items[use.mainHand] || null); this.lib.attachItem(v.model, 'offHand', D.items[use.offHand] || null); v.eqInfo = equipInfo(D, use); }
    v.drawn = hold;
  }
  putBack(P, v) {
    const eq = P.equip || {}, D = this.data; v.drawn = 0;
    for (const k of ['mainHand', 'offHand', 'quiver']) this.lib.attachItem(v.model, k, D.items[eq[k]] || null); v.eqInfo = equipInfo(D, eq);
  }

  /** v44: the guard: a see-through white shield as wide as what it covers. Whitest while nothing gets through, then thinner and thinner until the block runs out. */
  drawGuards(m) {
    const r = this.r; let n = 0;
    for (const v of this.heroViews.values()) {
      const q = v.guard; if (!q || v.x === undefined) continue; const t = this.time - q.t0, T = Math.max(q.perfect + 0.1, q.time || 2), up = Math.min(1, t / 0.07);
      const white = t <= q.perfect ? 1 : Math.max(0, 0.42 * (1 - (t - q.perfect) / 0.35)), left = Math.max(0, 1 - (t - q.perfect) / (T - q.perfect));
      const a = up * (t <= q.perfect ? 0.95 : 0.12 + 0.56 * left), grow = 0.86 + 0.14 * up + q.hit * 0.05, R = 0.98 * grow;
      mat4.compose(m, v.x, (v.y || 0) + 0.1, v.z, 0, -v.face, 0, R, 1.85 * grow, R);
      r.drawVeil(m, { kind: 0, half: Math.min(q.arc, 300) * deg / 2, t: this.time, color: q.ready ? [1, 0.93, 0.7] : [0.86, 0.94, 1], a: Math.min(1, a + q.hit * 0.3), glow: white > 0.9 ? 0.16 : q.hit * 0.4, x: [white, q.hit] }); n++;
    }
    if (n) r.useMain();
  }
  /** v44: the counterstrike: a gust. Three fans of streaks, one along the ground, two lifted, that rush out behind a bright edge and throw up dust and leaves. */
  drawWind(m) {
    if (!this.waves || !this.waves.length) return; const r = this.r, dt = this.dt || 0.016;
    for (const q of this.waves) {
      q.t += dt; const k = Math.min(1, q.t / q.dur), e = 1 - (1 - k) * (1 - k), R = 0.9 + (q.r - 0.9) * Math.min(1, e * 1.12), fade = Math.min(1, k * 8) * (1 - k * k * k);
      for (const [y, s, bowl, a, w, sd] of [[0.14, 1, 0.05, 0.9, 1, 1.3], [0.35, 0.97, 0.6, 0.75, 0.86, 4.7], [0.6, 0.9, 1.25, 0.5, 0.68, 8.2]]) {
        const l = Math.max(0, Math.min(1, k * 1.15 - (1 - s) * 0.6)); mat4.compose(m, q.x, y, q.z, 0, -q.face, 0, R * s, 1, R * s);
        r.drawVeil(m, { kind: 1, half: (q.arc / 2) * w, bowl, t: q.t, color: q.color, a: a * fade, glow: 0.45, x: [l, sd + q.seed] });
      }
      q.acc = (q.acc || 0) + dt * 150 * (1 - k); while (q.acc >= 1) { // what it carries along
        q.acc--; const a = q.face + (Math.random() - 0.5) * q.arc * 0.95, c = Math.cos(a), z = Math.sin(a), side = (Math.random() - 0.5) * 5, sp = 5 + Math.random() * 6, leaf = Math.random() < 0.3;
        this.emit(q.x + c * R * (0.75 + Math.random() * 0.25), 0.15 + Math.random() * 1.1, q.z + z * R * (0.75 + Math.random() * 0.25), c * sp - z * side, 0.8 + Math.random() * 2.2, z * sp + c * side, 0.35 + Math.random() * 0.35, leaf ? 0.13 : 0.08, leaf ? [0.55, 0.85, 0.35] : [0.92, 1, 0.97], leaf ? 5 : 1);
      }
    }
    r.useMain(); keepIf(this.waves, (q) => q.t < q.dur);
  }

  /** v47: the Spinning Dance: a whirl of wind goes with her, as wide as her blades reach, and leaves small eddies along the way. */
  drawSpins(m) {
    if (!this.spins || !this.spins.length) return; const r = this.r, dt = this.dt || 0.016, K = [1.6, 0.94];
    for (const q of this.spins) {
      q.t += dt; const h = this.heroOf(q.pid), on = q.t < q.dur; if (h && on) { q.x = h.x; q.z = h.z; }
      const last = q.eddies[q.eddies.length - 1]; if (on && Math.hypot(q.x - last.x, q.z - last.z) > q.r * 0.8) q.eddies.push({ x: q.x, z: q.z, t: 0, a: Math.random() * 6 });
      const ring = (x, z, y, R, bowl, a, t, inner, rim) => { mat4.compose(m, x, y, z, 0, 0, 0, R, 1, R); r.drawVeil(m, { kind: 2, half: 0, bowl, inner, t, color: q.color, a, glow: 0.4, x: [rim, q.seed] }); };
      for (const d of q.eddies) { d.t += dt; const k = d.t / 0.5; if (k < 1) ring(d.x, d.z, 0.1, q.r * (0.94 + 0.08 * k), 0.12, 0.5 * (1 - k) * Math.min(1, d.t * 12), d.t * K[0] + d.a, 0.4, 0.5); }
      const a = Math.min(1, q.t * 14) * (on ? 1 : Math.max(0, 1 - (q.t - q.dur) / 0.22)), g = 0.72 + 0.28 * Math.min(1, q.t * 9), t = q.t * 4.4;
      if (a > 0) { ring(q.x, q.z, 0.12, q.r * g, 0.1, a, t, 0.25, 1); ring(q.x, q.z, 0.35, q.r * g * K[1], 0.55, a * 0.8, t * 1.15 + 0.4, 0.3, 0.35); ring(q.x, q.z, 0.8, q.r * g * 0.7, 0.75, a * 0.6, t * 1.35 + 0.75, 0.35, 0.2); }
      q.acc += dt * (on ? 90 : 0); while (q.acc >= 1) { // petals and dust that fly round with it
        q.acc--; const b = Math.random() * TAU, c = Math.cos(b), s = Math.sin(b), R = q.r * (0.6 + Math.random() * 0.4), sp = 5 + Math.random() * 4, petal = Math.random() < 0.4;
        this.emit(q.x + c * R, 0.2 + Math.random() * 1.1, q.z + s * R, -s * sp + c, 0.8 + Math.random() * 1.6, c * sp + s, 0.3 + Math.random() * 0.25, petal ? 0.13 : 0.08, petal ? q.color : [0.95, 1, 1], 1);
      }
    }
    r.useMain(); keepIf(this.spins, (q) => q.t < q.dur + 0.55);
  }

  /** Sparks from burning things in the hands (a torch). */
  heldSparks(model, dt) {
    for (const k of ['offHand', 'mainHand', 'quiver']) for (const n of (model.sockets && model.sockets[k] && model.sockets[k].children) || []) for (const e of n.sparks || []) if (e.smoke) this.itemSmoke(n.world, e, dt); else if (k !== 'quiver' && Math.random() < dt * (e.rate || 6)) {
      const p = mat4.transform(n.world, ...e.offset), q = e.spread || 0.1; this.emit(p[0] + (Math.random() - 0.5) * q, p[1] - this.gy(p[0], p[2]), p[2] + (Math.random() - 0.5) * q, 0, e.rise || 1, 0, e.life || 0.5, e.size || 0.1, hexToRgb(e.color || '#ffa63d'), 0);
    }
  }

  heroOf(pid) { const P = this.world.players.get(pid); return P ? P.hero : null; }

  /** Chunk grid over the whole drawn area (the field plus the border outside the walls). */
  chunkIndex(x, z) {
    const C = this.chunkGrid;
    const a = clamp(Math.floor((x - C.lo) / C.size), 0, C.n - 1), b = clamp(Math.floor((z - C.lo) / C.size), 0, C.n - 1);
    return b * C.n + a;
  }

  /** Is a chunk (with room for props sticking out of it and up to 9 m tall) anywhere on screen? */
  chunkVisible(ch, margin = 3) {
    const r = this.r;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const x of [ch.x0 - margin, ch.x1 + margin]) for (const z of [ch.z0 - margin, ch.z1 + margin]) for (const y of [ch.ylo || 0, ch.yhi || 9]) {
      const p = r.project(x, y, z);
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
    }
    return x1 > 0 && x0 < r.cssW && y1 > 0 && y0 < r.cssH;
  }

  /** The chunks on screen, and those near enough to throw a shadow onto it. Looked up again only when the camera moved (v22). */
  findChunks() {
    const r = this.r, V = r.viewProj, key = this._visKey || (this._visKey = new Float32Array(18));
    let same = this._visFor === this.chunks && key[16] === r.cssW && key[17] === r.cssH;
    for (let i = 0; same && i < 16; i++) same = key[i] === V[i];
    if (same) return;
    key.set(V); key[16] = r.cssW; key[17] = r.cssH; this._visFor = this.chunks;
    const vis = this.visChunks || (this.visChunks = []), sh = this.shadowChunks || (this.shadowChunks = []); vis.length = sh.length = 0;
    for (const ch of this.chunks || []) if (this.chunkVisible(ch, 10)) { sh.push(ch); if (this.chunkVisible(ch)) vis.push(ch); } // the wide test covers the narrow one
  }

  buildGround(w) {
    if (w.region.worldMap) return this.buildWorldMap(w, Mesh, noise); // v81
    const R = w.region, g = R.ground || {};
    const CH = 16, hh0 = w.half + 44, n = Math.ceil((hh0 * 2) / CH);
    this.chunkGrid = { lo: -hh0, size: CH, n };
    const chunks = [], meshes = [];
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { chunks.push({ x0: -hh0 + a * CH, z0: -hh0 + b * CH, x1: -hh0 + (a + 1) * CH, z1: -hh0 + (b + 1) * CH, ground: null, props: null }); meshes.push(new Mesh()); }
    const at = (x, z) => meshes[this.chunkIndex(x, z)];
    const mb = { quad: (x0, z0, x1, z1, y, c) => at((x0 + x1) / 2, (z0 + z1) / 2).quad(x0, z0, x1, z1, y, c) };
    const walls = new Mesh();
    const c1 = hexToRgb(g.color || '#556b3a'), c2 = hexToRgb(g.color2 || g.color || '#6a8247'), ce = hexToRgb(g.edge || '#2a3a20'), cd = hexToRgb(g.dirt || '#7a5e3c');
    const W = R.water || {}, sea = R.sea === 'north';
    const wc1 = hexToRgb(W.color || '#2f7fb5'), wc2 = hexToRgb(W.color2 || '#3c95c9'), wsh = hexToRgb(W.shallow || '#5fb9c9'), wfo = hexToRgb(W.foam || '#eef8ff');
    const T = w.tile, h = w.half, pad = 44, cell = 1;
    const cp = hexToRgb(g.path || '#a08a66'), IN = g.inland && hexToRgb(g.inland);
    const pave = (x, z) => clamp((0.35 - w.pathDist(x, z) - (noise(x * 0.5 + 9, z * 0.5) - 0.5) * 0.5) / 0.6, 0, 1) * 0.85;
    const colorAt = (x, z, jit) => {
      const n = noise(x * 0.12, z * 0.12) * 0.7 + noise(x * 0.45, z * 0.45) * 0.3;
      let col = [0, 1, 2].map((i) => lerp(c1[i], c2[i], n));
      if (R.paths) { const p = pave(x, z); if (p > 0) col = col.map((v, i) => lerp(v, cp[i] * (0.86 + 0.28 * noise(x * 0.7, z * 0.7)), p)); } // v23: walkpaths
      // trampled earth around the cavern and along the gate paths
      let dc = 99; for (const c of w.caverns) dc = Math.min(dc, Math.hypot(Math.max(0, Math.abs(x - c.x) - c.half), Math.max(0, Math.abs(z - c.z) - c.half)));
      let dirt = w.village ? 0 : clamp(1 - dc / 2.6, 0, 1) * 0.8;
      for (const gt of w.gates) {
        const c = gt.home || (gt.home = w.nearCavern(gt.x, gt.z)), ax = gt.x, az = gt.z, bx = c.x, bz = c.z, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const u = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = Math.hypot(ax + dx * u - x, az + dz * u - z);
        const wob = (noise(x * 0.3 + 5, z * 0.3) - 0.5) * 1.2;
        dirt = Math.max(dirt, clamp(1 - (d + wob) / 1.4, 0, 1) * 0.45 * (1 - u * 0.6));
      }
      col = col.map((v, i) => lerp(v, cd[i] * (0.85 + 0.3 * noise(x * 0.8, z * 0.8)), dirt));
      // outside the walls: darker
      const out = w.outBy(x, z);
      if (out > 0) col = col.map((v, i) => lerp(v, ce[i], clamp(0.35 + out / 10, 0, 0.75)));
      if (IN) { const u = clamp((w.inland(x, z) - (g.inlandFrom === undefined ? 0.4 : g.inlandFrom)) / 0.32 + (noise(x * 0.16 + 3, z * 0.16) - 0.5) * 0.9 + clamp(out, 0, 6) * 0.06, 0, 1); if (u > 0) col = col.map((v, i) => lerp(v, IN[i] * (0.86 + 0.28 * noise(x * 0.35, z * 0.35)), u * 0.85)); } // v72: sand turns into grass
      if (out > 0 && (w.village || w.shoreZ)) { const p = pave(x, z); if (p > 0) col = col.map((v, i) => lerp(v, cp[i] * (0.8 + 0.28 * noise(x * 0.7, z * 0.7)), p * 0.8)); }
      if (w.shoreZ && R.paths) { const d = w.pathDist(x, z), q = clamp(1 - Math.abs(d + 0.75) / 0.42, 0, 1) * 0.5; if (q > 0) col = col.map((v, i) => lerp(v, cp[i] * 0.62, q)); } // v72: the ruts of the wheels // v53: the roads go on outside
      const off = sea ? w.seaAt(x, z) : -99; if (off > -2.4 && off <= 0.6 && w.shoreZ) col = col.map((v) => v * (1 - 0.2 * clamp((off + 2.4) / 1.6, 0, 1))); // v72: wet sand
      if (off > 0.6) {
        const deep = clamp((off - 0.6) / 8, 0, 1), wn = noise(x * 0.18, z * 0.3) * 0.6 + noise(x * 0.6, z * 0.6) * 0.4;
        col = [0, 1, 2].map((i) => lerp(wsh[i], lerp(wc1[i], wc2[i], wn), deep));
        const foam = clamp(1 - Math.abs(off - 0.9) / 0.8, 0, 1) * (0.6 + 0.4 * noise(x * 0.8, 3));
        col = col.map((v, i) => lerp(v, wfo[i], foam));
      }
      return col.map((v) => v * (1 + (jit - 0.5) * 0.12));
    };
    this.groundColor = (x, z) => { const s = HG && w.heights.slopeAt(x, z); return s ? HG.slopeCol(x, z, s) : HG && w.heights.y(x, z) > 0 ? HG.topCol(x, z) : colorAt(x, z, 0.5); }; // v21: dust takes the colour of the ground
    // v16: pools of water (sunk a little, shallow and foamy at the banks) and the cliff drop (a valley far below); v41: cut along smooth lines (terrain.js)
    const D = R.drop, ship = R.shape && R.shape.outside === 'sea', isle = ship || (R.shape && R.shape.outside === 'void'); // v39: nothing but the abyss round an island
    const wd = W.depth || 0; // v39: a river that runs deep below its banks
    const depth = ship ? R.shape.depth || 3.4 : isle ? 9 : D ? D.depth || 14 : 0, rockA = hexToRgb((D && D.rock) || (isle && g.edge) || '#857a6c'), rockB = hexToRgb((D && D.rock2) || (isle && g.dirt) || '#655d52');
    const vall = hexToRgb((D && D.valley) || '#4a6a42'), mist = hexToRgb((D && D.mist) || '#c4d2de');
    const NC = Math.round((h + pad) * 2 / cell) + 1, X0 = -h - pad, fV = new Float32Array(NC * NC).fill(-99), fW = new Float32Array(NC * NC), fD = new Float32Array(NC * NC);
    for (let a = 0; a < NC; a++) for (let b = 0; b < NC; b++) { const x = X0 + a * cell, z = X0 + b * cell, k = b * NC + a; fV[k] = w.overEdge(x, z); fW[k] = w.shoreAt(x, z); if (fW[k] > -0.3) fD[k] = w.deepAt(x, z); }
    const slopeOf = (f, sg) => (x, z) => { const e = 0.35, dx = (f(x + e, z) - f(x - e, z)) * sg, dz = (f(x, z + e) - f(x, z - e)) * sg, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    const offLand = slopeOf((x, z) => w.overEdge(x, z), 1), intoWater = slopeOf((x, z) => w.shoreAt(x, z), 1);
    const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const LIP = [[0, 0], [0.32, 0.14]], CLIFF = [[0.12, 0.02], [1.5, 0.45], [3.4, 0.7], [5.8, 1.5], [8.6, 2], [11.6, 2.9]].filter((q) => q[0] < depth - 1.4).concat([[depth, 3.6]]), brink = [];
    const cliffCol = (x, z, k) => { const c = mixc(rockA, rockB, noise(x * 0.5 + k * 5.1, z * 0.5 + k * 2.3)); return c.map((v) => v * (1 - k * 0.075)); };
    const lipCol = (x, z) => mixc(mixc(rockA, rockB, noise(x * 0.5, z * 0.5)), colorAt(x, z, 0.5), 0.6);
    const BANK = wd ? [[0, 0], [0.22, 0.12], [wd * 0.55 + 0.1, 0.2], [wd + 0.2, 0.42]] : [[0, 0], [0.17, 0.2]], bankC = wd ? rockA : cd, bankD = wd ? rockB : cd.map((v) => v * 0.8);
    const bankCol = (x, z, k) => (k ? mixc(bankC, bankD, noise(x * 0.7, z * 0.7 + k * 4)) : mixc(bankC, colorAt(x, z, 0.5), 0.45)).map((v) => v * (k ? 0.92 : 1));
    const waterCol = (x, z, dp) => { const wn = noise(x * 0.25, z * 0.25) * 0.6 + noise(x * 0.7, z * 0.7) * 0.4; return mixc(wsh, mixc(wc1, wc2, wn), dp); };
    const shade = w.heights ? new Mesh() : null, HG = shade ? highGround(w, { cell, x0: X0, z0: X0, n: NC, at, noise, rgb: hexToRgb, mix: mixc, colour: (x, z) => colorAt(x, z, 0.5), sun: this.r.light.dir }, shade) : null; // v47
    for (let a = 0; a < NC - 1; a++) for (let b = 0; b < NC - 1; b++) {
      if (HG && HG.cellDone(a, b, at(X0 + a * cell + cell / 2, X0 + b * cell + cell / 2))) continue;
      const x = X0 + a * cell, z = X0 + b * cell, mx = x + cell / 2, mz = z + cell / 2, k = b * NC + a, K = [k, k + 1, k + 1 + NC, k + NC], C = [[x, z], [x + cell, z], [x + cell, z + cell], [x, z + cell]], m = at(mx, mz);
      const v = K.map((q) => fV[q]), vMax = Math.max(...v), vMin = Math.min(...v);
      if (vMax > 0) {
        // the valley far below, hazy with mist (or the stars below the island)
        if (ship) { /* (v75: the sea: storm.js) */ }
        else if (isle) { const s = Math.abs(Math.sin(mx * 127.1 + mz * 311.7) * 43758.5) % 1; if (vMin > 0 && s > 0.985) { const q = 0.05 + (s - 0.985) * 9; m.box(mx, -depth, mz, q, q, q, s > 0.993 ? [1, 0.95, 1] : [0.72, 0.55, 1]); } }
        else m.quad(x, z, x + cell, z + cell, -depth, mixc(vall.map((q) => q * (1 - 0.3 * noise(mx * 0.08, mz * 0.08))), mist, 0.45));
        if (vMin >= 0) continue;
      }
      const f = K.map((q) => fW[q]), fMax = Math.max(...f), fMin = Math.min(...f);
      if (fMax > 0 && vMax <= 0) {
        m.poly(C, -0.14 - wd, C.map((p, i) => waterCol(p[0], p[1], fD[K[i]])));
        if (fMin >= 0) continue;
      }
      const col = colorAt(mx, mz, hash2(x * 3.1, z * 1.7));
      if (sea && (w.shoreZ ? w.seaAt(mx, mz) > -3.2 : z < -h)) { m.poly(C, 0, C.map((p) => colorAt(p[0], p[1], 0.5))); continue; }
      const stony = (f) => mixc(col, rockA, clamp((f + 1.1) * 0.5, 0, 0.5)); // (near the edge)
      if (vMax > 0) { // the edge of the cliff runs through here
        const cut = cutPoly(C.map((p, i) => [p[0], p[1], v[i]])); if (cut.a.length > 2) m.poly(cut.a, 0, cut.a.map((p) => stony(p[2])));
        for (const [p, q] of cut.cut) { rockFace(m, p, q, LIP, offLand, noise, lipCol); brink.push([p, q]); }
      } else if (fMax > 0) { // the shore
        const cut = cutPoly(C.map((p, i) => [p[0], p[1], f[i]])); if (cut.a.length > 2) m.poly(cut.a, 0, col);
        for (const [p, q] of cut.cut) {
          rockFace(m, p, q, BANK, intoWater, noise, bankCol);
          const o = BANK[BANK.length - 1][1], sh = [p, q].map(([sx, sz]) => { const [ox, oz] = intoWater(sx, sz), t = o * 0.5, u = o + 0.16 + 0.3 * noise(sx * 0.9 + 3, sz * 0.9); return [[sx + ox * t, sz + oz * t], [sx + ox * u, sz + oz * u]]; }), fc = mixc(wsh, wfo, 0.72);
          m.poly([sh[0][0], sh[1][0], sh[1][1], sh[0][1]], -0.128 - wd, [fc, fc, mixc(fc, wsh, 0.55), mixc(fc, wsh, 0.55)]);
        }
      } else if (vMax > -1.1) m.poly(C, 0, v.map(stony)); else m.quad(x, z, x + cell, z + cell, 0, col);
    }
    if (ship) this.layHull(at, hexToRgb); else for (const L of edgeLines(brink, 1.9)) for (let k = 1; k < L.length; k++) rockFace(at((L[k][0] + L[k - 1][0]) / 2, (L[k][1] + L[k - 1][1]) / 2), L[k - 1], L[k], CLIFF, offLand, noise, cliffCol);
    if (HG) { HG.finish(); this.cliffShade = shade.build(this.r); }
    const firm = (x, z) => Math.max(w.overEdge(x, z), w.shoreAt(x, z));
    // subtle tile checker inside the map so building spots read clearly
    const gl = 0.035;
    this.layMoored(at, hexToRgb, hash2); // v76
    if (g.planks) this.layPlanks(w, at, hexToRgb(g.planks[0]), hexToRgb(g.planks[1]), firm, hash2); // v74: a deck
    for (let i = 0; i < w.N && !w.village && !g.planks; i++) for (let j = 0; j < w.N; j++) { // (nothing is built in the village)
      if (((i + j) & 1) === 0) continue;
      const up = HG ? w.heights.y(w.tx(i), w.tx(j)) : 0; { const c = w.cellAt(i, j); if (c === 5 || c === 6 || c === 7 || c === 8 || c === 9 || (HG && w.heights.slopeAt(w.tx(i), w.tx(j)))) continue; }
      const x0 = -h + i * T, z0 = -h + j * T, col = (up ? HG.topCol(x0 + T / 2, z0 + T / 2) : colorAt(x0 + T / 2, z0 + T / 2, 0.5)).map((v) => v * (up ? 0.965 : 0.93)); // (v49: fainter on the bare rock of high ground)
      const L = [[x0 + gl, z0 + gl], [x0 + T - gl, z0 + gl], [x0 + T - gl, z0 + T - gl], [x0 + gl, z0 + T - gl]], q = [...L, [x0 + T / 2, z0 + T / 2]].map((p) => firm(p[0], p[1]));
      if (Math.max(...q) < -0.25) { mb.quad(x0 + gl, z0 + gl, x0 + T - gl, z0 + T - gl, up + 0.012, col); continue; }
      for (const [ax, az] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { // (v41: at a shore or a cliff the checker follows the line)
        const u0 = x0 + (ax ? T / 2 : gl), u1 = x0 + (ax ? T - gl : T / 2), v0 = z0 + (az ? T / 2 : gl), v1 = z0 + (az ? T - gl : T / 2), cut = cutPoly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map((p) => [p[0], p[1], firm(p[0], p[1]) + 0.06]));
        if (cut.a.length > 2) at(x0 + 1, z0 + 1).poly(cut.a, 0.012, col);
      }
    }
    // v23: flagstones on the walkpaths, set a little unevenly
    if (R.paths) {
      const s1 = hexToRgb(g.stone || '#b9b2a2'), s2 = hexToRgb(g.stone2 || '#8f8a80'), s = 0.62;
      const far = w.rim ? 14 : 0; for (let x = -h - far; x < h + far; x += s) for (let z = -h - 1 - far; z < h + 14; z += s) {
        const k = Math.round(x / s), q = hash2(k * 1.31, Math.round(z / s) * 2.17), oz = (k & 1) * s * 0.5, cx = x + s / 2, cz = z + s / 2 + oz, d = w.pathDist(cx, cz, true);
        if (d > -0.12 - q * 0.25 || q < 0.1 + Math.max(0, far ? w.outBy(cx, cz) : cz - h) / 13) continue; // (fewer and fewer stones on the way out of town)
        const a = 0.24 + q * 0.045, b = 0.24 + ((q * 7) % 1) * 0.045, dx = (((q * 13) % 1) - 0.5) * 0.06, col = [0, 1, 2].map((i) => lerp(s1[i], s2[i], (q * 31) % 1));
        mb.quad(cx - a + dx, cz - b, cx + a + dx, cz + b, 0.02, col);
      }
    }
    // low walls around the field, with openings at the gates
    const wallC = ce.map((v) => Math.min(1, v * 1.4 + 0.05)), th = 0.5, hh = 0.7;
    const gaps = w.gates.map((gt) => gt);
    const wallRun = (horizontal, fixed, from, to) => {
      let a = from;
      const ends = [];
      for (const gt of gaps) {
        if (horizontal && Math.abs(gt.z - fixed) < T && Math.abs(gt.dir[1]) > 0) ends.push([gt.x - T * 0.9, gt.x + T * 0.9]);
        if (!horizontal && Math.abs(gt.x - fixed) < T && Math.abs(gt.dir[0]) > 0) ends.push([gt.z - T * 0.9, gt.z + T * 0.9]);
      }
      ends.sort((p, q) => p[0] - q[0]);
      for (const [g0, g1] of [...ends, [to, to]]) {
        const b = Math.min(g0, to);
        if (b > a + 0.1) { const mid = (a + b) / 2, len = b - a; if (horizontal) walls.box(mid, hh / 2, fixed, len, hh, th, wallC); else walls.box(fixed, hh / 2, mid, th, hh, len, wallC); }
        a = Math.max(a, g1);
      }
    };
    const open = new Set([...(R.mountains || []).map((m) => m.side), ...(D ? [D.side] : [])]);
    if (R.wall === false) for (const q of ['n', 'e', 's', 'w']) open.add(q); // v23: a region with fences of its own
    if (w.rim) for (const q of ['n', 'e', 's', 'w']) open.add(q); // v39: rocks, bushes and fences along the outline instead (shape.js)
    if (!sea && !open.has('n')) wallRun(true, -h - th / 2, -h - th, h + th);
    if (!open.has('s')) wallRun(true, h + th / 2, -h - th, h + th);
    if (!open.has('w')) wallRun(false, -h - th / 2, sea ? -h : -h - th, h + th);
    if (!open.has('e')) wallRun(false, h + th / 2, sea ? -h : -h - th, h + th);
    // v16: mountain sides (the Den's mountain, the cliff wall above the ledge, the cave walls): rock columns that climb
    // away from the field edge, with a gap where a gate is (its cave mouth sits in the gap)
    if (R.mountains) mountainSkin(w, R.mountains, at, noise, hexToRgb); // v41: one skin of rock instead of columns
    this.wallGeo = walls.build(this.r);
    chunks.forEach((ch, k) => { ch.ground = meshes[k].build(this.r); ch.ylo = Math.min(0, meshes[k].ylo); ch.yhi = Math.max(9, meshes[k].yhi + 1) + (w.heights ? w.heights.top : 0); });
    return chunks;
  }

  /** A tower model split in two: the still parts baked into one mesh (cached per model), and the turret part on its own. */
  towerKit(modelId) {
    this.kits = this.kits || new Map();
    let k = this.kits.get(modelId);
    if (k) return k;
    const spec = this.lib.resolve(modelId) || { parts: [] };
    let turret = (spec.parts || []).find((p) => p.socket === 'turret');
    const rest = { ...spec, parts: (spec.parts || []).filter((p) => p !== turret), emitters: undefined };
    // v80: the arm of a catapult moves by itself, and so does the stone in it
    const arm = turret && (turret.children || []).find((p) => p.name === 'arm'), load = arm && (arm.children || []).find((p) => p.name === 'load'); const alone = (id, q) => ({ id: modelId + id, merge: !/"(texture|anim|alpha)"/.test(JSON.stringify(q)), parts: [q] }), at0 = arm && { pos: turret.pos || [0, 0, 0], arm: arm.pos || [0, 0, 0], rot: ((arm.rot || [0, 0, 0])[2] * Math.PI) / 180 };
    const armSpec = arm && alone(':arm', { ...arm, pos: [0, 0, 0], rot: [0, 0, 0], children: arm.children.filter((q) => q !== load) }), loadSpec = load && alone(':load', load), whole = turret; if (arm) turret = { ...turret, children: turret.children.filter((q) => q !== arm) };
    k = { rest: whole === turret ? null : { at0, armSpec, loadSpec }, base: rest.parts.length ? this.lib.bake([{ ref: rest, matrix: mat4.create(), jitter: 0 }]) : null, turretSpec: turret ? { id: modelId + ':turret', merge: !/"(texture|anim|socket|alpha)"/.test(JSON.stringify({ ...turret, socket: undefined })), parts: [{ ...turret, socket: undefined }] } : null };
    this.kits.set(modelId, k);
    return k;
  }

  /** v74: the deck of a ship: three planks to a tile, every other tile a shade darker, so that the building grid shows. */
  layPlanks(w, at, a, b, firm, hash) {
    const T = w.tile, h = w.half, pw = T / 3; for (let j = 0; j < w.N; j++) for (let p = 0; p < 3; p++) for (let i = -1; i <= w.N; i++) {
      const x0 = -h + i * T, z0 = -h + j * T + p * pw, row = j * 3 + p, q = hash(row * 1.7, Math.floor((i + row * 1.37) / 3) * 2.3), k = (0.86 + 0.2 * q) * ((i + j) & 1 ? 1 : 0.94), col = [0, 1, 2].map((c) => (a[c] + (b[c] - a[c]) * ((q * 7) % 1)) * k), end = Math.floor((i + row * 1.37) / 3) !== Math.floor((i + 1 + row * 1.37) / 3) ? 0.05 : 0;
      const L = [[x0, z0 + 0.03], [x0 + T - end, z0 + 0.03], [x0 + T - end, z0 + pw - 0.03], [x0, z0 + pw - 0.03]], f = L.map((s) => firm(s[0], s[1])); if (Math.min(...f) > 0) continue; const cell = w.cellAt(i, j); if (cell === 5) continue;
      if (Math.max(...f) < -0.05) { at(x0 + 1, z0).poly(L, 0.012, col); continue; } const cut = cutPoly(L.map((s, n) => [s[0], s[1], f[n] + 0.05])); if (cut.a.length > 2) at(x0 + 1, z0).poly(cut.a, 0.012, col);
    }
  }
  /** v74: whose tower is it? A frame round its foot and a flag: blue = yours, green = another player's (co-op). Walls only have the frame. */
  ownMark(t) {
    const w = this.world, k = `own_${t.owner === w.me || !w.coop || !w.players.has(t.owner) ? 'blue' : 'green'}${t.def.wall ? '_wall' : ''}`, L = this.marks || (this.marks = {});
    return L[k] || (L[k] = this.lib.bake([{ ref: k, matrix: mat4.create(), jitter: 0 }]));
  }

  /* ------------------------------------------------------------ camera */

  rotate(dir) { this.yawTarget += dir * (Math.PI / 2); }
  /** v59: back to the usual angle, the short way round. When it is there already: back to the usual zoom. */
  resetView() {
    if (this.viewMoved(true)) { const T = Math.PI * 2, y = Math.PI / 4; this.yawTarget = y + Math.round((this.r.yaw - y) / T) * T; this.tilt = CLASSIC; this.tiltRaw = undefined; } else this.zoom = ((this.data.game && this.data.game.camera) || {}).zoom || 9.5;
  }
  /** Is the view turned or tilted (or, unless angle is true, zoomed)? */
  viewMoved(angle) { return Math.abs(Math.sin((this.yawTarget - Math.PI / 4) / 2)) > 0.01 || Math.abs(this.tilt - CLASSIC) > 1e-3 || (!angle && Math.abs(this.zoom - (((this.data.game && this.data.game.camera) || {}).zoom || 9.5)) > 0.02); }
  zoomBy(f) { const C = (this.data.game && this.data.game.camera) || {}; this.zoom = clamp(this.zoom * f, C.minZoom || 6, C.maxZoom || 17); }
  /** v57: the camera higher (+) or lower, in radians; it rests a little at the classic height. */
  tiltBy(d) { const C = (this.data.game && this.data.game.camera) || {}, deg1 = Math.PI / 180; this.tiltRaw = clamp((this.tiltRaw === undefined ? this.tilt : this.tiltRaw) + d, (C.minTilt || 20) * deg1, (C.maxTilt || 75) * deg1); this.tilt = Math.abs(this.tiltRaw - CLASSIC) < 0.045 ? CLASSIC : this.tiltRaw; }

  /** v57: a clean picture of what the camera sees: `wide` pixels along its longer side. */
  snapshot(wide) {
    const r = this.r, gl = r.gl, W = r.cssW, H = r.cssH, was = [r.width / r.cssW], max = Math.min(wide, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE));
    return new Promise((ok) => {
      const back = () => { r.resize(W, H, was[0]); this.frame(0); };
      try { r.resize(W, H, Math.max(was[0], max / Math.max(W, H))); this.frame(0); r.canvas.toBlob((b) => { ok(b); }, 'image/png'); back(); } catch (e) { back(); ok(null); }
    });
  }
  /** Screen directions on the ground for the current view: up (away from the viewer) and right. */
  axes() { const a = this.r.yaw; return { up: [-Math.sin(a), -Math.cos(a)], right: [Math.cos(a), -Math.sin(a)] }; }

  groundAt(cx, cy) {
    const H = this.world && this.world.heights; if (!H) return this.r.unprojectGround(cx, cy);
    let y = H.top + 0.01, was = y; for (let k = 0; k <= 16; k++) { y = H.top * (1 - k / 16); const p = this.r.unprojectAt(cx, cy, y); if (H.y(p.x, p.z) >= y - 1e-3) { for (let q = 0; q < 6; q++) { const m = (was + y) / 2, o = this.r.unprojectAt(cx, cy, m); if (H.y(o.x, o.z) >= m) y = m; else was = m; } return this.r.unprojectAt(cx, cy, y); } was = y; }
    return this.r.unprojectAt(cx, cy, 0);
  }

  /* ------------------------------------------------------------ particles */

  emit(x, y, z, vx, vy, vz, life, size, col, grav) {
    const P = this.parts;
    if (P.n >= MAX_PARTICLES) return;
    if (this.gfx.particles < 1 && Math.random() > this.gfx.particles) return;
    const i = P.n++;
    P.px[i] = x; P.py[i] = y + this.gy(x, z); P.pz[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz;
    P.life[i] = life; P.max[i] = life; P.size[i] = size; P.grav[i] = grav;
    P.col[i * 3] = col[0]; P.col[i * 3 + 1] = col[1]; P.col[i * 3 + 2] = col[2];
  }

  burst(x, y, z, col, n, speed, life, size, grav = -7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, u = Math.random() * 0.8 + 0.2;
      this.emit(x, y, z, Math.cos(a) * speed * u, (Math.random() * 0.8 + 0.2) * speed * 0.8, Math.sin(a) * speed * u, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), col, grav);
    }
  }

  updateParticles(dt) {
    this.updatePuffs(dt); this.updateHoly(dt); this.updateMercFx(dt); this.updateMonks(dt); this.updateWitchFx(dt);
    this.fx.update(dt); this.updateSpellFx(dt); this.updatePrestigeFx(dt); this.foeBigUpdate(dt); this.updateCartView(dt); this.updateCannonView(dt); this.updateKraken(dt); // (v62: after the fx layer, which draws its circles anew every frame)
    const P = this.parts, hi = this.world && this.world.heights;
    for (let i = 0; i < P.n; i++) {
      P.life[i] -= dt;
      if (P.life[i] <= 0) {
        const j = --P.n;
        if (i !== j) { for (const k of ['px', 'py', 'pz', 'vx', 'vy', 'vz', 'life', 'max', 'size', 'grav']) P[k][i] = P[k][j]; P.col[i * 3] = P.col[j * 3]; P.col[i * 3 + 1] = P.col[j * 3 + 1]; P.col[i * 3 + 2] = P.col[j * 3 + 2]; }
        i--; continue;
      }
      P.vy[i] += P.grav[i] * dt;
      P.px[i] += P.vx[i] * dt; P.py[i] += P.vy[i] * dt; P.pz[i] += P.vz[i] * dt;
      const fl = hi ? 0.05 + hi.y(P.px[i], P.pz[i]) : 0.05;
      if (P.py[i] < fl) { P.py[i] = fl; P.vy[i] *= -0.3; P.vx[i] *= 0.7; P.vz[i] *= 0.7; }
    }
    const Wd = this.world && this.world.region && this.world.region.wind; // v16: wind blowing dust and leaves across the view
    if (Wd && this.gfx.particles > 0) {
      this.windAcc = (this.windAcc || 0) + dt * (Wd.rate || 30) * this.gfx.particles;
      const col = hexToRgb(Wd.color || '#efe9dc'), sp = Wd.speed || 7, dx = Wd.dir ? Wd.dir[0] : 1, dz = Wd.dir ? Wd.dir[1] : 0, l = Math.hypot(dx, dz) || 1;
      while (this.windAcc >= 1) {
        this.windAcc -= 1;
        const x = this.cam.x + (Math.random() - 0.5) * 40 - (dx / l) * 12, z = this.cam.z + (Math.random() - 0.5) * 40 - (dz / l) * 12;
        this.emit(x, 0.4 + Math.random() * 3.5, z, (dx / l) * sp * (0.7 + Math.random() * 0.6), (Math.random() - 0.4) * 0.6, (dz / l) * sp * (0.7 + Math.random() * 0.6), 2.4 + Math.random() * 1.5, 0.05 + Math.random() * 0.05, col, 0.05);
      }
    }
    for (const em of this.emitters) { if (em.gate && em.gate.gone) continue;
      const e = em.e;
      em.acc += dt * (e.rate || 6);
      while (em.acc >= 1) {
        em.acc -= 1;
        const c = hexToRgb(e.color || '#ffb347'), s = em.s || 1, o0 = e.offset || [0, 1.6, 0], cy = Math.cos(em.yaw || 0), sy = Math.sin(em.yaw || 0);
        const o = [o0[0] * cy + o0[2] * sy, o0[1], -o0[0] * sy + o0[2] * cy];
        this.emit(em.x + o[0] * s + (Math.random() - 0.5) * (e.spread || 0.2), o[1] * s, em.z + o[2] * s + (Math.random() - 0.5) * (e.spread || 0.2), (Math.random() - 0.5) * 0.3, (e.rise || 1.2) * (0.6 + Math.random() * 0.8), (Math.random() - 0.5) * 0.3, (e.life || 0.9) * (0.7 + Math.random() * 0.6), e.size || 0.14, c, 0);
      }
    }
  }

  /* ------------------------------------------------------------ events from the world */

  handleEvents(events) {
    const w = this.world, data = this.data, dc = (data.game && data.game.damageColors) || {};
    const hx = w.hero.x, hz = w.hero.z;
    Sfx.setListener(hx, hz);
    for (const e of events) {
      if (this.r.comic) this.smokeFor(e);
      if (this.fx.on) this.fx.event(e);
      if (this.lights.on) this.lights.event(e, dc);
      const other = e.pid !== undefined && e.pid !== w.me; // something that happened to another player
      if (other && (e.k === 'pick' || e.k === 'gold')) continue; // their loot is theirs
      if (this.holyEvent(e, other) || this.monkEvent(e, other) || this.spellEvent(e, other) || this.prestigeEvent(e) || this.foeBigEvent(e) || this.cartEvent(e) || this.cannonEvent(e) || this.krakenEvent(e) || this.uniqueEvent(e)) continue; // v49, v58, v62, v63
      if (e.k === 'mercFx') { this.mercFx(e, other); continue; } // v54
      switch (e.k) {
        case 'minionSpawn': { const col = hexToRgb(e.color || '#b6ff9a'); this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: 1.4, color: col, t: 0, dur: 0.5, a: 0.8, solid: true }); this.burst(e.x, 0.4, e.z, col, 16, 2.4, 0.6, 0.14); Sfx.play('summon', { x: e.x, z: e.z, vol: 0.5 }); break; }
        case 'stance': { const w = this.world; if (w && w.P && w.P.pid === e.pid) w.P.mercStance = e.v; const m = w && [...w.minions.values()].find((q) => q.merc && q.owner === e.pid); if (m) this.floaters.push({ x: m.x, y: 2.4, z: m.z, text: e.v === 'defend' ? $t('Defending the base') : $t('Following'), color: '#9fd4ff', age: 0, life: 1.6, size: 13, dx: 0 }); break; }
        case 'mercDown': this.floaters.push({ x: e.x, y: 2.2, z: e.z, text: $t('{0} fainted ({1} s)', e.name || $t('Mercenary'), e.t), color: '#ffd36a', age: 0, life: 2.2, size: 13, dx: 0 }); Sfx.play('thud', { x: e.x, z: e.z, vol: 0.4 }); break;
        case 'mercLevel': for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; this.emit(e.x + Math.cos(a) * 0.45, 0.2, e.z + Math.sin(a) * 0.45, 0, 2.2, 0, 0.6, 0.12, [1, 0.88, 0.5], 0); } break; // v78
        case 'mercUp': this.floaters.push({ x: e.x, y: 2.2, z: e.z, text: $t('{0} is back up!', e.name || $t('Mercenary')), color: '#9fe0a8', age: 0, life: 1.8, size: 13, dx: 0 }); break;
        case 'minionGone': if (!e.quiet) { this.burst(e.x, 0.6, e.z, e.decoy ? [0.8, 0.75, 0.55] : [0.85, 0.85, 0.8], 14, 2.6, 0.6, 0.14); Sfx.play('thud', { x: e.x, z: e.z, vol: 0.4 }); } break;
        case 'minionAtk': { const v = this.minionViews.get(e.id); if (v && !(v.act && v.act.hold)) { v.atk = 0; if (v.swing) v.act = { anim: v.swing, t: 0, dur: Math.max(0.3, Math.min(v.swing.duration, 0.6)) }; } if (!e.ranged) Sfx.play('swing', { x: v ? v.x : 0, z: v ? v.z : 0, vol: 0.25 }); break; }
        case 'minionHurt': { const v = this.minionViews.get(e.id); if (v) v.flash = 0.12; break; }
        case 'hit': {
          const v = this.enemyViews.get(e.id);
          const col = hexToRgb(dc[e.type] || '#ffffff');
          if (!e.dot) {
            Sfx.play(e.crit ? 'hit_heavy' : SND_HIT[e.type] || 'hit', { x: e.x, z: e.z, vol: 0.55 });
            this.burst(e.x, 1.0, e.z, col, 5, 3, 0.35, 0.13);
            if (v) v.flash = 0.12;
          }
          if (this.gfx.damageNumbers && e.d > 0) this.floaters.push({ x: e.x, y: e.dot ? 1.5 : 1.9, z: e.z, text: e.crit ? `${e.d}${'!'.repeat(Math.min(3, e.crit))}` : String(e.d), color: e.crit >= 2 ? '#ff8a3d' : e.crit ? '#ffd23f' : e.dot ? (dc[e.type] || '#ff9a3d') : '#' + col.map((q) => Math.round(q * 255).toString(16).padStart(2, '0')).join(''), age: 0, life: e.crit ? 1.05 : 0.8, size: e.crit ? 19 + Math.min(3, e.crit) * 2 : e.dot ? 12 : 14, dx: (Math.random() - 0.5) * 24 });
          break;
        }
        case 'die': {
          const v = this.enemyViews.get(e.id);
          if (v && v.gone) this.enemyViews.delete(e.id); else if (v) { v.dying = 0; this.dyingViews = this.dyingViews || []; this.dyingViews.push(v); this.enemyViews.delete(e.id); }
          this.burst(e.x, 0.8, e.z, [0.9, 0.85, 0.75], e.boss ? 40 : 12, e.boss ? 6 : 3.4, 0.6, 0.22);
          this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: 1 + e.r, color: [1, 0.95, 0.8], t: 0, dur: 0.35, a: 0.5 });
          Sfx.play('monster_death', { x: e.x, z: e.z, vol: e.boss ? 1 : 0.55 });
          if (e.boss) this.shake = 0.6;
          break;
        }
        case 'spawn': {
          this.burst(e.x, 0.6, e.z, e.ench ? hexToRgb(dc[e.ench] || '#ffffff') : e.boss ? [1, 0.4, 0.3] : [0.75, 0.6, 1], e.boss || e.ench ? 30 : 8, 2.2, 0.6, 0.18, 1);
          if (e.boss) { Sfx.play('warning'); this.shake = 0.4; }
          break;
        }
        case 'hurt': {
          const hv = this.heroViews.get(e.pid || w.me);
          if (hv) hv.flash = 0.15;
          if (!other) { this.hurt = 0.45; this.shake = Math.max(this.shake, 0.18); }
          Sfx.play('hit', { x: e.x, z: e.z, vol: other ? 0.4 : 0.8 });
          if (this.gfx.damageNumbers) this.floaters.push({ x: e.x, y: 2.1, z: e.z, text: e.crit ? `${e.d}!` : String(e.d), color: e.crit ? '#ff3b3b' : '#ff6b6b', age: 0, life: e.crit ? 1.1 : 0.9, size: e.crit ? 22 : 17, dx: (Math.random() - 0.5) * 20 });
          break;
        }
        case 'cavernHit': {
          if (this.cavViews[e.n || 0]) this.cavViews[e.n || 0].flash = 0.12;
          if (Math.random() < 0.35) Sfx.play('thud', { x: e.x, z: e.z, vol: 0.5 });
          if (this.gfx.damageNumbers) this.floaters.push({ x: e.x + (Math.random() - 0.5) * 2, y: 2.8, z: e.z + (Math.random() - 0.5) * 2, text: String(e.d), color: '#ff8a7a', age: 0, life: 0.8, size: 14, dx: 0 });
          break;
        }
        case 'towerHit': {
          const v = this.towerViews.get(e.id); if (v) v.flash = 0.12;
          if (e.crit) { // a monster's critical hit on a tower
            if (this.gfx.damageNumbers) this.floaters.push({ x: e.x, y: 3.1, z: e.z, text: `${e.d}!`, color: '#ff5a3d', age: 0, life: 0.9, size: 16, dx: (Math.random() - 0.5) * 16 });
            Sfx.play('clang', { x: e.x, z: e.z, vol: 0.7 });
          } else if (Math.random() < 0.3) Sfx.play('clang', { x: e.x, z: e.z, vol: 0.4 });
          break;
        }
        case 'cacheOpen': {
          this.burst(e.x, 0.8, e.z, [1, 0.85, 0.35], 26, 4, 0.9, 0.2, 2);
          this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: 2.6, color: [1, 0.85, 0.35], t: 0, dur: 0.5, a: 0.9 });
          if (e.pid === w.me) { this.floaters.push({ x: e.x, y: 2.4, z: e.z, text: $t('Treasure! +{0} gold', e.v), color: '#ffd24a', age: 0, life: 1.6, size: 17, dx: 0 }); Sfx.play('levelup'); }
          break;
        }
        case 'cacheSpawn': this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: 2, color: [1, 0.85, 0.35], t: 0, dur: 0.8, a: 0.7 }); break;
        case 'towerDie': { this.burst(e.x, 1, e.z, [0.7, 0.6, 0.5], 30, 4.5, 0.8, 0.25); this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: 2.4, color: [1, 0.6, 0.4], t: 0, dur: 0.45, a: 0.8 }); Sfx.play('explosion', { x: e.x, z: e.z }); this.shake = Math.max(this.shake, 0.3); break; }
        case 'towerSold': { this.burst(e.x, 1, e.z, [1, 0.85, 0.3], 16, 3, 0.6, 0.16); Sfx.play('coin', { x: e.x, z: e.z }); break; }
        case 'build': { this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: 1.6, color: [0.9, 0.95, 1], t: 0, dur: 0.45, a: 0.8, solid: true }); this.burst(e.x, 0.4, e.z, [0.85, 0.8, 0.7], 18, 3, 0.6, 0.2); Sfx.play('build', { x: e.x, z: e.z }); Sfx.play('thud', { x: e.x, z: e.z, vol: 0.7 }); break; }
        case 'upgrade': case 'special': { const col = e.k === 'special' ? [0.3, 0.95, 0.85] : [1, 0.85, 0.3]; this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: 1.4, color: col, t: 0, dur: 0.5, a: 0.9, solid: true }); this.burst(e.x, 2.4, e.z, col, 14, 2, 0.8, 0.15, 1); Sfx.play('levelup', { x: e.x, z: e.z, vol: 0.5 }); break; }
        case 'shot': {
          const v = this.towerViews.get(e.id);
          if (v) { v.recoil = 1; v.threw = this.time; }
          Sfx.play(e.sound || 'bow', { x: e.x, z: e.z, vol: 0.4 });
          break;
        }
        case 'zap': { // a jagged bolt through every point, re-drawn twice while it lasts
          const col = hexToRgb(e.color || '#fff36b'), segs = [];
          for (let i = 0; i + 1 < e.pts.length; i++) {
            const [ax, ay, az] = e.pts[i], [bx, by, bz] = e.pts[i + 1], n = 4;
            let px = ax, py = ay, pz = az;
            for (let k = 1; k <= n; k++) {
              const f = k / n, j = k < n ? 0.35 : 0;
              const qx = ax + (bx - ax) * f + (Math.random() - 0.5) * j * 2, qy = ay + (by - ay) * f + (Math.random() - 0.5) * j, qz = az + (bz - az) * f + (Math.random() - 0.5) * j * 2;
              segs.push([px, py, pz, qx, qy, qz]); px = qx; py = qy; pz = qz;
            }
            this.burst(bx, by, bz, col, 5, 2.2, 0.25, 0.12, 0);
          }
          this.zaps.push({ segs, color: col, t: 0, dur: 0.2 });
          Sfx.play('zap', { x: e.pts[0][0], z: e.pts[0][2], vol: 0.45 });
          break;
        }
        case 'quake': {
          this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: e.r, color: [0.85, 0.62, 0.32], t: 0, dur: 0.35, a: 0.85, solid: true });
          for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; this.emit(e.x + Math.cos(a) * e.r * 0.7, 0.15, e.z + Math.sin(a) * e.r * 0.7, Math.cos(a) * 1.2, 1.6, Math.sin(a) * 1.2, 0.45, 0.13, [0.72, 0.58, 0.4], 3); }
          Sfx.play('thud', { x: e.x, z: e.z, vol: 0.4 });
          this.shake = Math.max(this.shake, 0.08);
          break;
        }
        case 'status': {
          const v = this.enemyViews.get(e.id);
          const lbl = { stun: [$t('Stunned'), '#ffe680'], disrupt: [$t('Disrupted'), '#d7b8ff'], weaken: [$t('Weakened'), '#9be564'], burn: [$t('Burning'), '#ff9a3d'], chill: [$t('Chilled'), '#8fd8ff'], wound: [$t('Wounded'), '#ff6b6b'], shock: [$t('Shocked'), '#fff36b'], quake: [$t('Trembling'), '#d9a35b'], melt: [$t('Steam'), '#e8eef2'] }[e.s];
          if (lbl && v && this.gfx.damageNumbers && (!v.lastStatus || this.time - v.lastStatus > 0.6)) { v.lastStatus = this.time; this.floaters.push({ x: e.x, y: 2.6, z: e.z, text: lbl[0], color: lbl[1], age: 0, life: 0.9, size: 12, dx: 0 }); }
          break;
        }
        case 'fizzle': this.burst(e.x, 1.2, e.z, [0.85, 0.7, 1], 14, 2.4, 0.45, 0.14); this.floaters.push({ x: e.x, y: 2.8, z: e.z, text: $t('Interrupted!'), color: '#d7b8ff', age: 0, life: 1, size: 14, dx: 0 }); break;
        case 'skillNo': if (e.pid === w.me) this.floaters.push({ x: e.x, y: 2.9, z: e.z, text: say(e.text), color: '#ffb07a', age: 0, life: 1.2, size: 13, dx: 0 }); break;
        case 'heal': if (e.quiet) { if (e.v > 0 && this.gfx.damageNumbers !== false) this.floaters.push({ x: e.x, y: 2.4, z: e.z, text: `+${e.v}`, color: '#7dffa4', age: 0, life: 0.8, size: 13, dx: (Math.random() - 0.5) * 14 }); break; } Sfx.play('heal', { x: e.x, z: e.z, vol: 0.3 }); this.rings.push({ x: e.x, z: e.z, r0: 0.5, r1: e.r, color: [0.45, 1, 0.6], t: 0, dur: 0.9, a: 0.55 }); break;
        case 'healT': if (this.gfx.damageNumbers !== false && e.v > 0) this.floaters.push({ x: e.x, y: 2.4, z: e.z, text: `+${e.v}`, color: '#7dffa4', age: 0, life: 0.9, size: 12, dx: 0 }); break;
        case 'potion': this.floaters.push({ x: e.x, y: 2.6, z: e.z, text: `+${e.v} ${e.kind === 'hp' ? '❤' : '🔷'}`, color: e.kind === 'hp' ? '#ff8a8a' : '#8fb0ff', age: 0, life: 1.2, size: 15, dx: 0 }); break;
        case 'noMana': if (e.pid === w.me) this.floaters.push({ x: e.x, y: 2.9, z: e.z, text: $t('No mana: weak attacks'), color: '#8fb0ff', age: 0, life: 1.4, size: 13, dx: 0 }); break;
        case 'overcast': this.rings.push({ x: e.x, z: e.z, r0: 1.5, r1: 0.3, color: [0.6, 0.5, 1], t: 0, dur: 0.3, a: 0.9, follow: e.pid }); this.burst(e.x, 1.2, e.z, [0.65, 0.6, 1], 12, 2.4, 0.5, 0.13); break; // v44: a Mage's early spell
        case 'dodge': this.floaters.push({ x: e.x, y: 2.7, z: e.z, text: $t('Dodge'), color: '#cfe8ff', age: 0, life: 0.8, size: 12, dx: 0 }); break;
        case 'immune': if (this.gfx.damageNumbers && Math.random() < 0.5) this.floaters.push({ x: e.x, y: 2.6, z: e.z, text: $t('Immune'), color: '#9be564', age: 0, life: 0.7, size: 12, dx: 0 }); break;
        case 'fury': { // Bloodlust at full stacks (v14)
          if (other) break;
          this.floaters.push({ x: e.x, y: 2.6, z: e.z, text: $t('Fury ×{0}', e.n), color: '#ff3b5c', age: 0, life: 1.4, size: 15, dx: 0 });
          this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: 1.6, color: [1, 0.25, 0.35], t: 0, dur: 0.5, a: 0.7, follow: e.pid });
          break;
        }
        case 'waveGem': {
          if (other) break;
          const m = data.materials[e.mat];
          this.floaters.push({ x: e.x, y: 2.8, z: e.z, text: $t('Wave reward: +{0} {1}', e.v, m ? m.name : e.mat), color: m ? m.color : '#fff', age: 0, life: 2, size: 16, dx: 0 });
          this.burst(e.x, 1.2, e.z, hexToRgb((m && m.color) || '#ffffff'), 16, 2.5, 0.7, 0.15, 1);
          Sfx.play('pickup', { vol: 0.9 });
          break;
        }
        case 'nova': {
          const col = hexToRgb(e.color);
          this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: e.r, color: col, t: 0, dur: 0.45, a: 0.75, solid: true });
          this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: e.r * 0.8, color: [0.9, 0.97, 1], t: -0.06, dur: 0.4, a: 0.4 });
          for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; this.emit(e.x + Math.cos(a) * e.r * 0.9, 0.4, e.z + Math.sin(a) * e.r * 0.9, Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6, 0.5, 0.14, col, -2); }
          break;
        }
        case 'boom': {
          const col = hexToRgb(e.color || '#ffffff');
          this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: e.r, color: col, t: 0, dur: 0.32, a: 0.8 });
          this.burst(e.x, 0.6, e.z, col, e.small ? 8 : 16, e.small ? 2.6 : 4, 0.45, 0.18);
          if (!e.small) this.burst(e.x, 0.5, e.z, [1, 0.95, 0.7], 6, 2.4, 0.3, 0.15);
          Sfx.play(e.small ? 'thud' : 'explosion', { x: e.x, z: e.z, vol: e.small ? 0.45 : 0.6 });
          break;
        }
        case 'puff': this.burst(e.x, 1, e.z, hexToRgb(e.color || '#ffffff'), 6, 2, 0.3, 0.12); break;
        case 'split': this.burst(e.x, 1.1, e.z, [1, 0.95, 0.8], 6, 3, 0.25, 0.1); break;
        case 'bounce': this.burst(e.x, 1.1, e.z, [1, 1, 0.6], 5, 2.5, 0.25, 0.1); break;
        case 'freeze': { this.burst(e.x, 1, e.z, [0.8, 0.95, 1], 10, 2, 0.6, 0.15, 0); Sfx.play('ice', { x: e.x, z: e.z, vol: 0.4 }); break; }
        case 'stun': this.burst(e.x, 1.8, e.z, [1, 0.95, 0.5], 6, 1.5, 0.5, 0.12, 0); break;
        case 'block': { // v43: up goes the guard (the pose is held until 'blockEnd')
          const P = w.players.get(e.pid), hv = P && this.heroViewFor(P); if (!hv) break; if (hv.drawn > 0) this.putBack(P, hv);
          const mk = (hv.eqInfo || {}).mainKind, kind = e.kind !== 'two' ? e.kind : mk === 'instrument' ? 'lute' : mk === 'sword' || mk === 'hammer' || mk === 'cross' ? 'two' : 'staff', a = data.animations[`guard_${kind}`]; if (a) hv.act = { anim: a, t: 0, dur: 0.5, hold: true };
          if (w.remote) P.hero.block = { at: w.t, until: w.t + e.time, kind: e.kind, arc: e.arc, slow: e.slow, perfect: e.perfect };
          hv.guard = { arc: e.arc, t0: this.time, perfect: e.perfect, time: e.time, hit: 0 }; Sfx.play('swing', { x: e.x, z: e.z, vol: 0.35 }); break;
        }
        case 'blockEnd': { const P = w.players.get(e.pid), hv = P && this.heroViewFor(P); if (hv) { hv.guard = null; if (hv.act && hv.act.hold) hv.act.hold = false; } if (P && w.remote) P.hero.block = null; break; }
        case 'blocked': {
          const P = w.players.get(e.pid), hv = P && this.heroViewFor(P), x = e.x + Math.cos(e.face) * 0.7, z = e.z + Math.sin(e.face) * 0.7, mine = e.pid === w.me; if (hv && hv.guard) { hv.guard.hit = 1; if (e.ready) hv.guard.ready = true; } if (e.ready && P && w.remote && P.hero.block) P.hero.block.won = true;
          if (e.perfect) { this.rings.push({ x, z, r0: 0.3, r1: 1.7, color: [1, 0.9, 0.55], t: 0, dur: 0.32, a: 0.9 }); this.burst(x, 1.15, z, [1, 0.93, 0.7], 14, 4.2, 0.35, 0.13); if (mine) this.floaters.push({ x: e.x, y: 2.5, z: e.z, text: $t('Perfect block!'), color: '#ffe08a', age: 0, life: 1, size: 16, dx: 0 }); Sfx.play('clang', { x: e.x, z: e.z, vol: 0.75 }); }
          else { this.burst(x, 1.1, z, [0.8, 0.9, 1], 6, 2.8, 0.25, 0.1); Sfx.play('clang', { x: e.x, z: e.z, vol: 0.35 }); }
          break;
        }
        case 'counterWave': this.waves = (this.waves || []); this.waves.push({ x: e.x, z: e.z, face: e.face, r: e.r, arc: e.arc * deg, dur: e.time + 0.2, t: 0, seed: Math.floor(Math.random() * 40), color: hexToRgb(e.color || '#bfeee0') }); Sfx.play('swing_heavy', { x: e.x, z: e.z, vol: 0.7 }); break;
        case 'whirlShot': this.burst(e.x, 1.1, e.z, hexToRgb(e.color), 6, 2, 0.35, 0.14); Sfx.play('cast', { x: e.x, z: e.z, vol: 0.4 }); break;
        case 'spinWind': (this.spins = this.spins || []).push({ pid: e.pid, x: e.x, z: e.z, r: e.r + 0.3, dur: e.dur + 0.1, t: 0, eddies: [{ x: e.x, z: e.z, t: 0, a: 0 }], acc: 0, seed: Math.random() * 40, color: hexToRgb(e.color || '#ffffff').map((c) => c * 0.75 + 0.25) }); break; // v47
        case 'whirlAway': this.burst(e.x, 0.8, e.z, [0.75, 1, 0.5], 14, 3.4, 0.5, 0.16); Sfx.play('dash', { x: e.x, z: e.z, vol: 0.7 }); break;
        case 'heroAtk': {
          const P = w.players.get(e.pid || w.me), sk = data.skills[e.skill], hv = P && this.heroViewFor(P);
          if (!hv) break;
          if (sk) {
            const bt = ((data.game.hero || {}).back || {}).time || 1.5; this.drawBack(P, hv, sk, bt);
            if (w.remote && P.backSk) { if (P.backSk.has(sk.id)) w.drawBack(P.hero); else if (!sk.active && !sk.movement) P.hero.drawnUntil = 0; } // (co-op: the partner's screen slows its own hero down too)
            let a = resolveAnim(data, sk, hv.eqInfo || {}); const was = hv.act;
            if (a && a.combo) { const L = a.combo.map((id) => data.animations[id]).filter(Boolean); hv.combo = was && L.includes(was.anim) ? (hv.combo + 1) % L.length : 0; a = L[hv.combo] || a; } // v35: blows that follow each other: right, left, both
            if (!a && sk.type === 'charge' && hv.eqInfo && hv.eqInfo.shield) { a = data.animations.shield_bash; if (a) hv.act = { anim: a, t: 0.28, dur: 0.75 }; a = null; } // v36: a charge goes behind the shield
            if (e.a && data.animations[e.a]) a = { ...data.animations[e.a], full: true, blow: true, duration: e.ad || data.animations[e.a].duration }; // v52: the world has picked the blow (a great cross) and how long it takes
            const roaring = hv.act && hv.act.anim.full && !hv.act.anim.blow && hv.act.t < 0.8; // (a roar is seen to its end: quick attacks still hit, but do not cut the pose short)
            if (a && (!roaring || a.full)) hv.act = { anim: a, t: 0, dur: a.full ? a.duration : Math.max(0.2, Math.min(a.duration, 0.6)), chain: !!(a.sweep && was && was.anim.sweep && was.t < 0.9) }; // "full": played at its own length (roars)
            Sfx.play(e.sound, { x: e.x, z: e.z, vol: other ? 0.45 : 0.7 });
            if (sk.type === 'projectile') this.burst(e.x + Math.cos(e.face) * 0.8, 1.1, e.z + Math.sin(e.face) * 0.8, hexToRgb(sk.color), 5, 2.2, 0.25, 0.12);
          }
          break;
        }
        case 'swing': {
          const col = hexToRgb(e.color || '#ffffff'); if (e.heavy) this.heavyLands(e, other);
          if (e.ring) { this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: e.range, color: col, t: 0, dur: 0.35, a: 0.85, solid: true }); }
          else this.sectors.push({ x: e.x, z: e.z, face: e.face, range: e.range + 0.2, arc: (e.arc || 120) * deg, color: col, t: 0, dur: 0.22 });
          break;
        }
        case 'matk': {
          const v = this.enemyViews.get(e.id);
          if (e.type !== 'projectile') this.sectors.push({ x: e.x, z: e.z, face: e.face, range: (e.range || 1.2) + 0.3, arc: (e.arc || 120) * deg, color: hexToRgb(e.color || '#ffb3a0'), t: 0, dur: 0.2 });
          Sfx.play(e.sound, { x: e.x, z: e.z, vol: 0.45 });
          if (v) v.atk = 0;
          break;
        }
        case 'windup': {
          const v = this.enemyViews.get(e.id);
          if (v && e.anim) { const a = resolveAnim(data, { anim: e.anim }, {}); if (a) v.act = { anim: a, t: 0, dur: Math.max(a.duration, e.dur + 0.2) }; }
          break;
        }
        case 'tele': { this.teles.push({ x: e.x, z: e.z, r: e.r, t: 0, dur: e.dur, color: hexToRgb(e.color || '#ff5030'), id: e.id }); if (!e.quiet) Sfx.play('warning', { x: e.x, z: e.z }); break; }
        case 'grow': { // Beast Rage: she grows, gear and all, and shrinks back (a co-op partner sees it too)
          const P = w.players.get(e.pid || w.me), hv = P && this.heroViewFor(P); if (!hv) break;
          hv.growTo = e.scale || 1; hv.growUntil = this.time + (e.dur || 0); break;
        }
        case 'roar': { // three rings of sound, and dust flying off
          const col = hexToRgb(e.color || '#ffb36b'); for (let i = 0; i < (e.soft ? 2 : 3); i++) this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: e.r * (1 - i * 0.16), color: col, t: -i * 0.1, dur: 0.42, a: e.soft ? 0.55 : 0.85, solid: true });
          this.burst(e.x, 1.7, e.z, col, 14, 4.5, 0.4, 0.14); if (!e.soft) { this.burst(e.x, 0.25, e.z, [0.72, 0.64, 0.52], 30, 6, 0.6, 0.24); this.shake = Math.max(this.shake, other ? 0.12 : 0.35); }
          break;
        }
        case 'slam': {
          const col = hexToRgb(e.color || '#d8c39a');
          this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: e.r, color: col, t: 0, dur: 0.45, a: 0.9, solid: true });
          this.burst(e.x, 0.3, e.z, [0.7, 0.62, 0.5], 40, 6, 0.7, 0.25);
          Sfx.play('thunder', { x: e.x, z: e.z, vol: 0.8 });
          this.shake = Math.max(this.shake, 0.5);
          break;
        }
        case 'slamWave': { // v37: Slam: the ground bursts open along a line (fx.js draws the cracks)
          this.quakes.push({ ...e, t: 0, at: 0 }); this.sectors.push({ x: e.x, z: e.z, face: e.face, range: e.len, arc: 2 * Math.atan2(e.w1 / 2 + 0.3, e.len), color: hexToRgb(e.color), t: 0, dur: 0.42 });
          if (e.first) { this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: 2, color: hexToRgb(e.color), t: 0, dur: 0.35, a: 0.85, solid: true }); this.burst(e.x, 0.3, e.z, [0.42, 0.34, 0.24], 22, 5, 0.5, 0.2); Sfx.play('thunder', { x: e.x, z: e.z, vol: 0.55 }); this.shake = Math.max(this.shake, other ? 0.12 : 0.38); }
          break;
        }
        case 'overdrive': { // v37: a golden nova from the raised hammer; every tower it reaches lights up
          const col = hexToRgb(e.color); for (let i = 0; i < 3; i++) this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: e.r * (1 - i * 0.12), color: i === 1 ? [1, 0.95, 0.8] : col, t: -i * 0.09, dur: 0.6, a: 0.85, solid: true });
          this.burst(e.x, 2.5, e.z, col, 26, 5, 0.6, 0.18); this.burst(e.x, 0.3, e.z, [0.8, 0.72, 0.55], 14, 5, 0.5, 0.2);
          for (const id of e.ids) { const t = w.towers.get(id); this.odT.set(id, { until: w.t + e.dur, guard: w.t + e.guard, col }); if (t) this.burst(t.x, 2.5, t.z, col, 9, 1.8, 0.7, 0.14, 1); }
          Sfx.play('summon', { x: e.x, z: e.z }); this.shake = Math.max(this.shake, other ? 0.08 : 0.22); break;
        }
        case 'overdriveMore': { const q = this.odT.get(e.id); if (q) q.until = w.t + e.dur; break; }
        case 'juryRig': { const q = this.odT.get(e.id); if (!q || q.until < w.t + e.dur) this.odT.set(e.id, { until: w.t + e.dur, guard: q ? q.guard : 0, col: [1, 0.7, 0.28], jury: true }); break; }
        case 'mark': this.rings.push({ x: e.x, z: e.z, r0: e.r, r1: e.r, color: hexToRgb(e.color), t: 0, dur: e.dur, a: 0.35 }); break;
        case 'drop': this.falls.push({ x: e.x, z: e.z, t: 0, dur: 0.28, model: e.model, color: hexToRgb(e.color) }); break;
        case 'streak': this.lines.push({ x: e.x, z: e.z, face: e.face, len: e.len, w: e.w, color: hexToRgb(e.color), t: 0, dur: 0.4 }); Sfx.play('dash', { x: e.x, z: e.z }); break;
        case 'aura': this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: 3, color: hexToRgb(e.color || '#ffd56a'), t: 0, dur: 0.5, a: e.on ? 0.8 : 0.3 }); Sfx.play(e.on ? 'summon' : 'thud', { x: e.x, z: e.z, vol: 0.5 }); break;
        case 'dash': this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: 1.4, color: [0.75, 0.9, 1], t: 0, dur: 0.3, a: 0.6 }); Sfx.play(e.sound || 'dash', { x: e.x, z: e.z, vol: other ? 0.4 : 1 }); break;
        case 'buff': if (e.own) { if ((e.pid || w.me) === w.me) { (this.myBuffs || (this.myBuffs = new Map())).set(e.name, { until: w.t + e.dur, color: e.color }); } if (e.wrath) { const v = this.heroViewFor(w.players.get(e.pid)); if (v) v.wrath = this.time + e.dur; if (e.again) break; } const col = hexToRgb(e.color); this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: 1.8, color: col, t: 0, dur: 0.5, a: 0.7, follow: e.pid }); this.burst(e.x, 1.2, e.z, col, 10, 1.6, 0.6, 0.12); break; } // a hero's own buff (dodge, potion): on the hero only (v12; it used to light every tower)
        { const col = hexToRgb(e.color); this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: 7, color: col, t: 0, dur: 0.8, a: 0.7, solid: true }); for (const t of w.towers.values()) this.burst(t.x, 2.6, t.z, col, 8, 1.4, 0.8, 0.14, 1); Sfx.play('summon'); break; }
        case 'level': {
          this.chevrons.push({ x: e.x, z: e.z, pid: e.pid || w.me, t: 0 }); // v25: green chevrons shoot up past the hero (it used to borrow the critical hit's star)
          if (!other) { this.floaters.push({ x: e.x, y: 2.6, z: e.z, text: $t('Level {0}!', e.level), color: '#b8ff9a', age: 0, life: 1.4, size: 18, dx: 0 }); Sfx.play('levelup'); }
          break;
        }
        case 'pick': {
          const m = data.materials[e.mat];
          const col = hexToRgb((m && m.color) || '#ffd24a');
          this.burst(e.x, 1.0, e.z, col, 5, 1.8, 0.4, 0.12);
          Sfx.play(e.mat === 'gold' ? 'coin' : 'pickup', { vol: e.mat === 'gold' ? 0.35 : 0.8 });
          if (e.mat !== 'gold') this.floaters.push({ x: e.x, y: 2.3, z: e.z, text: `+${e.v} ${m ? m.name : e.mat}`, color: m ? m.color : '#fff', age: 0, life: 1.2, size: 15, dx: 0 });
          break;
        }
        case 'gold': this.floaters.push({ x: e.x, y: 2.2, z: e.z, text: $t('+{0} gold', e.v), color: '#ffd24a', age: 0, life: 1.1, size: 15, dx: 0 }); Sfx.play('coin'); break;
        case 'heroDie': this.burst(e.x, 1, e.z, [1, 0.3, 0.3], 30, 4, 1, 0.2); Sfx.play('death', { x: e.x, z: e.z }); break;
        case 'respawn': this.rings.push({ x: e.x, z: e.z, r0: 0.3, r1: 2.4, color: [0.6, 1, 0.7], t: 0, dur: 0.6, a: 0.9, solid: true }); this.burst(e.x, 0.6, e.z, [0.6, 1, 0.7], 24, 3, 0.8, 0.18, 2); Sfx.play('summon', { x: e.x, z: e.z, vol: 0.6 }); break;
        case 'bolt': Sfx.play('bow', { x: e.x, z: e.z, vol: 0.7 }); this.burst(e.x, 2.4, e.z, [1, 0.92, 0.6], 8, 2.5, 0.3, 0.14); break;
        case 'marked': this.rings.push({ x: e.x, z: e.z, r0: 1.2, r1: 0.4, color: [1, 0.25, 0.2], t: 0, dur: 0.35, a: 0.9 }); break;
        case 'portalsOpen': for (const g of w.gates) { this.rings.push({ x: g.x, z: g.z, r0: 0.5, r1: 7, color: [0.7, 0.45, 1], t: 0, dur: 0.9, a: 0.9, solid: true }); this.burst(g.x, 1.4, g.z, [0.75, 0.5, 1], 26, 4, 1, 0.2, 1); } Sfx.play('warning'); break; // v35
        case 'portalDown':
          this.burst(e.x, 1.5, e.z, [0.75, 0.5, 1], 60, 8, 1.1, 0.26); this.burst(e.x, 1, e.z, [0.8, 0.78, 0.74], 26, 5, 0.9, 0.24);
          for (const [a, b] of [[8, 0.6], [5, 0.9]]) this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: a, color: [0.72, 0.45, 1], t: 0, dur: b, a: 0.95, solid: true });
          this.lights.flash(e.x, e.z, 9, [0.6, 0.35, 1], 0.9, 1.3); this.shake = 0.8; Sfx.play('explosion', { x: e.x, z: e.z, vol: 1 }); break;
        // v72: the watchtowers of the citadel
        case 'spireShot': this.rings.push({ x: e.tx, z: e.tz, r0: e.r, r1: e.r * 0.9, color: [1, 0.35, 0.15], t: 0, dur: e.dur, a: 0.75 }); this.burst(e.x, 5.2, e.z, [1, 0.6, 0.25], 6, 2, 0.4, 0.16); Sfx.play('fire', { x: e.x, z: e.z, vol: 0.45 }); break;
        case 'spireUp': case 'spireDown': {
          const up = e.k === 'spireUp', s = w.spires && w.spires[e.n]; if (s && w.remote) s.back = up ? 0 : w.t + e.time; this.cloud(e.x, 0.3, e.z, up ? 8 : 14, 1.4, { speed: up ? 1.6 : 3.6, r0: 0.3, r1: 0.9, dur: 1.3, c0: [0.5, 0.47, 0.48], c1: [0.3, 0.28, 0.3], from: 0.2 }); this.rings.push({ x: e.x, z: e.z, r0: 0.6, r1: up ? 4 : 8, color: [1, 0.5, 0.25], t: 0, dur: 0.7, a: 0.9, solid: true });
          if (!up) { this.burst(e.x, 2.6, e.z, [1, 0.55, 0.2], 40, 7, 1, 0.26); this.burst(e.x, 1.6, e.z, [0.3, 0.3, 0.36], 30, 6, 1.1, 0.34); this.lights.flash(e.x, e.z, 9, [1, 0.5, 0.2], 0.9, 1.2); this.shake = Math.max(this.shake, Math.hypot(e.x - this.cam.x, e.z - this.cam.z) < 30 ? 0.7 : 0.1); }
          Sfx.play(up ? 'warning' : 'explosion', { x: e.x, z: e.z, vol: up ? 0.6 : 1 }); break;
        }
        // v39: monsters' skills
        case 'foeSkill': {
          const v = this.enemyViews.get(e.id), col = hexToRgb(e.color); if (v && e.anim) { const a = resolveAnim(data, { anim: [].concat(e.anim) }, {}); if (a) v.act = { anim: a, t: 0, dur: Math.max(a.duration, e.dur + 0.25) }; }
          if (e.name) this.floaters.push({ x: e.x, y: ((v && v.model.height) || 1.8) * ((v && v.scale) || 1) + 0.7, z: e.z, text: e.name, color: e.color, age: 0, life: 1.3, size: e.boss ? 16 : 12, dx: 0 });
          this.rings.push({ x: e.x, z: e.z, r0: 1.3, r1: 0.3, color: col, t: 0, dur: Math.max(0.2, e.dur), a: 0.8 }); this.burst(e.x, 1.2, e.z, col, 8, 1.6, 0.5, 0.13, 1); if (e.boss) Sfx.play('warning', { x: e.x, z: e.z, vol: 0.5 }); break;
        }
        case 'foeRain': { const n = Math.round(6 + e.r * 5), col = hexToRgb(e.color); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = e.r * Math.sqrt(Math.random()); this.falls.push({ x: e.x + Math.cos(a) * q, z: e.z + Math.sin(a) * q, t: -Math.random() * e.dur, dur: 0.3, model: e.model, color: col }); } Sfx.play('bow', { x: e.x, z: e.z, vol: 0.8 }); break; }
        case 'foeBlink': { const col = hexToRgb(e.color); this.burst(e.x, 1, e.z, col, 22, 3.5, 0.6, 0.2); this.burst(e.x2, 1, e.z2, col, 22, 3.5, 0.6, 0.2, 1); this.rings.push({ x: e.x2, z: e.z2, r0: 1.8, r1: 0.3, color: col, t: 0, dur: 0.4, a: 0.9, solid: true }); this.lines.push({ x: e.x, z: e.z, face: Math.atan2(e.z2 - e.z, e.x2 - e.x), len: Math.hypot(e.x2 - e.x, e.z2 - e.z), w: 0.5, color: col, t: 0, dur: 0.3 }); Sfx.play('summon', { x: e.x2, z: e.z2, vol: 0.4 }); break; }
        case 'foeMend': this.burst(e.x, 1.1, e.z, [0.5, 1, 0.5], 9, 1.6, 0.8, 0.15, 2); break;
        case 'foeWard': { const v = this.enemyViews.get(e.id); if (v) { v.wardT = this.time + e.time; v.wardC = hexToRgb(e.color); } break; }
        case 'foeJam': { const col = hexToRgb(e.color); for (const id of e.ids) { const t = w.towers.get(id), v = this.towerViews.get(id); if (v) { v.jamT = this.time + e.time; v.jamC = col; } if (t) this.burst(t.x, 2.2, t.z, col, 10, 2, 0.6, 0.14); } Sfx.play('fizzle', { x: e.x || 0, z: e.z || 0, vol: 0.4 }); break; }
        case 'foeRoot': { const P = w.players.get(e.pid), col = hexToRgb(e.color); if (P && w.remote) P.hero.rootUntil = w.t + e.time; this.rings.push({ x: e.x, z: e.z, r0: 1.4, r1: 0.6, color: col, t: 0, dur: e.time, a: 0.85, follow: e.pid }); this.burst(e.x, 0.3, e.z, col, 20, 2.4, 0.8, 0.18, 3); if (e.pid === w.me) this.floaters.push({ x: e.x, y: 2.3, z: e.z, text: $t('Rooted!'), color: e.color, age: 0, life: 1, size: 15, dx: 0 }); break; }
        case 'tombOpen': case 'tombLoot': this.burst(e.x, 1.2, e.z, [0.5, 1, 0.8], 60, 5, 1.4, 0.22, -1); for (const [a, b] of [[7, 0.7], [4, 1.1]]) this.rings.push({ x: e.x, z: e.z, r0: 0.4, r1: a, color: [0.5, 1, 0.8], t: 0, dur: b, a: 0.95, solid: true }); this.lights.flash(e.x, e.z, 9, [0.5, 1, 0.8], 1, 1.2); this.shake = 0.5; Sfx.play(e.k === 'tombOpen' ? 'explosion' : 'levelup', { x: e.x, z: e.z }); break;
        case 'cleared': for (const P of w.players.values()) { const h = P.hero; this.rings.push({ x: h.x, z: h.z, r0: 0.3, r1: 9, color: [1, 0.85, 0.4], t: 0, dur: 1.4, a: 0.9, solid: true }); this.burst(h.x, 1, h.z, [1, 0.85, 0.4], 50, 5, 1.4, 0.2, -2); } Sfx.play('levelup'); break;
        case 'spikes': this.burst(e.x, 0.3, e.z, [0.75, 0.68, 0.55], 6, 2.2, 0.3, 0.14); if (Math.random() < 0.3) Sfx.play('thud', { x: e.x, z: e.z, vol: 0.3 }); break;
        default: break;
      }
    }
  }

  /* ------------------------------------------------------------ frame */

  frame(dt) {
    this.dt = dt;
    const w = this.world;
    if (!w) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.updateParticles(dt);
    this.updateSky(dt); this.updateCritters(dt);
    for (const s of this.sectors) s.t += dt;
    keepIf(this.sectors, (s) => s.t < s.dur);
    for (const q of this.chevrons) { q.t += dt; const h = this.heroOf(q.pid); if (h) { q.x = h.x; q.z = h.z; } }
    keepIf(this.chevrons, (q) => q.t < CHEV.dur + CHEV.gap * (CHEV.n - 1));
    for (const l of this.lines) l.t += dt;
    for (const q of this.quakes) { // v37: earth and dust thrown up as the shockwave passes
      q.t += dt; const far = Math.min(1, q.t / q.dur) * q.len;
      for (; q.at < far; q.at += 0.45) { const c = Math.cos(q.face), s = Math.sin(q.face), wd = q.w0 + (q.w1 - q.w0) * q.at / q.len, n = this.gfx.particles < 1 ? 2 : 5; for (let i = 0; i < n; i++) { const o = (Math.random() - 0.5) * wd; this.emit(q.x + c * q.at - s * o, 0.15, q.z + s * q.at + c * o, c * 1.4 + (Math.random() - 0.5), 2.2 + Math.random() * 2, s * 1.4 + (Math.random() - 0.5), 0.5, 0.12 + Math.random() * 0.1, i % 2 ? [0.34, 0.26, 0.18] : [0.5, 0.37, 0.22], 7); } }
    }
    keepIf(this.quakes, (q) => q.t < q.dur);
    keepIf(this.lines, (l) => l.t < l.dur);
    for (const z of this.zaps) z.t += dt;
    keepIf(this.zaps, (z) => z.t < z.dur);
    // auras: a slow pulse on the ground around every hero with one on
    this.auraT = (this.auraT || 0) - dt;
    if (this.auraT <= 0 && this.world && this.world.players) { this.auraT = 1.1; for (const P of this.world.players.values()) { const h = P.hero; if (h && h.auraOn && !h.dead) for (const sk of [this.data.skills[h.aura], this.data.skills[h.aura2]]) if (sk) this.rings.push({ x: h.x, z: h.z, r0: (sk.radius || 9) * 0.15, r1: sk.radius || 9, color: hexToRgb(sk.color || '#ffd56a'), t: 0, dur: 1.4, a: 0.22, follow: P.pid }); } }
    for (const q of this.rings) { q.t += dt; if (q.follow) { const h = this.heroOf(q.follow); if (h) { q.x = h.x; q.z = h.z; } } }
    keepIf(this.rings, (q) => q.t < q.dur);
    for (const q of this.teles) { q.t += dt; const v = this.enemyViews.get(q.id); if (v) { q.x = v.x; q.z = v.z; } }
    keepIf(this.teles, (q) => q.t < q.dur);
    for (const f of this.falls) { f.t += dt; if (f.t >= f.dur && !f.landed) { f.landed = true; if (f.up) continue; const ice = f.model === 'proj_hailstone'; this.burst(f.x, 0.2, f.z, f.color, ice ? 9 : 4, ice ? 3.4 : 2, ice ? 0.4 : 0.3, ice ? 0.15 : 0.12); if (ice && Math.random() < 0.5) this.gust('breath', f.x, f.z, { r1: 0.9, dur: 0.4, color: f.color, a: 0.7 }); if (f.model === 'proj_fire_arrow') this.puff(f.x, 0.25, f.z, { vy: 1.1, r0: 0.16, r1: 0.42, dur: 0.5, c0: [1, 0.72, 0.2], c1: [0.85, 0.25, 0.08], from: 0.15 }); if (f.dust) this.puff(f.x, 0.1, f.z, { vy: 0.4, r0: 0.05, r1: 0.16, dur: 0.45, c0: [0.92, 0.88, 0.78], c1: [0.7, 0.64, 0.52], from: 0.2 }); } }
    keepIf(this.falls, (f) => f.t < f.dur + 0.4);
    for (const f of this.floaters) f.age += dt;
    keepIf(this.floaters, (f) => f.age < f.life);
    if (this.floaters.length > 70) this.floaters.splice(0, this.floaters.length - 70); // a big fight: keep the newest numbers only
    this.shake = Math.max(0, this.shake - dt); this.hurt = Math.max(0, this.hurt - dt);
    for (const q of this.cavViews || []) q.flash = Math.max(0, q.flash - dt); if (w.tomb && w.tomb.open !== this.tombOpen) this.showTomb();

    // views follow the simulation
    this.syncViews(dt);

    if (this.photo) { const F = this.photo; this.r.tilt = F.tilt; this.r.yaw = F.yaw; this.r.camY = F.y; this.r.setCamera(F.x, F.z, F.zoom); this.lights.update(dt); this.render(dt); this.drawOverlay(); this.r.yaw = this.yawTarget; return; } // v57
    if (this.mapCam) { const F = this.mapCam, y = this.r.yaw; this.mapLife(dt); this.r.tilt = F.tilt; this.r.yaw = 0; this.r.camY = 0; this.cam.x = F.x; this.cam.z = F.z; this.r.setCamera(F.x, F.z, F.zoom); this.lights.update(dt); this.render(dt); this.drawOverlay(); this.r.yaw = y; return; } // v81: the world map
    // camera: follow the hero, turn smoothly
    const k = 1 - Math.exp(-dt * 6);
    // building: slide the view so the hero sits in the middle of the free space left of the build panel
    const pan = this.building && document.getElementById('panel'), want = pan && !pan.classList.contains('hidden') && pan.offsetWidth < this.r.cssW * 0.7 ? pan.offsetWidth / 2 : 0;
    // opening the build menu slows the game, so the slide out uses real time (and is quicker); the way back keeps game time
    const cs = this.camShift || 0, opening = want > cs, rdt = this.realDt || dt;
    this.camShift = cs + (want - cs) * (1 - Math.exp(-(opening ? rdt * 16 : dt * 7)));
    let ox = 0, oz = 0;
    if (this.camShift > 0.5) {
      const a = this.r.unprojectGround(this.r.cssW / 2, this.r.cssH / 2), b = this.r.unprojectGround(this.r.cssW / 2 + this.camShift, this.r.cssH / 2);
      if (a && b) { ox = (b.x !== undefined ? b.x : b[0]) - (a.x !== undefined ? a.x : a[0]); oz = (b.z !== undefined ? b.z : b[1]) - (a.z !== undefined ? a.z : a[1]); }
    }
    this.cam.x += (w.hero.x + ox - this.cam.x) * k; this.cam.z += (w.hero.z + oz - this.cam.z) * k;
    const rt = (this.data.game.camera && this.data.game.camera.rotateTime) || 0.3;
    this.r.yaw += (this.yawTarget - this.r.yaw) * Math.min(1, dt / (rt * 0.35));
    if (Math.abs(this.yawTarget - this.r.yaw) < 1e-3) this.r.yaw = this.yawTarget;
    { const y = this.gy(w.hero.x, w.hero.z) + (this.menu ? 0 : clamp((6 - this.zoom) / 3, 0, 1) * 0.9); this.r.camY += (y - this.r.camY) * (1 - Math.exp(-dt * 5)); } // (v57: near by, it looks at the hero, not at the feet)
    this.r.tilt = this.menu ? CLASSIC : this.r.tilt + (this.tilt - this.r.tilt) * Math.min(1, (this.realDt || dt) * 14); if (Math.abs(this.r.tilt - this.tilt) < 1e-3) this.r.tilt = this.menu ? CLASSIC : this.tilt;
    const sh = this.shake * 0.5;
    this.r.setCamera(this.cam.x + (Math.random() - 0.5) * sh, this.cam.z + (Math.random() - 0.5) * sh, this.zoom);
    this.lights.update(dt);
    this.render(dt);
    this.drawOverlay();
  }

  syncViews(dt) {
    const w = this.world;
    for (const g of w.gates) if (g.dead && !g.gone) this.dropGate(g);
    // monsters
    for (const e of w.enemies.values()) {
      let v = this.enemyViews.get(e.id);
      if (!v) {
        const built = this.lib.build(e.def.model); for (const [slot, q] of Object.entries(e.def.equip || {})) { const it = this.data.items[q.item || q]; if (it) this.lib.attachItem(built, slot, q.model ? { ...it, model: q.model } : it); } // v39: some hold real weapons
        v = { id: e.id, model: built, x: e.x, z: e.z, face: e.face, walk: Math.random() * 6, move: 0, flash: 0, act: null, atk: -1, dying: -1, scale: e.scale, fly: e.def.fly || null, gone: !!(e.def.sea || e.def.part), e };
        this.enemyViews.set(e.id, v);
      }
      const ox = v.x, oz = v.z;
      v.x = e.x; v.z = e.z; v.e = e; if (v.model.rig) this.heading(v, v.x - ox, v.z - oz, e.face, dt);
      v.face += angDiff(e.face, v.face) * Math.min(1, dt * 16);
      if (e.def.gate) v.face = Math.PI / 2; // v73
      else if (e.def.spire) { v.face = 0; v.sunk = Math.max(0, 1 - (this.time - (v.born === undefined ? (v.born = w.t < 2 ? -9 : this.time) : v.born)) / 1.8) * 5.4; if (Math.random() < dt * 5) this.emit(v.x + (Math.random() - 0.5) * 0.5, 5.2 - v.sunk, v.z + (Math.random() - 0.5) * 0.5, 0, 1.6, 0, 0.7, 0.16, [1, 0.5, 0.18], 1); if (v.sunk > 0 && Math.random() < dt * 30) this.emit(v.x + (Math.random() - 0.5) * 3, 0.2, v.z + (Math.random() - 0.5) * 3, 0, 1, 0, 0.8, 0.24, [0.45, 0.42, 0.42], 0); } // v72
      else if (e.def.portal) { v.face = this.time * 1.1; if (Math.random() < dt * 9) { const a = Math.random() * TAU; this.emit(v.x + Math.cos(a) * 1.6, 0.3 + Math.random() * 2, v.z + Math.sin(a) * 1.6, -Math.cos(a) * 1.5, 0.5, -Math.sin(a) * 1.5, 0.9, 0.15, [0.75, 0.5, 1], 0); } } // v35
      const sp = Math.hypot(v.x - ox, v.z - oz) / Math.max(dt, 1e-4);
      v.move += (clamp(sp / 3, 0, 1) - v.move) * Math.min(1, dt * 10);
      v.walk += sp * dt * 2.6;
      if (v.act) { v.act.t += dt / v.act.dur; if (v.act.t >= 1) v.act = null; }
      if (v.atk >= 0) { v.atk += dt / 0.3; if (v.atk >= 1) v.atk = -1; }
      v.flash = Math.max(0, v.flash - dt);
      v.frozen = w.t < e.frozenUntil; v.slowed = w.t < e.slowUntil; v.stunned = w.t < e.stunUntil;
      v.burning = w.t < (e.burnUntil || 0) && (e.burnDps > 0 || e.burnFlag); v.shocked = w.t < (e.shockUntil || 0); v.weak = w.t < (e.weakUntil || 0); v.disrupted = w.t < (e.disruptUntil || 0); v.wounded = w.t < (e.woundUntil || 0); v.poisoned = (e.poison && e.poison.length > 0) || e.poisonFlag;
      if (e.ench && Math.random() < dt * 7) { const c = v.enchCol || (v.enchCol = hexToRgb((this.data.game.damageColors || {})[e.ench] || '#ffffff')), a = Math.random() * TAU, rr = e.r * 1.1; this.emit(v.x + Math.cos(a) * rr, 0.3 + Math.random() * 1.4 * v.scale, v.z + Math.sin(a) * rr, 0, 0.9, 0, 0.7, 0.13, c, 1); }
      if (e.carry && Math.random() < dt * 14) { const a = Math.random() * TAU; this.emit(v.x + Math.cos(a) * 0.3, (v.model.height || 1.6) * v.scale + 0.5, v.z + Math.sin(a) * 0.3, Math.cos(a) * 0.6, 1.2, Math.sin(a) * 0.6, 0.6, 0.14, [1, 0.92, 0.45], 0); } // a gem thief glitters
      if (v.burning && Math.random() < dt * 10) this.emit(v.x + (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 1.1, v.z + (Math.random() - 0.5) * 0.6, 0, 1.4, 0, 0.45, 0.13, [1, 0.5 + Math.random() * 0.3, 0.15], 1);
      if (v.shocked && Math.random() < dt * 8) this.emit(v.x + (Math.random() - 0.5) * 0.9, 0.4 + Math.random() * 1.4, v.z + (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3, 0.15, 0.1, [1, 1, 0.6], 0);
      if (v.wounded && Math.random() < dt * 7) this.emit(v.x + (Math.random() - 0.5) * 0.5, (0.7 + Math.random() * 0.6) * v.scale, v.z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.8, -1.2, (Math.random() - 0.5) * 0.8, 0.45, 0.1, [0.85, 0.08, 0.1], 0);
      if (v.poisoned && Math.random() < dt * 5) this.emit(v.x + (Math.random() - 0.5) * 0.5, 0.7 + Math.random() * 0.8, v.z + (Math.random() - 0.5) * 0.5, 0, 0.5, 0, 0.6, 0.1, [0.5, 1, 0.3], 0);
      if (v.disrupted && Math.random() < dt * 5) { const a = this.time * 4 + v.id; this.emit(v.x + Math.cos(a) * 0.5, (v.model.height || 1.6) * v.scale * 0.8, v.z + Math.sin(a) * 0.5, 0, 0.2, 0, 0.4, 0.1, [0.85, 0.7, 1], 0); }
      v.windup = e.windupMax > 0 ? clamp(1 - e.windup / e.windupMax, 0, 1) * (e.windup > 0 ? 1 : 0) : 0;
      if (v.frozen && Math.random() < dt * 6) this.emit(v.x + (Math.random() - 0.5) * 0.6, 0.6 + Math.random(), v.z + (Math.random() - 0.5) * 0.6, 0, -0.2, 0, 0.5, 0.12, [0.8, 0.95, 1], 0);
      else if (v.slowed && Math.random() < dt * 4) this.emit(v.x + (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.8, v.z + (Math.random() - 0.5) * 0.6, 0, -0.2, 0, 0.5, 0.1, [0.7, 0.92, 1], 0);
      if (v.wardT > this.time && Math.random() < dt * 9) { const a = Math.random() * TAU; this.emit(v.x + Math.cos(a) * 0.6 * v.scale, 0.3 + Math.random() * 1.3 * v.scale, v.z + Math.sin(a) * 0.6 * v.scale, 0, 0.3, 0, 0.45, 0.13, v.wardC, 0); } // v39: under a shieldbearer's cover
      if (v.stunned && Math.random() < dt * 8) { const a = this.time * 6; this.emit(v.x + Math.cos(a) * 0.4, (v.model.height || 1.6) * v.scale + 0.2, v.z + Math.sin(a) * 0.4, 0, 0, 0, 0.3, 0.1, [1, 0.95, 0.5], 0); }
    }
    for (const id of this.enemyViews.keys()) if (!w.enemies.has(id)) this.enemyViews.delete(id);
    // minions and effigies (v12)
    for (const mn of (w.minions || new Map()).values()) {
      let v = this.minionViews.get(mn.id);
      if (v && v.kind !== mn.kind) v = null; // another mercenary, or the same one with other gear, under the same number
      if (!v) {
        const sk = this.data.skills[mn.kind] || {}, def = sk.minion || {}, cls = this.data.classes[mn.classId];
        const mk = String(mn.kind).startsWith('merc:') ? String(mn.kind).split(':') : null, md = mk && this.data.mercenaries[mk[1]]; // a mercenary: merc:type:mainHand:offHand
        const model = mn.decoy ? ((cls && cls.model) || 'hero_mage') : md ? md.model : (def.model || 'monster_skeleton_warrior');
        const built = this.lib.build(model);
        if (md) { if (mk[2] && this.data.items[mk[2]]) this.lib.attachItem(built, 'mainHand', this.data.items[mk[2]]); if (mk[3] && this.data.items[mk[3]]) this.lib.attachItem(built, 'offHand', this.data.items[mk[3]]); }
        v = { id: mn.id, kind: mn.kind, model: built, merc: !!md, name: mn.name, x: mn.x, z: mn.z, face: mn.face, walk: Math.random() * 6, move: 0, flash: 0, act: null, atk: -1, scale: mn.decoy ? 1 : (def.scale || 1), fly: def.fly ? { height: 0.2, bob: 0.15 } : null, decoy: !!mn.decoy, col: hexToRgb((md && md.color) || sk.color || '#b6ff9a') };
        if (md) { const eq = { mainHand: mk[2] || null, offHand: mk[3] || null }, w0 = this.data.items[mk[2]] || this.data.items[mk[3]]; v.swing = resolveAnim(this.data, (w0 && w0.attack && this.data.skills[w0.attack]) || { anim: (md.attack || {}).anim || ['cast_thrust'] }, equipInfo(this.data, eq)); } // v30: mercenaries swing, shoot and play like heroes do
        this.minionViews.set(mn.id, v);
      }
      const ox = v.x, oz = v.z;
      v.x = mn.x; v.z = mn.z; v.m = mn; if (v.model.rig) this.heading(v, v.x - ox, v.z - oz, mn.face, dt);
      v.face += angDiff(mn.face, v.face) * Math.min(1, dt * 14);
      const sp = Math.hypot(v.x - ox, v.z - oz) / Math.max(dt, 1e-4);
      v.move += (clamp(sp / 3, 0, 1) - v.move) * Math.min(1, dt * 10);
      v.walk += sp * dt * 2.6;
      if (v.atk >= 0) { v.atk += dt / 0.3; if (v.atk >= 1) v.atk = -1; }
      if (v.act) { v.act.t += dt / v.act.dur; if (v.act.hold && v.act.t > 0.5) v.act.t = 0.5; if (v.act.t >= 1) v.act = null; }
      v.flash = Math.max(0, (v.flash || 0) - dt);
      v.lie = (v.lie || 0) + ((mn.down ? 1 : 0) - (v.lie || 0)) * Math.min(1, dt * 7); // v17: a fainted mercenary lies on the ground
      if (mn.down) { v.move = 0; v.atk = -1; v.act = null; }
      if (!v.merc && Math.random() < dt * (v.decoy ? 3 : 1.5)) this.emit(v.x + (Math.random() - 0.5) * 0.5, 0.3 + Math.random() * 1.2, v.z + (Math.random() - 0.5) * 0.5, 0, 0.6, 0, 0.7, 0.08, v.col, 0);
    }
    for (const id of this.minionViews.keys()) if (!(w.minions && w.minions.has(id))) this.minionViews.delete(id);
    if (this.dyingViews) { for (const v of this.dyingViews) v.dying += dt; keepIf(this.dyingViews, (v) => v.dying < 0.4); }
    // towers
    for (const t of w.towers.values()) {
      let v = this.towerViews.get(t.id);
      if (!v) { const k = this.towerKit(t.def.model); v = { id: t.id, kit: k, turret: k.turretSpec ? this.lib.build(k.turretSpec) : null, arm: k.rest ? this.lib.build(k.rest.armSpec) : null, load: k.rest && k.rest.loadSpec ? this.lib.build(k.rest.loadSpec) : null, t, flash: 0, recoil: 0, aim: t.aim, built: 0 }; this.towerViews.set(t.id, v); this.clearSpot(t.x, t.z); }
      v.t = t; v.flash = Math.max(0, v.flash - dt); if (v.jamT > this.time && Math.random() < dt * 12) { const a = Math.random() * TAU; this.emit(t.x + Math.cos(a) * 0.8, 0.8 + Math.random() * 1.8, t.z + Math.sin(a) * 0.8, 0, -0.4, 0, 0.5, 0.15, v.jamC, 0); } // v39: jammed
      if (t.evo > 0 && Math.random() < dt * Math.min(6, 0.8 + t.evo * 0.35)) { // evolved towers sparkle in their colour
        const c = v.evoCol || (v.evoCol = hexToRgb(t.def.color || '#ffd36b')), a = Math.random() * TAU;
        this.emit(t.x + Math.cos(a) * 0.7, 0.4 + Math.random() * 2.2, t.z + Math.sin(a) * 0.7, 0, 0.9, 0, 0.8, 0.1 + Math.min(0.08, t.evo * 0.004), c, 0);
      }
      const spec = this.lib.resolve(t.def.model);
      for (const e of (spec && spec.emitters) || []) { // flames on the Fire Tower, snow around the Ice Tower
        v.emAcc = (v.emAcc || 0) + dt * (e.rate || 6) * 0.6;
        while (v.emAcc >= 1) { v.emAcc -= 1; const o = e.offset || [0, 2, 0]; this.emit(t.x + o[0] + (Math.random() - 0.5) * (e.spread || 0.2), o[1], t.z + o[2] + (Math.random() - 0.5) * (e.spread || 0.2), 0, (e.rise || 1) * (0.6 + Math.random() * 0.8), 0, (e.life || 0.8) * (0.7 + Math.random() * 0.6), e.size || 0.14, hexToRgb(e.color || '#ffb347'), 0); }
      } v.recoil = Math.max(0, v.recoil - dt * 5); v.aim = t.aim; v.built = Math.min(1, v.built + dt / 0.5);
    }
    for (const id of this.towerViews.keys()) if (!w.towers.has(id)) this.towerViews.delete(id);
    // heroes
    for (const P of w.players.values()) {
      const hv = this.heroViewFor(P), h = P.hero;
      const sp = Math.hypot(h.x - (hv.x === undefined ? h.x : hv.x), h.z - (hv.z === undefined ? h.z : hv.z)) / Math.max(dt, 1e-4);
      this.heading(hv, h.x - (hv.x === undefined ? h.x : hv.x), h.z - (hv.z === undefined ? h.z : hv.z), h.face, dt); hv.dash = (hv.dash || 0) + ((h.dashT > 0 || h.pdash > 0 ? 1 : 0) - (hv.dash || 0)) * Math.min(1, dt * 16); if (hv.drawn) { hv.drawn -= dt; if (hv.drawn <= 0) this.putBack(P, hv); }
      hv.x = h.x; hv.z = h.z;
      hv.face += angDiff(h.face, hv.face) * Math.min(1, dt * 18);
      hv.move += (clamp(sp / 4, 0, 1) * (h.dashT > 0 || h.pdash > 0 ? 0 : 1) - hv.move) * Math.min(1, dt * 10);
      { const n = Math.floor(hv.walk / Math.PI); hv.walk += Math.min(sp, 8) * dt * STRIDE; if (Math.floor(hv.walk / Math.PI) !== n && hv.move > 0.35 && !h.dead) this.footfall(hv, h.x, h.z, P.pid === w.me ? 0.36 : 0.2); }
      if (hv.act) { hv.act.t += dt / hv.act.dur; if (hv.act.hold && hv.act.t > 0.5) hv.act.t = 0.5; if (hv.act.t >= 1) hv.act = null; }
      if (hv.wrath > this.time && Math.random() < dt * 26) this.emit(hv.x + (Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 1.2, hv.z + (Math.random() - 0.5) * 0.8, 0, 1.6, 0, 0.5, 0.14, [1, 0.32, 0.18], 0); // v44: Wounded Beast
      if (hv.guard) hv.guard.hit = Math.max(0, hv.guard.hit - dt * 5);
      hv.flash = Math.max(0, hv.flash - dt);
      { const to = hv.growTo && this.time < hv.growUntil && !h.dead ? hv.growTo : 1; hv.grow = (hv.grow || 1) + (to - (hv.grow || 1)) * Math.min(1, dt * (to > 1 ? 7 : 5)); if (to > 1 && Math.random() < dt * 14) { const a = Math.random() * TAU; this.emit(h.x + Math.cos(a) * 0.5 * hv.grow, 0.2, h.z + Math.sin(a) * 0.5 * hv.grow, 0, 1.8, 0, 0.6, 0.13, [1, 0.42 + Math.random() * 0.25, 0.2], 0); } }
      hv.lie += ((h.dead ? 1 : 0) - hv.lie) * Math.min(1, dt * 8);
      if (h.dashT > 0 || h.pdash > 0) this.emit(h.x, 0.9, h.z, (Math.random() - 0.5) * 0.6, 0.3, (Math.random() - 0.5) * 0.6, 0.3, 0.28, [0.75, 0.9, 1], 0);
      if (w.buff && Math.random() < dt * 8) { const c = hexToRgb(w.buff.color || '#ffd36b'); this.emit(h.x + (Math.random() - 0.5), 0.3, h.z + (Math.random() - 0.5), 0, 1.2, 0, 0.7, 0.1, c, 0); }
    }
    for (const pid of this.heroViews.keys()) if (!w.players.has(pid)) this.heroViews.delete(pid);
    // burning / poisoned ground
    for (const g of w.grounds) if (!GROUNDS[g.kind] && Math.random() < dt * (8 + g.r * 6)) {
      const a = Math.random() * TAU, rr = g.r * Math.sqrt(Math.random()), fire = g.kind !== 'poison' && g.kind !== 'frost';
      if (g.kind === 'quake') { if (Math.random() < 0.6) this.emit(g.x + Math.cos(a) * rr, 0.1, g.z + Math.sin(a) * rr, (Math.random() - 0.5) * 0.6, 1.6 + Math.random(), (Math.random() - 0.5) * 0.6, 0.4, 0.12, [0.68, 0.54, 0.38], 7); continue; } // v37: split ground
      if (g.kind === 'frost') { if (Math.random() < 0.4) this.emit(g.x + Math.cos(a) * rr, 0.9 + Math.random() * 0.6, g.z + Math.sin(a) * rr, 0, -0.5, 0, 0.9, 0.11, [0.85, 0.95, 1], 0); continue; }
      this.emit(g.x + Math.cos(a) * rr, 0.15, g.z + Math.sin(a) * rr, 0, fire ? 1.4 + Math.random() : 0.5, 0, fire ? 0.5 : 0.9, fire ? 0.16 : 0.26, fire ? [1, 0.45 + Math.random() * 0.35, 0.1] : [0.45, 1, 0.4], 0);
    }
  }

  /** v59: a foot comes down: the click of a heel, or a boot. The left and the right foot differ a little. */
  footfall(v, x, z, vol) {
    if (this.photo || this.menu || this.steps === false) return;
    if (v.shoe === undefined) { const S = v.model && v.model.spec, g = (S && S.rig) || {}; v.shoe = g.heels ? 'step_heels' : 'step_boots'; v.soft = g.gait === 'dancer' ? 0.55 : 1; }
    v.foot = !v.foot; Sfx.play(v.shoe, { x, z, vol: vol * v.soft * (v.foot ? 1 : 0.84) });
  }

  /** v47: is somebody at this spot hidden from the viewer by high ground? */
  behindHill(x, z) {
    const H = this.world.heights, a = this.r.yaw, dx = Math.sin(a), dz = Math.cos(a), y = H.y(x, z) + 0.9; if (y > H.top) return false;
    for (let s = 0.5, n = H.top / this.r.slope; s < n; s += 0.5) if (H.y(x + dx * s, z + dz * s) > y + s * this.r.slope) return true; return false; // (slope: how steeply the view goes down)
  }
  /** v48: the box round the part of a model that stands higher than a man's chest (null: nothing of it can hide anybody). */
  tallBox(ref) {
    const M = this.tallBoxes || (this.tallBoxes = new Map()); if (M.has(ref)) return M.get(ref);
    if ((this.lib.resolve(ref) || {}).slim) { M.set(ref, null); return null; } // (v75: a mast hides nobody)
    let B = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, h: 0 }; for (const g of this.lib.proto(ref)) for (let i = 0, P = g.pos; i < P.length; i += 3) if (P[i + 1] > 1.1) { B.x0 = Math.min(B.x0, P[i]); B.x1 = Math.max(B.x1, P[i]); B.z0 = Math.min(B.z0, P[i + 2]); B.z1 = Math.max(B.z1, P[i + 2]); B.h = Math.max(B.h, P[i + 1]); }
    if (B.h < 1.9 || Math.max(B.x1 - B.x0, B.z1 - B.z0) < 0.9) B = null; M.set(ref, B); return B;
  }
  /** v48: is a monster out of sight behind high ground, a house, a tree or a big rock? (Then its health bar is not shown either. Looked up 5 times a second.) */
  outOfSight(v) {
    if (v.hideT > this.time) return v.hidden; v.hideT = this.time + 0.2; const up = Math.max(0.9, (v.model.height || 1.6) * v.scale * 0.75) + (v.fly ? v.fly.height : 0), a = this.r.yaw, dx = Math.sin(a), dz = Math.cos(a), y = this.gy(v.x, v.z) + up;
    if (this.world.heights) { const H = this.world.heights; for (let s = 0.5, n = (H.top - y) / this.r.slope; s < n; s += 0.5) if (H.y(v.x + dx * s, v.z + dz * s) > y + s * this.r.slope) return (v.hidden = true); }
    for (const q of this.tall) {
      const ex = q.x - v.x, ez = q.z - v.z; if (ex * ex + ez * ez > 100) continue; const m = q.m, B = q.B, k = 1 / (q.s * q.s); // the line of sight, seen from the prop: is it inside the box somewhere?
      const ox = -(ex * m[0] + ez * m[2]) * k, oz = -(ex * m[8] + ez * m[10]) * k, ux = (dx * m[0] + dz * m[2]) * k, uz = (dx * m[8] + dz * m[10]) * k; let t0 = 0.3, t1 = (B.h * q.s * 0.92 + q.y - y) / this.r.slope;
      for (const [o, u, lo, hi] of [[ox, ux, B.x0, B.x1], [oz, uz, B.z0, B.z1]]) { const c = (lo + hi) / 2, h = (hi - lo) * 0.42; if (Math.abs(u) < 1e-6) { if (Math.abs(o - c) > h) t1 = -1; continue; } const a0 = (c - h - o) / u, a1 = (c + h - o) / u; t0 = Math.max(t0, Math.min(a0, a1)); t1 = Math.min(t1, Math.max(a0, a1)); }
      if (t1 > t0) return (v.hidden = true);
    }
    return (v.hidden = false);
  }
  /** v47: my own side shows through a cliff as a coloured shape (v48: monsters no longer do). Drawn before anybody is, so only the land can hide them. */
  drawHidden(w) {
    const r = this.r, gl = r.gl, L = [], see = (model, x, z, c) => { if (model && this.inView(x, z, 60) && this.behindHill(x, z)) L.push([model.root, c]); };
    for (const P of w.players.values()) if (!P.hero.dead) see(this.heroViewFor(P).model, P.hero.x, P.hero.z, P.pid === w.me ? [0.75, 0.92, 1] : [0.45, 0.75, 1]);
    for (const v of this.minionViews.values()) see(v.model, v.x, v.z, [0.45, 1, 0.6]);
    if (!L.length) return; r.useMain(); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.depthFunc(gl.GREATER); gl.enable(gl.STENCIL_TEST); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    const black = [0, 0, 0], walk = (n, c) => { if (n.mesh && !n.mesh.sheer) r.draw(n.mesh.geo, n.world, black, { glow: 1, flash: c, alpha: 0.78, bend: n.mesh.bend }); for (const q of n.children) walk(q, c); }; for (const [root, c] of L) walk(root, c);
    gl.disable(gl.STENCIL_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); r.lastGeo = null;
  }
  /** v47: how high the ground is at a spot (0 on flat maps). */
  gy(x, z) { const H = this.world && this.world.heights; return H ? H.y(x, z) : 0; }
  /** Where on the screen is a spot `y` metres above the ground? */
  prj(x, y, z) { return this.r.project(x, y + this.gy(x, z), z); }
  inView(x, z, m) { const p = this.prj(x, 0, z); return p[0] > -m && p[0] < this.r.cssW + m && p[1] > -m * 1.5 && p[1] < this.r.cssH + m; }

  /** Draw a node tree. One options object is reused for every mesh (the renderer reads it at once): no closure or
   *  object per mesh per frame (v14). */
  drawTree(root, shadow, opts) {
    const o = this._treeOpts || (this._treeOpts = { flash: null, glow: 0, alpha: 1, solidBlend: false });
    this.walkTree(root, shadow, opts, o);
  }

  /** An opaque mesh in the solid pass: queued for one instanced draw per geometry when the renderer can (v14). */
  solidDraw(geo, m, color, opts) {
    if (this.batching && (!opts || ((opts.alpha === undefined || opts.alpha === 1) && !opts.solidBlend))) this.batch.add(geo, m, color, opts && opts.flash, opts ? opts.glow : 0);
    else this.r.draw(geo, m, color, opts);
  }

  shadowDraw(geo, m) {
    if (this.shadowBatching) this.shadowBatch.add(geo, m, null, null, 0);
    else this.r.drawShadow(geo, m);
  }

  walkTree(n, shadow, opts, o) {
    const m = n.mesh;
    if (m) {
      if (shadow) { if (m.bend) this.r.drawShadow(m.geo, n.world, m.bend); else this.shadowDraw(m.geo, n.world); }
      else if (m.sheer && !(opts && opts.alpha < 1)) (this.sheers || (this.sheers = [])).push({ m, w: n.world, flash: opts && opts.flash, glow: opts ? opts.glow : 0, bend: m.bend }); // see-through cloth: drawn after everything solid
      else {
        if (opts) { o.flash = opts.flash; o.glow = Math.max(m.glow, opts.glow || 0); o.alpha = opts.alpha === undefined ? 1 : opts.alpha; o.solidBlend = !!opts.solid; }
        else { o.flash = null; o.glow = m.glow; o.alpha = 1; o.solidBlend = false; }
        o.bend = m.bend || null; o.frame = m.frame || 0;
        if (m.frame && this.lights.on) o.glow *= 0.55; // (a face does not shine in the dark)
        if (this.batching && o.alpha === 1 && !o.solidBlend && !m.bend && !(m.frame > 1)) this.batch.add(m.geo, n.world, m.color, o.flash, o.glow);
        else this.r.draw(m.geo, n.world, m.color, o);
      }
    }
    const ch = n.children;
    for (let i = 0; i < ch.length; i++) this.walkTree(ch[i], shadow, opts, o);
  }

  /** Which way a jointed body walks as seen from its own front (1, 0 = forwards), so that its steps go the way it moves (v30). */
  heading(v, dx, dz, face, dt) {
    const l = Math.hypot(dx, dz), k = Math.min(1, dt * 12); if (v.fwd === undefined) { v.fwd = 1; v.side = 0; }
    if (l < 1e-4) return;
    const c = Math.cos(face), s = Math.sin(face); v.fwd += ((dx * c + dz * s) / l - v.fwd) * k; v.side += ((dz * c - dx * s) / l - v.side) * k;
  }

  poseActor(v, x, z, face, scale, extraY = 0, flat = null) {
    const st = this._pose || (this._pose = { walk: 0, move: 0, atk: -1, windup: 0, block: 0, act: null, hold: null });
    st.walk = v.walk; st.move = v.move; st.atk = v.atk === undefined ? -1 : v.atk; st.windup = v.windup || 0; st.act = v.act;
    st.time = this.time + (v.id || 0) * 0.7; st.lie = v.lie || 0; st.fwd = v.fwd === undefined ? 1 : v.fwd; st.side = v.side || 0; st.dash = v.dash || 0;
    animate(v.model, st); if (v.model.faces) blink(v.model, st.time, (v.lie || 0) > 0.5);
    const root = v.model.root, br = v.model.bodyRot;
    root.rot[2] = 0.3 * (v.windup || 0) + (br ? br[2] : 0);
    root.rot[0] = (v.lie || 0) * Math.PI / 2 + (br ? br[0] : 0);
    root.rot[1] = br ? br[1] : 0;
    root.pos[1] = (v.model.rig ? 0 : Math.abs(Math.sin(v.walk)) * 0.07 * v.move) + (v.model.bodyLift || 0); // (jointed models: the hips rise and fall with the steps, see rig.js)
    const m = this._pm || (this._pm = mat4.create());
    mat4.compose(m, x, extraY + this.gy(x, z), z, 0, -face, 0, scale, scale, scale);
    if (flat) updateFlat(flat, m); else { updateWorld(root, m); if (v.model.hangs) hang(v.model, this.time, updateWorld, this.lib.motion && this.lib.motion.hang, null, this.gy(v.x, v.z)); }
  }

  /**
   * v22: a monster's body. In a crowd (more than CROWD monsters on screen) every other monster keeps last frame's limbs and only
   * moves along, turn and turn about, so half the posing is saved. Bosses, wind-ups and special attacks are always posed in full,
   * and so is everyone when frames are slow (limbs never wait longer than 0.1 s).
   */
  poseMonster(v, lift) {
    if (v.model.rig) { this.poseActor(v, v.x, v.z, v.face, v.scale, lift); return; } // v39: figures with knees and elbows (the Bandit Queen) are posed like heroes
    if (!v.flat || v.loading) { v.loading = v.model.loading; v.flat = flatten(v.model.root); } // again while a glTF model is still loading
    const Y = lift + this.gy(v.x, v.z), F = v.flat, L = F.meshes, P = v.pose || (v.pose = { f: -9, t: 0, x: 0, y: 0, z: 0, scale: 0 }), f = this.frameNo;
    if (F.ready && this.crowded && ((f + v.id) & 1) && P.f === f - 1 && P.scale === v.scale && this.time - P.t < 0.1 && !v.e.boss && !v.act && !(v.windup > 0)) {
      const dx = v.x - P.x, dy = Y - P.y, dz = v.z - P.z;
      for (let i = 0; i < L.length; i++) { const W = L[i].world; W[12] += dx; W[13] += dy; W[14] += dz; }
    } else { this.poseActor(v, v.x, v.z, v.face, v.scale, lift, F); P.t = this.time; P.scale = v.scale; }
    P.f = f; P.x = v.x; P.y = Y; P.z = v.z;
  }

  /** The solid pass for a monster: its flat list of meshes, no walk through the tree. */
  drawMonster(L, flash) {
    const own = this.lights.on ? this.lights.D.monsters || 0 : 0; // in the dark they shine a little by themselves, so that they can be seen
    if (!this.batching) { for (const n of L) this.r.draw(n.mesh.geo, n.world, n.mesh.color, { flash, glow: Math.max(own, n.mesh.glow), alpha: 1, solidBlend: false }); return; }
    const B = this.batch;
    for (let i = 0; i < L.length; i++) { const n = L[i], m = n.mesh; B.add(m.geo, n.world, m.color, flash, m.glow > own ? m.glow : own); }
  }

  tint(v) {
    let add = null;
    const f = v.flash > 0 ? 0.55 * (v.flash / 0.12) : 0;
    let t = v.frozen ? [0.15, 0.35, 0.6] : v.burning ? [0.3, 0.1, 0] : v.slowed ? [0.04, 0.14, 0.3] : v.shocked && Math.floor(this.time * 14 + v.id) % 3 === 0 ? [0.35, 0.35, 0.1] : v.weak ? [0.05, 0.16, 0.02] : null;
    if (v.stoneT > this.time) return [-0.16, -0.17, -0.14]; // v70: a gargoyle of stone
    if (v.windup > 0) t = [0.55 * v.windup, 0.1 * v.windup, 0];
    if (f || t) add = [f + (t ? t[0] : 0), f + (t ? t[1] : 0), f + (t ? t[2] : 0)];
    return add;
  }

  render(dt = 0) {
    const r = this.r, w = this.world;
    if (r.comic) this.findCuts();
    r.begin();
    this.findChunks();
    const vis = this.visChunks;
    const ground = () => { for (const ch of vis) if (ch.ground) r.draw(ch.ground, null, [1, 1, 1]); };
    if (!r.comic) ground();
    if (this.wallGeo) r.draw(this.wallGeo, null, [1, 1, 1]);
    if (r.comic) r.cut(!this.photo || this.photo.open);
    for (const ch of vis) if (ch.props) r.draw(ch.props, null, [1, 1, 1]);
    if (r.comic) { r.cut(false); ground(); } // v22: the painted ground is the dearest thing to draw, so it comes after what hides it
    const m = this._m || (this._m = mat4.create());

    // pose everything visible
    const actors = this._actors || (this._actors = []); actors.length = 0;
    // towers: the still parts are ONE baked mesh per tower type (one draw call), only the turret is a node tree
    const statics = this._statics || (this._statics = []); statics.length = 0;
    for (const v of this.towerViews.values()) {
      if (!this.inView(v.t.x, v.t.z, 120)) continue;
      const s = 0.5 + 0.5 * (1 - Math.pow(1 - v.built, 3));
      let lv = 0; for (const k in v.t.levels) lv += v.t.levels[k]; const evo = v.t.evo || 0;
      // gold levels make a tower a little bigger; evolution points a little more, and it glows
      const grow = 1 + Math.min(0.18, lv * 0.006) + (evo ? Math.min(0.22, 0.05 + evo * 0.008) : 0);
      const tm = v.tm || (v.tm = mat4.create());
      mat4.compose(tm, v.t.x, this.gy(v.t.x, v.t.z), v.t.z, 0, 0, 0, grow, s * grow, grow);
      const eg = evo ? Math.min(0.3, 0.06 + evo * 0.012) : 0;
      const ef = v.flash > 0 ? [0.5, 0.2, 0.2] : eg ? (v.evoTint || (v.evoTint = hexToRgb(v.t.def.color || '#ffd36b').map((c) => c * eg))) : null;
      if (v.kit.base) statics.push({ geo: v.kit.base, m: tm, flash: ef }); if (!v.t.def.hidden) statics.push({ geo: this.ownMark(v.t), m: tm, flash: null });
      if (v.turret && !this.topless(v)) {
        const tur = v.turret.root.children[0];
        if (tur && v.t.def.kick) { const b = v.pos0 || (v.pos0 = tur.pos.slice()), q = this.time - (v.threw ?? -99), k = q < 0.5 ? v.t.def.kick * Math.min(1, q * 25) * (1 - q / 0.5) ** 2 : 0; tur.pos[0] = b[0] - Math.cos(v.aim) * k; tur.pos[2] = b[2] - Math.sin(v.aim) * k; } // v80: a ballista kicks back
        if (tur) tur.rot[1] = v.t.def.attack && v.t.def.attack.type !== 'field' ? -v.aim : v.t.def.prestige && v.t.def.attack ? this.time * 0.5 : 0; // (v63: what does not aim turns slowly)
        updateWorld(v.turret.root, tm);
        actors.push({ root: v.turret.root, flash: ef, glow: eg * 1.5 });
        if (v.arm) { // v80: a catapult throws
          const A = v.kit.rest.at0, [q, full] = this.armSwing(v), am = this._am || (this._am = mat4.create()), a2 = this._am2 || (this._am2 = mat4.create()), a3 = this._am3 || (this._am3 = mat4.create()), yaw = tur ? tur.rot[1] : 0;
          mat4.compose(am, A.pos[0], A.pos[1], A.pos[2], 0, yaw, 0, 1, 1, 1); mat4.compose(a2, A.arm[0], A.arm[1], A.arm[2], 0, 0, A.rot + q, 1, 1, 1); mat4.multiply(a3, am, a2); mat4.multiply(am, tm, a3); updateWorld(v.arm.root, am); actors.push({ root: v.arm.root, flash: ef, glow: eg * 1.5 }); if (full && v.load) { updateWorld(v.load.root, am); actors.push({ root: v.load.root, flash: ef, glow: eg * 1.5 }); }
        }
      }
    }
    for (const P of w.players.values()) {
      const hv = this.heroViewFor(P), h = P.hero;
      if (P.pid !== w.me && !this.inView(h.x, h.z, 120)) continue;
      if (hv.lookAt && this.photo && !h.dead) { const act = hv.act, mv = hv.move; hv.act = null; hv.move = 0; this.poseActor(hv, h.x, h.z, Math.PI / 2 - this.photo.yaw, hv.grow || 1); hv.act = act; hv.move = mv; } // (v57: she stops and looks at the camera)
      else this.poseActor(hv, h.x, h.z, hv.face, hv.grow || 1); if (!h.dead) this.heldSparks(hv.model, dt);
      if (hv.gone > this.time && this.time > hv.goneFrom) continue; // v78: gone in holy light
      actors.push({ root: hv.model.root, flash: hv.flash > 0 ? [0.6, 0.1, 0.1] : h.invuln > 0 && !this.photo && !h.dead && !(hv.act && hv.act.anim.id === 'cross_plant') && Math.floor(this.time * 12) % 2 ? [0.25, 0.25, 0.3] : this.qiGlow(hv) });
    }
    for (const v of this.folk || []) if (this.inView(v.x, v.z, 120)) { this.poseActor(v, v.x, v.z, v.face, v.scale); actors.push({ root: v.model.root, flash: null }); }
    for (const p of this.pets || []) if (this.inView(p.x, p.z, 60)) { this.posePet(p, m); actors.push({ root: p.model.root, flash: null }); } // v38: cats, dogs, hens, ducks
    const h = w.hero;
    this.frameNo = (this.frameNo || 0) + 1; this.crowded = this.seen > CROWD; this.seen = 0;
    for (const v of this.enemyViews.values()) {
      if (v.gone || !this.inView(v.x, v.z, 120)) continue;
      this.seen++;
      const lift = (v.fly ? v.fly.height + Math.sin(this.time * 2.1 + v.id) * v.fly.bob : v.lifted || 0) - (v.sunk || 0) - (w.region.climb ? this.climbing(v.x, v.z) : 0);
      this.poseMonster(v, lift);
      const ghost = v.ghost === undefined ? (v.ghost = (v.e.def.traits || []).includes('ethereal')) : v.ghost; // ethereal monsters are drawn see-through, after the solid world
      actors.push({ root: v.model.root, meshes: v.flat ? v.flat.meshes : null, flash: this.tint(v), glow: 0, blob: v.e.r * 1.15 * (v.fly ? 0.7 : 1) * (ghost ? 0.6 : 1), x: v.x, z: v.z, ghost });
    }
    for (const v of this.minionViews.values()) { // minions: tinted in their spell's colour; the effigy is see-through
      if (!this.inView(v.x, v.z, 120)) continue;
      const lift = v.fly ? v.fly.height + Math.sin(this.time * 2.4 + v.id) * v.fly.bob : 0;
      this.poseActor(v, v.x, v.z, v.face, v.scale, lift);
      if (v.m && v.m.down && v.lie > 0.6 && this.gfx.particles > 0) { // ... with stars going round its head
        const W = v.model.root.world, hy = 1.45, hx = W[4] * hy + W[12], hz = W[6] * hy + W[14], top = W[5] * hy + W[13] + 0.35;
        for (let k = 0; k < 4; k++) { const a = this.time * 3.2 + k * 1.571; this.emit(hx + Math.cos(a) * 0.5, top - this.gy(hx, hz) + Math.sin(a * 2) * 0.06, hz + Math.sin(a) * 0.5, 0, 0, 0, 0.08, 0.16, [1, 0.9, 0.35], 0); }
      }
      const fl = v.flash > 0 ? [0.5, 0.1, 0.1] : v.merc ? this.witchGlow(v) : v.col.map((c) => c * 0.12);
      actors.push({ root: v.model.root, flash: fl, glow: v.merc ? 0 : v.decoy ? 0.15 : 0.05, blob: (v.m.r || 0.4) * 1.1, x: v.x, z: v.z, ghost: v.decoy || !!v.fly });
    }
    this.crossActors(actors); this.spellActors(actors); this.prestigeActors(actors); this.foeBigActors(actors); this.cartActors(actors); this.cannonActors(actors); this.krakenActors(actors); this.uniqueActors(actors); this.orbActors(actors); // v49, v62, v63, v70
    for (const v of this.dyingViews || []) {
      const s = v.scale * Math.max(0.001, 1 - v.dying / 0.4);
      this.poseActor(v, v.x, v.z, v.face, s);
      actors.push({ root: v.model.root, flash: [0.4, 0.4, 0.4] });
    }

    if (this.gfx.shadows) {
      r.shadowBegin();
      this.shadowBatching = !!r.inst;
      if (this.shadowBatching) (this.shadowBatch || (this.shadowBatch = new InstanceBatch())).reset();
      for (const ch of this.shadowChunks) if (ch.props) this.shadowDraw(ch.props, null); // props just off screen still throw shadows onto it
      for (const q of this.cavViews) if (q.geo) this.shadowDraw(q.geo, null);
      if (this.cliffShade) this.shadowDraw(this.cliffShade, null); // v47
      for (const q of statics) this.shadowDraw(q.geo, q.m);
      // monsters cast a soft round blob, not a shadow per body part (all the blobs: one instanced draw)
      for (const a of actors) { if (a.blob) { mat4.compose(m, a.x, 0.02 + this.gy(a.x, a.z), a.z, 0, 0, 0, a.blob, 1, a.blob); this.shadowDraw(this.disc, m); } else this.drawTree(a.root, true); }
      for (const q of this.puffs) if (q.t > 0 && q.eat < 0.7) { const k = q.r * (1 - q.eat * 0.6); mat4.compose(m, q.x, q.y, q.z, 0, 0, 0, k, k, k); this.shadowDraw(this.ball, m); }
      this.drawBirds(m); this.drawCritters(m, true); // v23, v38
      if (this.shadowBatching) r.flushShadow(this.shadowBatch);
      this.shadowBatching = false;
      r.shadowEnd();
    }
    if (this.sheers) this.sheers.length = 0;
    // the solid pass: every opaque mesh copy is queued and drawn per geometry (instanced) just before the effects
    this.batching = !!r.inst;
    if (this.batching) (this.batch || (this.batch = new InstanceBatch())).reset();
    for (const q of this.cavViews) if (q.geo) this.solidDraw(q.geo, null, [1, 1, 1], q.flash > 0 ? { flash: [0.5, 0.15, 0.1], glow: 0, alpha: 1 } : null);
    for (const q of statics) this.solidDraw(q.geo, q.m, [1, 1, 1], q.flash ? { flash: q.flash, glow: 0, alpha: 1 } : null);
    if (this.batching && r.comic) { r.cut(!this.photo || this.photo.open); r.flushMain(this.batch); r.cut(false); this.batch.reset(); } // Comic: towers and the campsite open up too
    if (w.heights) this.drawHidden(w);
    for (const a of actors) if (a.ghost) continue; else if (a.meshes) this.drawMonster(a.meshes, a.flash); else this.drawTree(a.root, false, a.flash || a.glow ? { flash: a.flash || [0, 0, 0], glow: a.glow || 0 } : null);
    const ga = this.ghostActors && this.ghostActors !== actors ? this.ghostActors : (this.ghostActors = []); ga.length = 0; for (const a of actors) if (a.ghost) ga.push(a);

    this.drawCritters(m, false);
    // projectiles
    for (const p of w.projs) {
      if (p.model === SHEER_SHOT) continue; // v63: drawn see-through later
      if (p.model) {
        const im = this.model(p.model);
        const ang = p.kind === 'lob' ? Math.atan2(p.ez - p.sz, p.ex - p.sx) : Math.atan2(p.vz, p.vx);
        const s = p.scale || 1, sp = p.spin || [0, 0, 0];
        const y = p.y + (p.bob ? Math.sin(p.t * p.bob.speed) * p.bob.height : 0) - ((this.data.models[p.model] || {}).low || 0);
        mat4.compose(m, p.x, y, p.z, 0, -ang, 0, s, s, s);
        im.root.rot = p.kind === 'lob' ? [p.t * 9, 0, p.t * 7] : [sp[0] * deg * p.t, sp[1] * deg * p.t, sp[2] * deg * p.t];
        updateWorld(im.root, m);
        this.drawTree(im.root, false);
      } else {
        mat4.compose(m, p.x, p.y, p.z, 0, 0, 0, p.size || 0.2, p.size || 0.2, p.size || 0.2);
        this.solidDraw(this.ball, m, hexToRgb(p.color || '#ffffff'), { glow: 1 });
      }
    }
    // arrow rain
    for (const f of this.falls) {
      if (f.t > f.dur || f.t < 0) continue;
      const im = this.model(f.model || 'proj_arrow'), k = f.t / f.dur;
      if (f.up) { const dx = f.tx - f.x, dz = f.tz - f.z; mat4.compose(m, f.x + dx * k, 1.3 + 8 * k + this.gy(f.x, f.z), f.z + dz * k, 0, -Math.atan2(dz, dx), Math.atan2(8, Math.hypot(dx, dz)), 1, 1, 1); } else mat4.compose(m, f.x, 6 * (1 - k) + 0.3 + this.gy(f.x, f.z), f.z, 0, f.x * 7, -Math.PI / 2, 1, 1, 1); // (v54: up: the volley leaves the bow)
      if (f.model === 'proj_fire_arrow' && !f.up && this.dt > 0 && Math.random() < this.dt * 70 * this.gfx.particles) this.emit(f.x, 6 * (1 - k) + 0.7 + this.gy(f.x, f.z), f.z, (Math.random() - 0.5) * 0.6, 1, (Math.random() - 0.5) * 0.6, 0.4, 0.26, Math.random() < 0.5 ? [1, 0.55, 0.12] : [1, 0.8, 0.25], 0); // (v81: burning arrows trail flames)
      updateWorld(im.root, m);
      this.drawTree(im.root, false);
    }
    // treasure caches: a chest that bobs a little, with a light beam (drawn with the effects below)
    for (const q of w.caches || []) {
      if (!this.inView(q.x, q.z, 60)) continue;
      const im = this.model((w.G.caches && w.G.caches.model) || 'cache_chest');
      const y0 = this.gy(q.x, q.z); mat4.compose(m, q.x, y0 + 0.05 + Math.abs(Math.sin(this.time * 2.2 + q.id)) * 0.08, q.z, 0, this.time * 0.6 + q.id, 0, 1, 1, 1);
      updateWorld(im.root, m);
      this.drawTree(im.root, false, q.gem ? { flash: hexToRgb((this.data.materials[q.gem] || {}).color || '#ffffff').map((c) => c * 0.35), glow: 0.4 } : null);
      if (q.gem) { // the gem floats above a shining cache
        const mat = this.data.materials[q.gem] || {};
        mat4.compose(m, q.x, y0 + 1.7 + Math.sin(this.time * 3 + q.id) * 0.15, q.z, 0, this.time * 2, 0, 0.32, 0.42, 0.32);
        this.solidDraw(mat.shape === 'ico' ? this.ico : this.octa, m, hexToRgb(mat.color || '#ffffff'), { glow: 0.8 });
      }
    }
    // drops: coins, stones, gems
    for (const d of w.drops) {
      if ((d.owner && d.owner !== w.me) || !this.inView(d.x, d.z, 40)) continue; // co-op: only your own loot
      const pop = Math.min(1, d.age / 0.45), y = this.gy(d.x, d.z) + 0.45 + Math.sin(this.time * 3 + d.id) * 0.07 + Math.sin(pop * Math.PI) * 0.7 * (1 - pop);
      if (d.mat === 'gold') {
        const sz = 0.18 + Math.min(0.14, d.amount * 0.01);
        mat4.compose(m, d.x, y, d.z, this.time * 5 + d.id, 0, Math.PI / 2, sz, sz, sz);
        this.solidDraw(this.coin, m, [1, 0.8, 0.2], { glow: 0.45 });
        continue;
      }
      const mat = this.data.materials[d.mat] || {};
      if (mat.model) {
        const im = this.model(mat.model);
        mat4.compose(m, d.x, y + 0.15, d.z, 0, this.time * 2 + d.id, 0, 1, 1, 1);
        updateWorld(im.root, m);
        this.drawTree(im.root, false);
      } else {
        mat4.compose(m, d.x, y + 0.2, d.z, 0, this.time * 2.2 + d.id, 0, 0.22, 0.3, 0.22);
        this.solidDraw(mat.shape === 'ico' ? this.ico : this.octa, m, hexToRgb(mat.color || '#ffffff'), { glow: 0.65 });
      }
    }

    if (this.batching) r.flushMain(this.batch);
    this.batching = false;

    this.drawSea(m); // v75
    if (r.comic) r.drawPuffs(this.puffs, this.lights.on ? this.dimAt || (this.dimAt = (x, z) => this.lights.at(x, z)) : null);

    // transparent effects
    r.effectsBegin();
    { let n = 0; for (const q of this.swirls || []) if (!q.gate.gone && this.inView(q.x, q.z, 160)) { q.p += ((q.gate.active ? 1 : 0) - q.p) * 0.06; q.t = (q.t || 0) + dt * (1 + q.p * 1.4); r.drawSwirl(q.S, q.m, q.t, q.p); n++; } if (n) r.useMain(); }
    r.lift(true); // v47
    // gates that will spawn (or are spawning) glow
    for (const g of w.gates) {
      if (!g.active) continue;
      const pulse = 0.35 + 0.25 * Math.sin(this.time * 5);
      mat4.compose(m, g.x - g.dir[0] * w.tile * 0.5, 0.05, g.z - g.dir[1] * w.tile * 0.5, 0, 0, 0, 1.8, 1, 1.8);
      r.draw(this.disc, m, w.waveState.phase === 'break' ? [1, 0.55, 0.2] : [1, 0.25, 0.2], { glow: 1, alpha: pulse });
      if (Math.random() < 0.3) this.emit(g.x - g.dir[0] * w.tile * 0.5 + (Math.random() - 0.5) * 2, 0.2, g.z - g.dir[1] * w.tile * 0.5 + (Math.random() - 0.5) * 2, 0, 1.5, 0, 0.8, 0.14, [1, 0.5, 0.3], 0);
    }
    // treasure caches glow and send up sparkles so they can be spotted from afar
    for (const q of w.caches || []) {
      if (!this.inView(q.x, q.z, 80)) continue;
      mat4.compose(m, q.x, 0.04, q.z, 0, 0, 0, 1.5, 1, 1.5);
      const gc = q.gem ? hexToRgb((this.data.materials[q.gem] || {}).color || '#ffffff') : [1, 0.8, 0.3];
      r.draw(this.disc, m, gc, { glow: 1, alpha: (q.gem ? 0.5 : 0.3) + 0.15 * Math.sin(this.time * 4 + q.id) });
      if (Math.random() < (q.gem ? 0.9 : 0.35)) this.emit(q.x + (Math.random() - 0.5) * (q.gem ? 1.4 : 0.8), 0.9, q.z + (Math.random() - 0.5) * (q.gem ? 1.4 : 0.8), 0, q.gem ? 3 : 2.2, 0, 1.1, q.gem ? 0.16 : 0.12, q.gem ? gc : [1, 0.85, 0.4], 0);
    }
    // the tile grid while building
    if (this.building || this.select || (this.gfx.showGrid && this.hover)) this.drawGrid(m);
    if (!this.fx.on) for (const s of this.sectors) { // full effects draw slashes instead
      const key = Math.round(s.arc * 100);
      let g = this.sectorGeos.get(key);
      if (!g) { g = r.createGeometry(G.sector(s.arc, Math.max(6, Math.round(s.arc * 6)), 0.25)); this.sectorGeos.set(key, g); }
      const k = s.t / s.dur;
      mat4.compose(m, s.x, 0.18, s.z, 0, -s.face, 0, s.range, 1, s.range);
      r.draw(g, m, s.color, { glow: 1, alpha: 0.5 * (1 - k) });
    }
    this.drawGuards(m); this.drawWind(m); this.drawSpins(m); this.drawGusts(m);
    for (const q of this.teles) { // boss slam warning: a red disc that fills in
      const k = q.t / q.dur;
      mat4.compose(m, q.x, 0.16, q.z, 0, 0, 0, q.r, 1, q.r);
      r.draw(this.thinRing, m, [1, 0.25, 0.15], { glow: 1, alpha: 0.7, solidBlend: true });
      mat4.compose(m, q.x, 0.15, q.z, 0, 0, 0, q.r * k, 1, q.r * k);
      r.draw(this.disc, m, [1, 0.25, 0.15], { glow: 1, alpha: 0.25 + 0.2 * k });
    }
    for (const g of w.grounds) { // burning ground / poison cloud / freezing field
      const k = g.t / g.dur, fade = Math.min(1, g.t * 4) * (1 - k * k), col = GROUNDS[g.kind] ? GROUNDS[g.kind][0] : g.kind === 'poison' ? [0.4, 1, 0.35] : g.kind === 'frost' ? [0.6, 0.85, 1] : g.kind === 'quake' ? [0.72, 0.5, 0.26] : [1, 0.45, 0.1];
      mat4.compose(m, g.x, 0.1, g.z, 0, 0, 0, g.r, 1, g.r);
      r.draw(this.disc, m, col, { glow: 1, alpha: 0.22 * fade });
    }
    for (const z of this.zaps) {
      if (z.t < 0) continue; const k = z.t / z.dur, a = (1 - k) * (k < 0.5 || Math.floor(z.t * 40) % 2 ? 1 : 0.4);
      for (const [ax, ay, az, bx, by, bz] of z.segs) {
        const dx = bx - ax, dy = by - ay, dz = bz - az, hl = Math.hypot(dx, dz), len = Math.hypot(hl, dy);
        mat4.compose(m, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 0, -Math.atan2(dz, dx), Math.atan2(dy, hl), len, 0.07 * (z.w || 1), 0.07 * (z.w || 1));
        r.draw(this.cube, m, z.color, { glow: 1, alpha: 0.9 * a });
        mat4.compose(m, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 0, -Math.atan2(dz, dx), Math.atan2(dy, hl), len, 0.2 * (z.w || 1), 0.2 * (z.w || 1));
        r.draw(this.cube, m, z.color, { glow: 1, alpha: 0.25 * a });
      }
    }
    for (const l of this.lines) {
      const k = l.t / l.dur, len = l.len * Math.min(1, k * 3);
      mat4.compose(m, l.x + Math.cos(l.face) * len / 2, 0.17, l.z + Math.sin(l.face) * len / 2, 0, -l.face, 0, len, 0.02, l.w);
      r.draw(this.cube, m, l.color, { glow: 1, alpha: 0.45 * (1 - k) });
    }
    for (const q of this.rings) {
      if (q.t < 0) continue;
      const k = q.t / q.dur, e = 1 - (1 - k) * (1 - k), rad = lerp(q.r0, q.r1, e);
      mat4.compose(m, q.x, 0.2, q.z, 0, 0, 0, rad, 1, rad);
      r.draw(this.ring, m, q.color, { glow: 1, alpha: q.a * (1 - k), solidBlend: !!q.solid });
    }
    // song of valor: a golden ring around every tower
    if (w.buff) for (const t of w.towers.values()) { mat4.compose(m, t.x, 0.15, t.z, 0, 0, 0, 1.1, 1, 1.1); r.draw(this.thinRing, m, hexToRgb(w.buff.color || '#ffd36b'), { glow: 1, alpha: 0.4 + 0.2 * Math.sin(this.time * 6) }); }
    // v37: towers in Overdrive: two rings turning against each other and sparks; a pale blue one while the armour holds
    if (this.odT.size) for (const [id, q] of this.odT) {
      const t = w.towers.get(id); if (!t || w.t >= q.until) { this.odT.delete(id); continue; }
      if (!this.inView(t.x, t.z, 80)) continue;
      const left = q.until - w.t, on = left < 1.5 ? 0.45 + 0.55 * Math.abs(Math.sin(left * 7)) : 1, k = q.jury ? 0.5 : 1;
      for (let i = 0; i < (q.jury ? 1 : 2); i++) { const rr = 1.12 + i * 0.16 + 0.05 * Math.sin(this.time * 9 + i * 2); mat4.compose(m, t.x, 0.17 + i * 0.03, t.z, 0, this.time * (i ? -3 : 3.6), 0, rr, 1, rr); r.draw(this.thinRing, m, i ? [1, 0.95, 0.78] : q.col, { glow: 1, alpha: 0.8 * on * k }); }
      if (w.t < q.guard) { mat4.compose(m, t.x, 0.9, t.z, 0, -this.time * 2, 0, 0.98, 1, 0.98); r.draw(this.thinRing, m, [0.62, 0.82, 1], { glow: 1, alpha: 0.6 }); }
      if (dt > 0 && this.gfx.particles > 0 && Math.random() < dt * 9 * k) { const a = Math.random() * TAU; this.emit(t.x + Math.cos(a) * 0.8, 0.4 + Math.random() * 2, t.z + Math.sin(a) * 0.8, Math.cos(a) * 0.5, 1.6, Math.sin(a) * 0.5, 0.45, 0.13, q.col, -1); }
    }
    // elite monsters: a golden ring underfoot; marked ones (Hunter's Mark): a red one
    for (const v of this.enemyViews.values()) {
      if (v.gone) continue;
      if (v.e.elite || v.e.boss) { mat4.compose(m, v.x, 0.12, v.z, 0, 0, 0, v.e.r * 1.6, 1, v.e.r * 1.6); r.draw(this.thinRing, m, v.e.boss ? [1, 0.3, 0.2] : [1, 0.82, 0.3], { glow: 1, alpha: 0.6 }); }
      if (v.e.ench) { const rr = v.e.r * 1.9 + 0.08 * Math.sin(this.time * 5 + v.id); mat4.compose(m, v.x, 0.13, v.z, 0, this.time * 1.5, 0, rr, 1, rr); r.draw(this.thinRing, m, v.enchCol || [1, 1, 1], { glow: 1, alpha: 0.85 }); mat4.compose(m, v.x, 0.11, v.z, 0, 0, 0, v.e.r * 1.5, 1, v.e.r * 1.5); r.draw(this.disc, m, v.enchCol || [1, 1, 1], { glow: 1, alpha: 0.18 }); }
      if (w.t < (v.e.markUntil || 0)) { const rr = v.e.r * 1.25 + 0.1 * Math.sin(this.time * 8); mat4.compose(m, v.x, 0.14, v.z, 0, 0, 0, rr, 1, rr); r.draw(this.thinRing, m, [1, 0.2, 0.15], { glow: 1, alpha: 0.75 }); }
    }
    // evolved towers: a glowing ring at the foot, brighter with more points
    for (const v of this.towerViews.values()) {
      const evo = v.t.evo || 0;
      if (!evo || !this.inView(v.t.x, v.t.z, 80)) continue;
      const rr = 1.05 + Math.min(0.3, evo * 0.012);
      mat4.compose(m, v.t.x, 0.1, v.t.z, 0, this.time * 0.6, 0, rr, 1, rr);
      r.draw(this.thinRing, m, v.evoCol || hexToRgb(v.t.def.color || '#ffd36b'), { glow: 1, alpha: Math.min(0.8, 0.3 + evo * 0.02) * (0.75 + 0.25 * Math.sin(this.time * 3 + v.t.id)) });
    }
    // ethereal monsters: see-through, a faint glow of their own
    r.lift(false);
    for (const a of this.ghostActors || []) this.drawTree(a.root, false, { flash: a.flash || [0.05, 0.08, 0.12], glow: 0.35, alpha: 0.42, solid: true });
    this.drawWitchFx(m); this.drawSpellFx(m); this.drawPrestigeFx(m); this.drawFoeBig(m); this.drawCannons(m); this.drawKraken(m); this.drawUniques(m); // v60: the BattleWitch's shields, spear, ice and silk; v62
    for (const q of this.sheers || []) r.draw(q.m.geo, q.w, q.m.color, { flash: q.flash, glow: Math.max(q.m.glow, q.glow || 0), alpha: q.m.alpha, solidBlend: true, bend: q.bend }); // scarves and veils
    r.lift(true);
    // selection: tile + range
    this.drawSelection(m);
    if (this.hover && this.hover.ghost && this.hover.ok) { // the tower that a click would build, see-through
      const k = this.towerKit(this.data.towers[this.hover.ghost].model);
      mat4.compose(m, w.tx(this.hover.i), 0, w.tx(this.hover.j), 0, 0, 0, 1, 1, 1);
      if (k.base) r.draw(k.base, m, [0.7, 1, 0.75], { glow: 0.5, alpha: 0.35, solidBlend: true });
    }
    // direction arrows towards the active gates while the next wave is coming
    if (w.waveState.phase === 'break') {
      const pulse = 0.5 + 0.3 * Math.sin(this.time * 5);
      for (const g of w.gates) {
        if (!g.active) continue;
        const a = Math.atan2(g.z - h.z, g.x - h.x);
        mat4.compose(m, h.x + Math.cos(a) * 1.6, 0.2, h.z + Math.sin(a) * 1.6, 0, -a, 0, 1.1, 1, 1.1);
        r.draw(this.arrowGeo, m, [1, 0.45, 0.2], { glow: 0.6, alpha: pulse });
      }
    }
    r.lift(false);
    this.drawStorm(m); // v75
    r.effectsEnd();
    this.fx.draw();

    // point sprites
    const P = this.parts, buf = this.pbuf;
    let n = 0;
    const put = (x, y, z, cr, cg, cb, a, s) => { const o = n * 8; buf[o] = x; buf[o + 1] = y; buf[o + 2] = z; buf[o + 3] = cr; buf[o + 4] = cg; buf[o + 5] = cb; buf[o + 6] = a; buf[o + 7] = s; n++; };
    for (let i = 0; i < P.n; i++) { const t = P.life[i] / P.max[i]; put(P.px[i], P.py[i], P.pz[i], P.col[i * 3], P.col[i * 3 + 1], P.col[i * 3 + 2], t * 0.95, P.size[i] * (0.5 + 0.5 * t) * 2.2); }
    for (const p of w.projs) { if (n >= MAX_PARTICLES + 390) break; if (this.fx.on && /arrow/.test(p.model || '')) continue; /* the air lines replace the glow */ const c = hexToRgb(p.color || '#ffffff'); put(p.x, p.y, p.z, c[0], c[1], c[2], 0.8, p.model ? 0.5 : 1.2); }
    for (const d of w.drops) { if (n >= MAX_PARTICLES + 399 || d.mat === 'gold' || (d.owner && d.owner !== w.me)) continue; const mm = this.data.materials[d.mat]; const c = hexToRgb((mm && mm.color) || '#ffffff'); put(d.x, 0.7 + this.gy(d.x, d.z), d.z, c[0], c[1], c[2], 0.5 + 0.3 * Math.sin(this.time * 6 + d.id), 1.1); }
    r.drawPoints(buf, n);
    if (r.comic) r.comicEnd();
  }

  drawGrid(m) {
    const w = this.world, r = this.r, T = w.tile, h = w.hero;
    // building: a faint blue area around the hero shows where towers can go (game.json towers.buildRange)
    if (this.building && h && !h.dead && w.buildRange) {
      const BR = w.buildRange();
      mat4.compose(m, h.x, 0.035, h.z, 0, 0, 0, BR, 1, BR);
      r.draw(this.disc, m, [0.35, 0.6, 1], { glow: 1, alpha: 0.07 });
      mat4.compose(m, h.x, 0.045, h.z, 0, 0, 0, BR, 1, BR);
      r.draw(this.thinRing, m, [0.45, 0.7, 1], { glow: 1, alpha: 0.18, solidBlend: true });
      const ci = w.tileOf(h.x), cj = w.tileOf(h.z), R = Math.ceil(BR / T) + 1;
      for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) {
        if (!w.inGrid(i, j) || Math.hypot(w.tx(i) - h.x, w.tx(j) - h.z) > BR + T * 0.5) continue;
        const ok = w.cellAt(i, j) === 0;
        mat4.compose(m, w.tx(i), 0.05, w.tx(j), 0, 0, 0, T * 0.92, 0.01, T * 0.92);
        r.draw(this.cube, m, ok ? [0.5, 0.75, 1] : [1, 0.4, 0.3], { glow: 1, alpha: ok ? 0.07 : 0.05 });
      }
      return;
    }
    const center = this.hover || this.select;
    if (!center) return;
    const R = 4;
    for (let i = center.i - R; i <= center.i + R; i++) for (let j = center.j - R; j <= center.j + R; j++) {
      if (!w.inGrid(i, j)) continue;
      const d = Math.hypot(i - center.i, j - center.j);
      if (d > R) continue;
      const c = w.cellAt(i, j);
      const ok = c === 0;
      mat4.compose(m, w.tx(i), 0.05, w.tx(j), 0, 0, 0, T * 0.92, 0.01, T * 0.92);
      r.draw(this.cube, m, ok ? [0.6, 0.85, 1] : [1, 0.4, 0.3], { glow: 1, alpha: (ok ? 0.08 : 0.06) * (1 - d / (R + 1)) });
    }
  }

  /** v48: the ground that a tower on this spot reaches, over hill and dale: farther below it, less far above it, and not what a cliff hides from it. Null: just a circle. */
  reachShape(s, x, z) {
    const w = this.world, H = w.heights, t = s.towerId && w.towers.get(s.towerId), d = t ? t.def : this.data.towers[s.ghost], type = d && d.attack && d.attack.type; if (!type || type === 'heal') return null;
    const key = `${s.i},${s.j},${type},${s.range.toFixed(2)}`, old = this.reachMesh; if (old && old.key === key) return old.shape;
    if (old && old.shape) { this.r.freeGeometry(old.shape.line); this.r.freeGeometry(old.shape.area); }
    const kind = type === 'nova' ? null : type === 'lob' ? 'high' : 'straight', far = s.range * (kind ? w.carryMost() : 1), A = 80, step = 0.5, R = Math.ceil(far / step), y0 = H.y(x, z), ok = new Uint8Array(A * R); let flat = true;
    for (let a = 0; a < A; a++) for (let k = 0, c = Math.cos(a / A * TAU), q = Math.sin(a / A * TAU); k < R; k++) {
      const u = (k + 0.5) * step, px = x + c * u, pz = z + q * u, y = H.y(px, pz); if (y !== y0) flat = false; if (Math.abs(px) > w.half || Math.abs(pz) > w.half || u > s.range * (kind ? w.carry(x, z, px, pz, kind) : 1)) continue;
      if (type === 'lob' || (type === 'nova' ? w.sameLevel(x, z, px, pz) : y === y0 || w.lineOver(x, z, px, pz, 2.4))) ok[a * R + k] = 1;
    }
    let shape = null; if (!flat) {
      const area = [], line = [], at = (a, u) => [Math.cos(a / A * TAU) * u, 0, Math.sin(a / A * TAU) * u], quad = (L, p, q, r, s2) => L.push(...p, ...q, ...r, ...p, ...r, ...s2), on = (a, k) => k >= 0 && k < R && ok[((a + A) % A) * R + k], lvl = (p) => H.y(x + p[0], z + p[2]), b = 0.09;
      for (let a = 0; a < A; a++) for (let k = 0; k < R; k++) {
        if (!on(a, k)) continue; const e = k === R - 1 || !on(a, k + 1), u0 = k * step, u1 = (k + 1) * step, a0 = a - 0.5, a1 = a + 0.5, P = [at(a0, u0), at(a0, u1), at(a1, u1), at(a1, u0)], y = P.map(lvl); if (Math.max(...y) - Math.min(...y) > 1.6) continue; // (not down the face of a cliff)
        quad(area, ...P); if (e) quad(line, at(a0, u1 - 2 * b), at(a0, u1), at(a1, u1), at(a1, u1 - 2 * b)); if (k && !on(a, k - 1)) quad(line, at(a0, u0), at(a0, u0 + 2 * b), at(a1, u0 + 2 * b), at(a1, u0));
        if (!on(a - 1, k)) { const g = b * 2 / Math.max(0.4, u0) / TAU * A; quad(line, at(a0, u0), at(a0, u1), at(a0 + g, u1), at(a0 + g, u0)); } if (!on(a + 1, k)) { const g = b * 2 / Math.max(0.4, u0) / TAU * A; quad(line, at(a1 - g, u0), at(a1 - g, u1), at(a1, u1), at(a1, u0)); }
      }
      const geo = (L) => { const pos = new Float32Array(L), nrm = new Float32Array(L.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1; return this.r.createGeometry({ pos, nrm, count: L.length / 3, min: [-far, 0, -far], max: [far, 0, far] }); };
      if (area.length && line.length) shape = { area: geo(area), line: geo(line) };
    }
    this.reachMesh = { key, shape }; return shape;
  }
  drawSelection(m) {
    const w = this.world, r = this.r, s = this.select || this.hover;
    if (!s) return;
    const T = w.tile, x = w.tx(s.i), z = w.tx(s.j);
    const pulse = 0.55 + 0.2 * Math.sin(this.time * 6);
    const col = s.tower ? [1, 0.9, 0.4] : s.ok ? [0.5, 1, 0.6] : [1, 0.4, 0.3];
    mat4.compose(m, x, 0.06, z, 0, 0, 0, T * 0.96, 0.02, T * 0.96);
    r.draw(this.cube, m, col, { glow: 1, alpha: (this.select ? 0.28 : 0.16) * pulse });
    if (s.range && w.night) { // v35: the inner ring: how far it sees in the dark; the outer one: monsters in the light
      mat4.compose(m, x, 0.14, z, 0, 0, 0, s.range * w.nightRange, 1, s.range * w.nightRange);
      r.draw(this.thinRing, m, [0.62, 0.72, 1], { glow: 1, alpha: 0.75, solidBlend: true });
    }
    if (s.range) {
      const own = w.heights && this.reachShape(s, x, z), size = own ? 1 : s.range; // v48: on a map with high ground: what it really reaches
      mat4.compose(m, x, 0.14, z, 0, 0, 0, size, 1, size);
      r.draw(own ? own.line : this.thinRing, m, col, { glow: 1, alpha: 0.6, solidBlend: true });
      mat4.compose(m, x, 0.13, z, 0, 0, 0, size, 1, size);
      r.draw(own ? own.area : this.disc, m, col, { glow: 1, alpha: own ? 0.13 : 0.07 });
      if (s.dead) { // v41: the dead zone of a tower that throws high
        mat4.compose(m, x, 0.16, z, 0, 0, 0, s.dead, 1, s.dead); r.draw(this.thinRing, m, [1, 0.35, 0.25], { glow: 1, alpha: 0.85, solidBlend: true });
        mat4.compose(m, x, 0.15, z, 0, 0, 0, s.dead, 1, s.dead); r.draw(this.disc, m, [1, 0.3, 0.2], { glow: 1, alpha: 0.16 });
      }
    }
  }

  /* ------------------------------------------------------------ overlay */

  bar(ctx, x, y, wd, hg, frac, color, back = 'rgba(10,12,18,0.75)') {
    ctx.fillStyle = back; ctx.fillRect(x - 1, y - 1, wd + 2, hg + 2);
    ctx.fillStyle = color; ctx.fillRect(x, y, Math.max(0, wd * clamp(frac, 0, 1)), hg);
  }

  /** Level up: green chevrons that rise quickly past the hero and are gone. */
  drawChevrons(ctx) {
    const r = this.r;
    for (const q of this.chevrons) {
      const px = this.prj(q.x, 1, q.z), up = this.prj(q.x, 2, q.z), m = r.cssH / (2 * r.zoom); // m: pixels in a metre across the view
      if (px[0] < -80 || px[0] > r.cssW + 80) continue;
      const rise = px[1] - up[1], foot = px[1] + rise * 0.8;
      for (let i = 0; i < CHEV.n; i++) {
        const k = (q.t - i * CHEV.gap) / CHEV.dur; if (k <= 0 || k >= 1) continue;
        const y = foot - rise * CHEV.rise * (1 - (1 - k) * (1 - k)), w = CHEV.width * m * (0.75 + 0.25 * Math.min(1, k * 5)) * (1 - i * 0.1), h = w * 0.62, t = w * 0.42, x = px[0];
        ctx.globalAlpha = Math.min(1, k * 8) * Math.min(1, (1 - k) * 2.4);
        ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + t); ctx.lineTo(x, y - h + t); ctx.lineTo(x - w, y + t); ctx.lineTo(x - w, y); ctx.closePath();
        const g = ctx.createLinearGradient(0, y - h, 0, y + t); g.addColorStop(0, '#e6ffc4'); g.addColorStop(0.45, '#7df075'); g.addColorStop(1, '#2fb866');
        ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, m * 0.09); ctx.strokeStyle = 'rgba(12, 58, 34, 0.9)'; ctx.stroke(); ctx.fillStyle = g; ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawOverlay() {
    const ctx = this.ctx, r = this.r, w = this.world, h = w.hero;
    ctx.clearRect(0, 0, r.cssW, r.cssH);
    if (this.menu || this.photo || this.mapCam) return; // the menus (and a photo) show the map without bars and numbers
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const font = (px, wt = 700) => `${wt} ${px}px ${this.signs || ''}system-ui, "Segoe UI", sans-serif`;
    // monsters
    for (const v of this.enemyViews.values()) {
      const e = v.e; if (v.gone) continue;
      if (e.hp >= e.maxHp && !e.elite && !e.ench && !e.def.portal) continue;
      if (this.gfx.healthBars === false && !e.elite && !e.ench && !e.def.portal) continue;
      const hgt = (v.model.height || 1.6) * v.scale + 0.3 + (v.fly ? v.fly.height : 0);
      const [sx, sy] = this.prj(v.x, hgt, v.z);
      if (sx < -50 || sx > r.cssW + 50 || sy < -50 || sy > r.cssH + 50) continue;
      if ((e.boss && !e.extra) || (!e.def.portal && this.outOfSight(v))) continue; // (v64: the boss of a Challenger's Stone has a small bar like the others)
      if (e.def.gate === 'main' && w.mainSealed()) { ctx.font = font(12); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,16,0.9)'; const s = $t('🔒 Main gate: after wave {0}', (w.region.cart || {}).mainFrom ?? 5); ctx.strokeText(s, sx, sy - 6); ctx.fillStyle = '#ffd9b8'; ctx.fillText(s, sx, sy - 6); continue; }
      if (e.def.portal) { this.bar(ctx, sx - 42, sy - 6, 84, 7, e.hp / e.maxHp, e.def.fixture ? '#ff7a3a' : '#a77bff'); ctx.font = font(12); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,16,0.9)'; ctx.strokeText(e.def.name, sx, sy - 11); ctx.fillStyle = e.def.fixture ? '#ffd9b8' : '#e2d2ff'; ctx.fillText(e.def.name, sx, sy - 11); continue; }
      const bw = 26 + v.scale * 10;
      this.bar(ctx, sx - bw / 2, sy - 5, bw, 4, e.hp / e.maxHp, e.ench ? ((this.data.game.damageColors || {})[e.ench] || '#ffffff') : e.elite ? '#ffcf4d' : '#e5484d');
    }
    // bosses: a big bar at the top
    let by = (w.cannons && w.cannons.length) || (w.spires && w.spires.length) ? 100 : 82; // (v74: one line more in the box above)
    for (const v of this.enemyViews.values()) {
      if (!v.e.boss || v.e.extra) continue;
      const bw = Math.min(460, r.cssW * 0.5), x = (r.cssW - bw) / 2;
      this.bar(ctx, x, by, bw, 10, v.e.hp / v.e.maxHp, '#c0392b');
      ctx.font = font(13); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,16,0.9)';
      ctx.strokeText(v.e.def.name, r.cssW / 2, by - 4); ctx.fillStyle = '#ffd0b0'; ctx.fillText(v.e.def.name, r.cssW / 2, by - 4);
      by += 30;
    }
    // towers: health when hurt, level stars
    for (const v of this.towerViews.values()) {
      const t = v.t;
      const [sx, sy] = this.prj(t.x, 3.2, t.z);
      if (sx < -40 || sx > r.cssW + 40 || sy < -40 || sy > r.cssH + 40) continue;
      if (t.hp < t.maxHp) this.bar(ctx, sx - 18, sy - 4, 36, 4, t.hp / t.maxHp, '#7fd36b');
      // energy-stone upgrades: a Roman numeral over the tower while your hero is close enough to build
      const sp = Object.values(t.specials).reduce((a, b) => a + b, 0);
      if (sp > 0 && h && !h.dead && w.buildRange && Math.hypot(t.x - h.x, t.z - h.z) <= w.buildRange() + 2) {
        const txt = roman(sp), [rx, ry] = this.prj(t.x, 2.75 + Math.sin(this.time * 2 + t.id) * 0.04, t.z);
        ctx.save(); ctx.globalAlpha = 0.6;
        ctx.font = `700 ${sp >= 10 ? 10 : 12}px Georgia, serif`; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(8,10,16,0.8)';
        ctx.strokeText(txt, rx, ry); ctx.fillStyle = '#ffe3a1'; ctx.fillText(txt, rx, ry); ctx.restore();
      }
    }
    this.drawChevrons(ctx); this.cannonBars(ctx, font); this.krakenBars(ctx);
    // cavern (none in the village: its bar used to float over the empty square)
    if (!w.village) {
      for (const c of w.cart && w.cart.gone ? [] : w.caverns) { const [sx, sy] = this.prj(c.x, w.caverns.length > 1 ? 5.4 : 3.6, c.z); this.bar(ctx, sx - 40, sy - 6, 80, 6, c.hp / c.maxHp, c.hp / c.maxHp < 0.3 ? '#ff5a4a' : '#ffb347'); if (w.caverns.length > 1) { ctx.font = font(12); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,16,0.9)'; ctx.strokeText(c.name, sx, sy - 11); ctx.fillStyle = '#ffe3a1'; ctx.fillText(c.name, sx, sy - 11); } }
    }
    // heroes: health, and the names of the other players
    for (const P of w.players.values()) {
      const h = P.hero, hv = this.heroViews.get(P.pid), me = P.pid === w.me;
      const [sx, sy] = this.prj(h.x, h.dead ? 0.9 : ((hv && hv.model.height) || 1.8) * ((hv && hv.grow) || 1) + 0.45, h.z);
      if (sx < -60 || sx > r.cssW + 60 || sy < -60 || sy > r.cssH + 60) continue;
      if (!h.dead) this.bar(ctx, sx - 26, sy - 6, 52, 5, h.hp / h.maxHp, me ? '#4ade80' : '#5fb8ff');
      if (!me) {
        ctx.font = font(12); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,16,0.9)';
        const label = h.dead ? `${P.name} 💀 ${Math.ceil(h.respawn || 0)}s` : P.name;
        ctx.strokeText(label, sx, sy - 10); ctx.fillStyle = '#bfe3ff'; ctx.fillText(label, sx, sy - 10);
      }
    }
    // mercenaries and minions: a health bar when hurt (mercenaries always, with their name)
    for (const v of this.minionViews.values()) {
      const mn = v.m; if (!mn || (!v.merc && mn.hp >= mn.maxHp)) continue;
      const [sx, sy] = this.prj(v.x, (v.model.height || 1.8) * v.scale + 0.35, v.z);
      if (sx < -40 || sx > r.cssW + 40 || sy < -40 || sy > r.cssH + 40) continue;
      this.bar(ctx, sx - 16, sy - 4, 32, 4, mn.hp / mn.maxHp, v.merc ? '#7fd3ff' : '#9be36a');
      if (v.merc && v.name) { ctx.font = font(11); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,16,0.9)'; ctx.strokeText(v.name, sx, sy - 8); ctx.fillStyle = '#cfeaff'; ctx.fillText(v.name, sx, sy - 8); }
    }
    // floating numbers
    for (const f of this.floaters) {
      const k = f.age / f.life, [sx, sy] = this.prj(f.x, f.y, f.z), oy = -k * 34 - Math.sin(Math.min(1, k * 3) * Math.PI) * 6;
      ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      ctx.font = font(f.size); ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(8,10,16,0.9)';
      ctx.strokeText(f.text, sx + f.dx * k, sy + oy); ctx.fillStyle = f.color; ctx.fillText(f.text, sx + f.dx * k, sy + oy);
    }
    ctx.globalAlpha = 1;
    // gates of the next wave: a marker on the edge of the screen when off-screen
    // north (v12): a small N at the edge of the screen, in the direction of the map's north (−z); Settings → Gameplay
    if (this.gfx.northArrow !== false && w.hero && !w.remoteMenu) {
      const h = w.hero, [ax, ay] = this.prj(h.x, 0, h.z), [bx, by2] = this.prj(h.x, 0, h.z - 10);
      const a = Math.atan2(by2 - ay, bx - ax), cx = r.cssW / 2, cy = r.cssH / 2, dx = Math.cos(a), dy = Math.sin(a);
      // on an oval well inside the screen edges, so it never hides under the minimap or the corner buttons
      const ex = cx + dx * (r.cssW / 2 - 90), ey = cy + dy * (r.cssH / 2 - 95);
      ctx.save(); ctx.globalAlpha = 0.85; ctx.translate(ex, ey);
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fillStyle = 'rgba(12,14,22,0.7)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
      ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(13, -5); ctx.lineTo(13, 5); ctx.closePath(); ctx.fillStyle = '#e8eefc'; ctx.fill(); ctx.restore();
      ctx.font = font(13); ctx.fillStyle = '#ff6b5a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', 0, 1);
      ctx.restore(); ctx.textBaseline = 'alphabetic';
    }
    this.flungPointer(ctx); // v64
    if (this.gfx.gateArrows !== false && (w.waveState.phase === 'break' || w.waveState.phase === 'spawning')) {
      for (const g of w.gates) {
        if (!g.active) continue;
        let [sx, sy] = this.prj(g.x, 1, g.z);
        const inside = sx > 30 && sx < r.cssW - 30 && sy > 70 && sy < r.cssH - 30;
        if (inside) { ctx.font = font(18); ctx.fillStyle = '#ff7a4a'; ctx.strokeStyle = 'rgba(8,10,16,0.9)'; ctx.lineWidth = 4; ctx.strokeText('⚠', sx, sy - 30); ctx.fillText('⚠', sx, sy - 30); continue; }
        const cx = r.cssW / 2, cy = r.cssH / 2, dx = sx - cx, dy = sy - cy;
        const kx = (r.cssW / 2 - 34) / Math.abs(dx || 1), ky = (r.cssH / 2 - 48) / Math.abs(dy || 1), kk = Math.min(kx, ky);
        const ex = cx + dx * kk, ey = cy + dy * kk, a = Math.atan2(dy, dx);
        ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
        ctx.fillStyle = 'rgba(255,110,60,0.9)'; ctx.strokeStyle = 'rgba(8,10,16,0.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    if (this.hurt > 0) {
      const a = (this.hurt / 0.45) * 0.3;
      const g = ctx.createRadialGradient(r.cssW / 2, r.cssH / 2, Math.min(r.cssW, r.cssH) * 0.35, r.cssW / 2, r.cssH / 2, Math.max(r.cssW, r.cssH) * 0.7);
      g.addColorStop(0, 'rgba(200,20,30,0)'); g.addColorStop(1, `rgba(200,20,30,${a})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, r.cssW, r.cssH);
    }
  }
}

Object.assign(Scene.prototype, smokeMethods, skyMethods, critterMethods, holyFxMethods, mercFxMethods, monkFxMethods, witchFxMethods, spellFxMethods, prestigeFxMethods, foeFxMethods, krakenFxMethods, uniqueFxMethods, mapMethods, cartFxMethods, cannonFxMethods, stormMethods, shipViewMethods);
