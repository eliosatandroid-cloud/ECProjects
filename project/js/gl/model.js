// Model spec (data/models/*.json) -> node tree -> draw calls / baked static geometry.
import { mat4, deg, hexToRgb, lerp, clamp } from './math.js';
import { fromPart } from './geometry.js';
import { loadGltf } from './gltf.js';
import { sample } from './anim.js';
import { rigModel, poseRig } from './rig.js';
import { findHangs } from './hang.js';

export class Node {
  constructor(name = '') {
    this.name = name;
    this.pos = [0, 0, 0];
    this.rot = [0, 0, 0];
    this.scl = [1, 1, 1];
    this.base = [0, 0, 0];
    this.mesh = null; // {geo, color, glow, alpha}
    this.children = [];
    this.anim = null;
    this.swing = null;
    this.local = mat4.create();
    this.world = mat4.create();
  }
}

/** A node's own matrix. Same results as mat4.compose, to the last bit; it skips the terms that are always 0 (v22). */
function localOf(node) {
  const b = node.local, p = node.pos, r = node.rot, s = node.scl;
  if (r[0] === 0 && r[1] === 0) { // most parts only swing round one axis, or do not turn at all
    const e = r[2] === 0 ? 1 : Math.cos(r[2]), f = r[2] === 0 ? 0 : Math.sin(r[2]);
    b[0] = e * s[0]; b[1] = f * s[0]; b[2] = 0; b[4] = -f * s[1]; b[5] = e * s[1]; b[6] = 0; b[8] = 0; b[9] = 0; b[10] = s[2];
    b[3] = b[7] = b[11] = 0; b[12] = p[0]; b[13] = p[1]; b[14] = p[2]; b[15] = 1;
  } else mat4.compose(b, p[0], p[1], p[2], r[0], r[1], r[2], s[0], s[1], s[2]);
  const q = node.spin; // v33: hair and cloth that swings (hang.js), on top of its own turn
  if (q) for (let c = 0; c < 12; c += 4) { const x = b[c], y = b[c + 1], z = b[c + 2]; b[c] = q[0] * x + q[3] * y + q[6] * z; b[c + 1] = q[1] * x + q[4] * y + q[7] * z; b[c + 2] = q[2] * x + q[5] * y + q[8] * z; }
}

/** o = a * b for affine matrices (the bottom row is 0 0 0 1). Same results as mat4.multiply, to the last bit (v22). */
function mulAffine(o, a, b) {
  const a0 = a[0], a1 = a[1], a2 = a[2], a4 = a[4], a5 = a[5], a6 = a[6], a8 = a[8], a9 = a[9], a10 = a[10];
  for (let c = 0; c < 12; c += 4) {
    const x = b[c], y = b[c + 1], z = b[c + 2];
    o[c] = a0 * x + a4 * y + a8 * z; o[c + 1] = a1 * x + a5 * y + a9 * z; o[c + 2] = a2 * x + a6 * y + a10 * z; o[c + 3] = 0;
  }
  const x = b[12], y = b[13], z = b[14];
  o[12] = a0 * x + a4 * y + a8 * z + a[12]; o[13] = a1 * x + a5 * y + a9 * z + a[13]; o[14] = a2 * x + a6 * y + a10 * z + a[14]; o[15] = 1;
}

export function updateWorld(node, parent) {
  localOf(node);
  mulAffine(node.world, parent, node.local);
  const ch = node.children;
  for (let i = 0; i < ch.length; i++) updateWorld(ch[i], node.world);
}

/**
 * v22: a built model as flat lists, for models whose parts never change after they are built (monsters):
 * nodes (parents before children, in drawing order), parents (their indexes), moves (does animate() turn it?), meshes.
 */
export function flatten(root) {
  const F = { nodes: [], parents: [], moves: [], meshes: [], ready: false };
  const add = (n, p) => {
    const i = F.nodes.push(n) - 1; F.parents.push(p); F.moves.push(i === 0 || !!n.anim || !!n.isHeld);
    if (n.mesh) F.meshes.push(n);
    for (const c of n.children) add(c, i);
  };
  add(root, -1);
  // all its matrices side by side in memory; each node keeps a window onto its own
  const n = F.nodes.length; F.world = new Float32Array(n * 16); F.local = new Float32Array(n * 16);
  F.nodes.forEach((q, i) => { q.world = F.world.subarray(i * 16, i * 16 + 16); q.local = F.local.subarray(i * 16, i * 16 + 16); });
  return F;
}

/** updateWorld for a flattened model: parts that never turn keep their local matrix. Same results, to the last bit. */
export function updateFlat(F, parent) {
  const { nodes, parents, moves, ready, world: W, local: B } = F;
  for (let i = 0, k = 0; i < nodes.length; i++, k += 16) {
    if (moves[i] || !ready) localOf(nodes[i]);
    const A = i ? W : parent, p = i ? parents[i] * 16 : 0;
    const a0 = A[p], a1 = A[p + 1], a2 = A[p + 2], a4 = A[p + 4], a5 = A[p + 5], a6 = A[p + 6], a8 = A[p + 8], a9 = A[p + 9], a10 = A[p + 10];
    for (let c = k; c < k + 12; c += 4) {
      const x = B[c], y = B[c + 1], z = B[c + 2];
      W[c] = a0 * x + a4 * y + a8 * z; W[c + 1] = a1 * x + a5 * y + a9 * z; W[c + 2] = a2 * x + a6 * y + a10 * z;
    }
    const x = B[k + 12], y = B[k + 13], z = B[k + 14];
    W[k + 12] = a0 * x + a4 * y + a8 * z + A[p + 12]; W[k + 13] = a1 * x + a5 * y + a9 * z + A[p + 13]; W[k + 14] = a2 * x + a6 * y + a10 * z + A[p + 14]; W[k + 15] = 1;
  }
  F.ready = true;
}

