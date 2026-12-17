// Shared by the editors: reading the game's live data folder, writing files back, rebuilding the data bundle.
// No game data is packed into the editors. They read it from:
//   1. the game folder you open (Chrome / Edge: "Open game folder…" reads and WRITES data/ directly), or
//   2. the server they are opened from (../data/index.json and every file it lists): read-only, saving downloads.
import { buildData } from '../js/data.js';

export const $ = (id) => document.getElementById(id);
export const clone = (o) => JSON.parse(JSON.stringify(o));

/** Make an element: el('div', { className: 'x', onclick }, child, 'text', ...) */
export function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null) continue;
    if (k === 'style' && typeof v === 'string') e.style.cssText = v;
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
}

export function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

let toastT = 0;
export function toast(msg, bad = false, secs = 3.5) {
  let t = $('toast');
  if (!t) { t = el('div', { id: 'toast' }); document.body.append(t); }
  t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, secs * 1000);
}

/** JSON with short lists of numbers / strings kept on one line, so files stay readable. */
export function fmt(v, ind = '') {
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    if (v.every((x) => x === null || typeof x !== 'object')) return '[' + v.map((x) => JSON.stringify(x)).join(', ') + ']';
    return '[\n' + v.map((x) => ind + '  ' + fmt(x, ind + '  ')).join(',\n') + '\n' + ind + ']';
  }
  if (v && typeof v === 'object') {
    const ks = Object.keys(v).filter((k) => v[k] !== undefined);
    if (!ks.length) return '{}';
    return '{\n' + ks.map((k) => ind + '  ' + JSON.stringify(k) + ': ' + fmt(v[k], ind + '  ')).join(',\n') + '\n' + ind + '}';
  }
  return JSON.stringify(v);
}

