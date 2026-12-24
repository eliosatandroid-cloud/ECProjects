// Controllers (v12): any pad the browser sees as a "standard" gamepad (Xbox, PlayStation, Switch Pro, most others).
// In battle:
//   left stick: move · A / Cross: dodge · X / Square: skill 1 · Y / Triangle: skill 2 · B / Circle: skill 3
//   RB / R1: skill 4 · LB / L1: aura on / off · LT / L2: health potion · RT / R2: mana potion
//   right stick (pushed any way, or pressed): block while held
//   D-pad left / right: turn the view · D-pad up: call the next wave · D-pad down: repair all
//   Back / Select / Share: build mode · Start / Options: pause · in the village, A opens the board, shop, wizard or tavern you stand next to
// Build mode: the chosen tower's ghost sits two tiles in front of the hero; A builds it there, LB / RB pick another
//   tower, B or Back leaves build mode.
// Menus (and the level-up grid): the left stick or D-pad moves between buttons, A presses, B goes back.
import { $t } from './lang.js';

const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

export class Gamepads {
  constructor(game) {
    this.game = game;
    this.prev = [];
    this.connected = false;
    this.navT = 0; // menu: time until the held stick moves the focus again
    this.focus = null;
    window.addEventListener('gamepadconnected', (e) => { this.connected = true; this.game.ui.toast($t('Controller connected'), $t('{0} · see Settings → Controls', (e.gamepad.id || '').replace(/\(.*\)/, '').trim().slice(0, 40)), 2.4); document.body.classList.add('pad'); });
    window.addEventListener('gamepaddisconnected', () => { this.connected = [...(navigator.getGamepads ? navigator.getGamepads() : [])].some(Boolean); if (!this.connected) document.body.classList.remove('pad'); });
  }

