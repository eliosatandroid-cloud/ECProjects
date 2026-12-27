// A small turning 3D preview of a hero class or a tower. One WebGL canvas is moved to wherever a preview is shown.
import { Renderer } from './gl/renderer.js';
import { ModelLibrary, updateWorld, animate, blink } from './gl/model.js';
import { hang } from './gl/hang.js';
import { equipInfo, resolveAnim } from './gl/anim.js';
import { mat4 } from './gl/math.js';

export class Preview {
  constructor(data) {
    this.data = data;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'preview-canvas';
    this.r = new Renderer(this.canvas, { alpha: true });
    this.r.setLight({ sky: [0.62, 0.66, 0.72], bounce: [0.3, 0.28, 0.24], sun: [0.85, 0.8, 0.7], dir: [-0.5, 0.85, 0.45], shadow: 0.3 });
    this.lib = new ModelLibrary(this.r); this.lib.merge = true;
    this.lib.setData(data.models, '', data.motion);
    this.model = null; this.key = ''; this.t = 0; this.host = null; this.running = false;
    this.m = mat4.create();
  }

  /** host: element to fill; kind: 'class' | 'tower'; id: class or tower id. */
  show(host, kind, id, equip) {
    if (!host) return;
    if (this.canvas.parentNode !== host) host.appendChild(this.canvas);
    this.host = host; if (this.cells) { this.cells = null; this.cw = this.ch = 0; }
    const key = kind + ':' + id + (equip ? ':' + JSON.stringify(equip) : '');
    if (key !== this.key) {
      this.key = key; this.kind = kind; this.t = 0;
      if (kind === 'class') {
        const c = this.data.classes[id];
        this.model = this.lib.build(c ? c.model : null);
        const eq = equip || (c && c.items) || {};
        for (const [slot, it] of Object.entries(eq)) this.lib.attachItem(this.model, slot, this.data.items[it] || null);
        const weapon = ['offHand', 'mainHand'].map((s2) => this.data.items[eq[s2]]).find((x) => x && x.attack);
        const sk = this.data.skills[weapon ? weapon.attack : c && c.basic];
        this.anim = sk ? resolveAnim(this.data, sk, equipInfo(this.data, eq)) : null;
      } else if (kind === 'model') { // any model by id (mercenaries, v13)
        this.model = this.lib.build(id); this.anim = null;
        for (const [slot, it] of Object.entries(equip || {})) if (it) this.lib.attachItem(this.model, slot, this.data.items[it] || null);
      } else {
        const t = this.data.towers[id];
        this.model = this.lib.build(t ? t.model : null);
        this.anim = null;
      }
    }
    if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this.frame(t)); }
  }

  /** v62: many towers at once, each turning slowly on a small canvas of its own (the grid of the building panel). list: [[canvas, tower id]]. They are all
   *  drawn on the one WebGL canvas, one after the other, and copied; only those in sight, 30 times a second. */
  grid(list) {
    this.hide(); this.cells = list.map(([cv, id]) => ({ cv, g: cv.getContext('2d'), id })); this.gridT = 0; this.drawGrid(true);
    if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this.frame(t)); }
  }
  drawGrid(all) {
    const c0 = this.cells[0], box = c0 && c0.cv.closest('.bg-box'); if (!box || !box.offsetParent) { this.cells = null; this.cw = this.ch = 0; return false; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(24, Math.round(c0.cv.clientWidth * dpr)), H = Math.max(24, Math.round(c0.cv.clientHeight * dpr)), N = Math.min(400, Math.round(H * 1.5)), top = box.scrollTop, end = top + box.clientHeight, r = this.r;
    if (this.cw !== N || this.ch !== -1) { this.cw = N; this.ch = -1; r.resize(N, N, 1); } r.yaw = Math.PI / 4; this.kits = this.kits || new Map();
    for (const c of this.cells) {
      const y = c.cv.parentNode.offsetTop; if (!all && (y > end || y + c.cv.clientHeight < top)) continue; let K = this.kits.get(c.id); if (!K) this.kits.set(c.id, K = this.measure(c.id));
      if (c.cv.width !== W || c.cv.height !== H) { c.cv.width = W; c.cv.height = H; } this.drawTower(K, -this.t * 0.6 + Math.PI / 4);
      const s = Math.min((W * 0.84) / (K.wide * N), (H * 0.78) / ((K.low - K.high) * N)); c.g.clearRect(0, 0, W, H); c.g.drawImage(this.canvas, 0, 0, N, N, W / 2 - (N * s) / 2, H * 0.9 - K.low * N * s, N * s, N * s);
    }
    return true;
  }
  drawTower(K, yaw) {
    const m = K.model, r = this.r; r.camY = K.H * 0.45; r.setCamera(0, 0, K.H * 1.05); if (m.sockets && m.sockets.turret) m.sockets.turret.rot[1] = -this.t * 0.8; mat4.compose(this.m, 0, 0, 0, 0, yaw, 0, 1, 1, 1); updateWorld(m.root, this.m); r.begin();
    const walk = (n) => { if (n.mesh) r.draw(n.mesh.geo, n.world, n.mesh.color, { glow: Math.max(0.12, n.mesh.glow || 0), alpha: 1 }); for (const q of n.children) walk(q); }; walk(m.root);
  }
  /** How much of the picture a tower fills while it turns (shares of it): how wide, its highest and its lowest point. */
  measure(id) {
    const t = this.data.towers[id], model = this.lib.build(t ? t.model : null), K = { model, H: Math.max(0.35, model.height || 1), wide: 0.1, high: 1, low: 0 }, n = 64, cv = this.small || (this.small = Object.assign(document.createElement('canvas'), { width: n, height: n })), g = cv.getContext('2d', { willReadFrequently: true });
    for (let k = 0; k < 4; k++) { this.drawTower(K, (k * Math.PI) / 8); g.clearRect(0, 0, n, n); g.drawImage(this.canvas, 0, 0, n, n); const px = g.getImageData(0, 0, n, n).data; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (px[(y * n + x) * 4 + 3] > 24) { K.wide = Math.max(K.wide, Math.abs((x + 0.5) / n - 0.5) * 2); K.high = Math.min(K.high, y / n); K.low = Math.max(K.low, (y + 1) / n); } }
    return K;
  }

  hide() { if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas); this.host = null; }

  frame(now) {
    if (this.cells) {
      requestAnimationFrame((t) => this.frame(t)); const d = Math.min(0.1, (now - this.last) / 1000); this.last = now; this.t += d; this.gridT += d; if (this.gridT > (this.gridGap || 0.03)) { this.gridT = 0; const t0 = performance.now(); this.drawGrid(); this.gridGap = Math.max(0.03, Math.min(0.2, (performance.now() - t0) * 0.004)); } return; // (a slow device turns them in bigger steps: a quarter of the time at most)
    }
    if (!this.host || !this.canvas.isConnected || !this.host.offsetParent) { this.running = false; return; }
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; this.t += dt;
    const w = this.host.clientWidth || 160, h = this.host.clientHeight || 160;
    if (w !== this.cw || h !== this.ch) { this.cw = w; this.ch = h; this.r.resize(w, h, Math.min(window.devicePixelRatio || 1, 2)); }
    const m = this.model;
    if (!m) return;
    const H = Math.max(1.2, m.height || 1.8);
    this.r.camY = H * 0.5; this.r.yaw = Math.PI / 4;
    this.r.setCamera(0, 0, H * (this.kind === "class" ? 0.95 : 0.85));
    if (this.kind === 'class') {
      // a swing every few seconds, idle in between
      const cyc = this.t % 3.2, act = this.anim && cyc < this.anim.duration ? { anim: this.anim, t: cyc / this.anim.duration } : null;
      animate(m, { walk: 0, move: 0, atk: -1, windup: 0, block: 0, act, hold: null, time: this.t });
      const br = m.bodyRot; m.root.rot = br ? br.slice() : [0, 0, 0]; m.root.pos[1] = m.bodyLift || 0;
    } else if (m.rig) { animate(m, { walk: 0, move: 0, atk: -1, windup: 0, block: 0, act: null, hold: null, time: this.t }); m.root.pos[1] = m.bodyLift || 0; // mercenaries stand and breathe too
    } else if (m.sockets && m.sockets.turret) m.sockets.turret.rot[1] = -this.t * 0.8;
    mat4.compose(this.m, 0, 0, 0, 0, -(this.t * 0.6) + Math.PI / 4, 0, 1, 1, 1);
    blink(m, this.t); updateWorld(m.root, this.m); if (m.hangs) hang(m, this.t, updateWorld, this.lib.motion && this.lib.motion.hang);
    const r = this.r;
    r.begin();
    r.shadowBegin();
    const sheer = [];
    const walk = (n, sh) => { if (n.mesh) { if (n.mesh.sheer && !sh) sheer.push(n); else if (sh) r.drawShadow(n.mesh.geo, n.world, n.mesh.bend); else r.draw(n.mesh.geo, n.world, n.mesh.color, { glow: n.mesh.glow, alpha: 1, bend: n.mesh.bend, frame: n.mesh.frame }); } for (const c of n.children) walk(c, sh); };
    walk(m.root, true);
    r.shadowEnd();
    walk(m.root, false);
    if (sheer.length) r.sheerDraw(sheer);
  }
}

