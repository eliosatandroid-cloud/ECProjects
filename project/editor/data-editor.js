// Data editor: towers, monsters, skills, classes, regions, gems, items and the game rules (data/game.json).
import { $, el, clone, toast, source, autoLoad, wireFolderButtons, saveFiles, resolved, openFolder, reopenFolder } from './common.js';
import { Preview } from '../js/preview.js';

const mark = (v) => (/\.(svg|png|jpe?g|webp|gif)$/i.test(v || '') ? '' : v || ''); // (a picture has no place in a line of text)
const TYPES = ['physical', 'arcane', 'poison', 'fire', 'cold', 'lightning', 'seismic'];

/* Fields shown as a form, by table. [path, label, kind, help]. Everything else in a file is still editable as JSON below the form.
   kinds: text num int color bool area type gem ref:<table> refs:<table> traits pair */
const SCHEMA = {
  towers: [
    ['name', 'Name', 'text'], ['icon', 'Icon', 'text'], ['order', 'Order in menus', 'int'], ['color', 'Colour', 'color'], ['model', 'Model', 'ref:models'],
    ['cost', 'Build cost (gold)', 'num'], ['hp', 'Health', 'num'], ['wall', 'Is a wall (no attack)', 'bool'], ['description', 'Description', 'area'],
    ['attack.type', 'Attack kind', 'select:projectile,chain,beam,heal', 'projectile: shoots a model; chain: lightning that jumps; heal: mends towers and heroes in range'], ['attack.turnSpeed', 'Turret turn speed (°/s)', 'num', 'how fast the turret swings to a new target; it fires only once aimed'], ['attack.heal', 'Heal (share of max HP per pulse)', 'num'], ['attack.healFlat', 'Heal (flat per pulse)', 'num'], ['attack.healHeroes', 'Hero heal (share of max HP)', 'num'], ['attack.damageType', 'Damage type', 'type'],
    ['attack.damage', 'Damage', 'num'], ['attack.rate', 'Shots per second', 'num'], ['attack.range', 'Range', 'num'], ['attack.critChance', 'Crit chance', 'num', '0.1 = 10%'],
    ['attack.critMultiplier', 'Crit multiplier', 'num'], ['attack.projectile', 'Projectile model', 'ref:models'], ['attack.speed', 'Projectile speed', 'num'], ['attack.splash', 'Splash radius', 'num'],
    ['attack.explode', 'Explosion radius', 'num'], ['attack.chains', 'Jumps (chain)', 'num'], ['attack.chainRange', 'Jump range (chain)', 'num'], ['attack.falloff', 'Damage kept per jump', 'num'],
    ['attack.sound', 'Fire sound', 'text'], ['attack.color', 'Shot colour', 'color'],
  ],
  monsters: [
    ['name', 'Name', 'text'], ['model', 'Model', 'ref:models'], ['tier', 'Tier', 'int'], ['traits', 'Traits', 'traits', 'resistances, from game.json "traits"'],
    ['hp', 'Health', 'num'], ['armour', 'Armour', 'num'], ['speed', 'Speed', 'num'], ['scale', 'Scale', 'num'], ['radius', 'Radius', 'num'], ['knockbackResist', 'Knockback resist', 'num', '0..1'],
    ['focus', 'Goes for', 'select:cavern,towers,hero'], ['aggro', 'Aggro range', 'num'], ['minWave', 'First wave', 'int'], ['cost', 'Wave budget cost', 'num'], ['xp', 'XP', 'num'], ['gold', 'Gold [min, max]', 'pair'],
    ['attack.type', 'Attack kind', 'select:melee,ranged'], ['attack.damageType', 'Attack damage type', 'type'], ['attack.damage', 'Attack damage', 'num'], ['attack.range', 'Attack range', 'num'], ['attack.cooldown', 'Attack cooldown', 'num'],
    ['description', 'Description', 'area'],
  ],
  skills: [
    ['name', 'Name', 'text'], ['icon', 'Icon', 'text'], ['type', 'Kind', 'select:melee,projectile,dash'], ['damageType', 'Damage type', 'type'], ['damage', 'Damage', 'num'],
    ['school', 'Attack or spell', 'text', 'attack or spell: which mastery (and siphon) reaches it'], ['active', 'Active skill', 'bool', 'an active skill (its tree lives in Hero → Active skills)'], ['weapon', 'Needs weapon kinds', 'refs:none', 'item kinds, any of them (sword, dagger, bow, staff, instrument, shield); empty = no weapon needed'], ['mana', 'Mana per attack', 'num', 'keep mana / cooldown below the class\'s mana regen at level 1'], ['form', 'Form of', 'ref:skills', 'an attack form of this weapon attack (unlocked in the Attack branch)'], ['pulses', 'Hits per swing', 'int'], ['pierce', 'Pierce', 'int'], ['arc', 'Swing arc (°)', 'num'], ['speed', 'Projectile speed', 'num'],
    ['cooldown', 'Time between attacks (s)', 'num'], ['range', 'Range', 'num'], ['radius', 'Radius', 'num'], ['critChance', 'Crit chance', 'num'], ['critMultiplier', 'Crit multiplier', 'num'],
    ['knockback', 'Knockback', 'num'], ['stun', 'Stun (s)', 'num'], ['slow', 'Slow', 'num'], ['freeze', 'Freeze (s)', 'num'], ['model', 'Projectile model', 'ref:models'], ['color', 'Colour', 'color'], ['sound', 'Sound', 'text'], ['description', 'Description', 'area'],
  ],
  classes: [
    ['name', 'Name', 'text'], ['title', 'Title', 'text'], ['order', 'Order', 'int'], ['model', 'Model', 'ref:models'], ['basic', 'Fallback attack', 'ref:skills', 'used only when no weapon gives an attack'], ['stats.maxMana', 'Mana', 'num'], ['stats.manaRegen', 'Mana regen /s', 'num'], ['description', 'Description', 'area'],
  ],
  regions: [
    ['name', 'Name', 'text'], ['order', 'Order', 'int'], ['size', 'Map size', 'num'], ['clearRadius', 'Clear radius', 'num'], ['music', 'Music', 'text'], ['description', 'Description', 'area'],
  ],
  materials: [
    ['name', 'Name', 'text'], ['icon', 'Icon', 'text'], ['order', 'Order', 'int'], ['color', 'Colour', 'color'], ['kind', 'Kind', 'select:gem,stone'], ['element', 'Damage type', 'type', 'enchanted monsters of this type drop this gem'],
    ['shape', 'Drop shape', 'text'], ['persist', 'Kept between runs', 'bool'], ['description', 'Description', 'area'],
  ],
  items: [
    ['name', 'Name', 'text'], ['icon', 'Icon', 'text'], ['slot', 'Slot', 'select:mainHand,offHand,quiver,ring,charm'], ['offHand', 'Also fits the off hand', 'bool', 'one-handed melee weapons: dual wielding'], ['minDropLevel', 'Drops from level', 'int', 'bosses drop items with this up to wave + 2 × difficulty'], ['dropWeight', 'Drop weight', 'num', '0 = never drops'], ['attack', 'Gives the attack', 'ref:skills', 'the class attack comes from its off-hand weapon if it has one, else the main hand'], ['kind', 'Kind', 'text'], ['model', 'Model', 'ref:models'], ['twoHanded', 'Two-handed', 'bool'], ['description', 'Description', 'area'],
  ],
};
const TABS = [['towers', '🏰 Towers'], ['monsters', '👹 Monsters'], ['skills', '✨ Hero attacks'], ['classes', '🦸 Classes'], ['regions', '🗺 Regions'], ['materials', '💎 Gems'], ['items', '🗡 Items'], ['rules', '⚖ Damage & rules'], ['game', '⚙ game.json']];

