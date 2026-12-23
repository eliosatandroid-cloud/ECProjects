// Permanent progress (kept in this browser): gems, the hero skill tree, the tower passive trees, unlocked regions, records.
// Also the stat maths shared by the menus and the game: what the hero and each tower end up with.

import { HERO_TYPE_DEFAULTS, mastery } from './dmg.js';
import { LEGACY_COSTS, LEGACY_HERO_V5 } from './legacy.js';

const KEY = 'towerdefense.profile.v1'; // v1-v6: the one save (moved into the save list on first load)
const SAVES_KEY = 'towerdefense.saves'; // { current, list: [{ id, name, classId, created, last }] }
const SAVE_PREFIX = 'towerdefense.save.';
const SETTINGS_KEY = 'towerdefense.settings'; // settings are shared by every save
export const PROFILE_VERSION = 3; // 2 = v5: new damage types and gems (trees refunded once); 3 = v6: new hero tree (refunded once)

export const DEFAULT_SETTINGS = {
  sound: 0.7, music: 0.45, shadows: true, renderScale: 1, particles: 1,
  damageNumbers: true, slowInMenus: true, autoAttack: true, unlockAll: false, showGrid: true, autoQuality: true, look: 'comic', lookV: 23, skyShadows: true, lamps: true, effects: 'basic', lines: 'soft', brightness: 1, minimap: true, fullscreen: true, treeZoom: 1,
  northArrow: true, minimapNorth: true, gateArrows: true, menuSpeed: 0.25, levelUpPause: true, hudScale: 1, healthBars: true,
  gamepad: true, padRumble: true, padDeadzone: 0.2,
  keys: { up: 'w', down: 's', left: 'a', right: 'd', dash: ' ', skill1: '1', skill2: '2', skill3: '3', skill4: '4', potionHp: 'z', potionMana: 'x', aura: 'v', stance: 'g', rotLeft: 'q', rotRight: 'e', build: 'b', repair: 'r', nextWave: 'n', pause: 'escape' },
};
export const KEY_ACTIONS = [['up', 'Move up'], ['down', 'Move down'], ['left', 'Move left'], ['right', 'Move right'], ['dash', 'Dodge (class skill)'], ['skill1', 'Active skill 1'], ['skill2', 'Active skill 2'], ['skill3', 'Active skill 3'], ['skill4', 'Active skill 4'], ['potionHp', 'Health potion'], ['potionMana', 'Mana potion'], ['aura', 'Aura on / off'], ['stance', 'Mercenary: follow / defend'], ['rotLeft', 'Rotate view left'], ['rotRight', 'Rotate view right'], ['build', 'Build mode'], ['repair', 'Repair all'], ['nextWave', 'Call next wave'], ['pause', 'Pause']];

/** A node's point limit: none unless the file sets "maxPoints" (skill unlocks are 1). */
export const maxOf = (node) => (node && node.maxPoints > 0 ? node.maxPoints : Infinity);
/** A "mult" bonus as a factor. Reductions (negative) shrink more and more slowly and never reach zero: -0.5 -> 1/1.5. */
export const factor = (m) => (!m ? 1 : m >= 0 ? 1 + m : 1 / (1 - m));

export function newProfile() {
  return { version: PROFILE_VERSION, name: '', started: false, free: { hero: 0, towers: 0 }, gems: {}, gold: 0, hero: {}, towers: {}, attackForm: {}, skillOrder: {}, inventory: null, classId: 'warrior', unlocked: {}, best: {}, totals: { runs: 0, kills: 0, waves: 0, bestWave: 0 }, settings: { ...DEFAULT_SETTINGS }, last: {} };
}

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
  const S = saveList();
  S.list = S.list.filter((x) => x.id !== id);
  ls.del(SAVE_PREFIX + id);
  if (S.current === id) S.current = S.list.length ? S.list[0].id : null;
  ls.set(SAVES_KEY, S);
}
/** A save's profile without making it current (for the save list). */
export function peekSave(id) { const p = ls.get(SAVE_PREFIX + id); return p && typeof p === 'object' ? p : null; }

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
  if (!(shared.lookV >= 23) && shared.look === 'classic') delete shared.look; // v23: Comic is the default now; saves from before get it once (Classic can be picked again)
  const settings = { ...DEFAULT_SETTINGS, ...shared, keys: { ...DEFAULT_SETTINGS.keys, ...((shared && shared.keys) || {}) } };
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
  const fights = a !== s ? a > s : ['warrior', 'harlequin', 'ranger', 'beastmaster'].includes(p.classId);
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