/** Small 3D pictures of items (inventory): each item model drawn once, kept as an image. */
export class ItemIcons {
  constructor(data) {
    this.data = data; this.cache = new Map();
    this.canvas = document.createElement('canvas'); this.canvas.width = 112; this.canvas.height = 112;
    try {
      this.r = new Renderer(this.canvas, { alpha: true, preserve: true });
      this.light = { sky: [0.7, 0.74, 0.8], bounce: [0.35, 0.32, 0.28], sun: [0.95, 0.9, 0.78], dir: [-0.5, 0.85, 0.45], shadow: 0 }; this.r.setLight(this.light);
      this.r.resize(112, 112, 1);
      this.lib = new ModelLibrary(this.r); this.lib.merge = true; this.lib.setData(data.models, '');
    } catch (e) { this.r = null; }
    this.m = mat4.create();
  }

  /** A data: URL picture of the item (or null when WebGL is missing). */
  get(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    const it = this.data.items[id];
    let url = null;
    if (this.r && it && it.model) {
      try {
        const model = this.lib.build(it.model), r = this.r;
        // fit the model: measure its world-space height, then frame it
        const face = it.kind === 'shield'; // (v45: shields show their front, not their edge)
        const flat = it.kind === 'cross'; // (v49: a cross shows its broad side)
        mat4.compose(this.m, 0, 0, 0, flat ? 0.6 : 0, Math.PI * (face ? -0.38 : flat ? -0.25 : ['head', 'body', 'hands', 'feet'].includes(it.slot) ? -0.14 : 0.25), flat ? 0 : it.slot === 'mainHand' || (it.offHand && !face) ? -0.6 : 0, 1, 1, 1);
        updateWorld(model.root, this.m);
        const H = Math.max(0.35, model.height || 1);
        r.camY = H * (face ? 0.02 : 0.45); r.yaw = Math.PI / 4;
        r.setCamera(0, 0, H * (face ? 0.8 : 0.62));
        r.begin();
        const clear = [], walk = (n) => { if (n.mesh && n.mesh.alpha < 1) clear.push(n); else if (n.mesh) r.draw(n.mesh.geo, n.world, n.mesh.color, { glow: Math.max(0.12, n.mesh.glow || 0), alpha: 1 }); for (const c of n.children) walk(c); };
        walk(model.root); if (clear.length) r.sheerDraw(clear, null, 0.55); // (v80.1: what is see-through is see-through in the picture as well, but not so much that it is lost on a dark square)
        url = this.canvas.toDataURL('image/png');
      } catch (e) { url = null; }
    }
    this.cache.set(id, url);
    return url;
  }

