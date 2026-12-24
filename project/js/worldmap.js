// v39: the drawing under the world map (mission board): land, woods, hills, river, the dark valley and the rift. Units: 100 across, 62.5 down, as "map" in the region files (y x 0.625).
// The roads and mission nodes are drawn over it by ui.js.
import { $t } from './lang.js';
export const VIEW = { x: -7, y: -2.2, w: 107, h: 66.9 };
let art = null;
const f = (v) => +v.toFixed(2);
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

const pine = (x, y, k, c) => `<path class="tr${c}" d="M${f(x)} ${f(y - 1.5 * k)} l${f(0.72 * k)} ${f(1.1 * k)} h${f(-0.3 * k)} l${f(0.42 * k)} ${f(0.75 * k)} h${f(-1.68 * k)} l${f(0.42 * k)} ${f(-0.75 * k)} h${f(-0.3 * k)} Z"/>`;
const oak = (x, y, k, c) => `<path class="trk" d="M${f(x - 0.1 * k)} ${f(y)} v${f(0.6 * k)} h${f(0.2 * k)} v${f(-0.6 * k)} Z"/><circle class="tr${c}" cx="${f(x)}" cy="${f(y - 0.35 * k)}" r="${f(0.68 * k)}"/>`;
const peak = (x, y, k, snow) => `<path class="mt" d="M${f(x - 2.4 * k)} ${f(y + 1.9 * k)} L${f(x - 0.9 * k)} ${f(y - 0.6 * k)} L${f(x)} ${f(y - 2.5 * k)} L${f(x + 1.1 * k)} ${f(y - 0.4 * k)} L${f(x + 2.4 * k)} ${f(y + 1.9 * k)} Z"/><path class="ms" d="M${f(x)} ${f(y - 2.5 * k)} L${f(x + 1.1 * k)} ${f(y - 0.4 * k)} L${f(x + 2.4 * k)} ${f(y + 1.9 * k)} L${f(x + 0.3 * k)} ${f(y + 1.9 * k)} L${f(x + 0.5 * k)} ${f(y - 0.1 * k)} Z"/>${snow ? `<path class="sn" d="M${f(x - 0.72 * k)} ${f(y - 1 * k)} L${f(x)} ${f(y - 2.5 * k)} L${f(x + 0.8 * k)} ${f(y - 1 * k)} L${f(x + 0.3 * k)} ${f(y - 0.7 * k)} L${f(x)} ${f(y - 1.1 * k)} L${f(x - 0.35 * k)} ${f(y - 0.65 * k)} Z"/>` : ''}`;
const mesa = (x, y, k) => `<path class="me" d="M${f(x - 1.9 * k)} ${f(y + 1.1 * k)} L${f(x - 1.2 * k)} ${f(y - 0.9 * k)} L${f(x + 1.1 * k)} ${f(y - 0.9 * k)} L${f(x + 1.9 * k)} ${f(y + 1.1 * k)} Z"/><path class="md" d="M${f(x + 0.2 * k)} ${f(y - 0.9 * k)} L${f(x + 1.1 * k)} ${f(y - 0.9 * k)} L${f(x + 1.9 * k)} ${f(y + 1.1 * k)} L${f(x + 0.5 * k)} ${f(y + 1.1 * k)} Z"/>`;
const rock = (x, y, k) => `<path class="rk" d="M${f(x - 0.8 * k)} ${f(y + 0.5 * k)} L${f(x - 0.5 * k)} ${f(y - 0.4 * k)} L${f(x + 0.1 * k)} ${f(y - 0.7 * k)} L${f(x + 0.7 * k)} ${f(y - 0.1 * k)} L${f(x + 0.8 * k)} ${f(y + 0.5 * k)} Z"/>`;
const tent = (x, y, k) => `<path class="tn" d="M${f(x - 1 * k)} ${f(y + 0.6 * k)} L${f(x)} ${f(y - 0.8 * k)} L${f(x + 1 * k)} ${f(y + 0.6 * k)} Z"/><path class="tk" d="M${f(x - 0.25 * k)} ${f(y + 0.6 * k)} L${f(x)} ${f(y - 0.3 * k)} L${f(x + 0.25 * k)} ${f(y + 0.6 * k)} Z"/>`;

/** The whole drawing (made once). */
export function mapArt() {
  if (art) return art; const R = rnd(4711), keep = [[12.5, 7.8], [26, 4.8], [24, 16.2], [22, 23.8], [9, 26.9], [5.6, 14.6], [6, 39.4], [19, 43.8], [33, 37.5], [33.5, 24.7], [9.8, 52.9], [31.8, 57.2], [6, 5]];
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
      <pattern id="wm-hatch" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="1.6" stroke="rgba(60,50,30,.18)" stroke-width=".35"/></pattern>
      <radialGradient id="wm-fog" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#d9cdb0" stop-opacity=".2"/><stop offset="1" stop-color="#bfb193" stop-opacity=".85"/></radialGradient>
      <radialGradient id="wm-void"><stop offset="0" stop-color="#140a2c"/><stop offset=".45" stop-color="#3a2378"/><stop offset=".8" stop-color="#6d4fc0" stop-opacity=".7"/><stop offset="1" stop-color="#8f78d0" stop-opacity="0"/></radialGradient>
      <radialGradient id="wm-glow"><stop offset="0" stop-color="#8affc8" stop-opacity=".75"/><stop offset="1" stop-color="#8affc8" stop-opacity="0"/></radialGradient>
      <linearGradient id="wm-val" x1="0" x2="1"><stop offset="0" stop-color="#3c3a48"/><stop offset=".7" stop-color="#2c2840"/><stop offset="1" stop-color="#241a48"/></linearGradient>
    </defs>
    <rect x="-90" y="-60" width="300" height="190" class="paper"/>
    <path class="sea" d="M210 -60 L210 130 L64 130 L66 66 Q70 62 74 58 Q78 55 82 55 Q90 52 88 44 Q86 36 93 31 Q99 26 96 16 Q94 8 100 0 L110 -60 Z"/>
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
    <g class="uncharted"><rect x="47" y="10" width="51" height="47" rx="2" class="fogbox"/><rect x="47" y="10" width="51" height="47" rx="2" fill="url(#wm-hatch)"/>
      <path class="land-sand" d="M54 38 Q60 34 68 38 Q72 44 66 48 Q58 50 54 45 Z"/><g class="art-mt dim">${[[62, 22, 0.8], [65.5, 20.5, 0.9], [69, 22.4, 0.8], [72, 21, 0.75]].map(([x, y, k]) => peak(x, y, k)).join('')}</g>
      <text x="72" y="14" class="unc-title">${$t('Uncharted lands')}</text><text x="72" y="16.6" class="unc-sub">${$t('More of the campaign is on its way')}</text>
      ${[[$t('Frostpeak Pass'), 55, 18], [$t('Sunken Marsh'), 56, 53], [$t('The Black Citadel'), 90, 22]].map(([n, x, y]) => `<g transform="translate(${x} ${y})" class="node fake"><circle r="1.2" class="ring"/><text class="lbl" y="-1.9">${n}</text></g>`).join('')}
    </g>
    <path class="sea-edge" d="M66 66 Q70 62 74 58 Q78 55 82 55 Q90 52 88 44 Q86 36 93 31 Q99 26 96 16 Q94 8 100 0" fill="none"/>`;
  return art;
}
