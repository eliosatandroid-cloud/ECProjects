// Permanent progress (kept in this browser): gems, the hero skill tree, the tower passive trees, unlocked regions, records.
// Also the stat maths shared by the menus and the game: what the hero and each tower end up with.

import { HERO_TYPE_DEFAULTS } from './dmg.js';
import { LEGACY_COSTS, LEGACY_HERO_V5 } from './legacy.js';

const KEY = 'towerdefense.profile.v1'; // v1-v6: the one save (moved into the save list on first load)
const SAVES_KEY = 'towerdefense.saves'; // { current, list: [{ id, name, classId, created, last }] }
const SAVE_PREFIX = 'towerdefense.save.';
const SETTINGS_KEY = 'towerdefense.settings'; // settings are shared by every save
export const PROFILE_VERSION = 3; // 2 = v5: new damage types and gems (trees refunded once); 3 = v6: new hero tree (refunded once)

export const DEFAULT_SETTINGS = {
  sound: 0.7, music: 0.45, shadows: true, renderScale: 1, particles: 1,
  damageNumbers: true, slowInMenus: true, autoAttack: true, unlockAll: false, showGrid: true, autoQuality: true, minimap: true, fullscreen: true, treeZoom: 1,
  keys: { up: 'w', down: 's', left: 'a', right: 'd', dash: ' ', skill1: '1', skill2: '2', skill3: '3', skill4: '4', potionHp: 'z', potionMana: 'x', aura: 'v', rotLeft: 'q', rotRight: 'e', build: 'b', repair: 'r', nextWave: 'n', pause: 'escape' },
};
export const KEY_ACTIONS = [['up', 'Move up'], ['down', 'Move down'], ['left', 'Move left'], ['right', 'Move right'], ['dash', 'Dodge (class skill)'], ['skill1', 'Active skill 1'], ['skill2', 'Active skill 2'], ['skill3', 'Active skill 3'], ['skill4', 'Active skill 4'], ['potionHp', 'Health potion'], ['potionMana', 'Mana potion'], ['aura', 'Aura on / off'], ['rotLeft', 'Rotate view left'], ['rotRight', 'Rotate view right'], ['build', 'Build mode'], ['repair', 'Repair all'], ['nextWave', 'Call next wave'], ['pause', 'Pause']];

/** A node's point limit: none unless the file sets "maxPoints" (skill unlocks are 1). */
export const maxOf = (node) => (node && node.maxPoints > 0 ? node.maxPoints : Infinity);
/** A "mult" bonus as a factor. Reductions (negative) shrink more and more slowly and never reach zero: -0.5 -> 1/1.5. */
export const factor = (m) => (!m ? 1 : m >= 0 ? 1 + m : 1 / (1 - m));