function* meshNodes(node) {
  if (node.mesh) yield node;
  for (const c of node.children) yield* meshNodes(c);
}

/** Geometry cache + model factory bound to one renderer. */
/** v18: a part's texture: "texture": "art/textures/x.svg" (or a data: URL), "texScale" repeats per metre (1), "texStrength" 0..1 (1). */
/** v32: a colour that runs into another from the top of a part to its lower end ("fade"; "fadeAt": where it starts and ends, 0..1; "fadeGlow": how much the end shines). */
function fadeOf(p, g) {
  const a = hexToRgb(p.color, [0.8, 0.8, 0.8]), b = hexToRgb(p.fade, a), [t0, t1] = Array.isArray(p.fadeAt) ? p.fadeAt : [0, 1], out = new Float32Array(g.count * 4), tall = g.max[1] - g.min[1] || 1;
  for (let i = 0; i < g.count; i++) {
    let t = clamp(((g.max[1] - g.pos[i * 3 + 1]) / tall - t0) / (t1 - t0 || 1), 0, 1); t = t * t * (3 - 2 * t);
    for (let k = 0; k < 3; k++) out[i * 4 + k] = lerp(a[k], b[k], t);
    out[i * 4 + 3] = t * (p.fadeGlow || 0);
  }
  return out;
}

function texOf(p) {
  if (!p || typeof p.texture !== 'string' || !p.texture) return null;
  const n = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  return { src: p.texture, face: p.wrap === 'face', scale: p.wrap === 'face' ? 1 / n(p.size, 1) : Math.max(0.01, n(p.texScale, 1)), strength: Math.min(1, Math.max(0, n(p.texStrength, 1))) };
}

/** v67: how a weapon or an off-hand item hangs on the back: { pos, rot } in the back's socket. Blades point down to the left, everything with a head
 *  up over the right shoulder, small things lie across the small of the back. Its middle comes to the middle of the back, its flat side against it. */