const st = { tab: 'towers', sel: null, work: {}, orig: {}, removed: new Set(), undo: [], redo: [], filter: '' };
let preview = null;

/* --------------------------------------------------------------- helpers */
const getP = (o, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
function setP(o, path, v) {
  const ks = path.split('.'); let a = o;
  for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null || typeof a[ks[i]] !== 'object') { if (v === undefined) return; a[ks[i]] = {}; } a = a[ks[i]]; }
  const k = ks[ks.length - 1];
  if (v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v))) delete a[k]; else a[k] = v;
}
const isDirty = (p) => st.orig[p] !== JSON.stringify(st.work[p]);
const dirty = () => Object.keys(st.work).filter(isDirty);
const tablePaths = (t) => Object.keys(st.work).filter((p) => p.startsWith(t + '/')).sort((a, b) => ((st.work[a].order || 0) - (st.work[b].order || 0)) || a.localeCompare(b));
function files() { const f = {}; for (const [p, o] of Object.entries(source.files)) if (!(p in st.work) && !st.removed.has(p)) f[p] = o; return Object.assign(f, st.work); }
let resK = '', resV = null;
function R() { const k = JSON.stringify(st.work); if (k !== resK) { const s = source.files; source.files = files(); try { resV = resolved(); } catch (e) { resV = null; } source.files = s; resK = k; } return resV; }
const game = () => st.work['game.json'] || {};

