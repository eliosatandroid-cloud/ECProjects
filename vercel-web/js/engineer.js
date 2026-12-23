/* v37: the Engineer's skills (Tower Overdrive, Quick Fix), the hammer skill Slam, and the level-up cards for towers.
 * Mixed into World.prototype (js/world.js). Numbers live in data/skills/*.json, data/skilltree/*.json and data/game.json "levelUp". */

export const engineerMethods = {
  /* ------------------------------------------------------------- level-up cards for towers */

  /** A tower card: its numbers add to what this player's earlier cards gave; his towers follow at once. */
  addTowerCard(P, c) {
    const V = P.towerCards || (P.towerCards = { mult: {}, add: {}, gain: {} });
    for (const part of ['mult', 'add', 'gain']) for (const [k, v] of Object.entries(c[part] || {})) V[part][k] = Math.round(((V[part][k] || 0) + v) * 1e4) / 1e4;
    this.refreshTowerCards(P);
  },

  /** Work out again every tower of this player (after a card; a co-op guest: after news from the host). */
  refreshTowerCards(P) {
    for (const t of this.towers.values()) {
      if (t.owner !== P.pid || t.summoned) continue; // (Power of Earth walls keep their own health)
      t.cards = P.towerCards || null; this.recalcTower(t, false);
    }
    this.wallsChanged = true;
  },

  /* ------------------------------------------------------------- Tower Overdrive */

  /** The Engineer raises his hammer; a moment later a nova runs outwards and every tower it reaches works beyond its limits. */
  overdrive(P, sk, area) {
    const h = P.hero, mod = (k) => this.skillMod(P, sk, k), O = sk.overdrive, pw = 1 + mod('power');
    const r = sk.radius * area, dur = sk.duration * (1 + mod('duration')), guard = (O.guard || 3) * (1 + mod('duration')) * (1 + mod('guard'));
    h.act.dur = Math.max(h.act.dur, 0.75); h.act.slow = 0.9; // (he stands wide and still)
    this.pending.push({ t: this.t + (sk.delay || 0.35), fn: () => {
      if (h.dead) return;
      const x = h.x, z = h.z, ids = [];
      for (const t of this.towers.values()) {
        if (Math.hypot(t.x - x, t.z - z) > r + 0.6) continue;
        const n = { until: this.t + dur, guardUntil: this.t + guard, dmg: O.damage * pw + mod('volt'), rate: O.rate * pw + mod('gears'), turn: O.turn * pw + mod('gears') * 1.5,
          armour: O.armour * pw + mod('plate'), resist: O.resist * pw + mod('ward'), crit: mod('crit'), mend: mod('mend'), chain: mod('chain'), left: O.chainMax || 6 };
        const o = t.od && t.od.until > this.t ? t.od : null;
        if (o) for (const k of Object.keys(n)) if (k !== 'left') n[k] = Math.max(n[k], o[k]); // two Engineers: the better of each
        t.od = n; ids.push(t.id);
      }
      this.emit({ k: 'overdrive', pid: P.pid, x, z, r, color: sk.color, ids, dur, guard });
      this.emit({ k: 'buff', pid: P.pid, x, z, name: sk.name, color: sk.color, dur, own: true });
      const jolt = mod('jolt'); // Static Discharge: the nova shocks monsters on its way
      if (jolt > 0) {
        const st = P.stats, hit = { mainShare: 1, dmg: jolt * this.heroDamageMult(P, sk) / (st.attackDamage || 1) * (1 + (st.spellDamage || 0)) * (st.lightningDamage || 1), type: 'lightning', crit: st.critChance || 0, critMul: 1.5 + (st.critDamage || 0), kb: 0.4, src: 'hero', pid: P.pid, skill: sk.id, attack: false, extra: [], ce: null };
        for (const e of [...this.enemiesNear(x, z, r)]) if (Math.hypot(e.x - x, e.z - z) < r + e.r) this.damageEnemy(e, hit, x, z);
      }
    } });
  },

  /** Chain Reaction: a kill keeps the tower's Overdrive going a little longer (within limits). */
  overdriveKill(t) {
    const O = t && t.od; if (!O || !(O.chain > 0) || O.left <= 0 || O.until <= this.t) return;
    const more = Math.min(O.chain, O.left); O.left -= more; O.until += more;
    this.emit({ k: 'overdriveMore', id: t.id, dur: O.until - this.t });
  },

  /* ------------------------------------------------------------- Quick Fix (the Engineer's dodge) */

  /** Dash off and leave a scrap charge behind; where he stops, the towers around are patched up. */
  quickFix(P, sk, mkHit, dashTo) {
    const h = P.hero, mod = (k) => this.skillMod(P, sk, k), x = h.x, z = h.z;
    dashTo(sk.distance * (1 + mod('distance')), sk.duration);
    this.emit({ k: 'dash', pid: P.pid, x, z, sound: 'dash' });
    const r = sk.radius * (1 + mod('area')), hit = mkHit(sk.damage, sk.kb || 1);
    this.emit({ k: 'mark', x, z, r, color: sk.color, dur: sk.fuse + 0.1 });
    this.pending.push({ t: this.t + sk.fuse, fn: () => {
      this.emit({ k: 'boom', x, z, r, color: sk.color });
      for (const e of [...this.enemiesNear(x, z, r)]) if (Math.hypot(e.x - x, e.z - z) < r + e.r) this.damageEnemy(e, hit, x, z);
    } });
    h.dashEnd = () => {
      const R = sk.fixRadius * (1 + mod('reach')), share = sk.fix + mod('fix'), jury = mod('jury'); let any = false;
      for (const t of this.towers.values()) {
        if (Math.hypot(t.x - h.x, t.z - h.z) > R + 0.6) continue;
        if (jury > 0) { t.jury = { until: this.t + (sk.juryTime || 4), rate: jury }; any = true; this.emit({ k: 'juryRig', id: t.id, dur: sk.juryTime || 4 }); }
        if (t.hp >= t.maxHp - 0.5) continue;
        const v = Math.min(t.maxHp - t.hp, t.maxHp * share); t.hp += v; any = true;
        this.emit({ k: 'healT', id: t.id, x: t.x, z: t.z, v: Math.round(v) });
      }
      if (any) this.emit({ k: 'heal', x: h.x, z: h.z, r: R, sound: 'heal' });
    };
  },

  /* ------------------------------------------------------------- Slam (any hammer) */

  /** The hammer comes down; a shockwave runs forward through the ground and strikes what it passes, once each. */
  slamWave(P, sk, hit, area, face) {
    const mod = (k) => this.skillMod(P, sk, k), len = sk.range * area, w0 = sk.width * (0.6 + 0.4 * area), w1 = sk.widthEnd * area, dur = sk.waveTime || 0.4;
    const epic = mod('epic'), fault = mod('fault'), waves = 1 + this.rollCount(mod('echo')), fork = this.rollCount(mod('fork')) > 0;
    let struck = 0;
    const run = (x, z, dir, share, first) => {
      const c = Math.cos(dir), s = Math.sin(dir), seen = new Set(), n = Math.max(4, Math.round(len / 0.9)), h2 = { ...hit, dmg: hit.dmg * share };
      this.emit({ k: 'slamWave', pid: P.pid, x, z, face: dir, len, w0, w1, dur, color: sk.color, first });
      for (let i = 0; i < n; i++) this.pending.push({ t: this.t + (i / n) * dur, fn: () => {
        const far = ((i + 1) / n) * len, near = (i / n) * len - 0.4;
        for (const e of [...this.enemiesNear(x + c * (near + far) / 2, z + s * (near + far) / 2, len / n + w1)]) {
          if (seen.has(e.id)) continue;
          const dx = e.x - x, dz = e.z - z, along = dx * c + dz * s, off = Math.abs(dz * c - dx * s);
          if (along < near - e.r || along > far + e.r || off > (w0 + (w1 - w0) * Math.max(0, along) / len) / 2 + e.r) continue;
          seen.add(e.id); struck++;
          const close = Math.max(0, 1 - Math.hypot(dx, dz) / (sk.epicentre || 2.2)); // Epicentre: the closer to the hammer, the harder
          this.damageEnemy(e, epic > 0 && close > 0 ? { ...h2, dmg: h2.dmg * (1 + epic * (0.5 + 0.5 * close)) } : h2, x - c, z - s);
          if (sk.stun && this.enemies.has(e.id)) this.stunEnemy(e, sk.stun * (1 + mod('stun')));
          const back = mod('reso'); // Resonance: every monster struck brings the next Slam nearer
          if (back > 0 && P.hero.cd[sk.id] > 0 && struck <= (sk.resoMax || 12)) P.hero.cd[sk.id] = Math.max(0.3, P.hero.cd[sk.id] - back);
        }
      } });
      if (fault > 0) this.pending.push({ t: this.t + dur * 0.8, fn: () => { // Fault Line: the split ground keeps shaking
        const m = Math.max(2, Math.round(len / 2.2)), fd = (sk.faultTime || 3);
        for (let i = 0; i < m; i++) { const d = ((i + 0.5) / m) * len, w = (w0 + (w1 - w0) * d / len) / 2; this.grounds.push({ x: x + c * d, z: z + s * d, r: Math.max(0.9, w), t: 0, dur: fd, dps: hit.dmg * fault, type: 'seismic', kind: 'quake', slow: 0.3, tick: 0, src: 'hero', pid: P.pid, crit: 0, critMul: 1.5, ce: null }); }
      } });
    };
    const h = P.hero, blow = (share, first) => {
      if (h.dead) return;
      const x = h.x + Math.cos(face) * (sk.ahead || 0.8), z = h.z + Math.sin(face) * (sk.ahead || 0.8);
      run(x, z, face, share, first);
      if (fork) for (const o of [-1, 1]) run(x, z, face + o * 0.55, share * 0.6, false); // Split Earth
    };
    for (let i = 0; i < waves; i++) this.pending.push({ t: this.t + (sk.delay || 0.22) + i * 0.4, fn: () => blow(i ? 0.6 : 1, i === 0) }); // Aftershock: more waves, 60% as strong
  },
};
