import { Renderer } from '../js/gl/renderer.js';
import { ModelLibrary, updateWorld, animate } from '../js/gl/model.js';
import { mat4 } from '../js/gl/math.js';
import { fromPart } from '../js/gl/geometry.js';
import { source, autoLoad, rebuildBundle } from './common.js';
// Model editor: view and edit data/models/*.json with the game's own renderer.






const $ = (id) => document.getElementById(id);
const clone = (o) => JSON.parse(JSON.stringify(o));
const SHAPES = ['box', 'sphere', 'cylinder', 'cone', 'ico', 'octa', 'torus'];
const ANIMS = ['', 'legL', 'legR', 'armL', 'armR', 'weapon'];
const SHAPE_FIELDS = {
  box: [['size', 3, [1, 1, 1], 0.01]],
  sphere: [['radius', 1, 0.5, 0.01], ['detail', 1, 8, 1]],
  cylinder: [['radiusTop', 1, 0.5, 0.01], ['radiusBottom', 1, 0.5, 0.01], ['height', 1, 1, 0.01], ['detail', 1, 8, 1]],
  cone: [['radius', 1, 0.5, 0.01], ['height', 1, 1, 0.01], ['detail', 1, 8, 1]],
  ico: [['radius', 1, 0.5, 0.01], ['detail', 1, 0, 1]],
  octa: [['radius', 1, 0.5, 0.01]],
  torus: [['radius', 1, 0.5, 0.01], ['tube', 1, 0.1, 0.01], ['detail', 1, 16, 1]],
};
const ALL_SHAPE_KEYS = ['size', 'radius', 'radiusTop', 'radiusBottom', 'height', 'detail', 'tube'];

/* ------------------------------------------------------------------ state */

const st = {
  models: {},          // id -> spec
  dirty: new Set(),    // ids changed since the last save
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

function rebuild() {
  const spec = st.models[st.cur];
  lib.setData(st.models, '');
  model = spec ? lib.build(spec) : null;
  if (model) for (const slot of ['mainHand', 'offHand']) lib.attachItem(model, slot, st.items[st.eq[slot]] || null);
  if (model) {
    // remember which part each node belongs to, so the selected part can be highlighted
    const tag = (node, parts, off) => parts.forEach((p, i) => {
      const pn = node.children[i + off]; if (!pn) return;
      pn.part = p;
      tag(pn, p.children || [], fromPart(p) ? 1 : 0);
    });
    if (!spec.gltf) tag(model.root, spec.parts || [], 0);
  }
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
  const walk = st.t * 8;
  const A = st.anims[st.anim];
  let act = null, hold = null;
  if (A && A.hold) hold = A;
  else if (A) { const ph = st.freeze !== null ? st.freeze : Math.min(1, (st.t % (A.duration + 0.6)) / A.duration); act = ph >= 1 && st.freeze === null ? null : { anim: A, t: ph }; }
  animate(model, { walk, move: st.anim === 'walk' ? 1 : 0, atk: -1, windup: 0, block: hold ? 1 : 0, act, hold });
  if (model.bodyRot) { model.root.rot[0] = model.bodyRot[0]; model.root.rot[1] = model.bodyRot[1]; model.root.rot[2] = model.bodyRot[2]; } else { model.root.rot[0] = model.root.rot[1] = model.root.rot[2] = 0; }
  updateWorld(model.root, mat4.create());
  const selPart = getPart(st.sel);
  const walkNodes = (n) => {
    if (n.mesh) {
      const on = selPart && n.parent && n.parent.part === selPart;
      r.draw(n.mesh.geo, n.world, n.mesh.color, { glow: n.mesh.glow, alpha: n.mesh.alpha, flash: on ? [0.28, 0.2, 0.02] : [0, 0, 0] });
    }
    for (const c of n.children) { c.parent = n; walkNodes(c); }
  };
  walkNodes(model.root);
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
  refreshAll(false);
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
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.style.display = 'none'; }, 2600);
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
  const box = $('tree'); box.textContent = '';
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
    d.onclick = () => { st.sel = pp; renderTree(); renderPane(); };
    box.append(d);
    if (p.children) walk(p.children, pp, depth + 1);
  });
  walk(spec.parts || [], [], 0);
}