export function newProfile() {
  return { version: PROFILE_VERSION, name: '', started: false, free: { hero: 0, towers: 0 }, gems: {}, hero: {}, towers: {}, attackForm: {}, skillOrder: {}, inventory: null, classId: 'warrior', unlocked: {}, best: {}, totals: { runs: 0, kills: 0, waves: 0, bestWave: 0 }, settings: { ...DEFAULT_SETTINGS }, last: {} };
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
  const settings = { ...DEFAULT_SETTINGS, ...shared, keys: { ...DEFAULT_SETTINGS.keys, ...((shared && shared.keys) || {}) } };
  if (!p || typeof p !== 'object') return { ...base, saveId: S.current, settings };
  return migrate({ ...base, ...p, saveId: S.current, version: p.version || 1, free: { ...base.free, ...(p.free || {}) }, settings, totals: { ...base.totals, ...(p.totals || {}) } });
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
  maxMana: 50, manaRegen: 3, manaOnHit: 0, manaOnKill: 0, manaCost: 1, attackManaCost: 0, attackDamage: 1, attackRange: 1, attackArc: 0, extraHits: 0, extraProj: 0, pierce: 0, splash: 0, dodge: 0, dashDistance: 1, lifeLeech: 0, lifeOnKill: 0, armourPierce: 0,
  attackArea: 0, spellArea: 0, spellDamage: 0, spellCost: 0, spellCooldown: 0,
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
  for (const itemId of Object.values(heroEquip(data, profile, classId))) {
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
export const EQUIP_SLOTS = [['mainHand', 'Main hand', ['mainHand']], ['offHand', 'Off hand', ['offHand']], ['quiver', 'Quiver', ['quiver']],
  ['ring1', 'Ring', ['ring']], ['ring2', 'Ring', ['ring']], ['charm1', 'Charm', ['charm']], ['charm2', 'Charm', ['charm']], ['charm3', 'Charm', ['charm']]];
export const BAG_SIZE = 30;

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

/** Room left in the bag. Items found in a run go here (a full bag loses them). */
export function addItems(data, profile, bases) {
  const inv = ensureInventory(data, profile), got = [], lost = [];
  for (const b of bases) { if (!data.items[b]) continue; if (inv.bag.length >= BAG_SIZE) { lost.push(b); continue; } inv.bag.push({ uid: 'i' + inv.next++, base: b }); got.push(b); }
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

/** The slots an item can go into. */
export function slotsFor(data, base) {
  const b = data.items[base]; if (!b) return [];
  return EQUIP_SLOTS.filter(([id, , takes]) => takes.includes(b.slot) || (id === 'offHand' && b.offHand)).map((s) => s[0]);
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
  inv.equip[slot] = uid;
  if (slot === 'mainHand' && base.twoHanded) delete inv.equip.offHand;
  return '';
}
export function unequipItem(data, profile, slot) { const inv = ensureInventory(data, profile); delete inv.equip[slot]; }
/** Throw an item away for good (not an equipped one). */
export function discardItem(data, profile, uid) {
  const inv = ensureInventory(data, profile);
  if (Object.values(inv.equip).includes(uid)) return 'Take it off first';
  inv.bag = inv.bag.filter((x) => x.uid !== uid);
  return '';
}

/** Weapon tags held (for active skills that need a weapon): the kinds, plus melee, oneHandMelee and twoHanded. */
export const WEAPON_TAGS = { shield: 'shield', melee: 'melee weapon', oneHandMelee: 'one-handed melee weapon', twoHanded: 'two-handed weapon', twoHandMelee: 'two-handed melee weapon', bow: 'bow', staff: 'staff', wand: 'wand', instrument: 'instrument', dagger: 'dagger', sword: 'sword', mace: 'mace', hammer: 'hammer' };
const MELEE_KINDS = ['sword', 'dagger', 'mace', 'hammer'];
export function heldTags(data, profile, classId) {
  const eq = heroEquip(data, profile, classId), out = new Set();
  for (const slot of ['mainHand', 'offHand']) {
    const it = data.items[eq[slot]]; if (!it || !it.attack) continue;
    out.add(it.kind);
    if (MELEE_KINDS.includes(it.kind)) { out.add('melee'); if (!it.twoHanded) out.add('oneHandMelee'); else out.add('twoHandMelee'); }
    if (it.twoHanded) out.add('twoHanded');
  }
  const off = data.items[eq.offHand]; if (off && off.kind === 'shield') out.add('shield'); // a shield has no attack of its own
  return out;
}

export function heldKinds(data, profile, classId) { return heldTags(data, profile, classId); }
/** '' when the skill can be used with what is held, else the reason. */
export function weaponNeed(data, profile, classId, sk) {
  const need = (sk && sk.weapon) || [], not = (sk && sk.weaponNot) || [];
  if (!need.length && !not.length) return '';
  const held = heldTags(data, profile, classId);
  const bad = not.find((k) => held.has(k)); if (bad) return `Not with a ${WEAPON_TAGS[bad] || bad}`;
  if (!need.length) return '';
  return need.some((k) => held.has(k)) ? '' : `Needs a ${need.map((k) => WEAPON_TAGS[k] || k).join(' or ')}`;
}
export function weaponNeedText(sk) { const need = (sk && sk.weapon) || [], not = (sk && sk.weaponNot) || []; return need.length ? need.map((k) => WEAPON_TAGS[k] || k).join(' or ') : not.length ? `not a ${not.map((k) => WEAPON_TAGS[k] || k).join(' or ')}` : ''; }

/* ---------------------------------------------------------------- active skills */

/** Active skills learned (the first node of their branch). */
export function learnedActives(data, profile) {
  return Object.values(data.skilltree).filter((n) => n.unlockActive && (profile.hero[n.id] || 0) > 0 && data.skills[n.unlockActive]).map((n) => n.unlockActive);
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
  const all = [...new Set(Object.values(data.skilltree).filter((n) => n.tab === 'active' && !n.movement && !n.aura).map((n) => n.branch))]; // dodge skills and auras are listed apart
  const mine = ((profile.skillOrder || {})[classId] || []).filter((id) => all.includes(id));
  const rest = all.filter((id) => !mine.includes(id)).sort((a, b) => (pts[b] || 0) - (pts[a] || 0) || a.localeCompare(b));
  return mine.length ? [...mine, ...rest] : rest;
}
/** The skills on the buttons: the top learned skills of the list (buttons 1 and 2; keys 3 and 4 for the next two). */
export function heroActives(data, profile, classId) {
  const learned = new Set(learnedActives(data, profile));
  return activeOrder(data, profile, classId).filter((id) => learned.has(id) && !weaponNeed(data, profile, classId, data.skills[id])).slice(0, 4); // skills that need a weapon you do not hold are skipped
}
/** Old name, kept for anything still asking. */
export function heroSkills(data, profile, classId) { return heroActives(data, profile, classId); }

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
  if (!order.length) return { title: `${T.none || 'Novice'} ${noun}`, gems: [] };
  const major = (M[order[0]] || {}).name || order[0];
  const el = (g) => (M[g] || {}).element || g;
  let pre = '';
  if (order.length >= 3) { const k = [el(order[1]), el(order[2])].sort().join('+'); pre = (T.pairs || {})[k] || ''; }
  else if (order.length === 2) pre = (T.singles || {})[el(order[1])] || '';
  return { title: `${pre ? pre + ' ' : ''}${major} ${noun}`, gems: order.slice(0, 3) };
}

/**
 * The hero's best damage per second with its attack (one target, crits averaged, level 1, mana ignored) and its "strength":
 * that DPS against its own health plus one second of regeneration (how much of itself it could kill in a second).
 */
export function heroPower(data, profile, classId) {
  const st = heroStats(data, profile, classId), sk = data.skills[heroAttack(data, profile, classId)];
  if (!sk) return { dps: 0, strength: 0, hp: st.maxHp };
  const ty = sk.damageType || 'physical', m = st.damage * (st.attackDamage || 1);
  let hit = (sk.damage || 0) * m * (st[ty + 'Damage'] || 1);
  let extra = 0;
  for (const [k, v] of Object.entries(st)) { const g = /^gain([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(k); if (g && v > 0 && g[1].toLowerCase() === ty) extra += hit * v; }
  for (const t of ['physical', 'arcane', 'poison', 'fire', 'cold', 'lightning', 'seismic']) { const f = st[t + 'Flat'] || 0; if (f) extra += f * m * (st[t + 'Damage'] || 1); }
  hit += extra;
  const c = (sk.critChance || 0) + st.critChance, mul = (sk.critMultiplier || 1.5) + st.critDamage;
  const hits = sk.type === 'melee' ? (sk.pulses || 1) + (st.extraHits || 0) : (sk.amount || 1) + (st.extraProj || 0);
  const dps = hit * (1 + c * (mul - 1)) * hits * (st.attackSpeed / sk.cooldown);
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
