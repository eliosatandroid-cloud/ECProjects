/* v65: items that turn slowly in the bag, on the body and in their card (setting "spinItems"). All of them are drawn in one go on the canvas of the item pictures (js/preview.js: ItemIcons),
 * each at its own place, and that picture is laid over the squares. The still pictures stay underneath: an item whose size is not known yet shows its still one a moment longer, and without WebGL nothing changes. */
import { updateWorld } from './gl/model.js';
import { mat4 } from './gl/math.js';
import { sizeOf } from './bag.js';

const CELL = 64, VIEWS = 6, PX = 100, LIGHT = { sky: [0.52, 0.55, 0.62], bounce: [0.3, 0.28, 0.25], sun: [0.72, 0.68, 0.58], dir: [-0.5, 0.85, 0.45], shadow: 0 }; // (PX: how many pixels a metre is on the shared canvas)

export class ItemSpin {
  constructor(icons) { this.I = icons; this.known = new Map(); this.areas = []; this.t = 0; this.on = false; this.m = mat4.create(); this.a = mat4.create(); this.b = mat4.create(); }

  /** Everything in this part of the page that shows an item (data-b: which one) starts to turn. */
  show(root) {
    const A = []; if (!this.I.r) return; const add = (host, els, scroll) => { if (!host || !els.length) return; const cv = document.createElement('canvas'); cv.className = 'spin-cv'; host.appendChild(cv); A.push({ host, scroll, cv, g: cv.getContext('2d'), els, at: [] }); };
    for (const s of root.querySelectorAll('.squares')) add(s, [...s.querySelectorAll('.gi[data-b]')], s.closest('.bagbox'));
    for (const s of root.querySelectorAll('.wait-row')) add(s, [...s.querySelectorAll('.gi[data-b]')]);
    for (const s of root.querySelectorAll('.doll')) add(s, [...s.querySelectorAll('.slot[data-b]')]);
    for (const s of root.querySelectorAll('.inv-pic[data-b]')) add(s, [s]);
    this.areas = A; this.n = 0; if (!A.length) return; this.tick(); if (!this.on) { this.on = true; this.last = performance.now(); this.wait = 0; requestAnimationFrame((t) => this.frame(t)); }
  }
  frame(now) {
    const live = this.areas.some((a) => a.host.isConnected && a.host.offsetParent); if (!live) { this.on = false; this.areas = []; return; }
    requestAnimationFrame((t) => this.frame(t)); const d = Math.min(0.1, (now - this.last) / 1000); this.last = now; this.t += d; this.wait += d; if (this.wait < (this.gap || 0.03)) return; this.wait = 0;
    const t0 = performance.now(); this.tick(); this.gap = Math.max(0.03, Math.min(0.2, (performance.now() - t0) * 0.004)); // (a slow device turns them in bigger steps: a quarter of the time at most)
  }

  /** Where each thing lies in its area. Looked up now and then: pictures and squares may still be finding their size. */
  places() {
    for (const a of this.areas) {
      const h = a.host.getBoundingClientRect(); a.w = Math.ceil(h.width); a.h = Math.ceil(h.height);
      a.at = a.els.map((el) => { const q = el.classList.contains('gi') ? el : el.querySelector('img') || el, r = q.getBoundingClientRect(); return { el, id: el.dataset.b, x: r.left - h.left - a.host.clientLeft, y: r.top - h.top - a.host.clientTop, w: r.width, h: r.height }; }).filter((q) => q.w > 6 && q.h > 6);
    }
  }
  /** An item upright, or leaning a little when it is long. */
  lean(id) { const D = this.I.data, it = D.items[id]; if (!it || it.kind === 'cross' || !(it.slot === 'mainHand' || it.slot === 'quiver' || (it.offHand && it.kind !== 'shield'))) return 0; return sizeOf(D, id)[0] > 1 ? 0.34 : 0.1; }

