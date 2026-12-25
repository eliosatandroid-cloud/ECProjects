// Shared by the editors: reading the game's live data folder, writing files back, rebuilding the data bundle.
// No game data is packed into the editors. They read it from:
//   1. the game folder you open (Chrome / Edge: "Open game folder…" reads and WRITES data/ directly), or
//   2. the server they are opened from (../data/index.json and every file it lists, or on the website all of them in ../data/files.bin): read-only, saving downloads.
import { buildData, unzip, pool } from '../js/data.js';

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
 *   files:  { 'towers/arrow.json': object, 'game.json': object, ... }   (everything in data/ except index.json and bundle.bin)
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
export async function gameFolder(root) {
  // the unzipped download has the game one level down, in project/
  if (!(await sub(root, 'data')) && !(await sub(root, 'game.json', 'file')) && !(await sub(root, 'models'))) { const p = await sub(root, 'project'); if (p && (await sub(p, 'data'))) root = p; }
  if ((await sub(root, 'pack')) && (await sub(root, 'data'))) { toast('This is the packed website (vercel-web): changes here would not show in the game. Pick the "project" folder instead.', true, 9); return null; }
  return root;
}
/** Why a folder could not be opened, in plain words ('' when the user just closed the window). */
export function folderError(e) {
  if (e && e.name === 'AbortError') return '';
  if (e && e.name === 'SecurityError') return 'The browser blocked the folder window here. Open the editor in its own Chrome or Edge tab (not inside another page or app).';
  return 'The folder could not be opened: ' + ((e && e.message) || e);
}
async function findData(root) {
  if (await sub(root, 'game.json', 'file')) return { root: null, data: root };
  const d = await sub(root, 'data');
  if (d && (await sub(d, 'game.json', 'file'))) return { root, data: d };
  return null;
}

/** Pictures of the opened folder (textures on models), so they also show when the editor page was opened by double-click. */
export async function readArt(root) {
  const out = {}, T = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }, art = root && (await sub(root, 'art')), dirs = art ? ['textures', 'faces'] : [];
  for (const d of dirs) { const dir = await sub(art, d); if (dir) for await (const [name, h] of dir.entries()) { const t = T[name.split('.').pop().toLowerCase()]; if (h.kind === 'file' && t) out[`art/${d}/${name}`] = URL.createObjectURL(new Blob([await h.getFile()], { type: t })); } }
  window.__art = out;
}

async function readDir(dir, prefix, out) {
  const jobs = []; // read together: hundreds of small files
  for await (const [name, h] of dir.entries()) {
    const p = prefix ? `${prefix}/${name}` : name;
    if (h.kind === 'directory') { if (name !== 'music') jobs.push(readDir(h, p, out)); continue; }
    if (!/\.json$/i.test(name) || p === 'index.json' || p === 'bundle.json') continue;
    jobs.push((async () => { try { out[p] = JSON.parse((await (await h.getFile()).text()).replace(/^\uFEFF/, '')); } catch (e) { out[p] = null; console.warn('Bad JSON', p, e.message); source.bad = (source.bad || []).concat(`${p}: ${e.message}`); } })());
  }
  await Promise.all(jobs);
  return out;
}

async function useHandle(h) {
  h = await gameFolder(h); if (!h) return false;
  const f = await findData(h);
  if (!f) { toast('That folder has no data/game.json. Pick the game folder (the one with index.html and the data folder).', true, 6); return false; }
  toast('Reading the folder…', false, 60);
  source.bad = [];
  source.files = await readDir(f.data, '', {});
  source.root = f.root; source.data = f.data; source.writable = true; await readArt(f.root);
  source.label = `${h.name}${f.root ? '/data' : ''} (saving writes here)`;
  remember(h); toast(`Opened ${source.label}`);
  return true;
}

/** Chrome / Edge: pick the game folder; it is read and written directly. */
export async function openFolder() {
  if (!window.showDirectoryPicker) return pickFiles();
  try { return await useHandle(await window.showDirectoryPicker({ mode: 'readwrite' })); } catch (e) { const m = folderError(e); if (m) toast(m, true, 9); return false; }
}

/** Firefox, Safari: read a chosen folder; saving downloads the files. */
function pickFiles() {
  return new Promise((res) => {
    const i = el('input', { type: 'file', multiple: true, style: 'display:none' }); i.webkitdirectory = true; document.body.append(i);
    i.addEventListener('cancel', () => { i.remove(); res(false); });
    i.addEventListener('change', async () => {
      const out = {}, all = [...i.files]; i.remove();
      const g = all.map((f) => f.webkitRelativePath || '').filter((p) => /(^|\/)game\.json$/.test(p)).sort((a, b) => a.length - b.length)[0];
      if (!g) { toast('That folder has no data/game.json. Pick the game folder (the one with index.html and the data folder).', true, 6); return res(false); }
      const base = g.slice(0, -'game.json'.length); source.bad = [];
      for (const f of all) { const p = f.webkitRelativePath || ''; if (!p.startsWith(base) || !/\.json$/i.test(p)) continue; const k = p.slice(base.length); if (k === 'index.json' || k === 'bundle.json') continue; try { out[k] = JSON.parse((await f.text()).replace(/^\uFEFF/, '')); } catch (e) { out[k] = null; source.bad.push(`${k}: ${e.message}`); } }
      source.files = out; source.root = null; source.data = null; source.writable = false; source.label = 'a folder, read-only (Save downloads files; Chrome and Edge can save into it)'; res(true);
    });
    i.click();
  });
}