const SLUNG = { sword: { turn: 236, at: [0.0, -0.03, -0.13] }, dagger: { turn: 262, at: [0.03, -0.15, -0.13] }, claw: { turn: 200, at: [0.02, -0.09, -0.13] }, instrument: { turn: 52, at: [-0.03, -0.05, -0.13] }, torch: { turn: 56, at: [0.02, -0.03, -0.13] }, wand: { turn: 56, at: [0.03, -0.05, -0.13] }, tome: { turn: 22, at: [0, -0.13, -0.13] }, doll: { turn: 22, at: [0, -0.13, -0.13] } };
function backPlace(base, im) {
  const lo = [9, 9, 9], hi = [-9, -9, -9], M = mat4.create(); updateWorld(im.root, M);
  const look = (n) => { const g = n.mesh && n.mesh.geo; if (g && g.min) for (let k = 0; k < 8; k++) { const p = mat4.transform(n.world, k & 1 ? g.max[0] : g.min[0], k & 2 ? g.max[1] : g.min[1], k & 4 ? g.max[2] : g.min[2]); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } } for (const c of n.children) look(c); };
  look(im.root); if (lo[0] > hi[0]) return base.grip;
  const S = SLUNG[base.kind] || { turn: 56, at: [0, 0.01, -0.13] }, yaw = hi[2] - lo[2] < hi[0] - lo[0] ? 90 : 0, thick = Math.min(hi[2] - lo[2], hi[0] - lo[0]), rot = [S.turn, yaw, 0];
  mat4.compose(M, 0, 0, 0, rot[0] * deg, rot[1] * deg, 0, 1, 1, 1); const c = mat4.transform(M, (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
  return { pos: [S.at[0] - Math.max(0, thick / 2 - 0.04) - c[0], S.at[1] - c[1], S.at[2] - c[2]], rot };
}

export class ModelLibrary {
  constructor(renderer) {
    this.r = renderer;
    this.geos = new Map();
    this.gltfs = new Map();
    this.models = {};
    this.assetBase = '';
    this.placeholder = null;
  }

  /** motion = data/motion.json: how heroes stand, breathe and walk (v30). */
  setData(models, assetBase, motion) {
    this.models = models || {}; this.protos = null; if (motion) this.motion = motion;
    this.assetBase = assetBase || '';
  }

  clearCache() {
    this.protos = null;
    for (const g of this.geos.values()) this.r.freeGeometry(g);
    this.geos.clear();
    for (const g of this.gltfs.values()) if (g.geo) this.r.freeGeometry(g.geo);
    this.gltfs.clear();
    if (this.cuts) { for (const g of this.cuts.made) this.r.freeGeometry(g); this.cuts = null; }
    this.placeholder = null;
  }

  geo(part) {
    const spec = fromPart(part);
    if (!spec) return null;
    const tex = texOf(part), key = (tex ? `${spec.key}|${tex.src.length > 80 ? tex.src.length + ':' + tex.src.slice(-60) : tex.src}|${tex.face ? 'face' : ''}${tex.scale}|${tex.strength}` : spec.key) + (part.soft ? '|soft' : '') + (part.fade ? `|${part.color}>${part.fade}|${part.fadeAt || ''}|${part.fadeGlow || 0}` : '');
    let g = this.geos.get(key);
    if (!g) {
      const made = spec.make(); if (part.fade) made.col = fadeOf(part, made);
      if (part.soft) for (let i = 0; i < made.nrm.length; i += 3) { made.nrm[i] = made.nrm[i + 2] = 0; made.nrm[i + 1] = 1; } // v38: grass is lit like the ground it grows from, and gets no ink lines
      g = this.r.createGeometry({ ...made, tex });
      this.geos.set(key, g);
    }
    return g;
  }

  /** v37: a model that is another one holding things: "base": "merc_bard", "hold": [{ "at": "gripL" (a part's name; none: the model itself), "model": "item_lute", "pos", "rot" }], plus "parts" of its own. */
  compose(m) {
    const C = this.composed || (this.composed = new WeakMap()); let q = C.get(m); if (q) return q;
    const b = this.resolve(m.base) || { parts: [] }; q = { ...b, ...m, parts: JSON.parse(JSON.stringify(b.parts || [])).concat(m.parts || []) };
    if (m.recolor) { const C = (c) => (c && m.recolor[String(c).toLowerCase()]) || c, paint = (L) => { for (const p of L || []) { if (p.color) p.color = C(p.color); if (p.fade) p.fade = C(p.fade); paint(p.children); } }; paint(q.parts); q.recolor = null; } // v43: "recolor": { "#old": "#new" } on top of a base
    const find = (L, n) => { for (const p of L || []) { if (p.name === n) return p; const f = find(p.children, n); if (f) return f; } return null; };
    (m.hold || []).forEach((h, i) => { const it = this.resolve(h.model), to = h.at && find(q.parts, h.at), part = { name: `held${i}`, pos: h.pos, rot: h.rot, children: (it && it.parts) || [] }; if (to) (to.children || (to.children = [])).push(part); else q.parts.push(part); });
    C.set(m, q); return q;
  }

  resolve(ref) {
    if (typeof ref === 'string') { const m = this.models[ref] || null; return m && m.base ? this.compose(m) : m; }
    return ref && typeof ref === 'object' ? ref : null;
  }

  /**
   * Build a node tree. opts.tint multiplies colours (1 = none), opts.jitter 0..1 is a per-instance
   * brightness shift used for props, so identical trees do not look cloned.
   */
  build(ref, opts = {}) {
    const spec = this.resolve(ref);
    const root = new Node('root');
    const model = { root, anims: [], sockets: {}, height: 1.8, spec, loading: false, lib: this };
    if (!spec) {
      this.addPlaceholder(root, model);
      return model;
    }
    const recolor = spec.recolor || null;
    const tint = opts.tint || 1;
    const add = (partSpec, parent) => {
      const n = new Node(partSpec.name || ''); n.part = partSpec;
      if (partSpec.pos) n.pos = partSpec.pos.slice(0, 3);
      if (partSpec.rot) n.rot = partSpec.rot.map((d) => d * deg);
      n.base = n.rot.slice();
      if (partSpec.anim) { n.anim = partSpec.anim; model.anims.push(n); }
      if (typeof partSpec.socket === 'string') { model.sockets[partSpec.socket] = n; n.socket = true; }
      if (Array.isArray(partSpec.blockRot)) {
        n.blockRot = partSpec.blockRot.map((d) => d * deg);
        if (!n.anim) { n.anim = 'pose'; model.anims.push(n); }
      }
      if (typeof partSpec.sway === 'number') n.sway = partSpec.sway; // v26: "anim": "sway": how far cloth and hair trail behind when walking
      if (Array.isArray(partSpec.swing)) n.swing = [partSpec.swing[0] * deg, partSpec.swing[1] * deg];
      parent.children.push(n);
      const g = this.geo(partSpec);
      if (g) {
        const m = new Node('mesh');
        if (partSpec.offset) m.pos = partSpec.offset.slice(0, 3);
        if (typeof partSpec.scale === 'number') m.scl = [partSpec.scale, partSpec.scale, partSpec.scale];
        else if (Array.isArray(partSpec.scale)) m.scl = partSpec.scale.slice(0, 3);
        let hex = partSpec.color;
        if (recolor && hex && recolor[hex.toLowerCase()]) hex = recolor[hex.toLowerCase()];
        const c = hexToRgb(hex, [0.8, 0.8, 0.8]).map((v) => clamp(v * tint, 0, 1.5));
        m.mesh = { geo: g, color: partSpec.fade ? [tint, tint, tint] : c, glow: clamp(partSpec.glow || 0, 0, 1), alpha: partSpec.alpha === undefined ? 1 : partSpec.alpha }; if (partSpec.soft) m.mesh.soft = true; if (partSpec.shape) m.mesh.shape = partSpec;
        n.children.push(m);
      }
      if (Array.isArray(partSpec.children)) for (const ch of partSpec.children) add(ch, n);
    };

    if (typeof spec.gltf === 'string') {
      this.addGltf(spec, root, model);
    } else {
      for (const p of spec.parts || []) add(p, root);
      if (opts.rig !== false) rigModel(this, Node, model); // v30: heroes and mercenaries get knees, elbows, a waist and a neck
    }
    if (typeof spec.scale === 'number' && spec.scale !== 1) root.scl = [spec.scale, spec.scale, spec.scale];
    this.measure(model);
    if (spec.merge && this.merge && !(typeof spec.gltf === 'string')) this.mergeParts(model, tint);
    if (model.anims.some((n) => n.anim === 'sway')) model.hangs = findHangs(model, updateWorld); // v33
    return model;
  }

  /**
   * v26: detailed models ("merge": true) have hundreds of small parts. Parts that never move against each other are joined into one mesh
   * per joint, with their colours in the mesh: a few draw calls instead of hundreds. Made once per model and shared. (Not in the editor.)
   */
  mergeParts(model, tint) {
    const all = this.mergedGeo || (this.mergedGeo = new Map()), key = `${model.spec.id}|${tint}`;
    let made = all.get(key); const first = !made; if (first) { made = []; all.set(key, made); }
    let k = 0; const moves = (n) => !!n.anim || !!n.socket, I = mat4.create();
    const joint = (J) => {
      const mk = () => ({ pos: [], nrm: [], col: [] }), solid = mk(), sheers = new Map(), inner = [], faces = []; // sheers: see-through parts ("alpha" below 1), one mesh per opacity
      const walk = (n, M) => {
        if (n.mesh && n.mesh.geo.tex) { const h = new Node('face'); h.pos = [M[12], M[13], M[14]]; h.mesh = n.mesh; faces.push(h); n.mesh = null; } // (v34: a painted head keeps its own mesh and picture; its holders must not be turned)
        if (n.mesh && first) {
          const al = n.mesh.alpha === undefined ? 1 : n.mesh.alpha; if (al < 1 && !sheers.has(al)) sheers.set(al, mk());
          const out = al < 1 ? sheers.get(al) : solid, g = n.mesh.geo, w = M, C = n.mesh.color, a = w[0], b = w[1], c = w[2], d = w[4], e = w[5], f = w[6], q = w[8], h = w[9], i = w[10];
          const N = [e * i - f * h, f * q - d * i, d * h - e * q, c * h - b * i, a * i - c * q, b * q - a * h, b * f - c * e, c * d - a * f, a * e - b * d], s = a * N[0] + b * N[1] + c * N[2] < 0 ? -1 : 1; // (inverse transpose, up to its length)
          for (let v = 0; v < g.count; v++) {
            const x = g.pos[v * 3], y = g.pos[v * 3 + 1], z = g.pos[v * 3 + 2], nx = g.nrm[v * 3], ny = g.nrm[v * 3 + 1], nz = g.nrm[v * 3 + 2];
            out.pos.push(w[0] * x + w[4] * y + w[8] * z + w[12], w[1] * x + w[5] * y + w[9] * z + w[13], w[2] * x + w[6] * y + w[10] * z + w[14]);
            const ox = N[0] * nx + N[3] * ny + N[6] * nz, oy = N[1] * nx + N[4] * ny + N[7] * nz, oz = N[2] * nx + N[5] * ny + N[8] * nz, l = (Math.hypot(ox, oy, oz) || 1) * s;
            out.nrm.push(ox / l, oy / l, oz / l); if (g.col) out.col.push(C[0] * g.col[v * 4], C[1] * g.col[v * 4 + 1], C[2] * g.col[v * 4 + 2], n.mesh.glow + g.col[v * 4 + 3]); else out.col.push(C[0], C[1], C[2], n.mesh.glow);
          }
        }
        n.mesh = null;
        n.children = n.children.filter((ch) => {
          const m = mat4.create(), L = mat4.create(); mat4.compose(L, ch.pos[0], ch.pos[1], ch.pos[2], ch.rot[0], ch.rot[1], ch.rot[2], ch.scl[0], ch.scl[1], ch.scl[2]); mat4.multiply(m, M, L);
          if (moves(ch)) { if (n !== J) { inner.push([ch, m]); return false; } inner.push([ch, null]); return true; }
          walk(ch, m); return false;
        });
      };
      walk(J, I);
      for (const [ch, m] of inner) if (m) { const h = new Node('at'); h.pos = [m[12], m[13], m[14]]; h.children.push(ch); ch.pos = [0, 0, 0]; J.children.push(h); } // a moving part inside a still one hangs from its place (those holders must not be turned)
      const geoOf = (out) => { const p = new Float32Array(out.pos), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i++) { const c = i % 3; if (p[i] < lo[c]) lo[c] = p[i]; if (p[i] > hi[c]) hi[c] = p[i]; } return this.r.createGeometry({ pos: p, nrm: new Float32Array(out.nrm), col: new Float32Array(out.col), count: p.length / 3, min: lo, max: hi }); };
      if (first) made.push([...(solid.pos.length ? [[1, geoOf(solid)]] : []), ...[...sheers].map(([al, o]) => [al, geoOf(o)])]);
      for (const [al, g] of made[k++]) { const mn = new Node('mesh'); mn.mesh = { geo: g, color: [1, 1, 1], glow: 0, alpha: al, sheer: al < 1 }; J.children.unshift(mn); }
      for (const h of faces) { h.pos = h.pos.slice(); J.children.unshift(h); model.faces = [...(model.faces || []), h.mesh]; }
      for (const [ch] of inner) joint(ch);
    };
    joint(model.root);
  }

  /**
   * Put an item (a data/items entry) into a hand socket of a built model, replacing what was there.
   * base = the item definition (or null to empty the hand). The socket is a model part with "socket": "mainHand" | "offHand".
   */
  attachItem(model, slot, base) {
    let sock = model.sockets && model.sockets[slot];
    if (!sock && slot === 'quiver' && model.sockets) { // quivers sit on the back: a part with "socket": "quiver" places it, else a spot behind the shoulders
      const spec = (model.spec && model.spec.quiverSocket) || {};
      sock = new Node('quiverSocket');
      sock.pos = Array.isArray(spec.pos) ? spec.pos.slice(0, 3) : [-0.31, 1.3, 0.12];
      sock.rot = (Array.isArray(spec.rot) ? spec.rot : [-22, 0, 8]).map((d) => d * deg);
      if (typeof spec.scale === 'number') sock.scl = [spec.scale, spec.scale, spec.scale];
      sock.base = sock.rot.slice();
      if (model.rig) { sock.pos[1] -= model.rig.L.spine.pos[1]; model.rig.L.spine.children.push(sock); } else model.root.children.push(sock);
      model.sockets.quiver = sock;
    }
    if (model.rig && slot !== 'quiver') { model.rig[slot === 'mainHand' ? 'main' : 'off'] = base || null; model.rig.sMain = null; } // (how it stands depends on what it holds)
    if (!sock) return;
    sock.children = sock.children.filter((c) => !c.isHeld);
    if (!base) return;
    const im = this.build(base.model);
    im.root.isHeld = true;
    // v19: a shield in the Back slot hangs flat across the back ("backGrip" in the item, else a default)
    const g = slot === 'quiver' && base.kind === 'shield' ? base.backGrip || { pos: [0.02, -0.22, -0.12], rot: [22, 180, 0] } : slot === 'quiver' && base.kind === 'bow' ? base.backGrip || { pos: [-0.1, 0.02, -0.1], rot: [-35, 90, 0] } : slot === 'quiver' && base.kind === 'cross' && base.twoHanded ? base.backGrip || { pos: [-0.07, -0.63, -0.22], rot: [30, 0, 0] } : slot === 'quiver' && base.kind !== 'quiver' ? base.backGrip || backPlace(base, im) : base.grip; // v42: a bow slung across it; v49: a heavy cross, a little tilted
    im.root.pos = g.pos.slice();
    im.root.rot = g.rot.map((d) => d * deg);
    im.root.gripRot = im.root.rot.slice(); im.root.gripPos = im.root.pos.slice(); im.root.carry = base.carry || null; im.root.sparks = (im.spec && im.spec.emitters) || null; // (carry: this item's own numbers for "carry" in motion.json)
    sock.children.push(im.root);
  }

  addPlaceholder(root, model) {
    if (!this.placeholder) {
      const box = { shape: 'box', size: [0.6, 0.6, 0.6] };
      this.placeholder = this.geo(box);
    }
    const n = new Node('placeholder');
    n.pos = [0, 0.3, 0];
    n.mesh = { geo: this.placeholder, color: [0.8, 0.3, 0.8], glow: 0, alpha: 1 };
    root.children.push(n);
    model.height = 0.8;
  }

  addGltf(spec, root, model) {
    const holder = new Node('gltf');
    holder.rot = [0, (spec.yaw === undefined ? 90 : spec.yaw) * deg, 0];
    root.children.push(holder);
    this.addPlaceholder(holder, model);
    model.loading = true;
    const url = /^(https?:|data:|blob:)/.test(spec.gltf) ? spec.gltf : this.assetBase + spec.gltf.replace(/^\//, '');
    let entry = this.gltfs.get(url);
    if (!entry) {
      entry = { promise: loadGltf(url).then((g) => { entry.geo = this.r.createGeometry(g); return entry.geo; }).catch((e) => { console.warn('[model] could not load', url, e.message); entry.failed = true; return null; }) };
      this.gltfs.set(url, entry);
    }
    entry.promise.then((geo) => {
      model.loading = false;
      if (!geo) return;
      holder.children = [];
      const n = new Node('gltf-mesh');
      let s = typeof spec.glbScale === 'number' ? spec.glbScale : 1;
      if (typeof spec.height === 'number') s = spec.height / Math.max(0.001, geo.max[1] - geo.min[1]);
      n.scl = [s, s, s];
      n.pos = [0, -geo.min[1] * s, 0];
      n.mesh = { geo, color: [1, 1, 1], glow: 0, alpha: 1 };
      holder.children.push(n);
      this.measure(model);
    });
  }

  /** Estimate the model height (for health bars) by transforming mesh bounding boxes. */
  measure(model) {
    updateWorld(model.root, mat4.create());
    let top = 0;
    for (const n of meshNodes(model.root)) {
      const g = n.mesh.geo;
      for (const x of [g.min[0], g.max[0]]) for (const y of [g.min[1], g.max[1]]) for (const z of [g.min[2], g.max[2]]) {
        const p = mat4.transform(n.world, x, y, z);
        if (p[1] > top) top = p[1];
      }
    }
    model.height = top > 0.1 ? top : model.height;
  }

  /**
   * v38: a model as plain lists of triangles, made once and kept, without the faces nobody can ever see: the camera always looks down at the same
   * angle, so faces that point (almost) straight down never show, whichever way the view is turned; nor do faces buried inside another part.
   */
  proto(ref) {
    const cache = this.protos || (this.protos = new Map()), have = cache.get(ref); if (have) return have;
    const model = this.build(ref, { tint: 1 }), groups = new Map(), nodes = []; updateWorld(model.root, mat4.create()); for (const n of meshNodes(model.root)) nodes.push(n);
    const solids = []; for (const n of nodes) { const f = n.mesh.shape && convex(n.mesh.shape); if (f && n.mesh.alpha === 1) solids.push({ n, f, inv: mat4.invert(mat4.create(), n.world) }); }
    const nm = new Float32Array(9), T = new Float32Array(9);
    for (const n of nodes) {
      const g = n.mesh.geo, w = n.world, a = w[0], b = w[1], c = w[2], d = w[4], e = w[5], f = w[6], q = w[8], h = w[9], i = w[10], key = g.tex ? `${g.tex.src}|${g.tex.scale}|${g.tex.strength}` : '';
      let G = groups.get(key); if (!G) groups.set(key, (G = { tex: g.tex || null, pos: [], nrm: [], col: [], kind: [] }));
      // normal matrix = inverse transpose of the upper 3x3 (handles non-uniform scale)
      const A = e * i - f * h, B = f * q - d * i, C = d * h - e * q; let det = a * A + b * B + c * C; det = det ? 1 / det : 0;
      nm[0] = A * det; nm[1] = B * det; nm[2] = C * det; nm[3] = (c * h - b * i) * det; nm[4] = (a * i - c * q) * det; nm[5] = (b * q - a * h) * det; nm[6] = (b * f - c * e) * det; nm[7] = (c * d - a * f) * det; nm[8] = (a * e - b * d) * det;
      const K = n.mesh.color, soft = n.mesh.soft, cw = soft ? -0.5 : n.mesh.glow, kind = soft ? 2 : n.mesh.shape && !OPEN.test(n.mesh.shape.shape) && !n.mesh.shape.arc && !n.mesh.shape.open ? 0 : 1; // 0: closed (only its lit side throws a shadow), 1: cloth and the like, 2: grass (no shadow at all)
      for (let v = 0; v + 2 < g.count; v += 3) {
        for (let k = 0; k < 3; k++) { const o = (v + k) * 3, x = g.pos[o], y = g.pos[o + 1], z = g.pos[o + 2]; T[k * 3] = a * x + d * y + q * z + w[12]; T[k * 3 + 1] = b * x + e * y + h * z + w[13]; T[k * 3 + 2] = c * x + f * y + i * z + w[14]; }
        const ux = T[3] - T[0], uy = T[4] - T[1], uz = T[5] - T[2], vx = T[6] - T[0], vy = T[7] - T[1], vz = T[8] - T[2], fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx, l = Math.hypot(fx, fy, fz);
        if (l < 1e-12 || fy / l < -0.98) continue; // (seen by nobody: the camera never goes lower than 12 degrees)
        if (solids.some((S) => { if (S.n === n) return false; const m = S.inv; for (let k = 0; k < 9; k += 3) { const x = T[k], y = T[k + 1], z = T[k + 2]; if (!S.f(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14])) return false; } return true; })) continue;
        for (let k = 0; k < 9; k++) G.pos.push(T[k]);
        for (let k = 0; k < 3; k++) {
          const o = (v + k) * 3, nx = g.nrm[o], ny = g.nrm[o + 1], nz = g.nrm[o + 2]; let ox = nm[0] * nx + nm[3] * ny + nm[6] * nz, oy = nm[1] * nx + nm[4] * ny + nm[7] * nz, oz = nm[2] * nx + nm[5] * ny + nm[8] * nz; const r = Math.hypot(ox, oy, oz) || 1; ox /= r; oy /= r; oz /= r;
          if (soft) { ox = oz = 0; oy = 1; } G.nrm.push(ox, oy, oz);
          if (g.col) { const t = (v + k) * 4; G.col.push(K[0] * g.col[t], K[1] * g.col[t + 1], K[2] * g.col[t + 2], Math.max(cw, g.col[t + 3])); } else G.col.push(K[0], K[1], K[2], cw); // (joined models keep a colour per corner, v37)
        }
        G.kind.push(kind);
      }
    }
    const out = [...groups.values()].map((G) => ({ tex: G.tex, pos: new Float32Array(G.pos), nrm: new Float32Array(G.nrm), col: new Float32Array(G.col), kind: new Uint8Array(G.kind) }));
    if (!model.loading) cache.set(ref, out); return out;
  }

  /** Bake many instances of models into ONE static geometry (used for terrain props). Its first "shade" corners are all that the shadow pass needs.
   *  sun: the light's direction, for things that never turn and are thrown away with the map: then the side away from the sun is left out of the shadows too. */
  bake(instances, sun) { // instances: [{ref, matrix, jitter}]
    const size = new Map(), L = sun; let any = false;
    for (const q of instances) for (const g of this.proto(q.ref)) { const k = g.tex ? `${g.tex.src}|${g.tex.scale}|${g.tex.strength}` : ''; let o = size.get(k); if (!o) size.set(k, (o = { n: 0, tex: g.tex })); o.n += g.kind.length * 3; }
    for (const o of size.values()) { if (o.n) any = true; o.pos = new Float32Array(o.n * 3); o.nrm = new Float32Array(o.n * 3); o.col = new Float32Array(o.n * 4); o.a = 0; o.b = o.n; } // (what throws shadows is filled in from the front, the rest from the back)
    if (!any) return null;
    const I = mat4.create();
    for (const q of instances) {
      const w = q.matrix || I, jit = 1 + (q.jitter || 0), s = Math.hypot(w[0], w[1], w[2]) || 1, sy = Math.hypot(w[4], w[5], w[6]) || 1, sz = Math.hypot(w[8], w[9], w[10]) || 1, even = Math.abs(s - sy) < 1e-4 && Math.abs(s - sz) < 1e-4;
      for (const g of this.proto(q.ref)) {
        const o = size.get(g.tex ? `${g.tex.src}|${g.tex.scale}|${g.tex.strength}` : ''), P = g.pos, N = g.nrm, C = g.col;
        for (let t = 0; t < g.kind.length; t++) {
          let front = g.kind[t] !== 2; const p0 = t * 9;
          if (front && g.kind[t] === 0 && L) { // the side of a closed body that faces the sun throws the whole shadow
            const ux = P[p0 + 3] - P[p0], uy = P[p0 + 4] - P[p0 + 1], uz = P[p0 + 5] - P[p0 + 2], vx = P[p0 + 6] - P[p0], vy = P[p0 + 7] - P[p0 + 1], vz = P[p0 + 8] - P[p0 + 2], fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
            if (even && (w[0] * fx + w[4] * fy + w[8] * fz) * L[0] + (w[1] * fx + w[5] * fy + w[9] * fz) * L[1] + (w[2] * fx + w[6] * fy + w[10] * fz) * L[2] <= 0) front = false;
          }
          let v; if (front) { v = o.a; o.a += 3; } else v = o.b -= 3;
          for (let k = 0; k < 3; k++, v++) {
            const i = p0 + k * 3, x = P[i], y = P[i + 1], z = P[i + 2], d = v * 3, e = v * 4, c = (t * 3 + k) * 4;
            o.pos[d] = w[0] * x + w[4] * y + w[8] * z + w[12]; o.pos[d + 1] = w[1] * x + w[5] * y + w[9] * z + w[13]; o.pos[d + 2] = w[2] * x + w[6] * y + w[10] * z + w[14];
            const nx = N[i] / (s * s), ny = N[i + 1] / (sy * sy), nz = N[i + 2] / (sz * sz), ox = w[0] * nx + w[4] * ny + w[8] * nz, oy = w[1] * nx + w[5] * ny + w[9] * nz, oz = w[2] * nx + w[6] * ny + w[10] * nz, l = Math.hypot(ox, oy, oz) || 1;
            o.nrm[d] = ox / l; o.nrm[d + 1] = oy / l; o.nrm[d + 2] = oz / l;
            o.col[e] = C[c] * jit; o.col[e + 1] = C[c + 1] * jit; o.col[e + 2] = C[c + 2] * jit; o.col[e + 3] = C[c + 3];
          }
        }
      }
    }
    const mk = (o, extra) => { const g = this.r.createGeometry({ pos: o.pos, nrm: o.nrm, col: o.col, count: o.n, shade: o.a, min: [0, 0, 0], max: [0, 0, 0], ...extra }); g.pos = g.nrm = g.col = null; return g; }, // (the graphics card has its own copy: this one is let go)
      subs = [...size.values()].filter((o) => o.tex && o.n).map((o) => mk(o, { tex: o.tex }));
    return mk(size.get('') || { pos: new Float32Array(0), nrm: new Float32Array(0), col: new Float32Array(0), n: 0, a: 0 }, subs.length ? { subs } : {});
  }
}

