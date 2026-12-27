// Permanent progress (kept in this browser): gems, the hero skill tree, the tower passive trees, unlocked regions, records.
// Also the stat maths shared by the menus and the game: what the hero and each tower end up with.

import { isTestKey } from './testkey.js';
import { HERO_TYPE_DEFAULTS, mastery } from './dmg.js';
import { LEGACY_COSTS, LEGACY_HERO_V5 } from './legacy.js';
import { $t, $n, $x } from './lang.js';
import { layOut, tidy, putDown, freePlace, under, cover, emptyBag, sizeOf, stashTabs } from './bag.js';

const KEY = 'towerdefense.profile.v1'; // v1-v6: the one save (moved into the save list on first load)
const SAVES_KEY = 'towerdefense.saves'; // { current, list: [{ id, name, classId, created, last }] }
const SAVE_PREFIX = 'towerdefense.save.';
const SETTINGS_KEY = 'towerdefense.settings'; // settings are shared by every save
export const PROFILE_VERSION = 3; // 2 = v5: new damage types and gems (trees refunded once); 3 = v6: new hero tree (refunded once)

export const DEFAULT_SETTINGS = {
  sound: 0.7, music: 0.45, shadows: true, renderScale: 1, particles: 1,
  damageNumbers: true, slowInMenus: true, autoAttack: true, backArm: true, portalNotice: true, unlockAll: false, showGrid: true, autoQuality: true, fpsLimit: 'auto', showFps: false, theme: 'steel', themeV: 58, tilt: true, steps: true, buildGrid: false, spinItems: true, look: 'comic', lookV: 23, skyShadows: true, critters: true, lamps: true, effects: 'basic', lines: 'soft', brightness: 1, minimap: true, minimapSize: 0, fullscreen: true, treeZoom: 1,
  northArrow: true, minimapNorth: true, gateArrows: true, menuSpeed: 0.25, levelUpPause: true, roguelike: false, hudScale: 1, healthBars: true,
  gamepad: true, padRumble: true, padDeadzone: 0.2,
  keys: { up: 'w', down: 's', left: 'a', right: 'd', dash: ' ', skill1: '1', skill2: '2', skill3: '3', skill4: '4', skill5: '5', skill6: '6', potionHp: 'z', potionMana: 'x', aura: 'v', stance: 'g', block: 'f', rotLeft: 'q', rotRight: 'e', build: 'b', repair: 'r', nextWave: 'n', map: 'm', pause: 'p', bag: 'i', photo: 'c', tiltLow: 't', tiltHigh: 'y', camReset: 'h' },
};
export const KEY_ACTIONS = [['up', $n('Move up')], ['down', $n('Move down')], ['left', $n('Move left')], ['right', $n('Move right')], ['dash', $n('Dodge (class skill)')], ['skill1', $n('Active skill 1')], ['skill2', $n('Active skill 2')], ['skill3', $n('Active skill 3')], ['skill4', $n('Active skill 4')], ['skill5', $n('Active skill 5')], ['skill6', $n('Active skill 6')], ['potionHp', $n('Health potion')], ['potionMana', $n('Mana potion')], ['aura', $n('Aura on / off')], ['stance', $n('Mercenary: follow / defend')], ['block', $n('Block (hold; also the right mouse button)')], ['rotLeft', $n('Rotate view left')], ['rotRight', $n('Rotate view right')], ['build', $n('Build mode')], ['repair', $n('Repair all')], ['nextWave', $n('Call next wave')], ['map', $n('Map: small / big / see-through')], ['pause', $n('Pause')], ['bag', $n('Inventory')], ['photo', $n('Photo mode')], ['tiltLow', $n('Lower the camera (hold)')], ['tiltHigh', $n('Raise the camera (hold)')], ['camReset', $n('Restore the camera angle')]];

/** A node's point limit: none unless the file sets "maxPoints" (skill unlocks are 1). */
export const maxOf = (node) => (node && node.maxPoints > 0 ? node.maxPoints : Infinity);
/** A "mult" bonus as a factor. Reductions (negative) shrink more and more slowly and never reach zero: -0.5 -> 1/1.5. */
export const factor = (m) => (!m ? 1 : m >= 0 ? 1 + m : 1 / (1 - m));

export function newProfile() {
  return { version: PROFILE_VERSION, name: '', started: false, free: { hero: 0, towers: 0 }, gems: {}, gold: 0, hero: {}, towers: {}, attackForm: {}, skillOrder: {}, inventory: null, classId: 'warrior', unlocked: {}, best: {}, totals: { runs: 0, kills: 0, waves: 0, bestWave: 0 }, settings: { ...DEFAULT_SETTINGS }, last: {} };
}

let locked = false; // v46: nothing is written any more (see addSaves and deleteSave)
let memory = null; // when localStorage is blocked (private mode on some phones) progress lives for this session only
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* blocked */ } },
};

/** The list of save files (one hero each). The save from before v7 becomes the first one. */
export function saveList() {
  let S = ls.get(SAVES_KEY);
  if (!S || !Array.isArray(S.list)) {
    S = { current: null, list: [] };
    const old = ls.get(KEY);
    if (old && typeof old === 'object') {
      const id = 'a';
      ls.set(SAVE_PREFIX + id, old);
      if (old.settings) ls.set(SETTINGS_KEY, old.settings);
      S = { current: id, list: [{ id, name: old.name || '', classId: old.classId || 'warrior', created: Date.now(), last: Date.now() }] };
    }
    ls.set(SAVES_KEY, S);
  }
  return S;
}

/** Start a new save (a new hero): it becomes the current one; the page then reloads into the new-player screen. */
export function newSave() {
  const S = saveList();
  const id = Date.now().toString(36);
  S.list.push({ id, name: '', classId: 'warrior', created: Date.now(), last: Date.now() });
  S.current = id;
  ls.set(SAVES_KEY, S);
  return id;
}
export function useSave(id) { const S = saveList(); if (S.list.some((x) => x.id === id)) { S.current = id; ls.set(SAVES_KEY, S); } }
export function deleteSave(id) {
  const S = saveList(); if (id === S.current) locked = true; // (its page loads again: it must not save itself once more on the way out)
  S.list = S.list.filter((x) => x.id !== id);
  ls.del(SAVE_PREFIX + id);
  if (S.current === id) S.current = S.list.length ? S.list[0].id : null;
  ls.set(SAVES_KEY, S);
}
/** A save's profile without making it current (for the save list). */
export function peekSave(id) { const p = ls.get(SAVE_PREFIX + id); return p && typeof p === 'object' ? p : null; }

/** v46: every hero on this device and the settings, for a save file (js/savefile.js). p: the hero being played. */
export function heroSaves(p) {
  saveProfile(p); const S = saveList(), heroes = [];
  for (const e of S.list) { const d = e.id === p.saveId ? p : peekSave(e.id); if (d && d.name) heroes.push({ id: e.id, name: d.name, classId: d.classId, created: e.created, last: e.last, data: { ...d, settings: undefined } }); }
  return { current: S.current, heroes, settings: { ...p.settings, unlockAll: false, unlockKey: undefined }, stash: stashItems() }; // (v54: the shared stash goes with them)
}
/**
 * v46: puts the heroes of a save file on this device. replace: they take the place of everything here, settings too; else they come beside the
 * heroes that are here (the same hero in another state is kept twice, exactly the same one is left out). Nothing that was here is removed before
 * the new ones are safely stored. Returns { added, same, reload } or null when the browser has no room.
 */
export function addSaves(g, replace, p) {
  if (!replace) saveProfile(p);
  const S = saveList(), old = S.list, fresh = [], wrote = [], plain = (o) => JSON.stringify({ ...o, settings: undefined, saveId: undefined }); let same = 0, cur = null;
  const room = () => { let id; do id = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); while (ls.get(SAVE_PREFIX + id)); return id; };
  for (const h of g.heroes) {
    const id = String(h.id).replace(/[^a-z0-9]/gi, '').slice(0, 24) || room(), here = old.some((e) => e.id === id) ? (id === p.saveId ? p : peekSave(id)) : null;
    if (!replace && here && plain(here) === plain(h.data)) { same++; continue; }
    const to = here || ls.get(SAVE_PREFIX + id) || fresh.some((e) => e.id === id) ? room() : id;
    if (!ls.set(SAVE_PREFIX + to, { ...h.data, saveId: to })) { for (const w of wrote) ls.del(SAVE_PREFIX + w); return null; }
    wrote.push(to); fresh.push({ id: to, name: String(h.data.name || ''), classId: h.data.classId || 'warrior', created: h.created || Date.now(), last: h.last || Date.now() }); if (h.id === g.current) cur = to;
  }
  const blank = !p.name && fresh.length > 0, gone = replace ? old : blank ? old.filter((e) => e.id === p.saveId) : []; // an unnamed new hero makes room for the ones that come in
  const list = [...old.filter((e) => !gone.includes(e)), ...fresh], current = replace || blank ? cur || fresh[0].id : S.current;
  if (!ls.set(SAVES_KEY, { current, list })) { for (const w of wrote) ls.del(SAVE_PREFIX + w); return null; }
  for (const e of gone) ls.del(SAVE_PREFIX + e.id);
  if (replace && g.settings && typeof g.settings === 'object') { const own = ls.get(SETTINGS_KEY) || {}; ls.set(SETTINGS_KEY, { ...g.settings, unlockAll: !!own.unlockAll, unlockKey: own.unlockKey }); } // (v72: the test setting stays as it is on this device)
  let stash = 0; if (Array.isArray(g.stash)) { // v54: the stash: takes the place of the one here, or what is not in it yet comes to it (a file from before v54 has none: nothing changes)
    const here = replace ? [] : stashItems(), more = g.stash.filter((x) => x && x.base && x.uid && !here.some((y) => y.uid === x.uid)).slice(0, 600); if ((replace || more.length) && ls.set(STASH_KEY, { items: [...here, ...more] })) stash = more.length;
  }
  if (gone.length) locked = true;
  return { added: fresh.length, same, stash, reload: gone.length > 0 };
}

export function loadProfile() {
  const S = saveList();
  if (!S.current || !S.list.some((x) => x.id === S.current)) { // no save yet: start the first one
    if (!S.list.length) { newSave(); return loadProfile(); }
    S.current = S.list[0].id; ls.set(SAVES_KEY, S);
  }
  let p = ls.get(SAVE_PREFIX + S.current);
  if (!p && memory && memory.saveId === S.current) p = memory;
  const base = newProfile();
  const shared = ls.get(SETTINGS_KEY) || (p && p.settings) || {};
  if (!(shared.themeV >= 58) && shared.theme === 'original') delete shared.theme; // v58: Cold Steel is the default now; saves from before get it once (Vibrant can be picked again)
  if (!(shared.lookV >= 23) && shared.look === 'classic') delete shared.look; // v23: Comic is the default now; saves from before get it once (Classic can be picked again)
  const settings = { ...DEFAULT_SETTINGS, ...shared, keys: { ...DEFAULT_SETTINGS.keys, ...((shared && shared.keys) || {}) } };
  if (settings.keys.pause === 'escape' && !Object.values(settings.keys).includes('p')) settings.keys.pause = 'p'; // v36: P pauses (Esc always does as well)
  if (settings.unlockAll && !isTestKey(settings.unlockKey)) { settings.unlockAll = false; delete settings.unlockKey; } // v72: the test setting needs its password
  if (!((shared && shared.keys) || {}).block && Object.entries(settings.keys).some(([k, v]) => k !== 'block' && v === settings.keys.block)) settings.keys.block = ['c', 'h', 'k', 'l', 'y', 'u'].find((c) => !Object.values(settings.keys).includes(c)) || ''; // v43: F was taken already
  for (const n of ['bag', 'photo', 'tiltLow', 'tiltHigh', 'camReset']) if (!(n in ((shared && shared.keys) || {})) && Object.entries(settings.keys).some(([k, v]) => k !== n && v === settings.keys[n])) settings.keys[n] = ''; // v57: a key that already does something else keeps doing that
  if (!p || typeof p !== 'object') return { ...base, saveId: S.current, settings };
  return migrate({ ...base, ...p, saveId: S.current, version: p.version || 1, free: { ...base.free, ...(p.free || {}) }, settings, totals: { ...base.totals, ...(p.totals || {}) } });
}

