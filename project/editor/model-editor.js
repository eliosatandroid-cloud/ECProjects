import { Renderer } from '../js/gl/renderer.js';
import { ModelLibrary, updateWorld, animate } from '../js/gl/model.js';
import { hang, unhang } from '../js/gl/hang.js';
import { mat4 } from '../js/gl/math.js';
import { HEAD } from '../js/gl/geometry.js';

import { drawHint, sayHint, wholePart } from './gizmo.js';
import { source, autoLoad, rebuildBundle, gameFolder, folderError, readArt } from './common.js';
// Model editor: view and edit data/models/*.json with the game's own renderer.






const $ = (id) => document.getElementById(id);
const clone = (o) => JSON.parse(JSON.stringify(o));
const SHAPES = ['box', 'sphere', 'cylinder', 'cone', 'ico', 'octa', 'torus', 'loft', 'ellipsoid', 'ribbon', 'tube', 'lock', 'patch', 'head', 'sheet', 'torso'];
const ANIMS = ['', 'legL', 'legR', 'armL', 'armR', 'weapon', 'mainHand', 'offHand', 'head', 'sway'];
const SHAPE_FIELDS = {
  box: [['size', 3, [1, 1, 1], 0.01]],
  sphere: [['radius', 1, 0.5, 0.01], ['detail', 1, 8, 1]],
  cylinder: [['radiusTop', 1, 0.5, 0.01], ['radiusBottom', 1, 0.5, 0.01], ['height', 1, 1, 0.01], ['detail', 1, 8, 1]],
  cone: [['radius', 1, 0.5, 0.01], ['height', 1, 1, 0.01], ['detail', 1, 8, 1]],
  ico: [['radius', 1, 0.5, 0.01], ['detail', 1, 0, 1]],
  octa: [['radius', 1, 0.5, 0.01]],
  torus: [['radius', 1, 0.5, 0.01], ['tube', 1, 0.1, 0.01], ['detail', 1, 16, 1]],
  // v26 smooth shapes (loft, ribbon and tube also have a list of rings / points: LISTS)
  loft: [['detail', 1, 14, 1], ['smooth', 1, 2, 1]],
  ellipsoid: [['radii', 3, [0.2, 0.2, 0.2], 0.005], ['detail', 1, 14, 1]],
  ribbon: [['side', 3, [0, 0, 1], 0.05], ['bend', 1, 0.1, 0.01], ['across', 1, 3, 1], ['smooth', 1, 3, 1]],
  tube: [['radius', 1, 0.04, 0.002], ['detail', 1, 6, 1], ['smooth', 1, 3, 1]],
  lock: [['detail', 1, 6, 1], ['smooth', 1, 3, 1]],
  patch: [['lift', 1, 0.003, 0.0005], ['smooth', 1, 3, 1], ['detail', 1, 3, 1]],
  torso: [['chestAt', 3, [0.0585, 1.372, 0.0575], 0.002], ['chestSize', 3, [0.08, 0.062, 0.062], 0.002], ['rise', 1, 0.108, 0.004], ['lean', 1, 0.36, 0.02], ['detail', 1, 40, 1], ['across', 1, 36, 1]], // v59: a woman's upper body in one skin; heights and radii in metres
  sheet: [], // (its rows of points: see the JSON tab)
  head: [['size', 1, 1, 0.02], ['chin', 1, -0.1, 0.002], ['mouth', 1, -0.066, 0.002], ['nose', 1, -0.034, 0.002], ['eyes', 1, 0.004, 0.002], ['wide', 1, 1, 0.02], ['jaw', 1, 1, 0.02], ['sharp', 1, 1, 0.1], ['detail', 1, 40, 1], ['smooth', 1, 3, 1]], // v34: heights in metres; the rest are factors
};
/** Rows of numbers: key, column names, columns that may be left out (what they are then), a starter. */
const LISTS = {
  loft: { key: 'rings', title: 'Rings', cols: ['height', 'front', 'side', 'shift X', 'shift Z', 'back'], need: 3, def: (r) => [0, 0, 0, 0, 0, r[1]], start: [[-0.25, 0.1, 0.1], [0, 0.15, 0.15], [0.25, 0.1, 0.1]], note: 'Each row is one ring of the body: its height, then how far it reaches to the front, to the sides and to the back.' },
  torso: { key: 'rings', title: 'Rings of the ribs', cols: ['height', 'front', 'side', 'shift X', 'shift Z', 'back'], need: 3, def: (r) => [0, 0, 0, 0, 0, r[1]], start: [[1.06, 0.093, 0.155, 0, 0, 0.118], [1.205, 0.082, 0.106, 0.007, 0, 0.077], [1.36, 0.097, 0.139, 0, 0, 0.077], [1.464, 0.069, 0.143, -0.013, 0, 0.059], [1.6, 0.038, 0.04, -0.013, 0, 0.042]], note: 'v59: the upper body in one piece of skin. Each row is one ring, as in a loft. The chest above (where it is, how big) melts into the rings by itself: rise = how far it reaches up to the collar bones, lean = how much it leans back on the way.' },
  head: { key: 'rings', title: 'Shape of the head', cols: ['height', 'front', 'back', 'middle', 'half width'], need: 5, def: () => [0, 0.1, -0.12, 0, 0.09], start: HEAD, own: true, note: 'v58: each row is one slice of the head, chin first, crown last: its height, how far it reaches to the front and to the back (below 0), where it is widest, and half its width there. Heights below 0.01 are stretched to the chin above.' },
  ribbon: { key: 'points', title: 'Points', cols: ['X', 'Y', 'Z', 'width'], need: 3, def: () => [0, 0, 0, 0.1], start: [[0, 0.2, 0, 0.15], [0, 0, 0, 0.15], [0, -0.2, 0, 0.1]], note: 'The strip of cloth or hair runs through these points.' },
  lock: { key: 'points', title: 'Points', cols: ['X', 'Y', 'Z', 'width', 'thick'], def: (r) => [0, 0, 0, 0.06, (r[3] === undefined ? 0.06 : r[3]) * 0.4], start: [[0, 0.2, 0, 0.1, 0.04], [0.02, 0, 0, 0.08, 0.035], [0, -0.2, 0, 0.004, 0.004]], note: 'A chunk of hair runs through these points. Width and thickness near 0 on the last row make a pointed tip.' },
  patch: { key: 'points', title: 'Points', cols: ['side', 'height', 'width'], def: () => [0, 0, 0], start: [[-0.03, -0.02], [0.03, -0.02], [0.03, 0.02], [-0.03, 0.02]], note: 'A flat detail on the face (eyes, mouth). Without widths the points are an outline; with widths they are a line. Give every row a width, or none.' },
  tube: { key: 'points', title: 'Points', cols: ['X', 'Y', 'Z', 'radius'], need: 3, def: (r, p) => [0, 0, 0, typeof p.radius === 'number' ? p.radius : 0.04], start: [[0, -0.2, 0], [0.05, 0, 0], [0, 0.2, 0]], note: 'The cord runs through these points.' },
};
const ALL_SHAPE_KEYS = ['size', 'radius', 'radiusTop', 'radiusBottom', 'height', 'detail', 'tube', 'rings', 'points', 'radii', 'side', 'bend', 'across', 'smooth', 'arc', 'wave', 'check', 'out', 'on', 'lift', 'chin', 'mouth', 'nose', 'eyes', 'wide', 'jaw', 'sharp', 'wrap', 'rows', 'chestAt', 'chestSize', 'rise', 'lean'];

/* ------------------------------------------------------------------ state */

const st = {
  models: {},          // id -> spec
  dirty: new Set(),    // ids changed since the last save
  hid: new Set(),      // "model/part" put out of sight
  cur: null,           // current model id
  sel: [],             // selected part, as a path of indices ([] = none)
  undo: [], redo: [], last: '',
  dir: null,           // FileSystemDirectoryHandle when a folder is open
  source: 'no folder open',
  anim: 'none', t: 0,
  yaw: Math.PI / 4, pitch: Math.atan(1 / Math.SQRT2), zoom: 1.6, target: [0, 0.9, 0],
  tab: 'part',
  items: {}, anims: {}, eq: { mainHand: '', offHand: '' }, freeze: null,
  animDir: null, animFiles: {}, animDirty: new Set(), animOrig: {}, // motions (data/animations)
};

/* ------------------------------------------------------------- json format */

/** JSON with number lists kept on one line, so files stay short and readable. */
function fmt(v, ind = '') {
  if (Array.isArray(v)) {
    if (v.every((x) => x === null || typeof x !== 'object')) return '[' + v.map((x) => JSON.stringify(x)).join(', ') + ']';
    return '[\n' + v.map((x) => ind + '  ' + fmt(x, ind + '  ')).join(',\n') + '\n' + ind + ']';
  }
  if (v && typeof v === 'object') {
    const ks = Object.keys(v);
    if (!ks.length) return '{}';
    return '{\n' + ks.map((k) => ind + '  ' + JSON.stringify(k) + ': ' + fmt(v[k], ind + '  ')).join(',\n') + '\n' + ind + '}';
  }
  return JSON.stringify(v);
}

/* ---------------------------------------------------------------- renderer */

let r, lib, model = null, groundBox;

