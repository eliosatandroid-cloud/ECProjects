/** Comic smoke and cut-aways (v21, optional): methods added to the scene; they do nothing in the Classic look. */
import { hexToRgb } from './gl/math.js';

const TAU = Math.PI * 2;
const keepIf = (arr, test) => { let n = 0; for (const v of arr) if (test(v)) arr[n++] = v; arr.length = n; };

export const smokeMethods = {
  /* ------------------------------------------------------------ comic smoke */

  /** One puff. o: r0, r1 (size), dur, c0, c1 (colour from, to), hot (0..1 fire heart), vx, vy, vz, from (when holes start, 0..1), delay */
  puff(x, y, z, o) {
    if (!this.r.comic || this.puffs.length >= 380) return;
    if (this.gfx.particles < 1 && Math.random() > this.gfx.particles) return;
    this.puffs.push({ x, y: y + this.gy(x, z), z, vx: 0, vy: 0.5, vz: 0, r0: 0.2, r1: 0.7, dur: 1, c0: [1, 1, 1], hot0: 0, from: 0.3, ...o, c: [1, 1, 1], r: 0.01, eat: 0, hot: 0, t: -(o.delay || 0), seed: Math.random() * 60 });
  },

  /** A cloud: n puffs thrown outwards from a spot. */
  cloud(x, y, z, n, spread, o) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, u = Math.sqrt(Math.random()), k = 0.75 + Math.random() * 0.5, sp = (o.speed || 1) * (0.5 + u);
      this.puff(x + Math.cos(a) * u * spread, y + Math.random() * spread * 0.3, z + Math.sin(a) * u * spread, { ...o, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: (o.vy || 0.5) * k, r0: (o.r0 || 0.2) * k, r1: (o.r1 || 0.7) * k, dur: (o.dur || 1) * k });
    }
  },

  /** Which smoke an event makes. */
  smokeFor(e) {
    const W = [1, 1, 1];
    switch (e.k) {
      case 'die': this.cloud(e.x, 0.5, e.z, e.boss ? 16 : 5, e.boss ? 1.1 : 0.35, { speed: e.boss ? 3 : 1.3, r0: 0.2, r1: e.boss ? 1.1 : 0.5, dur: e.boss ? 1.5 : 0.85, c0: W, c1: [0.86, 0.84, 0.95], from: 0.2 }); break;
      case 'boom': {
        const c = hexToRgb(e.color || '#ffffff'), R = Math.max(1, e.r || 2), fire = c[0] > c[1] * 1.15 && c[0] > c[2] * 1.15, n = e.small ? 5 : Math.min(18, Math.round(6 + R * 3));
        if (fire) this.cloud(e.x, 0.5, e.z, n, R * 0.35, { speed: R * 1.1, vy: 1.3, r0: 0.35, r1: e.small ? 0.55 : 0.45 + R * 0.2, dur: e.small ? 0.7 : 1.25, c0: [1, 0.48, 0.12], c1: [0.42, 0.36, 0.44], hot0: 1, from: 0.35 });
        else this.cloud(e.x, 0.4, e.z, n, R * 0.35, { speed: R * 1.1, vy: 0.8, r0: 0.3, r1: e.small ? 0.5 : 0.4 + R * 0.18, dur: e.small ? 0.7 : 1.1, c0: c.map((v) => v * 0.6 + 0.4), c1: c.map((v) => v * 0.45 + 0.5), from: 0.25 });
        break;
      }
      case 'nova': {
        const c = hexToRgb(e.color || '#bfe8ff'), icy = this.fx.on && c[2] >= c[0], n = icy ? 9 : Math.min(26, Math.round(8 + e.r * 3));
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.random() * 0.2, sp = e.r * 2.6; this.puff(e.x + Math.cos(a) * 0.6, 0.35, e.z + Math.sin(a) * 0.6, { vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 0.5, r0: 0.2, r1: icy ? 0.3 : 0.5 + Math.random() * 0.25, dur: 0.8 + Math.random() * 0.35, c0: W, c1: c.map((v) => v * 0.5 + 0.5), from: 0.25 }); }
        break;
      }
      case 'slam': { const n = Math.min(24, Math.round(8 + e.r * 3)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, sp = e.r * 2.2; this.puff(e.x + Math.cos(a) * 0.5, 0.3, e.z + Math.sin(a) * 0.5, { vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 0.7, r0: 0.25, r1: 0.65, dur: 1 + Math.random() * 0.4, c0: [0.93, 0.86, 0.74], c1: [0.8, 0.74, 0.7], from: 0.25 }); } break; }
      case 'build': case 'towerSold': this.cloud(e.x, 0.3, e.z, 10, 0.9, { speed: 2, r0: 0.25, r1: 0.6, dur: 0.95, c0: [0.98, 0.95, 0.88], c1: [0.86, 0.83, 0.84], from: 0.2 }); break;
      case 'towerDie': this.cloud(e.x, 0.8, e.z, 18, 0.9, { speed: 2.6, vy: 1.4, r0: 0.4, r1: 1, dur: 1.7, c0: [1, 0.6, 0.25], c1: [0.4, 0.37, 0.44], hot0: 0.8, from: 0.35 }); break;
      case 'minionSpawn': case 'minionGone': if (!e.quiet) this.cloud(e.x, 0.4, e.z, 6, 0.4, { speed: 1.2, r0: 0.2, r1: 0.5, dur: 0.8, c0: W, c1: [0.85, 0.88, 1], from: 0.2 }); break;
      default:
    }
  },

  updatePuffs(dt) {
    const w = this.world, L = this.puffs;
    if (!this.r.comic) { L.length = 0; return; }
    if (dt > 0) {
      // a dash leaves a trail, clouds of poison / fire / frost keep boiling, and campfires smoke
      for (const P of w.players.values()) {
        const h = P.hero, lx = h.smX === undefined ? h.x : h.smX, lz = h.smZ === undefined ? h.z : h.smZ, vx = (h.x - lx) / dt, vz = (h.z - lz) / dt; h.smX = h.x; h.smZ = h.z;
        if (!(h.dashT > 0 || h.pdash > 0) || h.dead || (this.spins && this.spins.some((q) => q.pid === P.pid)) || Math.hypot(vx, vz) > 60) continue;
        for (let i = 0; i < 2; i++) this.puff(h.x + (Math.random() - 0.5) * 0.4, 0.3, h.z + (Math.random() - 0.5) * 0.4, { vx: -vx * 0.06, vz: -vz * 0.06, vy: 0.5, r0: 0.22, r1: 0.6 + Math.random() * 0.25, dur: 1 + Math.random() * 0.4, c0: [1, 1, 1], c1: [0.88, 0.9, 1], from: 0.25 });
      }
      for (const g of w.grounds) {
        g.puffT = (g.puffT || 0) + dt * Math.min(16, 5 * g.r);
        while (g.puffT > 1) {
          g.puffT -= 1; if (g.dur - g.t < 0.4) continue;
          const a = Math.random() * TAU, u = Math.sqrt(Math.random()) * g.r * 0.9, x = g.x + Math.cos(a) * u, z = g.z + Math.sin(a) * u;
          if (g.kind === 'poison') { if (!this.fx.on || Math.random() < 0.6) this.puff(x, 0.15, z, { vy: 0.35, r0: 0.15, r1: 0.5 + Math.random() * 0.25, dur: 1.5, c0: [0.72, 0.95, 0.38], c1: [0.45, 0.7, 0.36], from: 0.3 }); }
          else if (g.kind === 'frost') this.puff(x, 0.1, z, { vy: 0.2, r0: 0.15, r1: 0.45 + Math.random() * 0.2, dur: 1.3, c0: [1, 1, 1], c1: [0.72, 0.88, 1], from: 0.25 });
          else if (g.kind === 'quake') { if (Math.random() < 0.3) this.puff(x, 0.1, z, { vy: 0.5, r0: 0.14, r1: 0.4, dur: 0.9, c0: [0.9, 0.82, 0.68], c1: [0.74, 0.66, 0.54], from: 0.3 }); }
          else this.puff(x, 0.15, z, { vy: 1.3, r0: 0.28, r1: 0.4, dur: 0.75, c0: [1, 0.48, 0.12], c1: [0.55, 0.3, 0.3], hot0: 1, from: 0.3 });
        }
      }
    }
    for (const q of L) {
      q.t += dt; if (q.t < 0) continue;
      const k = Math.min(1, q.t / q.dur), g = 1 - (1 - k) * (1 - k) * (1 - k), dr = Math.exp(-3.2 * dt), c1 = q.c1 || q.c0, m = Math.min(1, k * 1.6);
      q.vx *= dr; q.vz *= dr; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      q.r = q.r0 + (q.r1 - q.r0) * g;
      q.eat = k < q.from ? 0 : 0.12 + 0.88 * Math.pow((k - q.from) / (1 - q.from), 0.9);
      q.hot = q.hot0 * Math.max(0, 1 - k * 2.2);
      for (let i = 0; i < 3; i++) q.c[i] = q.c0[i] + (c1[i] - q.c0[i]) * m;
    }
    keepIf(L, (q) => q.t < q.dur);
  },

  /** The actors scenery opens up for: the hero, mercenaries and the nearest monsters. */
  findCuts() {
    const w = this.world, B = this.cutBuf, h = w.hero; let n = 0;
    const add = (x, z, r) => { if (n < 8) { B[n * 4] = x; B[n * 4 + 1] = 0.85 + this.gy(x, z); B[n * 4 + 2] = z; B[n * 4 + 3] = r; n++; } };
    if (!h.dead) add(h.x, h.z, 1.55);
    for (const v of this.minionViews.values()) if (v.merc && n < 3) add(v.x, v.z, 1.3);
    // the nearest few on screen, kept in order as we go: no list of everyone and no sorting (v22)
    const room = 8 - n, N = this.cutNear || (this.cutNear = []), D = this.cutDist || (this.cutDist = []); N.length = D.length = 0;
    for (const v of this.enemyViews.values()) {
      const d = (v.x - h.x) ** 2 + (v.z - h.z) ** 2;
      if (N.length >= room && !(d < D[N.length - 1])) continue;
      if (!this.inView(v.x, v.z, 0)) continue;
      let i = Math.min(N.length, room - 1);
      while (i > 0 && D[i - 1] > d) { N[i] = N[i - 1]; D[i] = D[i - 1]; i--; }
      N[i] = v; D[i] = d;
    }
    for (const v of N) add(v.x, v.z, 0.85 + v.e.r * 0.8);
    this.r.setCuts(B, n);
  },
};