/**
 * v4 -> v5: the trees now cost the gem of the matching damage type, so every learned node is unlearned once and every
 * gem spent on it comes back (at the old prices). profile.refunded tells the menus to say so.
 */
const SPELL_ACTS = ['fireball', 'frost_nova', 'hex_of_rot', 'plague_cloud', 'venom_bolt', 'toxic_note', 'song_valor', 'summon_golem', 'summon_skeleton', 'summon_skeleton_archer', 'summon_wisp', 'summon_wolves'];
const ATTACK_ACTS = ['arrow_rain', 'blade_flurry', 'dive_strike', 'ground_slam', 'multishot', 'shield_swing', 'spinning_strike', 'wide_swing'];
const TWIN = { spellcraft: 'am_training', frugal: 'am_measured', overcharge: 'am_reckless', quick_recall: 'am_relentless', reservoir: 'am_reserves', channeling: 'am_wind', archmage: 'am_warlord', spell_precision: 'am_precision', spell_ruin: 'am_ruin', lingering_magic: 'am_lasting', spell_area: 'attack_area' };
/** v24: Spellcasting used to help every active skill. A hero that fights with attacks gets those points in the matching Attack Mastery
 *  passives, one for one; a caster's Wide Strikes points (they used to widen the basic spell) go to Wide Spells. */
function splitMastery(p) {
  if (p.mastery >= 24) return;
  p.mastery = 24;
  const H = p.hero || {}; let a = 0, s = 0;
  for (const [id, r] of Object.entries(H)) if (r > 0 && id.startsWith('act_')) { if (SPELL_ACTS.includes(id.slice(4))) s++; else if (ATTACK_ACTS.includes(id.slice(4))) a++; }
  const fights = a !== s ? a > s : ['warrior', 'harlequin', 'ranger', 'beastmaster', 'engineer'].includes(p.classId);
  for (const [from, to] of fights ? Object.entries(TWIN) : [['attack_area', 'spell_area']]) if (H[from] > 0) { H[to] = (H[to] || 0) + H[from]; delete H[from]; }
}

/** v29: the Beastmaster got her own dodge, basic attack and weapons. Points a test hero put into the Warrior's go to the matching nodes of her own, one for one. */
const BEAST = { mv_charge: 'mv_rage', mv_charge_cd: 'mv_rage_cd', mv_charge_far: 'mv_rage_last', mv_charge_kb: 'mv_rage_wave', mv_charge_wide: 'mv_rage_size', mv_charge_slam: 'mv_rage_vital', mv_charge_master: 'mv_rage_master',
  atk_warrior_form_cleave: 'atk_beastmaster_form_ember_claws', atk_warrior_form_thunder_slash: 'atk_beastmaster_form_storm_claws', atk_warrior_form_earthsplitter: 'atk_beastmaster_form_frost_claws' };
function ownBeast(p) {
  if (p.classId !== 'beastmaster' || p.beast) return;
  p.beast = 29;
  const H = p.hero || {};
  for (const id of Object.keys(H)) { const to = BEAST[id] || (id.startsWith('atk_warrior_') ? id.replace('atk_warrior_', 'atk_beastmaster_') : null); if (to) { H[to] = (H[to] || 0) + H[id]; delete H[id]; } }
  if (p.attackForm) delete p.attackForm.beastmaster;
  const inv = p.inventory; if (!inv || !Array.isArray(inv.bag)) return; // a new hero starts with claws anyway
  const add = () => { const uid = 'i' + (inv.next = (inv.next || 1) + 1); inv.bag.push({ uid, base: 'iron_claws' }); return uid; }, a = add(), b = add();
  const plain = (slot, base) => { const it = inv.bag.find((x) => x.uid === inv.equip[slot]); return !it || (it.base === base && !(it.mods || []).length); };
  if (plain('mainHand', 'sword') && plain('offHand', 'shield')) { inv.equip.mainHand = a; inv.equip.offHand = b; } // still in the plain starting gear: claws on; anything better stays in her hands
}

/** v40: the old Ground Slam (two-handed weapons) is gone, and Slam has its name. Every gem spent on the old one comes back. */
const OLD_SLAM = { '': ['onyx', 3], _3: ['onyx', 1], _ailment: ['onyx', 1], _crit: ['ruby', 1], _critdmg: ['ruby', 1], _focus: ['amethyst', 1], _haste: ['topaz', 1], _master: ['onyx', 3], _overwhelm: ['onyx', 1, 1.4], _power: ['onyx', 1], _stun: ['topaz', 1] };
function oldSlam(p) {
  const back = {}; for (const [k, [g, base, gr = 1.35]] of Object.entries(OLD_SLAM)) { const id = 'act_ground_slam' + k, r = (p.hero || {})[id]; if (r === undefined) continue; for (let i = 0; i < r; i++) back[g] = (back[g] || 0) + Math.max(1, Math.round(base * Math.pow(gr, i))); delete p.hero[id]; }
  if (!Object.keys(back).length) return; p.gems = { ...(p.gems || {}) }; for (const [g, n] of Object.entries(back)) p.gems[g] = (p.gems[g] || 0) + n; p.refunded = back; p.refundedWhy = $x('The old Ground Slam is gone');
}

function migrate(p) {
  oldSlam(p);
  splitMastery(p);
  ownBeast(p);
  // v16 campaign: areas open on beaten bosses ("cleared"); a save that already got past wave 10 in the woods counts
  // as having defended the village, so nobody loses the woods
  if (!p.cleared) {
    p.cleared = {};
    const woods = Object.entries(p.best || {}).filter(([k, w]) => k.startsWith('woods:') && w >= 10);
    if (woods.length) p.cleared['village_defense:1'] = 10;
  }
  const v = p.version || 1;
  if (v >= PROFILE_VERSION) return p;
  const back = {};
  const refund = (key, costs) => {
    for (const [id, rank] of Object.entries(p[key] || {})) {
      const c = costs[id];
      if (!c || !(rank > 0)) continue;
      for (let r = 0; r < rank; r++) back[c[0]] = (back[c[0]] || 0) + Math.max(1, Math.round(c[1] * Math.pow(c[2], r)));
    }
    p[key] = {};
  };
  if (v < 2) { refund('hero', LEGACY_COSTS); refund('towers', LEGACY_COSTS); } // v4 -> v5: every tree
  else if (v < 3) refund('hero', LEGACY_HERO_V5); // v5 -> v6: the hero tree only (the tower trees did not change)
  p.gems = { ...(p.gems || {}) };
  for (const [g, n] of Object.entries(back)) p.gems[g] = (p.gems[g] || 0) + n;
  p.refunded = Object.keys(back).length ? back : null;
  p.attackForm = p.attackForm || {};
  p.version = PROFILE_VERSION;
  saveProfile(p);
  return p;
}

export function saveProfile(p) {
  if (locked) return; // the page is about to load again with other saves
  memory = p;
  if (!p.saveId) p.saveId = saveList().current || newSave();
  ls.set(SAVE_PREFIX + p.saveId, p);
  ls.set(SETTINGS_KEY, p.settings);
  const S = saveList(), e = S.list.find((x) => x.id === p.saveId);
  if (e && (e.name !== p.name || e.classId !== p.classId || Date.now() - (e.last || 0) > 60000)) { e.name = p.name; e.classId = p.classId; e.last = Date.now(); ls.set(SAVES_KEY, S); }
}

/* ---------------------------------------------------------------- trees */

/** Gems needed to buy the next point of a node (rank = points already bought). */
export function nodeCost(node, rank) {
  const c = node.cost || { base: 1, growth: 1 };
  return Math.max(1, Math.round((c.base || 1) * Math.pow(c.growth || 1, rank)));
}

/** v61: points in the same branch of the hero's tree, without this node's own. */
export function branchSpent(table, ranks, node) { let v = 0; for (const [id, r] of Object.entries(ranks || {})) { const n = table[id]; if (n && n.branch === node.branch && id !== node.id && r > 0) v += r; } return v; }
/** treeKey: 'hero' | 'towers'. Returns { ok, reason, cost, gem }. */
export function canLearn(data, profile, treeKey, node) {
  const ranks = profile[treeKey] || {};
  const rank = ranks[node.id] || 0;
  const cost = nodeCost(node, rank), gem = node.cost.gem;
  if (rank >= maxOf(node)) return { ok: false, reason: $x('Maxed'), cost, gem };
  const table = treeKey === 'hero' ? data.skilltree : data.towertree, whose = treeKey === 'towers' && data.towers[node.tree];
  if (whose && whose.prestige && !prestigeOpen(data, profile, whose)) return { ok: false, reason: $x('First unlock this tower: {0} gems in the tree of each of its two parents', prestigeNeed(data)), cost, gem, gate: true }; // v64
  if (treeKey === 'towers' && node.evolution) {
    const need = evolutionGate(data), have = primaryPoints(data, profile, node.tree);
    if (have < need) return { ok: false, reason: $x('Opens at {0} points in the {1} tree ({2}/{3})', need, towerName(data, node.tree), have, need), cost, gem, gate: true };
  }
  for (const r of node.requires || []) if (!(ranks[r] > 0)) return { ok: false, reason: $x('Needs {0}', table[r] ? table[r].name : r), cost, gem };
  if (node.gateBranch) { const have = branchSpent(table, ranks, node); if (have < node.gateBranch) return { ok: false, reason: $x('Opens at {0} points in this branch ({1}/{2})', node.gateBranch, have, node.gateBranch), cost, gem, gate: true }; } // v61: a node that opens late in its own tree
  if (node.gateTri) { // Legion / Endless Horde: each point needs ever more summoning points already spent
    const need = node.gateTri * (rank + 1) * (rank + 2) / 2, have = summonPoints(data, profile, node.id);
    if (have < need) return { ok: false, reason: $x('Needs {0} points spent on summoning ({1} so far)', need, have), cost, gem, gate: true };
  }
  if (profile.free && profile.free[treeKey] > 0 && !node.evolution) return { ok: true, reason: '', cost: 0, gem, free: true }; // a starting point: any node that is open
  if ((profile.gems[gem] || 0) < cost) return { ok: false, reason: $x('Needs {0} {1}', cost, data.materials[gem] ? data.materials[gem].name : gem), cost, gem };
  return { ok: true, reason: '', cost, gem };
}

export function learn(data, profile, treeKey, node) {
  const c = canLearn(data, profile, treeKey, node);
  if (!c.ok) return false;
  if (c.free) profile.free[treeKey]--; else profile.gems[c.gem] -= c.cost;
  profile[treeKey][node.id] = (profile[treeKey][node.id] || 0) + 1;
  saveProfile(profile);
  return true;
}

/** How deep a node sits in its tree (its root is 0): the longest path of requirements down to it. */
export function nodeDepth(table, node, seen = new Set()) {
  if (!node || !(node.requires || []).length || seen.has(node.id)) return 0;
  seen.add(node.id);
  return 1 + Math.max(...node.requires.map((r) => nodeDepth(table, table[r], seen)));
}

/**
 * A refund of one node (v12): all its points (or just the top one), plus every learned node that would be left hanging
 * without it (its requirements are no longer met; in tower trees also the evolution side if the primary falls under the
 * gate). Returns { points: [[id, from, to]], gems: {gem: n}, gold }. Costs gold: game.json "refund".
 */
