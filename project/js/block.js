// v43: blocking. The button that showed the automatic attack is held to block (key F, the right mouse button, or the right stick of a controller).
//   Learned with one point in the tree's Block branch. A shield, one weapon, two weapons or a two-handed weapon (held sideways): each takes its own share of a hit.
//   The first moment is a perfect block: nothing gets through. With two weapons it can be answered with a wave when the button is let go (Counterstrike).
// Numbers: data/game.json "hero" > "block". Tree stats (all "add"): canBlock, blockTime, blockArc, blockFlat, blockMana, blockStep, blockPerfect, blockStun, counterStrike, counterArc.
import { $x } from './lang.js';
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const turn = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** What a hero would block with: 'shield' | 'two' (a two-handed weapon) | 'dual' (a weapon in each hand) | 'one' | null. eq: { slot: item id }. */
export function blockKind(data, eq) {
  const main = data.items[(eq || {}).mainHand], off = data.items[(eq || {}).offHand];
  if (off && off.kind === 'shield') return 'shield';
  if (main && main.twoHanded) return 'two';
  if (main && off && off.slot === 'mainHand') return 'dual';
  return main || (off && off.attack) ? 'one' : null;
}

export const blockMethods = {
  blockRules() { return (this.G.hero || {}).block || {}; },
  /** The numbers of this hero's block. */
  blockNumbers(P, kind) {
    const B = this.blockRules(), st = P.stats || {};
    return {
      kind, time: (B.time || 2) + (st.blockTime || 0), arc: Math.min(B.maxArc || 300, (B.arc || 120) + (st.blockArc || 0)), less: ((B.less || {})[kind]) || 0.5, flat: st.blockFlat || 0,
      mana: (B.mana === undefined ? 1 : B.mana) + (st.blockMana || 0), slow: Math.max(B.minSlow || 0, (B.slow === undefined ? 0.8 : B.slow) - (st.blockStep || 0)), perfect: (B.perfect || 0.25) + (st.blockPerfect || 0), stun: st.blockStun || 0,
    };
  },
  /** Held: start as soon as it can (one block for each press). Let go, or time up: the block ends. */
  updateBlock(P, held, dt) {
    const h = P.hero;
    if (!held) h.blockUsed = false;
    if (h.block) { this.guardTurn(h, dt); if (!held || this.t >= h.block.until) this.endBlock(P, true); else this.blockBeam(P, dt); return; }
    if (!held || h.blockUsed || this.village || h.cd.block > 0 || h.dashT > 0) return;
    h.blockUsed = true; const kind = blockKind(this.data, P.equip), no = !(P.stats.canBlock > 0) ? $x('Learn Block in the hero tree first') : !kind ? $x('Nothing to block with') : '';
    if (no) { this.emit({ k: 'skillNo', pid: P.pid, x: h.x, z: h.z, text: no }); return; }
    const N = this.blockNumbers(P, kind); h.drawnUntil = 0; h.act = null;
    h.block = { ...N, at: this.t, until: this.t + N.time, won: false }; this.guardTurn(h, 9);
    this.emit({ k: 'block', pid: P.pid, x: h.x, z: h.z, kind, time: N.time, arc: N.arc, slow: N.slow, perfect: N.perfect });
  },
  endBlock(P, answer) {
    const h = P.hero, b = h.block; if (!b) return; h.block = null; h.cd.block = this.blockRules().cooldown || 5; this.emit({ k: 'blockEnd', pid: P.pid });
    if (answer && b.won && b.kind === 'dual' && P.stats.counterStrike > 0 && !h.dead) this.counterStrike(P);
  },
  /** The guard follows the nearest monster. */
  guardTurn(h, dt) {
    let q = null, bd = 14; for (const e of this.enemies.values()) { if (e.def.portal || !e.inside) continue; const d = Math.hypot(e.x - h.x, e.z - h.z) - e.r; if (d < bd) { bd = d; q = e; } }
    if (!q) return; const d = turn(Math.atan2(q.z - h.z, q.x - h.x), h.face), s = 7 * dt; h.face += Math.max(-s, Math.min(s, d));
  },
  /** Does a hit from there come up against the guard? (What bursts right on top of the hero does.) */
  inGuard(h, x, z) { if (!h.block || x === undefined) return false; const dx = x - h.x, dz = z - h.z; return Math.hypot(dx, dz) < 0.35 || Math.abs(turn(Math.atan2(dz, dx), h.face)) <= (h.block.arc / 2) * DEG; },
  /** A hit on the guard. Returns true when nothing is left of it (a perfect block). */
  guardHit(P, amount, x, z) {
    const h = P.hero, b = h.block, perfect = this.t - b.at <= b.perfect;
    if (b.manaAt !== this.t) { b.manaAt = this.t; h.mana = Math.min(this.manaCap(P), h.mana + b.mana); } // (a hit of several damage types is one hit)
    this.blockNova(P); if (perfect && !b.won) { b.won = true; } // v80
    if (perfect && b.stun > 0) { const q = this.nearestEnemy(x, z, 0.4); if (q) this.stunEnemy(q, b.stun); }
    this.emit({ k: 'blocked', pid: P.pid, x: h.x, z: h.z, face: h.face, perfect, ready: b.won && b.kind === 'dual' && P.stats.counterStrike > 0, mana: b.mana });
    return perfect;
  },
  /** Counterstrike: a wave in front of the hero, as hard as a multiple of the basic attack. */
  counterStrike(P) {
    const sk = this.data.skills.counter_strike, own = this.data.skills[P.attack]; if (!sk) return;
    this.heroUse(P, { ...sk, damage: ((own && own.damage) || 12) * (sk.power || 1.5), damageType: (own && own.damageType) || 'physical' }, { x: P.hero.x + Math.cos(P.hero.face) * 3, z: P.hero.z + Math.sin(P.hero.face) * 3 }, true);
  },
  counterWave(P, sk, hit, area, face) {
    const h = P.hero, x = h.x, z = h.z, R = (sk.range || 5) * area, arc = Math.min(sk.maxArc || 240, (sk.arc || 100) + (P.stats.counterArc || 0)), n = 5, T = sk.waveTime || 0.28, done = new Set();
    this.emit({ k: 'counterWave', x, z, face, r: R, arc, time: T, color: sk.color });
    for (let k = 1; k <= n; k++) this.pending.push({ t: this.t + (T * k) / n, fn: () => {
      for (const e of this.enemiesNear(x, z, (R * k) / n + 1)) { const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) - e.r; if (done.has(e.id) || d > (R * k) / n || (d > 0.3 && Math.abs(turn(Math.atan2(dz, dx), face)) > (arc / 2) * DEG)) continue; done.add(e.id); this.damageEnemy(e, hit, x, z); }
    } });
  },
};
