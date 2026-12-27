// v70: the great moves of the bosses beyond the Mesa, and what their new followers can do. They are skills like those in foes.js ("skills" in a monster's
// file; foes.js asks here for every type it does not know). "damage" is a multiple of the monster's own blow. What they look like: js/foefx.js.
//   burrow     goes under the ground, hunts a hero ("time", "speed") and bursts out below them ("radius"); without "speed" straight to where the target was
//   sweep      a breath that turns from one side to the other ("length", "width" and "arc" in degrees, "time")
//   broadside  a row of blows across the field, one after another ("shots", "gap" metres, "rows", "radius")
//   cage       a ring of lightning that closes round a hero ("radius", "inner", "time", "gap" in degrees: the way out, it turns by "spin")
//   avalanche  a wall of snow over the whole width ("wide", "far", "speed", "lanes": gaps to stand in, "laneWide"); buries heroes, freezes towers
//   puppet     a tower fights for the monsters for a while ("range", "time", "every")
//   board      the ground is a chessboard: first the black squares strike, then the white ones ("squares", "size", "beat")
//   pull       a tongue that draws a hero in ("range", "force")                charge   runs at someone and through ("range", "speed")
//   tentacles  arms of the sea come over the edge of the field and strike along a lane ("lanes", "length", "width", "warn"); they smash ship cannons (v74)
//   triad      three breaths of different kinds ("types", "colors") turn round the monster like the spokes of a wheel ("length", "width" in degrees, "spin" in degrees a second, "time", "warn") (v74)
//   stone      turns to stone once it is hurt: hardly to be harmed, and it mends ("below", "time", "less", "heal")
// "rises": { "share", "after" } in a monster's file: it gets up again once.
const TAU = Math.PI * 2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