export function download(name, text, type = 'application/json') {
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ------------------------------------------------------------ the folder */

/**
 * The open data source.
 *   files:  { 'towers/arrow.json': object, 'game.json': object, ... }   (everything in data/ except index.json and bundle.json)
 *   root:   the game folder handle (writable) or null
 *   data:   its data folder handle or null
 *   label:  where the files came from
 */
export const source = { files: {}, root: null, data: null, label: 'nothing open', writable: false };

const idb = () => new Promise((res, rej) => { const q = indexedDB.open('towerdefense-editors', 1); q.onupgradeneeded = () => q.result.createObjectStore('h'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
async function remember(h) { try { const db = await idb(); db.transaction('h', 'readwrite').objectStore('h').put(h, 'last'); } catch (e) { /* not available */ } }
async function lastHandle() { try { const db = await idb(); return await new Promise((res) => { const q = db.transaction('h').objectStore('h').get('last'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } }

const sub = async (d, name, kind = 'dir') => { try { return kind === 'dir' ? await d.getDirectoryHandle(name) : await d.getFileHandle(name); } catch (e) { return null; } };

/** What the user picked may be the game folder (with data/ in it) or the data folder itself. */
async function findData(root) {
  if (await sub(root, 'game.json', 'file')) return { root: null, data: root };
  const d = await sub(root, 'data');
  if (d && (await sub(d, 'game.json', 'file'))) return { root, data: d };
  return null;
}

async function readDir(dir, prefix, out) {
  for await (const [name, h] of dir.entries()) {
    const p = prefix ? `${prefix}/${name}` : name;
    if (h.kind === 'directory') { if (name !== 'music') await readDir(h, p, out); continue; }
    if (!/\.json$/i.test(name) || p === 'index.json' || p === 'bundle.json') continue;
    try { out[p] = JSON.parse((await (await h.getFile()).text()).replace(/^\uFEFF/, '')); } catch (e) { out[p] = null; console.warn('Bad JSON', p, e.message); source.bad = (source.bad || []).concat(`${p}: ${e.message}`); }
  }
  return out;
}

async function useHandle(h) {
  const f = await findData(h);
  if (!f) { toast('That folder has no data/game.json. Pick the game folder (the one with index.html and the data folder).', true, 6); return false; }
  source.bad = [];
  source.files = await readDir(f.data, '', {});
  source.root = f.root; source.data = f.data; source.writable = true;
  source.label = `${h.name}${f.root ? '/data' : ''} (saving writes here)`;
  remember(h);
  return true;
}

/** Chrome / Edge: pick the game folder; it is read and written directly. */
export async function openFolder() {
  if (!window.showDirectoryPicker) { toast('This browser cannot write to folders (use Chrome or Edge). The data is loaded from the server and Save downloads files.', true, 7); return false; }
  let h; try { h = await window.showDirectoryPicker({ mode: 'readwrite' }); } catch (e) { return false; }
  return useHandle(h);
}

/** The folder used last time (the browser asks for permission again). */
export async function reopenFolder() {
  const h = await lastHandle();
  if (!h) { toast('No folder remembered yet: use "Open game folder…".', true); return false; }
  try { if ((await h.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') return false; } catch (e) { return false; }
  return useHandle(h);
}

/** Read-only: the live files on the server the editor was opened from (the game's own data folder). */
export async function loadFromServer() {
  const base = new URL('../data/', location.href);
  const list = await (await fetch(new URL('index.json', base), { cache: 'no-store' })).json();
  const out = {};
  await Promise.all(list.map(async (p) => { try { out[p] = await (await fetch(new URL(p, base), { cache: 'no-store' })).json(); } catch (e) { out[p] = null; } }));
  source.files = out; source.root = null; source.data = null; source.writable = false;
  source.label = 'the server (read-only: Save downloads files)';
  return true;
}

/** Start-up: the server's live data if there is one; otherwise wait for a folder. */
export async function autoLoad() {
  if (location.protocol === 'file:') return false;
  try { return await loadFromServer(); } catch (e) { return false; }
}

/** All tables, resolved like the game does it ("extends" and so on), plus its warnings. */
export function resolved() { return buildData(source.files); }

/** Files of one table: { id: { path, obj } } */
export function tableFiles(table) {
  const out = {};
  for (const [p, o] of Object.entries(source.files)) {
    if (!p.startsWith(table + '/') || !o) continue;
    const id = o.id || p.slice(table.length + 1).replace(/\.json$/, '');
    out[id] = { path: p, obj: o };
  }
  return out;
}

async function dirFor(path, create) {
  const parts = path.split('/'); parts.pop();
  let d = source.data;
  for (const p of parts) d = await d.getDirectoryHandle(p, { create });
  return d;
}

/**
 * Save files: writes = { 'towers/x.json': object }, removes = ['towers/old.json'].
 * Folder open: written into data/, then index.json, bundle.json and sw.js are refreshed so the game sees the change at once.
 * No folder: every file is downloaded (put them into data/ and run  node tools/build.js).
 */
export async function saveFiles(writes, removes = []) {
  for (const [p, o] of Object.entries(writes)) source.files[p] = o;
  for (const p of removes) delete source.files[p];
  if (!source.writable) {
    for (const [p, o] of Object.entries(writes)) download(p.replace(/\//g, '__'), fmt(o) + '\n');
    if (removes.length) toast(`Delete these by hand: ${removes.join(', ')}`, true, 8);
    toast(`Downloaded ${Object.keys(writes).length} file(s). Names use "__" for folders (towers__arrow.json → data/towers/arrow.json). Then run: node tools/build.js`, false, 9);
    return false;
  }
  try {
    if ((await source.data.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await source.data.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('write permission was not granted');
    for (const [p, o] of Object.entries(writes)) {
      const d = await dirFor(p, true);
      const fh = await d.getFileHandle(p.split('/').pop(), { create: true });
      const w = await fh.createWritable(); await w.write(fmt(o) + '\n'); await w.close();
    }
    for (const p of removes) { try { const d = await dirFor(p, false); await d.removeEntry(p.split('/').pop()); } catch (e) { /* already gone */ } }
    await rebuildBundle();
    return true;
  } catch (e) { toast('Could not save: ' + e.message, true, 8); return false; }
}

/**
 * The same as step 1-2 of tools/build.js: data/index.json (list of files) and data/bundle.json (all of them in one).
 * sw.js gets a new VERSION too, so installed copies of the game pick the change up.
 * (The single-file offline build is only made by  node tools/build.js.)
 */
export async function rebuildBundle() {
  const files = await readDir(source.data, '', {});
  source.files = files;
  const keys = Object.keys(files).filter((k) => files[k] !== null).sort();
  const ordered = {}; for (const k of keys) ordered[k] = files[k];
  const bundle = JSON.stringify(ordered);
  const put = async (dir, name, text) => { const fh = await dir.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(text); await w.close(); };
  await put(source.data, 'index.json', JSON.stringify(keys));
  await put(source.data, 'bundle.json', bundle);
  if (source.root) {
    const swh = await sub(source.root, 'sw.js', 'file');
    if (swh) {
      const sw = await (await swh.getFile()).text();
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(bundle + sw)))).slice(0, 5).map((b) => b.toString(16).padStart(2, '0')).join('');
      const nsw = sw.replace(/const VERSION = 'td-[^']*';/, `const VERSION = 'td-${hash}';`);
      if (nsw !== sw) await put(source.root, 'sw.js', nsw);
    }
  }
}

/** Top bar: folder buttons and status. onLoaded() runs after every (re)load. */
export function wireFolderButtons(onLoaded) {
  const status = () => { const s = $('source'); if (s) { s.textContent = 'Data: ' + source.label; s.className = source.writable ? 'ok' : ''; } };
  const go = async (fn) => { if (await fn()) { status(); onLoaded(); if (source.bad && source.bad.length) toast('Some files are not valid JSON: ' + source.bad.join('; '), true, 9); } };
  if ($('b-folder')) $('b-folder').onclick = () => go(openFolder);
  if ($('b-reopen')) $('b-reopen').onclick = () => go(reopenFolder);
  if ($('b-server')) $('b-server').onclick = () => go(loadFromServer);
  return { status, go };
}

/** Every stat name the game understands, with where it applies (for pickers and checks). */
export function knownStats(files) {
  const hero = new Set(['maxHp', 'hpRegen', 'moveSpeed', 'armour', 'damage', 'attackSpeed', 'critChance', 'critDamage', 'cooldown', 'skillDamage', 'pickupRadius', 'goldFind', 'stoneFind', 'gemFind', 'xpGain', 'startGold', 'cavernHp', 'cavernRegen', 'critEffect', 'critDuration', 'critFreeze', 'novaChain', 'maxMana', 'manaRegen', 'manaOnHit', 'manaOnKill', 'manaCost', 'attackManaCost', 'attackDamage', 'attackRange', 'attackArc', 'extraHits', 'extraProj', 'pierce', 'splash', 'dodge', 'dashDistance']);
  const tower = new Set(['critEffect', 'critDuration', 'critFreeze', 'novaChain']);
  const TYPES = ['physical', 'arcane', 'poison', 'fire', 'cold', 'lightning', 'seismic'];
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  for (const t of TYPES) { hero.add(`${t}Flat`); hero.add(`${t}Damage`); hero.add(`${t}CritPower`); tower.add(`${t}CritPower`); tower.add(`resist${cap(t)}`); for (const u of TYPES) if (u !== t) { hero.add(`gain${cap(t)}${cap(u)}`); tower.add(`gain${cap(t)}${cap(u)}`); } }
  for (const [p, o] of Object.entries(files || {})) {
    if (!o) continue;
    if (p.startsWith('skilltree/')) for (const e of o.effects || []) hero.add(e.stat);
    if (p.startsWith('towertree/')) for (const e of o.effects || []) tower.add(e.stat);
  }
  return { hero: [...hero].sort(), tower: [...tower].sort(), types: TYPES };
}
