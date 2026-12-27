/* v57: what a hero wears and has learned, worked out into numbers: at the start of a run, and again when gear is changed during one (or in the village).
 * Mixed into World.prototype (js/world.js). */
import { factor, heroStats, heroEquip, heroEquipItems, heroAttack, heroActives, onBack, fromBack, learnedAuras, weaponNeed } from './profile.js';

const wearOf = (inv, eq) => Object.entries(eq || {}).map(([slot, uid]) => { const it = ((inv || {}).bag || []).find((x) => x.uid === uid); return it ? [slot, it.base, uid, it.mods || 0, it.boost || 0] : 0; });
const mercSig = (p) => (p && p.merc ? JSON.stringify([p.merc.type, p.merc.name, p.merc.skills, p.merc.elements, p.merc.tree, wearOf(p.inventory, p.merc.equip)]) : '');
/** Everything that decides those numbers, as one text: has anything changed? */
export const gearSig = (data, p, classId) => JSON.stringify([heroEquipItems(data, p, classId), p.hero, p.attackForm, p.skillOrder, p.aura, p.aura2, p.noStep ? 1 : 0]) + mercSig(p);

export const gearMethods = {
  /** The hero's numbers, what is held, and the skills that go with it. */
  fitHero(P) {
    const D = this.data, p = P.profile, c = P.classId;
    P.stats = heroStats(D, p, c);
    P.equip = heroEquip(D, p, c); // what the hero holds (the inventory)
    P.onBack = onBack(D, p, c); // v42: what hangs on the back, drawn for its skills
    P.backSk = new Set(P.onBack ? Object.values(D.skills).filter((s) => fromBack(D, p, c, s)).map((s) => s.id) : []);
    P.skills = P.actives = heroActives(D, p, c); // active skills on buttons 1-6
    P.attack = heroAttack(D, p, c); // the weapon's attack, or the form picked in the Basic Attack branch
    P.moveSkill = (Object.values(D.skills).find((s) => [].concat(s.movement || []).includes(c)) || {}).id || null; // the class's dodge skill
    // the aura picked in the tree (v44: a Bard sings two)
    const known = learnedAuras(D, p), L = [p.aura, p.aura2].filter((au, i, A) => au && A.indexOf(au) === i && D.skills[au] && known.includes(au) && !weaponNeed(D, p, c, D.skills[au])), two = this.bonusOf(P).auras > 1;
    P.auraId = (two ? L[0] : L.find((au) => au === p.aura)) || null; P.auraId2 = (two && L[1]) || null;
    P.sig = gearSig(D, p, c); P.mercSig = mercSig(p);
  },

  /** A level-up card's numbers for the hero. */
  cardStats(st, o) { for (const e of (o && o.stats) || []) { if (!(e.stat in st)) st[e.stat] = 0; if (e.mode === 'mult') st[e.stat] *= factor(e.value); else st[e.stat] += e.value; } },

  /** Gear was changed: everything anew, keeping the share of health and mana, the level-up cards, the level and what is recharging. */
  regear(P) {
    const h = P.hero; if (!h) return; const lv = (this.G.hero && this.G.hero.perLevel) || {}, hp = h.maxHp ? h.hp / h.maxHp : 1, mn = h.maxMana ? h.mana / h.maxMana : 1, was = P.mercSig, sang = h.auraOn;
    this.dropCross(P); this.endSpells(P, true); if (h.block) this.endBlock(P); P.out = P.bareProfile = P.fullStats = P.fullEquip = P.fullAttack = null; P.bareArm = false; h.drawnUntil = 0;
    this.fitHero(P); h.backFree = (this.bonusOf(P).noPenalty || []).includes(P.onBack);
    for (const id of P.lvTaken || []) this.cardStats(P.stats, this.levelCard(id));
    if (this.remote) return; // (co-op: the host says how much health and mana there is, and leads the mercenaries)
    const st = P.stats; h.maxHp = st.maxHp * (1 + (lv.maxHp || 0) * (h.level - 1)) + (h.bonusHp || 0); if (!h.dead) h.hp = h.maxHp * hp;
    h.maxMana = (st.maxMana || 0) * (1 + (lv.maxMana || 0) * (h.level - 1)) + (h.bonusMana || 0); h.mana = h.maxMana * mn;
    for (const k of ['hp', 'mana']) h.flask[k] = Math.min(h.flask[k], this.flaskCap(P, k));
    h.auraOn = false; h.aura = h.aura2 = null; if (sang && P.auraId) this.setAura(P, true, true);
    if (!this.village) h.cd.attack = Math.max(h.cd.attack || 0, 0.5); // (no free blow for juggling weapons)
    if (P.mercSig !== was) this.regearMerc(P);
  },

  /** The mercenary with its new gear, where it stood and as hurt as it was. */
  regearMerc(P) {
    const old = [...this.minions.values()].find((m) => m.merc && m.owner === P.pid); if (!old) return;
    this.minions.delete(old.id); if (!P.profile.merc) { this.emit({ k: 'minionGone', id: old.id, x: old.x, z: old.z, quiet: true }); return; }
    const seen = new Set(this.minions.keys()); this.spawnMerc(P); const m = [...this.minions.values()].find((q) => q.merc && !seen.has(q.id)); if (!m) return;
    if (this.events.length && this.events[this.events.length - 1].k === 'minionSpawn') this.events.pop(); // (nobody new: no puff)
    if (old.mercType !== m.mercType) return; Object.assign(m, { x: old.x, z: old.z, face: old.face, hp: m.maxHp * Math.min(1, old.hp / old.maxHp), cd: Math.max(old.cd || 0, 0.5), down: old.down, downUntil: old.downUntil }); if (old.witch && m.witch) { const W = m.witch, O = old.witch; Object.assign(W, { until: O.until, last: O.last, armed: O.armed, rest: O.rest, next: this.t + 0.3 }); for (const s of W.spells) { const q = O.spells.find((x) => x.key === s.key); if (q) s.left = Math.min(s.max, Math.max(0, s.max - (q.max - q.left))); } if (W.opener && O.opener) W.opener.cd = O.opener.cd; }
    for (const s of m.skills) { const q = (old.skills || []).find((x) => x.key === s.key); if (q) s.cd = q.cd; }
  },
};
