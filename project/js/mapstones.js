/* v64: mystic stones. Bosses drop them; before a battle the player may put some in, and they change that one battle, then they are gone.
 * Each stone is an item (data/items/stone_*.json, written by tools/gen_mapstones.py) with "mapStone": what it does, and "most": how many can work at once (left out: no limit).
 * "rest": time between waves, times this. "heroHp": more monster health for every hero in play. "boss": an extra boss (1 stone: every 5th wave, 2: every 3rd, 3: every 2nd, 4: every wave).
 * "bandits": so many more monsters in every wave (0.2 = 20%), all of them bandits (v70). A region's "stoneDrop": { "id", "chance" }: its boss drops this stone instead.
 * "few": monsters in a wave, times this, and "foeHp": more health for each of them (v80; bosses are as always). "storm": lightning strikes now and then, "lightning": how much of it monsters shrug off (v80).
 * "shooters": only monsters that shoot. "shy": monsters leave heroes alone. "noTowers": nothing can be built (v77). "gem": the chance of an extra random gem from every monster. Everything else adds up. */
import { ensureInventory, discardItem, saveProfile } from './profile.js';

const STORM = { rain: 1, slant: [-0.3, 0.06], speed: 21, flash: [9, 20], bright: 0.6 }; // (the weather of the Stone of the Storm; the looks: js/storm.js)
const EVERY = [0, 5, 3, 2, 1]; // extra bosses: how many stones -> every how many waves

/** The stones in this hero's bag: [{ it, base }]. */
export function stonesIn(data, profile) { return ensureInventory(data, profile).bag.map((it) => ({ it, base: data.items[it.base] })).filter((q) => q.base && q.base.mapStone); }
/** What a set of stones does together. ids: item ids, one for each stone. */
export function stoneSum(data, ids) {
  const S = { rest: 1, heroHp: 0, boss: 0, shooters: false, shy: false, noTowers: false, gem: 0, bandits: 0, few: 1, foeHp: 0, storm: 0, lightning: 0 };
  for (const id of ids || []) { const m = (data.items[id] || {}).mapStone; if (!m) continue; if (m.rest) S.rest *= m.rest; S.heroHp += m.heroHp || 0; S.boss += m.boss || 0; S.shooters = S.shooters || !!m.shooters; S.shy = S.shy || !!m.shy; S.noTowers = S.noTowers || !!m.noTowers; S.gem += m.gem || 0; S.bandits += m.bandits || 0; if (m.few) S.few *= m.few; S.foeHp += m.foeHp || 0; S.storm += m.storm || 0; S.lightning += m.lightning || 0; }
  S.every = EVERY[Math.min(4, S.boss)]; return S;
}
/** The stones are used up (picked: their uids in the bag; more than can work at once stay there). Returns what the battle needs: { ids, areas: where the extra bosses may come from }, or null. */
export function useStones(data, profile, picked) {
  const ids = [], n = {}; for (const { it, base } of stonesIn(data, profile)) { if (!(picked || []).includes(it.uid)) continue; n[base.id] = (n[base.id] || 0) + 1; if (n[base.id] > (base.mapStone.most || 1e9)) continue; ids.push(base.id); discardItem(data, profile, it.uid); }
  if (!ids.length) return null; saveProfile(profile);
  return { ids, areas: [...new Set(Object.entries(profile.cleared || {}).filter(([, w]) => w > 0).map(([k]) => k.split(/[~:]/)[0]))].filter((id) => ((data.regions[id] || {}).bosses || []).length) };
}
/** One stone, any of them ("weight" in "mapStone" makes one rarer or more common). */
export function rollStone(data, own) { if (own && data.items[own.id] && Math.random() < own.chance) return own.id; const L = Object.values(data.items).filter((b) => b.mapStone && b.mapStone.weight !== 0); let u = Math.random() * L.reduce((a, b) => a + (b.mapStone.weight || 1), 0); for (const b of L) if ((u -= b.mapStone.weight || 1) <= 0) return b.id; return L.length ? L[0].id : null; }

const shoots = (m) => !!m && (m.attack || {}).type === 'projectile';

