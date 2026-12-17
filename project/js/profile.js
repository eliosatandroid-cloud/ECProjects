// Permanent progress (kept in this browser): gems, the hero skill tree, the tower passive trees, unlocked regions, records.
// Also the stat maths shared by the menus and the game: what the hero and each tower end up with.

import { HERO_TYPE_DEFAULTS } from './dmg.js';
import { LEGACY_COSTS, LEGACY_HERO_V5 } from './legacy.js';

const KEY = 'towerdefense.profile.v1';
export const PROFILE_VERSION = 3; // 2 = v5: new damage types and gems (trees refunded once); 3 = v6: new hero tree (refunded once)

export const DEFAULT_SETTINGS = {
  sound: 0.7, music: 0.45, shadows: true, renderScale: 1, particles: 1,
  damageNumbers: true, slowInMenus: true, autoAttack: true, unlockAll: false, showGrid: true, autoQuality: true, minimap: true, fullscreen: true, treeZoom: 1,
  keys: { up: 'w', down: 's', left: 'a', right: 'd', dash: ' ', rotLeft: 'q', rotRight: 'e', build: 'b', repair: 'r', nextWave: 'n', pause: 'escape' },
};
export const KEY_ACTIONS = [['up', 'Move up'], ['down', 'Move down'], ['left', 'Move left'], ['right', 'Move right'], ['dash', 'Dash'], ['rotLeft', 'Rotate view left'], ['rotRight', 'Rotate view right'], ['build', 'Build mode'], ['repair', 'Repair all'], ['nextWave', 'Call next wave'], ['pause', 'Pause']];

/** A node's point limit: none unless the file sets "maxPoints" (skill unlocks are 1). */
export const maxOf = (node) => (node && node.maxPoints > 0 ? node.maxPoints : Infinity);
/** A "mult" bonus as a factor. Reductions (negative) shrink more and more slowly and never reach zero: -0.5 -> 1/1.5. */
export const factor = (m) => (!m ? 1 : m >= 0 ? 1 + m : 1 / (1 - m));

export function newProfile() {
  return { version: PROFILE_VERSION, name: '', started: false, free: { hero: 0, towers: 0 }, gems: {}, hero: {}, towers: {}, attackForm: {}, classId: 'warrior', unlocked: {}, best: {}, totals: { runs: 0, kills: 0, waves: 0, bestWave: 0 }, settings: { ...DEFAULT_SETTINGS }, last: {} };
}

let memory = null; // when localStorage is blocked (private mode on some phones) progress lives for this session only
export function loadProfile() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(KEY)); } catch (e) { p = memory; }
  const base = newProfile();
  if (!p || typeof p !== 'object') return base;
  return migrate({ ...base, ...p, version: p.version || 1, free: { ...base.free, ...(p.free || {}) }, settings: { ...DEFAULT_SETTINGS, ...(p.settings || {}), keys: { ...DEFAULT_SETTINGS.keys, ...((p.settings && p.settings.keys) || {}) } }, totals: { ...base.totals, ...(p.totals || {}) } });
}

/**
 * v4 -> v5: the trees now cost the gem of the matching damage type, so every learned node is unlearned once and every
 * gem spent on it comes back (at the old prices). profile.refunded tells the menus to say so.
 */
function migrate(p) {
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
  memory = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* storage full or blocked: keep it in memory */ }
}

/* ---------------------------------------------------------------- trees */

/** Gems needed to buy the next point of a node (rank = points already bought). */
export function nodeCost(node, rank) {
  const c = node.cost || { base: 1, growth: 1 };
  return Math.max(1, Math.round((c.base || 1) * Math.pow(c.growth || 1, rank)));
}