export function refundPlan(data, profile, treeKey, node, onlyOne = false) {
  const table = treeKey === 'hero' ? data.skilltree : data.towertree, ranks = { ...(profile[treeKey] || {}) }, R = data.game.refund || {};
  const plan = [], gems = {}; let gold = 0;
  const take = (n, to) => {
    const from = ranks[n.id] || 0; if (from <= to) return;
    const depth = nodeDepth(table, n);
    for (let r = to; r < from; r++) { const c = nodeCost(n, r); gems[n.cost.gem] = (gems[n.cost.gem] || 0) + c; gold += c * (R.goldPerGem ?? 5) * (1 + (R.depthStep ?? 0.5) * depth); }
    plan.push([n.id, from, to]); ranks[n.id] = to;
  };
  take(node, onlyOne ? Math.max(0, (ranks[node.id] || 0) - 1) : 0);
  // anything left hanging goes with it
  for (let changed = true; changed;) {
    changed = false;
    for (const [id, rk] of Object.entries(ranks)) {
      const n = table[id]; if (!n || !(rk > 0)) continue;
      let hang = (n.requires || []).some((r) => !(ranks[r] > 0));
      if (!hang && treeKey === 'towers' && n.evolution) { let p = 0; for (const [k, v] of Object.entries(ranks)) { const m = table[k]; if (m && m.tree === n.tree && !m.evolution) p += v; } hang = p < evolutionGate(data); }
      if (!hang && n.gateBranch) hang = branchSpent(table, ranks, n) < n.gateBranch;
      if (hang) { take(n, 0); changed = true; }
    }
  }
  return { points: plan, gems, gold: Math.ceil(gold) };
}
export function doRefund(data, profile, treeKey, plan) {
  if ((profile.gold || 0) < plan.gold) return false;
  profile.gold = (profile.gold || 0) - plan.gold;
  for (const [id, , to] of plan.points) { if (to > 0) profile[treeKey][id] = to; else delete profile[treeKey][id]; }
  for (const [g, v] of Object.entries(plan.gems)) profile.gems[g] = (profile.gems[g] || 0) + v;
  saveProfile(profile);
  return true;
}


/* ---------------------------------------------------------------- stats */

export const HERO_DEFAULTS = { ...HERO_TYPE_DEFAULTS, maxHp: 100, hpRegen: 1, moveSpeed: 5.5, lightRadius: 1, armour: 0, damage: 1, attackSpeed: 1, critChance: 0, critDamage: 0, cooldown: 1,
  maxMana: 50, manaRegen: 3, manaOnHit: 0, manaOnKill: 0, manaCost: 1, attackManaCost: 0, attackDamage: 1, attackRange: 1, attackArc: 0, extraHits: 0, extraProj: 0, pierce: 0, splash: 0, dodge: 0, dashDistance: 1, lifeLeech: 0, lifeOnKill: 0, armourPierce: 0, armourPierceFlat: 0,
  basicCrit: 0, attackPower: 0, attackCrit: 0, attackCritDamage: 0, attackArea: 0, attackCooldown: 0, attackCost: 0, attackAilment: 0, spellArea: 0, spellDamage: 0, spellCost: 0, spellCooldown: 0, spellCrit: 0, spellCritDamage: 0, ailmentDuration: 0,
  critGuard: 0, clawSkill: 0, woundDuration: 0, woundPower: 0, woundDamage: 0, // claws and Wounded (v29)
  furyBurning: 0, furyLowHp: 0, bloodlust: 0, furyDuration: 0, critIgnite: 0, execute: 0, burnKillHeal: 0, // Fury (v14)
  minionDamage: 1, minionLife: 1, minionRate: 1, minionSpeed: 1, minionLeech: 0, minionCap: 0, // minions (v12)
  hpFlask: 40, manaFlask: 30, flaskSize: 1, flaskRefill: 1, flaskSave: 0, hpPotionShield: 0, hpPotionResist: 0, hpPotionDuration: 0, manaPotionBuff: 0, manaPotionPower: 0, manaPotionDuration: 0, pickupRadius: 2.5, goldFind: 1, stoneFind: 1, gemFind: 1, xpGain: 1, startGold: 0, cavernHp: 1500, cavernRegen: 0 };

function apply(acc, stat, mode, v) {
  if (!(stat in acc.base)) acc.base[stat] = 0;
  if (mode === 'mult') acc.mult[stat] = (acc.mult[stat] || 0) + v;
  else if (mode === 'less') acc.less[stat] = (acc.less[stat] || 1) * (1 - v); // v47: "50% less": every one of them halves what is left
  else acc.add[stat] = (acc.add[stat] || 0) + v;
}

function finish(acc) {
  const out = {};
  for (const k of Object.keys(acc.base)) out[k] = (acc.base[k] + (acc.add[k] || 0)) * factor(acc.mult[k]);
  for (const [k, v] of Object.entries(acc.less || {})) if (k === 'critChance') out.critKeep = v; else out[k] *= v; // (crits: the share that is left counts for the whole chance of a hit, see critOf)
  return out;
}
/** v47: the chance of a hit after everything that makes crits rarer (Gambler's Charm). */
export const critOf = (st, c) => (st && st.critKeep !== undefined ? c * st.critKeep : c);

/** v44: does this class shrug off a drawback of such an item? (Warrior: a shield does not make him slower.) */
export const noPenalty = (cls, item, e) => !!(cls && cls.bonus && item && (cls.bonus.noPenalty || []).includes(item.kind) && e.value < 0 && (e.stat === 'attackSpeed' || e.stat === 'moveSpeed'));

/** The hero's stats: class base + plain starting items + the gem skill tree. */
export function heroStats(data, profile, classId) {
  const cls = data.classes[classId] || Object.values(data.classes)[0];
  const g = data.game || {};
  const base = { ...HERO_DEFAULTS, pickupRadius: (g.hero && g.hero.pickupRadius) || 2.5, cavernHp: (g.cavern && g.cavern.hp) || 1500, startGold: g.startGold || 0, ...(cls ? cls.stats : {}) };
  const acc = { base, add: {}, mult: {}, less: {} };
  for (const e of ((cls && cls.bonus) || {}).stats || []) apply(acc, e.stat, e.mode, e.value); // v44: what only this class has
  if (cls && cls.bonus && cls.bonus.unarmed && emptyHands(data, profile, classId)) for (const e of cls.bonus.unarmed) apply(acc, e.stat, e.mode, e.value); // v58: the Monk
  const spent = spentGems(data, profile), whole = {}; let orb = 0; // v42
  for (const [slot, it] of Object.entries(heroEquipItems(data, profile, classId))) {
    if (slot === 'quiver' && data.items[it.base] && data.items[it.base].kind !== 'quiver') continue; // v42: what hangs on the back gives nothing until it is in the hands
    const one = {}; for (const s of itemEffects(data, it, spent)) { if (noPenalty(cls, data.items[it.base], s)) continue; if (s.stat === 'orbDamage') { orb = Math.max(orb, s.value); continue; } apply(acc, s.stat, s.mode, s.value); if (s.stat.startsWith('convert')) one[s.stat] = (one[s.stat] || 0) + s.value; }
    for (const [k, v] of Object.entries(one)) whole[k] = Math.max(whole[k] || 0, v);
  }
  for (const [id, rank] of Object.entries(profile.hero || {})) {
    const n = data.skilltree[id];
    if (!n || !(rank > 0)) continue;
    for (const e of n.effects || []) apply(acc, e.stat, e.mode, e.perPoint * rank);
  }
  const out = finish(acc); if (orb) out.orbDamage = orb; // (v81: a second Herald's Orbit adds nothing)
  for (const [k, v] of Object.entries(whole)) out[k] = Math.max(v, Math.min(1, out[k])); // conversions add up to 100% at most, unless one item alone gives more (then the rest comes on top)
  return out;
}

/** The attack the class's weapon gives: the off-hand's when it has one (dual wielding), else the main hand's. */
export function weaponAttack(data, classId, profile) {
  const cls = data.classes[classId];
  if (!cls) return null;
  const eq = profile ? heroEquip(data, profile, classId) : cls.items || {};
  const off = data.items[eq.offHand], main = data.items[eq.mainHand];
  if (off && off.attack && off.kind === 'dagger' && data.skills[off.attack]) return off.attack; // a dagger in the off hand: dual-wield strikes
  if (main && main.attack && data.skills[main.attack]) return main.attack;
  if (off && off.attack && data.skills[off.attack]) return off.attack;
  return data.skills[cls.basic] ? cls.basic : null;
}

/** Attack forms the hero has learned in the Attack branch (nodes with "unlockAttack"), the weapon's own attack first. */
export function attackForms(data, profile, classId) {
  const out = [weaponAttack(data, classId, profile)];
  const wa = out[0];
  for (const n of Object.values(data.skilltree)) {
    // a form works with the weapon whose attack it is a form of
    if (n.unlockAttack && (profile.hero[n.id] || 0) > 0 && data.skills[n.unlockAttack] && (data.skills[n.unlockAttack].form === wa || data.skills[n.unlockAttack].form === (data.skills[wa] || {}).like)) out.push(n.unlockAttack);
  }
  return out.filter(Boolean);
}

/** The attack the hero uses: the form picked (if learned), else the weapon's. */
export function heroAttack(data, profile, classId) {
  const forms = attackForms(data, profile, classId), want = (profile.attackForm || {})[classId];
  return forms.includes(want) ? want : forms[0];
}

/* ---------------------------------------------------------------- inventory (a first framework: equipment slots and a bag) */

/** Equipment slots: [id, name, the item "slot" values it takes]. One-handed melee weapons ("offHand": true) also fit the off hand. */
export const EQUIP_SLOTS = [['mainHand', $n('Main hand'), ['mainHand']], ['offHand', $n('Off hand'), ['offHand']], ['head', $n('Head'), ['head']], ['body', $n('Body'), ['body']], ['hands', $n('Hands'), ['hands']], ['feet', $n('Feet'), ['feet']], ['quiver', $n('Back'), ['quiver']],
  ['ring1', $n('Ring'), ['ring']], ['ring2', $n('Ring'), ['ring']], ['charm1', $n('Charm'), ['charm']], ['charm2', $n('Charm'), ['charm']], ['charm3', $n('Charm'), ['charm']]];

/** Make sure the save has an inventory: the class's starting gear, equipped (v54: and nothing else; the shopkeeper sells the rest). */
export function ensureInventory(data, profile) {
  if (profile.inventory && Array.isArray(profile.inventory.bag)) {
    const inv = profile.inventory; // v7 -> v8: rings and charms got numbered slots
    for (const k of Object.keys(inv.equip)) if (!EQUIP_SLOTS.some((s) => s[0] === k)) delete inv.equip[k];
    inv.bag = inv.bag.filter((x) => data.items[x.base]);
    if (!(inv.gems >= 1)) { // v42: gems instead of rolled values: the old modifiers are gone, the items stay
      for (const it of inv.bag) if (it.mods && it.mods.length) { it.mods = []; inv.cleaned = (inv.cleaned || 0) + 1; }
      for (const it of inv.bag) refreshItem(data, it); delete profile.shop; inv.gems = 1;
    }
    for (const it of inv.bag) if (it.mods) it.mods = it.mods.filter((m) => m.lv > 0 && data.modifiers[m.id]);
    for (const [k, uid] of Object.entries(inv.equip)) if (!inv.bag.some((x) => x.uid === uid)) delete inv.equip[k];
    return inv;
  }
  const cls = data.classes[profile.classId] || Object.values(data.classes)[0];
  const inv = { bag: [], equip: {}, next: 1, gems: 1 };
  const add = (base) => { const uid = 'i' + inv.next++; inv.bag.push({ uid, base }); return uid; };
  for (const [slot, base] of Object.entries((cls && cls.items) || {})) if (data.items[base]) inv.equip[slot] = add(base);
  profile.inventory = inv;
  return inv;
}

