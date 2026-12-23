// The seven damage types and the stat names that go with them (shared by the game, the menus and the editors' docs).
// The rules for each type live in data/game.json ("damageTypes", "traits", "statusRules", "critEffects").

export const TYPES = ['physical', 'arcane', 'poison', 'fire', 'cold', 'lightning', 'seismic'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Stat names:
 *   <type>Damage      (hero, mult)  more damage of that type
 *   <type>CritPower   (add)         stronger / longer crit effect of that type (+0.1 = +10%)
 *   gain<From><To>    (add)         extra damage of type To, as a share of each hit of type From (gainPhysicalFire: 0.1 = +10% as fire)
 *   <type>Flat        (hero, add)   flat damage of that type on every attack
 *   critEffect        (add)         every crit counts as that much stronger when its effect is worked out
 *   critDuration      (add)         every crit effect lasts that much longer
 *   critFreeze        (add)         chance that a cold crit freezes instead of chilling
 *   novaChain         (add)         seismic novas chain that many more times
 */
export const typeDamageStat = (t) => `${t}Damage`;
/**
 * v24: what a mastery adds to a skill or basic attack. Every skill has a "school" in its file: 'attack' (blades, bows, shields) or 'spell'
 * (magic, songs, summons). Attack Mastery (attackPower, attackCrit ...) reaches only attacks, Spell Mastery (spellDamage, spellCrit ...) only spells.
 */
export const schoolOf = (sk) => (sk && sk.school === 'spell' ? 'spell' : 'attack');
export function mastery(st, sk) {
  if (sk && sk.school === 'both') { const a = mastery(st, { school: 'attack' }), b = mastery(st, { school: 'spell' }); for (const k of Object.keys(a)) a[k] += b[k]; return a; } // v29: Beast Rage is an attack and a spell: both masteries help
  return schoolOf(sk) === 'spell'
    ? { dmg: st.spellDamage || 0, crit: st.spellCrit || 0, critDmg: st.spellCritDamage || 0, area: st.spellArea || 0, cd: st.spellCooldown || 0, cost: st.spellCost || 0, ail: st.ailmentDuration || 0 }
    : { dmg: st.attackPower || 0, crit: st.attackCrit || 0, critDmg: st.attackCritDamage || 0, area: st.attackArea || 0, cd: st.attackCooldown || 0, cost: st.attackCost || 0, ail: st.attackAilment || 0 };
}

export const critPowerStat = (t) => `${t}CritPower`;
export const gainStat = (from, to) => `gain${cap(from)}${cap(to)}`;

/** Every gain stat name -> [from, to]. */
export const GAINS = {};
for (const a of TYPES) for (const b of TYPES) if (a !== b) GAINS[gainStat(a, b)] = [a, b];

/** Defaults for the hero's stats (merged into the hero's base stats). */
export const HERO_TYPE_DEFAULTS = (() => {
  const o = { critEffect: 0, critDuration: 0, critFreeze: 0, novaChain: 0 };
  for (const t of TYPES) { o[typeDamageStat(t)] = 1; o[critPowerStat(t)] = 0; o[t + 'Flat'] = 0; }
  for (const k of Object.keys(GAINS)) o[k] = 0;
  return o;
})();

/** From a flat stat object (hero stats, or a tower's "add" bonuses): the crit-effect parameters and the gained damage for hits of `type`. */
export function hitExtras(st, type) {
  const pow = {};
  for (const t of TYPES) { const v = st[critPowerStat(t)]; if (v) pow[t] = v; }
  const ce = { eff: st.critEffect || 0, dur: st.critDuration || 0, pow, freeze: st.critFreeze || 0, chain: st.novaChain || 0, wd: st.woundDuration || 0, wp: st.woundPower || 0 };
  const extra = [];
  for (const [k, [from, to]] of Object.entries(GAINS)) { const v = st[k]; if (v > 0 && from === type) extra.push({ type: to, share: v }); }
  return { ce, extra };
}

/** "Fire" etc. */
export const typeName = (data, t) => ((data.game.damageTypes && data.game.damageTypes[t]) || {}).name || cap(t || 'physical');
export const typeIcon = (data, t) => ((data.game.damageTypes && data.game.damageTypes[t]) || {}).icon || '';
/** The gem that matches a damage type. */
