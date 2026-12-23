// Skill tree editor: the hero tree (data/skilltree) and the tower trees (data/towertree).
import { $, el, clone, toast, source, autoLoad, wireFolderButtons, saveFiles, resolved, knownStats, openFolder, reopenFolder } from './common.js';
import { nodeCost } from '../js/profile.js';

const GX = 92, GY = 92, PAD = 20;
const st = {
  work: {}, orig: {}, removed: new Set(),
  tree: 'hero', evo: false, cls: '', branch: '', sel: null, link: false,
  undo: [], redo: [], stats: { hero: [], tower: [] },
};

/* ------------------------------------------------------------ data access */
const tableOf = (p) => p.split('/')[0];
const isHero = () => st.tree === 'hero';
const curTable = () => (isHero() ? 'skilltree' : 'towertree');
function pathOf(table, id) { const p = `${table}/${id}.json`; if (st.work[p] && (st.work[p].id || id) === id) return p; for (const [q, n] of Object.entries(st.work)) if (tableOf(q) === table && n.id === id) return q; return null; }
const isDirty = (p) => st.orig[p] !== JSON.stringify(st.work[p]);
const dirtyPaths = () => Object.keys(st.work).filter(isDirty);
const files = () => { const f = { ...source.files }; for (const p of Object.keys(f)) if (/^(skilltree|towertree)\//.test(p)) delete f[p]; return Object.assign(f, st.work); };

function classesOk(n) { return isHero() && st.cls !== 'all' ? !n.classes || n.classes.includes(st.cls) : true; }
function viewPaths() {
  return Object.keys(st.work).filter((p) => {
    const n = st.work[p];
    if (isHero()) return tableOf(p) === 'skilltree' && classesOk(n) && (n.branch || '') === st.branch;
    return tableOf(p) === 'towertree' && n.tree === st.tree && !!n.evolution === st.evo;
  });
}

function load() {
  st.work = {}; st.orig = {}; st.removed.clear(); st.undo = []; st.redo = [];
  for (const [p, o] of Object.entries(source.files)) if (/^(skilltree|towertree)\//.test(p) && o) { st.work[p] = clone(o); st.orig[p] = JSON.stringify(o); }
  st.stats = knownStats(source.files);
  fillClasses();
  if (!st.branch) st.branch = (heroBranchList()[0] || {}).id || '';
  $('welcome').hidden = Object.keys(st.work).length > 0;
  if (st.sel && !st.work[st.sel]) st.sel = null;
  render();
}

/* --------------------------------------------------------------- history */
function snap() { return JSON.stringify({ w: st.work, r: [...st.removed] }); }
function change(fn, rerender = true) {
  st.undo.push(snap()); if (st.undo.length > 200) st.undo.shift(); st.redo = [];
  fn();
  if (rerender) render(); else { renderTrees(); renderChecks(); }
}
function restore(s) { const o = JSON.parse(s); st.work = o.w; st.removed = new Set(o.r); if (st.sel && !st.work[st.sel]) st.sel = null; render(); }
function undo() { if (!st.undo.length) return; st.redo.push(snap()); restore(st.undo.pop()); }
function redo() { if (!st.redo.length) return; st.undo.push(snap()); restore(st.redo.pop()); }

/* ---------------------------------------------------------------- lists */
function towerList() {
  const R = safeResolved();
  const ids = new Set(Object.values(st.work).filter((n) => n.tree).map((n) => n.tree));
  for (const id of Object.keys((R && R.towers) || {})) ids.add(id);
  const order = (id) => (id === 'all' ? -1 : ((R && R.towers[id]) || {}).order || 50);
  return [...ids].sort((a, b) => order(a) - order(b) || a.localeCompare(b));
}
let resCache = null, resKey = '';
function safeResolved() {
  const k = snap();
  if (k === resKey) return resCache;
  try { const save = source.files; source.files = files(); resCache = resolved(); source.files = save; } catch (e) { resCache = null; }
  resKey = k; return resCache;
}
// v18: an icon may be a picture file (art/icons/x.svg); the editors sit in editor/, so the path is one folder up
const iconEl = (v) => (/\.(svg|png|jpe?g|webp|gif)$/i.test(v || '') ? el('img', { src: '../' + v, style: 'width:30px;height:30px;object-fit:contain;pointer-events:none', alt: '' }) : (v || '•'));
function towerName(id) { if (id === 'all') return '✦ All towers'; const t = (safeResolved() || {}).towers; const d = t && t[id]; return d ? `${/\.\w+$/.test(d.icon || '') ? '' : d.icon || ''} ${d.name}` : id; }

/** Hero tree branches ("branch" on each node; game.json "heroBranches" gives names and order). */
function heroBranchList() {
  const g = source.files['game.json'] || {}, meta = g.heroBranches || [];
  const ids = new Set(Object.entries(st.work).filter(([p]) => tableOf(p) === 'skilltree').map(([, n]) => n.branch || ''));
  for (const b of meta) ids.add(b.id);
  const order = meta.map((b) => b.id);
  return [...ids].sort((a, b) => ((order.indexOf(a) + 1) || 99) - ((order.indexOf(b) + 1) || 99)).map((id) => ({ id, name: (meta.find((b) => b.id === id) || {}).name || id || '(no branch)', icon: (meta.find((b) => b.id === id) || {}).icon || '' }));
}

function fillClasses() {
  const s = $('cls'), keep = st.cls; s.textContent = '';
  s.append(el('option', { value: 'all', textContent: 'All classes (overlapping)' }));
  const C = Object.entries(source.files).filter(([p, o]) => p.startsWith('classes/') && o).map(([, o]) => o);
  for (const c of C) s.append(el('option', { value: c.id, textContent: c.name || c.id }));
  s.value = [...s.options].some((o) => o.value === keep) ? keep : (C[0] ? C[0].id : 'all'); st.cls = s.value;
  s.onchange = () => { st.cls = s.value; render(); };
}

function renderTrees() {
  const box = $('trees'); box.textContent = '';
  const count = (f) => Object.entries(st.work).filter(([p, n]) => f(p, n));
  const item = (label, tree, evo, list) => {
    const d = list.some(([p]) => isDirty(p));
    box.append(el('div', { className: 'it' + (st.tree === tree && (tree === 'hero' || st.evo === evo) ? ' sel' : ''), onclick: () => { st.tree = tree; st.evo = evo; st.sel = null; render(); } },
      el('span', {}, label), el('span', { className: 'muted' }, d ? el('span', { className: 'dirty' }, '● ') : '', String(list.length))));
  };
  box.append(el('div', { className: 'grp' }, '🦸 Hero tree'));
  for (const b of heroBranchList()) {
    const list = count((p, n) => tableOf(p) === 'skilltree' && (n.branch || '') === b.id);
    const d = list.some(([p]) => isDirty(p));
    box.append(el('div', { className: 'it' + (isHero() && st.branch === b.id ? ' sel' : ''), onclick: () => { st.tree = 'hero'; st.branch = b.id; st.sel = null; render(); } },
      el('span', {}, `${b.icon} ${b.name}`), el('span', { className: 'muted' }, d ? el('span', { className: 'dirty' }, '● ') : '', String(list.length))));
  }
  for (const id of towerList()) {
    box.append(el('div', { className: 'grp' }, towerName(id)));
    item('Primary', id, false, count((p, n) => tableOf(p) === 'towertree' && n.tree === id && !n.evolution));
    if (id !== 'all') item('⚡ Evolution', id, true, count((p, n) => tableOf(p) === 'towertree' && n.tree === id && !!n.evolution));
  }
}

/* ----------------------------------------------------------------- checks */
function overlaps(a, b) {
  if (a.pos[0] !== b.pos[0] || a.pos[1] !== b.pos[1]) return false;
  if (a.tree !== b.tree || !!a.evolution !== !!b.evolution || (a.branch || '') !== (b.branch || '')) return false;
  if (a.classes && b.classes) return a.classes.some((c) => b.classes.includes(c));
  return true;
}
function checks() {
  const out = [], bad = new Set();
  const R = safeResolved();
  if (R) for (const w of R.warnings) if (/^(skilltree|towertree)\//.test(w)) out.push(w);
  const gems = new Set(Object.entries(source.files).filter(([p, o]) => p.startsWith('materials/') && o).map(([, o]) => o.id));
  for (const table of ['skilltree', 'towertree']) {
    const ps = Object.keys(st.work).filter((p) => tableOf(p) === table);
    const ids = new Map(); for (const p of ps) ids.set(st.work[p].id, p);
    const known = new Set(table === 'skilltree' ? st.stats.hero : st.stats.tower);
    for (let i = 0; i < ps.length; i++) {
      const n = st.work[ps[i]];
      if (!Array.isArray(n.pos)) { out.push(`${ps[i]}: no position`); bad.add(ps[i]); continue; }
      for (let k = i + 1; k < ps.length; k++) { const m = st.work[ps[k]]; if (Array.isArray(m.pos) && overlaps(n, m)) { out.push(`${n.id} and ${m.id} share cell ${n.pos.join(',')}`); bad.add(ps[i]); bad.add(ps[k]); } }
      if (!n.cost || !gems.has(n.cost.gem)) { out.push(`${n.id}: unknown gem "${n.cost && n.cost.gem}"`); bad.add(ps[i]); }
      for (const e of n.effects || []) if (!known.has(e.stat)) out.push(`${n.id}: stat "${e.stat}" is not used anywhere else - check the spelling`);
      for (const r of n.requires || []) { const q = ids.get(r); if (!q) { out.push(`${n.id}: requires unknown "${r}"`); bad.add(ps[i]); } else if (table === 'towertree' && (st.work[q].tree !== n.tree)) out.push(`${n.id}: requires "${r}" from another tower's tree`); }
    }
    // loops: a node that (through its requirements) requires itself can never be learned
    const state = {};
    const visit = (id, stack) => {
      if (state[id] === 2) return; if (state[id] === 1) { out.push(`loop: ${[...stack, id].join(' → ')}`); for (const s of stack) bad.add(ids.get(s)); return; }
      state[id] = 1; const n = ids.get(id) && st.work[ids.get(id)];
      for (const r of (n && n.requires) || []) if (ids.has(r)) visit(r, [...stack, id]);
      state[id] = 2;
    };
    for (const id of ids.keys()) visit(id, []);
  }
  return { out, bad };
}
function renderChecks() {
  const { out } = checks();
  $('checks').innerHTML = '';
  if (!out.length) { $('checks').append(el('div', { className: 'okc' }, '✔ No problems found')); return; }
  for (const w of out.slice(0, 200)) $('checks').append(el('div', { className: 'bad' }, w));
}

/* ------------------------------------------------------------------ view */
function gemColor(g) { const m = Object.entries(source.files).find(([p, o]) => p === `materials/${g}.json` || (p.startsWith('materials/') && o && o.id === g)); return (m && m[1].color) || '#fff'; }

function render() {
  renderTrees(); renderChecks(); renderView(); renderPane(); renderSummary();
}

function renderView() {
  const view = $('view'); view.textContent = '';
  $('cls-wrap').hidden = !isHero();
  $('tree-title').textContent = isHero() ? `Hero tree · ${(heroBranchList().find((b) => b.id === st.branch) || {}).name || st.branch} branch` : `${towerName(st.tree)} · ${st.evo ? 'Evolution' : 'Primary'} tree`;
  $('b-link').classList.toggle('on', st.link);
  const ps = viewPaths(), { bad } = checks();
  const maxX = Math.max(4, ...ps.map((p) => (st.work[p].pos || [0])[0])) + 2, maxY = Math.max(4, ...ps.map((p) => (st.work[p].pos || [0, 0])[1])) + 2;
  const W = maxX * GX + 64 + PAD * 2, H = maxY * GY + 64 + PAD * 2;
  view.style.width = W + 'px'; view.style.height = H + 'px';
  for (let i = 0; i <= maxX; i++) for (let j = 0; j <= maxY; j++) {
    view.append(el('div', { className: 'cell', style: `left:${PAD + i * GX}px;top:${PAD + j * GY}px`, title: `Cell ${i},${j}: double-click to add a node`, ondblclick: () => addNode(i, j) }));
  }
  const ids = new Map(ps.map((p) => [st.work[p].id, p]));
  const sel = st.sel && st.work[st.sel];
  let lines = '';
  for (const p of ps) {
    const n = st.work[p];
    for (const r of n.requires || []) {
      const q = ids.get(r); if (!q) continue;
      const m = st.work[q];
      const hi = sel && (p === st.sel || q === st.sel);
      lines += `<line x1="${PAD + m.pos[0] * GX + 32}" y1="${PAD + m.pos[1] * GY + 32}" x2="${PAD + n.pos[0] * GX + 32}" y2="${PAD + n.pos[1] * GY + 32}" stroke="${hi ? (p === st.sel ? '#6bd68f' : '#7aa7ff') : '#465269'}" stroke-width="${hi ? 4 : 3}"/>`;
    }
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', W); svg.setAttribute('height', H); svg.innerHTML = lines; view.append(svg);
  for (const p of ps) {
    const n = st.work[p];
    const cls = ['node', p === st.sel ? 'sel' : '', sel && (sel.requires || []).includes(n.id) ? 'req' : '', sel && (n.requires || []).includes(sel.id) ? 'child' : '', bad.has(p) ? 'warn' : '', isDirty(p) ? 'dirty' : '', n.evolution ? 'evo' : ''].join(' ');
    const d = el('div', { className: cls, style: `left:${PAD + n.pos[0] * GX}px;top:${PAD + n.pos[1] * GY}px`, title: `${n.name} (${n.id})` },
      iconEl(n.icon), el('span', { className: 'gd', style: `background:${gemColor(n.cost && n.cost.gem)}` }),
      el('span', { className: 'pts' }, `${n.maxPoints || '∞'} · ${(n.cost && n.cost.base) || 1}`),
      n.classes ? el('span', { className: 'cls' }, n.classes.join(',')) : '');
    dragNode(d, p);
    view.append(d);
  }
}

function dragNode(d, p) {
  let s = null;
  d.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; d.setPointerCapture(e.pointerId); s = { x: e.clientX, y: e.clientY, l: d.offsetLeft, t: d.offsetTop, moved: false, shift: e.shiftKey }; });
  d.addEventListener('pointermove', (e) => {
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.moved && Math.hypot(dx, dy) < 6) return;
    s.moved = true; d.classList.add('dragging');
    d.style.left = s.l + dx + 'px'; d.style.top = s.t + dy + 'px';
  });
  d.addEventListener('pointerup', () => {
    if (!s) return;
    const was = s; s = null; d.classList.remove('dragging');
    if (!was.moved) return clickNode(p, was.shift);
    const i = Math.max(0, Math.round((d.offsetLeft - PAD) / GX)), j = Math.max(0, Math.round((d.offsetTop - PAD) / GY));
    const n = st.work[p];
    if (n.pos[0] === i && n.pos[1] === j) return renderView();
    const other = viewPaths().find((q) => q !== p && st.work[q].pos[0] === i && st.work[q].pos[1] === j && overlaps({ ...st.work[q], pos: [i, j] }, { ...n, pos: [i, j] }));
    change(() => {
      if (other) st.work[other].pos = n.pos.slice();
      n.pos = [i, j];
    });
    st.sel = p; render();
  });
}

function clickNode(p, shift) {
  if ((shift || st.link) && st.sel && st.sel !== p) {
    const a = st.work[st.sel], b = st.work[p];
    if ((b.requires || []).includes(a.id)) return toast(`${b.name} already requires ${a.name}: that would make a loop.`, true);
    change(() => {
      const r = new Set(a.requires || []);
      if (r.has(b.id)) r.delete(b.id); else r.add(b.id);
      if (r.size) a.requires = [...r]; else delete a.requires;
    });
    return;
  }
  st.sel = p; render();
}

/* -------------------------------------------------------------- editing */
function uniqueId(table, base) { let id = base, k = 2; while (pathOf(table, id)) id = `${base}_${k++}`; return id; }
function defaultGem() {
  if (isHero()) return 'diamond';
  const R = safeResolved(), t = R && R.towers[st.tree], G = (R && R.game.damageTypes) || {};
  return (t && t.attack && G[t.damageType || 'physical'] && G[t.damageType || 'physical'].gem) || 'onyx';
}
function addNode(i, j) {
  if (!Object.keys(source.files).length) return toast('Open the game folder first.', true);
  const table = curTable();
  const id = uniqueId(table, isHero() ? 'node' : `${st.tree}${st.evo ? '_evo' : ''}_node`);
  const n = { id, name: 'New Node', icon: '✦', pos: [i, j], cost: { gem: defaultGem(), base: st.evo ? 3 : 1, growth: st.evo ? 1.4 : 1.35 }, effects: [], maxPoints: 10, description: '' };
  if (!isHero()) { n.tree = st.tree; if (st.evo) n.evolution = true; } else n.branch = st.branch;
  if (isHero() && st.cls !== 'all' && st.branch === 'attack') n.classes = [st.cls];
  if (isHero() && st.cls !== 'all') { /* a node for every class unless you tick classes */ }
  const sel = st.sel && st.work[st.sel];
  if (sel && Math.abs(sel.pos[0] - i) + Math.abs(sel.pos[1] - j) === 1) n.requires = [sel.id];
  const p = `${table}/${id}.json`;
  change(() => { st.work[p] = n; st.removed.delete(p); });
  st.sel = p; render();
}
function delNode() {
  const p = st.sel; if (!p) return;
  const n = st.work[p], table = tableOf(p);
  const users = Object.entries(st.work).filter(([q, m]) => tableOf(q) === table && (m.requires || []).includes(n.id));
  if (!confirm(`Delete "${n.name}" (${n.id})?${users.length ? `\n${users.length} node(s) require it; the link is removed from them.` : ''}`)) return;
  change(() => {
    for (const [, m] of users) { m.requires = m.requires.filter((r) => r !== n.id); if (!m.requires.length) delete m.requires; }
    delete st.work[p]; if (st.orig[p]) st.removed.add(p);
  });
  st.sel = null; render();
}
function dupNode() {
  const p = st.sel; if (!p) return;
  const n = clone(st.work[p]), table = tableOf(p);
  n.id = uniqueId(table, n.id + '_copy'); n.name += ' (copy)';
  const taken = (i, j) => viewPaths().some((q) => st.work[q].pos[0] === i && st.work[q].pos[1] === j);
  let i = n.pos[0] + 1; while (taken(i, n.pos[1])) i++;
  n.pos = [i, n.pos[1]];
  const q = `${table}/${n.id}.json`;
  change(() => { st.work[q] = n; });
  st.sel = q; render();
}
function renameNode(p, nid) {
  nid = nid.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const n = st.work[p], table = tableOf(p);
  if (!nid || nid === n.id) return;
  if (pathOf(table, nid)) { toast(`"${nid}" is already used.`, true); renderPane(); return; }
  const old = n.id, q = `${table}/${nid}.json`;
  change(() => {
    for (const [r, m] of Object.entries(st.work)) if (tableOf(r) === table && m.requires) m.requires = m.requires.map((x) => (x === old ? nid : x));
    n.id = nid; delete st.work[p]; st.work[q] = n;
    if (st.orig[p]) st.removed.add(p);
  });
  st.sel = q; render();
  toast(`Renamed. Players who had points in "${old}" lose them (nothing is refunded).`, false, 6);
}

/* auto description from the effects */
function pctOr(v, stat) { return (Math.abs(v) < 1 && !/^(armour|maxHp|startGold|hpRegen|cavernRegen|shred|spikes|chains|novaChain)$/.test(stat)) ? `${v > 0 ? '+' : ''}${+(v * 100).toFixed(2)}%` : `${v > 0 ? '+' : ''}${+v.toFixed(3)}`; }
function autoText(n) {
  const words = (s) => s.replace(/([A-Z])/g, ' $1').toLowerCase();
  const parts = (n.effects || []).map((e) => `${pctOr(e.perPoint, e.stat)} ${words(e.stat)}${e.mode === 'mult' ? ' (multiplied)' : ''}`);
  return parts.length ? parts.join(', ') + ' per point.' : n.description || '';
}

/* ----------------------------------------------------------------- pane */
function field(label, input) { return [el('label', {}, label), input]; }
function num(v, on, step = 'any') { const i = el('input', { type: 'number', step, value: v === undefined ? '' : v }); i.oninput = () => on(i.value === '' ? undefined : +i.value); return i; }
function txt(v, on, live = true) { const i = el('input', { type: 'text', value: v || '' }); if (live) i.oninput = () => on(i.value); else i.onchange = () => on(i.value); return i; }

function renderPane() {
  const pane = $('pane'); pane.textContent = '';
  const p = st.sel, n = p && st.work[p];
  if (!n) {
    pane.append(el('h3', {}, 'Node'), el('p', { className: 'muted' }, 'Select a node, or double-click an empty cell to add one.'));
    return;
  }
  const table = tableOf(p), soft = (fn) => change(fn, false);
  const gems = Object.entries(source.files).filter(([q, o]) => q.startsWith('materials/') && o).map(([, o]) => o).sort((a, b) => (a.order || 0) - (b.order || 0));
  pane.append(el('h3', {}, `${n.icon || ''} ${n.name}`, el('span', {}, el('button', { className: 'small', textContent: 'Duplicate', onclick: dupNode }), ' ', el('button', { className: 'small danger', textContent: 'Delete', onclick: delNode }))));
  const f = el('div', { className: 'form' });
  f.append(...field('Id', txt(n.id, (v) => renameNode(p, v), false)));
  f.append(...field('Name', txt(n.name, (v) => soft(() => { n.name = v; }))));
  f.append(...field('Icon', txt(n.icon, (v) => soft(() => { n.icon = v; }))));
  f.append(el('div', { className: 'muted', style: 'grid-column:1/-1;font-size:11px' }, 'An emoji, or a picture file such as art/icons/fire.svg (draw one in the Icons & textures editor).'));
  const pos = el('div', { className: 'rowl', style: 'grid-template-columns:1fr 1fr' }, num(n.pos[0], (v) => change(() => { n.pos[0] = Math.max(0, v | 0); })), num(n.pos[1], (v) => change(() => { n.pos[1] = Math.max(0, v | 0); })));
  f.append(...field('Cell (x, y)', pos));
  f.append(...field('Max points', num(n.maxPoints, (v) => soft(() => { if (v > 0) n.maxPoints = v | 0; else delete n.maxPoints; updCosts(); }), 1)));
  // cost
  const gemSel = el('select'); for (const g of gems) gemSel.append(el('option', { value: g.id, textContent: `${g.name}${g.element ? ` (${g.element})` : ''}`, selected: n.cost && n.cost.gem === g.id }));
  const dot = el('span', { className: 'gemdot', style: `background:${gemColor(n.cost && n.cost.gem)}` });
  gemSel.onchange = () => { soft(() => { n.cost = { ...(n.cost || {}), gem: gemSel.value }; }); dot.style.background = gemColor(gemSel.value); renderView(); renderSummary(); };
  f.append(...field('Gem', el('div', { className: 'rowl', style: 'grid-template-columns:14px 1fr' }, dot, gemSel)));
  const cb = el('div', { className: 'rowl', style: 'grid-template-columns:1fr 1fr' },
    num((n.cost || {}).base, (v) => soft(() => { n.cost = { ...(n.cost || {}), base: v || 1 }; updCosts(); })),
    num((n.cost || {}).growth, (v) => soft(() => { n.cost = { ...(n.cost || {}), growth: v || 1 }; updCosts(); })));
  f.append(...field('Base · growth', cb));
  const costs = el('div', { className: 'costs full' });
  const updCosts = () => {
    costs.textContent = '';
    const max = Math.min(n.maxPoints || 20, 30); let tot = 0;
    for (let r = 0; r < max; r++) { const c = nodeCost(n, r); tot += c; costs.append(el('span', {}, `${r + 1}: ${c}`)); }
    costs.append(el('b', {}, `total ${tot}${n.maxPoints ? '' : ' (first 20)'}`));
    renderSummary();
  };
  updCosts();
  f.append(el('label', {}, 'Cost per point'), costs);
  pane.append(f);

  // effects
  const stats = table === 'skilltree' ? st.stats.hero : st.stats.tower;
  const dl = el('datalist', { id: 'dl-stats' }, stats.map((s) => el('option', { value: s })));
  const eff = el('div', {}, dl);
  (n.effects || []).forEach((e, i) => {
    const s = el('input', { type: 'text', value: e.stat, list: 'dl-stats', title: 'Stat' }); s.setAttribute('list', 'dl-stats');
    s.onchange = () => soft(() => { n.effects[i].stat = s.value.trim(); });
    const m = el('select', {}, el('option', { value: 'add', textContent: 'add', selected: e.mode !== 'mult' }), el('option', { value: 'mult', textContent: 'mult', selected: e.mode === 'mult' }));
    m.onchange = () => soft(() => { n.effects[i].mode = m.value; });
    const v = num(e.perPoint, (x) => soft(() => { n.effects[i].perPoint = x || 0; }));
    v.title = 'Per point';
    eff.append(el('div', { className: 'rowl eff' }, s, m, v, el('button', { className: 'small danger', textContent: '×', onclick: () => change(() => { n.effects.splice(i, 1); }) })));
  });
  eff.append(el('button', { className: 'small', textContent: '+ Effect', onclick: () => change(() => { (n.effects = n.effects || []).push({ stat: stats[0] || 'damage', mode: 'add', perPoint: 0.05 }); }) }));
  pane.append(el('h3', {}, 'Effects', el('span', { className: 'muted', style: 'font-weight:400;font-size:11px' }, 'mult: +0.1 = ×1.1 · add: plain bonus')), eff);

  // requires
  const req = el('div', { className: 'chips' });
  for (const r of n.requires || []) req.append(el('span', { className: 'chip on', title: 'Click to remove', onclick: () => change(() => { n.requires = n.requires.filter((x) => x !== r); if (!n.requires.length) delete n.requires; }) }, `${r} ×`));
  const add = el('select'); add.append(el('option', { value: '', textContent: '+ requires…' }));
  for (const q of viewPaths()) { const m = st.work[q]; if (q !== p && !(n.requires || []).includes(m.id)) add.append(el('option', { value: m.id, textContent: `${m.icon || ''} ${m.name} (${m.id})` })); }
  add.onchange = () => { const v = add.value; if (v) change(() => { n.requires = [...(n.requires || []), v]; }); };
  req.append(add);
  pane.append(el('h3', {}, 'Requires', el('span', { className: 'muted', style: 'font-weight:400;font-size:11px' }, 'any one of them learned unlocks this')), req);

  // hero / tower specifics
  const g = el('div', { className: 'form' });
  if (table === 'skilltree') {
    const bs = el('select'); for (const b of heroBranchList()) bs.append(el('option', { value: b.id, textContent: `${b.icon} ${b.name}`, selected: (n.branch || '') === b.id }));
    bs.onchange = () => { change(() => { n.branch = bs.value; delete n.requires; }); st.branch = bs.value; render(); };
    g.append(...field('Branch', bs));
    const forms = Object.entries(source.files).filter(([q, o]) => q.startsWith('skills/') && o && o.attack).map(([, o]) => o);
    const ua = el('select', {}, el('option', { value: '', textContent: 'none' }), ...forms.map((f) => el('option', { value: f.id, textContent: `${f.icon || ''} ${f.name} (${f.id})`, selected: n.unlockAttack === f.id })));
    ua.onchange = () => soft(() => { if (ua.value) n.unlockAttack = ua.value; else delete n.unlockAttack; });
    g.append(...field('Unlocks attack form', ua));
    const C = Object.entries(source.files).filter(([q, o]) => q.startsWith('classes/') && o).map(([, o]) => o.id);
    const chips = el('div', { className: 'chips' });
    for (const c of C) chips.append(el('span', { className: 'chip' + ((n.classes || []).includes(c) ? ' on' : ''), onclick: () => change(() => { const s = new Set(n.classes || []); s.has(c) ? s.delete(c) : s.add(c); if (s.size) n.classes = [...s]; else delete n.classes; }) }, c));
    g.append(...field('Only for', chips));
  } else {
    const ts = el('select'); for (const id of towerList()) ts.append(el('option', { value: id, textContent: towerName(id), selected: n.tree === id }));
    ts.onchange = () => { change(() => { n.tree = ts.value; delete n.requires; }); st.tree = ts.value; render(); };
    g.append(...field('Tower', ts));
    const ev = el('input', { type: 'checkbox', checked: !!n.evolution });
    ev.onchange = () => { change(() => { if (ev.checked) n.evolution = true; else delete n.evolution; delete n.requires; }); st.evo = ev.checked; render(); };
    g.append(...field('Evolution tree', el('span', {}, ev, el('span', { className: 'muted' }, ' needs the primary-points gate; looks change'))));
  }
  pane.append(el('h3', {}, 'Placement'), g);

  // description and note
  const dsc = el('textarea', { rows: 3, value: n.description || '' }); dsc.oninput = () => soft(() => { n.description = dsc.value; });
  pane.append(el('h3', {}, 'Description', el('button', { className: 'small', textContent: 'Write from effects', onclick: () => { change(() => { n.description = autoText(n); }); } })), dsc);
  pane.append(el('h3', {}, 'All fields (JSON)'));
  const js = el('textarea', { rows: 10, value: JSON.stringify(n, null, 2) });
  pane.append(js, el('button', { className: 'small', textContent: 'Apply JSON', onclick: () => { try { const o = JSON.parse(js.value); if (o.id !== n.id) return toast('Change the id with the Id field.', true); if (!Array.isArray(o.pos)) throw new Error('needs "pos"'); change(() => { st.work[p] = o; }); } catch (e) { toast('Not valid: ' + e.message, true); } } }));
}

function renderSummary() {
  const box = $('summary'); box.textContent = '';
  const ps = viewPaths(); if (!ps.length) return;
  const by = {}; let pts = 0, open = 0;
  for (const p of ps) {
    const n = st.work[p], max = n.maxPoints || 0; if (!max) open++;
    pts += max;
    let t = 0; for (let r = 0; r < (max || 20); r++) t += nodeCost(n, r);
    by[n.cost && n.cost.gem] = (by[n.cost && n.cost.gem] || 0) + t;
  }
  const c = el('div', { className: 'card' }, el('b', {}, 'This tree'), el('div', { className: 'muted' }, `${ps.length} nodes · ${pts} points to max${open ? ` (+${open} without a limit, counted at 20)` : ''}`));
  const g = el('div', { className: 'costs', style: 'margin-top:4px' });
  for (const [k, v] of Object.entries(by).sort((a, b) => b[1] - a[1])) g.append(el('span', {}, el('span', { className: 'gemdot', style: `background:${gemColor(k)}` }), ` ${k} ${v}`));
  c.append(el('div', { className: 'muted', style: 'margin-top:6px' }, 'Gems to max every node:'), g);
  box.append(c);
}

/* ------------------------------------------------------------------ save */
async function save() {
  const writes = {}; for (const p of dirtyPaths()) writes[p] = st.work[p];
  const removes = [...st.removed];
  if (!Object.keys(writes).length && !removes.length) return toast('Nothing to save.');
  const { out } = checks();
  if (out.some((w) => /loop|share cell|unknown gem|requires unknown/.test(w)) && !confirm('There are problems listed under Checks. Save anyway?')) return;
  const ok = await saveFiles(writes, removes);
  if (ok === null) return; // not written: still unsaved
  for (const p of Object.keys(writes)) st.orig[p] = JSON.stringify(st.work[p]);
  for (const p of removes) delete st.orig[p];
  st.removed.clear();
  if (ok) toast(`Saved ${Object.keys(writes).length} node(s)${removes.length ? `, deleted ${removes.length}` : ''}. data/bundle.bin was rebuilt: reload the game to see it.`);
  render();
}

/* ---------------------------------------------------------------- start */
function boot() {
  const { status, go } = wireFolderButtons(load);
  $('w-open').onclick = () => go(openFolder);
  $('w-reopen').onclick = () => go(reopenFolder);
  $('b-save').onclick = save;
  $('b-revert').onclick = () => { if (confirm('Throw away all unsaved changes?')) load(); };
  $('b-undo').onclick = undo; $('b-redo').onclick = redo;
  $('b-link').onclick = () => { st.link = !st.link; renderView(); toast(st.link ? 'Link mode: click nodes to add or remove them as requirements of the selected node.' : 'Link mode off.'); };
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); }
    else if (e.key === 'Delete') delNode();
    else if (e.key === 'Escape') { st.sel = null; st.link = false; render(); }
  });
  window.addEventListener('beforeunload', (e) => { if (dirtyPaths().length || st.removed.size) { e.preventDefault(); e.returnValue = ''; } });
  autoLoad().then((ok) => { status(); if (ok) load(); else $('welcome').hidden = false; });
}
boot();
window.__tree = st;