function initGL() {
  r = new Renderer($('gl'), {});
  lib = new ModelLibrary(r);
  r.clear = [0.1, 0.13, 0.19];
  r.setLight({ sky: [0.74, 0.78, 0.86], bounce: [0.42, 0.38, 0.34], sun: [0.9, 0.84, 0.72], dir: [-0.4, 0.9, 0.55], shadow: 0 });
  r.updateCamera = function () {
    const aspect = this.cssW / this.cssH;
    const hh = st.zoom, hw = st.zoom * aspect;
    const D = 60, cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
    const [tx, ty, tz] = st.target;
    mat4.lookAt(this.view, [tx + D * cp * Math.cos(st.yaw), ty + D * sp, tz + D * cp * Math.sin(st.yaw)], [tx, ty, tz], [0, 1, 0]);
    mat4.ortho(this.proj, -hw, hw, -hh, hh, 1, 200);
    mat4.multiply(this.viewProj, this.proj, this.view);
    mat4.invert(this.invViewProj, this.viewProj);
  };
  groundBox = lib.geo({ shape: 'box', size: [1, 1, 1] });
  const resize = () => {
    const c = $('gl'), dpr = Math.min(2, window.devicePixelRatio || 1);
    r.resize(c.clientWidth || 300, c.clientHeight || 300, dpr);
  };
  window.addEventListener('resize', resize);
  new ResizeObserver(resize).observe($('center'));
  resize();
}

/** Parts put out of sight with the eye in the tree, to get at what is under them. Never saved. */
const isHid = (p) => st.hid.has(`${st.cur}/${p.name}`);
function rebuild() {
  const spec = st.models[st.cur];
  lib.setData(st.models, '', st.motion || undefined);
  model = spec ? lib.build(spec, { rig: st.anim !== 'none' }) : null; // "Pose: still" shows the model exactly as its file has it; every other pose has knees and elbows (each node knows its part: node.part)
  if (model) for (const slot of ['mainHand', 'offHand']) lib.attachItem(model, slot, st.items[st.eq[slot]] || null);
  if (model && st.hid.size) { const go = (n) => { if (n.part && isHid(n.part)) { n.mesh = null; n.children = []; } else n.children.forEach(go); }; go(model.root); }
}

function frameModel() {
  if (!model) return;
  const h = Math.max(0.6, model.height || 1.8);
  st.target = [0, h / 2, 0];
  st.zoom = h * 0.75 + 0.3;
  r.updateCamera();
}

const mat = mat4.create();
function draw(dt) {
  if (st.anim !== 'none' || st.freeze !== null) st.t += dt;
  r.updateCamera();
  r.begin();
  // ground plate, grid and axes
  const flat = (sx, sy, sz, x, y, z, col) => { mat4.compose(mat, x, y, z, 0, 0, 0, sx, sy, sz); r.draw(groundBox, mat, col, null); };
  flat(10, 0.02, 10, 0, -0.011, 0, [0.16, 0.2, 0.27]);
  for (let i = -5; i <= 5; i++) {
    const c = i === 0 ? [0.3, 0.36, 0.46] : [0.22, 0.27, 0.36];
    flat(10, 0.012, 0.012, 0, 0.004, i, c); flat(0.012, 0.012, 10, i, 0.004, 0, c);
  }
  flat(1.6, 0.03, 0.04, 0.8, 0.02, 0, [1, 0.3, 0.25]);   // +X forward
  flat(0.04, 0.03, 1.6, 0, 0.02, 0.8, [0.3, 0.55, 1]);   // +Z right
  if (!model) return;
  const walk = st.t * 9;
  const A = st.anims[st.anim];
  let act = null, hold = null;
  if (A && A.hold) hold = A;
  else if (A) { const ph = st.freeze !== null ? st.freeze : Math.min(1, (st.t % (A.duration + 0.6)) / A.duration); act = ph >= 1 && st.freeze === null ? null : { anim: A, t: ph }; }
  animate(model, { walk, move: st.anim === 'walk' ? 1 : 0, atk: -1, windup: 0, block: hold ? 1 : 0, act, hold, time: st.t, rest: st.anim === 'none', fresh: true });
  if (model.bodyRot) { model.root.rot[0] = model.bodyRot[0]; model.root.rot[1] = model.bodyRot[1]; model.root.rot[2] = model.bodyRot[2]; } else { model.root.rot[0] = model.root.rot[1] = model.root.rot[2] = 0; }
  model.root.pos[1] = model.bodyLift || 0;
  updateWorld(model.root, mat4.create());
  if (model.hangs) { if (st.anim === 'none') unhang(model, updateWorld); else hang(model, performance.now() / 1000, updateWorld, st.motion && st.motion.hang, st.anim === 'walk' ? [-5, 0, 0] : null); } // v33: hair and cloth swing (walking on the spot: the air goes past instead)
  const selPart = getPart(st.sel), sheer = [], H = activeHint();
  if (selPart !== draw.sel) { draw.sel = selPart; draw.at = performance.now(); }
  // the chosen part flashes when it is picked, then shows its true colours; hovering a name in the list, or a field about the whole part, lights it up
  const age = (performance.now() - (draw.at || 0)) / 1000, pulse = 0.65 + 0.35 * Math.sin(performance.now() / 140), glow = (p) => (p === st.over ? 0.8 : p === selPart ? (H ? (wholePart(H) && H.key !== 'color' ? pulse : 0) : Math.max(0, 1 - age / 1.1)) : 0);
  const amount = (n) => { let v = 0; for (let q = n.parent; q; q = q.parent) if (q.part) v = Math.max(v, glow(q.part)); return v; }, lit = (n) => { const v = amount(n); return [0.34 * v, 0.25 * v, 0.03 * v]; };
  const walkNodes = (n) => {
    if (n.mesh && n.mesh.alpha < 1) sheer.push(n); // see-through parts go on top of the solid ones
    else if (n.mesh) r.draw(n.mesh.geo, n.world, n.mesh.color, { glow: n.mesh.glow, alpha: n.mesh.alpha, flash: lit(n) });
    for (const c of n.children) { c.parent = n; walkNodes(c); }
  };
  walkNodes(model.root);
  if (sheer.length) r.sheerDraw(sheer, lit);
  overlay(selPart, H);
}

/* ------------------------------------------------- what am I changing? (arrows over the view, see gizmo.js) */

/** The field under the pointer, or else the one being typed in. */
function activeHint() {
  if (st.tab !== 'part' || !getPart(st.sel)) return null;
  const of = (e) => { for (let q = e; q && q.id !== 'pane'; q = q.parentNode) if (q._hint) return q._hint; return null; }, a = document.activeElement;
  return (st.hoverEl && st.hoverEl.isConnected && of(st.hoverEl)) || (a && $('pane').contains(a) ? of(a) : null);
}
function overlay(part, H) {
  const c = $('giz'), w = $('gl').clientWidth, h = $('gl').clientHeight, k = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h);
  const say = $('say'); let node = null, up = null;
  if (part && model) { const find = (n, u) => { if (n.part === part) { node = n; up = u; return true; } return n.children.some((q) => find(q, n)); }; find(model.root, model.root); }
  say.hidden = !(H && node); $('hint').style.visibility = say.hidden ? '' : 'hidden'; if (say.hidden) return;
  say.textContent = sayHint(part, H); if (st.freeze === null && st.anim !== 'none') say.textContent += '  (choose "Pose: still" to see it at rest)';
  const mesh = node.children.find((q) => q.mesh); x.lineCap = x.lineJoin = 'round';
  try { drawHint(x, w, h, r.viewProj, part, node.world, up.world, mesh ? mesh.world : node.world, H); } catch (e) { console.warn(e); }
}

let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  try { draw(dt); } catch (e) { console.error(e); }
  requestAnimationFrame(loop);
}

/* ------------------------------------------------------------ model access */

const cur = () => st.models[st.cur];
function getPart(path) {
  let list = cur() && cur().parts, p = null;
  for (const i of path) { p = list && list[i]; if (!p) return null; list = p.children; }
  return p;
}
const listOf = (path) => (path.length > 1 ? getPart(path.slice(0, -1)).children : cur().parts);

/* ----------------------------------------------------------- history/dirty */

const snap = () => JSON.stringify({ id: st.cur, spec: cur() });
function commit() {
  const now = snap();
  if (now === st.last) return;
  st.undo.push(st.last); if (st.undo.length > 200) st.undo.shift();
  st.redo = [];
  st.last = now;
  st.dirty.add(st.cur);
  rebuild(); renderModels(); renderTree(); topBar();
  // the form is drawn again a moment later, so Tab and the arrow keys keep their place
  clearTimeout(commit.h); commit.h = setTimeout(() => { const I = () => [...$('pane').querySelectorAll('input, select, textarea, button')], k = I().indexOf(document.activeElement), y = $('right').scrollTop; renderPane(); const t = k >= 0 && I()[k]; if (t) { t.focus({ preventScroll: true }); if (t.type === 'number' && t.select) t.select(); } $('right').scrollTop = y; }, 0);
}
function restore(s) {
  const o = JSON.parse(s);
  if (o.id !== st.cur) { st.cur = o.id; }
  st.models[st.cur] = o.spec; if (!getPart(st.sel)) st.sel = []; st.last = s; st.dirty.add(st.cur);
  rebuild(); refreshAll(true);
}
function undo() { if (!st.undo.length) return; st.redo.push(snap()); restore(st.undo.pop()); }
function redo() { if (!st.redo.length) return; st.undo.push(snap()); restore(st.redo.pop()); }

function toast(msg, bad) {
  const t = $('toast'); t.textContent = msg; t.style.display = 'block'; t.style.borderColor = bad ? '#ff6b5e' : '#5fb4ff';
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.style.display = 'none'; }, bad ? 8000 : 3200);
}

/* ------------------------------------------------------------------ lists */

function renderModels() {
  const f = $('m-filter').value.trim().toLowerCase();
  const box = $('mlist'); box.textContent = '';
  for (const id of Object.keys(st.models).sort()) {
    if (f && !id.toLowerCase().includes(f)) continue;
    const d = document.createElement('div');
    d.className = 'mi' + (id === st.cur ? ' sel' : '');
    d.innerHTML = '<span></span><span class="dot"></span>';
    d.firstChild.textContent = id; d.lastChild.textContent = st.dirty.has(id) ? '●' : '';
    d.onclick = () => selectModel(id);
    box.append(d);
  }
}

