// v74: the world map of Act 2, west of the Eastlands: the Black Sea in the north, its harbour, and the three elemental kingdoms, all of them overrun.
// Units and style as in worldmap.js; the roads and missions are drawn over it by ui.js. Colours: "Act 2" in style.css.
import { $t } from './lang.js';
const f = (v) => +v.toFixed(2);
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const peak = (x, y, k, c) => `<path class="k2-mt" d="M${f(x - 2.4 * k)} ${f(y + 1.9 * k)} L${f(x - 0.9 * k)} ${f(y - 0.6 * k)} L${f(x)} ${f(y - 2.5 * k)} L${f(x + 1.1 * k)} ${f(y - 0.4 * k)} L${f(x + 2.4 * k)} ${f(y + 1.9 * k)} Z"/><path class="k2-${c}" d="M${f(x - 0.72 * k)} ${f(y - k)} L${f(x)} ${f(y - 2.5 * k)} L${f(x + 0.8 * k)} ${f(y - k)} L${f(x + 0.3 * k)} ${f(y - 0.6 * k)} L${f(x)} ${f(y - 1.1 * k)} L${f(x - 0.35 * k)} ${f(y - 0.6 * k)} Z"/>`;
const castle = (x, y, k, c) => `<g class="k2-castle ${c}" transform="translate(${x} ${y}) scale(${k})"><path d="M-3.4 2 V-.6 h.6 v.5 h.5 v-.5 h.6 v.5 h.5 v-1.9 l.9 -1.7 l.9 1.7 v1 h.7 v-2.7 l1.1 -2.1 l.5 1 l-.3 .5 l.8 .8 v2.5 h.6 v-.9 l.9 -1.7 l.4 .8 l-.3 .6 l.7 .6 v3 h.5 v-.5 h.6 v1 Z"/><path class="w" d="M-1.6 .4 h.5 v.9 h-.5 Z M.7 -1.6 h.5 v.9 h-.5 Z M.7 .3 h.5 v.9 h-.5 Z M2.5 -.3 h.5 v.8 h-.5 Z"/></g>`;
const cloud = (x, y, k) => `<path class="k2-cloud" d="M${f(x - 3 * k)} ${f(y)} q${f(-1.3 * k)} ${f(-1.4 * k)} ${f(0.7 * k)} ${f(-1.6 * k)} q${f(0.3 * k)} ${f(-1.5 * k)} ${f(1.9 * k)} ${f(-1 * k)} q${f(1.2 * k)} ${f(-1.1 * k)} ${f(2 * k)} ${f(0.3 * k)} q${f(1.9 * k)} ${f(-0.3 * k)} ${f(1.3 * k)} ${f(1.5 * k)} q${f(-0.5 * k)} ${f(1 * k)} ${f(-1.7 * k)} ${f(0.8 * k)} Z"/>`;
const wave = (x, y, k) => `<path class="k2-wv" d="M${f(x)} ${f(y)} q${f(0.7 * k)} ${f(-0.7 * k)} ${f(1.4 * k)} 0 q${f(0.7 * k)} ${f(-0.7 * k)} ${f(1.4 * k)} 0"/>`;
const dead = (x, y, k) => `<path class="k2-dead" d="M${f(x)} ${f(y + 0.8 * k)} v${f(-1.7 * k)} M${f(x)} ${f(y - 0.1 * k)} l${f(-0.6 * k)} ${f(-0.7 * k)} M${f(x)} ${f(y - 0.4 * k)} l${f(0.6 * k)} ${f(-0.7 * k)}"/>`;
const COAST = 'M-90 24 Q-20 26 -8 20.6 Q0 17 9 20.4 Q16 23.4 24 20 Q33 16.6 40 20.4 Q46 24.4 51 21.6 Q53.6 18.8 57.6 19.4 Q62 21.6 66.6 24.6 Q73 27 81 23.4 Q88 20 97 23.6 Q104 26 210 25';