/* ---------------------------------------------------------------- items (v13): rolled instances, the merchant */
// v42: an item in the bag: { uid, base, name, rarity, ilvl, mods: [{ id, lv }], boost: { stat: lv } }.
//   mods: its modifiers (data/modifiers: each belongs to a gem and has a strength per gem level); boost: gem levels put into the item's own (inherited) bonuses.
//   Level 1 costs 1 gem, level 2 two more, level 3 three more ... An item has at most "maxPerGem" modifiers of one gem.
//   All its gem levels of a kind are its need: a hero who has spent fewer gems of that kind in the hero tree gets only that share of them.
const MELEE = ['sword', 'dagger', 'claw', 'mace', 'hammer', 'axe', 'cross'];
/** The tags a base item has for modifiers: its kind and slot, weapon / melee / ranged / spell, armour, offhand. */
export function itemTags(b) {
  const t = new Set([b.kind, b.slot]);
  if (b.attack) t.add('weapon');
  if (MELEE.includes(b.kind)) t.add('melee');
  if (['bow', 'quiver'].includes(b.kind)) t.add('ranged');
  if (['staff', 'wand', 'instrument', 'tome', 'doll', 'cross'].includes(b.kind)) t.add('spell'); // (a holy cross is both: a melee weapon and a spell caster's)
  if (b.kind === 'cross') t.add('holy');
  if (['staff', 'wand'].includes(b.kind)) t.add('ranged');
  if (b.slot === 'offHand') t.add('offhand');
  if (b.armourPiece) t.add('armour');
  return t;
}
const itemRules = (data) => data.game.items || {};
const rarityKeys = (data) => Object.keys(itemRules(data).rarities || { common: {} });
export const rarityOf = (data, k) => ((itemRules(data).rarities || {})[k]) || { label: $t('Common'), color: '#c8d0dc' };
const pickW = (list, w) => { const tot = list.reduce((s, x) => s + w(x), 0); if (tot <= 0) return null; let r = Math.random() * tot; for (const x of list) { r -= w(x); if (r <= 0) return x; } return list[list.length - 1]; };
/** The seven gems, in order. */
export const gemKinds = (data) => Object.values(data.materials || {}).filter((m) => m.kind === 'gem').sort((a, b) => (a.order || 0) - (b.order || 0)).map((m) => m.id);
/** Gems it takes to bring something to level n: 1 + 2 + ... + n. */
export const gemsFor = (n) => (n * (n + 1)) / 2;
/** The gem that boosts an item's own bonus of this stat, and by how much a level. */
export const statGem = (data, stat) => ((itemRules(data).boost || {})[stat] || {}).gem || null;
export const boostStep = (data, stat) => ((itemRules(data).boost || {})[stat] || {}).perLevel || 0;
/** Is an item's own bonus really a drawback? (Those cannot be boosted.) */
export const isDrawback = (s) => (/^(manaCost|attackManaCost|bowMana)$|[cC]ooldown$|_cooldown$/.test(s.stat) ? s.value > 0 : s.value < 0) || s.mode === 'less';
/** The item's own bonuses that a gem can boost: [{ stat, mode, value, gem, step, lv }]. */
export function boostable(data, it, gem) {
  const b = data.items[it.base]; if (!b) return [];
  return (b.stats || []).filter((s) => !isDrawback(s) && statGem(data, s.stat) && (!gem || statGem(data, s.stat) === gem)).map((s) => ({ ...s, gem: statGem(data, s.stat), step: boostStep(data, s.stat), lv: (it.boost || {})[s.stat] || 0 }));
}
/** The gem levels in an item: { ruby: 3, ... }. */
export function itemLevels(data, it) {
  const out = {};
  for (const m of it.mods || []) { const d = m.lv > 0 && data.modifiers[m.id]; if (d) out[d.gem] = (out[d.gem] || 0) + m.lv; }
  for (const [stat, lv] of Object.entries(it.boost || {})) { const g = statGem(data, stat); if (g && lv > 0) out[g] = (out[g] || 0) + lv; }
  return out;
}
/** How many gems went into it. */
export function itemGems(data, it) { let n = 0; for (const m of it.mods || []) n += gemsFor(m.lv || 0); for (const v of Object.values(it.boost || {})) n += gemsFor(v || 0); return n; }
/** Gems of each kind spent in the hero tree. */
export function spentGems(data, profile) {
  const out = {};
  for (const [id, r] of Object.entries((profile && profile.hero) || {})) { const n = data.skilltree[id]; if (!n || !n.cost) continue; for (let k = 0; k < r; k++) out[n.cost.gem] = (out[n.cost.gem] || 0) + nodeCost(n, k); }
  return out;
}
/** What a mercenary can carry: its hero's gems and those spent on its own tree. */
export function mercGems(data, profile) { const out = spentGems(data, profile); for (const [g, v] of Object.entries(mercTreeSpent(data, profile))) out[g] = (out[g] || 0) + v; return out; }
/** The share of its gem levels an item gives someone who has spent these gems: { ruby: 0.5, onyx: 1 }. */
export function itemShare(data, it, spent) { const out = {}; for (const [g, n] of Object.entries(itemLevels(data, it))) out[g] = spent ? Math.min(1, (spent[g] || 0) / n) : 1; return out; }

/** "Brutal Sword of Vitality": after its strongest modifiers. */
export function itemName(data, it) {
  const b = data.items[it.base]; let pre = '', suf = ''; if (b && b.unique) return b.name; // (v80: it has a name of its own)
  for (const m of (it.mods || []).slice().sort((x, y) => y.lv - x.lv)) { const d = data.modifiers && data.modifiers[m.id]; if (!d) continue; if (!pre && d.prefix) pre = d.prefix; else if (!suf && d.suffix) suf = d.suffix; }
  return $t('{0} {1} {2}', pre, b ? b.name : it.base, suf).replace(/ +/g, ' ').trim(); // (languages may put them in another order)
}
/** v45: the names of the hero's items in the language chosen now (they are kept with the item). */
export function renameItems(data, p) { for (const it of [...((p.inventory || {}).bag || []), ...((p.shop || {}).kept || []).map((x) => x.item), ((p.shop || {}).secret || {}).item]) if (it && data.items[it.base]) it.name = itemName(data, it); }
/** Its name and colour again, after a change. */
export function refreshItem(data, it) {
  const n = Object.values(itemLevels(data, it)).reduce((a, b) => a + b, 0); it.rarity = rarityKeys(data)[0];
  for (const k of rarityKeys(data)) if (n >= (rarityOf(data, k).levels || 0)) it.rarity = k;
  if ((data.items[it.base] || {}).unique) it.rarity = 'unique';
  it.name = itemName(data, it); return it;
}
/** The modifiers of a gem that a base item can still get. lvl: only those from that item level on (left out: all). */
export function modPool(data, it, gem, lvl) {
  const b = data.items[it.base]; if (!b) return []; const tags = itemTags(b), have = new Set((it.mods || []).map((m) => m.id));
  return Object.values(data.modifiers || {}).filter((m) => m.gem === gem && !have.has(m.id) && (lvl === undefined || (m.minLevel || 1) <= lvl) && (m.tags.includes('any') || m.tags.some((t) => tags.has(t))));
}
export const modsOf = (data, it, gem) => (it.mods || []).filter((m) => (data.modifiers[m.id] || {}).gem === gem);
const maxPerGem = (data) => itemRules(data).maxPerGem || 2;

/** The gems an item is found with: one chance for every 5 difficulty (part of 5: part of a chance), each of a random kind. */
export function rollGems(data, difficulty) {
  const D = itemRules(data).drop || {}, step = D.perDifficulty || 5, kinds = gemKinds(data), out = {}; let last = null;
  for (let left = Math.max(0, difficulty) / step; left > 0; left--) {
    if (Math.random() >= (D.chance === undefined ? 0.6 : D.chance) * Math.min(1, left)) continue;
    const g = last && Math.random() < (D.again || 0) ? last : kinds[Math.floor(Math.random() * kinds.length)]; out[g] = (out[g] || 0) + 1; last = g;
  }
  return out;
}
/** Turn gems into modifiers: the highest level they pay for first, the rest into a second one; what is left over is lost. */
export function gemsToMods(data, it, gems, lvl) {
  for (const [g, n0] of Object.entries(gems)) {
    let n = n0;
    while (n > 0 && modsOf(data, it, g).length < maxPerGem(data)) {
      const m = pickW(modPool(data, it, g, lvl), (x) => x.weight || 10); if (!m) break;
      let lv = 1; while (gemsFor(lv + 1) <= n) lv++;
      (it.mods = it.mods || []).push({ id: m.id, lv }); n -= gemsFor(lv);
    }
  }
}
/** An item as it is found. opts: { base, difficulty, plain }. level: how far the battle got (which items and modifiers can turn up). */
export function rollItem(data, level, opts = {}) {
  const lvl = Math.max(1, Math.round(level || 1)), D = itemRules(data).drop || {}, diff = opts.difficulty || 1;
  const b = opts.base ? data.items[opts.base] : pickW(Object.values(data.items).filter((x) => (x.minDropLevel || 1) <= lvl && !x.noDrop), (x) => x.dropWeight || 10);
  if (!b) return null;
  const it = { uid: '', base: b.id, ilvl: lvl, mods: [] };
  if (!opts.plain && !b.mapStone) {
    gemsToMods(data, it, rollGems(data, diff), lvl);
    if (!it.mods.length && diff > (D.sureAbove === undefined ? 5 : D.sureAbove)) { const can = gemKinds(data).filter((g) => modPool(data, it, g, lvl).length); if (can.length) gemsToMods(data, it, { [can[Math.floor(Math.random() * can.length)]]: 1 }, lvl); }
  }
  return refreshItem(data, it);
}
/** v73: a random piece of gear with as many gems in it as this difficulty can put into one (every chance of the drop rules comes true). */
export function richItem(data, level, difficulty) {
  const lvl = Math.max(1, Math.round(level || 1)), D = itemRules(data).drop || {}, n = Math.max(1, Math.floor((difficulty || 1) / (D.perDifficulty || 5))), kinds = gemKinds(data), b = pickW(Object.values(data.items).filter((x) => (x.minDropLevel || 1) <= lvl && !x.noDrop && !x.mapStone), (x) => x.dropWeight || 10); if (!b) return null; let best = null;
  for (let k = 0; k < 40; k++) { const it = { uid: '', base: b.id, ilvl: lvl, mods: [] }, gems = {}; let last = null; for (let i = 0; i < n; i++) { const g = last && Math.random() < (D.again || 0) ? last : kinds[Math.floor(Math.random() * kinds.length)]; gems[g] = (gems[g] || 0) + 1; last = g; } gemsToMods(data, it, gems, lvl); if (!best || itemGems(data, it) > itemGems(data, best)) best = it; if (itemGems(data, best) >= n) break; } // (gems that find no place are lost: try again until all of them do)
  return refreshItem(data, best);
}
/** Every stat an item gives: its own bonuses (with their boosts) and its modifiers. spent: the gems of whoever wears it (left out: at full strength). */
export function itemEffects(data, it, spent) {
  const b = it && data.items[it.base]; if (!b) return []; const f = itemShare(data, it, spent), out = [];
  for (const s of b.stats || []) { const lv = (it.boost || {})[s.stat] || 0; out.push(lv > 0 && !isDrawback(s) ? { ...s, value: s.value + boostStep(data, s.stat) * lv * (f[statGem(data, s.stat)] ?? 1) } : s); }
  for (const m of it.mods || []) for (const e of modEffects(data, m)) out.push({ ...e, value: e.value * (f[data.modifiers[m.id].gem] ?? 1) });
  return out;
}
/** What a modifier gives at its level. */
export function modEffects(data, m) { const d = data.modifiers[m.id]; return d && m.lv > 0 ? d.effects.map((e) => ({ stat: e.stat, mode: e.mode, value: e.perLevel * m.lv })) : []; }

