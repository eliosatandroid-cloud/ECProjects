// v39: the drawing under the world map (mission board): land, woods, hills, river, the dark valley and the rift; v70: the east of it, from the Mesa to the Black Citadel. Units: 100 across, 62.5 down, as "map" in the region files (y x 0.625).
// The roads and mission nodes are drawn over it by ui.js.
export const VIEW = { x: -7, y: -2.2, w: 107, h: 66.9 };
let art = null;
const f = (v) => +v.toFixed(2);
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

const pine = (x, y, k, c) => `<path class="tr${c}" d="M${f(x)} ${f(y - 1.5 * k)} l${f(0.72 * k)} ${f(1.1 * k)} h${f(-0.3 * k)} l${f(0.42 * k)} ${f(0.75 * k)} h${f(-1.68 * k)} l${f(0.42 * k)} ${f(-0.75 * k)} h${f(-0.3 * k)} Z"/>`;
const oak = (x, y, k, c) => `<path class="trk" d="M${f(x - 0.1 * k)} ${f(y)} v${f(0.6 * k)} h${f(0.2 * k)} v${f(-0.6 * k)} Z"/><circle class="tr${c}" cx="${f(x)}" cy="${f(y - 0.35 * k)}" r="${f(0.68 * k)}"/>`;
const peak = (x, y, k, snow) => `<path class="mt" d="M${f(x - 2.4 * k)} ${f(y + 1.9 * k)} L${f(x - 0.9 * k)} ${f(y - 0.6 * k)} L${f(x)} ${f(y - 2.5 * k)} L${f(x + 1.1 * k)} ${f(y - 0.4 * k)} L${f(x + 2.4 * k)} ${f(y + 1.9 * k)} Z"/><path class="ms" d="M${f(x)} ${f(y - 2.5 * k)} L${f(x + 1.1 * k)} ${f(y - 0.4 * k)} L${f(x + 2.4 * k)} ${f(y + 1.9 * k)} L${f(x + 0.3 * k)} ${f(y + 1.9 * k)} L${f(x + 0.5 * k)} ${f(y - 0.1 * k)} Z"/>${snow ? `<path class="sn" d="M${f(x - 0.72 * k)} ${f(y - 1 * k)} L${f(x)} ${f(y - 2.5 * k)} L${f(x + 0.8 * k)} ${f(y - 1 * k)} L${f(x + 0.3 * k)} ${f(y - 0.7 * k)} L${f(x)} ${f(y - 1.1 * k)} L${f(x - 0.35 * k)} ${f(y - 0.65 * k)} Z"/>` : ''}`;
const mesa = (x, y, k) => `<path class="me" d="M${f(x - 1.9 * k)} ${f(y + 1.1 * k)} L${f(x - 1.2 * k)} ${f(y - 0.9 * k)} L${f(x + 1.1 * k)} ${f(y - 0.9 * k)} L${f(x + 1.9 * k)} ${f(y + 1.1 * k)} Z"/><path class="md" d="M${f(x + 0.2 * k)} ${f(y - 0.9 * k)} L${f(x + 1.1 * k)} ${f(y - 0.9 * k)} L${f(x + 1.9 * k)} ${f(y + 1.1 * k)} L${f(x + 0.5 * k)} ${f(y + 1.1 * k)} Z"/>`;
const rock = (x, y, k) => `<path class="rk" d="M${f(x - 0.8 * k)} ${f(y + 0.5 * k)} L${f(x - 0.5 * k)} ${f(y - 0.4 * k)} L${f(x + 0.1 * k)} ${f(y - 0.7 * k)} L${f(x + 0.7 * k)} ${f(y - 0.1 * k)} L${f(x + 0.8 * k)} ${f(y + 0.5 * k)} Z"/>`;
const cactus = (x, y, k) => `<path class="ca" d="M${f(x - 0.16 * k)} ${f(y + 0.7 * k)} v${f(-1.5 * k)} q0 ${f(-0.2 * k)} ${f(0.16 * k)} ${f(-0.2 * k)} q${f(0.16 * k)} 0 ${f(0.16 * k)} ${f(0.2 * k)} v${f(0.7 * k)} h${f(0.22 * k)} v${f(-0.4 * k)} h${f(0.2 * k)} v${f(0.62 * k)} h${f(-0.42 * k)} v${f(0.58 * k)} Z"/>`;
const dune = (x, y, k) => `<path class="du" d="M${f(x - 2.2 * k)} ${f(y + 0.5 * k)} Q${f(x - 0.6 * k)} ${f(y - 1.1 * k)} ${f(x + 0.5 * k)} ${f(y - 0.7 * k)} Q${f(x + 1.4 * k)} ${f(y - 0.1 * k)} ${f(x + 2.3 * k)} ${f(y + 0.5 * k)} Z"/><path class="dd" d="M${f(x + 0.5 * k)} ${f(y - 0.7 * k)} Q${f(x + 1.4 * k)} ${f(y - 0.1 * k)} ${f(x + 2.3 * k)} ${f(y + 0.5 * k)} H${f(x + 0.2 * k)} Q${f(x + 0.9 * k)} ${f(y - 0.1 * k)} ${f(x + 0.5 * k)} ${f(y - 0.7 * k)} Z"/>`;
const reedy = (x, y, k) => `<path class="re" d="M${f(x)} ${f(y)} v${f(-1.1 * k)} M${f(x + 0.3 * k)} ${f(y)} l${f(0.12 * k)} ${f(-0.85 * k)} M${f(x - 0.3 * k)} ${f(y)} l${f(-0.12 * k)} ${f(-0.8 * k)}"/>`;
const mangrove = (x, y, k) => `<path class="trk" d="M${f(x - 0.1 * k)} ${f(y - 0.3 * k)} L${f(x - 0.6 * k)} ${f(y + 0.7 * k)} h${f(0.2 * k)} L${f(x)} ${f(y)} L${f(x + 0.4 * k)} ${f(y + 0.7 * k)} h${f(0.2 * k)} L${f(x + 0.1 * k)} ${f(y - 0.3 * k)} Z"/><ellipse class="trm" cx="${f(x)}" cy="${f(y - 0.75 * k)}" rx="${f(1 * k)}" ry="${f(0.5 * k)}"/>`;
const spire = (x, y, k) => `<path class="cg" d="M${f(x - 0.9 * k)} ${f(y + 1 * k)} L${f(x - 0.45 * k)} ${f(y - 1.4 * k)} L${f(x - 0.05 * k)} ${f(y - 0.5 * k)} L${f(x + 0.3 * k)} ${f(y - 2.1 * k)} L${f(x + 1 * k)} ${f(y + 1 * k)} Z"/><path class="cd" d="M${f(x + 0.3 * k)} ${f(y - 2.1 * k)} L${f(x + 1 * k)} ${f(y + 1 * k)} L${f(x + 0.3 * k)} ${f(y + 1 * k)} Z"/>`;
const wreckHouse = (x, y, k, n) => `<path class="ru" d="M${f(x - 0.8 * k)} ${f(y + 0.7 * k)} V${f(y - (0.5 + (n % 3) * 0.3) * k)} L${f(x - 0.35 * k)} ${f(y - 0.2 * k)} L${f(x)} ${f(y - (1.1 - (n % 2) * 0.4) * k)} L${f(x + 0.4 * k)} ${f(y - 0.5 * k)} L${f(x + 0.8 * k)} ${f(y - (0.9 - (n % 2) * 0.5) * k)} V${f(y + 0.7 * k)} Z"/><path class="rw" d="M${f(x - 0.35 * k)} ${f(y + 0.7 * k)} v${f(-0.6 * k)} h${f(0.35 * k)} v${f(0.6 * k)} Z"/>`;
const tent = (x, y, k) => `<path class="tn" d="M${f(x - 1 * k)} ${f(y + 0.6 * k)} L${f(x)} ${f(y - 0.8 * k)} L${f(x + 1 * k)} ${f(y + 0.6 * k)} Z"/><path class="tk" d="M${f(x - 0.25 * k)} ${f(y + 0.6 * k)} L${f(x)} ${f(y - 0.3 * k)} L${f(x + 0.25 * k)} ${f(y + 0.6 * k)} Z"/>`;