function load() {
  st.work = {}; st.orig = {}; st.removed.clear(); st.undo = []; st.redo = [];
  for (const [p, o] of Object.entries(source.files)) if (o && (p === 'game.json' || Object.keys(SCHEMA).some((t) => p.startsWith(t + '/')))) { st.work[p] = clone(o); st.orig[p] = JSON.stringify(o); }
  $('welcome').hidden = !!st.work['game.json'];
  preview = null;
  if (st.sel && !st.work[st.sel]) st.sel = null;
  render();
}

function snap() { return JSON.stringify({ w: st.work, r: [...st.removed] }); }
function change(fn, full = false) {
  st.undo.push(snap()); if (st.undo.length > 200) st.undo.shift(); st.redo = [];
  fn();
  if (full) render(); else { renderList(); renderInfo(); }
}
function restore(s) { const o = JSON.parse(s); st.work = o.w; st.removed = new Set(o.r); if (st.sel && !st.work[st.sel]) st.sel = null; render(); }

/* ------------------------------------------------------------------ list */
function renderTabs() {
  const t = $('tabs'); t.textContent = '';
  for (const [id, label] of TABS) {
    const d = id === 'rules' || id === 'game' ? isDirty('game.json') : tablePaths(id).some(isDirty);
    t.append(el('button', { className: st.tab === id ? 'on' : '', onclick: () => { st.tab = id; st.sel = id === 'rules' || id === 'game' ? 'game.json' : null; render(); } }, label, d ? ' ●' : ''));
  }
}
function renderList() {
  renderTabs();
  const box = $('list'); box.textContent = '';
  const single = st.tab === 'rules' || st.tab === 'game';
  $('list-title').textContent = single ? 'game.json' : (TABS.find((x) => x[0] === st.tab) || [, ''])[1];
  for (const b of ['n-new', 'n-copy', 'n-del']) $(b).disabled = single;
  if (single) { box.append(el('div', { className: 'it sel' }, 'game.json', isDirty('game.json') ? el('span', { className: 'dirty' }, '●') : '')); return; }
  const f = st.filter.toLowerCase();
  for (const p of tablePaths(st.tab)) {
    const o = st.work[p];
    const label = `${mark(o.icon)} ${o.name || o.id}`;
    if (f && !(label + ' ' + o.id).toLowerCase().includes(f)) continue;
    box.append(el('div', { className: 'it' + (p === st.sel ? ' sel' : ''), onclick: () => { st.sel = p; render(); } }, el('span', {}, label), el('span', { className: 'muted' }, isDirty(p) ? el('span', { className: 'dirty' }, '● ') : '', o.id)));
  }
}