/* ---- the wizard (v42) */
const pay = (P, gem, n) => { if ((P.gems[gem] || 0) < n) return false; P.gems[gem] -= n; return true; };
/** A new modifier of a gem, at random, for one gem. Returns it, or null. */
export function infuseNew(data, P, it, gem) {
  if (modsOf(data, it, gem).length >= maxPerGem(data)) return null; const m = pickW(modPool(data, it, gem), (x) => x.weight || 10);
  if (!m || !pay(P, gem, 1)) return null; const o = { id: m.id, lv: 1 }; (it.mods = it.mods || []).push(o); refreshItem(data, it); saveProfile(P); return o;
}
/** One more level for a modifier the item has. */
export function infuseMod(data, P, it, id) { const m = (it.mods || []).find((x) => x.id === id), d = data.modifiers[id]; if (!m || !d || !pay(P, d.gem, m.lv + 1)) return false; m.lv++; refreshItem(data, it); saveProfile(P); return true; }
/** One more level for one of the item's own bonuses. */
export function infuseStat(data, P, it, stat) { const s = boostable(data, it).find((x) => x.stat === stat); if (!s || !pay(P, s.gem, s.lv + 1)) return false; it.boost = { ...(it.boost || {}), [stat]: s.lv + 1 }; refreshItem(data, it); saveProfile(P); return true; }
/** What taking everything of one gem off costs: a gem of each other kind, and gold for each level. what: 'mods' or 'boost'. */
export function purifyCost(data, it, gem, what = 'mods') {
  const C = itemRules(data).purify || {}, lv = what === 'mods' ? modsOf(data, it, gem).reduce((a, m) => a + m.lv, 0) : boostable(data, it, gem).reduce((a, s) => a + s.lv, 0), gems = {};
  for (const g of gemKinds(data)) if (g !== gem) gems[g] = C.gems || 1;
  return { levels: lv, gems, gold: Math.round((C.gold ?? 60) + (C.goldPerLevel ?? 40) * lv) };
}
export function purify(data, P, it, gem, what = 'mods') {
  const c = purifyCost(data, it, gem, what); if (!c.levels || (P.gold || 0) < c.gold || Object.entries(c.gems).some(([g, n]) => (P.gems[g] || 0) < n)) return false;
  P.gold -= c.gold; for (const [g, n] of Object.entries(c.gems)) P.gems[g] -= n;
  if (what === 'mods') it.mods = it.mods.filter((m) => (data.modifiers[m.id] || {}).gem !== gem); else for (const s of boostable(data, it, gem)) delete it.boost[s.stat];
  refreshItem(data, it); saveProfile(P); return true;
}
/** The highest difficulty the hero has got anywhere on (what the merchant stocks for). */
export function bestDifficulty(profile) { let d = 1; for (const [k, w] of Object.entries(profile.best || {})) if (w > 0) d = Math.max(d, +k.split(':')[1] || 1); return d; }
/* ------------------------------------------------- the shopkeeper (v54): all plain gear, always, and one secret item a day */

const shopRules = (data) => (data.game.items || {}).merchant || {};
/** What a thing costs: by the wave its kind is first found at, and more for every gem in it. */
export function buyPrice(data, it, perGem) { const S = shopRules(data), b = data.items[it.base] || {}; return Math.round((S.base ?? 45) + (S.perLevel ?? 15) * Math.pow(b.minDropLevel || 1, S.levelPower ?? 1.4) + (perGem ?? S.perGem ?? 30) * itemGems(data, it)); }
export function sellPrice(data, it) { return Math.max(1, Math.round(buyPrice(data, it) * (shopRules(data).sellShare ?? 0.3))); }
/** Every piece of gear, completely plain, cheapest first ("noShop": true in the item's file keeps one out). Always the same list. */
export function plainStock(data) {
  return Object.values(data.items).filter((b) => b.slot && !b.noShop).map((b) => refreshItem(data, { uid: 'p_' + b.id, base: b.id, ilvl: 1, mods: [] })).sort((x, y) => buyPrice(data, x) - buyPrice(data, y));
}
/** v80: every unique item, for 1 gold: only while the test setting is on. */
export function uniqueStock(data) { return Object.values(data.items).filter((b) => b.unique).map((b) => refreshItem(data, { uid: 'q_' + b.id, base: b.id, ilvl: 1, mods: [] })).sort((x, y) => (data.items[x.base].kind < data.items[y.base].kind ? -1 : 1)); }
/** The day at home: it changes after every mission that got past the wave 10 boss ("secret.wave"). Returns true when it did. */
export function shopNight(data, profile, over) { if (!((over.bossWave || 0) >= ((shopRules(data).secret || {}).wave || 10))) return false; profile.shopDay = (profile.shopDay || 0) + 1; return true; }
/** The shop as it is today: { day, secret: { item, price } or null when it is sold, kept: [{ item, price }] put aside for the hero }. */
export function shopToday(data, profile) {
  const day = profile.shopDay || 0, old = profile.shop, S = shopRules(data).secret || {}, R = Math.random;
  if (old && old.day === day && Array.isArray(old.kept)) return old;
  const T = S.tiers || [[1, 1]], sum = T.reduce((a, t) => a + t[0], 0); let u = R() * sum, k = 0; while (k < T.length - 1 && (u -= T[k][0]) > 0) k++; // how good it is: [how often, difficulty times this]
  const lvl = Math.max(1, Math.round(((profile.totals || {}).bestWave || 1) / 3 + 1)) + Math.floor(R() * ((S.levelUp ?? 3) + 1)), item = rollItem(data, lvl, { difficulty: Math.max(S.minDifficulty || 8, bestDifficulty(profile)) * T[k][1] });
  item.uid = 'secret' + day; const v = S.vary ?? 0.1, price = Math.max(5, Math.round((buyPrice(data, item, S.perGem ?? 45) * (1 - v + R() * 2 * v)) / 5) * 5); // (nearly what it is worth: the price is the only hint)
  profile.shop = { day, secret: { item, price }, kept: (old && Array.isArray(old.kept) && old.kept) || [] };
  return profile.shop;
}
/** What it costs to have the secret item put aside. */
export function keepPrice(data, price) { const S = shopRules(data).secret || {}; return Math.max(S.keepMin ?? 5, Math.round(price * (S.keepShare ?? 0.05))); }
/** Put today's secret item aside for a small fee. Returns '' or why not. */
export function keepSecret(data, profile) {
  const T = shopToday(data, profile), c = T.secret && keepPrice(data, T.secret.price); if (!T.secret) return $x('It is sold');
  if (T.kept.length >= ((shopRules(data).secret || {}).keepMax || 3)) return $x('He has no room for more under the counter'); if ((profile.gold || 0) < c) return $x('Not enough gold.');
  profile.gold -= c; T.kept.push(T.secret); T.secret = null; saveProfile(profile); return '';
}
/** Buy a secret item: today's (uid of it) or one that was put aside. Returns { item } or { why }. */
export function buySecret(data, profile, uid) {
  const T = shopToday(data, profile), s = T.secret && T.secret.item.uid === uid ? T.secret : T.kept.find((x) => x.item.uid === uid); if (!s) return { why: $x('It is sold') };
  if ((profile.gold || 0) < s.price) return { why: $x('Not enough gold.') }; const item = JSON.parse(JSON.stringify(s.item)); if (!bagAdd(data, profile, item)) return { why: $x('Your bag is full') };
  profile.gold -= s.price; if (s === T.secret) T.secret = null; else T.kept = T.kept.filter((x) => x !== s); saveProfile(profile); return { item };
}

/* ------------------------------------------------- the bag (v55): items take up room (js/bag.js has the arithmetic) */

/** The bag as it lies there: { items: those that are not worn, G: the squares, left: those that wait beside it because there is no room }.
 *  Old saves (and anything new) get their places here. Worn gear takes no room. */
export function bagNow(data, profile) {
  const inv = ensureInventory(data, profile), worn = new Set([...Object.values(inv.equip), ...Object.values((profile.merc && profile.merc.equip) || {})]), items = [];
  for (const it of inv.bag) if (worn.has(it.uid)) { delete it.x; delete it.y; delete it.over; } else items.push(it);
  const { G, left } = layOut(data, items); for (const it of left) it.over = true; for (const it of items) if (it.x !== undefined) delete it.over;
  return { items, G, left };
}
const waitingMax = (data) => ((data.game.items || {}).bag || {}).waiting ?? 12;
/** Do something that takes gear off or swaps it: what comes off goes to the place of what was put on, else to a free one, else (swap) beside the bag. Without room for it nothing changes. */
function withRoom(data, profile, fn, swap) {
  const inv = ensureInventory(data, profile), n0 = bagNow(data, profile), M = profile.merc, was = [{ ...inv.equip }, M && { ...M.equip }, inv.bag.map((it) => [it, it.x, it.y, it.over])], had = new Set(n0.items);
  const undo = (why) => { inv.equip = was[0]; if (M) M.equip = was[1]; for (const [it, x, y, over] of was[2]) { delete it.x; delete it.y; delete it.over; if (x !== undefined) { it.x = x; it.y = y; } if (over) it.over = true; } return why; };
  const why = fn(); if (why) return undo(why);
  const worn = new Set([...Object.values(inv.equip), ...Object.values((M && M.equip) || {})]), put = n0.items.find((it) => worn.has(it.uid) && it.x !== undefined), off = inv.bag.filter((it) => !worn.has(it.uid) && !had.has(it));
  if (put) { const at = [put.x, put.y]; for (const it of off) { const rest = inv.bag.filter((q) => !worn.has(q.uid) && q !== it && q.x !== undefined), G = emptyBag(data); for (const q of rest) cover(data, G, q); const [w, h] = sizeOf(data, it.base), hit = under(G, at[0], at[1], w, h); if (hit && !hit.length) { [it.x, it.y] = at; break; } } }
  const now = bagNow(data, profile); if (now.left.some((it) => off.includes(it)) && (!swap || now.left.length > waitingMax(data))) return undo($x('No room in the bag for what you take off'));
  return '';
}
/** Put an item of the bag (or one that waits beside it) at a square. One item in the way changes places with it. Returns '' or why not. */
export function bagMove(data, profile, uid, x, y) {
  const { items } = bagNow(data, profile), it = items.find((q) => q.uid === uid); if (!it) return $x('Unknown item'); return putDown(data, items, it, x, y) ? $x('No room there') : '';
}
/** Tidy the bag; what waits beside it comes in if it fits then. */
export function bagSort(data, profile) { const { items } = bagNow(data, profile), ok = tidy(data, items); bagNow(data, profile); return ok; }
/** How many squares are taken, and of how many. */
export function bagUse(data, profile) { const { G } = bagNow(data, profile); return [G.sq.filter(Boolean).length, G.sq.length]; }

/** Put a rolled item into the bag (it gets an id). False when there is no room for it. beside: then it waits beside the bag, however many do. */
export function bagAdd(data, profile, it, beside) {
  const inv = ensureInventory(data, profile), { G } = bagNow(data, profile), p = freePlace(data, G, it.base); if (!p && !beside) return false;
  delete it.x; delete it.y; delete it.t; delete it.over; if (p) [it.x, it.y] = p; else it.over = true;
  it.uid = 'i' + inv.next++; inv.bag.push(it); return true;
}
/** Items found in a run go into the bag; without room they wait beside it, and when too many wait already they are sold on the way home. Returns { got, sold, gold }. */
export function addItems(data, profile, bases, level = 1, difficulty = 1) {
  const got = [], sold = []; let gold = 0;
  for (const x of bases) {
    const it = typeof x === 'string' ? (data.items[x] ? rollItem(data, level, { base: x, difficulty }) : null) : x; // v13: found items are rolled
    if (!it || !data.items[it.base]) continue;
    if (bagAdd(data, profile, it, bagNow(data, profile).left.length < waitingMax(data))) got.push(it); else { sold.push(it); gold += sellPrice(data, it); }
  }
  profile.gold = (profile.gold || 0) + gold; return { got, sold, gold };
}

/* ------------------------------------------------- the shared stash (v54): one chest for every hero on this device; v55: tabs, each as big as a bag */