export const bossMethods = {
  /** A reason to use it now, or null (as foeWants in foes.js). */
  bossWants(e, S, h, heroD) {
    const hero = () => (h && heroD < (S.range || 12) ? { kind: 'hero', pid: h.pid, x: h.x, z: h.z } : null);
    switch (S.type) {
      case 'burrow': return (heroD > (S.near || 0) && hero()) || (S.towers === false ? null : this.foeAim(e, S.range || 12, 'tower'));
      case 'sweep': return this.foeAim(e, (S.length || 9) * 0.85, S.prefer || 'hero');
      case 'broadside': return this.foeAim(e, S.range || 16, S.prefer || 'hero', 'high');
      case 'cage': case 'tentacles': return hero() || this.foeAim(e, S.range || 18, 'tower');
      case 'triad': return this.foeAim(e, (S.length || 9) * 0.8, 'hero');
      case 'avalanche': return hero() || this.foeAim(e, S.range || 18, 'tower');
      case 'board': return this.foeAim(e, S.range || 14, 'hero', 'high');
      case 'puppet': { let b = null, bv = 0; for (const t of this.towers.values()) { if (dist(t, e) > (S.range || 12) || !t.S || !t.S.damage || t.pure > this.t || (t.puppet && t.puppet.until > this.t)) continue; const v = t.S.damage * (t.S.rate || 1); if (v > bv) { bv = v; b = t; } } return b && { kind: 'tower', id: b.id, x: b.x, z: b.z }; }
      case 'pull': return h && heroD > 3 && heroD < (S.range || 8) && !(this.t < (h.rootUntil || 0)) && this.shotClear(e.x, e.z, h.x, h.z, 0.4) ? hero() : null;
      case 'charge': { const q = this.foeAim(e, S.range || 9, S.prefer || 'hero', 'straight'); return q && dist(q, e) > 3 && this.lineClear(e.x, e.z, q.x, q.z, 0.3) ? q : null; }
      case 'stone': return !e.stoned && e.hp < e.maxHp * (S.below || 0.5) ? {} : null;
      default: return null;
    }
  },

  bossCast(e, S, at) {
    const ty = S.damageType || e.atkType || (e.def.attack || {}).damageType || 'physical', col = S.color || '#ffd0a0', dmg = this.foeDamage(e, S), say = (k, o) => this.emit({ k, id: e.id, x: e.x, z: e.z, color: col, ...o });
    switch (S.type) {
      case 'burrow': e.big = { S, t: 0, T: S.time || 1.4, tg: at, dmg, ty }; e.under = true; e.kx = e.kz = 0; say('foeDive', { dur: e.big.T, r: S.radius || 2 }); break;
      case 'sweep': {
        const arc = ((S.arc || 120) * Math.PI) / 180, a = Math.atan2(at.z - e.z, at.x - e.x), dir = Math.random() < 0.5 ? 1 : -1;
        e.big = { S, t: 0, T: S.time || 3, a0: a - (dir * arc) / 2, a1: a + (dir * arc) / 2, tick: 0, dmg, ty }; say('foeSweep', { a0: e.big.a0, a1: e.big.a1, dur: e.big.T, len: S.length || 9, wide: S.width || 20 }); break;
      }
      case 'broadside': {
        const n = S.shots || 7, gap = S.gap || 3, rows = S.rows || 1, flank = Math.random() < 0.5 ? 1 : -1, a = S.straight ? Math.atan2(at.z - e.z, at.x - e.x) : Math.random() * TAU, c = Math.cos(a), s = Math.sin(a), r = S.radius || 2, warn = S.warn || 1.1; say('foeShip', { x: at.x, z: at.z, a, len: n * gap, dur: warn + n * 0.24 * rows });
        for (let q = 0; q < rows; q++) for (let k = 0; k < n; k++) {
          const u = (k - (n - 1) / 2) * gap, v = q * flank * (r * 2 + 1.2), x = at.x + c * u - s * v, z = at.z + s * u + c * v, t = this.t + (k + q * n * 0.5) * 0.24; if (this.outBy(x, z) > 1) continue;
          this.pending.push({ t, fn: () => this.emit({ k: 'tele', id: 0, x, z, r, dur: warn, color: col }) }, { t: t + warn - 0.3, fn: () => this.emit({ k: 'foeBall', x, z, r, color: col, model: S.model || 'proj_bomb' }) }, { t: t + warn, fn: () => this.foeBlast(x, z, r, dmg, ty, e) });
        } break;
      }
      case 'cage': { const P = this.players.get(at.pid), h = P && P.hero; if (!h || h.dead) break; const o = { kind: 'cage', x: h.x, z: h.z, t: 0, dur: S.time || 3.2, r0: S.radius || 6, r1: S.inner || 1.6, a: Math.random() * TAU, gap: ((S.gap || 60) * Math.PI) / 180, spin: ((S.spin || 40) * Math.PI) / 180 * (Math.random() < 0.5 ? 1 : -1), dmg, ty, by: e, hit: new Map() }; this.bigFx.push(o); say('foeCage', { x: o.x, z: o.z, dur: o.dur, r0: o.r0, r1: o.r1, a: o.a, gap: o.gap, spin: o.spin }); break; }
      case 'avalanche': {
        const a = Math.atan2(at.z - e.z, at.x - e.x), wide = S.wide || 30, far = S.far || 30, m = S.lanes || 2, lw = S.laneWide || 4.4, L = []; for (let k = 0; k < m; k++) L.push(((k + 0.2 + Math.random() * 0.6) / m - 0.5) * wide * 0.8);
        const o = { kind: 'slide', x: e.x - Math.cos(a) * 3, z: e.z - Math.sin(a) * 3, a, wide, far, v: S.speed || 9, t: -(S.warn || 1.5), lanes: L, lw, dmg, ty, by: e, S, hit: new Set() }; this.bigFx.push(o); say('foeSlide', { x: o.x, z: o.z, a, wide, far, v: o.v, wait: -o.t, lanes: L, lw }); break;
      }
      case 'tentacles': {
        const n = S.lanes || 3, len = S.length || 13, wd = S.width || 2.4, warn = S.warn || 1.3, H = this.heroes().filter((h) => !h.dead);
        for (let i = 0; i < n; i++) {
          const tg = i === 0 || !H.length ? at : i === 1 ? H[Math.floor(Math.random() * H.length)] : { x: at.x + (Math.random() - 0.5) * 16, z: at.z + (Math.random() - 0.5) * 10 }, tx = tg.x, tz = tg.z; let E = null, bd = 1e9;
          for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU, r = this.rimHit(a), x = Math.cos(a) * r, z = Math.sin(a) * r, d = Math.hypot(x - tx, z - tz) * (1 + (i ? Math.random() * 0.5 : 0)); if (d < bd) { bd = d; E = [x, z]; } } // (out of the sea at the nearest edge)
          const a = Math.atan2(tz - E[1], tx - E[0]), c = Math.cos(a), s = Math.sin(a), wait = i * (S.gap || 0.45), m = Math.max(2, Math.round(len / wd)); this.pending.push({ t: this.t + wait, fn: () => { this.emit({ k: 'foeTentacle', x: E[0], z: E[1], a, len, dur: warn, color: col }); for (let k = 0; k < m; k++) this.emit({ k: 'tele', id: 0, x: E[0] + c * (k + 0.6) * wd, z: E[1] + s * (k + 0.6) * wd, r: wd * 0.55, dur: warn, color: col, quiet: k ? 1 : 0 }); } });
          this.pending.push({ t: this.t + wait + warn, fn: () => {
            if (this.over) return; const on = (q, r) => { const u = (q.x - E[0]) * c + (q.z - E[1]) * s, v = Math.abs((q.z - E[1]) * c - (q.x - E[0]) * s); return u > -1.5 && u < len + r && v < wd * 0.55 + r; };
            for (const P of this.players.values()) if (!P.hero.dead && on(P.hero, P.hero.r)) this.damageHero(P, dmg, ty, P.hero.x, P.hero.z, e);
            for (const t of [...this.towers.values()]) if (on(t, 0.6)) this.damageTower(t, dmg * (S.towers || 0.7), ty, e, true);
            for (const q of [...this.minions.values()]) if (!q.down && on(q, q.r)) this.damageMinion(q, dmg, ty); for (const q of this.caverns) if (on(q, q.half * 0.7)) this.damageCavern(dmg * 0.5, q);
            for (const q of this.cannons) if (on(q, 0.9)) this.hitCannon(q, e);
          } });
        } break;
      }
      case 'triad': e.big = { S, t: 0, T: (S.time || 4.5) + (S.warn || 1), a0: Math.atan2(at.z - e.z, at.x - e.x) + Math.PI / 3, dir: Math.random() < 0.5 ? 1 : -1, tick: 0, dmg, ty }; say('foeTriad', { a: e.big.a0, dir: e.big.dir, dur: e.big.T, wait: S.warn || 1, spin: ((S.spin || 42) * Math.PI) / 180, len: S.length || 9, wide: S.width || 26, cs: S.colors || ['#ff7a2a', '#8ae0ff', '#ffe24a'] }); break;
      case 'puppet': { const t = this.towers.get(at.id); if (!t) break; const T = S.time || 6; t.puppet = { until: this.t + T, by: e.id }; t.jam = { until: this.t + T, amt: 0.98 }; this.bigFx.push({ kind: 'puppet', t: 0, dur: T, tower: t.id, next: 0.5, S, dmg, ty, by: e, col }); say('foeStrings', { tower: t.id, dur: T }); break; }
      case 'board': {
        const n = S.squares || 7, z = S.size || 2.6, beat = S.beat || 1.3, x0 = at.x - (n * z) / 2, z0 = at.z - (n * z) / 2; say('foeBoard', { x: at.x, z: at.z, n, size: z, beat });
        for (const odd of [0, 1]) this.pending.push({ t: this.t + beat * (odd + 1), fn: () => {
          if (this.over) return; const on = (q) => { const i = Math.floor((q.x - x0) / z), j = Math.floor((q.z - z0) / z); return i >= 0 && j >= 0 && i < n && j < n && ((i + j) & 1) === odd; };
          for (const P of this.players.values()) if (!P.hero.dead && on(P.hero)) this.damageHero(P, dmg, ty, P.hero.x, P.hero.z, e);
          for (const t of [...this.towers.values()]) if (on(t)) this.damageTower(t, dmg * (S.towers || 0.5), ty, e, true);
          for (const m of [...this.minions.values()]) if (!m.down && on(m)) this.damageMinion(m, dmg, ty);
        } }); break;
      }
      case 'pull': {
        const P = this.players.get(at.pid), h = P && P.hero; if (!h || h.dead || h.invuln > 0 || h.dashT > 0 || dist(h, e) > (S.range || 8) + 1.5) break; say('foeTongue', { pid: P.pid, dur: 0.45 });
        const held = !this.swaying(h) && !(h.pure > this.t); this.damageHero(P, dmg, ty, e.x, e.z, e); if (!held) break; h.rootUntil = Math.max(h.rootUntil || 0, this.t + 0.4);
        for (let k = 0; k < 9; k++) this.pending.push({ t: this.t + k * 0.045, fn: () => { const d = dist(h, e); if (h.dead || h.dashT > 0 || e.hp <= 0 || d < e.r + 1.1) return; const v = Math.min((S.force || 5) / 9, d - e.r - 1); this.moveCircle(h, ((e.x - h.x) / d) * v, ((e.z - h.z) / d) * v, false); } }); break;
      }
      case 'charge': { const a = Math.atan2(at.z - e.z, at.x - e.x), len = Math.min(S.range || 9, dist(at, e)) + 2; e.big = { S, t: 0, T: len / (S.speed || 13), a, hit: new Set(), dmg, ty }; say('foeCharge', { a, len, dur: e.big.T }); break; }
      case 'stone': e.stoned = true; e.big = { S, t: 0, T: S.time || 3 }; e.wardUntil = this.t + e.big.T; e.wardAmt = S.less || 0.85; say('foeStone', { time: e.big.T }); break;
      default: break;
    }
  },

  /** A move that keeps the monster busy. True: it does nothing else this tick. */
  updateBig(e, dt) {
    const B = e.big, S = B.S; B.t += dt; e.moving = 0; const end = B.t >= B.T;
    if (S.type === 'burrow') {
      const q = B.tg.kind ? this.targetPos(B.tg) : null, lock = B.T - (S.warn || 0.7);
      if (B.t < lock) {
        const tx = q ? q.x : B.tg.x, tz = q ? q.z : B.tg.z, d = Math.hypot(tx - e.x, tz - e.z), v = Math.min(d, (S.speed || (S.range || 9) / Math.max(0.3, lock)) * dt); if (d > 0.05) { e.face = Math.atan2(tz - e.z, tx - e.x); e.x += ((tx - e.x) / d) * v; e.z += ((tz - e.z) / d) * v; }
      } else if (!B.set) { B.set = true; const [x, z] = this.openSpot(e.x, e.z); e.x = x; e.z = z; this.emit({ k: 'tele', id: 0, x, z, r: S.radius || 2, dur: B.T - B.t, color: S.color || '#ffd0a0' }); }
      if (end) { e.under = false; e.big = null; e.cd = Math.max(e.cd, 0.6); this.collide(e, true); this.emit({ k: 'foeErupt', id: e.id, x: e.x, z: e.z, r: S.radius || 2, color: S.color || '#ffd0a0' }); this.foeBlast(e.x, e.z, S.radius || 2, B.dmg, B.ty, e, true); }
      return true;
    }
    if (S.type === 'sweep') {
      const k = Math.min(1, B.t / B.T), a = B.a0 + (B.a1 - B.a0) * k, len = S.length || 9, half = ((S.width || 20) * Math.PI) / 360; e.face = a; B.tick -= dt;
      if (B.tick <= 0) {
        B.tick = 0.2; const on = (q, r) => { const d = dist(q, e); return d < len + r && Math.abs(turn(Math.atan2(q.z - e.z, q.x - e.x) - a)) < half + Math.asin(Math.min(1, r / Math.max(r, d))); };
        for (const P of this.players.values()) if (!P.hero.dead && on(P.hero, P.hero.r)) { this.damageHero(P, B.dmg, B.ty, e.x, e.z, e); if (P.hero.hp > 0) this.ailHero(P, B.ty, B.dmg); }
        for (const t of [...this.towers.values()]) if (on(t, 0.9)) this.damageTower(t, B.dmg, B.ty, e, true); for (const m of [...this.minions.values()]) if (!m.down && on(m, m.r)) this.damageMinion(m, B.dmg, B.ty); for (const c of this.caverns) if (on(c, c.half)) this.damageCavern(B.dmg * 0.5, c);
      }
      if (end) e.big = null; return true;
    }
    if (S.type === 'triad') { // v74
      const w = S.warn || 1, T = S.types || ['fire', 'cold', 'lightning'], n = T.length; if (B.t > w) {
        const a = B.a0 + B.dir * ((S.spin || 42) * Math.PI / 180) * (B.t - w), len = S.length || 9, half = ((S.width || 26) * Math.PI) / 360; e.face = a; B.tick -= dt;
        if (B.tick <= 0) {
          B.tick = 0.2; const on = (q, r) => { const d = dist(q, e); if (d > len + r) return -1; const b = Math.atan2(q.z - e.z, q.x - e.x), m = half + Math.asin(Math.min(1, r / Math.max(r, d))) * 0.7; for (let i = 0; i < n; i++) if (Math.abs(turn(b - a - (i * TAU) / n)) < m) return i; return -1; };
          for (const P of this.players.values()) if (!P.hero.dead) { const i = on(P.hero, P.hero.r); if (i >= 0) { this.damageHero(P, B.dmg, T[i], e.x, e.z, e); if (P.hero.hp > 0) this.ailHero(P, T[i], B.dmg); } }
          for (const t of [...this.towers.values()]) { const i = on(t, 0.8); if (i >= 0) this.damageTower(t, B.dmg * (S.towers || 0.8), T[i], e, true); } for (const q of [...this.minions.values()]) if (!q.down) { const i = on(q, q.r); if (i >= 0) this.damageMinion(q, B.dmg, T[i]); } for (const c of this.caverns) if (on(c, c.half * 0.8) >= 0) this.damageCavern(B.dmg * 0.4, c);
        }
      }
      if (end) e.big = null; return true;
    }
    if (S.type === 'charge') {
      const ox = e.x, oz = e.z, v = (S.speed || 13) * dt; e.face = B.a; this.moveCircle(e, Math.cos(B.a) * v, Math.sin(B.a) * v, true); e.moving = S.speed || 13;
      for (const P of this.players.values()) if (!P.hero.dead && !B.hit.has(P.pid) && dist(P.hero, e) < e.r + P.hero.r + 0.5) { B.hit.add(P.pid); this.damageHero(P, B.dmg, B.ty, ox, oz, e); }
      for (const m of [...this.minions.values()]) if (!m.down && !B.hit.has(m.id) && dist(m, e) < e.r + m.r + 0.4) { B.hit.add(m.id); this.damageMinion(m, B.dmg, B.ty); }
      const wall = Math.hypot(e.x - ox, e.z - oz) < v * 0.35; if (wall) for (const t of [...this.towers.values()]) if (dist(t, e) < e.r + 1.7) { this.damageTower(t, B.dmg, B.ty, e); break; }
      if (end || wall) { e.big = null; e.cd = Math.max(e.cd, 0.5); } return true;
    }
    if (S.type === 'stone') { e.hp = Math.min(e.maxHp, e.hp + ((e.maxHp * (S.heal || 0.15)) / B.T) * dt); if (end) e.big = null; return true; }
    e.big = null; return false;
  },

  /** What goes on by itself: cages, avalanches, towers on strings. */
  updateBigFx(dt) {
    const L = this.bigFx; if (!L.length) return; let n = 0;
    for (const o of L) {
      o.t += dt; let keep = o.t < (o.dur || 1e9);
      if (o.kind === 'cage') {
        const k = Math.min(1, o.t / o.dur), R = o.r0 + (o.r1 - o.r0) * k * k, g = o.a + o.spin * o.t;
        for (const P of this.players.values()) { const h = P.hero, d = dist(h, o); if (h.dead || Math.abs(d - R) > 0.55 || o.t < 0.5 || Math.abs(turn(Math.atan2(h.z - o.z, h.x - o.x) - g)) < o.gap / 2 || o.hit.get(P.pid) > this.t) continue; o.hit.set(P.pid, this.t + 0.6); this.damageHero(P, o.dmg * 0.6, o.ty, o.x, o.z, o.by); if (h.hp > 0) this.ailHero(P, o.ty, o.dmg); }
        if (!keep) this.foeBlast(o.x, o.z, o.r1 + 1.2, o.dmg, o.ty, o.by);
      } else if (o.kind === 'slide') {
        const c = Math.cos(o.a), s = Math.sin(o.a), at = o.t * o.v, on = (q, r) => { const dx = q.x - o.x, dz = q.z - o.z, u = dx * c + dz * s, v = dz * c - dx * s; return u < at && u > at - 2.4 && Math.abs(v) < o.wide / 2 + r && !o.lanes.some((l) => Math.abs(v - l) < o.lw / 2); }; keep = at < o.far; if (o.t < 0) { L[n++] = o; continue; }
        for (const P of this.players.values()) if (!P.hero.dead && !o.hit.has(P.pid) && on(P.hero, 0)) { const h = P.hero; if (h.dashT > 0 || h.invuln > 0) continue; o.hit.add(P.pid); this.damageHero(P, o.dmg, o.ty, h.x - c, h.z - s, o.by); if (h.hp > 0 && !(h.pure > this.t)) { this.ailHero(P, o.ty, o.dmg); h.rootUntil = this.t + (o.S.bury || 0.9); this.emit({ k: 'foeRoot', pid: P.pid, x: h.x, z: h.z, time: o.S.bury || 0.9, color: '#dff2ff' }); } }
        for (const t of [...this.towers.values()]) if (!o.hit.has(t.id) && on(t, 0.6)) { o.hit.add(t.id); if (!(t.pure > this.t)) { t.jam = { until: this.t + (o.S.freeze || 3), amt: 0.8 }; this.emit({ k: 'foeJam', ids: [t.id], time: o.S.freeze || 3, color: '#cfeaff', x: t.x, z: t.z }); } this.damageTower(t, o.dmg * 0.4, o.ty, o.by, true); }
        for (const m of [...this.minions.values()]) if (!m.down && !o.hit.has(m.id) && on(m, 0)) { o.hit.add(m.id); this.damageMinion(m, o.dmg, o.ty); }
      } else if (o.kind === 'puppet') {
        const t = this.towers.get(o.tower), e = this.enemies.get(o.by.id); if (!t || !e || t.pure > this.t || !(t.puppet && t.puppet.until > this.t)) { if (t) { t.puppet = null; if (t.jam && t.jam.amt === 0.98) t.jam = null; this.emit({ k: 'foeCut', tower: t.id, x: t.x, z: t.z }); } continue; }
        if (o.t >= o.next) {
          o.next += o.S.every || 0.8; let q = null, qd = o.S.reach || 11; for (const P of this.players.values()) { const h = P.hero, d = dist(h, t); if (!h.dead && d < qd) { qd = d; q = h; } } for (const m of this.minions.values()) { const d = dist(m, t); if (!m.down && d < qd) { qd = d; q = m; } } if (!q) for (const u of this.towers.values()) { const d = dist(u, t); if (u !== t && d < qd) { qd = d; q = u; } }
          if (q) { const a = Math.atan2(q.z - t.z, q.x - t.x), sp = o.S.shotSpeed || 12; t.aim = a; this.projs.push({ owner: 'enemy', x: t.x + Math.cos(a) * 1.3, z: t.z + Math.sin(a) * 1.3, y: 1.6, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, left: (o.S.reach || 11) + 2, r: 0.3, dmg: o.dmg, type: o.ty, model: o.S.model || 'proj_hex_orb', color: o.col, size: 0.25, scale: 1, explode: 0, shooter: e.id, from: t.id, id: this.nextId++, t: 0 }); this.emit({ k: 'shot', id: t.id, x: t.x, z: t.z, sound: 'cast' }); }
        }
        if (!keep) { t.puppet = null; this.emit({ k: 'foeCut', tower: t.id, x: t.x, z: t.z }); }
      }
      if (keep) L[n++] = o;
    }
    L.length = n;
  },

  /** The nearest spot a monster can stand on. */
  openSpot(x, z) {
    const ok = (a, b) => { const i = this.tileOf(a), j = this.tileOf(b); return this.inGrid(i, j) && !this.solid(i, j) && this.outBy(a, b) < -0.8 && (!this.flowDirect || this.flowDirect[j * this.N + i] < 1e8); }; if (ok(x, z)) return [x, z];
    for (let r = 1; r < 14; r += 0.8) for (let k = 0; k < 14; k++) { const a = x + Math.cos((k / 14) * TAU) * r, b = z + Math.sin((k / 14) * TAU) * r; if (ok(a, b)) return [a, b]; } return [x, z];
  },

  /** "rises": a fallen one gets up again, once. */
  mayRise(e) {
    const R = e.def.rises; if (!R || e.rose || e.boss || this.clearing) return; const T = R.after || 2.4; this.emit({ k: 'foeGrave', x: e.x, z: e.z, dur: T, color: R.color || '#9be08a' });
    this.pending.push({ t: this.t + T, fn: () => { if (this.over || this.clearing) return; const n = this.nextId; this.spawnEnemy({ type: e.type, gate: e.gate, elite: e.elite, ench: e.ench }); const q = this.enemies.get(n); if (!q) return; q.x = e.x; q.z = e.z; q.inside = true; q.rose = true; q.wave = e.wave; q.gold = q.xp = 0; q.maxHp *= R.share || 0.45; q.hp = q.maxHp; } });
  },
};