function migrate(p) {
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
  if (node.gateTri) { // Legion / Endless Horde: each point needs ever more summoning points already spent
    const need = node.gateTri * (rank + 1) * (rank + 2) / 2, have = summonPoints(data, profile, node.id);
    if (have < need) return { ok: false, reason: `Needs ${need} points spent on summoning (${have} so far)`, cost, gem, gate: true };
  }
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

export const HERO_DEFAULTS = { ...HERO_TYPE_DEFAULTS, maxHp: 100, hpRegen: 1, moveSpeed: 5.5, armour: 0, damage: 1, attackSpeed: 1, critChance: 0, critDamage: 0, cooldown: 1,
  maxMana: 50, manaRegen: 3, manaOnHit: 0, manaOnKill: 0, manaCost: 1, attackManaCost: 0, attackDamage: 1, attackRange: 1, attackArc: 0, extraHits: 0, extraProj: 0, pierce: 0, splash: 0, dodge: 0, dashDistance: 1, lifeLeech: 0, lifeOnKill: 0, armourPierce: 0,
  basicCrit: 0, attackPower: 0, attackCrit: 0, attackCritDamage: 0, attackArea: 0, attackCooldown: 0, attackCost: 0, attackAilment: 0, spellArea: 0, spellDamage: 0, spellCost: 0, spellCooldown: 0, spellCrit: 0, spellCritDamage: 0, ailmentDuration: 0,
  clawSkill: 0, woundDuration: 0, woundPower: 0, woundDamage: 0, // claws and Wounded (v29)
  furyBurning: 0, furyLowHp: 0, bloodlust: 0, furyDuration: 0, critIgnite: 0, execute: 0, burnKillHeal: 0, // Fury (v14)
  minionDamage: 1, minionLife: 1, minionRate: 1, minionSpeed: 1, minionLeech: 0, minionCap: 0, // minions (v12)
  hpFlask: 40, manaFlask: 30, flaskSize: 1, flaskRefill: 1, flaskSave: 0, hpPotionShield: 0, hpPotionResist: 0, hpPotionDuration: 0, manaPotionBuff: 0, manaPotionPower: 0, manaPotionDuration: 0, pickupRadius: 2.5, goldFind: 1, stoneFind: 1, gemFind: 1, xpGain: 1, startGold: 0, cavernHp: 1500, cavernRegen: 0 };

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
  for (const [slot, it] of Object.entries(heroEquipItems(data, profile, classId))) {
    const k = slot === 'quiver' && data.items[it.base] && data.items[it.base].kind === 'shield' ? SHIELD_BACK.stats : 1; // v19: a shield on the back: half
    for (const s of itemEffects(data, it)) apply(acc, s.stat, s.mode, s.value * k); // the base item's stats + its rolled modifiers (v13)
  }
  for (const [id, rank] of Object.entries(profile.hero || {})) {
    const n = data.skilltree[id];
    if (!n || !(rank > 0)) continue;
    for (const e of n.effects || []) apply(acc, e.stat, e.mode, e.perPoint * rank);
  }
  return finish(acc);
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
    if (n.unlockAttack && (profile.hero[n.id] || 0) > 0 && data.skills[n.unlockAttack] && data.skills[n.unlockAttack].form === wa) out.push(n.unlockAttack);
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
export const EQUIP_SLOTS = [['mainHand', 'Main hand', ['mainHand']], ['offHand', 'Off hand', ['offHand']], ['head', 'Head', ['head']], ['body', 'Body', ['body']], ['hands', 'Hands', ['hands']], ['feet', 'Feet', ['feet']], ['quiver', 'Back', ['quiver']],
  ['ring1', 'Ring', ['ring']], ['ring2', 'Ring', ['ring']], ['charm1', 'Charm', ['charm']], ['charm2', 'Charm', ['charm']], ['charm3', 'Charm', ['charm']]];
export const BAG_SIZE = 40;

/** Make sure the save has an inventory: the class's starting gear (equipped) and one plain weapon of every kind to try. */
export function ensureInventory(data, profile) {
  if (profile.inventory && Array.isArray(profile.inventory.bag)) {
    const inv = profile.inventory; // v7 -> v8: rings and charms got numbered slots
    for (const k of Object.keys(inv.equip)) if (!EQUIP_SLOTS.some((s) => s[0] === k)) delete inv.equip[k];
    inv.bag = inv.bag.filter((x) => data.items[x.base]);
    for (const [k, uid] of Object.entries(inv.equip)) if (!inv.bag.some((x) => x.uid === uid)) delete inv.equip[k];
    return inv;
  }
  const cls = data.classes[profile.classId] || Object.values(data.classes)[0];
  const inv = { bag: [], equip: {}, next: 1 };
  const add = (base) => { const uid = 'i' + inv.next++; inv.bag.push({ uid, base }); return uid; };
  for (const [slot, base] of Object.entries((cls && cls.items) || {})) if (data.items[base]) inv.equip[slot] = add(base);
  const have = new Set(Object.values((cls && cls.items) || {}));
  for (const it of Object.values(data.items)) if (it.attack && (it.minDropLevel || 1) <= 1 && !have.has(it.id)) add(it.id);
  profile.inventory = inv;
  return inv;
}

/* ---------------------------------------------------------------- items (v13): rolled instances, the merchant, the wizard */
// An item in the bag: { uid, base, rarity, ilvl, mods: [{ id, r, fx: [{ stat, mode, value }] }], name }.
// Items from before v13 are just { uid, base }: common, no modifiers. Rolled values live in the item.
const MELEE = ['sword', 'dagger', 'claw', 'mace', 'hammer', 'axe'];
/** The tags a base item has for modifiers: its kind and slot, weapon / melee / ranged / spell, armour, offhand. */
export function itemTags(b) {
  const t = new Set([b.kind, b.slot]);
  if (b.attack) t.add('weapon');
  if (MELEE.includes(b.kind)) t.add('melee');
  if (['bow', 'quiver'].includes(b.kind)) t.add('ranged');
  if (['staff', 'wand', 'instrument', 'tome', 'doll'].includes(b.kind)) t.add('spell');
  if (['staff', 'wand'].includes(b.kind)) t.add('ranged');
  if (b.slot === 'offHand') t.add('offhand');
  if (b.armourPiece) t.add('armour');
  return t;
}
const rarityKeys = (data) => Object.keys((data.game.items || {}).rarities || { common: {} });
export const rarityOf = (data, k) => (((data.game.items || {}).rarities || {})[k]) || { label: 'Common', color: '#c8d0dc', value: 1, power: 1 };
const pickW = (list, w) => { const tot = list.reduce((s, x) => s + w(x), 0); if (tot <= 0) return null; let r = Math.random() * tot; for (const x of list) { r -= w(x); if (r <= 0) return x; } return list[list.length - 1]; };
/** "Brutal Sword of Vitality". */
export function itemName(data, it) {
  const b = data.items[it.base]; let pre = '', suf = '';
  for (const m of it.mods || []) { const d = data.modifiers && data.modifiers[m.id]; if (!d) continue; if (!pre && d.prefix) pre = d.prefix; else if (!suf && d.suffix) suf = d.suffix; }
  return [pre, b ? b.name : it.base, suf].filter(Boolean).join(' ');
}
/** Roll a random item. opts: { base, rarity, mods (how many), level }. */
export function rollItem(data, level, opts = {}) {
  const I = data.game.items || {}, keys = rarityKeys(data), lvl = Math.max(1, Math.round(level || 1));
  const bases = Object.values(data.items).filter((b) => (b.minDropLevel || 1) <= lvl && !b.noDrop);
  const b = opts.base ? data.items[opts.base] : pickW(bases, (x) => x.dropWeight || 10);
  if (!b) return null;
  const tags = itemTags(b), mm = I.maxMods || { base: 2, perLevels: 8 };
  const maxMods = Math.max(1, (mm.base || 2) + Math.floor(lvl / (mm.perLevels || 8)));
  const rar = () => opts.rarity || pickW(keys, (k) => rarityOf(data, k).weight || 1) || keys[0];
  let count = typeof opts.mods === 'number' ? opts.mods : Math.floor(Math.random() * (maxMods + 1)); // 0 .. max (plain items too)
  const pool = Object.values(data.modifiers || {}).filter((m) => (m.minLevel || 1) <= lvl && (m.tags.includes('any') || m.tags.some((t) => tags.has(t))));
  const mods = [];
  while (count-- > 0 && pool.length) {
    const m = pickW(pool, (x) => x.weight || 10); pool.splice(pool.indexOf(m), 1);
    const r = rar(), sc = (1 + (I.levelScaling || 0.06) * (lvl - 1)) * (rarityOf(data, r).power || 1);
    mods.push({ id: m.id, r, fx: m.effects.map((e) => { let v = (e.min + Math.random() * (e.max - e.min)) * sc; const big = Math.abs(e.max) >= 1; v = big ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000; return { stat: e.stat, mode: e.mode, value: v }; }) });
  }
  const it = { uid: '', base: b.id, rarity: bestRarity(data, mods), ilvl: lvl, mods };
  it.name = itemName(data, it);
  return it;
}
function bestRarity(data, mods) { const keys = rarityKeys(data); let best = 0; for (const m of mods) best = Math.max(best, keys.indexOf(m.r)); return keys[best] || keys[0]; }
/** Every stat an item gives: the base item's own plus its modifiers. */
export function itemEffects(data, it) { const b = it && data.items[it.base]; if (!b) return []; return [...(b.stats || []), ...((it.mods || []).flatMap((m) => m.fx || []))]; }
/** How valuable an item is (shop prices, the wizard's fee): its modifiers' rarities. */
export function itemPoints(data, it) { let p = 1; for (const m of it.mods || []) p += rarityOf(data, m.r).value || 1; return p; }
export function buyPrice(data, it) { const S = (data.game.items || {}).merchant || {}; return Math.round(((S.base ?? 40) + (S.perPoint ?? 30) * itemPoints(data, it)) * (1 + (S.perLevel ?? 0.08) * ((it.ilvl || 1) - 1))); }
export function sellPrice(data, it) { const S = (data.game.items || {}).merchant || {}; return Math.max(1, Math.round(buyPrice(data, it) * (S.sellShare ?? 0.3))); }
/** Put a rolled item into the bag (it gets an id). False when the bag is full. */
export function bagAdd(data, profile, it) {
  const inv = ensureInventory(data, profile);
  if (inv.bag.length >= BAG_SIZE) return false;
  it.uid = 'i' + inv.next++; inv.bag.push(it); return true;
}
/** The kind of thing an item is, for the wizard: same slot, and for weapons the same kind. */
const combineKind = (b) => (b.attack ? 'w:' + b.kind : 's:' + b.slot);
export function combineProblem(data, a, b) {
  const ba = a && data.items[a.base], bb = b && data.items[b.base];
  if (!ba || !bb) return 'Pick two items from your bag.';
  if (a.uid === b.uid) return 'Pick two different items.';
  if (combineKind(ba) !== combineKind(bb)) return `Only items of the same kind can be combined (${ba.name} and ${bb.name} are not).`;
  if (!(a.mods || []).length && !(b.mods || []).length) return 'At least one of them needs a modifier.';
  return '';
}
export function combineCost(data, a, b) {
  const C = (data.game.items || {}).combine || {};
  return Math.round((C.minGold ?? 40) + (itemPoints(data, a) + itemPoints(data, b)) * ((C.goldPerPoint ?? 18) + (C.goldPerItemLevel ?? 3) * Math.max(a.ilvl || 1, b.ilvl || 1)));
}
/** The wizard's work: item a keeps its base; the best modifier of each joins, the rest may follow (best first), up to the larger count. */
export function combineItems(data, a, b) {
  const base = data.items[a.base], tags = itemTags(base), keys = rarityKeys(data), C = (data.game.items || {}).combine || {};
  const fits = (m) => { const d = data.modifiers[m.id]; return !!d && (d.tags.includes('any') || d.tags.some((t) => tags.has(t))); };
  const quality = (m) => { const d = data.modifiers[m.id]; if (!d) return 0; let q = 0; d.effects.forEach((e, i) => { const v = Math.abs(((m.fx || [])[i] || {}).value || 0), hi = Math.max(Math.abs(e.min), Math.abs(e.max)) || 1; q += v / hi; }); return q / Math.max(1, d.effects.length); };
  const score = (m) => keys.indexOf(m.r) * 1000 + quality(m);
  const best = (l) => (l || []).filter(fits).sort((x, y) => score(y) - score(x));
  const cap = Math.max((a.mods || []).length, (b.mods || []).length, 1);
  const ma = best(a.mods), mb = best(b.mods), out = [];
  const add = (m) => { if (!m || out.length >= cap || out.some((o) => o.id === m.id)) return; out.push(JSON.parse(JSON.stringify(m))); };
  add(ma[0]); add(mb.find((m) => !out.some((o) => o.id === m.id)));
  for (const m of [...ma, ...mb].filter((m) => !out.some((o) => o.id === m.id)).sort((x, y) => score(y) - score(x))) { if (out.length >= cap) break; if (Math.random() < (C.transferChance ?? 0.5)) add(m); }
  const it = { uid: '', base: a.base, rarity: bestRarity(data, out), ilvl: Math.max(a.ilvl || 1, b.ilvl || 1), mods: out };
  it.name = itemName(data, it);
  return it;
}
/** The merchant's stock: rolled for the hero's level of play, refreshed after every battle. */
export function merchantStock(data, profile, force) {
  const S = (data.game.items || {}).merchant || {}, runs = (profile.totals || {}).runs || 0;
  if (!force && profile.shop && profile.shop.runs === runs && Array.isArray(profile.shop.items)) return profile.shop.items;
  const lvl = Math.max(1, Math.round(((profile.totals || {}).bestWave || 1) / 3 + 1));
  const items = [];
  for (let k = 0; k < (S.stock || 8); k++) { const it = rollItem(data, lvl + Math.floor(Math.random() * 2), { mods: 1 + Math.floor(Math.random() * 3) }); if (it) { it.uid = 's' + k + '_' + Date.now().toString(36); items.push(it); } }
  profile.shop = { runs, items };
  return items;
}

/** Room left in the bag. Items found in a run go here (a full bag loses them). */
export function addItems(data, profile, bases, level = 1) {
  const inv = ensureInventory(data, profile), got = [], lost = [];
  for (const x of bases) {
    const it = typeof x === 'string' ? (data.items[x] ? rollItem(data, level, { base: x }) : null) : x; // v13: found items are rolled
    if (!it || !data.items[it.base]) continue;
    if (inv.bag.length >= BAG_SIZE) { lost.push(it.base); continue; }
    it.uid = 'i' + inv.next++; inv.bag.push(it); got.push(it);
  }
  return { got, lost };
}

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
  return EQUIP_SLOTS.filter(([id, , takes]) => takes.includes(b.slot) || (id === 'offHand' && b.offHand) || (id === 'quiver' && b.kind === 'shield')).map((s) => s[0]);
}

