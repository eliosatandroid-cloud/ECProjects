/* v60: the BattleWitch, a hired melee caster. She spends her spells (two uses each), then stands behind her shield while they come back.
 * Mixed into World.prototype (js/world.js). Numbers live in data/mercenaries/battlewitch.json, data/skills/witch_*.json and data/merctree/
 * (written by tools/gen_battlewitch_class.py); the pictures are in js/witchfx.js. */
import { factor } from './profile.js';
import { typeDamageStat } from './dmg.js';

const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export const witchMethods = {
  /** Called when a mercenary joins (spawnMerc): does it have a stance ("guard") among its skills? Then this is how it fights. */
  witchInit(m) {
    const g = m.skills.find((s) => s.kind === 'guard'); if (!g) return;
    const st = m.mst || {}, sp = g.spec, uses = (s) => (s.sk.charges || 0) + Math.floor(st[`skill_${s.sk.id}_uses`] || 0);
    const casts = m.skills.filter((s) => s.kind === 'cast');
    for (const s of casts) { s.cd = 0; s.max = s.sk.charges ? uses(s) : 0; s.left = s.max; }
    m.witch = {
      guard: g, spells: casts.filter((s) => s.max), opener: casts.find((s) => s.sk.opener) || null,
      dur: (sp.duration || 5) + (st[`mskill_${g.key}_duration`] || 0), cut: Math.min(sp.maxReduce || 0.9, (sp.reduce || 0.6) + (st[`mskill_${g.key}_reduce`] || 0)), heal: (sp.heal || 2) + (st[`mskill_${g.key}_heal`] || 0),
      until: 0, next: 0, still: 0, last: this.t, armed: true, rest: 0, channel: null,
    };
  },
  /** Is she behind her shields now? */
  witchGuards(m) { return !!m.witch && m.witch.until > this.t; },

  /** Every spell is ready again. */
  witchRefill(m, how) {
    const W = m.witch; for (const s of W.spells) s.left = s.max; if (W.opener) W.opener.cd = 0; W.last = this.t;
    this.emit({ k: 'mercFx', id: m.id, pid: m.owner, s: 'witch_ready', x: m.x, z: m.z, how });
  },
  /** The stance: her shield before her, crimson shields all round. */
  witchGuard(m, P) {
    const W = m.witch; W.until = this.t + W.dur; W.channel = null; W.still = 0; W.last = this.t; 
    this.emit({ k: 'mercFx', id: m.id, pid: m.owner, s: 'crimson_guard', emp: W.guard.empowered ? 1 : 0, x: m.x, z: m.z, dur: W.dur });
    if (W.guard.empowered && P) { const sk = this.data.skills[W.guard.spec.burst || 'witch_burst']; if (sk) this.heroUse(this.mercProxy(m, P), sk, { x: m.x + Math.cos(m.face), z: m.z + Math.sin(m.face) }, true); } // Crimson Bastion: a wave of light first
  },
  /** A blow lands on her: what is left of it, and what she gains (js/world.js, damageMinion). */
  witchBlock(m, d) {
    const W = m.witch; W.last = this.t; if (!this.witchGuards(m)) return d;
    W.back = (W.back || 0) + W.heal; this.emit({ k: 'mercFx', id: m.id, pid: m.owner, s: 'witch_block', x: m.x, z: m.z, v: Math.round(W.heal) }); return d * (1 - W.cut);
  },
  /** ... and the health comes to her after the blow. */
  witchHeal(m) { const W = m.witch; if (W && W.back && m.hp > 0) m.hp = Math.min(m.maxHp, m.hp + W.back); if (W) W.back = 0; },
  /** Fainted or back on her feet. */
  witchReset(m) { const W = m.witch; if (!W) return; W.until = 0; W.channel = null; W.still = 0; W.armed = true; W.back = 0; for (const s of W.spells) s.left = s.max; if (W.opener) W.opener.cd = 0; },

  /** Which spell now? The ribbon first, then whichever has the most uses left and reaches the monster. */
  witchPick(m, tg) {
    const W = m.witch, d = Math.hypot(tg.x - m.x, tg.z - m.z) - tg.r, st = m.mst || {}, left = W.spells.filter((s) => s.left > 0);
    const reach = (s) => (s.sk.useRange || s.sk.range || 3) * (1 + (st[`skill_${s.sk.id}_area`] || 0)), ok = (s) => d <= reach(s) && (!this.heights || s.sk.high || this.sameLevel(m.x, m.z, tg.x, tg.z));
    if (!left.length) return null;
    if (W.opener && W.opener.cd <= 0) return ok(W.opener) ? W.opener : null; // (she always starts with it)
    const can = left.filter(ok); if (!can.length) return null; const most = Math.max(...can.map((s) => s.left)), best = can.filter((s) => s.left === most); return best[Math.floor(Math.random() * best.length)];
  },

  /** Each step: the stance, the flames that go on, and the next spell (instead of World.mercSkills). */
  witchSkills(m, P, tg, dt) {
    const W = m.witch, t = this.t, f = m.hp / m.maxHp; if (W.opener) W.opener.cd -= dt;
    if (W.until) {
      if (t < W.until) return;
      W.until = 0; W.next = t + 0.3; W.rest = t + 3; this.witchRefill(m, 'guard');
      return;
    }
    if (f >= 0.5) W.armed = true; else if (W.armed && t >= W.rest) { W.armed = false; this.witchGuard(m, P); return; } // she dropped below half
    if (W.channel) { const C = W.channel; if (t >= C.next) { C.next += C.tick; C.fn(); } if (t >= C.until) W.channel = null; W.last = t; return; }
    if (t < W.next) return;
        if (t - W.last > (W.guard.spec.idle || 10) && (W.spells.some((s) => s.left < s.max) || (W.opener && W.opener.cd > 0))) this.witchRefill(m, 'idle'); // a quiet while: she is ready again
    if (!tg) return;
    if (!W.spells.some((s) => s.left > 0)) { if (Math.hypot(tg.x - m.x, tg.z - m.z) < 12) this.witchGuard(m, P); return; }
    const s = this.witchPick(m, tg); if (!s) return;
    const px = this.mercProxy(m, P); m.witchCast = s; this.heroUse(px, s.sk, { x: tg.x, z: tg.z }, true); m.face = px.hero.face; m.act = 0.35;
    if (s === W.opener) s.cd = s.sk.cooldown * factor((m.mst || {})[`skill_${s.sk.id}_cooldown`] || 0); else s.left--;
    const busy = s.sk.witch === 'flame' ? W.channel.until - t : s.sk.busy || 0.7; W.still = t + busy; W.next = t + busy + 0.25; W.last = t;
  },

  /** Where she goes when she isn't running at a monster: slowly backwards in the stance, nowhere while a spell holds her. True = done for this step. */
  witchMove(m, h, dh, tg, dt) {
    const W = m.witch, t = this.t; if (t < W.until) {
      const SAFE = W.guard.spec.safe || 7; let vx = 0, vz = 0, near = null, nd = SAFE;
      for (const e of this.enemiesNear(m.x, m.z, SAFE + 2)) { if (!e.inside) continue; const d = Math.max(0.1, Math.hypot(e.x - m.x, e.z - m.z)), g = d - e.r; if (g < SAFE) { vx += ((m.x - e.x) / d) * (SAFE - g); vz += ((m.z - e.z) / d) * (SAFE - g); } if (g < nd) { nd = g; near = e; } }
      if (!h.dead && dh > 6) { const [sx, sz] = this.steer(m, h.x, h.z), l = Math.hypot(sx, sz) || 1, k = (dh - 6) * 3; vx += (sx / l) * k; vz += (sz / l) * k; } // (not away from everybody)
      if (near) m.face += angDiff(Math.atan2(near.z - m.z, near.x - m.x), m.face) * Math.min(1, dt * 6);
      for (const Q of this.players.values()) { // a hero in the way: round him
        const o = Q.hero, dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz), l0 = Math.hypot(vx, vz); if (o.dead || d > 1.5 || l0 < 0.01 || (vx * dx + vz * dz) / (l0 * Math.max(d, 0.01)) < 0.35) continue;
        const q = vx * dz - vz * dx > 0 ? -1 : 1, c = Math.cos(1.25 * q), s = Math.sin(1.25 * q), x = vx * c - vz * s; vz = vx * s + vz * c; vx = x;
      }
      const l = Math.hypot(vx, vz); m.moving = 0; if (l > 0.2) { const sp = m.speed * (m.spMul || 1) * (W.guard.spec.pace || 0.38) * dt; this.moveCircle(m, (vx / l) * sp, (vz / l) * sp, false); m.moving = 1; }
      return true;
    }
    if (t < W.still) { m.moving = 0; if (W.channel && tg) m.face += angDiff(Math.atan2(tg.z - m.z, tg.x - m.x), m.face) * Math.min(1, dt * 5); return true; }
    return false;
  },

  /* ------------------------------------------------------------- the spells (heroUse, type "witch") */
  witchSpell(P, sk, hit, area, face) {
    const m = this.minions.get(P.mercId); if (!m) return; const W = m.witch || {}, mod = (k) => this.skillMod(P, sk, k), st = P.stats, there = () => this.minions.get(m.id) === m && !m.down, c = Math.cos(face), s = Math.sin(face);
    const fx = (e) => this.emit({ k: 'mercFx', id: m.id, pid: m.owner, x: m.x, z: m.z, face, emp: m.witchCast && m.witchCast.empowered ? 1 : 0, ...e });
    const as = (type, share) => ({ ...hit, type, mainShare: 1, extra: hit.extra.filter((q) => q.type !== type), dmg: hit.dmg * share * (st[typeDamageStat(type)] || 1) / (st[typeDamageStat(hit.type)] || 1) });
    switch (sk.witch) {
      case 'flame': { // fire and arcane light from her right hand, for as long as she holds it
        const dur = sk.duration * (1 + mod('duration')), r = sk.range * area; fx({ s: 'witch_flame', r, arc: sk.arc, dur });
        W.channel = { until: this.t + dur, next: this.t + 0.18, tick: sk.tick || 0.2, fn: () => { for (const e of this.inArc(m, m.face, r, sk.arc)) this.damageEnemy(e, hit, m.x, m.z, { noFx: true }); } }; break;
      }
      case 'ice': { // spikes break out of the ground, one row after the other
        const r = sk.range * area; fx({ s: 'witch_ice', r, arc: sk.arc, dur: sk.delay }); const x = m.x, z = m.z, frz = sk.freeze ? sk.freeze.chance + mod('freezeChance') : 0;
        for (const e of this.inArc(m, face, r, sk.arc)) this.pending.push({ t: this.t + (sk.delay || 0.3) + Math.hypot(e.x - x, e.z - z) * 0.05, fn: () => { if (!this.enemies.has(e.id)) return; this.damageEnemy(e, hit, x, z); if (!this.enemies.has(e.id)) return; if (sk.slow) this.slowEnemy(e, sk.slow.amount, sk.slow.duration * (1 + mod('chill'))); if (frz > 0 && Math.random() < frz) this.freezeEnemy(e, sk.freeze.duration); } }); break;
      }
      case 'storm': { // one bolt for each of a few monsters
        const n = sk.count + this.rollCount(mod('count')), r = sk.range * area, L = [...this.enemiesNear(m.x, m.z, r)].filter((e) => e.inside !== false && Math.hypot(e.x - m.x, e.z - m.z) < r + e.r).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z)); fx({ s: 'witch_storm' }); if (!L.length) break;
        for (let i = 0; i < n; i++) { const e = L[i % L.length], again = Math.floor(i / L.length); if (again > 1) break; this.pending.push({ t: this.t + (sk.delay || 0.35) + i * 0.09, fn: () => { if (!this.enemies.has(e.id)) return; this.emit({ k: 'mercFx', id: m.id, pid: m.owner, s: 'witch_bolt', x: e.x, z: e.z }); this.damageEnemy(e, again ? { ...hit, dmg: hit.dmg * 0.5 } : hit, m.x, m.z); if (sk.stun && this.enemies.has(e.id)) this.stunEnemy(e, sk.stun); } }); } break; // (more bolts than monsters: some are struck once more, at half strength)
      }
      case 'spear': { // a thrust through everything in a line; then the spear breaks and the ground with it
        const len = sk.range * (0.5 + 0.5 * area), w = sk.width, r = sk.radius * area, d0 = sk.delay || 0.24, d1 = d0 + (sk.fuse || 0.55), dd = len * 0.72; fx({ s: 'witch_spear', r, len, t0: d0, dur: d1 });
        this.pending.push({ t: this.t + d0, fn: () => { if (!there()) return; for (const e of [...this.enemiesNear(m.x + (c * len) / 2, m.z + (s * len) / 2, len / 2 + w)]) { const dx = e.x - m.x, dz = e.z - m.z, along = dx * c + dz * s, off = Math.abs(dz * c - dx * s); if (along < -e.r || along > len + e.r || off > w / 2 + e.r || (this.heights && !this.sameLevel(m.x, m.z, e.x, e.z))) continue; this.damageEnemy(e, hit, m.x, m.z); } } });
        this.pending.push({ t: this.t + d1, fn: () => { if (!there() || this.witchGuards(m)) return; const x = m.x + c * dd, z = m.z + s * dd, h2 = { ...as('seismic', sk.blast || 0.7), kb: 0.9 }; this.emit({ k: 'mercFx', id: m.id, pid: m.owner, s: 'witch_blast', x, z, r, face }); for (const e of [...this.enemiesNear(x, z, r)]) if (Math.hypot(e.x - x, e.z - z) < r + e.r && (!this.heights || this.sameLevel(m.x, m.z, e.x, e.z))) this.damageEnemy(e, h2, x, z); } }); break;
      }
      case 'ribbon': { // red silk goes into a monster and opens its wounds
        const n = (sk.count || 1) + this.rollCount(mod('count')), r = sk.range * area + 1.5, dur = sk.duration * (1 + mod('duration')), key = (e) => Math.hypot(e.x - m.x, e.z - m.z) + (e.woundUntil > this.t + 3 ? 20 : 0) - (e.id === m.tgt ? 3 : 0);
        const L = [...this.enemiesNear(m.x, m.z, r)].filter((e) => e.inside !== false && Math.hypot(e.x - m.x, e.z - m.z) < r + e.r).sort((a, b) => key(a) - key(b)).slice(0, n); fx({ s: 'witch_ribbon', dur, to: L.map((e) => [e.x, e.z, e.id]) });
        for (const e of L) this.pending.push({ t: this.t + (sk.delay || 0.25), fn: () => {
          if (!this.enemies.has(e.id)) return; const on = this.t < e.woundUntil; this.damageEnemy(e, hit, m.x, m.z); if (!this.enemies.has(e.id)) return;
          e.woundAmp = Math.max(on ? e.woundAmp : 0, (sk.wounds || 0.5) + mod('wound')); e.woundUntil = Math.max(e.woundUntil || 0, this.t + dur); if (!on) this.emit({ k: 'status', id: e.id, x: e.x, z: e.z, s: 'wound', dur });
          for (let i = 1; i <= Math.round(dur); i++) this.pending.push({ t: this.t + i, fn: () => { if (!this.enemies.has(e.id)) return; const done = this.damageEnemy(e, { ...hit, dmg: hit.dmg * (sk.bleed || 0.25), kb: 0 }, e.x, e.z, { noFx: true }) || 0; if (sk.drain && done > 0 && there()) m.hp = Math.min(m.maxHp, m.hp + done * sk.drain); } });
        } }); break;
      }
      case 'burst': { const r = sk.range * area; fx({ s: 'witch_burst', r }); for (const e of [...this.enemiesNear(m.x, m.z, r)]) if (Math.hypot(e.x - m.x, e.z - m.z) < r + e.r) this.damageEnemy(e, hit, m.x, m.z); break; }
      default:
    }
  },
};