/** The folder used last time (the browser asks for permission again). */
export async function reopenFolder() {
  const h = await lastHandle();
  if (!h) { toast('No folder remembered yet: use "Open game folder…".', true); return false; }
  try { if ((await h.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') { toast('Permission was not granted.', true); return false; } return await useHandle(h); } catch (e) { toast((folderError(e) || 'Not opened.') + ' Use "Open game folder…" instead.', true, 7); return false; }
}

/** Read-only: the live files on the server the editor was opened from (the game's own data folder). */
export async function loadFromServer() {
  const base = new URL('../data/', location.href);
  const ix = await fetch(new URL('index.json', base), { cache: 'no-store' }), list = ix.ok ? await ix.json() : [];
  const out = ix.ok ? {} : await unzip(await fetch(new URL('files.bin', base), { cache: 'no-store' })); // (v38: the website has them all in one)
  await pool(list, 48, async (p) => { try { out[p] = await (await fetch(new URL(p, base), { cache: 'no-store' })).json(); } catch (e) { out[p] = null; } });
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


async function dirFor(path, create) {
  const parts = path.split('/'); parts.pop();
  let d = source.data;
  for (const p of parts) d = await d.getDirectoryHandle(p, { create });
  return d;
}

/**
 * Save files: writes = { 'towers/x.json': object }, removes = ['towers/old.json'].
 * Folder open: written into data/, then index.json, bundle.bin and sw.js are refreshed so the game sees the change at once.
 * Returns true (written), false (downloaded) or null (failed: nothing counts as saved).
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
  } catch (e) { toast('Could not save: ' + e.message, true, 8); return null; }
}

/** v34: pictures (icons, textures, faces) go into the bundle itself, as tools/build.js does it, so they also show offline. */
async function inlineArt(files) {
  if (!source.root) return;
  const T = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' }, known = new Map();
  const load = async (v) => {
    const way = v.split('/'), name = way.pop(), type = T[name.split('.').pop().toLowerCase()]; let d = source.root; for (const q of way) d = d && (await sub(d, q));
    const h = d && (await sub(d, name, 'file')); if (!h || !type) return v; const f = await h.getFile();
    if (type === T.svg) return `data:${type};charset=utf-8,` + encodeURIComponent((await f.text()).replace(/<\?xml[^>]*\?>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim());
    const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return `data:${type};base64,${btoa(s)}`;
  };
  const walk = async (o) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if ((k === 'icon' || k === 'texture') && typeof v === 'string' && !v.startsWith('data:') && T[v.split('.').pop().toLowerCase()]) { if (!known.has(v)) known.set(v, await load(v)); } else await walk(v); // v40: each picture once, in "__pics"
    }
  };
  await walk(files);
  let set = source.root; for (const q of ['art', 'icons', 'set']) set = set && (await sub(set, q)); // the interface's own
  if (set) for await (const [n, h] of set.entries()) if (h.kind === 'file' && /\.svg$/i.test(n)) { const v = 'art/icons/set/' + n; if (!known.has(v)) known.set(v, await load(v)); }
  files.__pics = Object.fromEntries([...known].filter(([k, v]) => v !== k));
}

/**
 * The same as step 1-2 of tools/build.js: data/index.json (list of files) and data/bundle.bin (all of them in one, zipped).
 * sw.js gets a new VERSION too, so installed copies of the game pick the change up.
 * (The single-file offline build is only made by  node tools/build.js.)
 */
export async function rebuildBundle() {
  const files = await readDir(source.data, '', {});
  source.files = files;
  const keys = Object.keys(files).filter((k) => files[k] !== null).sort();
  const ordered = {}; for (const k of keys) if (!files[k].editorOnly) ordered[k] = files[k]; // (v58: the base bodies stay out of the game)
  const own = JSON.parse(JSON.stringify(ordered)); await inlineArt(own); // (a copy: the editors keep the paths)
  const bundle = JSON.stringify(own);
  const put = async (dir, name, text) => { const fh = await dir.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(text); await w.close(); };
  await put(source.data, 'index.json', JSON.stringify(keys));
  await put(source.data, 'bundle.bin', await new Response(new Blob([bundle]).stream().pipeThrough(new CompressionStream('gzip'))).blob());
  try { await source.data.removeEntry('bundle.json'); } catch (e) { /* (from before v38: not there) */ }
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
  const go = async (fn) => { let ok = false; try { ok = await fn(); } catch (e) { toast(fn === loadFromServer ? 'There is no server here: open the game folder instead.' : 'Could not open: ' + e.message, true, 6); } if (ok) { const w = $('welcome'); if (w) w.hidden = true; status(); onLoaded(); if (source.bad && source.bad.length) toast('Some files are not valid JSON: ' + source.bad.join('; '), true, 9); } };
  if ($('b-folder')) $('b-folder').onclick = () => go(openFolder);
  if ($('b-reopen')) $('b-reopen').onclick = () => go(reopenFolder);
  if ($('b-server')) $('b-server').onclick = () => go(loadFromServer);
  return { status, go };
}

/** Every stat name the game understands, with where it applies (for pickers and checks). */
export function knownStats(files) {
  const hero = new Set(['maxHp', 'hpRegen', 'moveSpeed', 'armour', 'damage', 'attackSpeed', 'critChance', 'critDamage', 'cooldown', 'skillDamage', 'pickupRadius', 'goldFind', 'stoneFind', 'gemFind', 'xpGain', 'startGold', 'cavernHp', 'cavernRegen', 'critEffect', 'critDuration', 'critFreeze', 'novaChain', 'maxMana', 'manaRegen', 'manaOnHit', 'manaOnKill', 'manaCost', 'attackManaCost', 'attackDamage', 'attackRange', 'attackArc', 'extraHits', 'extraProj', 'pierce', 'splash', 'dodge', 'dashDistance', 'furyBurning', 'furyLowHp', 'bloodlust', 'furyDuration', 'critIgnite', 'execute', 'burnKillHeal']);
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