function refreshAll(rebuildModel = true) {
  if (rebuildModel) rebuild();
  else rebuild();
  renderModels(); renderTree(); renderPane();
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
  const wrap = el('div', { className: n === 3 ? 'v3' : n === 2 ? 'v2' : '' });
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
    inp.onchange = () => commit();
    wrap.append(inp);
  }
  return wrap;
}

function tidy(part) {
  const z = (k, d) => { if (Array.isArray(part[k]) && part[k].every((v, i) => v === d[i])) delete part[k]; };
  z('pos', [0, 0, 0]); z('rot', [0, 0, 0]); z('offset', [0, 0, 0]);
}

function field(label, node) { return [el('label', { textContent: label }), node]; }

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
    pane.append(el('div', { className: 'fieldset' }, el('b', {}, 'Shape'), gs));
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
    gl2.append(...field('Colour', el('div', { style: 'display:flex;gap:6px' }, col, hex)));
    const glow = el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: p.glow || 0 });
    glow.oninput = () => { if (+glow.value) p.glow = +glow.value; else delete p.glow; rebuild(); };
    glow.onchange = () => commit();
    gl2.append(...field('Glow', glow));
    const al = el('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: p.alpha === undefined ? 1 : p.alpha });
    al.oninput = () => { if (+al.value < 1) p.alpha = +al.value; else delete p.alpha; rebuild(); };
    al.onchange = () => commit();
    gl2.append(...field('Opacity', al));
    // v18: a texture wrapped on the part (no UVs needed: it is projected from three sides). It multiplies the colour.
    const known = new Set(['art/textures/bricks.svg', 'art/textures/planks.svg', 'art/textures/stone.svg', 'art/textures/scales.svg']);
    const walkT = (ps) => { for (const q of ps || []) { if (typeof q.texture === 'string' && !q.texture.startsWith('data:')) known.add(q.texture); walkT(q.children); } };
    for (const m of Object.values(st.models)) if (m) walkT(m.parts);
    const dl = el('datalist', { id: 'tex-list' }, ...[...known].sort().map((v) => el('option', { value: v })));
    const tx = el('input', { type: 'text', value: p.texture || '', placeholder: '(none) e.g. art/textures/bricks.svg' }); tx.setAttribute('list', 'tex-list');
    tx.onchange = () => { const v = tx.value.trim(); if (v) p.texture = v; else { delete p.texture; delete p.texScale; delete p.texStrength; } commit(); };
    gl2.append(...field('Texture', el('div', { style: 'display:flex;gap:6px;min-width:0' }, tx, dl)));
    if (p.texture) {
      const ts = el('input', { type: 'number', min: 0.05, step: 0.05, value: p.texScale === undefined ? 1 : p.texScale, style: 'width:70px' });
      ts.onchange = () => { if (+ts.value > 0 && +ts.value !== 1) p.texScale = +ts.value; else delete p.texScale; commit(); };
      gl2.append(...field('Repeats / m', ts));
      const tst = el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: p.texStrength === undefined ? 1 : p.texStrength });
      tst.onchange = () => { if (+tst.value < 1) p.texStrength = +tst.value; else delete p.texStrength; commit(); };
      gl2.append(...field('Strength', tst));
      gl2.append(el('span'), el('button', { className: 'small', textContent: 'Use on every part of this model', onclick: () => { const t = { texture: p.texture, texScale: p.texScale, texStrength: p.texStrength }; const all = (ps) => { for (const q of ps || []) { if (q.shape) { q.texture = t.texture; if (t.texScale !== undefined) q.texScale = t.texScale; else delete q.texScale; if (t.texStrength !== undefined) q.texStrength = t.texStrength; else delete q.texStrength; } all(q.children); } }; all(spec.parts); commit(); } }));
    }
    pane.append(el('div', { className: 'fieldset' }, el('b', {}, 'Look'), gl2,
      el('div', { className: 'note' }, 'Texture: a picture file (SVG best, also PNG / JPG) from the game\'s art/textures folder, or draw one in the Icons & textures editor. It is tinted by the colour above, so light grey textures work best.')));
  }

  const ga = el('div', { className: 'grid2' });
  const an = el('select');
  for (const a of ANIMS) an.append(el('option', { value: a, textContent: a || '(none)', selected: (p.anim || '') === a }));
  an.onchange = () => { if (an.value) p.anim = an.value; else delete p.anim; commit(); };
  ga.append(...field('Animation', an));
  if (p.anim === 'weapon') ga.append(...field('Swing from/to °', numRow(p, 'swing', 2, [-60, 70], 1)));
  const hasBR = Array.isArray(p.blockRot);
  const brc = el('input', { type: 'checkbox', checked: hasBR });
  brc.onchange = () => { if (brc.checked) p.blockRot = (p.rot || [0, 0, 0]).slice(); else delete p.blockRot; commit(); };
  ga.append(...field('Guard pose', brc));
  if (hasBR) ga.append(...field('Guard rot °', numRow(p, 'blockRot', 3, [0, 0, 0], 1)));
  pane.append(el('div', { className: 'fieldset' }, el('b', {}, 'Animation'), ga,
    el('div', { className: 'note' }, 'legL/legR/armL/armR swing while walking, "weapon" swings when attacking. Guard pose is the rotation this part blends to while blocking. Try the pose menu above the view.')));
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