  /** v55: the same for the bag, w x h squares: the thing stands upright and fills its squares. Drawn big once, cut out and shrunk. */
  tall(id, w, h) {
    const key = id + ':' + w + 'x' + h; if (this.cache.has(key)) return this.cache.get(key); const it = this.data.items[id]; let url = null;
    if (it && it.model) {
      const face = it.kind === 'shield', flat = it.kind === 'cross' || !!it.mapStone, long = it.slot === 'mainHand' || it.slot === 'quiver' || (it.offHand && !face);
      url = this.cutOut(it.model, { yaw: Math.PI * (face ? -0.38 : flat ? -0.25 : ['head', 'body', 'hands', 'feet'].includes(it.slot) ? -0.14 : 0.25), roll: long && !flat ? -(w > 1 ? 0.34 : 0.1) : 0, camY: face ? 0.02 : 0.4, w: w * 64, h: h * 64 });
    }
    this.cache.set(key, url); return url;
  }
  /** Any model as a picture of w x h pixels that it fills. */
  cutOut(ref, o) {
    const N = 256; let url = null; if (!this.r) return url;
    try {
      const model = this.lib.build(ref), r = this.r;
      this.big = this.big || Object.assign(document.createElement('canvas'), { width: N, height: N }); this.cut = this.cut || document.createElement('canvas');
      r.resize(N, N, 1); r.setLight({ sky: [0.52, 0.55, 0.62], bounce: [0.3, 0.28, 0.25], sun: [0.72, 0.68, 0.58], dir: [-0.5, 0.85, 0.45], shadow: 0 }); mat4.compose(this.m, 0, 0, 0, 0, o.yaw, o.roll, 1, 1, 1); updateWorld(model.root, this.m);
      const H = Math.max(0.35, model.height || 1); r.camY = H * o.camY; r.yaw = Math.PI / 4; r.setCamera(0, 0, H * 1.05); r.begin();
      const clear = [], walk = (n) => { if (n.mesh && n.mesh.alpha < 1) clear.push(n); else if (n.mesh) r.draw(n.mesh.geo, n.world, n.mesh.color, { glow: Math.max(0.12, n.mesh.glow || 0), alpha: 1 }); for (const c of n.children) walk(c); }; walk(model.root); if (clear.length) r.sheerDraw(clear, null, 0.55);
      const g = this.big.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, N, N); g.drawImage(this.canvas, 0, 0, N, N); const px = g.getImageData(0, 0, N, N).data; let x0 = N, y0 = N, x1 = -1, y1 = -1;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (px[(y * N + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= x0) { const c = this.cut, bw = x1 - x0 + 1, bh = y1 - y0 + 1; c.width = o.w; c.height = o.h; const s = Math.min((c.width * 0.86) / bw, (c.height * 0.9) / bh), g2 = c.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(this.big, x0, y0, bw, bh, (c.width - bw * s) / 2, (c.height - bh * s) / 2, bw * s, bh * s); url = c.toDataURL('image/png'); }
    } catch (e) { url = null; }
    this.r.resize(112, 112, 1); this.r.setLight(this.light); return url;
  }
}