export function mapArt2() {
  const R = rnd(9173); let waves = '', trees = '';
  for (let i = 0; i < 58; i++) { const x = -6 + R() * 106, y = -2 + R() * 19; if (Math.hypot(x - 77, y - 9.7) < 5.5 || Math.hypot(x - 24, y - 7) < 5) continue; waves += wave(x, y, 0.6 + R() * 0.5); }
  const T = []; for (let i = 0; i < 90; i++) { const x = -5 + R() * 104, y = 27 + R() * 33; if ([[19, 43, 12], [50, 47, 12], [81, 42, 12], [56, 20, 6]].some(([a, b, d]) => Math.hypot(a - x, b - y) < d)) continue; T.push([x, y, 0.8 + R() * 0.5]); } T.sort((a, b) => a[1] - b[1]); for (const q of T) trees += dead(...q);
  const lava = 'M14.4 38.6 Q16 42 13 45 Q9 48.6 11 53 M15.6 38.6 Q20 42 23 43.6 Q28 46 27 51', bolt = (x, y, k) => `<path class="k2-bolt" d="M${x} ${y} l${f(-1.1 * k)} ${f(2 * k)} h${f(0.9 * k)} l${f(-1 * k)} ${f(2.2 * k)} l${f(2.2 * k)} ${f(-2.9 * k)} h${f(-0.9 * k)} l${f(0.9 * k)} ${f(-1.3 * k)} Z"/>`;
  return `<defs>
      <radialGradient id="k2-fire"><stop offset="0" stop-color="#ff7a2a" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient>
      <radialGradient id="k2-ice"><stop offset="0" stop-color="#e8fbff" stop-opacity=".95"/><stop offset="1" stop-color="#e8fbff" stop-opacity="0"/></radialGradient>
      <radialGradient id="k2-volt"><stop offset="0" stop-color="#8a6cff" stop-opacity=".6"/><stop offset="1" stop-color="#8a6cff" stop-opacity="0"/></radialGradient>
      <radialGradient id="k2-deep"><stop offset="0" stop-color="#050a12" stop-opacity=".85"/><stop offset="1" stop-color="#050a12" stop-opacity="0"/></radialGradient>
      <linearGradient id="k2-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1c2a"/><stop offset=".7" stop-color="#1c3a4c"/><stop offset="1" stop-color="#3a6676"/></linearGradient>
    </defs>
    <rect x="-90" y="-60" width="300" height="190" class="paper"/>
    <rect x="-90" y="-60" width="300" height="190" class="k2-land"/>
    <path class="k2-ember" d="M-90 34 Q-6 31 6 32.6 Q20 30 31 34.6 Q36 42 32 51 Q30 60 34 130 L-90 130 Z"/>
    <path class="k2-frost" d="M34 36 Q44 31.6 57 34 Q66 37 65 46 Q63.6 55 68 60 L70 130 L34 130 Q30 60 32.6 50 Q36 42 34 36 Z"/>
    <path class="k2-storm" d="M67 34 Q78 29.4 92 32 Q104 32 210 34 L210 130 L70 130 L68 60 Q64 54 65.6 46 Q66.6 39 67 34 Z"/>
    <path d="${COAST} L210 -60 L-90 -60 Z" fill="url(#k2-sea)"/><path class="k2-shore" d="${COAST}"/>
    <ellipse cx="24" cy="7" rx="9" ry="5.4" fill="url(#k2-deep)"/><g class="k2-whirl"><path d="M19 7 q5 -4.4 10 0 q-5 4 -8.4 .3 q3.4 -2.6 6.4 -.2 q-3 2 -4.6 .2"/></g>
    <g>${waves}</g>
    <g class="k2-arm"><path d="M66 13.4 q-1.6 -5.4 1.2 -7.4 q2.6 -1.2 2.2 1.4 q-.8 .8 -1.2 -.2 q-1.4 1.8 .2 6.2 Z"/><path d="M87.6 14.6 q2 -4.8 -.4 -7 q-2.4 -1.6 -2.2 1 q.6 1 1.2 0 q1 2 -.8 6 Z"/><path d="M71.4 5 q-1 -3 .8 -4.2 q1.6 -.6 1.4 .9 q-.6 .5 -.8 -.1 q-.7 1.1 .2 3.4 Z"/></g>
    <g class="k2-ship" transform="translate(81.6 7.4) scale(1.05)"><path d="M-3.2 1 h6.6 l1 -1 l-.6 2.4 q-.4 .8 -1.4 .8 h-4 q-1.2 0 -1.6 -2.2 Z"/><path class="s" d="M-1.6 .6 v-3.4 q2 1.4 0 3.2 M.5 .6 v-4.6 q2.6 2 0 4.4 M2.4 .6 v-3 q1.7 1.2 0 2.8"/><path class="m" d="M-1.6 1 v-4.2 M.5 1 v-5.5 M2.4 1 v-3.8"/></g>
    <g class="k2-harbour"><path d="M53.6 21.6 h1 v-3 h.7 v3 h3 v-3.4 h.7 v3.4 h1.2 v.9 h-6.6 Z"/><path class="r" d="M51 24.6 l1.3 -1.3 l1.3 1.3 v1.3 h-2.6 Z M60.2 24.2 l1.2 -1.2 l1.2 1.2 v1.2 h-2.4 Z M54.6 26.4 l1.1 -1.1 l1.1 1.1 v1.1 h-2.2 Z"/></g>
    <g>${trees}</g>
    <ellipse cx="16" cy="40" rx="15" ry="10" fill="url(#k2-fire)"/><g>${[[5, 38, 1], [26, 37.6, 0.9], [2, 49, 1.1], [30, 50, 0.8]].map(([x, y, k]) => peak(x, y, k, 'hot')).join('')}<path class="k2-mt" d="M8.4 45 L12.6 37.6 L14 38.8 L15.6 38.2 L17.2 37.4 L22 45 Z"/><path class="k2-lava" d="${lava}"/></g>${castle(24.6, 45.4, 0.92, 'e')}
    <ellipse cx="50" cy="46" rx="15" ry="10.6" fill="url(#k2-ice)"/><g>${[[41, 39.6, 1], [58.6, 39, 1.15], [38.4, 50, 0.9], [61, 51.4, 1], [46, 36.6, 0.8]].map(([x, y, k]) => peak(x, y, k, 'snow')).join('')}</g>${castle(50, 47, 1, 'i')}
    <ellipse cx="82" cy="42" rx="17" ry="11" fill="url(#k2-volt)"/><g>${[[73, 40, 1], [91.4, 39, 1.2], [76, 52, 0.9], [95, 50, 1]].map(([x, y, k]) => peak(x, y, k, 'volt')).join('')}</g>${castle(83, 44.6, 0.98, 'v')}${bolt(76.6, 34.6, 0.9)}${bolt(88.6, 33.6, 1.05)}${bolt(93, 43, 0.7)}
    <g>${[[13, 32.6, 1.3], [24, 35.6, 1.1], [47, 34.4, 1.2], [56.6, 36, 1], [77, 33.4, 1.3], [88, 32, 1.2], [36, 56.6, 1.1], [68, 57, 1.2]].map((q) => cloud(...q)).join('')}</g>
    <g class="k2-name">${[[17, 57, $t('Kingdom of Embers')], [50, 58.6, $t('Kingdom of Frost')], [83, 56, $t('Kingdom of Storms')], [40, 10.6, $t('The Black Sea')]].map(([x, y, s], i) => `<text class="${i === 3 ? 'sea' : ''}" x="${x}" y="${y}">${s}</text>`).join('')}${[[17, 59, ''], [50, 60.6, ''], [83, 58, '']].map(([x, y]) => `<text class="sub" x="${x}" y="${y}">${$t('overrun')}</text>`).join('')}</g>
    <g class="k2-east"><path d="M91.6 3.4 h4.6 v-1.1 l2.4 1.9 l-2.4 1.9 v-1.1 h-4.6 Z"/><text x="94.6" y="8">${$t('Eastlands')}</text></g>`;
}