/** v19: a shield slung on the back (the "Back" slot, where quivers go) gives half its stats and modifiers, and lets shield
 *  skills be used, at a cost (see SHIELD_BACK). */
export const SHIELD_BACK = { stats: 0.5, cooldown: 1.5, damage: 0.5 };
export function shieldOnBack(data, profile, classId) {
  const eq = heroEquip(data, profile, classId), off = data.items[eq.offHand], back = data.items[eq.quiver];
  return !!(back && back.kind === 'shield' && !(off && off.kind === 'shield'));
}

/** Equip a bag item (uid) in a slot (or the best one for it). Two-handed weapons empty the off hand. Returns '' or why not. */
export function equipItem(data, profile, uid, slot) {
  const inv = ensureInventory(data, profile), it = inv.bag.find((x) => x.uid === uid), base = it && data.items[it.base];
  if (!base) return 'Unknown item';
  const ok = slotsFor(data, it.base);
  if (!ok.length) return 'This item has no slot';
  if (slot && !ok.includes(slot)) return `It does not fit there`;
  if (!slot) slot = ok.find((s) => !inv.equip[s]) || ok[0];
  if (slot === 'offHand') { const m = inv.bag.find((x) => x.uid === inv.equip.mainHand); if (m && data.items[m.base] && data.items[m.base].twoHanded) return 'Your main weapon needs both hands'; }
  for (const [k, u] of Object.entries(inv.equip)) if (u === uid) delete inv.equip[k]; // moving it from another slot
  mercTakeOff(profile, uid); // the mercenary hands it over
  inv.equip[slot] = uid;
  if (slot === 'mainHand' && base.twoHanded) delete inv.equip.offHand;
  return '';
}
export function unequipItem(data, profile, slot) { const inv = ensureInventory(data, profile); delete inv.equip[slot]; }
/* mercenaries (v13): their gear is items from the same bag, worn in profile.merc.equip */
export function mercWears(profile, uid) { return !!(profile.merc && profile.merc.equip && Object.values(profile.merc.equip).includes(uid)); }
export function mercTakeOff(profile, uid) { if (!profile.merc || !profile.merc.equip) return; for (const [k, u] of Object.entries(profile.merc.equip)) if (u === uid) delete profile.merc.equip[k]; }
export const MERC_SLOTS = [['mainHand', 'Main hand', ['mainHand']], ['offHand', 'Off hand', ['offHand']], ['head', 'Head', ['head']], ['body', 'Body', ['body']], ['hands', 'Hands', ['hands']], ['feet', 'Feet', ['feet']], ['ring1', 'Ring', ['ring']]];
export function mercEquip(data, profile, uid, slot) {
  const inv = ensureInventory(data, profile), it = inv.bag.find((x) => x.uid === uid), b = it && data.items[it.base], M = profile.merc;
  if (!M) return 'Hire a mercenary at the tavern first';
  if (!b) return 'Unknown item';
  const fits = MERC_SLOTS.filter(([, , t]) => t.includes(b.slot) || (slot === 'offHand' && b.offHand)).map((s) => s[0]);
  if (!fits.length) return 'Mercenaries cannot wear that';
  if (slot && !fits.includes(slot)) return 'It does not fit there';
  slot = slot || fits[0];
  const def = data.mercenaries[M.type] || {};
  if (slot === 'mainHand' && def.weapons && !def.weapons.includes(b.kind)) return `${def.name || 'The mercenary'} can only use: ${def.weapons.join(', ')}`;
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
  const pool = (def.pool || []).slice(), out = [];
  while (out.length < (def.randomSkills || 2) && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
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
  const M = ensureMerc(data, profile); if (!M) return { ok: false, reason: 'No mercenary' };
  const rank = M.tree[node.id] || 0, cost = nodeCost(node, rank), gem = node.cost.gem;
  if (rank >= maxOf(node)) return { ok: false, reason: 'Maxed', cost, gem };
  for (const r of node.requires || []) if (!(M.tree[r] > 0)) return { ok: false, reason: `Needs ${data.merctree[r] ? data.merctree[r].name : r}`, cost, gem };
  if (node.gateBranch) { const have = mercBranchPoints(data, M, node.branch, node.id); if (have < node.gateBranch) return { ok: false, reason: `Opens at ${node.gateBranch} points in this branch (${have}/${node.gateBranch})`, cost, gem, gate: true }; }
  if ((profile.gems[gem] || 0) < cost) return { ok: false, reason: `Needs ${cost} ${data.materials[gem] ? data.materials[gem].name : gem}`, cost, gem };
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
    const kind = spec.song ? 'song' : spec.bless ? 'bless' : spec.heal ? 'heal' : 'cast';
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
  const add = {}, mult = {};
  for (const [id, r] of Object.entries(M.tree || {})) { const n = data.merctree && data.merctree[id]; if (!n || !(r > 0)) continue; for (const e of n.effects || []) { if (e.mode === 'mult') mult[e.stat] = (mult[e.stat] || 0) + e.perPoint * r; else add[e.stat] = (add[e.stat] || 0) + e.perPoint * r; } } // v16: the skill tree
  for (const uid of Object.values(M.equip || {})) { const it = inv.bag.find((x) => x.uid === uid); for (const e of itemEffects(data, it)) { if (e.mode === 'mult') mult[e.stat] = (mult[e.stat] || 0) + e.value; else add[e.stat] = (add[e.stat] || 0) + e.value; } }
  const out = {};
  for (const k of new Set([...Object.keys(st), ...Object.keys(add), ...Object.keys(mult)])) out[k] = ((st[k] ?? (['damage', 'attackSpeed', 'moveSpeed', 'basicDamage', 'basicRate', 'attackRange'].includes(k) || /^(physical|fire|cold|lightning|poison|arcane|seismic)Damage$/.test(k) ? 1 : 0)) + (add[k] || 0)) * (1 + (mult[k] || 0));
  const main = inv.bag.find((x) => x.uid === (M.equip || {}).mainHand);
  out.weapon = main ? main.base : null;
  return out;
}

/** Throw an item away for good (not an equipped one). */
export function discardItem(data, profile, uid) {
  const inv = ensureInventory(data, profile);
  if (Object.values(inv.equip).includes(uid) || mercWears(profile, uid)) return 'Take it off first';
  inv.bag = inv.bag.filter((x) => x.uid !== uid);
  return '';
}

/** Weapon tags held (for active skills that need a weapon): the kinds, plus melee, oneHandMelee and twoHanded. */
export const WEAPON_TAGS = { doll: 'voodoo doll', shield: 'shield', melee: 'melee weapon', oneHandMelee: 'one-handed melee weapon', twoHanded: 'two-handed weapon', twoHandMelee: 'two-handed melee weapon', bow: 'bow', staff: 'staff', wand: 'wand', instrument: 'instrument', claw: 'claw weapon', dagger: 'dagger', sword: 'sword', mace: 'mace', hammer: 'hammer' };
const MELEE_KINDS = ['sword', 'dagger', 'claw', 'mace', 'hammer'];
export function heldTags(data, profile, classId) {
  const eq = heroEquip(data, profile, classId), out = new Set();
  for (const slot of ['mainHand', 'offHand']) {
    const it = data.items[eq[slot]]; if (!it || !it.attack) continue;
    out.add(it.kind);
    if (MELEE_KINDS.includes(it.kind)) { out.add('melee'); if (!it.twoHanded) out.add('oneHandMelee'); else out.add('twoHandMelee'); }
    if (it.twoHanded) out.add('twoHanded');
  }
  const off = data.items[eq.offHand]; if (off && off.kind === 'shield') out.add('shield'); // a shield has no attack of its own
  const back = data.items[eq.quiver]; if (back && back.kind === 'shield') out.add('shield'); // v19: one on the back works too (slower, weaker)
  if (off && off.kind === 'doll') out.add('doll'); // a voodoo doll (v12)
  return out;
}

/** '' when the skill can be used with what is held, else the reason. */
export function weaponNeed(data, profile, classId, sk) {
  const need = (sk && sk.weapon) || [], not = (sk && sk.weaponNot) || [];
  if (!need.length && !not.length) return '';
  const held = heldTags(data, profile, classId);
  const bad = not.find((k) => held.has(k)); if (bad) return `Not with a ${WEAPON_TAGS[bad] || bad}`;
  if (!need.length) return '';
  return need.some((k) => held.has(k)) ? '' : `Needs a ${need.map((k) => WEAPON_TAGS[k] || k).join(' or ')}`;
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
/** The skills on the buttons: the top learned skills of the list (buttons 1 and 2; keys 3 and 4 for the next two). */
export function heroActives(data, profile, classId) {
  const learned = new Set(learnedActives(data, profile));
  return activeOrder(data, profile, classId).filter((id) => learned.has(id) && !weaponNeed(data, profile, classId, data.skills[id])).slice(0, 4); // skills that need a weapon you do not hold are skipped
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
  const noun = ((T.classNouns || {})[profile.classId]) || (data.classes[profile.classId] || {}).name || 'Hero';
  // "... of Cinders": the tower tree with the most points (v12)
  const TS = T.towerSuffix || {}, tp = {};
  for (const [id, rank] of Object.entries(profile.towers || {})) { const n = (data.towertree || {})[id]; if (n && rank > 0) tp[n.tree] = (tp[n.tree] || 0) + rank; }
  const top = Object.keys(tp).filter((k) => TS[k]).sort((a, b) => tp[b] - tp[a])[0];
  const suf = top && tp[top] >= (TS.min || 5) ? ' ' + TS[top] : '';
  if (!order.length) return { title: `${T.none || 'Novice'} ${noun}${suf}`, gems: [], tower: suf ? top : null };
  const major = (M[order[0]] || {}).name || order[0];
  const el = (g) => (M[g] || {}).element || g;
  let pre = '';
  if (order.length >= 3) { const k = [el(order[1]), el(order[2])].sort().join('+'); pre = (T.pairs || {})[k] || ''; }
  else if (order.length === 2) pre = (T.singles || {})[el(order[1])] || '';
  return { title: `${pre ? pre + ' ' : ''}${major} ${noun}${suf}`, gems: order.slice(0, 3), tower: suf ? top : null };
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
  const c = (sk.critChance || 0) + st.critChance + (st.basicCrit || 0) + M.crit, mul = (sk.critMultiplier || 1.5) + st.critDamage + M.critDmg;
  const hits = sk.type === 'melee' ? (sk.pulses || 1) + (st.extraHits || 0) : (sk.amount || 1) + (st.extraProj || 0);
  const dps = hit * (1 + c * (mul - 1)) * hits * (st.attackSpeed / sk.cooldown / factor(M.cd));
  return { dps, hp: st.maxHp, regen: st.hpRegen, strength: dps / Math.max(1, st.maxHp + st.hpRegen) };
}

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
  if (region.soon) return false; // on the world map, not playable yet
  if (region.village) return true;
  if (profile.settings.unlockAll || !region.unlock) return true;
  const u = region.unlock;
  // v16: the boss of that wave must have been beaten (reaching the wave is not enough)
  return Object.entries(profile.cleared || {}).some(([k, w]) => k.startsWith(u.region + ':') && w >= (u.wave || 10));
}

/** Highest difficulty the player may pick in a region (difficulty n+1 opens after reaching "unlockWave" on n). */
export function maxDifficulty(data, profile, region) {
  const levels = (data.game.difficulty && data.game.difficulty.levels) || 0; // 0: no top (v17)
  if (profile.settings.unlockAll) return levels > 0 ? levels : 999;
  const need = (data.game.difficulty && data.game.difficulty.unlockWave) || 10;
  let d = 1;
  while ((levels <= 0 || d < levels) && Math.max(profile.best[`${region.id}:${d}`] || 0, profile.best[`${region.id}~night:${d}`] || 0) >= need) d++; // v35: a night there counts too
  return d;
}
