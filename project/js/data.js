// Loads every JSON file in data/ (see DATA_GUIDE.md).
// The fast path is data/bundle.bin (all files in one, zipped, written by `node tools/build.js` and by the editors).
// Add ?dev to the address to load the single files listed in data/index.json instead (no rebuild while editing data;
// index.json itself only changes when you add or remove a file).

import { PICS } from './icon.js';
import { addLang } from './lang.js';
export const TABLES = ['classes', 'skills', 'monsters', 'regions', 'towers', 'towertree', 'skilltree', 'materials', 'items', 'models', 'animations', 'modifiers', 'mercenaries', 'merctree'];

/** Copy `extends` parents into children: objects merge, everything else replaces, null deletes. */
function merge(base, own) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  for (const [k, v] of Object.entries(own)) {
    if (v === null) delete out[k];
    else if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) out[k] = merge(out[k], v);
    else out[k] = v;
  }
  return out;
}

function resolveTable(raw, kind, warnings) {
  const done = {};
  const visit = (id, stack) => {
    if (done[id]) return done[id];
    const obj = raw[id];
    if (!obj.extends) return (done[id] = obj);
    if (stack.includes(id)) { warnings.push(`${kind}/${id}: "extends" cycle`); return (done[id] = obj); }
    const parent = raw[obj.extends];
    if (!parent) { warnings.push(`${kind}/${id}: extends unknown "${obj.extends}"`); return (done[id] = obj); }
    const p = visit(obj.extends, [...stack, id]);
    const { extends: _x, ...own } = obj;
    const r = merge(p, own);
    if (own.abstract !== true) delete r.abstract;
    return (done[id] = r);
  };
  for (const id of Object.keys(raw)) visit(id, []);
  for (const id of Object.keys(done)) if (done[id].abstract) delete done[id];
  return done;
}

/** files: { 'classes/warrior.json': object, 'game.json': object, ... } -> resolved data tables. */
export function buildData(files) {
  if (files.__pics) { // v40: the pictures: icons are looked up when shown, textures are put in place here
    Object.assign(PICS, files.__pics); const put = (o) => { for (const k in o) { const v = o[k]; if (k === 'texture' && typeof v === 'string') { if (PICS[v]) o[k] = PICS[v]; } else if (v && typeof v === 'object') put(v); } };
    for (const k in files) if (k.startsWith('models/') && files[k]) put(files[k]);
  }
  const warnings = [];
  const data = { game: {}, warnings };
  for (const t of TABLES) data[t] = {};
  const raw = {};
  for (const t of TABLES) raw[t] = {};
  for (const [path, obj] of Object.entries(files)) {
    if (path === 'game.json') { data.game = obj; continue; }
    if (path === 'fx.json') { data.fx = obj; continue; } // v21: full effects
    if (path === 'props.json') { data.props = obj; continue; } // v38: sets of props and little scenes
    if (path === 'motion.json') { data.motion = obj; continue; } // v30: how heroes stand, breathe and walk
    const [dir, file] = path.split('/');
    if (dir === 'lang') { addLang(file.replace(/\.json$/, ''), obj); continue; } // v45: languages
    if (!raw[dir] || !file) continue;
    if (!obj || typeof obj !== 'object') { warnings.push(`${path}: not a JSON object`); continue; }
    const id = obj.id || file.replace(/\.json$/, '');
    if (raw[dir][id]) warnings.push(`${path}: duplicate id "${id}"`);
    raw[dir][id] = { ...obj, id };
  }
  for (const t of TABLES) data[t] = resolveTable(raw[t], t, warnings);
  validate(data, warnings);
  return data;
}

/** Light checks: broken references become warnings (shown on the title screen) instead of crashes. */
function validate(d, warn) {
  const has = (t, id) => !!(id && d[t][id]);
  for (const c of Object.values(d.classes)) {
    if (!has('skills', c.basic)) warn.push(`classes/${c.id}: unknown basic skill "${c.basic}"`);
    for (const s of c.skills || []) if (!has('skills', s)) warn.push(`classes/${c.id}: unknown skill "${s}"`);
    for (const it of Object.values(c.items || {})) if (!has('items', it)) warn.push(`classes/${c.id}: unknown item "${it}"`);
    if (!has('models', c.model)) warn.push(`classes/${c.id}: unknown model "${c.model}"`);
  }
  for (const m of Object.values(d.monsters)) if (!has('models', m.model)) warn.push(`monsters/${m.id}: unknown model "${m.model}"`);
  for (const [k, L] of Object.entries((d.props || {}).sets || {})) for (const e of L) if (!has('models', e[0])) warn.push(`props.json: set "${k}": unknown model "${e[0]}"`);
  for (const [k, S] of Object.entries((d.props || {}).scenes || {})) for (const e of S.parts) if (e.set ? !d.props.sets[e.set] : !has('models', e.model)) warn.push(`props.json: scene "${k}": unknown model "${e.model || e.set}"`);
  for (const r of Object.values(d.regions)) {
    for (const m of r.monsters || []) if (!has('monsters', m.type)) warn.push(`regions/${r.id}: unknown monster "${m.type}"`);
    for (const b of r.bosses || []) if (!has('monsters', b)) warn.push(`regions/${r.id}: unknown boss "${b}"`);
    for (const p of r.patterns || []) for (const s of p.sets || []) for (const g of s) if (!r.gates || !r.gates[g]) warn.push(`regions/${r.id}: pattern "${p.name}" uses unknown gate "${g}"`);
    for (const p of r.props || []) if (p.set ? !((d.props || {}).sets || {})[p.set] : p.scene ? [].concat(p.scene).some((q) => !((d.props || {}).scenes || {})[q]) : false) warn.push(`regions/${r.id}: unknown prop set or scene "${p.set || p.scene}"`); else if (!p.set && !p.scene && !has('models', p.model)) warn.push(`regions/${r.id}: unknown prop model "${p.model}"`);
    for (const g of Object.keys(r.gems || {})) if (!has('materials', g)) warn.push(`regions/${r.id}: unknown gem "${g}"`);
  }
  for (const t of Object.values(d.towers)) if (!has('models', t.model)) warn.push(`towers/${t.id}: unknown model "${t.model}"`);
  for (const tree of ['skilltree', 'towertree']) {
    for (const n of Object.values(d[tree])) {
      for (const r of n.requires || []) if (!has(tree, r)) warn.push(`${tree}/${n.id}: requires unknown node "${r}"`);
      if (n.cost && !has('materials', n.cost.gem)) warn.push(`${tree}/${n.id}: unknown gem "${n.cost.gem}"`);
    }
  }
}

/** Do something for every entry of a list, at most n at a time (v38: a browser refuses to fetch well over a thousand files at once). */
export async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) await fn(list[i++]); })); }

/** A zipped JSON answer from the server (v38). */
export async function unzip(r) { return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json(); }

export async function loadData() {
  const dev = /[?&]dev\b/.test(location.search);
  if (window.__DATA) return buildData(window.__DATA); // the offline single-file build carries its data inline
  if (!dev) {
    try {
      const r = 'DecompressionStream' in window && await fetch('data/bundle.bin', { cache: 'no-cache' });
      if (r && r.ok) return buildData(await unzip(r));
    } catch (e) { /* fall through to the single files */ }
  }
  const list = await (await fetch('data/index.json', { cache: 'no-cache' })).json();
  const files = {};
  await pool(list, 48, async (p) => {
    try { files[p] = await (await fetch('data/' + p, { cache: 'no-cache' })).json(); } catch (e) { files[p] = null; }
  });
  return buildData(files);
}