function renderTree() {
  const box = $('tree'); box.textContent = ''; st.over = null;
  const spec = cur();
  if (!spec) return;
  if (spec.gltf) { box.textContent = 'This model uses a glTF file; edit it on the Model / JSON tab.'; return; }
  const walk = (parts, path, depth) => parts.forEach((p, i) => {
    const pp = [...path, i];
    const d = document.createElement('div');
    d.className = 'pn' + (pp.join() === st.sel.join() ? ' sel' : '');
    d.style.paddingLeft = 6 + depth * 14 + 'px';
    d.innerHTML = '<span class="nm"></span><span class="sh"></span>';
    d.firstChild.textContent = p.name || '(unnamed)';
    d.lastChild.textContent = (p.shape || 'group') + (p.anim ? ' · ' + p.anim : '');
    const eye = el('button', { className: 'eye' + (isHid(p) ? ' off' : ''), textContent: isHid(p) ? 'show' : 'hide', title: 'Put this part out of sight while you work (the file stays as it is)' }); d.append(eye);
    eye.onclick = (e) => { e.stopPropagation(); const k = `${st.cur}/${p.name}`; if (st.hid.has(k)) st.hid.delete(k); else st.hid.add(k); rebuild(); renderTree(); };
    d.onclick = () => { st.sel = pp; renderTree(); renderPane(); };
    d.onmouseenter = () => { st.over = p; }; d.onmouseleave = () => { if (st.over === p) st.over = null; };
    box.append(d);
    if (p.children) walk(p.children, pp, depth + 1);
  });
  walk(spec.parts || [], [], 0);
}

function refreshAll(rebuildModel = true) {
  if (rebuildModel) rebuild();
  else rebuild();
  renderModels(); renderTree(); renderPane(); topBar();
}
function topBar() {
  $('b-undo').disabled = !st.undo.length; $('b-redo').disabled = !st.redo.length;
  $('status').textContent = `${st.source}${st.dirty.size ? ` · ${st.dirty.size} unsaved` : ''}`;
}

function selectModel(id) {
  if (!st.models[id]) return;
  st.cur = id; st.sel = []; st.undo = []; st.redo = []; st.last = snap();
  refreshAll(); frameModel();
}

/* ------------------------------------------------------------ pane (forms) */

function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, props || {});
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}

/** A row of 1..3 number inputs bound to part[key] (array) or part[key] (single number). */
function numRow(part, key, n, def, step, opts = {}) {
  const wrap = el('div', { className: n === 3 ? 'v3' : n === 2 ? 'v2' : '' }); wrap._hint = { key, i: null };
  const get = (i) => (n === 1 ? (typeof part[key] === 'number' ? part[key] : def) : (Array.isArray(part[key]) ? part[key][i] : (Array.isArray(def) ? def[i] : def)));
  for (let i = 0; i < n; i++) {
    const inp = el('input', { type: 'number', step, value: +get(i).toFixed(4) });
    inp.oninput = () => {
      const v = parseFloat(inp.value);
      if (!isFinite(v)) return;
      if (n === 1) part[key] = v;
      else {
        const a = Array.isArray(part[key]) ? part[key].slice() : (Array.isArray(def) ? def.slice() : new Array(n).fill(def));
        a[i] = v; part[key] = a;
      }
      if (opts.clean) opts.clean(part);
      rebuild();
    };
    inp.onchange = () => commit(); inp._hint = { key, i: n === 1 ? null : i };
    wrap.append(inp);
  }
  return wrap;
}

function tidy(part) {
  const z = (k, d) => { if (Array.isArray(part[k]) && part[k].every((v, i) => v === d[i])) delete part[k]; };
  z('pos', [0, 0, 0]); z('rot', [0, 0, 0]); z('offset', [0, 0, 0]);
}

function field(label, node) { const l = el('label', { textContent: label }); l._hint = node._hint; return [l, node]; }
/** Say which setting a control changes, so the view can show it (see gizmo.js). */
const hint = (node, key) => { node._hint = { key, i: null }; return node; };

/** The rings of a loft, or the points of a ribbon or tube, as a table. */
function listTable(p, L) {
  const rows = Array.isArray(p[L.key]) ? p[L.key] : (p[L.key] = clone(L.start)), grid = `repeat(${L.cols.length}, minmax(0, 1fr)) 24px 24px`;
  const box = el('div', { className: 'listtable' }, el('b', { textContent: L.title })), head = el('div', { className: 'lrow lhead' }, ...L.cols.map((c) => el('span', { textContent: c })), el('span'), el('span')); // (rows light up in the view)
  head.style.gridTemplateColumns = grid; box.append(head);
  rows.forEach((r, i) => {
    const row = el('div', { className: 'lrow' }); row._hint = { key: L.key, row: i, col: null }; row.style.gridTemplateColumns = grid;
    L.cols.forEach((c, k) => {
      const v = r[k] === undefined ? L.def(r, p)[k] : r[k], inp = el('input', { type: 'number', step: 0.005, value: +(+v).toFixed(4), title: `${c}, row ${i + 1}` }); if (r[k] === undefined) inp.className = 'auto'; inp._hint = { key: L.key, row: i, col: k };
      inp.oninput = () => { const n = parseFloat(inp.value); if (!isFinite(n)) return; const d = L.def(r, p); while (r.length < k) r.push(d[r.length]); r[k] = n; inp.className = ''; rebuild(); };
      inp.onchange = () => commit(); row.append(inp);
    });
    const more = el('button', { className: 'small', textContent: '+', title: 'Add a row after this one' }), less = el('button', { className: 'small danger', textContent: '×', title: 'Remove this row', disabled: rows.length < 3 });
    more.onclick = () => { const b = rows[i + 1], n = b ? r.map((v, k) => +((v + (b[k] === undefined ? L.def(b, p)[k] : b[k])) / 2).toFixed(4)) : r.map((v, k) => +(k === (L.key === 'rings' ? 0 : 1) ? v + (rows[i - 1] ? v - rows[i - 1][k] : 0.1) : v).toFixed(4)); rows.splice(i + 1, 0, n); commit(); };
    less.onclick = () => { rows.splice(i, 1); commit(); };
    row.append(more, less); box.append(row);
  });
  box.append(el('div', { className: 'note' }, L.note)); return box;
}