/* ------------------------------------------------------------------ form */
function input(kind, v, on, help) {
  const opts = (list, cur, blank = true) => { const s = el('select'); if (blank) s.append(el('option', { value: '', textContent: '-' })); for (const [val, txt] of list) s.append(el('option', { value: val, textContent: txt, selected: String(cur) === String(val) })); return s; };
  if (kind === 'num' || kind === 'int') { const i = el('input', { type: 'number', step: kind === 'int' ? 1 : 'any', value: v === undefined ? '' : v }); i.oninput = () => on(i.value === '' ? undefined : +i.value); return i; }
  if (kind === 'bool') { const i = el('input', { type: 'checkbox', checked: !!v }); i.onchange = () => on(i.checked ? true : undefined); return i; }
  if (kind === 'color') { const t = el('input', { type: 'text', value: v || '' }), c = el('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(v || '') ? v : '#ffffff' }); t.oninput = () => { on(t.value); if (/^#[0-9a-f]{6}$/i.test(t.value)) c.value = t.value; }; c.oninput = () => { t.value = c.value; on(c.value); }; return el('div', { className: 'rowl', style: 'grid-template-columns:1fr 40px' }, t, c); }
  if (kind === 'area') { const a = el('textarea', { rows: 3, value: v || '' }); a.style.fontFamily = 'inherit'; a.oninput = () => on(a.value); return a; }
  if (kind === 'type') { const s = opts(TYPES.map((t) => [t, t]), v); s.onchange = () => on(s.value || undefined); return s; }
  if (kind === 'pair') {
    const a = Array.isArray(v) ? v.slice() : [v, v];
    const x = el('input', { type: 'number', step: 'any', value: a[0] === undefined ? '' : a[0] }), y = el('input', { type: 'number', step: 'any', value: a[1] === undefined ? '' : a[1] });
    x.oninput = () => { a[0] = +x.value; on(a.slice()); }; y.oninput = () => { a[1] = +y.value; on(a.slice()); };
    return el('div', { className: 'rowl', style: 'grid-template-columns:1fr 1fr' }, x, y);
  }
  if (kind.startsWith('select:')) { const s = opts(kind.slice(7).split(',').map((x) => [x, x]), v); s.onchange = () => on(s.value || undefined); return s; }
  if (kind.startsWith('ref:')) { const t = kind.slice(4), ids = Object.keys((R() || {})[t] || {}).sort(); const s = opts(ids.map((x) => [x, x]), v); if (v && !ids.includes(v)) s.append(el('option', { value: v, textContent: `${v} (missing!)`, selected: true })); s.onchange = () => on(s.value || undefined); return s; }
  if (kind === 'refs:none') { const i = el('input', { type: 'text', value: (v || []).join(', ') }); i.onchange = () => on(i.value.split(',').map((x) => x.trim()).filter(Boolean)); return i; }
  if (kind.startsWith('refs:')) { const i = el('input', { type: 'text', value: (v || []).join(', '), title: 'ids, separated by commas' }); i.onchange = () => on(i.value.split(',').map((x) => x.trim()).filter(Boolean)); return i; }
  if (kind === 'traits') {
    const all = Object.keys(game().traits || {}).filter((k) => !k.startsWith('_')); const cur = new Set(v || []); const c = el('div', { className: 'chips' });
    for (const t of all) c.append(el('span', { className: 'chip' + (cur.has(t) ? ' on' : ''), onclick: (e) => { cur.has(t) ? cur.delete(t) : cur.add(t); e.target.classList.toggle('on'); on(cur.size ? [...cur] : undefined); } }, t));
    if (!all.length) c.append(el('span', { className: 'muted' }, 'no traits in game.json'));
    return c;
  }
  const i = el('input', { type: 'text', value: v === undefined ? '' : v }); i.oninput = () => on(i.value); return i;
}

function renderForm() {
  const box = $('form'); box.textContent = '';
  if (st.tab === 'rules') return renderRules(box);
  const p = st.sel, o = p && st.work[p];
  if (!o) { box.append(el('p', { className: 'muted', style: 'margin-top:20px' }, st.tab === 'game' ? '' : 'Pick an entry on the left, or make a new one.')); return; }
  box.append(el('h3', {}, `${mark(o.icon)} ${o.name || o.id}`, el('span', { className: 'muted', style: 'font-weight:400' }, p)));
  const schema = SCHEMA[st.tab] || [];
  const f = el('div', { className: 'form' });
  if (st.tab !== 'game') {
    const id = el('input', { type: 'text', value: o.id });
    id.onchange = () => renameEntry(p, id.value.trim());
    f.append(el('label', {}, 'Id'), el('div', {}, id, el('span', { className: 'muted', style: 'font-size:11px' }, ' renaming does not update references in other files')));
  }
  const used = new Set(['id']), sub = {}; // sub: top-level object -> its keys already in the form
  for (const [path, label, kind, help] of schema) {
    const ks = path.split('.');
    if (ks.length > 1) (sub[ks[0]] = sub[ks[0]] || new Set()).add(ks[1]); else used.add(path);
    f.append(el('label', { title: help || '' }, label), el('div', {}, input(kind, getP(o, path), (v) => change(() => setP(o, path, v))), help ? el('div', { className: 'muted', style: 'font-size:11px' }, help) : ''));
  }
  box.append(f);
  // every other field as JSON (for "attack": only the keys that are not in the form above)
  const keys = Object.keys(o).filter((k) => !used.has(k));
  if (keys.length) box.append(el('h3', {}, 'Other fields (JSON)'));
  for (const k of keys) {
    const part = sub[k] && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]);
    const shown = part ? Object.fromEntries(Object.entries(o[k]).filter(([kk]) => !sub[k].has(kk))) : o[k];
    if (part && !Object.keys(shown).length) continue;
    const text = JSON.stringify(shown, null, 2);
    const ta = el('textarea', { rows: Math.min(18, text.split('\n').length + 1), value: text });
    const msg = el('span', { className: 'muted', style: 'font-size:11px' });
    ta.oninput = () => {
      try {
        const v = JSON.parse(ta.value); msg.textContent = '';
        change(() => {
          if (!part) { o[k] = v; return; }
          for (const kk of Object.keys(o[k])) if (!sub[k].has(kk)) delete o[k][kk];
          Object.assign(o[k], v);
        });
      } catch (e) { msg.textContent = '✗ ' + e.message; msg.className = 'bad'; }
    };
    box.append(el('details', { className: 'jf', open: k === 'specials' || k === 'gems' || k === 'monsters' }, el('summary', {}, part ? `${k} (more)` : k), ta, msg));
  }
  const add = el('input', { type: 'text', placeholder: 'new field name…', style: 'width:180px' });
  box.append(el('div', { style: 'margin-top:8px' }, add, ' ', el('button', { className: 'small', textContent: 'Add field', onclick: () => { const k = add.value.trim(); if (k && !(k in o)) change(() => { o[k] = 0; }, true); } })));
  box.append(el('h3', {}, 'Whole file'), (() => { const ta = el('textarea', { rows: 12, value: JSON.stringify(o, null, 2) }); const b = el('button', { className: 'small', textContent: 'Apply', onclick: () => { try { const v = JSON.parse(ta.value); change(() => { st.work[p] = v; }, true); } catch (e) { toast(e.message, true); } } }); return el('div', {}, ta, b); })());
}