const OPEN = /^(sheet|ribbon|patch|head)$/;
/** Is a point (in the part's own space) well inside this part? Only for simple bulging shapes. */
function convex(p) {
  const n = (v, d) => (typeof v === 'number' ? v : d);
  switch (p.shape) {
    case 'ico': { const r = n(p.radius, 0.5) * (n(p.detail, 0) > 0 ? 0.9 : 0.78); return r < 0.08 ? null : (x, y, z) => x * x + y * y + z * z < r * r; }
    case 'sphere': { const r = n(p.radius, 0.5) * Math.cos(Math.PI / Math.max(5, n(p.detail, 8))) * 0.96; return r < 0.08 ? null : (x, y, z) => x * x + y * y + z * z < r * r; }
    case 'ellipsoid': { const [a, b, c] = p.radii || [0.5, 0.5, 0.5], k = Math.cos(Math.PI / Math.max(4, n(p.detail, 14) * 0.6)) * 0.97; return Math.min(a, b, c) < 0.08 ? null : (x, y, z) => (x * x) / (a * a) + (y * y) / (b * b) + (z * z) / (c * c) < k * k; }
    case 'box': { const [a, b, c] = (p.size || [1, 1, 1]).map((v) => v / 2 - 0.004); return Math.min(a, b, c) < 0.05 ? null : (x, y, z) => Math.abs(x) < a && Math.abs(y) < b && Math.abs(z) < c; }
    case 'cylinder': case 'cone': { const t = p.shape === 'cone' ? 0 : n(p.radiusTop, n(p.radius, 0.5)), b = p.shape === 'cone' ? n(p.radius, 0.5) : n(p.radiusBottom, n(p.radius, 0.5)), h = n(p.height, 1) / 2 - 0.004, k = Math.cos(Math.PI / Math.max(3, n(p.detail, 8))) * 0.98; return p.open || Math.max(t, b) < 0.1 ? null : (x, y, z) => { if (Math.abs(y) > h) return false; const r = (b + (t - b) * (y / h + 1) / 2) * k; return x * x + z * z < r * r; }; }
    default: return null;
  }
}