function renderPart(pane) {
  const spec = cur();
  const p = getPart(st.sel);
  if (!spec) { pane.append(el('div', { className: 'note' }, 'No model selected.')); return; }
  if (spec.gltf) { pane.append(el('div', { className: 'note' }, 'glTF models have no parts to edit here.')); return; }
  if (!p) { pane.append(el('div', { className: 'note' }, 'Select a part in the tree on the left (or press "+ Child" to add one).')); return; }
  const g = el('div', { className: 'grid2' });

  const name = el('input', { type: 'text', value: p.name || '' });
  name.oninput = () => { p.name = name.value; };
  name.onchange = () => commit();
  g.append(...field('Name', name));

  const shape = el('select');
  for (const s of ['(group)', ...SHAPES]) shape.append(el('option', { value: s, textContent: s, selected: (p.shape || '(group)') === s }));
  shape.onchange = () => {
    for (const k of ALL_SHAPE_KEYS) delete p[k];
    if (shape.value === '(group)') delete p.shape;
    else {
      p.shape = shape.value;
      for (const [k, n, d] of SHAPE_FIELDS[p.shape]) p[k] = Array.isArray(d) ? d.slice() : d;
      if (p.shape === 'cylinder') { p.radiusTop = 0.2; p.radiusBottom = 0.2; p.height = 1; }
      if (LISTS[p.shape] && !LISTS[p.shape].own) p[LISTS[p.shape].key] = clone(LISTS[p.shape].start);
      if (p.color === undefined) p.color = '#9aa4b5';
    }
    commit(); // refreshAll rebuilds the pane
  };
  g.append(...field('Shape', shape));
  pane.append(g);

  if (p.shape && SHAPE_FIELDS[p.shape]) {
    const gs = el('div', { className: 'grid2' });
    for (const [k, n, d, step] of SHAPE_FIELDS[p.shape]) {
      if (p.shape === 'cylinder' && (k === 'radiusTop' || k === 'radiusBottom') && typeof p[k] !== 'number') p[k] = typeof p.radius === 'number' ? p.radius : d;
      gs.append(...field(k, numRow(p, k, n, d, step)));
    }
    const fc = el('input', { type: 'checkbox', checked: !!p.facet }); fc.onchange = () => { if (fc.checked) p.facet = true; else delete p.facet; commit(); }; if (LISTS[p.shape] || p.shape === 'ellipsoid') gs.append(...field('Facets', fc));
    if (p.shape === 'loft') {
      const part = el('input', { type: 'checkbox', checked: Array.isArray(p.arc) }); part.onchange = () => { if (part.checked) p.arc = [-90, 90]; else delete p.arc; commit(); };
      gs.append(...field('Only a part', part)); if (Array.isArray(p.arc)) gs.append(...field('From / to °', numRow(p, 'arc', 2, [-90, 90], 5)));
      for (const [k, title, sub, first, step] of [['wave', 'Frills', 'Count / depth (m)', [12, 0.02], 0.01], ['check', 'Diamonds only', 'Round / rows', [5, 8], 1]]) {
        const on = el('input', { type: 'checkbox', checked: Array.isArray(p[k]) }); on.onchange = () => { if (on.checked) p[k] = first.slice(); else delete p[k]; commit(); };
        gs.append(...field(title, on)); if (Array.isArray(p[k])) gs.append(...field(sub, numRow(p, k, 2, first, step)));
      }
    }
    const fd = el('input', { type: 'checkbox', checked: !!p.fade }); fd.onchange = () => { if (fd.checked) p.fade = '#c23028'; else { delete p.fade; delete p.fadeAt; delete p.fadeGlow; } commit(); }; gs.append(...field('Fade', fd)); // v32: runs into a second colour towards its lower end
    if (p.fade) { const c = el('input', { type: 'color', value: p.fade }); c.oninput = () => { p.fade = c.value; commit(); }; gs.append(...field('Fades to', c), ...field('From / to (0 top, 1 end)', numRow(p, 'fadeAt', 2, [0, 1], 0.05)), ...field('End shines (0..1)', numRow(p, 'fadeGlow', 1, 0, 0.05))); }
    pane.append(el('div', { className: 'fieldset' }, el('b', {}, 'Shape'), gs, LISTS[p.shape] ? (LISTS[p.shape].own && !p[LISTS[p.shape].key] ? el('button', { textContent: 'Shape it row by row', title: 'Gives this head its own rows of numbers, starting from the shape all heroes share', onclick: () => { p[LISTS[p.shape].key] = clone(LISTS[p.shape].start); commit(); } }) : listTable(p, LISTS[p.shape])) : null));
    if (LISTS[p.shape] && LISTS[p.shape].own && p[LISTS[p.shape].key]) pane.append(el('button', { className: 'small', textContent: 'Back to the shared shape', onclick: () => { delete p[LISTS[p.shape].key]; commit(); } })); // v58
  }

  const gt = el('div', { className: 'grid2' });
  gt.append(...field('Position', numRow(p, 'pos', 3, [0, 0, 0], 0.01, { clean: tidy })));
  gt.append(...field('Rotation °', numRow(p, 'rot', 3, [0, 0, 0], 1, { clean: tidy })));
  if (p.shape) {
    gt.append(...field('Offset', numRow(p, 'offset', 3, [0, 0, 0], 0.01, { clean: tidy })));
    const sc = Array.isArray(p.scale) ? p.scale : [1, 1, 1];
    gt.append(...field('Stretch', numRow(p, 'scale', 3, sc, 0.01)));
  }
  pane.append(el('div', { className: 'fieldset' }, el('b', {}, 'Placement'), gt,
    el('div', { className: 'note' }, 'Position moves the joint (children follow). Offset moves only the shape, so rotations pivot around the joint: set the offset to half the length to hang a limb below its joint.')));

  if (p.shape) {
    const gl2 = el('div', { className: 'grid2' });
    const col = el('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#9aa4b5' });
    const hex = el('input', { type: 'text', value: p.color || '#9aa4b5' });
    col.oninput = () => { p.color = col.value; hex.value = col.value; rebuild(); };
    col.onchange = () => commit();
    hex.onchange = () => { if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.value)) { p.color = hex.value; if (hex.value.length === 7) col.value = hex.value; commit(); } };
    gl2.append(...field('Colour', hint(el('div', { style: 'display:flex;gap:6px' }, col, hex), 'color')));
    const glow = el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: p.glow || 0 });
    glow.oninput = () => { if (+glow.value) p.glow = +glow.value; else delete p.glow; rebuild(); };
    glow.onchange = () => commit();
    gl2.append(...field('Glow', hint(glow, 'glow')));
    const al = el('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: p.alpha === undefined ? 1 : p.alpha });
    al.oninput = () => { if (+al.value < 1) p.alpha = +al.value; else delete p.alpha; rebuild(); };
    al.onchange = () => commit();
    gl2.append(...field('Opacity', hint(al, 'alpha')));
    // v18: a texture wrapped on the part (no UVs needed: it is projected from three sides). It multiplies the colour.
    const known = new Set(['art/textures/bricks.svg', 'art/textures/planks.svg', 'art/textures/stone.svg', 'art/textures/scales.svg']);
    const walkT = (ps) => { for (const q of ps || []) { if (typeof q.texture === 'string' && !q.texture.startsWith('data:')) known.add(q.texture); walkT(q.children); } };
    for (const m of Object.values(st.models)) if (m) walkT(m.parts);
    const dl = el('datalist', { id: 'tex-list' }, ...[...known].sort().map((v) => el('option', { value: v })));
    const tx = el('input', { type: 'text', value: p.texture || '', placeholder: '(none) e.g. art/textures/bricks.svg' }); tx.setAttribute('list', 'tex-list');
    tx.onchange = () => { const v = tx.value.trim(); if (v) p.texture = v; else { delete p.texture; delete p.texScale; delete p.texStrength; } commit(); };
    gl2.append(...field('Texture', el('div', { style: 'display:flex;gap:6px;min-width:0' }, tx, dl)));
    if (p.texture && p.shape === 'head') { const w = el('input', { type: 'checkbox', checked: p.wrap === 'face' }); w.onchange = () => { if (w.checked) p.wrap = 'face'; else delete p.wrap; commit(); }; gl2.append(...field('It is a face', w)); } // v34: a painted face (art/faces), laid on once from the front
    if (p.texture && p.wrap !== 'face') {
      const ts = el('input', { type: 'number', min: 0.05, step: 0.05, value: p.texScale === undefined ? 1 : p.texScale, style: 'width:70px' });
      ts.onchange = () => { if (+ts.value > 0 && +ts.value !== 1) p.texScale = +ts.value; else delete p.texScale; commit(); };
      gl2.append(...field('Repeats / m', ts));
      const tst = el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: p.texStrength === undefined ? 1 : p.texStrength });
      tst.onchange = () => { if (+tst.value < 1) p.texStrength = +tst.value; else delete p.texStrength; commit(); };
      gl2.append(...field('Strength', tst));
      gl2.append(el('span'), el('button', { className: 'small', textContent: 'Use on every part of this model', onclick: () => { const t = { texture: p.texture, texScale: p.texScale, texStrength: p.texStrength }; const all = (ps) => { for (const q of ps || []) { if (q.shape) { q.texture = t.texture; if (t.texScale !== undefined) q.texScale = t.texScale; else delete q.texScale; if (t.texStrength !== undefined) q.texStrength = t.texStrength; else delete q.texStrength; } all(q.children); } }; all(spec.parts); commit(); } }));
    }
    pane.append(el('div', { className: 'fieldset' }, el('b', {}, 'Look'), gl2,
      el('div', { className: 'note' }, 'Texture: a picture file (SVG best, also PNG / JPG) from the game\'s art/textures folder, or draw one in the Icons & textures editor. It is tinted by the colour above, so light grey textures work best. The faces of the heroes are in art/faces: the left half is the face with open eyes, the right half with closed eyes. Edit them in any drawing program.')));
  }

  const ga = el('div', { className: 'grid2' });
  const an = el('select');
  for (const a of ANIMS) an.append(el('option', { value: a, textContent: a || '(none)', selected: (p.anim || '') === a }));
  an.onchange = () => { if (an.value) p.anim = an.value; else delete p.anim; commit(); };
  ga.append(...field('Animation', hint(an, 'anim')));
  if (p.anim === 'sway') { // v33: it hangs from its joint and swings (js/gl/hang.js)
    ga.append(...field('Sway', numRow(p, 'sway', 1, 1, 0.05)));
    const mx = el('input', { type: 'number', step: 5, min: 0, max: 180, placeholder: 'free', value: p.hangMax === undefined ? '' : p.hangMax }); mx.oninput = () => { const v = parseFloat(mx.value); if (isFinite(v)) p.hangMax = v; else delete p.hangMax; commit(); }; ga.append(...field('Swings at most (°)', mx));
    const up = el('input', { type: 'checkbox', checked: !!p.hangUp }); up.onchange = () => { if (up.checked) p.hangUp = true; else delete p.hangUp; commit(); }; ga.append(...field('Stands up by itself', up));
  }
  if (p.anim === 'weapon') ga.append(...field('Swing from/to °', numRow(p, 'swing', 2, [-60, 70], 1)));
  const hasBR = Array.isArray(p.blockRot);
  const brc = el('input', { type: 'checkbox', checked: hasBR });
  brc.onchange = () => { if (brc.checked) p.blockRot = (p.rot || [0, 0, 0]).slice(); else delete p.blockRot; commit(); };
  ga.append(...field('Guard pose', brc));
  if (hasBR) ga.append(...field('Guard rot °', numRow(p, 'blockRot', 3, [0, 0, 0], 1)));
  pane.append(el('div', { className: 'fieldset' }, el('b', {}, 'Animation'), ga,
    el('div', { className: 'note' }, 'legL/legR/armL/armR swing while walking (heroes and mercenaries: they get knees and elbows by themselves, see "Stand" and "Walk"), "weapon" swings when attacking, "sway" hangs from the point where it is placed and swings with every move (hair, cloth, tassels, feathers); see it under "Walk". Guard pose is the rotation this part blends to while blocking. Try the pose menu above the view.')));
}

function renderModel(pane) {
  const spec = cur();
  if (!spec) return;
  const g = el('div', { className: 'grid2' });
  const id = el('input', { type: 'text', value: spec.id });
  id.onchange = () => {
    const nid = id.value.trim().replace(/[^\w-]/g, '_');
    if (!nid || nid === st.cur) { id.value = st.cur; return; }
    if (st.models[nid]) { toast('A model with that id exists already.', true); id.value = st.cur; return; }
    const old = st.cur;
    spec.id = nid; st.models[nid] = spec; delete st.models[old];
    st.dirty.delete(old); st.cur = nid; st.last = snap(); st.dirty.add(nid);
    refreshAll();
    toast('Renamed. The file is saved as ' + nid + '.json (the old file is not removed).');
  };
  g.append(...field('Id', id));
  const note = el('input', { type: 'text', value: spec.note || '' });
  note.oninput = () => { if (note.value) spec.note = note.value; else delete spec.note; };
  note.onchange = () => commit();
  g.append(...field('Note', note));
  const lp = el('input', { type: 'checkbox', checked: !!spec.lamp }); lp.onchange = () => { if (lp.checked) spec.lamp = { color: '#ffb45e', r: 4, power: 1, flicker: 0 }; else delete spec.lamp; commit(); }; g.append(...field('Gives light', lp)); // v33: in dark regions (js/lights.js)
  if (spec.lamp) { const L = spec.lamp, c = el('input', { type: 'color', value: L.color || '#ffb45e' }); c.oninput = () => { L.color = c.value; commit(); }; g.append(...field('Light colour', c), ...field('Reach (m)', numRow(L, 'r', 1, 4, 0.5)), ...field('Strength', numRow(L, 'power', 1, 1, 0.05)), ...field('Flicker (0..1)', numRow(L, 'flicker', 1, 0, 0.1))); }
  const sc = el('input', { type: 'number', step: 0.05, value: typeof spec.scale === 'number' ? spec.scale : 1 });
  sc.oninput = () => { const v = parseFloat(sc.value); if (!isFinite(v) || v <= 0) return; if (v === 1) delete spec.scale; else spec.scale = v; rebuild(); };
  sc.onchange = () => commit();
  g.append(...field('Scale', sc));
  pane.append(g);
  const meta = [];
  if (model) meta.push(`Height about ${model.height.toFixed(2)} m`);
  let n = 0; (function c(l) { for (const p of l || []) { n++; c(p.children); } })(spec.parts); meta.push(`${n} parts`);
  if (spec.emitter) meta.push('has an emitter (edit it in the JSON tab)');
  pane.append(el('div', { className: 'note' }, meta.join(' · ')));
  pane.append(el('div', { className: 'note' }, 'Extra model settings such as "emitter" (ambient particles) or "recolor" are available on the JSON tab.'));
}