const ROLES = ['armL', 'armR', 'legL', 'legR', 'mainHand', 'offHand', 'root'];
const ROLE_HELP = { armL: 'left arm', armR: 'right arm', legL: 'left leg', legR: 'right leg', mainHand: 'main-hand item (relative to the arm)', offHand: 'off-hand item (relative to the arm)', root: 'whole body turn (degrees)' };
const NEEDS = ['weapon', 'noWeapon', 'oneHanded', 'twoHanded', 'dualWield', 'noDualWield', 'shield', 'noShield'];

const curAnim = () => (st.anims[st.anim] && st.anim !== 'none' && st.anim !== 'walk' ? st.anims[st.anim] : null);
function animTouched(id) {
  if (!st.animOrig[id]) return;
  st.animDirty.add(id);
  $('status').textContent = st.animDirty.size ? `${st.animDirty.size} motion(s) unsaved` : '';
}

function renderAnim(pane) {
  const a = curAnim();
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
  pane.append(el('p', { className: 'hint', textContent: 'Each track turns one body part. Keys sit at a time from 0 (start) to 1 (end) and the values are rotations in degrees: x, y, z. Item tracks are added on top of the arm. Click ⏸ to freeze the 3D view at a key.' }));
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
    st.anims[n] = c; st.animOrig[n] = '{}'; st.animDirty.add(n); fillEquipAndAnims(); st.anim = n; $('anim').value = n; renderPane(); toast(`Created ${n}. Use it by adding "${n}" to a skill's "anim" list.`);
  };
  const rev = el('button', { className: 'danger', textContent: 'Revert' });
  rev.onclick = () => { if (st.animOrig[id] && st.animOrig[id] !== '{}') { const o = JSON.parse(st.animOrig[id]); for (const k of Object.keys(a)) delete a[k]; Object.assign(a, o); st.animDirty.delete(id); renderPane(); } };
  pane.append(el('div', { className: 'row' }, save1, dup, rev));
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
  if (st.dir) { try { await st.dir.removeEntry(st.cur + '.json'); } catch (e) { /* not on disk */ } }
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
      st.files[spec.id] = name;
      st.dirty.delete(spec.id); refreshAll(); await refreshBundle(); toast(`Saved ${name}${st.dataDir ? ' · data/bundle.json rebuilt' : ''}`);
    } catch (e) { toast('Could not write the file: ' + e.message, true); }
  } else {
    download(fileOf(spec.id), text);
    st.dirty.delete(spec.id); refreshAll();
    toast(`Downloaded ${fileOf(spec.id)} - put it in data/models/ (open the game folder to save directly).`);
  }
}

