/**
 * v68: the ground splits. Black, forked cracks run from the middle outwards, like lightning, each time different: one of a few styles
 * (data/fx.json "cracks"), and every arm with its own length, width, kinks and forks. The shape is worked out ONCE, when the blow lands, and stays on
 * the graphics chip; from then on all cracks together cost one draw call and no work per frame. It only draws, the rules of the game never see it.
 */
import { program } from './gl/program.js';
import { hexToRgb } from './gl/math.js';

const F = 10, SLOT = 900, SLOTS = 32, TAU = Math.PI * 2, R = Math.random; // numbers per corner, corners per crack, cracks at once
const rnd = (a, b) => a + R() * (b - a), of = (v) => rnd(v[0], v[1]);

const VS = `
attribute vec3 a_pos; attribute vec2 a_off; attribute vec2 a_at; attribute vec3 a_life; // a_at: how far out (0..1), side; a_life: born, how long, seconds to open
uniform mat4 u_viewProj; uniform float u_t; varying vec4 v; // how far out, side, how far the crack has run, alpha
void main(){ float t=u_t-a_life.x, k=t/a_life.y; if (t<0.0||k>=1.0) { gl_Position=vec4(2.0,2.0,2.0,1.0); v=vec4(0.0); return; }
  float run=t/a_life.z, w=clamp((run-a_at.x)*3.0,0.0,1.0)*(1.0-0.75*smoothstep(0.7,1.0,k)); // it opens behind the running tip, and closes at the end
  vec3 p=a_pos; p.xz+=a_off*w; v=vec4(a_at,run,1.0-smoothstep(0.75,1.0,k)); gl_Position=u_viewProj*vec4(p,1.0); }`;
const FS = `precision mediump float; varying vec4 v; uniform vec3 u_c; uniform vec3 u_e; uniform float u_a;
void main(){ if (v.x>v.z) discard; float s=abs(v.y), a=(1.0-smoothstep(0.80,1.0,s))*v.w*u_a; gl_FragColor=vec4(mix(u_c,u_e,smoothstep(0.45,0.72,v.y))*a,a); }`;