  /** The first pad with something pressed or held (or simply the first). */
  pad() {
    const list = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    return list.find((p) => p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > 0.3)) || list[0] || null;
  }

  rumble(strong = 0.5, ms = 160) {
    const S = this.game.profile.settings; if (S.padRumble === false) return;
    const p = this.pad(); const a = p && p.vibrationActuator;
    try { if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }); } catch (e) { /* not supported */ }
  }

  /** Called every frame. */
  poll(dt) {
    const S = this.game.profile.settings;
    const p = this.connected && S.gamepad !== false ? this.pad() : null;
    const inp = this.game.input;
    if (!p) { inp.padMove = null; inp.padBlock = false; return; }
    const now = p.buttons.map((b) => b.pressed || b.value > 0.5);
    const before = this.prev || [];
    const hit = (k) => now[k] && !before[k]; // pressed this frame
    this.prev = now;
    const dz = S.padDeadzone || 0.2;
    let lx = p.axes[0] || 0, ly = p.axes[1] || 0;
    const l = Math.hypot(lx, ly);
    if (l < dz) { lx = 0; ly = 0; } else { const k = Math.min(1, (l - dz) / (1 - dz)) / l; lx *= k; ly *= k; }
    const g = this.game, ui = g.ui;
    const inMenu = g.state !== 'play' || ui.lvOpen || ui.popOpen;
    if (inMenu) { inp.padMove = null; inp.padBlock = false; this.menu(dt, hit, now, lx, ly); return; }
    this.clearFocus();
    inp.padMove = lx || ly ? { x: lx, y: ly } : null;
    if (g.buildMode) { // build mode
      this.buildGhost();
      if (hit(BTN.A)) this.buildHere();
      if (hit(BTN.LB) || hit(BTN.RB)) this.cycleTower(hit(BTN.RB) ? 1 : -1);
      if (hit(BTN.B) || hit(BTN.BACK)) { ui.closePanel(); g.buildMode = null; }
      if (hit(BTN.START)) g.pause();
      return;
    }
    if (hit(BTN.A)) { if (g.world && g.world.village && g.nearStation()) g.interact(); else inp.dashQueued = true; } // in the village, A talks to whoever you stand next to
    inp.padBlock = now[BTN.RS] || Math.hypot(p.axes[2] || 0, p.axes[3] || 0) > 0.5; // v43
    { const at = ui.ring.page() * 3; if (hit(BTN.X)) inp.skillQueued[at] = true; if (hit(BTN.Y)) inp.skillQueued[at + 1] = true; if (hit(BTN.B)) inp.skillQueued[at + 2] = true; } // the three on the ring (v49)
    if (hit(BTN.RB)) ui.ring.turn(1);
    if (hit(BTN.LB)) inp.auraQueued = true;
    if (hit(BTN.LT)) inp.potionQueued[0] = true;
    if (hit(BTN.RT)) inp.potionQueued[1] = true;
    if (hit(BTN.LEFT)) g.rotate(-1);
    if (hit(BTN.RIGHT)) g.rotate(1);
    if (hit(BTN.UP)) g.callEarly();
    if (hit(BTN.DOWN)) document.getElementById('repair-btn') && document.getElementById('repair-btn').click();
    if (hit(BTN.BACK)) g.toggleBuild();
    if (hit(BTN.START)) g.pause();
  }

  /* ------------------------------------------------------------ build mode with a pad */
  frontTile() {
    const w = this.game.world, h = w && w.hero; if (!h) return null;
    const d = w.tile * 2;
    const i = w.tileOf(h.x + Math.cos(h.face) * d), j = w.tileOf(h.z + Math.sin(h.face) * d);
    return w.inGrid(i, j) ? { i, j } : null;
  }
  buildGhost() {
    const g = this.game, t = this.frontTile(); if (!t || !g.buildMode) return;
    let hv = g.selFor(t.i, t.j);
    if (!hv.tower) { const d = g.data.towers[g.buildMode.type]; hv = { ...hv, ghost: d.id, range: d.attack ? d.attack.range : 0 }; }
    g.scene.hover = hv;
  }
  buildHere() {
    const g = this.game, t = this.frontTile(); if (!t) return;
    const [sx, sy] = g.scene.prj(g.world.tx(t.i), 0, g.world.tx(t.j));
    g.input.taps.push({ x: sx, y: sy, button: 0 });
  }
  cycleTower(dir) {
    const g = this.game, list = Object.values(g.data.towers).filter((t) => !t.hidden).sort((a, b) => (a.order || 0) - (b.order || 0));
    const k = Math.max(0, list.findIndex((t) => t.id === g.buildMode.type));
    const next = list[(k + dir + list.length) % list.length];
    g.buildMode = { type: next.id }; g.lastBuild = next.id;
    g.ui.panelKey = ''; g.ui.toast(`${next.icon && !/\.(svg|png|jpe?g|webp|gif)$/i.test(next.icon) ? next.icon : ''} ${next.name}`, $t('A: build in front of your hero'), 1);
  }

  /* ------------------------------------------------------------ menus: move the focus between buttons */
  focusables() {
    const root = document.querySelector('#lvup:not(.hidden)') || document.querySelector('#pause:not(.hidden)') || document.querySelector('.modal:not(.hidden)') || document.querySelector('.screen.show') || document.body;
    return [...root.querySelectorAll('button, [data-col], select, input, .branch, .node, [data-go], .region, .slot, [tabindex]')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !el.disabled && getComputedStyle(el).visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight; });
  }
  clearFocus() { if (this.focus) { this.focus.classList.remove('pad-focus'); this.focus = null; } }
  setFocus(el) { this.clearFocus(); this.focus = el; if (el) { el.classList.add('pad-focus'); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
  menu(dt, hit, now, lx, ly) {
    const els = this.focusables();
    if (!els.length) return;
    if (!this.focus || !els.includes(this.focus)) this.setFocus(els.find((e) => e.classList.contains('primary')) || els[0]);
    let dx = 0, dy = 0;
    if (now[BTN.LEFT]) dx = -1; else if (now[BTN.RIGHT]) dx = 1; else if (Math.abs(lx) > 0.5) dx = Math.sign(lx);
    if (now[BTN.UP]) dy = -1; else if (now[BTN.DOWN]) dy = 1; else if (Math.abs(ly) > 0.5) dy = Math.sign(ly);
    this.navT -= dt;
    if ((dx || dy) && this.navT <= 0) {
      this.navT = this.navHeld ? 0.12 : 0.3; this.navHeld = true;
      const a = this.focus.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      let best = null, bd = 1e9;
      for (const el of els) {
        if (el === this.focus) continue;
        const r = el.getBoundingClientRect(), x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay;
        const along = dx ? x * dx : y * dy, across = dx ? Math.abs(y) : Math.abs(x);
        if (along <= 4) continue;
        const d = along + across * 2.2;
        if (d < bd) { bd = d; best = el; }
      }
      if (best) this.setFocus(best);
    } else if (!dx && !dy) { this.navHeld = false; this.navT = 0; }
    if (hit(BTN.A) && this.focus) {
      const el = this.focus;
      if (el.tagName === 'INPUT' && el.type === 'checkbox') { el.checked = !el.checked; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
      else if (el.tagName === 'SELECT') { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
      else if (el.tagName === 'INPUT' && el.type === 'range') { const v = Math.min(+el.max, +el.value + +(el.step || 0.1)); el.value = v >= +el.max && +el.value >= +el.max ? el.min : v; el.dispatchEvent(new Event('input', { bubbles: true })); }
      else { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); el.click(); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); }
    }
    if (hit(BTN.B)) {
      const g = this.game;
      if (g.ui.popOpen) { g.ui.closePortals(); return; }
      if (g.ui.lvOpen) { g.ui.closeLevelUp(false); return; }
      if (g.state === 'paused') { g.resume(); return; }
      const back = document.querySelector('.screen.show .btn.back, .screen.show [data-go="title"]');
      if (back) back.click();
    }
    if (hit(BTN.START) && this.game.state === 'paused') this.game.resume();
  }
}