/* -------------------------------------------------- damage types and rules */
function renderRules(box) {
  const g = game(); if (!g.damageTypes) { box.append(el('p', { className: 'bad' }, 'game.json has no "damageTypes".')); return; }
  const s = el('div', { className: 'sect' });
  const numIn = (obj, key, w = 58) => { const i = el('input', { type: 'number', step: 'any', value: obj[key] === undefined ? '' : obj[key], style: `width:${w}px` }); i.oninput = () => change(() => { if (i.value === '') delete obj[key]; else obj[key] = +i.value; }); return i; };
  const gems = Object.values((R() || {}).materials || {}).filter((m) => m.kind === 'gem' || m.element).map((m) => m.id);

  s.append(el('h3', {}, 'Damage types'), el('p', { className: 'muted' }, 'Armour: whether armour reduces this type. Crit: what a critical hit does; "max" is the effect at full strength (seconds, or the slow / weaken / shock amount where named).'));
  const t = el('table', { className: 'grid' }, el('tr', {}, ...['Type', 'Name', 'Icon', 'Gem', 'Armour', 'Crit effect', 'max (s)', 'other crit numbers'].map((h) => el('th', {}, h))));
  for (const ty of TYPES) {
    const D = g.damageTypes[ty]; if (!D) continue; D.crit = D.crit || {};
    const name = el('input', { type: 'text', value: D.name || '' }); name.oninput = () => change(() => { D.name = name.value; });
    const icon = el('input', { type: 'text', value: D.icon || '', style: 'width:160px', placeholder: 'emoji or art/icons/x.svg', title: 'An emoji, or a picture file such as art/icons/fire.svg' }); icon.oninput = () => change(() => { D.icon = icon.value; });
    const gem = el('select'); for (const x of gems) gem.append(el('option', { value: x, textContent: x, selected: D.gem === x })); gem.onchange = () => change(() => { D.gem = gem.value; });
    const arm = el('input', { type: 'checkbox', checked: D.armour !== false }); arm.onchange = () => change(() => { D.armour = arm.checked; });
    const other = el('div', { style: 'display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-start' });
    for (const k of Object.keys(D.crit)) if (!['effect', 'max', 'text', 'nova'].includes(k) && typeof D.crit[k] === 'number') other.append(el('label', {}, k, ' ', numIn(D.crit, k, 52)));
    if (D.crit.nova) for (const k of Object.keys(D.crit.nova)) other.append(el('label', {}, 'nova.' + k, ' ', numIn(D.crit.nova, k, 48)));
    t.append(el('tr', {}, el('td', {}, ty), el('td', {}, name), el('td', {}, icon), el('td', {}, gem), el('td', {}, arm), el('td', { title: D.crit.text || '' }, D.crit.effect || '-'), el('td', {}, numIn(D.crit, 'max')), el('td', {}, other)));
  }
  s.append(t);

  const CE = g.critEffects = g.critEffects || {};
  s.append(el('h3', {}, 'Crit effect strength'), el('p', { className: 'muted' }, 'A crit\'s effect grows with the crit\'s damage compared to the target\'s maximum health: nothing below "min", full effect at "full" (0.10 = a crit for 10% of its health). Bosses get "bossMult" of the duration.'),
    el('div', { style: 'display:flex;gap:14px' }, ...['min', 'full', 'bossMult'].map((k) => el('label', {}, k + ' ', numIn(CE, k)))));

  // traits matrix
  const TR = g.traits = g.traits || {};
  s.append(el('h3', {}, 'Monster traits (damage taken)', el('span', {}, (() => { const i = el('input', { type: 'text', placeholder: 'new trait' }); return el('span', {}, i, ' ', el('button', { className: 'small', textContent: 'Add', onclick: () => { const k = i.value.trim(); if (k && !TR[k]) change(() => { TR[k] = {}; }, true); } })); })())),
    el('p', { className: 'muted' }, '1 = normal, 0.5 = half damage, 1.4 = 40% more. Empty = normal. Monsters get traits in their own file.'));
  const tt = el('table', { className: 'grid' }, el('tr', {}, el('th', {}, 'Trait'), ...TYPES.map((x) => el('th', {}, x)), el('th', {}, 'Used by'), el('th', {}, '')));
  const mons = Object.values((R() || {}).monsters || {});
  for (const [k, row] of Object.entries(TR)) {
    if (k.startsWith('_')) continue;
    tt.append(el('tr', {}, el('td', {}, k), ...TYPES.map((x) => el('td', {}, numIn(row, x, 50))), el('td', { style: 'text-align:left;max-width:200px' }, mons.filter((m) => (m.traits || []).includes(k)).map((m) => m.name).join(', ') || '-'),
      el('td', {}, el('button', { className: 'small danger', textContent: '×', onclick: () => { if (confirm(`Remove trait "${k}"?`)) change(() => { delete TR[k]; }, true); } }))));
  }
  s.append(tt);

  const SR = g.statusRules = g.statusRules || {};
  s.append(el('h3', {}, 'Status rules (damage taken while…)'), el('p', { className: 'muted' }, 'chilled / frozen: e.g. poison 0.35 = poison barely works on cold monsters. burning: cold 0.7 = fire protects against cold.'));
  const st2 = el('table', { className: 'grid' }, el('tr', {}, el('th', {}, 'Status'), ...TYPES.map((x) => el('th', {}, x))));
  for (const [k, row] of Object.entries(SR)) if (!k.startsWith('_')) st2.append(el('tr', {}, el('td', {}, k), ...TYPES.map((x) => el('td', {}, numIn(row, x, 50)))));
  s.append(st2);

  const EN = g.enchanted = g.enchanted || {};
  s.append(el('h3', {}, 'Enchanted monsters'), el('p', { className: 'muted' }, 'Chance per wave = perDifficulty × difficulty + perWave × wave (over 1 = that many for sure plus the rest as a chance). Each drops "gems" of its element\'s gem; besides that, every cleared wave gives everyone "waveReward" random gem(s).'));
  const ew = el('div', { style: 'display:flex;flex-wrap:wrap;gap:10px' });
  for (const k of Object.keys(EN)) if (typeof EN[k] === 'number') ew.append(el('label', {}, k + ' ', numIn(EN, k, 60)));
  if (EN.burst) for (const k of Object.keys(EN.burst)) if (typeof EN.burst[k] === 'number') ew.append(el('label', {}, 'burst.' + k + ' ', numIn(EN.burst, k, 60)));
  s.append(ew);
  box.append(s);
}