/* ------------------------------------------------------------ animation */

/** v34: heroes with painted faces blink now and then (twice in a row sometimes), and keep their eyes shut while they lie on the ground. */
export function blink(model, time, asleep) {
  if (!model.faces) return;
  const p = 3.9, n = Math.floor(time / p), t = time - n * p, at = 0.6 + ((n * 7919) % 97) / 97 * 2.2, shut = asleep || (t > at && t < at + 0.12) || (n % 4 === 1 && t > at + 0.26 && t < at + 0.36);
  for (const m of model.faces) m.frame = shut ? 2 : 1;
}

const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/**
 * Drive the named animation nodes of a model.
 * st: { walk (radians), move 0..1, atk 0..1 or -1 (progress of an attack swing), time (seconds, for breathing), rest: true = as the model file has it }
 */
export function animate(model, st) {
  const act = st.act || null;          // { anim, t }: an action animation (swing, cast ...) at phase t 0..1
  const hold = st.hold || null;        // a hold animation (guard) blended in by st.block
  const bw = st.block || 0;
  // whole-body rotation (degrees, track "root"): spins, twists, leans. poseView applies model.bodyRot to the root node.
  model.bodyRot = null;
  if (act && act.anim.tracks.root) { const s = sample(act.anim.tracks.root, act.t); model.bodyRot = [s[0] * deg, s[1] * deg, s[2] * deg]; }
  model.bodyLift = act && act.anim.tracks.lift ? sample(act.anim.tracks.lift, act.t)[1] : 0; // v29: metres up or down (track "lift": [0, metres, 0]), for wide stances
  let env = 0; const sw = Math.sin(st.walk);
  if (act) { env = clamp(Math.min(act.t / 0.1, (1 - act.t) / 0.15), 0, 1); env = env * env * (3 - 2 * env); }
  if (model.rig && !st.rest) poseRig(model, st, model.lib && model.lib.motion);
  for (const n of model.anims) {
    if (n.rigged && (!st.rest || n.spin)) continue; // (posed by rig.js, or swinging by itself: hang.js)
    const b = n.base;
    n.rot[0] = b[0]; n.rot[1] = b[1]; n.rot[2] = b[2];
    switch (n.anim) {
      case 'legL': n.rot[2] = b[2] + sw * 0.85 * st.move; break;
      case 'legR': n.rot[2] = b[2] - sw * 0.85 * st.move; break;
      case 'armL': n.rot[2] = b[2] - sw * 0.6 * st.move; break;
      case 'armR': n.rot[2] = b[2] + sw * 0.6 * st.move; break;
      case 'wingL': case 'wingR': n.rot[0] = b[0] + (n.anim === 'wingR' ? -1 : 1) * (0.15 + 0.75 * Math.sin((st.time || 0) * 13)); break; // v39: a bat's wings
      case 'wheel': n.rot[2] = b[2] - st.walk * 0.84; break; // v73: the wheels of the cart (they turn as far as it rolls)
      case 'mill': n.rot[0] = b[0] + (st.time || 0) * 0.55; break; // v38: the sails of the mill
      case 'mouth': { const o = act && act.anim.tracks.mouth ? sample(act.anim.tracks.mouth, act.t) : null, v = o ? Math.max(0.001, o[1]) : 0.001; n.scl[0] = n.scl[1] = n.scl[2] = v; break; } // v29: an open mouth, shown only while a track "mouth" ([0, how wide 0..1, 0]) opens it
      case 'sway': { const k = n.sway === undefined ? 1 : n.sway; n.rot[2] = b[2] - st.move * 0.38 * k + Math.sin(st.walk * 2 + b[1] * 3 + n.pos[2] * 9) * 0.1 * st.move * k; n.rot[0] = b[0] + Math.sin(st.walk + n.pos[2] * 7) * 0.09 * st.move * k; break; }
      case 'weapon': {
        // legacy: a part that swings by itself (monsters)
        if (st.atk >= 0 && n.swing) {
          const [from, to] = n.swing;
          const t = st.atk;
          let a;
          if (t < 0.2) a = lerp(b[2], from, easeOut(t / 0.2));
          else if (t < 0.6) a = lerp(from, to, easeOut((t - 0.2) / 0.4));
          else a = lerp(to, b[2], (t - 0.6) / 0.4);
          n.rot[2] = a;
        } else if (st.windup > 0 && n.swing) {
          n.rot[2] = lerp(b[2], n.swing[0] * 0.8, st.windup);
        } else {
          n.rot[2] = b[2] + sw * 0.6 * st.move;
        }
        break;
      }
      default: break;
    }
    if (!(act && env > 0) && !(bw > 0) && !n.socket) continue; // nothing to blend in (v22: most monsters, most of the time)
    // Hand sockets are special: the tracks of "mainHand"/"offHand" set the ABSOLUTE orientation of the held item
    // (replacing its grip rotation), so one animation works for every weapon. Other parts get offsets added to their own rotation.
    let tgt = n, tb = b;
    if (n.socket) {
      tgt = n.children.find((c) => c.isHeld) || null;
      if (tgt) { tb = tgt.gripRot; tgt.rot[0] = tb[0]; tgt.rot[1] = tb[1]; tgt.rot[2] = tb[2]; }
    }
    const pose = (keys, w, abs) => {
      if (!keys || !tgt) return;
      const s = abs === 'last' ? keys[keys.length - 1].rot : sample(keys, abs);
      const off = n.socket ? 0 : 1;
      for (let i = 0; i < 3; i++) tgt.rot[i] = lerp(tgt.rot[i], (off ? tb[i] : 0) + s[i] * deg, w);
    };
    if (act && env > 0) pose(act.anim.tracks[n.anim], env, act.t);
    // guard pose: blend towards the last keyframe of the hold animation
    if (hold && bw > 0) pose(hold.tracks[n.anim], bw, 'last');
    // legacy guard pose of a single part ("blockRot" in a model file)
    if (n.blockRot && bw > 0) for (let i = 0; i < 3; i++) n.rot[i] = lerp(n.rot[i], n.blockRot[i], bw);
  }

}