const STASH_KEY = 'towerdefense.stash'; // { items: [item, with "by": who put it in, and its place: t (tab), x, y] }
/** Read from the browser every time: another tab, or another hero, may have been at it. */
export function stashItems() { const S = ls.get(STASH_KEY); return S && Array.isArray(S.items) ? S.items.filter((x) => x && x.base && x.uid) : []; }
const stashUid = () => 'x' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
/** The stash as it lies there: { items, tabs: how many there are }. Items without a good place get one; more came than fits (an old save, an import)? Then there are more tabs than usual. */
export function stashNow(data) {
  const L = stashItems(), items = L.filter((x) => data.items[x.base]), n = stashTabs(data); let todo = items.filter((x) => !(x.t >= 0)), t = 0;
  for (; t < 60 && (t < n || todo.length || items.some((x) => x.t > t)); t++) { const mine = [...items.filter((x) => x.t === t), ...todo]; for (const x of mine) delete x.over; const { left } = layOut(data, mine); for (const x of mine) if (x.x !== undefined) x.t = t; todo = left; }
  for (const x of todo) delete x.t; return { items, all: L, tabs: t };
}
const stashSave = (all) => (ls.set(STASH_KEY, { items: all }) ? '' : $x('The browser has no room to keep it'));
const inTab = (S, t) => S.items.filter((x) => x.t === t);
/** The first free place for this kind of thing, from this tab on: [t, x, y] or null. */
function stashPlace(data, S, base, t0 = 0) { const n = stashTabs(data); for (let k = 0; k < n; k++) { const t = (t0 + k) % n, G = emptyBag(data); for (const x of inTab(S, t)) cover(data, G, x); const p = freePlace(data, G, base); if (p) return [t, ...p]; } return null; }
/** From the bag into the stash, to a square of a tab ({ t, x, y }) or the first free place from tab t on. Returns '' or why not. */
export function stashPut(data, profile, uid, at = {}) {
  const inv = ensureInventory(data, profile), it = inv.bag.find((x) => x.uid === uid), S = stashNow(data); if (!it) return $x('Unknown item');
  if (Object.values(inv.equip).includes(uid) || mercWears(profile, uid)) return $x('Take it off first');
  const own = { ...it, uid: stashUid(), by: profile.name || '' }; delete own.x; delete own.y; delete own.over;
  if (at.x !== undefined) { if (putDown(data, inTab(S, at.t), own, at.x, at.y)) return $x('No room there'); own.t = at.t; } else { const p = stashPlace(data, S, it.base, at.t || 0); if (!p) return $x('The stash is full'); [own.t, own.x, own.y] = p; }
  const why = stashSave([...S.all, own]); if (why) return why;
  inv.bag = inv.bag.filter((x) => x.uid !== uid); saveProfile(profile); return '';
}
/** From the stash into the bag, to a square or the first free place. Returns '' or why not. */
export function stashTake(data, profile, uid, at) {
  const S = stashNow(data), it = S.items.find((x) => x.uid === uid); if (!it) return $x('Another hero has taken it'); const { items, G } = bagNow(data, profile), was = items.map((q) => [q, q.x, q.y]);
  const own = { ...it }; for (const k of ['by', 't', 'x', 'y', 'over']) delete own[k]; refreshItem(data, own);
  if (at) { if (putDown(data, items, own, at.x, at.y)) return $x('No room there'); } else { const p = freePlace(data, G, own.base); if (!p) return $x('Your bag is full'); [own.x, own.y] = p; }
  const why = stashSave(S.all.filter((x) => x.uid !== uid)); if (why) { for (const [q, x, y] of was) if (x !== undefined) { q.x = x; q.y = y; } return why; }
  const inv = profile.inventory; own.uid = 'i' + inv.next++; inv.bag.push(own); saveProfile(profile); return '';
}
/** Move something inside the stash: to a square, or to another tab. */
export function stashMove(data, uid, at) {
  const S = stashNow(data), it = S.items.find((x) => x.uid === uid); if (!it) return $x('Another hero has taken it');
  if (at.x !== undefined) { const list = inTab(S, at.t); if (putDown(data, list, it, at.x, at.y)) return $x('No room there'); it.t = at.t; } else { const G = emptyBag(data); for (const x of inTab(S, at.t)) if (x !== it) cover(data, G, x); const p = freePlace(data, G, it.base); if (!p) return $x('No room there'); it.t = at.t; [it.x, it.y] = p; }
  return stashSave(S.all);
}
export function stashSort(data, t) { const S = stashNow(data); return tidy(data, inTab(S, t)) && !stashSave(S.all); }

/** What the hero has equipped: { slot: item base id }. */
export function heroEquip(data, profile, classId) {
  const inv = profile && profile.inventory;
  if (!inv || !inv.equip) { const cls = data.classes[classId]; return { ...((cls && cls.items) || {}) }; }
  const out = {};
  for (const [slot, uid] of Object.entries(inv.equip)) { const it = inv.bag.find((x) => x.uid === uid); if (it && data.items[it.base]) out[slot] = it.base; }
  return out;
}

/** What the hero wears: { slot: item instance } (class starting items when there is no inventory yet). */
export function heroEquipItems(data, profile, classId) {
  const inv = profile && profile.inventory;
  if (!inv || !inv.equip) { const cls = data.classes[classId]; return Object.fromEntries(Object.entries((cls && cls.items) || {}).map(([k, b]) => [k, { base: b }])); }
  const out = {};
  for (const [slot, uid] of Object.entries(inv.equip)) { const it = inv.bag.find((x) => x.uid === uid); if (it && data.items[it.base]) out[slot] = it; }
  return out;
}

/** The slots an item can go into. */
export function slotsFor(data, base) {
  const b = data.items[base]; if (!b) return [];
  return EQUIP_SLOTS.filter(([id, , takes]) => takes.includes(b.slot) || (id === 'offHand' && b.offHand) || (id === 'quiver' && onTheBack(b))).map((s) => s[0]);
}

/** v19, v42, v67: a weapon, a shield or anything else for the hands, carried on the back (the "Back" slot, where quivers go) gives no bonus, but its skills work: the hero draws it for them,
 *  and walks slower ("back" in game.json) until it is put away again. */
export function onBack(data, profile, classId) { const it = data.items[heroEquip(data, profile, classId).quiver]; return onTheBack(it) ? it.kind : null; }
/** Does this skill need what is on the back (nothing in the hands will do)? */
export function fromBack(data, profile, classId, sk) {
  const need = (sk && sk.weapon) || [], it = need.length ? data.items[heroEquip(data, profile, classId).quiver] : null; if (!onTheBack(it) || ![...weaponTags(it)].some((t) => need.includes(t))) return false;
  const held = heldTags(data, profile, classId, true); return !need.some((t) => held.has(t));
}

/** Equip a bag item (uid) in a slot (or the best one for it). Two-handed weapons empty the off hand. Returns '' or why not. */
export function equipItem(data, profile, uid, slot) { return withRoom(data, profile, () => wear(data, profile, uid, slot), true); }
function wear(data, profile, uid, slot) {
  const inv = ensureInventory(data, profile), it = inv.bag.find((x) => x.uid === uid), base = it && data.items[it.base];
  if (!base) return $x('Unknown item');
  const ok = slotsFor(data, it.base);
  if (!ok.length) return $x('This item has no slot');
  if (slot && !ok.includes(slot)) return $x('It does not fit there');
  if (!slot) { const hands = ok.filter((s) => s !== 'quiver' || ok.length === 1); const m = data.items[(inv.bag.find((x) => x.uid === inv.equip.mainHand) || {}).base], full = !!m && !!m.twoHanded; slot = hands.find((s) => !inv.equip[s] && !(full && s === 'offHand' && hands[0] !== s)) || hands[0]; } // (on the back only when asked for)
  if (slot === 'offHand') { const m = inv.bag.find((x) => x.uid === inv.equip.mainHand); if (m && data.items[m.base] && data.items[m.base].twoHanded) return $x('Your main weapon needs both hands'); }
  for (const [k, u] of Object.entries(inv.equip)) if (u === uid) delete inv.equip[k]; // moving it from another slot
  mercTakeOff(profile, uid); // the mercenary hands it over
  inv.equip[slot] = uid;
  if (slot === 'mainHand' && base.twoHanded) delete inv.equip.offHand;
  return '';
}
/** Take something off, into the bag: to a square ({ x, y }) if given, else to a free place. Returns '' or why not. */
export function unequipItem(data, profile, slot, at) { const inv = ensureInventory(data, profile), uid = inv.equip[slot]; return takeOff(data, profile, uid, () => { delete inv.equip[slot]; }, at); }
/** The same for the mercenary's gear. */
export function mercUnequip(data, profile, uid, at) { return takeOff(data, profile, uid, () => mercTakeOff(profile, uid), at); }
function takeOff(data, profile, uid, fn, at) { return withRoom(data, profile, () => { fn(); if (!at || !uid) return ''; const it = profile.inventory.bag.find((x) => x.uid === uid), rest = profile.inventory.bag.filter((x) => x.x !== undefined); return it && putDown(data, rest, it, at.x, at.y) ? $x('No room there') : ''; }, false); }
/* mercenaries (v13): their gear is items from the same bag, worn in profile.merc.equip */
export function mercWears(profile, uid) { return !!(profile.merc && profile.merc.equip && Object.values(profile.merc.equip).includes(uid)); }
export function mercTakeOff(profile, uid) { if (!profile.merc || !profile.merc.equip) return; for (const [k, u] of Object.entries(profile.merc.equip)) if (u === uid) delete profile.merc.equip[k]; }
export const MERC_SLOTS = [['mainHand', $n('Main hand'), ['mainHand']], ['offHand', $n('Off hand'), ['offHand']], ['head', $n('Head'), ['head']], ['body', $n('Body'), ['body']], ['hands', $n('Hands'), ['hands']], ['feet', $n('Feet'), ['feet']], ['ring1', $n('Ring'), ['ring']]];
export function mercEquip(data, profile, uid, slot) { return withRoom(data, profile, () => mercWear(data, profile, uid, slot), true); }
function mercWear(data, profile, uid, slot) {
  const inv = ensureInventory(data, profile), it = inv.bag.find((x) => x.uid === uid), b = it && data.items[it.base], M = profile.merc;
  if (!M) return $x('Hire a mercenary at the tavern first');
  if (!b) return $x('Unknown item');
  const fits = MERC_SLOTS.filter(([, , t]) => t.includes(b.slot) || (slot === 'offHand' && b.offHand)).map((s) => s[0]);
  if (!fits.length) return $x('Mercenaries cannot wear that');
  if (slot && !fits.includes(slot)) return $x('It does not fit there');
  slot = slot || fits[0];
  const def = data.mercenaries[M.type] || {};
  if (slot === 'mainHand' && def.weapons && !def.weapons.includes(b.kind)) return $x('{0} can only use: {1}', def.name || $x('The mercenary'), def.weapons);
  for (const [k, u] of Object.entries(inv.equip)) if (u === uid) delete inv.equip[k]; // the hero hands it over
  mercTakeOff(profile, uid);
  M.equip = M.equip || {}; M.equip[slot] = uid;
  if (slot === 'mainHand' && b.twoHanded) delete M.equip.offHand;
  return '';
}
/** The mercenary's numbers for a battle: its kind, the hero's level, and what it wears. */
/* ---------------------------------------------------------------- mercenary skills and skill tree (v16) */