/* ------------------------------------------------------------- info pane */
function renderInfo() {
  const box = $('info'); box.textContent = '';
  const D = R(), p = st.sel, o = p && st.work[p];
  const pv = $('preview');
  const showModel = (modelId, kind = 'tower') => {
    if (!D || !modelId || !D.models[modelId]) { pv.hidden = true; return; }
    pv.hidden = false;
    try {
      if (!preview) preview = new Preview({ ...D });
      preview.data = { ...D, towers: { ...D.towers, __pv: { model: modelId } } };
      preview.lib.setData(D.models, '');
      preview.key = ''; preview.show(pv, kind === 'class' ? 'class' : 'tower', kind === 'class' ? o.id : '__pv');
    } catch (e) { pv.hidden = true; }
  };
  pv.hidden = true;
  if (!D) { box.append(el('p', { className: 'bad' }, 'The data does not load - check the JSON.')); return; }
  if (o && st.tab === 'towers') {
    showModel(o.model);
    const a = o.attack || {}, T = (D.game.damageTypes || {})[a.damageType || 'physical'] || {};
    if (a.damage) box.append(el('div', { className: 'card' }, el('b', {}, 'At level 0'), el('div', {}, `${mark(T.icon)} ${a.damageType || 'physical'} · ${a.damage} dmg × ${a.rate}/s = ${(a.damage * a.rate).toFixed(1)} dps before crits`),
      el('div', { className: 'muted' }, `Crit: ${Math.round((a.critChance || 0) * 100)}% for ×${a.critMultiplier || 1.5} → ${T.crit ? T.crit.text || T.crit.effect : '-'}`),
      el('div', { className: 'muted' }, `Gem for its trees: ${T.gem || '-'}`)));
    const nodes = Object.values(D.towertree).filter((n) => n.tree === o.id);
    box.append(el('div', { className: 'card' }, el('b', {}, 'Tower trees'), el('div', {}, `${nodes.filter((n) => !n.evolution).length} primary, ${nodes.filter((n) => n.evolution).length} evolution nodes`), el('a', { href: 'tree-editor.html' }, 'Open the tree editor')));
  }
  if (o && st.tab === 'monsters') {
    showModel(o.model);
    const tr = (o.traits || []), TR = D.game.traits || {};
    const row = TYPES.map((t) => { let m = 1; for (const x of tr) if (TR[x] && TR[x][t] !== undefined) m *= TR[x][t]; return [t, m]; });
    box.append(el('div', { className: 'card' }, el('b', {}, 'Damage taken (from traits)'), el('div', {}, ...row.map(([t, m]) => el('span', { className: 'pill ' + (m > 1.001 ? 'mul-hi' : m < 0.999 ? 'mul-lo' : '') }, `${t} ×${+m.toFixed(2)}`))),
      el('div', { className: 'muted', style: 'margin-top:4px' }, 'Armour still lowers physical, fire, cold, lightning and seismic (not arcane or poison).')));
    const regs = Object.values(D.regions).filter((r) => (r.monsters || []).some((m) => m.type === o.id) || (r.bosses || []).includes(o.id));
    box.append(el('div', { className: 'card' }, el('b', {}, 'Appears in'), el('div', {}, regs.map((r) => r.name).join(', ') || el('span', { className: 'bad' }, 'no region (add it to a region\'s "monsters")'))));
  }
  if (o && st.tab === 'classes') showModel(o.model, 'class');
  if (o && (st.tab === 'items' || st.tab === 'skills') && o.model) showModel(o.model);
  if (o && st.tab === 'materials') {
    const used = { hero: 0, tower: 0 };
    for (const n of Object.values(D.skilltree)) if (n.cost && n.cost.gem === o.id) used.hero++;
    for (const n of Object.values(D.towertree)) if (n.cost && n.cost.gem === o.id) used.tower++;
    const regs = Object.values(D.regions).filter((r) => r.gems && r.gems[o.id]).map((r) => `${r.name} (${r.gems[o.id]})`);
    box.append(el('div', { className: 'card' }, el('b', {}, 'Used by'), el('div', {}, `${used.hero} hero nodes, ${used.tower} tower nodes`), el('div', { className: 'muted' }, 'Region weights (which enchanted elements show up): ' + (regs.join(', ') || '-'))));
  }
  if (o && st.tab === 'skills') {
    const cls = Object.values(D.classes).filter((c) => c.basic === o.id || (c.skills || []).includes(o.id)).map((c) => c.name);
    box.append(el('div', { className: 'card' }, el('b', {}, 'Used by'), el('div', {}, cls.join(', ') || '-')));
  }
  const ws = D.warnings.filter((w) => !o || w.startsWith(p.replace(/\.json$/, '')) || st.tab === 'rules');
  box.append(el('h3', {}, `Checks (${D.warnings.length} in all)`), el('div', { className: 'warns' }, ...(ws.length ? ws.slice(0, 80).map((w) => el('div', { className: 'bad' }, w)) : [el('div', { className: 'okc' }, '✔ No problems')])));
}

