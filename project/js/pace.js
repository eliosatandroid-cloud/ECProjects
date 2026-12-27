// v77: how often a picture is drawn, so that a phone stays cool. The game itself runs on real time: fewer pictures never make it slower.
//   Limit (Settings > Performance > "FPS limit"): "auto" = 60 on phones and tablets, none on a computer; 30; 60; 0 = none. A picture is shown every 1st, 2nd, 3rd ... beat of the
//   screen, never in an uneven rhythm: 60 on a 90 Hz screen means every 2nd beat (45), on a 120 Hz screen every 2nd (60).
//   Still pictures: while a solo game waits (pause, bag, menus of the village) nothing moves, so the last picture stays, and is only drawn again after a touch, a key or a change.
//   Automatic quality: goes by the limit; see steer().
const QUIET = 1000, AWAKE = 450; // ms: a picture now and then all the same; how long after a touch every picture is drawn

export class Pace {
  constructor() {
    this.beat = 1000 / 60; this.gaps = []; this.rafT = 0; this.k = 1; this.awake = 0; this.drawn = 0; this.state = ''; this.shown = 0; this.work = 0; this.since = 0; this.box = null;
    this.phone = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);
    const poke = () => this.poke(); for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'keyup', 'input', 'resize', 'orientationchange']) window.addEventListener(e, poke, { capture: true, passive: true }); document.addEventListener('visibilitychange', poke);
  }
  poke() { this.awake = performance.now() + AWAKE; }
  /** Pictures a second at most (0: no limit). The slowly turning map behind the title needs no more than 30. */
  limit(S, title) { const v = S.fpsLimit === undefined || S.fpsLimit === 'auto' ? (this.phone ? 60 : 0) : +S.fpsLimit || 0; return title && (this.phone || v) ? Math.min(30, v || 30) : v; }
  /** Called at every beat of the screen: is it time for a picture? last: when the one before was drawn. */
  due(now, last, cap) {
    const gap = now - this.rafT; this.rafT = now; if (gap > 2 && gap < 60) { this.gaps.push(gap); if (this.gaps.length >= 40) { this.gaps.sort((a, b) => a - b); this.beat = this.gaps[8]; this.gaps.length = 0; } }
    this.k = cap ? Math.max(1, Math.ceil(1000 / cap / this.beat - 0.3)) : 1; return this.k === 1 || now - last >= (this.k - 0.5) * this.beat;
  }
  /** Nothing moves in a waiting game: does the picture have to be drawn again? */
  still(now, state) { if (state !== this.state) { this.state = state; this.poke(); } if (now < this.awake || now - this.drawn > QUIET) { this.drawn = now; return false; } return true; }

  /** Automatic quality. Without a limit as before: lower below 38 pictures a second. With a limit: lower as soon as the phone keeps missing it by a quarter (that is how a hot phone shows itself),
   *  and raise it again only after a good while; each time it had to go down again, it waits twice as long. Returns true when q.scale changed. */
  steer(q, dt, cap) {
    const T = (this.k * this.beat) / 1000, low = cap ? Math.max(T * 1.25, 1 / 58) : 1 / 38, good = cap ? T * 1.08 : 1 / 55;
    q.avg = q.avg ? q.avg * 0.95 + dt * 0.05 : dt; q.slow = q.avg > low ? q.slow + dt : 0; q.fast = q.avg < good ? q.fast + dt : 0; q.wait = q.wait || 12; q.up = (q.up || 0) + dt;
    if (q.slow > 3 && q.scale > 0.5) { q.scale = Math.max(0.5, q.scale - 0.15); q.slow = 0; if (q.rose && q.up < 60) q.wait = Math.min(180, q.wait * 2); q.rose = false; return true; }
    if (q.fast > q.wait && q.scale < 1) { q.scale = Math.min(1, q.scale + 0.15); q.fast = 0; q.up = 0; q.rose = true; return true; }
    return false;
  }

  /** The small line with numbers (Settings > Performance > "Show FPS"). */
  meter(on, now, ms, text) {
    if (!on) { if (this.box) { this.box.remove(); this.box = null; } return; }
    if (!this.box) { this.box = document.createElement('div'); this.box.id = 'fps'; document.body.append(this.box); this.since = now; this.shown = 0; this.work = 0; }
    this.shown++; this.work += ms; const t = now - this.since; if (t < 500) return; this.box.textContent = text(Math.round((this.shown * 1000) / t), (this.work / this.shown).toFixed(1)); this.since = now; this.shown = 0; this.work = 0;
  }
}