  tick() {
    const I = this.I, r = I.r; if (this.n++ < 4 || this.n % 12 === 0) this.places();
    try {
      const unknown = []; let W = 1, H = 0, pad = 40;
      for (const a of this.areas) {
        a.top = 0; a.see = a.h; if (a.scroll) { const s = a.scroll.getBoundingClientRect(), h = a.host.getBoundingClientRect(); a.top = Math.max(0, Math.floor(s.top - h.top - pad)); a.see = Math.max(0, Math.min(a.h, Math.ceil(s.bottom - h.top + pad)) - a.top); }
        a.off = H; H += a.see; W = Math.max(W, a.w); a.now = a.at.filter((q) => q.y + q.h > a.top && q.y < a.top + a.see && !q.el.classList.contains('lifted'));
        for (const q of a.now) if (!this.known.has(q.id) && !unknown.includes(q.id)) unknown.push(q.id);
      }
      if (H < 2) return; r.setLight(LIGHT); r.yaw = Math.PI / 4; r.camY = 0;
      if (unknown.length) this.measure(unknown.slice(0, 4));
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (W * H))); W = Math.ceil(W / 64) * 64; H = Math.ceil(H / 64) * 64;
      if (r.cssW !== W || r.cssH !== H || this.dpr !== dpr) { this.dpr = dpr; r.resize(W, H, dpr); } r.setCamera(0, 0, H / 2 / PX); r.begin();
      const gl = r.gl; gl.enable(gl.SCISSOR_TEST); // (what sticks out of one area must not show in the next)
      for (const a of this.areas) { gl.scissor(0, Math.round((H - a.off - a.see) * dpr), Math.round(a.w * dpr), Math.round(a.see * dpr)); for (const q of a.now) {
        const K = this.known.get(q.id); if (!K || !K.ok) continue; if (K.t0 === undefined) K.t0 = this.t;
        const s = Math.min((q.w * 0.86) / (K.x1 - K.x0), (q.h * 0.9) / (K.y1 - K.y0)); this.put(K, q.x + q.w / 2 - ((K.x0 + K.x1) / 2) * s, a.off + q.y - a.top + q.h / 2 - ((K.y0 + K.y1) / 2) * s, s, K.yaw + (K.sway ? Math.sin((this.t - K.t0) * 0.9) * 0.85 : (this.t - K.t0) * 0.8)); q.drawn = true;
      } }
      gl.disable(gl.SCISSOR_TEST);
      for (const a of this.areas) {
        const w = Math.max(1, Math.round(a.w * dpr)), h = Math.max(1, Math.round(a.see * dpr)); if (a.cv.width !== w || a.cv.height !== h) { a.cv.width = w; a.cv.height = h; a.cv.style.width = a.w + 'px'; a.cv.style.height = a.see + 'px'; } else a.g.clearRect(0, 0, w, h); if (a.cv.t !== a.top) a.cv.style.top = (a.cv.t = a.top) + 'px';
        if (a.see > 0) a.g.drawImage(I.canvas, 0, Math.round(a.off * dpr), w, h, 0, 0, w, h); for (const q of a.now) if (q.drawn) q.el.classList.add('spun');
      }
    } catch (e) { this.areas = []; document.querySelectorAll('.spun').forEach((q) => q.classList.remove('spun')); document.querySelectorAll('.spin-cv').forEach((q) => q.remove()); } finally { r.gl.disable(r.gl.SCISSOR_TEST); r.setLight(I.light); }
  }

  /** Draw a model with its middle at a pixel, s: metres of the canvas for a metre of the model, turned by yaw round its own axis. */
  put(K, px, py, s, yaw) {
    const r = this.I.r, v = r.view, X = (px - r.cssW / 2) / PX, Y = (r.cssH / 2 - py) / PX, A = this.a, B = this.b, c = Math.cos(yaw) * s, n = Math.sin(yaw) * s, [cx, cy, cz] = K.mid;
    // leaning: round the line of sight (z of the view); then the turn round the upright axis, with the middle of the model at the origin
    const zx = v[2], zy = v[6], zz = v[10], p = Math.cos(K.lean), q = Math.sin(K.lean), u = 1 - p; mat4.identity(A); A[0] = p + zx * zx * u; A[1] = zy * zx * u + zz * q; A[2] = zz * zx * u - zy * q; A[4] = zx * zy * u - zz * q; A[5] = p + zy * zy * u; A[6] = zz * zy * u + zx * q; A[8] = zx * zz * u + zy * q; A[9] = zy * zz * u - zx * q; A[10] = p + zz * zz * u;
    A[12] = v[0] * X + v[1] * Y; A[13] = v[4] * X + v[5] * Y; A[14] = v[8] * X + v[9] * Y;
    mat4.identity(B); B[0] = c; B[2] = -n; B[5] = s; B[8] = n; B[10] = c; B[12] = -(c * cx + n * cz); B[13] = -s * cy; B[14] = -(-n * cx + c * cz); mat4.multiply(this.m, A, B); updateWorld(K.model.root, this.m);
    const walk = (o) => { if (o.mesh) r.draw(o.mesh.geo, o.world, o.mesh.color, { glow: Math.max(0.12, o.mesh.glow || 0), alpha: 1 }); for (const w of o.children) walk(w); }; walk(K.model.root);
  }

  /** How much room some items take while they turn: each is drawn small from six sides, and the dots are counted. In pixels, for a metre of PX. */
  measure(ids) {
    const r = this.I.r, D = this.I.data, L = []; r.resize(CELL * VIEWS, CELL * ids.length, 1); this.dpr = 0; r.setCamera(0, 0, (CELL * ids.length) / 2 / PX); r.begin();
    ids.forEach((id, j) => {
      const it = D.items[id], K = { ok: false }; this.known.set(id, K); if (!it || !it.model) return; const model = this.I.lib.build(it.model), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; updateWorld(model.root, mat4.identity(this.m));
      const walk = (o) => { const g = o.mesh && o.mesh.geo; if (g && g.min) for (const x of [g.min[0], g.max[0]]) for (const y of [g.min[1], g.max[1]]) for (const z of [g.min[2], g.max[2]]) { const p = mat4.transform(o.world, x, y, z); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } } for (const w of o.children) walk(w); }; walk(model.root); if (!(hi[0] > lo[0])) return;
      const face = it.kind === 'shield', flat = it.kind === 'cross' || !!it.mapStone; Object.assign(K, { model, mid: [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2), lean: this.lean(id), sway: !!it.mapStone, yaw: Math.PI * (face ? -0.38 : flat ? -0.25 : 0.25) });
      const s = (CELL * 0.48) / PX / (Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2); for (let k = 0; k < VIEWS; k++) this.put(K, (k + 0.5) * CELL, (j + 0.5) * CELL, s, (k * Math.PI) / VIEWS); L.push([K, j, s]);
    });
    const w = CELL * VIEWS, h = CELL * ids.length, px = new Uint8Array(w * h * 4), gl = r.gl; gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (const [K, j, s] of L) {
      let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (let y = 0; y < CELL; y++) for (let x = 0; x < w; x++) if (px[((h - 1 - (j * CELL + y)) * w + x) * 4 + 3] > 24) { const u = (x % CELL) - CELL / 2, v = y - CELL / 2; x0 = Math.min(x0, u); x1 = Math.max(x1, u + 1); y0 = Math.min(y0, v); y1 = Math.max(y1, v + 1); }
      if (x1 > x0) Object.assign(K, { ok: true, x0: x0 / s, x1: x1 / s, y0: y0 / s, y1: y1 / s });
    }
  }
}
