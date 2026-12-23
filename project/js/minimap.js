// The minimap: the whole field in a small corner box, turned the same way as the camera.
// Rocks, the cavern, towers (yours gold, team mates blue), monsters (red; elites orange, bosses big),
// heroes, treasure caches (✦), gates about to spawn, and the part of the map on screen.
// Tap it to make it bigger (tap again for small).

const ROCK = 1;

export class Minimap {
  constructor(canvas, game) {
    this.cv = canvas;
    this.game = game;
    this.ctx = canvas.getContext('2d');
    this.world = null;
    this.base = null; // the still map, one pixel per tile
    this.t = 0;
    canvas.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); canvas.classList.toggle('big'); this.t = 0; });
  }

  /** A new run: paint the still map (ground and rocks) once. */
  reset(w) {
    this.world = w;
    const N = w.N, c = document.createElement('canvas');
    c.width = N; c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N);
    const R = w.region.ground || {};
    const hex = (h, d) => { const s = (h || d).replace('#', ''); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; };
    const ground = hex(R.color, '#556b3a'), rock = [38, 40, 46];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, cell = w.cells[k], o = k * 4;
      const col = cell === ROCK ? rock : cell === 5 ? [58, 128, 180] : cell === 6 ? [18, 20, 26] : ground.map((v) => v * ((i + j) & 1 ? 0.92 : 1)); // v16: water, the drop
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = cell === 7 ? 0 : 255; // (v39: outside the outline)
    }
    g.putImageData(img, 0, 0);
    this.base = c;
    this.t = 0;
  }

  update(w, dt) {
    const S = this.game.profile.settings;
    this.cv.classList.toggle('hidden', S.minimap === false);
    if (S.minimap === false || !w) return;
    if (w !== this.world) this.reset(w);
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.12;
    const cv = this.cv, dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = Math.round(cv.clientWidth * dpr);
    if (!size) return;
    if (cv.width !== size) { cv.width = size; cv.height = size; }
    const ctx = this.ctx, sc = this.game.scene;
    const ax = sc.axes(), up = ax.up, right = ax.right;
    const h = w.half, T = w.tile, cx = size / 2, cy = size / 2;
    // fit the turned square inside the box
    const ext = h * (Math.abs(right[0]) + Math.abs(right[1]));
    const s = (size * 0.46) / Math.max(1, ext);
    const P = (x, z) => [cx + s * (right[0] * x + right[1] * z), cy - s * (up[0] * x + up[1] * z)];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    // still map (turned with the camera)
    ctx.setTransform(s * right[0] * T, -s * up[0] * T, s * right[1] * T, -s * up[1] * T, cx + s * (right[0] * -h + right[1] * -h), cy - s * (up[0] * -h + up[1] * -h));
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.92;
    ctx.drawImage(this.base, 0, 0);
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const dot = (x, z, r, col, ring) => { const p = P(x, z); ctx.beginPath(); ctx.arc(p[0], p[1], r * dpr, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); if (ring) { ctx.lineWidth = dpr; ctx.strokeStyle = ring; ctx.stroke(); } };
    const sq = (x, z, half, col) => { // a tile-sized diamond/square that turns with the map
      const pts = [P(x - half, z - half), P(x + half, z - half), P(x + half, z + half), P(x - half, z + half)];
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    };
    // gates (red when the next wave comes out of them)
    for (const g of w.gates) if (!g.dead) dot(g.x, g.z, g.active ? 3.2 : 2.2, g.active ? (w.waveState.phase === 'break' ? '#ff9a3d' : '#ff4a3d') : '#8a7fb0');
    // cavern
    for (const c of w.caverns) sq(c.x, c.z, c.half, c.hp < c.maxHp * 0.35 && Math.sin(performance.now() / 160) > 0 ? '#ff5a4a' : '#ffcf5a'); if (w.tomb) sq(w.tomb.x, w.tomb.z, 2, w.tomb.open ? '#7dffd0' : '#6d8a80');
    // towers
    for (const t of w.towers.values()) sq(t.x, t.z, T * 0.42, t.owner === w.me || !w.coop ? '#e8c46a' : '#6fb7ff');
    // caches
    ctx.font = `${Math.round(11 * dpr)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const q of w.caches || []) { const p = P(q.x, q.z); ctx.fillStyle = '#000a'; ctx.fillText('✦', p[0] + dpr, p[1] + dpr); ctx.fillStyle = '#ffe27a'; ctx.fillText('✦', p[0], p[1]); }
    // monsters
    for (const e of w.enemies.values()) if (e.def.portal) dot(e.x, e.z, 3.4 + Math.sin(performance.now() / 260) * 0.7, '#b48bff', '#ffffff'); else dot(e.x, e.z, e.carry ? 3 : e.boss ? 3.4 : e.elite ? 2.2 : 1.5, e.carry ? '#ffe066' : e.boss ? '#ff2a2a' : e.elite ? '#ff9a3d' : '#ff5a4a');
    // heroes: team mates, then you on top
    for (const Pl of w.players.values()) { const hh = Pl.hero; if (!hh || hh.dead || Pl.pid === w.me) continue; dot(hh.x, hh.z, 2.6, '#6fd0ff', '#082030'); }
    const me = w.hero;
    if (me && !me.dead) dot(me.x, me.z, 3, '#ffffff', '#1a1d26');
    // north (v12): an N on the edge of the box towards the map's north (the map turns with the camera)
    if (S.minimapNorth !== false) {
      const c0 = P(0, 0), c1 = P(0, -h); let dx = c1[0] - c0[0], dy = c1[1] - c0[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const rr = size / 2 - 9 * dpr, nx = cx + dx * rr, ny = cy + dy * rr;
      ctx.beginPath(); ctx.arc(nx, ny, 7.5 * dpr, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,12,18,0.85)'; ctx.fill();
      ctx.font = `bold ${Math.round(10 * dpr)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ff6b5a'; ctx.fillText('N', nx, ny + 0.5 * dpr);
    }
    // what the screen shows
    const r = sc.r;
    if (r && r.cssW) {
      const corners = [[0, 0], [r.cssW, 0], [r.cssW, r.cssH], [0, r.cssH]].map(([x, y]) => { const g = sc.groundAt(x, y); return P(g.x, g.z); });
      ctx.beginPath(); ctx.moveTo(corners[0][0], corners[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(corners[i][0], corners[i][1]); ctx.closePath();
      ctx.lineWidth = dpr; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
    }
  }
}
