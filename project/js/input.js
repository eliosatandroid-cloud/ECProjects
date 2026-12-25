// Keyboard, mouse and touch. Movement is turned into a direction relative to the screen (the view can rotate);
// main.js turns it into a world direction with the camera axes.

export class Input {
  constructor(canvas, stickEl) {
    this.canvas = canvas;
    this.stickEl = stickEl;
    this.keys = new Set();
    this.dashQueued = false;
    this.skillQueued = [false, false, false, false, false, false];
    this.potionQueued = [false, false]; this.auraQueued = false; this.stanceQueued = false; this.blockBtn = this.blockMouse = this.padBlock = false; // v43: held to block: the button, the right mouse button, a controller's right stick
    this.stick = null; // { id, x0, y0, dx, dy }
    this.taps = []; // { x, y, button }
    this.hoverPos = null;
    this.pointers = new Map();
    this.pinch = null;
    this.onKey = () => {};
    this.onWheel = () => {};
    this.onPinch = () => {};
    this.onTilt = () => {}; // v57: the share of the screen's height that two fingers (or the mouse with its wheel pressed) moved down
    this.enabled = false;
    this.touch = false;
    this.keymap = { up: 'w', down: 's', left: 'a', right: 'd', dash: ' ', skill1: '1', skill2: '2', skill3: '3', skill4: '4', skill5: '5', skill6: '6', potionHp: 'z', potionMana: 'x', aura: 'v', stance: 'g', block: 'f' }; // set from Settings
    this.capture = null; // Settings: the next key press is a new binding
    this.buildMode = false; // while building, a short tap anywhere (also on the joystick side) is a tap; a drag still moves

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(k); return; }
      if (!e.repeat && this.onKey(k, e) === true) { e.preventDefault(); return; } // taken by a menu (the level-up grid)
      if (!this.enabled) return;
      this.keys.add(k);
      const km = this.keymap;
      if (k === km.dash) { this.dashQueued = true; e.preventDefault(); }
      for (let i = 0; i < 6; i++) if (k === km['skill' + (i + 1)]) this.skillQueued[i] = true; // (v49: six)
      if (k === km.potionHp) this.potionQueued[0] = true;
      if (k === km.potionMana) this.potionQueued[1] = true;
      if (k === km.aura) this.auraQueued = true;
      if (k === (km.stance || 'g')) this.stanceQueued = true;
      if (k === ' ' || k === 'tab') e.preventDefault(); // (Tab would walk through the page's buttons)
      if (k.startsWith('arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.blockBtn = this.blockMouse = false; this.stick = null; this.showStick(); });

    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (e.shiftKey) { this.onTilt((e.deltaY || e.deltaX) > 0 ? -0.05 : 0.05); return; } this.onWheel(e.deltaY > 0 ? 1.1 : 1 / 1.1); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
  }

  down(e) {
    if (e.pointerType === 'touch') this.touch = true;
    if (e.pointerType === 'mouse' && e.button === 1) e.preventDefault();
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), type: e.pointerType, button: e.button, stick: false };
    this.pointers.set(e.pointerId, p); if (e.pointerType === 'mouse' && e.button === 2 && !this.buildMode) this.blockMouse = true;
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    // touch: the lower-left part of the screen is a floating joystick
    if (this.enabled && e.pointerType !== 'mouse' && !this.stick && e.clientX < window.innerWidth * 0.42 && e.clientY > window.innerHeight * 0.3) {
      if (this.buildMode) { p.maybeStick = true; } else {
      p.stick = true;
      this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
      this.showStick();
      }
    }
    const touches = [...this.pointers.values()].filter((q) => !q.stick && !q.maybeStick && q.type !== 'mouse');
    if (touches.length === 2) this.pinch = { d: Math.hypot(touches[0].x - touches[1].x, touches[0].y - touches[1].y), y: (touches[0].y + touches[1].y) / 2, dy: 0, dd: 0 };
  }

  move(e) {
    if (e.pointerType === 'mouse') this.hoverPos = { x: e.clientX, y: e.clientY };
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (p.button === 1 && p.type === 'mouse') { this.onTilt((e.clientY - p.y) / window.innerHeight); p.moved = true; }
    p.x = e.clientX; p.y = e.clientY;
    // building: a finger on the joystick side becomes the joystick only once it drags
    if (p.maybeStick && !this.stick && Math.hypot(p.x - p.x0, p.y - p.y0) > 14) {
      p.maybeStick = false; p.stick = true;
      this.stick = { id: e.pointerId, x0: p.x0, y0: p.y0, dx: 0, dy: 0 };
    }
    if (this.stick && this.stick.id === e.pointerId) {
      const R = 50;
      let dx = e.clientX - this.stick.x0, dy = e.clientY - this.stick.y0;
      const l = Math.hypot(dx, dy);
      if (l > R) { // the base follows a finger that drags far
        this.stick.x0 += (dx / l) * (l - R); this.stick.y0 += (dy / l) * (l - R);
        dx = (dx / l) * R; dy = (dy / l) * R;
      }
      this.stick.dx = dx / R; this.stick.dy = dy / R;
      this.showStick();
      return;
    }
    if (this.pinch) {
      const touches = [...this.pointers.values()].filter((q) => !q.stick && q.type !== 'mouse');
      if (touches.length === 2) {
        const d = Math.hypot(touches[0].x - touches[1].x, touches[0].y - touches[1].y);
        const Q = this.pinch, y = (touches[0].y + touches[1].y) / 2; Q.dy += y - Q.y; Q.dd += d - Q.d; Q.y0 = Q.y; Q.y = y;
        if (!Q.is && Math.max(Math.abs(Q.dy), Math.abs(Q.dd) * 0.7) > 12) Q.is = Math.abs(Q.dy) > Math.abs(Q.dd) * 0.7 ? 'tilt' : 'zoom'; // v57: both fingers up or down: tilt; apart or together: zoom
        if (Q.is === 'tilt') this.onTilt((y - Q.y0) / window.innerHeight); else if (Q.d > 0) this.onPinch(Q.d / d);
        Q.d = d;
        for (const q of touches) q.moved = true;
      }
    }
  }

  up(e) {
    if (e.pointerType === 'mouse' && e.button === 2) this.blockMouse = false;
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (this.stick && this.stick.id === e.pointerId) { this.stick = null; this.showStick(); return; }
    if (this.pinch && [...this.pointers.values()].filter((q) => !q.stick && q.type !== 'mouse').length < 2) this.pinch = null;
    const moved = Math.hypot(p.x - p.x0, p.y - p.y0);
    if (!p.moved && moved < 14 && performance.now() - p.t0 < 450) this.taps.push({ x: p.x, y: p.y, button: p.button });
  }

  showStick() {
    const el = this.stickEl;
    if (!el) return;
    if (!this.stick) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.style.left = this.stick.x0 + 'px'; el.style.top = this.stick.y0 + 'px';
    el.firstElementChild.style.transform = `translate(${this.stick.dx * 36}px, ${this.stick.dy * 36}px)`;
  }

  /** Screen-space move direction: x right, y down; length 0..1. */
  moveVector() {
    let x = 0, y = 0;
    const k = this.keys;
    const km = this.keymap;
    if (k.has(km.left) || k.has('arrowleft')) x -= 1;
    if (k.has(km.right) || k.has('arrowright')) x += 1;
    if (k.has(km.up) || k.has('arrowup')) y -= 1;
    if (k.has(km.down) || k.has('arrowdown')) y += 1;
    if (x || y) { const l = Math.hypot(x, y); return { x: x / l, y: y / l }; }
    if (this.stick) { const l = Math.hypot(this.stick.dx, this.stick.dy); if (l > 0.15) return { x: this.stick.dx, y: this.stick.dy }; }
    if (this.padMove) return this.padMove; // a controller's left stick (js/gamepad.js)
    return { x: 0, y: 0 };
  }

  /** v43: is the block button held (any of the ways)? */
  blocking() { return this.blockBtn || this.blockMouse || this.padBlock || this.keys.has(this.keymap.block || 'f'); }

  takeTaps() { const t = this.taps; this.taps = []; return t; }
  reset() { this.keys.clear(); this.stick = null; this.taps = []; this.dashQueued = false; this.skillQueued = [false, false, false, false, false, false];
    this.potionQueued = [false, false]; this.auraQueued = false; this.stanceQueued = false; this.blockBtn = this.blockMouse = this.padBlock = false; this.showStick(); }
}
