// v44: what each class can do that no other can. The numbers and the words are in data/classes/<class>.json "bonus":
//   stats: [{ stat, mode, value }] (joins the class's stats: Ranger's dodge, Harlequin's speed), noPenalty: [item kinds] (Warrior: shields do not slow),
//   overcast: 1 (Mage: extra mana share for a spell that has just been cast), auras: 2 (Bard), leastCrit: 0.2 (Harlequin: no hit has less chance to crit, v48: with any weapon),
//   minions: 1 (Summoner: more of every summon), wrath: { damage, attackSpeed, time } (Beastmaster, when hurt), repairMana: 100 (Engineer: mana for a whole tower).
import { schoolOf, mastery } from './dmg.js';
import { factor } from './profile.js';

const NONE = {};
export const perkMethods = {
  bonusOf(P) { return (P && P.cls && P.cls.bonus) || NONE; }, // (a mercenary who casts has no class of its own)

  /* ---- Mage: a spell before it is ready, for more mana */
  /** The full recharge of an active skill. */
  skillRecharge(P, sk) { return sk.cooldown * this.bowPace(P, sk) * (P.stats.cooldown || 1) * factor(this.skillMod(P, sk, 'cooldown') + mastery(P.stats, sk).cd); }, // (heroUse: the same, and Beast Rage)
  /** What this skill costs right now: null when it cannot be used yet. A spell half recharged costs half as much again, one just used twice as much. */
  castCost(P, sk) {
    const cost = this.skillCost(P, sk), left = P.hero.cd[sk.id] || 0; if (!(left > 0) || P.stats.hpCast > 0) return cost; // (v80: The Blood Debt: the rest is paid in health, see castHp)
    const over = this.bonusOf(P).overcast; if (!over || schoolOf(sk) !== 'spell') return null;
    return cost * (1 + over * Math.min(1, left / Math.max(0.1, this.skillRecharge(P, sk))));
  },

  /* ---- Bard: two songs */
  /** The auras this hero has picked (or has on). */
  songs(P) { const h = P.hero; return (h && h.auraOn ? [h.aura, h.aura2] : [P.auraId, P.auraId2]).filter(Boolean); },

  /* ---- Beastmaster: pain makes her stronger */
  hurtWrath(P) {
    const W = this.bonusOf(P).wrath, h = P.hero; if (!W || h.dead) return;
    const on = h.wrath && h.wrath.until > this.t; h.wrath = { until: this.t + (W.time || 3), damage: W.damage || 0, attackSpeed: W.attackSpeed || 0 };
    if (on && this.t < h.wrathTold + 0.25) return; h.wrathTold = this.t; // (many small hits: no need to tell every one)
    this.emit({ k: 'buff', pid: P.pid, x: h.x, z: h.z, name: W.name || 'Wrath', color: W.color || '#ff5a3c', dur: W.time || 3, own: true, again: !!on, wrath: true });
  },
  wrathOf(h, k) { return h && h.wrath && h.wrath.until > this.t ? 1 + h.wrath[k] : 1; },

  /* ---- Harlequin: always a chance to crit, after everything that could lower it */
  leastCrit(pid) { return this.bonusOf(this.players.get(pid)).leastCrit || 0; },

  /* ---- Engineer: repairs for mana */
  manaRepairCost(t) { return t.hp >= t.maxHp - 0.5 ? 0 : (1 - t.hp / t.maxHp); },
  /** Mend a tower with mana, as far as it goes. Returns the mana used. */
  repairWithMana(t, pid = this.me) {
    const P = this.players.get(pid), full = this.bonusOf(P).repairMana; if (!full || P.hero.dead) return 0;
    const cost = this.manaRepairCost(t) * full, pay = Math.min(cost, P.hero.mana); if (!(cost > 0) || pay < 0.5) return 0;
    P.hero.mana -= pay; t.hp = Math.min(t.maxHp, t.hp + (pay / full) * t.maxHp); if (pay >= cost) t.hp = t.maxHp;
    this.wallsChanged = true; this.emit({ k: 'repair', id: t.id, x: t.x, z: t.z, mana: true }); return pay;
  },
  /** What "repair all" would take: { mana, gold }. An Engineer pays with mana as far as it goes, the rest is gold. */
  repairPlan(pid = this.me) {
    const P = this.players.get(pid), full = this.bonusOf(P).repairMana || 0, out = { mana: 0, gold: 0 }; let left = full && !P.hero.dead ? P.hero.mana : 0;
    for (const t of this.repairList(pid)) {
      const miss = this.manaRepairCost(t) * full, m = full ? Math.min(miss, left) : 0; if (m >= 0.5) { out.mana += m; left -= m; }
      const share = full && m >= 0.5 ? 1 - m / miss : 1; if (share > 0.001) out.gold += Math.ceil(this.repairCost(t) * share);
    }
    out.mana = Math.ceil(out.mana); return out;
  },
};
