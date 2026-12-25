/* v57: the photo mode: the game stands still, the interface makes way for the camera's controls, and the shutter takes a clean picture.
 * One finger (or the left mouse button) turns and tilts, two fingers (or the right button) move the view and zoom. Only for the eye. */
import { $t, $x } from './lang.js';

const $ = (id) => document.getElementById(id), deg = Math.PI / 180, cl = (v, a, b) => Math.min(b, Math.max(a, v));
const LIM = { zoom: [1.1, 17], tilt: [12, 86] }, WIDE = 2560; // how near and far, how flat and steep (degrees); the picture's longer side in pixels

export class PhotoMode {
  constructor(game) {
    this.game = game; this.on = false; this.pts = new Map(); this.keys = new Set(); const pad = $('ph-pad');
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY, move: e.button === 2 || e.button === 1 || e.shiftKey }); });
    pad.addEventListener('pointermove', (e) => this.drag(e)); for (const k of ['pointerup', 'pointercancel']) pad.addEventListener(k, (e) => this.pts.delete(e.pointerId));
    pad.addEventListener('contextmenu', (e) => e.preventDefault()); pad.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.1 : 1 / 1.1); }, { passive: false });
    $('ph-shot').addEventListener('click', () => this.shoot()); $('ph-exit').addEventListener('click', () => this.close()); $('ph-reset').addEventListener('click', () => { this.start(); this.show(); });
    $('ph-face').addEventListener('click', () => { this.look = !this.look; this.face(); this.show(); }); $('ph-trees').addEventListener('click', () => { this.cam.open = !this.cam.open; this.show(); });
    for (const k of ['zoom', 'tilt', 'yaw']) $(`ph-${k}`).addEventListener('input', (e) => { const v = +e.target.value, C = this.cam; if (k === 'zoom') C.zoom = this.fromBar(v); else C[k] = v * deg; this.label(); });
    $('ph-again').addEventListener('click', () => this.dropShot()); $('ph-save').addEventListener('click', () => this.save()); $('ph-share').addEventListener('click', () => this.share());
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
  }

  // the zoom bar: even steps feel even
  fromBar(v) { const [a, b] = LIM.zoom; return b * Math.pow(a / b, v / 100); }
  toBar(z) { const [a, b] = LIM.zoom; return 100 * Math.log(z / b) / Math.log(a / b); }

  open() {
    const g = this.game, sc = g.scene; if (this.on || !g.world || g.world.over) return; this.on = true; this.look = false; this.kept = { select: sc.select, hover: sc.hover, building: sc.building }; sc.select = sc.hover = null; sc.building = false;
    this.start(); this.dropShot(); document.body.classList.add('photo'); $('photo').classList.remove('hidden'); this.show(); $('ph-how').textContent = document.body.classList.contains('touch') ? $t('One finger turns and tilts · two fingers move and zoom') : $t('Drag: turn and tilt · right button: move · wheel: zoom · Space: take the picture'); $('ph-note').textContent = g.mode === 'solo' ? '' : $t('Co-op: the game goes on!');
  }
  /** The view as it was in the game, a little nearer. */
  start() { const sc = this.game.scene, h = this.game.world.hero; this.look = false; this.face(); this.cam = sc.photo = { x: h.x, z: h.z, y: sc.gy(h.x, h.z) + 0.8, yaw: sc.yawTarget, tilt: sc.tilt, zoom: Math.min(sc.zoom, 5), open: false }; }
  close() {
    if (!this.on) return; const g = this.game, sc = g.scene; this.look = false; this.face(); this.on = false; this.pts.clear(); this.keys.clear(); this.dropShot(); sc.photo = null; Object.assign(sc, this.kept); document.body.classList.remove('photo'); $('photo').classList.add('hidden');
    if (g.state === 'paused') g.resume();
  }
  /** The hero looks at you. */
  face() { const w = this.game.world, v = w && this.game.scene.heroViews.get(w.me); if (v) v.lookAt = this.look; }

  zoom(f) { this.cam.zoom = cl(this.cam.zoom * f, ...LIM.zoom); this.show(); }
  /** Across the picture, in pixels: the camera slides along its own screen, so what it turns round stays at the same distance. */
  slide(dx, dy) { const C = this.cam, k = 2 * C.zoom / window.innerHeight, a = C.yaw, s = Math.sin(C.tilt), u = dy * k; C.x += -dx * k * Math.cos(a) - u * s * Math.sin(a) * 1; C.z += dx * k * Math.sin(a) - u * s * Math.cos(a); C.y = cl(C.y + u * Math.cos(C.tilt), -6, 30); this.hold(); }
  /** Not off the map. */
  hold() { const C = this.cam, R = this.game.world.half + 8; C.x = cl(C.x, -R, R); C.z = cl(C.z, -R, R); }
  turn(dx, dy) { const C = this.cam; C.yaw -= dx * 0.006; C.tilt = cl(C.tilt + dy * 0.005, LIM.tilt[0] * deg, LIM.tilt[1] * deg); }
  drag(e) {
    const p = this.pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, L = [...this.pts.values()]; if (L.length === 1) { if (p.move) this.slide(dx, dy); else this.turn(dx, dy); }
    else if (L.length === 2) { const q = L[0] === p ? L[1] : L[0], d0 = Math.hypot(p.x - q.x, p.y - q.y), d1 = Math.hypot(e.clientX - q.x, e.clientY - q.y); this.slide(dx / 2, dy / 2); if (d0 > 8 && d1 > 8) this.cam.zoom = cl(this.cam.zoom * d0 / d1, ...LIM.zoom); }
    p.x = e.clientX; p.y = e.clientY; this.show();
  }

  /** A key. True: taken. */
  key(k) {
    if (!this.on) return false; const K = this.game.profile.settings.keys;
    if (this.shot && (k === 'escape' || k === ' ' || k === 'enter')) { this.dropShot(); return true; }
    if (k === 'escape' || k === K.photo || k === K.pause) this.close(); else if (k === ' ' || k === 'enter') this.shoot(); else if (k === '+' || k === '=') this.zoom(1 / 1.1); else if (k === '-') this.zoom(1.1); else this.keys.add(k); return true;
  }
  /** Held keys: every frame. */
  update(dt) {
    if (!this.on || !this.keys.size) return; const k = this.keys, K = this.game.profile.settings.keys, on = (...L) => L.some((x) => x && k.has(x)), s = 420 * dt;
    const x = (on(K.right, 'arrowright') ? 1 : 0) - (on(K.left, 'arrowleft') ? 1 : 0), y = (on(K.down, 'arrowdown') ? 1 : 0) - (on(K.up, 'arrowup') ? 1 : 0); if (x || y) this.slide(-x * s, -y * s);
    const a = (on(K.rotRight) ? 1 : 0) - (on(K.rotLeft) ? 1 : 0), t = (on(K.tiltHigh) ? 1 : 0) - (on(K.tiltLow) ? 1 : 0); if (a) this.cam.yaw += a * dt * 1.6; if (t) this.turn(0, t * dt * 160); this.show();
  }

  show() {
    const C = this.cam; if (!C) return; $('ph-zoom').value = this.toBar(C.zoom); $('ph-tilt').value = C.tilt / deg; $('ph-yaw').value = ((C.yaw / deg) % 360 + 360) % 360;
    $('ph-face').classList.toggle('on', !!this.look); $('ph-trees').classList.toggle('on', !!C.open); this.label();
  }
  label() { const C = this.cam; $('ph-zoom-v').textContent = `${(9.5 / C.zoom).toFixed(1)}×`; $('ph-tilt-v').textContent = `${Math.round(C.tilt / deg)}°`; $('ph-yaw-v').textContent = `${Math.round(((C.yaw / deg) % 360 + 360) % 360)}°`; }

  /** The picture: drawn once more, larger than the screen, without a single button or number on it. */
  async shoot() {
    if (this.busy) return; this.busy = true; const g = this.game;
    try {
      const blob = await g.scene.snapshot(WIDE); if (!blob) throw new Error('empty'); const d = new Date(), two = (v) => String(v).padStart(2, '0');
      this.dropShot(); this.shot = { blob, url: URL.createObjectURL(blob), name: `HTM-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png` };
      const f = $('ph-flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); g.sfx('click'); $('ph-img').src = this.shot.url; $('ph-card').classList.remove('hidden');
      this.file = null; try { this.file = new File([blob], this.shot.name, { type: 'image/png' }); } catch (e) { /* an old browser */ } $('ph-share').classList.toggle('hidden', !(this.file && navigator.canShare && navigator.canShare({ files: [this.file] })));
      if (/iP(hone|ad|od)/.test(navigator.userAgent)) $('ph-said').textContent = $t('Press and hold the picture to save it, or share it.'); else this.save();
    } catch (e) { console.warn('photo', e); g.ui.toast($x('The picture could not be taken'), '', 2); }
    this.busy = false;
  }
  save() { const S = this.shot; if (!S) return; const a = document.createElement('a'); a.href = S.url; a.download = S.name; document.body.append(a); a.click(); a.remove(); $('ph-said').textContent = $t('Saved to your downloads as {0}. Not there? Press and hold the picture.', S.name); }
  async share() { if (this.file) try { await navigator.share({ files: [this.file], title: 'Heroes, Towers, Monsters' }); } catch (e) { /* not sent after all */ } }
  dropShot() { if (this.shot) { URL.revokeObjectURL(this.shot.url); this.shot = null; } $('ph-card').classList.add('hidden'); $('ph-img').removeAttribute('src'); }
}