/* --------------------------------------------------------------- actions */
function uniq(t, base) { let id = base, k = 2; while (st.work[`${t}/${id}.json`]) id = `${base}_${k++}`; return id; }
const TEMPLATES = {
  towers: { name: 'New Tower', icon: '🗼', order: 20, color: '#cccccc', model: 'tower_arrow', cost: 70, hp: 300, description: '', attack: { type: 'projectile', damage: 10, damageType: 'physical', rate: 1, range: 7, critChance: 0.05, critMultiplier: 1.5, projectile: 'proj_arrow', speed: 16 }, upgrades: { damage: { name: 'Damage', cap: 1, step: 0.07, cost: { base: 30, growth: 1.14 } }, range: { name: 'Range', cap: 1, step: 0.06, cost: { base: 22, growth: 1.14 } }, rate: { name: 'Firing rate', cap: 1, step: 0.06, cost: { base: 30, growth: 1.14 } } }, specials: [] },
  monsters: { name: 'New Monster', model: 'monster_melee1', scale: 1, radius: 0.4, hp: 30, speed: 2.5, focus: 'cavern', aggro: 5, attack: { type: 'melee', damage: 8, range: 1.2, arc: 100, cooldown: 1.2, windup: 0.3 }, gold: [3, 5], xp: 8, cost: 1 },
  skills: { name: 'New Skill', icon: '✨', type: 'projectile', damage: 20, damageType: 'physical', cooldown: 6, range: 8, color: '#ffffff', sound: 'hit', critChance: 0.05, critMultiplier: 1.5, description: '' },
  materials: { name: 'New Gem', icon: '♦', order: 10, color: '#ffffff', kind: 'gem', persist: true, description: '' },
};
function newEntry() {
  const t = st.tab; if (!SCHEMA[t]) return;
  const id = uniq(t, 'new_' + t.replace(/s$/, ''));
  const o = { id, ...clone(TEMPLATES[t] || { name: 'New' }) };
  const p = `${t}/${id}.json`;
  change(() => { st.work[p] = o; st.removed.delete(p); });
  st.sel = p; render();
}
function copyEntry() {
  const p = st.sel; if (!p || !st.work[p] || !SCHEMA[st.tab]) return;
  const o = clone(st.work[p]); o.id = uniq(st.tab, o.id + '_copy'); if (o.name) o.name += ' (copy)';
  const q = `${st.tab}/${o.id}.json`;
  change(() => { st.work[q] = o; });
  st.sel = q; render();
}
function delEntry() {
  const p = st.sel; if (!p || !SCHEMA[st.tab]) return;
  if (!confirm(`Delete ${p}? Anything that refers to "${st.work[p].id}" will show a warning.`)) return;
  change(() => { delete st.work[p]; if (p in st.orig) st.removed.add(p); });
  st.sel = null; render();
}
function renameEntry(p, nid) {
  nid = nid.replace(/[^a-zA-Z0-9_-]/g, '_'); const t = p.split('/')[0];
  if (!nid || nid === st.work[p].id) return;
  const q = `${t}/${nid}.json`; if (st.work[q]) { toast('That id is taken.', true); return; }
  change(() => { const o = st.work[p]; o.id = nid; delete st.work[p]; st.work[q] = o; if (p in st.orig) st.removed.add(p); });
  st.sel = q; render();
}
async function save() {
  const writes = {}; for (const p of dirty()) writes[p] = st.work[p];
  const removes = [...st.removed];
  if (!Object.keys(writes).length && !removes.length) return toast('Nothing to save.');
  const ok = await saveFiles(writes, removes);
  if (ok === null) return; // not written: still unsaved
  for (const p of Object.keys(writes)) st.orig[p] = JSON.stringify(st.work[p]);
  for (const p of removes) delete st.orig[p];
  st.removed.clear();
  if (ok) toast(`Saved ${Object.keys(writes).length} file(s). data/bundle.bin was rebuilt: reload the game to see it.`);
  render();
}

