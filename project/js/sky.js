/** The sky's shadows (v23): slow cloud shadows and, now and then, a few birds passing over. For looks only: nothing here touches the game's rules.
 *  Numbers: data/game.json "ambience"; a region can change them with its own "ambience", or have none with "ambience": false (caves). */
import { mat4 } from './gl/math.js';

const TAU = Math.PI * 2, R = Math.random;
const between = (r, d) => { const a = r || d; return a[0] + R() * (a[1] - a[0]); };

/** A gliding bird seen from above, flying along +X, one metre from wing tip to body (both sides, so it can bank). */
function birdMesh() {
  const half = [[[0.24, 0], [0.24, 0.05], [-0.4, 0.05]], [[0.24, 0], [-0.4, 0.05], [-0.4, 0]], [[-0.38, 0], [-0.38, 0.04], [-0.66, 0.17]], [[-0.38, 0], [-0.66, 0.17], [-0.6, 0]], [[0.4, 0], [0.24, 0.05], [0.24, 0]],
    [[0.2, 0.04], [0.32, 0.42], [-0.06, 0.4]], [[0.2, 0.04], [-0.06, 0.4], [-0.14, 0.04]], [[0.32, 0.42], [0.02, 1], [-0.06, 0.4]]];
  const pos = [], nrm = [];
  for (const T of half) for (const s of [1, -1]) for (const o of [[0, 1, 2], [0, 2, 1]]) for (const i of o) { pos.push(T[i][0], 0, T[i][1] * s); nrm.push(0, 1, 0); }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), count: pos.length / 3, min: [-1, 0, -1], max: [1, 0, 1] };
}

export const skyMethods = {
  /** The settings in force here, or null when there is no open sky or it is switched off. */
  skyCfg() {
    const w = this.world, own = w && w.region.ambience;
    if (!w || own === false || this.gfx.skyShadows === false) return null;
    return { ...(w.G.ambience || {}), ...(own || {}) };
  },

  updateSky(dt) {
    const r = this.r, C = this.skyCfg(), B = this.birds || (this.birds = []);
    if (!C) { r.setClouds(null); B.length = 0; return; }
    // clouds: one big soft pattern that drifts with the region's wind
    const k = C.clouds === undefined ? 1 : C.clouds, size = C.cloudSize || 16, wind = (this.world.region.wind && this.world.region.wind.dir) || C.cloudDir || [0.9, 0.45], l = Math.hypot(wind[0], wind[1]) || 1;
    const uv = 1 / (20 * size), S = this.sky || (this.sky = { x: R(), z: R(), next: between(C.birdFirst, [3, 9]) }), v = (C.cloudSpeed === undefined ? 1.1 : C.cloudSpeed) * dt * uv;
    S.x = (S.x - (wind[0] / l) * v + 1) % 1; S.z = (S.z - (wind[1] / l) * v + 1) % 1;
    r.setClouds(k > 0 ? [S.x, S.z, k, uv] : null);
    // birds: a small flock crosses the view, then the sky is empty for a while
    if (C.birds !== false && !B.length) S.next -= dt;
    if (C.birds !== false && S.next <= 0 && !B.length) { S.next = between(C.birdEvery, [25, 55]); this.newFlock(C); }
    for (const b of B) {
      b.t += dt; b.dir += b.turn * dt; b.x += Math.cos(b.dir) * b.v * dt; b.z += Math.sin(b.dir) * b.v * dt;
      b.flap += dt * (Math.sin(b.t * 0.9 + b.seed) > 0.25 ? 1.5 : b.beat); // now and then they glide
    }
    if (B.length && B.every((b) => b.t > b.life)) B.length = 0;
  },

  newFlock(C) {
    const n = Math.max(1, Math.round(between(C.flock, [1, 5]))), dir = R() * TAU, far = this.zoom * Math.max(1.4, this.r.cssW / this.r.cssH) * 1.5 + 6, v = between(C.birdSpeed, [6, 9]), turn = (R() - 0.5) * 0.09;
    const side = (R() - 0.5) * this.zoom * 0.9, fx = Math.cos(dir), fz = Math.sin(dir), size = between(C.birdSize, [1.1, 1.45]);
    for (let i = 0; i < n; i++) { // a loose V behind the first one
      const row = Math.ceil(i / 2), s = i % 2 ? 1 : -1, back = row * 1.7 + R() * 0.7, out = side + s * row * 1.5 + (R() - 0.5) * 0.7;
      this.birds.push({ x: this.cam.x - fx * (far + back) - fz * out, z: this.cam.z - fz * (far + back) + fx * out, dir, turn, v, t: 0, life: (far * 2 + 14) / v, flap: R() * TAU, beat: 8 + R() * 3, seed: R() * TAU, size: size * (0.9 + R() * 0.2) });
    }
  },

  /** In the shadow pass: only their shadows are drawn, never the birds. */
  drawBirds(m) {
    if (!this.birds || !this.birds.length) return;
    const g = this.birdGeo || (this.birdGeo = this.r.createGeometry(birdMesh()));
    for (const b of this.birds) { mat4.compose(m, b.x, 0.03 + this.gy(b.x, b.z), b.z, 0, -b.dir, 0, b.size, 1, b.size * (0.72 + 0.28 * Math.sin(b.flap))); this.shadowDraw(g, m); }
  },
};