export class CrackLayer {
  constructor(scene) { this.s = scene; this.t = 0; this.ends = new Float64Array(SLOTS); this.data = new Float32Array(SLOT * F); }
  start(gl) { if (this.prog) return; this.prog = program(gl, VS, FS, ['a_pos', 'a_off', 'a_at', 'a_life']); this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, SLOTS * SLOT * F * 4, gl.DYNAMIC_DRAW); }
  clear() { this.t = 0; this.ends.fill(0); }

  /** o: x, z, r (reach), dur, delay, open (seconds until the tips are reached); fan: { face, len, w0, w1 } = forwards along a line instead of all round. */
  add(o) {
    if (!this.prog) return;
    const C = this.s.data.fx.cracks, st = C.styles[(R() * C.styles.length) | 0], few = this.s.gfx.particles < 1, born = this.t + (o.delay || 0), dur = o.dur || C.life, open = o.open || C.open;
    const D = this.data, H = this.s.world.heights ? (x, z) => this.s.gy(x, z) : () => 0; let n = 0;
    const put = (p, side, d) => { const i = n * F; D[i] = p[0]; D[i + 1] = 0.075 + H(p[0], p[1]); D[i + 2] = p[1]; D[i + 3] = p[2] * side; D[i + 4] = p[3] * side; D[i + 5] = d; D[i + 6] = side; D[i + 7] = born; D[i + 8] = dur; D[i + 9] = open; n++; };
    /** One jagged line, from (x, z) towards angle a: L metres long, w wide at its root and pointed at its end; d0..d1: how far out on the whole crack. */
    const bolt = (x, z, a, L, w, d0, d1, depth) => {
      const steps = Math.max(2, Math.min(8, Math.round(L / of(st.step) / Math.max(0.6, Math.sqrt(o.r || 3) / 1.8)))), P = [[x, z]], cut = []; let sum = 0, turn = R() < 0.5 ? 1 : -1;
      for (let i = 0; i < steps; i++) { cut.push(rnd(0.55, 1.45)); sum += cut[i]; }
      let dx = 0, dz = 0; const kinks = [];
      for (let i = 0; i < steps; i++) { const b = a + turn * of(st.kink), l = (cut[i] / sum) * L; kinks.push(turn); if (R() < 0.82) turn = -turn; dx += Math.cos(b) * l; dz += Math.sin(b) * l; P.push([x + dx, z + dz]); }
      // corners: the width goes across the mean direction of the two pieces that meet there
      const W = P.map((p, i) => { const A = P[Math.max(0, i - 1)], B = P[Math.min(steps, i + 1)], ux = B[0] - A[0], uz = B[1] - A[1], l = Math.hypot(ux, uz) || 1, k = i / steps, ww = i === steps ? 0 : (w / 2) * Math.pow(1 - k, 0.75) * (i ? rnd(0.65, 1.3) : o.fan && !depth ? 0.15 : 1); return [p[0], p[1], (-uz / l) * ww, (ux / l) * ww]; });
      for (let i = 0; i < steps; i++) {
        if (n + 6 > SLOT) return; const A = W[i], B = W[i + 1], da = d0 + ((d1 - d0) * i) / steps, db = d0 + ((d1 - d0) * (i + 1)) / steps;
        put(A, -1, da); put(A, 1, da); put(B, 1, db); put(A, -1, da); put(B, 1, db); put(B, -1, db);
      }
      if (depth >= (few ? 1 : 2)) return;
      for (let i = 1; i < steps; i++) if (R() < st.forks * (depth ? 0.6 : 1)) { // forks leave on the outside of a kink
        const k = i / steps, l = L * (1 - k) * rnd(0.35, 0.95), d = d0 + (d1 - d0) * k; bolt(P[i][0], P[i][1], a + kinks[i - 1] * rnd(0.35, 0.95), l, w * Math.pow(1 - k, 0.75) * rnd(0.45, 0.8), d, d + (d1 - d) * (l / (L * (1 - k))), depth + 1);
      }
    };
    if (o.fan) {
      const f = o.fan, c = Math.cos(f.face), s = Math.sin(f.face), m = 3 + ((R() * 3) | 0);
      for (let i = 0; i < m; i++) { const u = ((i + rnd(0.25, 0.75)) / m - 0.5) * 0.92, L = f.len * (i === (m >> 1) ? 1 : rnd(0.6, 1)), a0 = u * f.w0 * 0.7, a1 = u * (f.w0 + ((f.w1 - f.w0) * L) / f.len); bolt(o.x - s * a0, o.z + c * a0, f.face + Math.atan2(a1 - a0, L), L, of(st.width) * f.len * 0.55, 0, L / f.len, 0); }
    } else {
      const m = Math.round(of(st.arms)), a0 = R() * TAU, full = (R() * m) | 0;
      for (let i = 0; i < m; i++) { const L = i === full ? 1 : of(st.length); bolt(o.x, o.z, a0 + ((i + rnd(-0.3, 0.3)) / m) * TAU, L * o.r, of(st.width) * o.r * rnd(0.7, 1.1), 0, L, 0); }
    }
    let q = 0; for (let i = 0; i < SLOTS; i++) { if (this.ends[i] <= this.t) { q = i; break; } if (this.ends[i] < this.ends[q]) q = i; } // a free place, or the one that ends first
    this.ends[q] = born + dur; D.fill(0, n * F); const gl = this.s.r.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, q * SLOT * F * 4, D); this.last = n;
  }

  update(dt) { this.t += dt; }

  draw() {
    let hi = SLOTS; while (hi > 0 && this.ends[hi - 1] <= this.t) hi--;
    if (!hi || !this.prog) return;
    const r = this.s.r, gl = r.gl, u = this.prog.u, C = this.s.data.fx.cracks, c = hexToRgb(C.color), e = hexToRgb(C.edge), B = F * 4;
    gl.useProgram(this.prog.p); gl.uniformMatrix4fv(u.u_viewProj, false, r.viewProj); gl.uniform1f(u.u_t, this.t); gl.uniform3f(u.u_c, c[0], c[1], c[2]); gl.uniform3f(u.u_e, e[0], e[1], e[2]); gl.uniform1f(u.u_a, C.alpha);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, false);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, B, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, B, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, B, 20); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, B, 28);
    gl.drawArrays(gl.TRIANGLES, 0, hi * SLOT); r.stats.draws++;
    gl.disableVertexAttribArray(3); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); r.lastGeo = null;
  }
}