function render() { renderList(); renderForm(); renderInfo(); }

function boot() {
  const { status, go } = wireFolderButtons(load);
  $('w-open').onclick = () => go(openFolder); $('w-reopen').onclick = () => go(reopenFolder);
  $('b-save').onclick = save;
  $('b-revert').onclick = () => { if (confirm('Throw away all unsaved changes?')) load(); };
  $('b-undo').onclick = () => { if (st.undo.length) { st.redo.push(snap()); restore(st.undo.pop()); } };
  $('b-redo').onclick = () => { if (st.redo.length) { st.undo.push(snap()); restore(st.redo.pop()); } };
  $('n-new').onclick = newEntry; $('n-copy').onclick = copyEntry; $('n-del').onclick = delEntry;
  $('filter').oninput = () => { st.filter = $('filter').value; renderList(); };
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); }
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); $('b-undo').click(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); $('b-redo').click(); }
  });
  window.addEventListener('beforeunload', (e) => { if (dirty().length || st.removed.size) { e.preventDefault(); e.returnValue = ''; } });
  const want = new URLSearchParams(location.search).get('tab'); if (want && TABS.some((t) => t[0] === want)) st.tab = want;
  autoLoad().then((ok) => { status(); if (ok) load(); else $('welcome').hidden = false; });
}
boot();
window.__data = st;
