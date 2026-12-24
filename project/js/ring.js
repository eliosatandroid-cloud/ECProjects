/* v49: the ring of skill buttons round the dodge button. Six skills, three to be seen: swipe along the ring (either way, for ever) and the next three
 * roll in. Only a quarter of the ring shows; whatever leaves it at one end comes back at the other. Used by ui.js; the pictures and recharges are set there. */
const N = 6, STEP = 45, R = 84, CX = 39, CY = 39, HALF = 29; // slots; degrees between two buttons; radius; the middle of the dodge button from the corner; half a button
const mod = (a, n) => ((a % n) + n) % n;

export class SkillRing {
  /** use(i): skill i was tapped. many(): are there more than three skills? */
  constructor(box, use, many) {
    this.box = box; this.use = use; this.many = many; this.rot = 0; this.to = 0; this.drag = null; this.b = [...box.querySelectorAll('.act.skill[data-skill]')]; this.dots = box.querySelector('.ring-dots');
    for (const b of this.b) {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); if (this.drag) { if (this.drag.id !== e.pointerId && !this.drag.moved) this.use(+b.dataset.skill); return; } const q = this.drag = { id: e.pointerId, i: +b.dataset.skill, b, x: e.clientX, y: e.clientY, a: this.angle(e), rot: this.rot, moved: false, used: false };
        try { b.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer (tests) */ }
if (!this.many()) { q.used = true; this.use(q.i); } // (three skills or fewer: nothing to swipe to, so it is used at once)
        else q.timer = setTimeout(() => { if (!q.moved && !q.used && !(q.far > 3)) { q.used = true; this.use(q.i); } }, 240); // (held still: it is no swipe)
      });
      b.addEventListener('pointermove', (e) => this.move(e));
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, (e) => this.end(e, k));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      b.addEventListener('wheel', (e) => { e.preventDefault(); this.turn(e.deltaY > 0 || e.deltaX > 0 ? 1 : -1); }, { passive: false });
    }
    if (this.dots) this.dots.addEventListener('pointerdown', (e) => { e.preventDefault(); this.turn(1); });
    this.lay();
  }
  /** Where a finger is on the ring, in degrees (180 = left of the dodge button, 90 = above it). */
  angle(e) { const r = this.box.getBoundingClientRect(), k = r.width / (this.box.offsetWidth || 1) || 1; return (Math.atan2(r.bottom - CY * k - e.clientY, e.clientX - (r.right - CX * k)) * 180) / Math.PI; }
  move(e) {
    const q = this.drag; if (!q || e.pointerId !== q.id) return;
    if (!q.moved) { q.far = Math.max(q.far || 0, Math.hypot(e.clientX - q.x, e.clientY - q.y)); if (q.used || q.far < 8) return; q.moved = true; clearTimeout(q.timer); }
    let d = this.angle(e) - q.a; while (d > 180) d -= 360; while (d < -180) d += 360; d /= STEP; if (!this.many()) d *= 0.25; // (nothing behind it: it only gives a little)
    this.rot = this.to = q.rot + d; this.lay();
  }
  end(e, kind) {
    const q = this.drag; if (!q || e.pointerId !== q.id) return; this.drag = null; clearTimeout(q.timer);
    if (!q.moved) { if (!q.used && kind === 'pointerup') this.use(q.i); return; }
    const d = this.rot - q.rot; this.to = q.rot + (this.many() && Math.abs(d) > 0.4 ? Math.sign(d) * 3 * Math.max(1, Math.round(Math.abs(d) / 3)) : 0); this.to = Math.round(this.to / 3) * 3;
  }
  turn(dir) { if (this.many()) this.to = Math.round(this.to / 3) * 3 + 3 * dir; }
  /** 0: skills 1-3 are to be seen, 1: skills 4-6. */
  page() { return mod(Math.round(this.to / 3), 2); }
  /** Turn it so that skill i shows (a key was pressed). */
  show(i) { if (((i / 3) | 0) !== this.page()) this.turn(1); }
  reset() { this.rot = this.to = 0; this.drag = null; this.lay(); }
  frame(dt) { if (this.drag && this.drag.moved) return; const d = this.to - this.rot; if (!d) return; this.rot = Math.abs(d) < 0.01 ? this.to : this.rot + d * Math.min(1, dt * 13); this.lay(); }
  lay() {
    this.b.forEach((b, i) => {
      let s = mod(i - this.rot, N); if (s > 4) s -= N; const f = Math.max(0, Math.min(1, s < 0 ? 1 + s * 1.6 : s > 2 ? 1 - (s - 2) * 1.6 : 1)), a = ((180 - s * STEP) * Math.PI) / 180, st = b.style;
      st.right = `${(CX - Math.cos(a) * R - HALF).toFixed(1)}px`; st.bottom = `${(CY + Math.sin(a) * R - HALF).toFixed(1)}px`; st.setProperty('--ring', f.toFixed(2)); b.classList.toggle('away', f <= 0.02);
    });
    if (this.dots) { const p = this.page(); [...this.dots.children].forEach((d, k) => d.classList.toggle('on', k === p)); }
  }
}
