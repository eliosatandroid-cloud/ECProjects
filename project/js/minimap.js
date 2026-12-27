// The minimap: the whole field in a small corner box, turned the same way as the camera.
// Rocks, the cavern, towers (yours gold, team mates blue), monsters (red; elites orange, bosses big), heroes, mercenaries (green),
// treasure caches (✦; one that holds a gem: a jewel in the gem's colour), gates about to spawn, the village's stations, and the part of the map on screen.
// Tap it: small -> bigger -> a see-through map over the whole screen -> small (v47; also on a key, see "map" in profile.js).

import { isImageIcon, iconSrc } from './icon.js';
import { saveProfile } from './profile.js';

const ROCK = 1, SIZES = ['', 'big', 'over'];

export class Minimap {
  constructor(canvas, game, tab) {
    this.cv = canvas;
    this.game = game;
    this.tab = tab; // the little button that stays in the corner while the map lies over the screen
    this.ctx = canvas.getContext('2d');
    this.world = null;
    this.base = null; // the still map, one pixel per tile
    this.t = 0;
    this.pics = new Map();
    const tap = (e) => { e.stopPropagation(); e.preventDefault(); this.cycle(); };
    canvas.addEventListener('pointerdown', tap); if (tab) tab.addEventListener('pointerdown', tap);
  }

  get size() { const v = this.game.profile.settings.minimapSize | 0; return v > 0 && v < SIZES.length ? v : 0; }
  cycle() { this.game.profile.settings.minimapSize = (this.size + 1) % SIZES.length; saveProfile(this.game.profile); this.t = 0; }