/** Two skills from the type's pool, at random (each mercenary is a little different). */
export function rollMercSkills(def) {
  const pool = (def.pool || []).slice(), out = (def.always || []).slice(), n = out.length + (def.randomSkills || 2); // (v60: "always": skills everyone of this type knows)
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}
const MERC_ELEMENTS = ['physical', 'fire', 'cold', 'lightning', 'poison', 'arcane', 'seismic'];
/** Two damage types the mercenary can learn (never its basic attack's own type): their branches show in its tree (v17). */
export function rollMercElements(def) {
  const own = (def.attack && def.attack.damageType) || 'physical', pool = MERC_ELEMENTS.filter((t) => t !== own), out = [];
  while (out.length < 2 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}
/** The hired mercenary, with skills rolled and a tree (older saves get theirs now). */
export function ensureMerc(data, profile) {
  const M = profile.merc, def = M && data.mercenaries[M.type];
  if (!def) return null;
  if (!Array.isArray(M.skills) || !M.skills.length || M.skills.some((k) => !(def.skills || {})[k])) M.skills = rollMercSkills(def);
  if (!M.tree) M.tree = {};
  if (!Array.isArray(M.elements) || M.elements.length < 2) M.elements = rollMercElements(def);
  return M;
}
/** Tree nodes for this mercenary: every merc's general ones, its type's basic attack, and the branches of the skills it knows. */
export function mercNodes(data, profile) {
  const M = ensureMerc(data, profile); if (!M) return [];
  return Object.values(data.merctree || {}).filter((n) => (n.merc === 'all' || n.merc === M.type) && (!n.skill || M.skills.includes(n.skill)) && (!n.branch.startsWith('el_') || M.elements.includes(n.branch.slice(3))));
}
export function mercBranchPoints(data, M, branch, skip) {
  let v = 0;
  for (const [id, r] of Object.entries(M.tree || {})) { const n = data.merctree[id]; if (n && n.branch === branch && id !== skip) v += r; }
  return v;
}
export function mercCanLearn(data, profile, node) {
  const M = ensureMerc(data, profile); if (!M) return { ok: false, reason: $x('No mercenary') };
  const rank = M.tree[node.id] || 0, cost = nodeCost(node, rank), gem = node.cost.gem;
  if (rank >= maxOf(node)) return { ok: false, reason: $x('Maxed'), cost, gem };
  for (const r of node.requires || []) if (!(M.tree[r] > 0)) return { ok: false, reason: $x('Needs {0}', data.merctree[r] ? data.merctree[r].name : r), cost, gem };
  if (node.gateBranch) { const have = mercBranchPoints(data, M, node.branch, node.id); if (have < node.gateBranch) return { ok: false, reason: $x('Opens at {0} points in this branch ({1}/{2})', node.gateBranch, have, node.gateBranch), cost, gem, gate: true }; }
  if ((profile.gems[gem] || 0) < cost) return { ok: false, reason: $x('Needs {0} {1}', cost, data.materials[gem] ? data.materials[gem].name : gem), cost, gem };
  return { ok: true, reason: '', cost, gem };
}
export function mercLearn(data, profile, node) {
  const c = mercCanLearn(data, profile, node);
  if (!c.ok) return false;
  profile.gems[c.gem] -= c.cost;
  profile.merc.tree[node.id] = (profile.merc.tree[node.id] || 0) + 1;
  saveProfile(profile);
  return true;
}
/** Gems spent on the mercenary's tree (what dismissing throws away). */
export function mercTreeSpent(data, profile) {
  const M = profile.merc, out = {};
  for (const [id, r] of Object.entries((M && M.tree) || {})) { const n = data.merctree[id]; if (!n) continue; for (let k = 0; k < r; k++) out[n.cost.gem] = (out[n.cost.gem] || 0) + nodeCost(n, k); }
  return out;
}
/** The mercenary's skills as it will use them: [{ key, kind: cast|song|bless|heal, name, icon, description, empowered, sk (merged skill for casting), stats }]. */
export function mercSkillList(data, profile) {
  const M = ensureMerc(data, profile), def = M && data.mercenaries[M.type]; if (!def) return [];
  const out = [];
  for (const key of M.skills) {
    const spec = def.skills[key]; if (!spec) continue;
    const empowered = Object.values(data.merctree || {}).some((n) => n.merc === M.type && n.empower === key && (M.tree[n.id] || 0) > 0);
    const emp = spec.empower || {};
    const kind = spec.guard ? 'guard' : spec.song ? 'song' : spec.bless ? 'bless' : spec.heal ? 'heal' : 'cast';
    let sk = null;
    if (kind === 'cast' && data.skills[spec.base]) {
      sk = { ...data.skills[spec.base] };
      for (const [k, v] of Object.entries(spec)) if (!['base', 'empower', 'song', 'bless', 'heal'].includes(k)) sk[k] = v;
      sk.id = `m_${M.type}_${key}`;
      if (empowered) { Object.assign(sk, emp.set || {}); sk.name = emp.name || sk.name; }
    }
    out.push({ key, kind, name: empowered ? emp.name || spec.name : spec.name, baseName: spec.name, icon: spec.icon || '', description: empowered ? emp.description || spec.description : spec.description, empowered, sk, spec, stats: empowered ? emp.stats || {} : {} });
  }
  return out;
}

export function mercStats(data, profile, level) {
  const M = ensureMerc(data, profile), def = M && data.mercenaries[M.type]; if (!def) return null;
  const inv = ensureInventory(data, profile), lv = Math.max(1, level || 1), st = { ...def.stats };
  for (const [k, v] of Object.entries(def.perLevel || {})) st[k] = (st[k] || 0) + v * (lv - 1);
  const add = {}, mult = {}, less = {}, gems = mercGems(data, profile);
  for (const [id, r] of Object.entries(M.tree || {})) { const n = data.merctree && data.merctree[id]; if (!n || !(r > 0)) continue; for (const e of n.effects || []) { if (e.mode === 'mult') mult[e.stat] = (mult[e.stat] || 0) + e.perPoint * r; else add[e.stat] = (add[e.stat] || 0) + e.perPoint * r; } } // v16: the skill tree
  for (const uid of Object.values(M.equip || {})) { const it = inv.bag.find((x) => x.uid === uid); for (const e of itemEffects(data, it, gems)) { if (e.mode === 'less') less[e.stat] = (less[e.stat] || 1) * (1 - e.value); else if (e.mode === 'mult') mult[e.stat] = (mult[e.stat] || 0) + e.value; else add[e.stat] = (add[e.stat] || 0) + e.value; } }
  const out = {};
  for (const k of new Set([...Object.keys(st), ...Object.keys(add), ...Object.keys(mult)])) out[k] = ((st[k] ?? (['damage', 'attackSpeed', 'moveSpeed', 'basicDamage', 'basicRate', 'attackRange'].includes(k) || /^(physical|fire|cold|lightning|poison|arcane|seismic)Damage$/.test(k) ? 1 : 0)) + (add[k] || 0)) * (1 + (mult[k] || 0));
  for (const [k, v] of Object.entries(less)) if (k === 'critChance') out.critKeep = v; else out[k] = (out[k] || 0) * v;
  const main = inv.bag.find((x) => x.uid === (M.equip || {}).mainHand);
  out.weapon = main ? main.base : null;
  return out;
}

/** Throw an item away for good (not an equipped one). */
export function discardItem(data, profile, uid) {
  const inv = ensureInventory(data, profile);
  if (Object.values(inv.equip).includes(uid) || mercWears(profile, uid)) return $x('Take it off first');
  inv.bag = inv.bag.filter((x) => x.uid !== uid);
  return '';
}

/** Weapon tags held (for active skills that need a weapon): the kinds, plus melee, oneHandMelee and twoHanded. */
export const WEAPON_TAGS = { unarmed: $n('empty hands'), doll: $n('voodoo doll'), shield: $n('shield'), melee: $n('melee weapon'), oneHandMelee: $n('one-handed melee weapon'), twoHanded: $n('two-handed weapon'), twoHandMelee: $n('two-handed melee weapon'), bow: $n('bow'), staff: $n('staff'), wand: $n('wand'), instrument: $n('instrument'), claw: $n('claw weapon'), dagger: $n('dagger'), sword: $n('sword'), mace: $n('mace'), hammer: $n('hammer'), cross: $n('holy cross'), holy: $n('holy weapon'), twoHandHoly: $n('two-handed holy cross') };
const MELEE_KINDS = ['sword', 'dagger', 'claw', 'mace', 'hammer', 'cross'];
/** v49: what a holy cross counts as. */
const crossTags = (it) => (it.kind !== 'cross' ? [it.kind] : it.twoHanded ? ['cross', 'holy', 'twoHandHoly'] : ['cross', 'holy']);
/** Everything a weapon counts as in the hands (for "needs a ..."). */
export function weaponTags(it) {
  const out = new Set(crossTags(it)); if (it.kind === 'mace') out.add('hammer'); // v37: maces and the morning star work for hammer skills
  if (MELEE_KINDS.includes(it.kind)) { out.add('melee'); if (!it.twoHanded) out.add('oneHandMelee'); else out.add('twoHandMelee'); }
  for (const k of it.handTags || []) out.add(k); // v80: Razorwing: a bow that is a blade as well
  if (it.twoHanded) out.add('twoHanded'); return out;
}
/** May this item be carried on the back? v67: everything that goes into a hand. */
export const onTheBack = (it) => !!it && (it.slot === 'mainHand' || it.slot === 'offHand');
/** v58: nothing in either hand? */
export const emptyHands = (data, profile, classId) => { const eq = heroEquip(data, profile, classId); return !data.items[eq.mainHand] && !data.items[eq.offHand]; };
export function heldTags(data, profile, classId, hands) {
  const eq = heroEquip(data, profile, classId), out = new Set();
  for (const slot of ['mainHand', 'offHand']) {
    const it = data.items[eq[slot]]; if (!it || !it.attack) continue;
    for (const k of weaponTags(it)) out.add(k);
  }
  const off = data.items[eq.offHand]; if (off && off.kind === 'shield') out.add('shield'); // a shield has no attack of its own
  const back = data.items[eq.quiver]; if (!hands && onTheBack(back)) for (const k of weaponTags(back)) out.add(k); // v19, v42: one on the back works too
  if (off && off.kind === 'doll') out.add('doll'); // a voodoo doll (v12)
  if (!data.items[eq.mainHand] && !off) out.add('unarmed'); // v58: nothing in the hands (what hangs on the back does not count)
  return out;
}

/** '' when the skill can be used with what is held, else the reason. */
export function weaponNeed(data, profile, classId, sk) {
  const need = (sk && sk.weapon) || [], not = (sk && sk.weaponNot) || [];
  if (!need.length && !not.length) return '';
  const held = heldTags(data, profile, classId);
  const hands = not.length ? heldTags(data, profile, classId, true) : held, bad = not.find((k) => hands.has(k)); /* (what hangs on the back is no hindrance) */ if (bad) return $x('Not with a {0}', WEAPON_TAGS[bad] || bad);
  if (!need.length) return '';
  if (need.length === 1 && need[0] === 'unarmed') return held.has('unarmed') ? '' : $x('Needs empty hands');
  return need.some((k) => held.has(k)) ? '' : $x('Needs a {0}', need.map((k) => WEAPON_TAGS[k] || k));
}

/* ---------------------------------------------------------------- active skills */

/** Active skills learned (the first node of their branch). */
export function learnedActives(data, profile) {
  const out = Object.values(data.skilltree).filter((n) => n.unlockActive && (profile.hero[n.id] || 0) > 0 && data.skills[n.unlockActive]).map((n) => n.unlockActive);
  for (const id of grantedSkills(data, profile)) if (!out.includes(id)) out.push(id); // items such as the voodoo doll (v12)
  return out;
}
/** Skills that equipped items give for free (the voodoo doll: Summon Skeleton). */
export function grantedSkills(data, profile) {
  const out = [];
  for (const base of Object.values(heroEquip(data, profile, profile.classId))) { const it = data.items[base]; if (it && it.grantSkill && data.skills[it.grantSkill]) out.push(it.grantSkill); }
  return out;
}
/** Points spent on summoning (every summon branch and Necromancy): what Legion and Endless Horde ask for. */
export function summonPoints(data, profile, except) {
  let n = 0;
  for (const [id, r] of Object.entries(profile.hero || {})) { const m = data.skilltree[id]; if (m && id !== except && (m.summon || m.branch === 'necromancy')) n += r; }
  return n;
}
/** Auras learned (v10). */
export function learnedAuras(data, profile) {
  return Object.values(data.skilltree).filter((n) => n.unlockAura && (profile.hero[n.id] || 0) > 0 && data.skills[n.unlockAura]).map((n) => n.unlockAura);
}
/** Points spent in each active skill's branch. */
export function activePoints(data, profile) {
  const out = {};
  for (const n of Object.values(data.skilltree)) if (n.tab === 'active') out[n.branch] = (out[n.branch] || 0) + (profile.hero[n.id] || 0);
  return out;
}
/** Every active skill in the player's order: their own order (dragged, saved per class) or most points first. */
export function activeOrder(data, profile, classId) {
  const pts = activePoints(data, profile);
  const all = [...new Set(Object.values(data.skilltree).filter((n) => n.tab === 'active' && !n.movement && (!n.classes || n.classes.includes(classId))).map((n) => n.branch))]; // the dodge skill is listed apart; auras sit in the same list (v12) but never on buttons
  const mine = ((profile.skillOrder || {})[classId] || []).filter((id) => all.includes(id));
  const own = new Set(Object.values(data.skilltree).filter((n) => n.tab === 'active' && n.classes).map((n) => n.branch)); // v29: skills only this class has come before everyone's
  const rest = all.filter((id) => !mine.includes(id)).sort((a, b) => (pts[b] || 0) - (pts[a] || 0) || own.has(b) - own.has(a) || a.localeCompare(b));
  return mine.length ? [...mine, ...rest] : rest;
}
/** The skills on the buttons: the top learned skills of the list. Six since v49: 1-3 and 4-6 take turns on the ring of buttons, keys 1-6 on a keyboard. */
export function heroActives(data, profile, classId) {
  const learned = new Set(learnedActives(data, profile));
  return activeOrder(data, profile, classId).filter((id) => learned.has(id) && !weaponNeed(data, profile, classId, data.skills[id])).slice(0, 6); // (v49: six) skills that need a weapon you do not hold are skipped
}

/** v40: put a learned skill on button k (0..5): it changes places with the one that is there. Returns the new order, or null. */
export function assignSkill(data, profile, classId, id, k) {
  const L = activeOrder(data, profile, classId), A = heroActives(data, profile, classId), at = A[k], i = L.indexOf(id), j = L.indexOf(at); if (!at || at === id || i < 0 || j < 0) return null;
  [L[i], L[j]] = [L[j], L[i]]; return L;
}

/* ---------------------------------------------------------------- build title and strength (title screen) */

/** "Frostburn Diamond Sorcerer": the three gems most spent in the hero trees (game.json "titles"). */
export function buildTitle(data, profile) {
  const T = data.game.titles || {}, M = data.materials, spent = {};
  for (const [id, rank] of Object.entries(profile.hero || {})) {
    const n = data.skilltree[id]; if (!n || !(rank > 0)) continue;
    let c = 0; for (let r = 0; r < rank; r++) c += nodeCost(n, r);
    spent[n.cost.gem] = (spent[n.cost.gem] || 0) + c;
  }
  const order = Object.keys(spent).sort((a, b) => spent[b] - spent[a] || ((M[a] || {}).order || 0) - ((M[b] || {}).order || 0));
  const noun = ((T.classNouns || {})[profile.classId]) || (data.classes[profile.classId] || {}).name || $t('Hero');
  // "... of Cinders": the tower tree with the most points (v12)
  const TS = T.towerSuffix || {}, tp = {};
  for (const [id, rank] of Object.entries(profile.towers || {})) { const n = (data.towertree || {})[id]; if (n && rank > 0) tp[n.tree] = (tp[n.tree] || 0) + rank; }
  const top = Object.keys(tp).filter((k) => TS[k]).sort((a, b) => tp[b] - tp[a])[0];
  const suf = top && tp[top] >= (TS.min || 5) ? TS[top] : '', name = (...a) => $t('{0} {1} {2} {3}', ...a).replace(/ +/g, ' ').trim();
  if (!order.length) return { title: name('', T.none || $t('Novice'), noun, suf), gems: [], tower: suf ? top : null };
  const major = (M[order[0]] || {}).name || order[0];
  const el = (g) => (M[g] || {}).element || g;
  let pre = '';
  if (order.length >= 3) { const k = [el(order[1]), el(order[2])].sort().join('+'); pre = (T.pairs || {})[k] || ''; }
  else if (order.length === 2) pre = (T.singles || {})[el(order[1])] || '';
  return { title: name(pre, major, noun, suf), gems: order.slice(0, 3), tower: suf ? top : null };
}

/**
 * The hero's best damage per second with its attack (one target, crits averaged, level 1, mana ignored) and its "strength":
 * that DPS against its own health plus one second of regeneration (how much of itself it could kill in a second).
 */
export function heroPower(data, profile, classId) {
  const st = heroStats(data, profile, classId), sk = data.skills[heroAttack(data, profile, classId)];
  if (!sk) return { dps: 0, strength: 0, hp: st.maxHp };
  const ty = sk.damageType || 'physical', M = mastery(st, sk), m = st.damage * (st.attackDamage || 1) * (1 + M.dmg);
  let hit = (sk.damage || 0) * m * (st[ty + 'Damage'] || 1);
  let extra = 0;
  for (const [k, v] of Object.entries(st)) { const g = /^gain([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(k); if (g && v > 0 && g[1].toLowerCase() === ty) extra += hit * v; }
  for (const t of ['physical', 'arcane', 'poison', 'fire', 'cold', 'lightning', 'seismic']) { const f = st[t + 'Flat'] || 0; if (f) extra += f * m * (st[t + 'Damage'] || 1); }
  hit += extra;
  let c = (sk.critChance || 0) + st.critChance + (st.basicCrit || 0) + M.crit; c = Math.max(critOf(st, c), ((data.classes[classId] || {}).bonus || {}).leastCrit || 0); // (Harlequin)
  const mul = (sk.critMultiplier || 1.5) + st.critDamage + M.critDmg;
  const hits = sk.type === 'melee' ? (sk.pulses || 1) + (st.extraHits || 0) : (sk.amount || 1) + (st.extraProj || 0);
  const dps = hit * (1 + c * (mul - 1)) * hits * (st.attackSpeed / sk.cooldown / factor(M.cd));
  return { dps, hp: st.maxHp, regen: st.hpRegen, strength: dps / Math.max(1, st.maxHp + st.hpRegen) };
}

/** Points a tower needs in its primary tree before its evolution tree opens (data/game.json → towers.evolutionGate). */
export function evolutionGate(data) { return (data.game.towers && data.game.towers.evolutionGate) || 20; }
const towerName = (data, id) => (data.towers[id] ? data.towers[id].name.replace(' Tower', '').replace(/(.)塔$/, '$1') : id);

/** Points spent in one tower's primary tree (not 'all', not its evolution tree). */
export function primaryPoints(data, profile, towerId) {
  let n = 0;
  for (const [id, rank] of Object.entries(profile.towers || {})) { const nd = data.towertree[id]; if (nd && nd.tree === towerId && !nd.evolution) n += rank; }
  return n;
}

/** Points spent in one tower's evolution tree (each one makes that tower look a little stronger). */
export function evolutionPoints(data, profile, towerId) {
  let n = 0;
  for (const [id, rank] of Object.entries(profile.towers || {})) { const nd = data.towertree[id]; if (nd && nd.tree === towerId && nd.evolution) n += rank; }
  return n;
}

/** v63: gems spent in one tower's trees (the primary and the evolution one). */
export function treeGems(data, profile, towerId) {
  let n = 0;
  for (const [id, rank] of Object.entries(profile.towers || {})) { const nd = data.towertree[id]; if (nd && nd.tree === towerId) for (let r = 0; r < rank; r++) n += nodeCost(nd, r); }
  return n;
}
/** v63: gems that a prestige tower asks for in the trees of each of its two parents (game.json towers.prestige). */
export const prestigeNeed = (data) => ((data.game.towers || {}).prestige || {}).gems || 50;
/** May this player build it? Ordinary towers: always. */
export function prestigeOpen(data, profile, def) { return !def.prestige || !!(profile.settings || {}).unlockAll || def.prestige.every((id) => treeGems(data, profile, id) >= prestigeNeed(data)); }
/** What it costs to build one. v64: a prestige tower costs as much as both its parents cost this player (game.json towers.prestige.price: times this), and its own tree makes that more or less. */
export function towerPrice(data, profile, def) {
  const two = def.prestige, m = towerTreeMods(data, profile, def.id, !!two), base = two ? two.reduce((a, id) => a + towerPrice(data, profile, data.towers[id]), 0) * (((data.game.towers || {}).prestige || {}).price ?? 1) : def.cost;
  return Math.max(1, Math.round(base * factor(m.mult.buildCost) * (1 + (m.add.buildCostPct || 0)) + (m.add.buildCostFlat || 0)));
}
/** Everything this player can build, in the order of the building panel. */
export function buildList(data, profile) { return Object.values(data.towers).filter((t) => !t.hidden && prestigeOpen(data, profile, t)).sort((a, b) => (a.order || 0) - (b.order || 0)); }

/** Permanent tower bonuses from the tower trees: { add: {...}, mult: {...}, evo } for one tower type. */
/** own: only the tree of this very tower, without what it learns from others (v64). */
export function towerTreeMods(data, profile, towerId, own) {
  const two = !own && (data.towers[towerId] || {}).prestige;
  if (two) { // v63: a prestige tower learns from both its parents: a share of each (game.json towers.prestige.share); the "All towers" tree counts in full
    const k = ((data.game.towers || {}).prestige || {}).share || 0.5, all = towerTreeMods(data, profile, ''), out = { add: { ...all.add }, mult: { ...all.mult }, evo: 0 };
    for (const id of two) { const m = towerTreeMods(data, profile, id); for (const part of ['add', 'mult']) for (const [s, v] of Object.entries(m[part])) out[part][s] = (out[part][s] || 0) + (v - (all[part][s] || 0)) * k; out.evo += m.evo * k; }
    const me = towerTreeMods(data, profile, towerId, true); for (const part of ['add', 'mult']) for (const [s, v] of Object.entries(me[part])) out[part][s] = (out[part][s] || 0) + v; // v64: and all of its own tree
    out.evo = Math.round(out.evo + me.evo); return out;
  }
  const add = {}, mult = {};
  let evo = 0;
  const open = primaryPoints(data, profile, towerId) >= evolutionGate(data); // evolution points only count while the gate is met
  for (const [id, rank] of Object.entries(profile.towers || {})) {
    const n = data.towertree[id];
    if (!n || !(rank > 0) || (n.tree !== towerId && (own || n.tree !== 'all'))) continue;
    if (n.evolution) { if (!open) continue; evo += rank; } else if (own) evo += rank * 0.5;
    for (const e of n.effects || []) {
      if (e.mode === 'mult') mult[e.stat] = (mult[e.stat] || 0) + e.perPoint * rank;
      else add[e.stat] = (add[e.stat] || 0) + e.perPoint * rank;
    }
  }
  return { add, mult, evo };
}

/* ---------------------------------------------------------------- regions */

export function regionUnlocked(data, profile, region) {
  if (region.soon) return false; // on the world map, not playable yet
  if (region.village) return true;
  if (profile.settings.unlockAll || !region.unlock) return true;
  const u = region.unlock;
  // v16: the boss of that wave must have been beaten (reaching the wave is not enough)
  return Object.entries(profile.cleared || {}).some(([k, w]) => k.startsWith(u.region + ':') && w >= (u.wave || 10));
}

/** Where a region's difficulties begin (v48: "minDifficulty" in data/regions/<region>.json); v71: at 1 everywhere with the test setting "Unlock all". */
export const minDifficulty = (region, profile) => (profile && (profile.settings || {}).unlockAll ? 1 : Math.max(1, (region && region.minDifficulty) || 1));

/** Highest difficulty the player may pick in a region (difficulty n+1 opens after reaching "unlockWave" on n). */
export function maxDifficulty(data, profile, region) {
  const levels = (data.game.difficulty && data.game.difficulty.levels) || 0; // 0: no top (v17)
  const least = minDifficulty(region); if (profile.settings.unlockAll) return levels > 0 ? levels : 999;
  const need = (data.game.difficulty && data.game.difficulty.unlockWave) || 10;
  let d = least;
  while ((levels <= 0 || d < levels) && Math.max(profile.best[`${region.id}:${d}`] || 0, profile.best[`${region.id}~night:${d}`] || 0) >= need) d++; // v35: a night there counts too
  return d;
}