/** The whole drawing (made once). */
export function mapArt() {
  if (art) return art; const R = rnd(4711), keep = [[12.5, 7.8], [26, 4.8], [24, 16.2], [22, 23.8], [9, 26.9], [5.6, 14.6], [6, 39.4], [19, 43.8], [33, 37.5], [33.5, 24.7], [9.8, 52.9], [31.8, 57.2], [6, 5], [43.5, 31.9], [56, 37.5], [57.5, 52], [75, 49.5], [74.5, 34.5], [57.5, 16.5], [74.5, 18.5], [88, 9.5]];
  const free = (x, y, d) => keep.every(([a, b]) => Math.hypot(a - x, (b - y) * 1.1) > d) && !keep.some(([a, b]) => Math.abs(a - x) < 7 && y > b - 5 && y < b - 1.6 && b !== 24.7);
  const river = [[-7, 35.2], [0, 33.6], [6, 34], [10, 31.4], [14, 29.4], [19, 29.6], [24, 30], [28, 27.4], [33.5, 24.7], [38, 22.6], [42, 23.5]]; const dry = (x, y) => river.every(([a, b], i) => { if (!i) return true; const [c, d] = river[i - 1], t = Math.max(0, Math.min(1, ((x - c) * (a - c) + (y - d) * (b - d)) / ((a - c) ** 2 + (b - d) ** 2))); return Math.hypot(c + (a - c) * t - x, d + (b - d) * t - y) > 1.3; });
  // the woods: dense and dark in the middle, lighter towards the edge; drawn from back to front
  const T = []; for (let n = 0; n < 900 && T.length < 190; n++) {
    const a = R() * 6.283, q = Math.sqrt(R()), x = 15 + Math.cos(a) * q * 20, y = 32.5 + Math.sin(a) * q * 14.5; if (x > 31 && y > 32) continue; if (!free(x, y, 2.6) || !dry(x, y) || T.some((t) => Math.hypot(t[0] - x, t[1] - y) < 0.95)) continue;
    const deep = Math.hypot(x - 22, y - 26) < 8.5; T.push([x, y, (deep ? 1.15 : 0.9) + R() * 0.35, deep ? 'd' : R() < 0.5 ? 'a' : 'b', deep || R() < 0.62]);
  }
  for (let n = 0; n < 300 && T.length < 222; n++) { const x = -5 + R() * 15, y = 11 + R() * 9; if (free(x, y, 2.5) && T.every((t) => Math.hypot(t[0] - x, t[1] - y) > 1)) T.push([x, y, 0.95 + R() * 0.3, R() < 0.5 ? 's' : 'a', R() < 0.5]); } // the grove of the shrine
  for (const [x, y] of [[16, 11.4], [18.4, 9.4], [9, 10.8], [3, 9.4], [36.6, 21], [38, 27.6], [40.3, 26], [30, 21.5], [36.5, 29.8], [40, 33], [28.8, 48.4]]) T.push([x, y, 1, R() < 0.5 ? 'a' : 'b', false]);
  T.sort((a, b) => a[1] - b[1]);
  const trees = T.map(([x, y, k, c, p]) => (p ? pine : oak)(x, y, k, c)).join('');
  const rz = (n, x0, y0, w, h, k, fn, d = 2.4) => { let s = ''; const L = []; for (let i = 0, g = 0; i < n && g < 400; g++) { const x = x0 + R() * w, y = y0 + R() * h; if (!free(x, y, d) || L.some((t) => Math.hypot(t[0] - x, t[1] - y) < 1.5 * k)) continue; L.push([x, y]); i++; } L.sort((a, b) => a[1] - b[1]); for (const [x, y] of L) s += fn(x, y, k * (0.8 + R() * 0.5)); return s; };
  const pal = Array.from({ length: 15 }, (_, i) => { const a = 0.45 + i * 0.4; return `<path class="pl" d="M${f(26 + Math.cos(a) * 3.7)} ${f(5.1 + Math.sin(a) * 2.3 + 0.45)} v-.95 l.16 -.22 l.16 .22 v.95 Z"/>`; }).join('');
  const swirl = (r0, turns, off) => { let d = ''; for (let i = 0; i <= 40; i++) { const t = i / 40, a = off + t * turns * 6.283, r = r0 * (1 - t * 0.86); d += `${i ? 'L' : 'M'}${f(31.8 + Math.cos(a) * r)} ${f(57.2 + Math.sin(a) * r * 0.62)} `; } return d; };
  art = `<defs>
      <radialGradient id="wm-storm"><stop offset="0" stop-color="#2c3050" stop-opacity=".75"/><stop offset="1" stop-color="#2c3050" stop-opacity="0"/></radialGradient>
      <radialGradient id="wm-doom"><stop offset="0" stop-color="#6a1018" stop-opacity=".8"/><stop offset=".6" stop-color="#3a0c14" stop-opacity=".5"/><stop offset="1" stop-color="#3a0c14" stop-opacity="0"/></radialGradient>
      <radialGradient id="wm-beam"><stop offset="0" stop-color="#fff2b0" stop-opacity=".9"/><stop offset="1" stop-color="#fff2b0" stop-opacity="0"/></radialGradient>
      <radialGradient id="wm-void"><stop offset="0" stop-color="#140a2c"/><stop offset=".45" stop-color="#3a2378"/><stop offset=".8" stop-color="#6d4fc0" stop-opacity=".7"/><stop offset="1" stop-color="#8f78d0" stop-opacity="0"/></radialGradient>
      <radialGradient id="wm-glow"><stop offset="0" stop-color="#8affc8" stop-opacity=".75"/><stop offset="1" stop-color="#8affc8" stop-opacity="0"/></radialGradient>
      <linearGradient id="wm-val" x1="0" x2="1"><stop offset="0" stop-color="#3c3a48"/><stop offset=".7" stop-color="#2c2840"/><stop offset="1" stop-color="#241a48"/></linearGradient>
    </defs>
    <rect x="-90" y="-60" width="300" height="190" class="paper"/>
    <path class="sea" d="M210 -60 L210 130 L64 130 L66 66 Q70 62 74 58 Q78 55 82 55 Q90 52 88 44 Q86 36 93 31 Q99 26 96 16 Q94 8 100 0 L110 -60 Z"/>
    <path class="land-snow" d="M42 -60 L74 -60 Q72 -8 70 2 Q71 12 67 20 Q61 26 52 25 Q44 23 41 15 Q39 6 40 -4 Z"/>
    <path class="land-sand" d="M44 30 Q51 26.5 60 28.5 Q67 31 66.6 38 Q65 45 56 46.4 Q47 46 43.6 41 Q41.6 35 44 30 Z"/>
    <path class="land-marsh" d="M42 47 Q49 44.6 57 46.6 Q66 47 69 52 Q71 58 67 64 L64 100 L42 100 Q39.6 55 42 47 Z"/>
    <path class="land-crag" d="M66 28 Q73 24.6 81 27 Q87 31 86 38 Q82 43 74 43.4 Q67.6 42 66 37 Q64.6 32 66 28 Z"/>
    <path class="land-ruin" d="M66 11.6 Q73 8.6 81 11 Q86 15 84.4 21 Q80 26 72 25.4 Q66 23.6 65 18.4 Q64.4 14 66 11.6 Z"/>
    <path class="land-black" d="M82 -60 L100 -60 L101 0 Q95 8 95.6 15 Q90 18.6 84 16 Q79.6 11 80.4 4 Z"/>
    <path class="shore" d="M66 66 Q70 62 74 58 Q78 55 82 55 Q90 52 88 44 Q86 36 93 31 Q99 26 96 16 Q94 8 100 0" fill="none"/>
    <path class="land-meadow" d="M-90 -4 Q4 -6 16 1 Q22 6 19 12 Q10 13 -2 11 L-90 12 Z"/>
    <path class="land-hill" d="M17 -3 Q28 -7 38 -1 Q41 5 36 9.4 Q28 11.6 20.4 9.8 Q15.4 5 17 -3 Z"/>
    <path class="land-forest" d="M-90 12 Q4 9.6 12 12.6 Q15 17 22 18 Q31 19 35 24 Q37.6 31 33 36 Q32 44 24 46.6 Q12 49.4 2 46.4 L-90 47 Z"/>
    <path class="land-deep" d="M15 22 Q20 17.6 28 20 Q32.6 25 30 31 Q25 36.4 18 34 Q12 28 15 22 Z"/>
    <path class="land-shrine" d="M-7 13 Q4 9.8 11 13 Q13 17 9 20.4 Q0 22.6 -7 20 Z"/>
    <path class="land-plain" d="M27 33.4 Q36 29.6 42.6 33.4 Q45 40 40 44 Q31 46.4 26 42 Q24.6 37 27 33.4 Z"/>
    <path class="land-rock" d="M-90 48 Q6 45 16 46.6 Q26 45 38 48 Q45 53 43 66 L43 130 L-90 130 Z"/>
    <g class="art-hill">${rz(5, 18.4, -1, 18, 9.4, 1, mesa, 4.1)}${pal}${tent(22.9, 6, 0.8)}${tent(29.3, 5.6, 0.8)}</g>
    <g class="art-mt">${[[29.4, 12.6, 0.95], [33.4, 13.6, 0.8], [20.6, 13.4, 0.8], [25.6, 12, 1.25], [31.4, 15, 1.05], [36, 15.6, 0.7]].map(([x, y, k]) => peak(x, y, k, true)).join('')}</g>
    <path class="riv-b" d="M-90 37 Q-8 37 0 33.6 Q6 34.6 10 31.4 Q14 28.4 19 29.6 Q24 31.4 28 27.4 Q31 24.6 36 23.4 Q40 22.4 44 24"/><path class="riv" d="M-90 37 Q-8 37 0 33.6 Q6 34.6 10 31.4 Q14 28.4 19 29.6 Q24 31.4 28 27.4 Q31 24.6 36 23.4 Q40 22.4 44 24"/>
    <g class="art-tr">${trees}</g>
    <circle cx="5.6" cy="14.6" r="4.6" fill="url(#wm-glow)"/><g class="art-sh"><path d="M8 15.8 h2.6 v-.4 h-2.6 Z M8.3 15.4 v-1.2 h.35 v1.2 Z M9.95 15.4 v-1.2 h.35 v1.2 Z"/><path class="rf" d="M7.8 14.2 L9.3 13 L10.8 14.2 Z"/></g>
    <g class="art-cv"><path class="mt" d="M7.9 41 Q8.2 37.6 10.6 37.4 Q13.2 37.6 13.4 41 Z"/><path class="ho" d="M9.4 41 Q9.5 38.9 10.7 38.8 Q11.9 39 11.9 41 Z"/></g>
    <g class="art-cl">${[[13.6, 45.4], [15.4, 45.9], [17.2, 46.1], [19, 46.2], [20.8, 46.1], [22.6, 45.8], [24.4, 45.4]].map(([x, y], i) => `<path d="M${x - 0.9} ${y} h1.8 l-.2 ${1.5 + (i % 3) * 0.3} h-1.3 Z"/>`).join('')}<path class="tp" d="M12.7 45.4 L14.5 45.4 L16.3 45.9 L21.7 45.9 L23.5 45.6 L25.3 45.4"/></g>
    <g class="art-rk">${rz(13, 27, 32.6, 15, 10.4, 0.95, rock, 2.8)}</g>
    <path class="val" d="M-90 53 L-9 52 L-3 49.6 L1 51 L5 49 L10 50.4 L15 49.2 L19 51 L23 50.6 L26 53.6 L25.4 57 L21 57.6 L17 56 L12 57.4 L7 56 L2 57.6 L-3 56.4 L-90 57.6 Z"/><path class="val-l" d="M-90 53 L-9 52 L-3 49.6 L1 51 L5 49 L10 50.4 L15 49.2 L19 51 L23 50.6 L26 53.6"/>
    <g class="val-s">${[[-3, 53], [1.6, 54.4], [4.6, 52.2], [14.8, 52.4], [18, 54.4], [21.4, 53]].map(([x, y]) => `<path d="M${x} ${y + 1.2} v-1.7 l-.7 -.7 M${x} ${y} l.8 -.9"/>`).join('')}${[[2.6, 51.6], [16.4, 51.2], [20, 52.2]].map(([x, y]) => `<path class="bt" d="M${x - 0.7} ${y} q.35 -.5 .7 0 q.35 -.5 .7 0"/>`).join('')}</g>
    <ellipse cx="31.8" cy="57.2" rx="7" ry="4.5" fill="url(#wm-void)"/><g class="vd"><path d="${swirl(5.6, 1.5, 0.4)}"/><path d="${swirl(5.6, 1.5, 3.54)}"/></g><g class="vs">${[[26.8, 54.6, 0.5], [36.6, 54.4, 0.6], [37.4, 59.6, 0.45], [27, 60.4, 0.55], [31, 52.6, 0.4], [34.6, 61, 0.4]].map(([x, y, k]) => `<path d="M${x} ${f(y - k * 1.4)} l${k} ${f(k * 1.4)} l${-k} ${f(k * 1.4)} l${-k} ${f(-k * 1.4)} Z"/>`).join('')}</g>
    <g class="art-br"><path d="M31.4 22.3 l4.4 4.4 l-1.2 1.2 l-4.4 -4.4 Z" class="dk"/><path class="tw" d="M29.5 22.6 v-2.3 h.4 v.4 h.4 v-.4 h.5 v.4 h.4 v-.4 h.4 v2.3 Z M35.2 29.3 v-2.3 h.4 v.4 h.4 v-.4 h.5 v.4 h.4 v-.4 h.4 v2.3 Z"/></g>
    <g class="art-snow">${[[46, 4, 1.5], [52, 1.6, 1.8], [64.4, 3.4, 1.7], [69.4, 8.4, 1.1], [44, 12.4, 1.2], [49.6, 9.6, 1.6], [66.4, 12.4, 1.2], [45.4, 20, 1], [50.4, 18.4, 1.15], [64.4, 19.4, 1.15], [58.4, 5, 1.4]].map(([x, y, k]) => peak(x, y, k, true)).join('')}${[[52, 21.4], [54, 23], [61, 22.4], [59.4, 24], [63, 24.4], [48.4, 24]].map(([x, y]) => pine(x, y, 0.9, 'w')).join('')}<path class="pass" d="M57.5 24.6 Q55.6 20 57.5 16.5 Q59.6 12 56.6 7.6"/></g>
    <g class="art-dune">${rz(9, 45, 30, 20, 14, 0.95, dune, 3.1)}${[[47.4, 33.4], [63.6, 34.6], [49.4, 43], [61.4, 43.4], [52, 31]].map(([x, y]) => cactus(x, y, 0.85)).join('')}<path class="ob" d="M59.6 41 l.35 -2.8 l.35 -.5 l.35 .5 l.35 2.8 Z M50.2 39.4 l.3 -2.2 l.3 -.4 l.3 .4 l.3 2.2 Z"/><path class="wo" d="M61.2 38.2 q.2 -2.6 1.8 -2.8 q1.7 0 1.9 1.7 q.1 .6 -.5 .7 q-.2 -1.2 -1.3 -1.1 q-.8 .2 -.7 1.5 Z"/></g>
    <g class="art-marsh">${[[47, 50, 2.4, 0.9], [63.4, 49.6, 2.1, 0.8], [50.6, 55.6, 2.8, 1], [62.4, 56.4, 2.6, 0.9], [46.4, 60.4, 2.2, 0.8], [56.6, 60.6, 2.6, 0.9], [66, 60.6, 1.6, 0.7]].map(([x, y, a, b]) => `<ellipse class="po" cx="${x}" cy="${y}" rx="${a}" ry="${b}"/>`).join('')}${[[49.4, 48.6], [44.6, 53.4], [53, 58.4], [65.6, 53.4], [60, 59], [48.6, 63], [63.8, 63], [54.6, 49.4]].map(([x, y]) => mangrove(x, y, 1.15)).join('')}${[[48.8, 51.2], [65.2, 50.6], [52.8, 56.8], [60.4, 57.4], [58.6, 61.6], [48, 61.4]].map(([x, y]) => reedy(x, y, 0.8)).join('')}</g>
    <circle cx="78.6" cy="51.2" r="3" fill="url(#wm-beam)"/><g class="art-shore"><path class="lh" d="M78 53.4 L78.25 50.2 h.7 L79.2 53.4 Z"/><path class="lr" d="M78.17 51.3 l.05 -.6 h.76 l.05 .6 Z M78.06 52.6 l.05 -.6 h.98 l.05 .6 Z M78.1 50.2 L78.6 49.4 L79.1 50.2 Z"/><path class="wk" d="M84.4 49.4 q1.3 1.1 2.9 0 l-.4 1.4 h-2 Z M85.7 49.7 v-2.2 M85.7 47.7 l1 1.3 h-1"/>${[[72.6, 52.4], [71, 54.8], [82, 47], [83.4, 44.4]].map(([x, y]) => `<path class="pt" d="M${x} ${y} q.2 -1 .05 -1.6 M${x + 0.05} ${y - 1.6} q-.7 -.3 -1.1 .3 M${x + 0.05} ${y - 1.6} q.8 -.3 1.1 .3 M${x + 0.05} ${y - 1.6} q-.3 -.7 -.8 -.7 M${x + 0.05} ${y - 1.6} q.3 -.7 .8 -.6"/>`).join('')}</g>
    <g class="art-crag">${[[68.4, 31, 1], [71, 39.6, 1.1], [79.4, 31, 1.15], [82.6, 34.6, 1.3], [80, 39.8, 1.15], [69, 36.4, 0.85], [76, 41, 0.8], [83.6, 39.4, 0.8]].map(([x, y, k]) => spire(x, y, k)).join('')}<ellipse cx="77" cy="32.6" rx="9" ry="5" fill="url(#wm-storm)"/><path class="bo" d="M79.8 25.4 l-1.1 2 h.9 l-1 2.2 M70 26.6 l-.9 1.7 h.8 l-.8 1.8"/></g>
    <g class="art-ruin">${[[69, 14.6, 1], [71.4, 12.6, 1.1], [78.6, 13.6, 1.1], [81.4, 16.6, 1.15], [70, 21.6, 1], [80, 21.4, 1.1], [77, 23.2, 0.95], [68, 18.6, 0.9], [73.4, 23.6, 0.8]].map(([x, y, k], i) => wreckHouse(x, y, k, i)).join('')}</g>
    <ellipse cx="88.6" cy="7.4" rx="9.4" ry="7" fill="url(#wm-doom)"/><g class="art-black"><path d="M82.6 12.6 v-3.6 h.7 v.6 h.7 v-.6 h.7 v1.4 h1.5 v-4.6 l.9 -1.9 l.9 1.9 v1.6 h1.1 v-3.6 l1.3 -2.9 l1.3 2.9 v3.6 h1 v-1.4 l.9 -1.9 l.9 1.9 v4.4 h1.2 v-1.4 h.7 v.6 h.7 v-.6 h.7 v3.6 Z"/><path class="wi" d="M87.4 6.6 h.5 v.9 h-.5 Z M91 4 h.6 v1 h-.6 Z M91 6 h.6 v1 h-.6 Z M94.6 7 h.5 v.9 h-.5 Z"/></g>
    <path class="sea-edge" d="M66 66 Q70 62 74 58 Q78 55 82 55 Q90 52 88 44 Q86 36 93 31 Q99 26 96 16 Q94 8 100 0" fill="none"/>`;
  return art;
}