/** treeKey: 'hero' | 'towers'. Returns { ok, reason, cost, gem }. */
export function canLearn(data, profile, treeKey, node) {
  const ranks = profile[treeKey] || {};
  const rank = ranks[node.id] || 0;
  const cost = nodeCost(node, rank), gem = node.cost.gem;
  if (rank >= maxOf(node)) return { ok: false, reason: 'Maxed', cost, gem };
  const table = treeKey === 'hero' ? data.skilltree : data.towertree;
  if (treeKey === 'towers' && node.evolution) {
    const need = evolutionGate(data), have = primaryPoints(data, profile, node.tree);
    if (have < need) return { ok: false, reason: `Opens at ${need} points in the ${towerName(data, node.tree)} tree (${have}/${need})`, cost, gem, gate: true };
  }
  for (const r of node.requires || []) if (!(ranks[r] > 0)) return { ok: false, reason: `Needs ${table[r] ? table[r].name : r}`, cost, gem };
  if (profile.free && profile.free[treeKey] > 0 && !node.evolution) return { ok: true, reason: '', cost: 0, gem, free: true }; // a starting point: any node that is open
  if ((profile.gems[gem] || 0) < cost) return { ok: false, reason: `Needs ${cost} ${data.materials[gem] ? data.materials[gem].name : gem}`, cost, gem };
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

/** Give back every gem spent in one tree. */
export function refundTree(data, profile, treeKey) {
  const table = treeKey === 'hero' ? data.skilltree : data.towertree;
  for (const [id, rank] of Object.entries(profile[treeKey] || {})) {
    const n = table[id];
    if (!n) continue;
    for (let r = 0; r < rank; r++) profile.gems[n.cost.gem] = (profile.gems[n.cost.gem] || 0) + nodeCost(n, r);
  }
  profile[treeKey] = {};
  saveProfile(profile);
}

/* ---------------------------------------------------------------- stats */

const HERO_DEFAULTS = { ...HERO_TYPE_DEFAULTS, maxHp: 100, hpRegen: 1, moveSpeed: 5.5, armour: 0, damage: 1, attackSpeed: 1, critChance: 0, critDamage: 0, cooldown: 1,
  maxMana: 50, manaRegen: 3, manaOnHit: 0, manaOnKill: 0, manaCost: 1, attackManaCost: 0, attackDamage: 1, attackRange: 1, attackArc: 0, extraHits: 0, extraProj: 0, pierce: 0, splash: 0, dodge: 0, dashDistance: 1, pickupRadius: 2.5, goldFind: 1, stoneFind: 1, gemFind: 1, xpGain: 1, startGold: 0, cavernHp: 1500, cavernRegen: 0 };

function apply(acc, stat, mode, v) {
  if (!(stat in acc.base)) acc.base[stat] = 0;
  if (mode === 'mult') acc.mult[stat] = (acc.mult[stat] || 0) + v;
  else acc.add[stat] = (acc.add[stat] || 0) + v;
}

function finish(acc) {
  const out = {};
  for (const k of Object.keys(acc.base)) out[k] = (acc.base[k] + (acc.add[k] || 0)) * factor(acc.mult[k]);
  return out;
}

/** The hero's stats: class base + plain starting items + the gem skill tree. */
export function heroStats(data, profile, classId) {
  const cls = data.classes[classId] || Object.values(data.classes)[0];
  const g = data.game || {};
  const base = { ...HERO_DEFAULTS, pickupRadius: (g.hero && g.hero.pickupRadius) || 2.5, cavernHp: (g.cavern && g.cavern.hp) || 1500, startGold: g.startGold || 0, ...(cls ? cls.stats : {}) };
  const acc = { base, add: {}, mult: {} };
  for (const itemId of Object.values((cls && cls.items) || {})) {
    const it = data.items[itemId];
    for (const s of (it && it.stats) || []) apply(acc, s.stat, s.mode, s.value);
  }
  for (const [id, rank] of Object.entries(profile.hero || {})) {
    const n = data.skilltree[id];
    if (!n || !(rank > 0)) continue;
    for (const e of n.effects || []) apply(acc, e.stat, e.mode, e.perPoint * rank);
  }
  return finish(acc);
}

/** The attack the class's weapon gives: the off-hand's when it has one (dual wielding), else the main hand's. */
export function weaponAttack(data, classId) {
  const cls = data.classes[classId];
  if (!cls) return null;
  for (const slot of ['offHand', 'mainHand']) { const it = data.items[(cls.items || {})[slot]]; if (it && it.attack && data.skills[it.attack]) return it.attack; }
  return data.skills[cls.basic] ? cls.basic : null;
}

/** Attack forms the hero has learned in the Attack branch (nodes with "unlockAttack"), the weapon's own attack first. */
export function attackForms(data, profile, classId) {
  const out = [weaponAttack(data, classId)];
  for (const n of Object.values(data.skilltree)) {
    if (n.unlockAttack && (profile.hero[n.id] || 0) > 0 && (!n.classes || n.classes.includes(classId)) && data.skills[n.unlockAttack]) out.push(n.unlockAttack);
  }
  return out.filter(Boolean);
}

/** The attack the hero uses: the form picked (if learned), else the weapon's. */
export function heroAttack(data, profile, classId) {
  const forms = attackForms(data, profile, classId), want = (profile.attackForm || {})[classId];
  return forms.includes(want) ? want : forms[0];
}

/** Old name, kept for anything still asking: heroes have no active skills any more. */
export function heroSkills() { return []; }

/** Points a tower needs in its primary tree before its evolution tree opens (data/game.json → towers.evolutionGate). */
export function evolutionGate(data) { return (data.game.towers && data.game.towers.evolutionGate) || 20; }
const towerName = (data, id) => (data.towers[id] ? data.towers[id].name.replace(' Tower', '') : id);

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

/** Permanent tower bonuses from the tower trees: { add: {...}, mult: {...}, evo } for one tower type. */
export function towerTreeMods(data, profile, towerId) {
  const add = {}, mult = {};
  let evo = 0;
  const open = primaryPoints(data, profile, towerId) >= evolutionGate(data); // evolution points only count while the gate is met
  for (const [id, rank] of Object.entries(profile.towers || {})) {
    const n = data.towertree[id];
    if (!n || !(rank > 0) || (n.tree !== 'all' && n.tree !== towerId)) continue;
    if (n.evolution) { if (!open) continue; evo += rank; }
    for (const e of n.effects || []) {
      if (e.mode === 'mult') mult[e.stat] = (mult[e.stat] || 0) + e.perPoint * rank;
      else add[e.stat] = (add[e.stat] || 0) + e.perPoint * rank;
    }
  }
  return { add, mult, evo };
}

/* ---------------------------------------------------------------- regions */

export function regionUnlocked(data, profile, region) {
  if (profile.settings.unlockAll || !region.unlock) return true;
  const u = region.unlock;
  return Object.entries(profile.best).some(([k, w]) => k.startsWith(u.region + ':') && w >= (u.wave || 10));
}

/** Highest difficulty the player may pick in a region (difficulty n+1 opens after reaching "unlockWave" on n). */
export function maxDifficulty(data, profile, region) {
  const levels = (data.game.difficulty && data.game.difficulty.levels) || 10;
  if (profile.settings.unlockAll) return levels;
  const need = (data.game.difficulty && data.game.difficulty.unlockWave) || 10;
  let d = 1;
  while (d < levels && (profile.best[`${region.id}:${d}`] || 0) >= need) d++;
  return d;
}
