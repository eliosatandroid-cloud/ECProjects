// v73: how the powder cart, the treasure chest and the breakable gates look and sound (what they do: js/cart.js).
import { mat4 } from './gl/math.js';
import { updateWorld } from './gl/model.js';
import * as Sfx from './sfx.js';
import { $t, say } from './lang.js';
const TAU = Math.PI * 2, R = Math.random;

export const cartFxMethods = {
  cartEvent(e) {
    const w = this.world, near = Math.hypot((e.x || 0) - this.cam.x, (e.z || 0) - this.cam.z) < 32, tell = (text, color = '#ffd9a0', y = 3.4) => this.floaters.push({ x: e.x, y, z: e.z, text, color, age: 0, life: 2, size: 15, dx: 0 });
    switch (e.k) {
      case 'cartOrder': if (w.remote && w.cart) w.cart.order = e.di || e.dj ? [e.di, e.dj] : null; break;
      case 'cartStep': if (w.remote && w.cart) w.cartStep(e.i, e.j, e.di, e.dj, e.dur); Sfx.play('thud', { x: w.cavern.x, z: w.cavern.z, vol: 0.16 }); break;
      case 'cartWaits': tell($t('Waiting for the gate')); break;
      case 'cartStuck': tell(say(e.why), '#ff9a8a'); Sfx.play('warning', { x: e.x, z: e.z, vol: 0.4 }); break;
      case 'gateFront': if (e.pid === w.me) { tell($t('Only from behind the gate!'), '#ff9a8a', 3); Sfx.play('clang', { x: e.x, z: e.z, vol: 0.5 }); } break;
      case 'mainFree': this.rings.push({ x: e.x, z: e.z, r0: 1, r1: 7, color: [1, 0.6, 0.3], t: 0, dur: 1, a: 0.9, solid: true }); break;
      case 'gateBroken': {
        const d = w.doors[e.n]; if (d && w.remote) { d.broken = true; w.setDoor(d, true, true); if (d.main) for (const g of w.gates) g.locked = false; }
        for (let i = -1; i <= 1; i++) { this.burst(e.x + i * 2.2, 1.6, e.z, [0.42, 0.28, 0.18], e.main ? 26 : 12, 6, 1, 0.3); this.cloud(e.x + i * 2.2, 0.3, e.z, 5, 1, { speed: 2.6, r0: 0.3, r1: 0.8, dur: 1.2, c0: [0.5, 0.47, 0.45], c1: [0.3, 0.28, 0.28], from: 0.2 }); }
        if (near) this.shake = Math.max(this.shake, e.main ? 0.8 : 0.4); Sfx.play('explosion', { x: e.x, z: e.z, vol: e.main ? 1 : 0.6 }); Sfx.play('clang', { x: e.x, z: e.z, vol: 1 }); break;
      }
      case 'cartFuse': if (w.remote && w.cart) w.cart.fuse = w.t + e.time; this.rings.push({ x: e.x, z: e.z, r0: 9, r1: 1, color: [1, 0.4, 0.2], t: 0, dur: e.time, a: 0.9, solid: true }); Sfx.play('fire', { x: e.x, z: e.z, vol: 0.9 }); break;
      case 'cartBoom': {
        if (w.remote) { if (w.cart) w.cart.gone = true; if (w.chest) w.chest.open = true; } const S = this.gfx.particles, k = Math.max(0.5, S);
        for (const [r, dur, c] of [[14, 0.9, [1, 0.8, 0.4]], [9, 1.2, [1, 0.45, 0.2]], [18, 1.5, [1, 0.9, 0.7]]]) this.rings.push({ x: e.x, z: e.z, r0: 0.5, r1: r, color: c, t: 0, dur, a: 1, solid: true });
        this.burst(e.x, 1.4, e.z, [1, 0.6, 0.2], Math.round(90 * k), 13, 1.2, 0.36); this.burst(e.x, 2, e.z, [1, 0.92, 0.6], Math.round(50 * k), 9, 0.9, 0.3); this.burst(e.x, 1.2, e.z, [0.36, 0.24, 0.16], Math.round(40 * k), 9, 1.4, 0.3); this.burst(e.cx, 1.6, e.cz, [1, 0.84, 0.35], Math.round(70 * k), 6, 2, 0.24, 2);
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; this.cloud(e.x + Math.cos(a) * 1.6, 0.8, e.z + Math.sin(a) * 1.6, 6, 1.4, { speed: 4, r0: 0.6, r1: 1.7, dur: 1.8, c0: [1, 0.62, 0.25], c1: [0.24, 0.21, 0.21], hot0: 1, from: 0.1 }); }
        this.lights.flash(e.x, e.z, 9, [1, 0.6, 0.25], 1.4, 2); this.shake = Math.max(this.shake, 1.3); Sfx.play('explosion', { x: e.x, z: e.z, vol: 1 }); Sfx.play('thunder', { x: e.x, z: e.z, vol: 0.9 }); setTimeout(() => Sfx.play('levelup'), 700); break;
      }
      default: return false;
    }
    return true;
  },
  /** Once a frame: the cart rolls, its horse walks, the fuse burns. */
  updateCartView(dt) {
    const w = this.world; if (!w.cart) { this.cartV = null; return; } if (w.remote) w.glideCart(); const c = w.cavern, q = w.cart; let v = this.cartV; if (!v || v.w !== w) v = this.cartV = { w, id: 0, model: this.lib.build(c.model), chest: this.lib.build('royal_chest'), x: c.x, z: c.z, walk: 0, move: 0, face: q.face, lid: 0 };
    const go = Math.hypot(c.x - v.x, c.z - v.z), a = ((q.face - v.face + Math.PI * 3) % TAU) - Math.PI; v.x = c.x; v.z = c.z; v.face += a * Math.min(1, dt * 5); v.walk += Math.min(go, 1) * 2.6; v.move += ((q.step ? 0.75 : 0) - v.move) * Math.min(1, dt * 7); v.lid += ((w.chest && w.chest.open ? 1 : 0) - v.lid) * Math.min(1, dt * 6);
    if (go > 0 && go < 1 && R() < dt * 14) this.puff(c.x - Math.cos(v.face) * 1.7 + (R() - 0.5), 0.1, c.z - Math.sin(v.face) * 1.7 + (R() - 0.5), { vx: 0, vz: 0, vy: 0.5, r0: 0.1, r1: 0.32, dur: 0.6, c0: [0.5, 0.47, 0.48], c1: [0.32, 0.3, 0.32], from: 0.2 });
    if (q.fuse && !q.gone) for (let i = 0; i < 2; i++) this.emit(c.x - Math.cos(v.face) * 0.9 + (R() - 0.5) * 0.3, 2.1 + R() * 0.3, c.z - Math.sin(v.face) * 0.9 + (R() - 0.5) * 0.3, (R() - 0.5) * 3, 1.5 + R() * 2, (R() - 0.5) * 3, 0.5, 0.14, i ? [1, 0.9, 0.5] : [1, 0.5, 0.15], 1);
    if (w.chest && !w.chest.open && this.time > (v.ringAt || 0)) { v.ringAt = this.time + 1.6; if (!w.chestSealed()) this.rings.push({ x: w.chest.x, z: w.chest.z, r0: 2, r1: (w.region.cart.reach || 7), color: [1, 0.82, 0.3], t: 0, dur: 1.4, a: 0.7 }); }
  },
  cartActors(actors) {
    const w = this.world, v = this.cartV; if (!w.cart || !v || v.w !== w) return; const flash = this.cavViews[0] && this.cavViews[0].flash > 0 ? [0.5, 0.15, 0.1] : w.cart.fuse && Math.floor(this.time * 7) % 2 ? [0.4, 0.12, 0.02] : null;
    if (!w.cart.gone && this.inView(v.x, v.z, 160)) { this.poseActor(v, v.x, v.z, v.face, 1); actors.push({ root: v.model.root, flash }); }
    if (w.chest && this.inView(w.chest.x, w.chest.z, 160)) { const m = this._cm3 || (this._cm3 = mat4.create()), root = v.chest.root, lid = v.lidNode || (v.lidNode = (function find(n) { if (n.name === 'lid') return n; for (const k of n.children || []) { const f = find(k); if (f) return f; } return null; })(root)); if (lid) lid.rot[2] = v.lid * 1.9; mat4.compose(m, w.chest.x, 0, w.chest.z, 0, -Math.PI / 2, 0, 1, 1, 1); updateWorld(root, m); actors.push({ root, flash: null }); }
  },
};