/** Methods of the World (js/world.js). */
export const stoneMethods = {
  /** Called once, before the first wave. */
  setStones(o) {
    this.stones = (o && o.ids) || []; this.stoneAreas = (o && o.areas) || []; const S = this.stoneFx = stoneSum(this.data, this.stones); this.breakMult *= S.rest; if (S.storm && !this.region.weather) this.region = { ...this.region, weather: STORM }; if (!S.shooters) return;
    const D = this.data.monsters, R = this.region, L = (R.monsters || []).filter((m) => shoots(D[m.type])), from = (m) => m.minWave || D[m.type].minWave || 0, first = Math.min(...L.map(from));
    if (L.length) this.region = { ...R, monsters: L.map((m) => ({ ...m, minWave: from(m) <= first ? 0.5 : from(m) })) }; // (the first of them come at once)
  },
  /** May this kind of monster come? */
  stoneLets(type) { return !this.stoneFx.shooters || shoots(this.data.monsters[type]); },
  /** Everybody's health: more for every hero in play. */
  stoneHp(q) { return 1 + this.stoneFx.heroHp * this.players.size + (q && q.boss ? 0 : this.stoneFx.foeHp); },
  /** v80, Stone of the Storm: lightning strikes the field. A ring shows where, a moment before; whoever is hit loses a fifth of all their health (bosses a twentieth). Towers and what you defend are spared. */
  updateStoneStorm(dt) {
    this.boltT = (this.boltT ?? 4) - dt; if (this.boltT > 0) return; this.boltT = (4.5 / this.stoneFx.storm) * (0.7 + Math.random() * 0.6); const r = 1.8, u = Math.random(), E = [...this.enemies.values()].filter((e) => e.inside && !e.under && !e.def.portal), H = this.heroes().filter((h) => !h.dead); let x = 0, z = 0;
    const q = u < 0.45 && E.length ? E[Math.floor(Math.random() * E.length)] : u < 0.7 && H.length ? H[Math.floor(Math.random() * H.length)] : null; if (q) { x = q.x + (Math.random() - 0.5) * 2.4; z = q.z + (Math.random() - 0.5) * 2.4; } else for (let k = 0; k < 20; k++) { x = (Math.random() * 2 - 1) * this.half; z = (Math.random() * 2 - 1) * this.half; if (this.outBy(x, z) < -2) break; }
    this.emit({ k: 'tele', id: 0, x, z, r, dur: 1, color: '#cfe6ff' });
    this.pending.push({ t: this.t + 1, fn: () => {
      if (this.over) return; this.emit({ k: 'stoneBolt', x, z, r }); const on = (o) => Math.hypot(o.x - x, o.z - z) < r + (o.r || 0.4);
      for (const P of this.players.values()) { const h = P.hero; if (h.dead || h.invuln > 0 || h.dashT > 0 || !on(h) || this.immuneTo(P, 'lightning')) continue; const d = this.drinkLightning(P, h.maxHp * 0.2); if (!(d > 0)) continue; h.hp -= d; h.lastHurt = this.t; this.emit({ k: 'hurt', pid: P.pid, x: h.x, z: h.z, d: Math.round(d), type: 'lightning' }); if (h.hp <= 0) { h.hp = 0.01; this.damageHero(P, 1e6, 'lightning'); } }
      for (const e of [...this.enemiesNear(x, z, r)]) if (!e.def.portal && !e.under && on(e)) this.dealDot(e, e.maxHp * (e.boss || (e.def.part && !e.armOf) ? 0.05 : 0.2), 'lightning', 0); for (const m of [...this.minions.values()]) if (!m.down && !m.decoy && on(m)) this.damageMinion(m, m.maxHp * 0.2, 'lightning');
    } });
  },
  /** The extra boss of this wave, if one is due: out of an area that the player has cleared. */
  stoneBoss(w) {
    const n = this.stoneFx.every; if (!n || w % n) return null; const A = this.stoneAreas.length ? this.stoneAreas : [this.region.id], L = ((this.data.regions[A[Math.floor(Math.random() * A.length)]] || {}).bosses || []).filter((id) => this.data.monsters[id]);
    return L.length ? { type: L[Math.floor(Math.random() * L.length)], boss: true, extra: true } : null;
  },
  /** v70, Outlaw's Stone: so many bandits come with a wave of n monsters. */
  stoneBandits(n, w) {
    const k = this.rollCount(n * this.stoneFx.bandits), D = this.data.monsters, L = (((this.data.regions.bandit_lair || {}).monsters) || []).filter((m) => /^bandit/.test(m.type) && D[m.type] && this.stoneLets(m.type) && (m.minWave || D[m.type].minWave || 0) <= w); if (!k || !L.length) return [];
    const sum = L.reduce((a, m) => a + (m.weight || 1), 0); return Array.from({ length: k }, () => { let u = Math.random() * sum; for (const m of L) if ((u -= m.weight || 1) <= 0) return { type: m.type }; return { type: L[0].type }; });
  },
  /** A monster fell: what the stones add. */
  stoneDrops(e) {
    for (const P of this.players.values()) {
      const n = (e.extra ? 1 : 0) + this.rollCount(this.stoneFx.gem); for (let i = 0; i < n; i++) this.addDrop(this.pickGem(), 1, e.x, e.z, P.pid);
      if (e.boss && !e.extra) { const id = rollStone(this.data, this.region.stoneDrop); if (id) { (P.run.items = P.run.items || []).push(id); this.emit({ k: 'itemDrop', pid: P.pid, item: id, x: e.x, z: e.z }); } }
    }
  },
};