  /** A new run: paint the still map (ground and rocks) once, and find the borders of what can be walked on (for the see-through map). */
  reset(w) {
    this.world = w;
    const N = w.N, c = document.createElement('canvas');
    c.width = N; c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N);
    const R = w.region.ground || {};
    const hex = (h, d) => { const s = (h || d).replace('#', ''); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; };
    const ground = hex(R.color, '#556b3a'), rock = [38, 40, 46], top = w.heights ? w.heights.top : 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, cell = w.cells[k], o = k * 4, up = top ? w.groundY(w.tx(i), w.tx(j)) / top : 0;
      const col = cell === ROCK || cell === 9 ? rock : cell === 5 ? [58, 128, 180] : cell === 6 ? [18, 20, 26] : cell === 8 ? [64, 42, 32] : ground.map((v) => Math.min(255, v * ((i + j) & 1 ? 0.92 : 1) * (top ? 0.86 + 0.42 * up : 1))); // v16: water, the drop; v47: cliffs, high ground is lighter
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = cell === 7 ? 0 : 255; // (v39: outside the outline)
    }
    g.putImageData(img, 0, 0);
    this.base = c;
    // the see-through map: a breath of colour, and lines where the way ends
    const wall = (i, j) => { if (!w.inGrid(i, j)) return true; const q = w.cells[j * N + i]; return q === ROCK || q >= 5; }, L = this.edges = []; const P = this.water = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (w.cells[j * N + i] === 5) P.push([i, j]);
      if (wall(i, j)) continue;
      if (wall(i - 1, j)) L.push([i, j, i, j + 1]); if (wall(i + 1, j)) L.push([i + 1, j, i + 1, j + 1]);
      if (wall(i, j - 1)) L.push([i, j, i + 1, j]); if (wall(i, j + 1)) L.push([i, j + 1, i + 1, j + 1]);
    }
    this.sheet = null;
    this.t = 0;
  }

  /** A picture for the canvas (or null while it loads). */
  pic(src) {
    const at = iconSrc(src); let q = this.pics.get(at); if (!q) { q = new Image(); q.src = at; this.pics.set(at, q); }
    return q.complete && q.naturalWidth !== 0 ? q : null;
  }

  update(w, dt) {
    const S = this.game.profile.settings, size0 = this.size, over = size0 === 2, off = S.minimap === false, cls = this.cv.classList;
    cls.toggle('hidden', off); if (this.tab) this.tab.classList.toggle('hidden', off || !over);
    if (off || !w) return;
    if (cls.contains('big') !== (size0 === 1)) cls.toggle('big', size0 === 1); if (cls.contains('over') !== over) cls.toggle('over', over);
    if (w !== this.world) this.reset(w);
    this.t -= dt;
    if (this.t > 0) return;
    this.t = over ? 0.03 : 0.12; // (the big one moves with the hero)
    const cv = this.cv, dpr = Math.min(over ? 1.5 : 2, window.devicePixelRatio || 1);
    const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = this.ctx, sc = this.game.scene, me = w.hero;
    const ax = sc.axes(), up = ax.up, right = ax.right;
    const h = w.half, T = w.tile, size = Math.min(W, H), cx = W / 2, cy = H / 2;
    // the corner box shows the whole turned square; the see-through one lies flat like the ground, with the hero in the middle
    const ext = h * (Math.abs(right[0]) + Math.abs(right[1]));
    const near = w.village && !over ? 1.55 : 1, off0 = over ? 1 : 1 - 1 / near; // (the village: closer up, and it slides along with the hero, so its signs stand apart)
    const s = over ? size * 0.0155 : (size * 0.46 * near) / Math.max(1, ext), sy = over ? s * 0.62 : s, X0 = me ? me.x * off0 : 0, Z0 = me ? me.z * off0 : 0;
    const P = (x, z) => [cx + s * (right[0] * (x - X0) + right[1] * (z - Z0)), cy - sy * (up[0] * (x - X0) + up[1] * (z - Z0))];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (over) this.drawSheet(w, P, s, sy, right, up, dpr);
    else { // still map (turned with the camera)
      const o = P(-h, -h);
      ctx.setTransform(s * right[0] * T, -sy * up[0] * T, s * right[1] * T, -sy * up[1] * T, o[0], o[1]);
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.92;
      ctx.drawImage(this.base, 0, 0);
      ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    const grow = over ? 1.35 : size0 === 1 ? 1.15 : 1;
    const dot = (x, z, r, col, ring) => { const p = P(x, z); ctx.beginPath(); ctx.arc(p[0], p[1], r * dpr * grow, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); if (ring) { ctx.lineWidth = dpr; ctx.strokeStyle = ring; ctx.stroke(); } };
    const sq = (x, z, half, col) => { // a tile-sized diamond/square that turns with the map
      const pts = [P(x - half, z - half), P(x + half, z - half), P(x + half, z + half), P(x - half, z + half)];
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    };
    // gates (red when the next wave comes out of them)
    for (const g of w.gates) if (!g.dead) dot(g.x, g.z, g.active ? 3.2 : 2.2, g.active ? (w.waveState.phase === 'break' ? '#ff9a3d' : '#ff4a3d') : '#8a7fb0');
    // cavern (the village has none)
    if (!w.village) for (const c of w.caverns) sq(c.x, c.z, c.half, c.hp < c.maxHp * 0.35 && Math.sin(performance.now() / 160) > 0 ? '#ff5a4a' : '#ffcf5a'); if (w.tomb) sq(w.tomb.x, w.tomb.z, 2, w.tomb.open ? '#7dffd0' : '#6d8a80');
    if (w.chest) sq(w.chest.x, w.chest.z, 2, w.chest.open ? '#8a7a50' : '#ffe14a'); // v73
    for (const d of w.doors || []) for (const k of d.tiles) sq(w.tx(k % w.N), w.tx((k / w.N) | 0), T * 0.5, d.open ? '#6fcf7a' : '#c0382c'); // v70: great gates, open or shut
    for (const c of w.cannons || []) dot(c.x, c.z, 3, c.on ? '#6fe08a' : '#ffa040', '#14100c'); // v74
    // towers
    for (const t of w.towers.values()) sq(t.x, t.z, T * 0.42, t.owner === w.me || !w.coop ? '#4aa8ff' : '#5fe07a');
    // v47: what stands in the village: the mission board, the merchant, the wizard ...
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const q of w.stations || []) {
      const p = P(q.x, q.z), r = (over ? 13 : size0 === 1 ? 11 : 7) * dpr, im = isImageIcon(q.icon) ? this.pic(q.icon) : null;
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(16,18,26,0.88)'; ctx.fill(); ctx.lineWidth = dpr * 1.2; ctx.strokeStyle = '#ffd56a'; ctx.stroke();
      try { if (im) ctx.drawImage(im, p[0] - r * 0.76, p[1] - r * 0.76, r * 1.52, r * 1.52); } catch (err) { /* a browser that cannot draw this kind of picture: the ring alone */ }
      if (!im && !isImageIcon(q.icon)) { ctx.font = `${Math.round(r * 1.2)}px system-ui, sans-serif`; ctx.fillStyle = '#fff'; ctx.fillText(q.icon || '•', p[0], p[1]); }
      if (over) { ctx.font = `600 ${Math.round(12 * dpr)}px system-ui, sans-serif`; ctx.lineWidth = 3 * dpr; ctx.strokeStyle = 'rgba(8,10,16,0.9)'; const y = p[1] + r + 9 * dpr; ctx.strokeText(q.name, p[0], y); ctx.fillStyle = '#ffe7a6'; ctx.fillText(q.name, p[0], y); }
    }
    // caches: a gold star; v47: one that holds a gem is a jewel in the gem's colour, with a white rim and a glow that beats
    for (const q of w.caches || []) {
      const p = P(q.x, q.z);
      if (!q.gem) { ctx.font = `${Math.round(11 * dpr * grow)}px system-ui, sans-serif`; ctx.fillStyle = '#000a'; ctx.fillText('✦', p[0] + dpr, p[1] + dpr); ctx.fillStyle = '#ffe27a'; ctx.fillText('✦', p[0], p[1]); continue; }
      const col = (this.game.data.materials[q.gem] || {}).color || '#ffffff', r = 5.2 * dpr * grow, beat = 0.5 + 0.5 * Math.sin(performance.now() / 190);
      ctx.globalAlpha = 0.25 + 0.4 * beat; ctx.beginPath(); ctx.arc(p[0], p[1], r * (1.35 + 0.35 * beat), 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(p[0], p[1] - r); ctx.lineTo(p[0] + r * 0.8, p[1]); ctx.lineTo(p[0], p[1] + r); ctx.lineTo(p[0] - r * 0.8, p[1]); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.5 * dpr; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    }
    // monsters
    for (const e of w.enemies.values()) if (e.def.part || (e.def.sea && Math.abs(e.z) > w.half)) continue; else if (e.def.gate) { if (e.def.gate === 'main') continue; dot(e.x, e.z, 2.4, '#ffcf5a', '#2a1410'); } else if (e.def.spire) dot(e.x, e.z, 3.6, '#ff7a3a', '#2a1410'); else if (e.def.portal) dot(e.x, e.z, 3.4 + Math.sin(performance.now() / 260) * 0.7, '#b48bff', '#ffffff'); else dot(e.x, e.z, e.carry ? 3 : e.boss ? 3.4 : e.elite ? 2.2 : 1.5, e.carry ? '#ffe066' : e.boss ? '#ff2a2a' : e.elite ? '#ff9a3d' : '#ff5a4a');
    // v47: mercenaries: small and green (grey while one lies on the ground)
    for (const m of (w.minions || new Map()).values()) if (String(m.kind).startsWith('merc:')) dot(m.x, m.z, 2.1, m.down ? '#8d9a8d' : '#4dff7a', '#0b2a14');
    // heroes: team mates, then you on top
    for (const Pl of w.players.values()) { const hh = Pl.hero; if (!hh || hh.dead || Pl.pid === w.me) continue; dot(hh.x, hh.z, 2.6, '#6fd0ff', '#082030'); }
    if (me && !me.dead) dot(me.x, me.z, 3, '#ffffff', '#1a1d26');
    if (over) return;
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
      const corners = [[0, 0], [r.cssW, 0], [r.cssW, r.cssH], [0, r.cssH]].map(([x, y]) => { const g = r.unprojectGround(x, y); return P(g.x, g.z); });
      ctx.beginPath(); ctx.moveTo(corners[0][0], corners[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(corners[i][0], corners[i][1]); ctx.closePath();
      ctx.lineWidth = dpr; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
    }
  }

  /** The still part of the see-through map: drawn once for each way the camera looks, then only moved about. */
  drawSheet(w, P, s, sy, right, up, dpr) {
    const h = w.half, T = w.tile, cs = [P(-h, -h), P(h, -h), P(h, h), P(-h, h)], x0 = Math.min(...cs.map((p) => p[0])), y0 = Math.min(...cs.map((p) => p[1]));
    const key = `${s.toFixed(3)},${right[0].toFixed(3)},${right[1].toFixed(3)}`;
    if (!this.sheet || this.sheetKey !== key) {
      const pad = 4, c = this.sheet || (this.sheet = document.createElement('canvas')); this.sheetKey = key;
      c.width = Math.ceil(Math.max(...cs.map((p) => p[0])) - x0) + pad * 2; c.height = Math.ceil(Math.max(...cs.map((p) => p[1])) - y0) + pad * 2;
      const g = c.getContext('2d'), Q = (i, j) => { const p = P(-h + i * T, -h + j * T); return [p[0] - x0 + pad, p[1] - y0 + pad]; }, o = Q(0, 0);
      g.setTransform(s * right[0] * T, -sy * up[0] * T, s * right[1] * T, -sy * up[1] * T, o[0], o[1]); g.imageSmoothingEnabled = false; g.globalAlpha = 0.2; g.drawImage(this.base, 0, 0);
      g.globalAlpha = 0.28; g.fillStyle = '#4db4ff'; for (const [i, j] of this.water) g.fillRect(i, j, 1.02, 1.02);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineCap = 'round';
      for (const [wd, col] of [[4 * dpr, 'rgba(6,8,14,0.62)'], [1.7 * dpr, 'rgba(214,228,255,0.92)']]) { g.beginPath(); for (const [a, b, i, j] of this.edges) { const p = Q(a, b), q = Q(i, j); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } g.lineWidth = wd; g.strokeStyle = col; g.stroke(); }
    }
    this.ctx.drawImage(this.sheet, Math.round(x0) - 4, Math.round(y0) - 4);
  }
}