function renderJson(pane) {
  const spec = cur();
  if (!spec) return;
  const ta = el('textarea', { id: 'raw', spellcheck: false, value: fmt(spec) });
  const err = el('div', { className: 'err' });
  const apply = el('button', { className: 'primary', textContent: 'Apply JSON' });
  apply.onclick = () => {
    try {
      const o = JSON.parse(ta.value);
      if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('The model must be a JSON object.');
      if (typeof o.id !== 'string' || !o.id) throw new Error('The model needs an "id".');
      if (o.id !== st.cur) {
        if (st.models[o.id]) throw new Error('Another model already uses that id.');
        delete st.models[st.cur]; st.cur = o.id;
      }
      st.models[st.cur] = o; st.sel = [];
      commit();
    } catch (e) { err.textContent = e.message; }
  };
  pane.append(ta, el('div', { className: 'row' }, apply), err);
}

/* ------------------------------------------------------- motions (animations) */

const ROLES = ['armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'head', 'mainHand', 'offHand', 'grip', 'root', 'lift'];
const ROLE_HELP = { armL: 'left arm', armR: 'right arm', legL: 'left leg', legR: 'right leg', mainHand: 'main-hand item (relative to the arm)', offHand: 'off-hand item (relative to the arm)', root: 'the upper body turns from the waist, the feet stay (more than 90 sideways or 30 forward: the whole body)', head: 'head', lift: 'hips up / down: the middle number, in metres (below 0: a crouch)', elbowL: 'left elbow: the last number, 0 = straight. The arm track aims the hand', elbowR: 'right elbow: the last number, 0 = straight. The arm track aims the hand', kneeL: 'left knee, only for spins and dives (else the knees follow the feet)', kneeR: 'right knee, only for spins and dives', grip: 'where the left hand holds the main item: a point on it in metres (a bow\'s string)' };
const NEEDS = ['weapon', 'noWeapon', 'oneHanded', 'twoHanded', 'dualWield', 'noDualWield', 'shield', 'noShield'];

const curAnim = () => (st.anims[st.anim] && !['none', 'walk', 'stand'].includes(st.anim) ? st.anims[st.anim] : null);
function animTouched(id) {
  if (!st.animOrig[id]) return;
  st.animDirty.add(id);
  $('status').textContent = st.animDirty.size ? `${st.animDirty.size} motion(s) unsaved` : '';
}

function renderAnim(pane) {
  const a = curAnim();
  if (!a && (st.anim === 'walk' || st.anim === 'stand') && st.motion) { renderMotion(pane); return; }
  if (!a) {
    pane.append(el('p', { className: 'hint', textContent: 'Pick a motion in the menu under the 3D view (it says "Pose: still" now). Then edit its keyframes here, and watch the character move. Pick the weapons you want to see in the two item menus next to it.' }));
    return;
  }
  const id = st.anim;
  if (!st.animOrig[id]) st.animOrig[id] = JSON.stringify(a);
  const touch = () => animTouched(id);
  const inp = (props, on) => { const i = el('input', props); i.oninput = () => on(i); return i; };
  pane.append(el('h4', { textContent: `Motion: ${a.name || id}` }));
  const top = el('div', { className: 'grid2' });
  top.append(...field('Name', inp({ type: 'text', value: a.name || id }, (i) => { a.name = i.value; touch(); })));
  top.append(...field('Seconds', inp({ type: 'number', step: 0.05, min: 0.05, value: a.duration }, (i) => { const v = parseFloat(i.value); if (v > 0) { a.duration = v; touch(); } })));
  top.append(...field('Cooldown ×', inp({ type: 'number', step: 0.1, min: 0.1, value: a.cooldownMult || 1 }, (i) => { const v = parseFloat(i.value); if (v > 0) { a.cooldownMult = v; touch(); } })));
  const hold = el('input', { type: 'checkbox', checked: !!a.hold }); hold.onchange = () => { a.hold = hold.checked; touch(); };
  top.append(...field('Hold pose', hold));
  pane.append(top);
  pane.append(el('label', { textContent: 'Used when the character … (needs)' }));
  const needs = el('div', { className: 'chips' });
  for (const n of NEEDS) {
    const c = el('input', { type: 'checkbox', checked: (a.needs || []).includes(n) });
    c.onchange = () => { a.needs = (a.needs || []).filter((x) => x !== n); if (c.checked) a.needs.push(n); touch(); };
    needs.append(el('label', { className: 'chip' }, c, ' ' + n));
  }
  pane.append(needs);
  pane.append(el('p', { className: 'hint', textContent: 'Each track turns one body part. Keys sit at a time from 0 (start) to 1 (end) and the values are rotations in degrees: x, y, z. Item tracks set how the item points. Click ⏸ to freeze the 3D view at a key.' }));
  for (const role of Object.keys(a.tracks)) {
    const keys = a.tracks[role];
    const box = el('div', { className: 'track' });
    const head = el('div', { className: 'trackhead' }, el('b', { textContent: role }), el('span', { className: 'hint', textContent: ' ' + (ROLE_HELP[role] || '') }));
    const add = el('button', { className: 'small', textContent: '+ key' });
    add.onclick = () => { const f = st.freeze !== null ? st.freeze : 0.5; const k = { t: Math.round(f * 100) / 100, rot: sampleKeys(keys, f) }; keys.push(k); keys.sort((x, y) => x.t - y.t); touch(); renderPane(); };
    const rm = el('button', { className: 'small danger', textContent: 'Remove track' });
    rm.onclick = () => { delete a.tracks[role]; touch(); renderPane(); };
    head.append(add, rm);
    box.append(head);
    keys.forEach((k, ki) => {
      const row = el('div', { className: 'keyrow' });
      row.append(inp({ type: 'number', step: 0.05, min: 0, max: 1, value: +k.t.toFixed(3), title: 'time 0..1' }, (i) => { const v = parseFloat(i.value); if (isFinite(v)) { k.t = Math.min(1, Math.max(0, v)); touch(); } }));
      for (let c = 0; c < 3; c++) row.append(inp({ type: 'number', step: 5, value: +k.rot[c].toFixed(2), title: 'xyz'[c] + ' rotation (degrees)' }, (i) => { const v = parseFloat(i.value); if (isFinite(v)) { k.rot[c] = v; touch(); } }));
      const pz = el('button', { className: 'small', textContent: '⏸', title: 'freeze the view at this key' });
      pz.onclick = () => { st.freeze = k.t; $('frz-on').checked = true; $('freeze').value = k.t; };
      const del = el('button', { className: 'small danger', textContent: '×', title: 'delete key', disabled: keys.length < 2 });
      del.onclick = () => { keys.splice(ki, 1); touch(); renderPane(); };
      row.append(pz, del);
      row.firstChild.onchange = () => { keys.sort((x, y) => x.t - y.t); renderPane(); };
      box.append(row);
    });
    pane.append(box);
  }
  const free = ROLES.filter((r) => !a.tracks[r]);
  if (free.length) {
    const sel = el('select', {}, ...free.map((r) => el('option', { value: r, textContent: `${r} - ${ROLE_HELP[r]}` })));
    const add = el('button', { className: 'small', textContent: 'Add track' });
    add.onclick = () => { a.tracks[sel.value] = [{ t: 0, rot: [0, 0, 0] }, { t: 1, rot: [0, 0, 0] }]; touch(); renderPane(); };
    pane.append(el('div', { className: 'row' }, sel, add));
  }
  const save1 = el('button', { className: 'primary', textContent: 'Save motion' });
  save1.onclick = () => saveAnims(id);
  const dup = el('button', { textContent: 'Duplicate' });
  dup.onclick = () => {
    let n = id + '_copy', i = 2; while (st.anims[n]) n = id + '_copy' + i++;
    const c = JSON.parse(JSON.stringify(a)); c.id = n; c.name = (a.name || id) + ' copy';
    st.anims[n] = c; st.animOrig[n] = '{}'; st.animDirty.add(n); fillEquipAndAnims(); st.anim = n; $('anim').value = n; rebuild(); renderPane(); toast(`Created ${n}. Use it by adding "${n}" to a skill's "anim" list.`);
  };
  const rev = el('button', { className: 'danger', textContent: 'Revert' });
  rev.onclick = () => { if (st.animOrig[id] && st.animOrig[id] !== '{}') { const o = JSON.parse(st.animOrig[id]); for (const k of Object.keys(a)) delete a[k]; Object.assign(a, o); st.animDirty.delete(id); renderPane(); } };
  pane.append(el('div', { className: 'row' }, save1, dup, rev));
}

/* v30: how heroes stand, breathe and walk: the numbers of data/motion.json */
const MOTION = {
  stand: ['Standing', { ahead: 'front foot ahead (m)', behind: 'rear foot behind (m)', wide: 'feet apart (m)', sink: 'knees bent (m)', heel: 'rear heel up (°)', lean: 'leaning forward (°)', turn: 'shoulders turned (°)' }],
  breathe: ['Breathing', { time: 'one breath (s)', rise: 'chest up and down (m)', chest: 'chest tilt (°)', arms: 'arms (°)' }],
  walk: ['Walking', { stride: 'step length (m)', ground: 'share of a step on the ground', lift: 'foot height (m)', bob: 'body up and down (m)', sink: 'knees bent (m)', lean: 'leaning forward (°)', twist: 'shoulders twist (°)', arms: 'arm swing (°)', elbow: 'elbows bent at least (°)' }],
  hang: ['Hair and cloth', { spring: 'how fast it swings', damp: 'how soon it comes to rest (0..1)', tip: 'speed of the tips (0..1)', gravity: 'pull downwards (0..1)', left: 'left behind when moving (0..1)', air: 'blown back when running', turn: 'left behind when turning (0..1)', flutter: 'flutter in the wind', breeze: 'moves while standing', max: 'furthest swing (°)', ahead: 'furthest to the front (°)', inward: 'into the body (°)' }],
};
function renderMotion(pane) {
  const M = st.motion, num = (o, k, i) => { const get = () => (i === undefined ? o[k] : o[k][i]), e = el('input', { type: 'number', step: Math.abs(get() || 0) < 1 && i === undefined ? 0.01 : 1, value: get() === undefined ? 0 : get() }); e.oninput = () => { const v = parseFloat(e.value); if (!isFinite(v)) return; if (i === undefined) o[k] = v; else o[k][i] = v; st.motionDirty = true; if (model && model.rig) model.rig.sMain = null; $('status').textContent = 'motion.json unsaved'; }; return e; };
  pane.append(el('h4', { textContent: 'How heroes stand and walk' }), el('p', { className: 'hint', textContent: 'For every hero and mercenary (data/motion.json). Choose "Stand" or "Walk" under the view and what the hands hold; changes show at once.' }));
  for (const [g, [title, names]] of Object.entries(MOTION)) { const box = el('div', { className: 'grid2' }); M[g] = M[g] || {}; for (const k in names) box.append(...field(names[k], num(M[g], k))); pane.append(el('b', { textContent: title }), box); }
  for (const g of ['stand', 'walk']) if (M.heels) { const F = (M.heels.feet = M.heels.feet || {}), box = el('div', { className: 'grid2' }), H = (M.heels[g] = M.heels[g] || {}), Q = (F[g] = F[g] || {}); for (const k in H) box.append(...field(MOTION[g][1][k] || k, num(H, k))); for (const k in Q) box.append(...field({ heel: 'rear heel up (°)', toeUp: 'toes up on landing (°)', pushOff: 'heel up behind (°, below 0)' }[k] || k, num(Q, k))); pane.append(el('b', { textContent: g === 'stand' ? 'Standing in high heels' : 'Walking in high heels' }), box); } // v59
  const kind = (id) => { const it = st.items[id]; return it ? it.kind + (it.twoHanded ? '2' : '') : 'none'; }, of = (T, id) => { const k = kind(id); return T[k] ? k : st.items[id] && T[st.items[id].kind] ? st.items[id].kind : 'default'; };
  const mk = of(M.main, st.eq.mainHand), ok = of(M.off, st.eq.offHand), free = !st.eq.offHand && M.main[mk].free;
  for (const [title, P] of [[`Main hand (${mk})`, M.main[mk]], [free ? `Off hand (free, with ${mk})` : `Off hand (${ok})`, free || M.off[ok]]]) {
    const box = el('div', { className: 'grid2' }); P.arm = P.arm || [0, 0, 0];
    ['away from the body (°)', 'inwards (°)', 'forwards (°)'].forEach((n, i) => box.append(...field('Arm ' + n, num(P, 'arm', i))));
    for (const [k, n] of [['elbow', 'Elbow bent (°)'], ['swing', 'Swings when walking (0..1)'], ['level', 'Item keeps level (0..1)'], ['tilt', 'Item tilt (°)']]) box.append(...field(n, num(P, k)));
    pane.append(el('b', { textContent: title }), box);
  }
  const b = el('button', { className: 'primary', textContent: 'Save motion.json' });
  b.onclick = async () => {
    const text = fmt(M) + '\n';
    if (!st.dataDir) { download('motion.json', text); toast('Downloaded motion.json - put it in data/'); return; }
    try { const w = await (await st.dataDir.getFileHandle('motion.json', { create: true })).createWritable(); await w.write(text); await w.close(); st.motionDirty = false; $('status').textContent = ''; await refreshBundle(); toast('Saved motion.json · data/bundle.bin rebuilt'); } catch (e) { toast('Could not write motion.json: ' + e.message, true); }
  };
  pane.append(el('div', { className: 'row' }, b));
}

function sampleKeys(keys, t) {
  if (t <= keys[0].t) return keys[0].rot.slice();
  for (let i = 0; i < keys.length - 1; i++) {
    const A = keys[i], B = keys[i + 1];
    if (t <= B.t) { const u = (t - A.t) / Math.max(1e-6, B.t - A.t); return A.rot.map((v, c) => +(v + (B.rot[c] - v) * u).toFixed(2)); }
  }
  return keys[keys.length - 1].rot.slice();
}

/** Write changed motions into data/animations (or download them when the browser cannot write files). */
async function saveAnims(onlyId) {
  const ids = onlyId ? [onlyId] : [...st.animDirty];
  for (const id of ids) {
    const a = st.anims[id]; if (!a) continue;
    const out = JSON.parse(JSON.stringify(a)); out.id = id;
    for (const k of Object.keys(out.tracks)) out.tracks[k].sort((x, y) => x.t - y.t);
    const text = fmt(out) + '\n', name = st.animFiles[id] || id + '.json';
    if (st.animDir) {
      try {
        if (st.animDir.requestPermission && (await st.animDir.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('write permission was not granted');
        const fh = await st.animDir.getFileHandle(name, { create: true });
        const w = await fh.createWritable(); await w.write(text); await w.close();
        st.animFiles[id] = name; st.animDirty.delete(id); st.animOrig[id] = JSON.stringify(a);
        toast(`Saved motion ${name}`);
      } catch (e) { toast('Could not write the motion: ' + e.message, true); }
    } else { download(name, text); st.animDirty.delete(id); toast(`Downloaded ${name} - put it in data/animations/`); }
  }
  $('status').textContent = st.animDirty.size ? `${st.animDirty.size} motion(s) unsaved` : '';
  if (st.animDir && ids.length) await refreshBundle();
}

function renderPane() {
  const pane = $('pane'); pane.textContent = '';
  for (const t of ['part', 'model', 'json', 'anim']) $('t-' + t).classList.toggle('on', st.tab === t);
  if (st.tab === 'part') renderPart(pane); else if (st.tab === 'model') renderModel(pane); else if (st.tab === 'anim') renderAnim(pane); else renderJson(pane);
}

/* ---------------------------------------------------------------- actions */

function newPart() { return { name: 'part', shape: 'box', size: [0.3, 0.3, 0.3], pos: [0, 0.5, 0], color: '#9aa4b5' }; }

function addPart(asChild) {
  const spec = cur(); if (!spec || spec.gltf) return;
  spec.parts = spec.parts || [];
  const sel = getPart(st.sel);
  if (asChild && sel) { sel.children = sel.children || []; sel.children.push(newPart()); st.sel = [...st.sel, sel.children.length - 1]; if (sel.children.length === 1 && !sel.shape) { /* group */ } }
  else if (sel && st.sel.length) { const l = listOf(st.sel); l.splice(st.sel[st.sel.length - 1] + 1, 0, newPart()); st.sel = [...st.sel.slice(0, -1), st.sel[st.sel.length - 1] + 1]; }
  else { spec.parts.push(newPart()); st.sel = [spec.parts.length - 1]; }
  commit();
}

function dupPart(mirror) {
  const p = getPart(st.sel); if (!p) return;
  const c = clone(p);
  const flip = (q) => {
    if (Array.isArray(q.pos)) q.pos[2] = -q.pos[2];
    if (Array.isArray(q.offset)) q.offset[2] = -q.offset[2];
    if (Array.isArray(q.rot)) { q.rot[0] = -q.rot[0]; q.rot[1] = -q.rot[1]; }
    if (Array.isArray(q.blockRot)) { q.blockRot[0] = -q.blockRot[0]; q.blockRot[1] = -q.blockRot[1]; }
    // smooth shapes: their points are mirrored too
    if (q.shape === 'loft' || q.shape === 'torso') { for (const r of q.rings || []) if (r[4]) r[4] = -r[4]; if (Array.isArray(q.arc)) q.arc = [-q.arc[1], -q.arc[0]]; }
    if (q.shape === 'patch') { for (const r of q.points || []) r[0] = -r[0]; if (Array.isArray(q.on)) q.on[2] = -q.on[2]; }
    if (q.shape === 'lock') { if (Array.isArray(q.out)) q.out[2] = -q.out[2]; else { const s = q.side || [0, 0, 1]; q.side = [-s[0], -s[1], s[2]]; } }
    if (q.shape === 'ribbon' || q.shape === 'tube' || q.shape === 'lock') for (const r of q.points || []) r[2] = -r[2];
    if (q.shape === 'ribbon') { const s = q.side || [0, 0, 1]; q.side = [-s[0], -s[1], s[2]]; }
    for (const k of q.children || []) flip(k);
  };
  if (mirror) {
    flip(c);
    const sw = (s) => /L/.test(s) ? s.replace(/L(?!.*L)/, 'R') : s.replace(/R(?!.*R)/, 'L');
    const rn = (q) => { if (q.name) q.name = sw(q.name); if (q.anim) q.anim = sw(q.anim); for (const k of q.children || []) rn(k); };
    rn(c);
    if (c.name === p.name) c.name += '2';
  } else c.name = (c.name || 'part') + '2';
  const l = listOf(st.sel), i = st.sel[st.sel.length - 1];
  l.splice(i + 1, 0, c);
  st.sel = [...st.sel.slice(0, -1), i + 1];
  commit();
}

function delPart() {
  if (!getPart(st.sel)) return;
  const l = listOf(st.sel), i = st.sel[st.sel.length - 1];
  l.splice(i, 1);
  st.sel = l.length ? [...st.sel.slice(0, -1), Math.min(i, l.length - 1)] : st.sel.slice(0, -1);
  if (st.sel.length && !getPart(st.sel)) st.sel = [];
  commit();
}

function movePart(d) {
  if (!getPart(st.sel)) return;
  const l = listOf(st.sel), i = st.sel[st.sel.length - 1], j = i + d;
  if (j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]];
  st.sel = [...st.sel.slice(0, -1), j];
  commit();
}

function newModel() {
  let n = 1; while (st.models['new_model' + (n > 1 ? n : '')]) n++;
  const id = 'new_model' + (n > 1 ? n : '');
  st.models[id] = { id, note: 'New model. +X is forward, +Z is the right side, +Y is up.', parts: [{ name: 'body', shape: 'box', size: [0.5, 0.9, 0.35], pos: [0, 0.45, 0], color: '#9aa4b5' }] };
  st.dirty.add(id); selectModel(id); frameModel();
}

function dupModel() {
  const spec = cur(); if (!spec) return;
  let id = spec.id + '_copy', n = 2; while (st.models[id]) id = spec.id + '_copy' + n++;
  const c = clone(spec); c.id = id; st.models[id] = c; st.dirty.add(id); selectModel(id);
}

async function delModel() {
  if (!cur()) return;
  if (!confirm(`Delete model "${st.cur}"?` + (st.dir ? ' Its file in the opened folder will be removed too.' : ''))) return;
  if (st.dir) { try { await st.dir.removeEntry(fileOf(st.cur)); await refreshBundle(); } catch (e) { /* not on disk */ } }
  delete st.models[st.cur]; st.dirty.delete(st.cur);
  const ids = Object.keys(st.models).sort();
  if (ids.length) selectModel(ids[0]); else { st.cur = null; refreshAll(); }
}

/* ------------------------------------------------------------------- files */

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const fileOf = (id) => (st.files && st.files[id]) || id + '.json';

async function save() {
  await saveAnims();
  const spec = cur(); if (!spec) return;
  const text = fmt(spec) + '\n';
  if (st.dir) {
    try {
      if (st.dir.requestPermission && (await st.dir.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('write permission was not granted');
      const name = fileOf(spec.id);
      const fh = await st.dir.getFileHandle(name, { create: true });
      const w = await fh.createWritable(); await w.write(text); await w.close();
      st.files[spec.id] = name; toast(`Saving ${name}…`);
      st.dirty.delete(spec.id); refreshAll(); await refreshBundle(); toast(`Saved ${name}${st.dataDir ? ' · data/bundle.bin rebuilt' : ''}`);
    } catch (e) { toast('Could not write the file: ' + e.message, true); }
  } else {
    download(fileOf(spec.id), text);
    st.dirty.delete(spec.id); refreshAll();
    toast(`Downloaded ${fileOf(spec.id)} - put it in data/models/ (open the game folder to save directly).`);
  }
}

/** After a save into the game folder: rewrite data/index.json, data/bundle.bin and sw.js's version (same as the other editors). */
async function refreshBundle() {
  if (!st.dataDir) return;
  try { source.data = st.dataDir; source.root = st.rootDir; source.writable = true; await rebuildBundle(); } catch (e) { toast('Saved, but data/bundle.bin could not be rebuilt: ' + e.message + ' (run node tools/build.js)', true); }
}

/* The game folder can be picked as the game root, as its data folder, or as data/models itself. */
async function findDataDirs(root) {
  const sub = async (d, name) => { try { return await d.getDirectoryHandle(name); } catch (e) { return null; } };
  let data = await sub(root, 'data');
  if (!data && (await sub(root, 'models'))) data = root;
  const models = data ? await sub(data, 'models') : root; // a folder without a models subfolder is taken to be the models folder itself
  return { data, models, items: data ? await sub(data, 'items') : null, animations: data ? await sub(data, 'animations') : null };
}

async function readJsonDir(dir, accept) {
  const out = {}, files = {};
  if (!dir) return { out, files };
  for await (const [name, h] of dir.entries()) {
    if (h.kind !== 'file' || !name.toLowerCase().endsWith('.json')) continue;
    try {
      const o = JSON.parse((await (await h.getFile()).text()).replace(/^﻿/, ''));
      if (o && accept(o)) { o.id = o.id || name.replace(/\.json$/i, ''); out[o.id] = o; files[o.id] = name; }
    } catch (e) { console.warn('skipped', name, e.message); }
  }
  return { out, files };
}

function useGameData(models, files, items, anims, label, dir) {
  const keep = st.cur; // stay on the model that was open
  st.models = models; st.files = files; st.dir = dir || null; st.dirty.clear(); st.source = label;
  if (items) st.items = items;
  if (anims) st.anims = anims;
  for (const it of Object.values(st.items)) it.grip = it.grip || { pos: [0, 0, 0], rot: [0, 0, 0] };
  for (const a of Object.values(st.anims)) { a.duration = a.duration || 0.4; a.needs = a.needs || []; }
  fillEquipAndAnims();
  const ids = Object.keys(models).sort();
  st.eq = { mainHand: '', offHand: '' };
  st.cur = null;
  if (ids.length) selectModel(ids.includes(keep) ? keep : ids.includes('hero_ranger') ? 'hero_ranger' : ids[0]); else refreshAll();
  $('welcome') && ($('welcome').hidden = !!ids.length);
}

async function loadFolder(root) {
  root = await gameFolder(root); if (!root) return false;
  toast('Reading the folder…');
  const d = await findDataDirs(root);
  st.dataDir = d.data || null; st.rootDir = d.data && d.data !== root ? root : null;
  await readArt(st.rootDir); if (r.textures) r.textures.clear();
  const m = await readJsonDir(d.models, (o) => Array.isArray(o.parts) || typeof o.gltf === 'string');
  const n = Object.keys(m.out).length;
  if (!n) { toast('No model files found. Pick the game folder (the one that contains "data").', true); return false; }
  const it = d.items ? await readJsonDir(d.items, (o) => typeof o.model === 'string') : null;
  const an = d.animations ? await readJsonDir(d.animations, (o) => o && typeof o.tracks === 'object') : null;
  try { st.motion = d.data ? JSON.parse(await (await (await d.data.getFileHandle('motion.json')).getFile()).text()) : st.motion; } catch (e) { /* an older game folder: built-in numbers */ }
  useGameData(m.out, m.files, it ? it.out : null, an ? an.out : null, 'folder: ' + root.name, d.models);
  st.animDir = d.animations || null; st.animFiles = an ? an.files : {}; st.animDirty.clear(); st.animOrig = {};
  toast(`Opened ${n} models${it ? `, ${Object.keys(it.out).length} items` : ''}${an ? `, ${Object.keys(an.out).length} animations` : ''}. Save writes straight into ${d.models.name}/.`);
  return true;
}

/* remember the last folder (browsers keep the permission handle in IndexedDB) */
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('isorpg-model-editor', 1); r.onupgradeneeded = () => r.result.createObjectStore('h'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function rememberFolder(handle) { try { const db = await idb(); db.transaction('h', 'readwrite').objectStore('h').put(handle, 'last'); } catch (e) { /* not available */ } }
async function lastFolder() { try { const db = await idb(); return await new Promise((res) => { const q = db.transaction('h').objectStore('h').get('last'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } }

async function openFolder() {
  if (!window.showDirectoryPicker) { $('f-dir').click(); return; }
  try {
    const dir = await window.showDirectoryPicker({ mode: 'readwrite' });
    if (await loadFolder(dir)) rememberFolder(dir);
  } catch (e) { const m = folderError(e); if (m) toast(m, true); }
}

async function reopenFolder() {
  const h = await lastFolder();
  if (!h) { toast('No folder remembered yet.', true); return; }
  try {
    if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') { toast('Permission was not granted.', true); return; }
    await loadFolder(h);
  } catch (e) { toast(e.message, true); }
}

/* browsers without the folder API (Firefox): load a whole folder read-only, edits are downloaded */
async function loadFolderFiles(files) {
  const pick = (dirName) => files.filter((f) => { const p = (f.webkitRelativePath || '').split('/'); return p.includes(dirName) && f.name.toLowerCase().endsWith('.json') && p[p.length - 2] === dirName; });
  const read = async (list, accept) => { const out = {}, fl = {}; for (const f of list) { try { const o = JSON.parse((await f.text()).replace(/^﻿/, '')); if (o && accept(o)) { o.id = o.id || f.name.replace(/\.json$/i, ''); out[o.id] = o; fl[o.id] = f.name; } } catch (e) { /* skip */ } } return { out, fl }; };
  const m = await read(pick('models'), (o) => Array.isArray(o.parts) || typeof o.gltf === 'string');
  if (!Object.keys(m.out).length) { toast('No models found. Pick the game folder (the one that contains "data").', true); return; }
  const it = await read(pick('items'), (o) => typeof o.model === 'string');
  const an = await read(pick('animations'), (o) => o && typeof o.tracks === 'object');
  const mo = files.find((f) => f.name === 'motion.json'); if (mo) try { st.motion = JSON.parse(await mo.text()); } catch (e) { /* built-in numbers */ }
  useGameData(m.out, m.fl, Object.keys(it.out).length ? it.out : null, Object.keys(an.out).length ? an.out : null, 'folder (read-only)', null);
  st.animDir = null; st.animFiles = an.fl; st.animDirty.clear(); st.animOrig = {};
  toast(`Opened ${Object.keys(m.out).length} models. This browser cannot write files: Save downloads the .json, copy it into data/models/.`);
}

async function importFiles(files) {
  let n = 0;
  for (const f of files) {
    try {
      const o = JSON.parse((await f.text()).replace(/^﻿/, ''));
      if (!o || (!Array.isArray(o.parts) && !o.gltf)) throw new Error('no "parts" list');
      o.id = o.id || f.name.replace(/\.json$/i, '');
      st.models[o.id] = o; st.dirty.add(o.id); n++; st.cur = o.id;
    } catch (e) { toast(`${f.name}: ${e.message}`, true); }
  }
  if (n) { selectModel(st.cur); st.dirty.add(st.cur); refreshAll(); toast(`Imported ${n} model(s).`); }
}

/* ---------------------------------------------------------------- startup */

function setView(v) {
  const P = { iso: [Math.PI / 4, Math.atan(1 / Math.SQRT2)], front: [0, 0.001], side: [Math.PI / 2, 0.001], back: [Math.PI, 0.001], top: [Math.PI / 4, 1.5] }[v];
  st.yaw = P[0]; st.pitch = P[1];
}

/** Click in the view: select the part under the pointer. */
function pick(e) {
  const c = $('gl'), b = c.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 2 - 1, y = 1 - ((e.clientY - b.top) / b.height) * 2;
  if (!model || cur().gltf) return;
  let best = Infinity, hit = null; const m = mat4.create();
  const walk = (n, part) => {
    if (n.part) part = n.part;
    if (n.mesh && part) {
      mat4.multiply(m, r.viewProj, n.world); const P = n.mesh.geo.pos, q = [];
      for (let i = 0; P && i < n.mesh.geo.count; i += 3) {
        for (let k = 0; k < 3; k++) { const a = P[(i + k) * 3], d = P[(i + k) * 3 + 1], f = P[(i + k) * 3 + 2]; q[k * 3] = m[0] * a + m[4] * d + m[8] * f + m[12]; q[k * 3 + 1] = m[1] * a + m[5] * d + m[9] * f + m[13]; q[k * 3 + 2] = m[2] * a + m[6] * d + m[10] * f + m[14]; }
        const D = (q[4] - q[7]) * (q[0] - q[6]) + (q[6] - q[3]) * (q[1] - q[7]); if (Math.abs(D) < 1e-12) continue;
        const u = ((q[4] - q[7]) * (x - q[6]) + (q[6] - q[3]) * (y - q[7])) / D, v = ((q[7] - q[1]) * (x - q[6]) + (q[0] - q[6]) * (y - q[7])) / D;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = u * q[2] + v * q[5] + (1 - u - v) * q[8]; if (z < best) { best = z; hit = part; }
      }
    }
    for (const k of n.children) walk(k, part);
  };
  walk(model.root, null);
  const find = (l, path) => { for (let i = 0; i < (l || []).length; i++) { if (l[i] === hit) return [...path, i]; const f = find(l[i].children, [...path, i]); if (f) return f; } return null; };
  st.sel = (hit && find(cur().parts, [])) || []; st.tab = 'part'; renderTree(); renderPane();
  const s = document.querySelector('#tree .pn.sel'); if (s) s.scrollIntoView({ block: 'center' });
}

function setupInput() {
  const pn = $('pane'); pn.addEventListener('pointerover', (e) => { st.hoverEl = e.target; }); pn.addEventListener('pointerleave', () => { st.hoverEl = null; });
  const c = $('gl');
  let drag = null;
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey, far: 0 }; });
  c.addEventListener('pointerup', (e) => { if (drag && drag.far < 5 && !drag.pan) pick(e); drag = null; });
  c.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(dx) + Math.abs(dy);
    if (drag.pan) { const k = (st.zoom * 2) / c.clientHeight, u = Math.max(0.2, Math.cos(st.pitch)); st.target[1] += (dy * k) / u; st.target[0] -= dx * k * Math.sin(st.yaw); st.target[2] += dx * k * Math.cos(st.yaw); }
    else { st.yaw -= dx * 0.008; st.pitch = Math.max(0.001, Math.min(1.5, st.pitch + dy * 0.006)); }
  });
  c.addEventListener('wheel', (e) => { st.zoom = Math.max(0.06, Math.min(30, st.zoom * Math.exp(e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); }
    else if (e.key === 'Delete') delPart();
  });
  window.addEventListener('beforeunload', (e) => { if (st.dirty.size || st.animDirty.size || st.motionDirty) { e.preventDefault(); e.returnValue = ''; } });
}

function fillEquipAndAnims() {
  const an = $('anim');
  const keep = an.value;
  an.textContent = '';
  an.append(Object.assign(document.createElement('option'), { value: 'none', textContent: 'Pose: still' }), Object.assign(document.createElement('option'), { value: 'stand', textContent: 'Stand (ready)' }), Object.assign(document.createElement('option'), { value: 'walk', textContent: 'Walk' }));
  for (const [id, a] of Object.entries(st.anims)) an.append(Object.assign(document.createElement('option'), { value: id, textContent: `${a.name}${a.hold ? ' (hold)' : ''}` }));
  if (st.anims[keep] || keep === 'walk' || keep === 'stand') an.value = keep; else { an.value = 'none'; st.anim = 'none'; }
  for (const slot of ['mainHand', 'offHand']) {
    const sel = $('eq-' + slot);
    sel.textContent = '';
    sel.append(Object.assign(document.createElement('option'), { value: '', textContent: slot === 'mainHand' ? 'Main hand: empty' : 'Off hand: empty' }));
    for (const it of Object.values(st.items)) if (it.slot === slot) sel.append(Object.assign(document.createElement('option'), { value: it.id, textContent: it.name }));
    sel.onchange = () => { st.eq[slot] = sel.value; if (slot === 'mainHand' && st.items[sel.value] && st.items[sel.value].twoHanded) { st.eq.offHand = ''; $('eq-offHand').value = ''; } rebuild(); if (st.tab === 'anim' && !curAnim()) renderPane(); };
  }
}

/** Take models, items and motions from the live data the editors share (server: read-only). */
function fromFiles(dir, accept) {
  const out = {}, files = {};
  for (const [p, o] of Object.entries(source.files)) {
    if (!p.startsWith(dir + '/') || !o || !accept(o)) continue;
    const name = p.slice(dir.length + 1), id = o.id || name.replace(/\.json$/, '');
    out[id] = clone(o); out[id].id = id; files[id] = name;
  }
  return { out, files };
}
function useServerData() {
  const m = fromFiles('models', (o) => Array.isArray(o.parts) || typeof o.gltf === 'string');
  const it = fromFiles('items', (o) => typeof o.model === 'string');
  const an = fromFiles('animations', (o) => o && typeof o.tracks === 'object');
  if (source.files['motion.json']) st.motion = clone(source.files['motion.json']);
  useGameData(m.out, m.files, it.out, an.out, 'server (read-only: Save downloads)', null);
  st.animDir = null; st.animFiles = an.files; st.animDirty.clear(); st.animOrig = {};
  $('status').textContent = `${Object.keys(m.out).length} models from the server · open the game folder to save into it`;
}

function boot() {
  try { initGL(); } catch (e) { document.body.innerHTML = '<p style="padding:30px;font:16px system-ui;color:#fff">WebGL is not available: ' + e.message + '</p>'; return; }
  st.models = {}; st.files = {}; st.items = {}; st.anims = {};
  fillEquipAndAnims();
  $('freeze').oninput = () => { st.freeze = $('freeze').value === '' || $('frz-on').checked === false ? null : +$('freeze').value; };
  $('frz-on').onchange = () => { st.freeze = $('frz-on').checked ? +$('freeze').value : null; };
  $('b-folder').onclick = openFolder;
  $('b-reopen').onclick = reopenFolder;
  $('f-dir').onchange = (e) => { loadFolderFiles([...e.target.files]); e.target.value = ''; };
  $('w-open').onclick = openFolder;
  $('w-reopen').onclick = reopenFolder;
  $('b-import').onclick = () => $('f-import').click();
  $('f-import').onchange = (e) => { importFiles([...e.target.files]); e.target.value = ''; };
  $('b-save').onclick = save;
  $('b-dl').onclick = () => { const s = cur(); if (s) download(s.id + '.json', fmt(s) + '\n'); };
  $('b-undo').onclick = undo; $('b-redo').onclick = redo;
  $('m-new').onclick = newModel; $('m-dup').onclick = dupModel; $('m-del').onclick = delModel;
  $('m-filter').oninput = renderModels;
  $('p-add').onclick = () => addPart(true); $('p-sib').onclick = () => addPart(false);
  $('p-dup').onclick = () => dupPart(false); $('p-mir').onclick = () => dupPart(true);
  $('p-up').onclick = () => movePart(-1); $('p-dn').onclick = () => movePart(1); $('p-del').onclick = delPart;
  for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => setView(b.dataset.view);
  $('anim').onchange = () => { st.anim = $('anim').value; st.t = 0; rebuild(); if (st.tab === 'anim') renderPane(); };
  for (const t of ['part', 'model', 'json', 'anim']) $('t-' + t).onclick = () => { st.tab = t; renderPane(); };
  setupInput();
  $('welcome').hidden = true;
  refreshAll();
  requestAnimationFrame(loop);
  // the game's live data, straight from the server the editor is opened from (no copy is packed into the editor)
  autoLoad().then((ok) => { if (ok) useServerData(); else $('welcome').hidden = false; });
}

boot();
window.__editor = { st, getPart, cur };