/** After a save into the game folder: rewrite data/index.json, data/bundle.json and sw.js's version (same as the other editors). */
async function refreshBundle() {
  if (!st.dataDir) return;
  try { source.data = st.dataDir; source.root = st.rootDir; source.writable = true; await rebuildBundle(); } catch (e) { toast('Saved, but data/bundle.json could not be rebuilt: ' + e.message + ' (run node tools/build.js)', true); }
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
  st.models = models; st.files = files; st.dir = dir || null; st.dirty.clear(); st.source = label;
  if (items) st.items = items;
  if (anims) st.anims = anims;
  for (const it of Object.values(st.items)) it.grip = it.grip || { pos: [0, 0, 0], rot: [0, 0, 0] };
  for (const a of Object.values(st.anims)) { a.duration = a.duration || 0.4; a.needs = a.needs || []; }
  fillEquipAndAnims();
  const ids = Object.keys(models).sort();
  st.eq = { mainHand: '', offHand: '' };
  st.cur = null;
  if (ids.length) selectModel(ids.includes('hero_ranger') ? 'hero_ranger' : ids[0]); else refreshAll();
  $('welcome') && ($('welcome').hidden = !!ids.length);
}

async function loadFolder(root) {
  const d = await findDataDirs(root);
  st.dataDir = d.data || null; st.rootDir = d.data && d.data !== root ? root : null;
  const m = await readJsonDir(d.models, (o) => Array.isArray(o.parts) || typeof o.gltf === 'string');
  const n = Object.keys(m.out).length;
  if (!n) { toast('No model files found. Pick the game folder (the one that contains "data").', true); return false; }
  const it = d.items ? await readJsonDir(d.items, (o) => typeof o.model === 'string') : null;
  const an = d.animations ? await readJsonDir(d.animations, (o) => o && typeof o.tracks === 'object') : null;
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
  } catch (e) { if (e.name !== 'AbortError') toast(e.message, true); }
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

function setupInput() {
  const c = $('gl');
  let drag = null;
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; });
  c.addEventListener('pointerup', () => { drag = null; });
  c.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (drag.pan) { st.target[1] += dy * (st.zoom * 2) / c.clientHeight; }
    else { st.yaw -= dx * 0.008; st.pitch = Math.max(0.001, Math.min(1.5, st.pitch + dy * 0.006)); }
  });
  c.addEventListener('wheel', (e) => { st.zoom = Math.max(0.3, Math.min(30, st.zoom * Math.exp(e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); }
    else if (e.key === 'Delete') delPart();
  });
  window.addEventListener('beforeunload', (e) => { if (st.dirty.size || st.animDirty.size) { e.preventDefault(); e.returnValue = ''; } });
}

function fillEquipAndAnims() {
  const an = $('anim');
  const keep = an.value;
  an.textContent = '';
  an.append(Object.assign(document.createElement('option'), { value: 'none', textContent: 'Pose: still' }), Object.assign(document.createElement('option'), { value: 'walk', textContent: 'Walk' }));
  for (const [id, a] of Object.entries(st.anims)) an.append(Object.assign(document.createElement('option'), { value: id, textContent: `${a.name}${a.hold ? ' (hold)' : ''}` }));
  if (st.anims[keep] || keep === 'walk') an.value = keep; else { an.value = 'none'; st.anim = 'none'; }
  for (const slot of ['mainHand', 'offHand']) {
    const sel = $('eq-' + slot);
    sel.textContent = '';
    sel.append(Object.assign(document.createElement('option'), { value: '', textContent: slot === 'mainHand' ? 'Main hand: empty' : 'Off hand: empty' }));
    for (const it of Object.values(st.items)) if (it.slot === slot) sel.append(Object.assign(document.createElement('option'), { value: it.id, textContent: it.name }));
    sel.onchange = () => { st.eq[slot] = sel.value; if (slot === 'mainHand' && st.items[sel.value] && st.items[sel.value].twoHanded) { st.eq.offHand = ''; $('eq-offHand').value = ''; } rebuild(); };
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
  $('anim').onchange = () => { st.anim = $('anim').value; st.t = 0; if (st.tab === 'anim') renderPane(); };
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

