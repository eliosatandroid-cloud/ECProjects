#!/usr/bin/env python3
"""v73: the powder cart of the Black Citadel, its main gate, the winches behind the inner gates, the throne and the treasure chest.
   python3 tools/gen_v73.py   (then node tools/build.js)      It writes data/models/*.json. +X is forward, +Z to the right."""
import math, os
from gen_foes import *
import gen_props as G0
import gen_v72 as V
M.clear()
C, S_ = math.cos, math.sin
RED, WD, WD2, IRON, GOLD, HB, HB2, SOCK = V.RED, V.WD, V.WD2, V.IRON, V.GOLD, V.HB, V.HB2, V.SOCK
BW, BW2, BW3 = V.BW, V.BW2, V.BW3

# ------------------------------------------------------------------ the powder cart (2 x 2 tiles); it is drawn as a body that moves: legs and wheels turn
def wheel(n, x, z, r):
    return K('w' + n, 'wheel', (x, r, z), [P('torus', (0, 0, 0), WD2, radius=r * .9, tube=.06, detail=14), cyl(0, 0, 0, .09, .09, .16, IRON, 8, rot=[90, 0, 0])] + [box(0, 0, 0, r * 1.7, .06, .05, WD, rot=[0, 0, a]) for a in (0, 45, 90, 135)])
def barrel(x, y, z, r=.27, h=.62):
    return [lf((x, y, z), '#8c2f28', [[0, r * .84, r * .84], [h * .5, r, r], [h, r * .84, r * .84]], 9), *[cyl(x, y + h * k, z, r * .97, r * .97, .05, '#2b2b32', 9) for k in (.2, .8)], cyl(x, y + h + .005, z, r * .74, r * .74, .03, '#5a2620', 9), box(x, y + h + .06, z, .05, .1, .05, '#e8d29a')]
HX = 1.42
body = [q for q in V.horse if q not in [l for g in (V.hleg(.42, -.15, 1), V.hleg(.46, .15, -1), V.hleg(-.46, -.16, -1), V.hleg(-.42, .16, 1)) for l in g]]
def leg4(n, side, x, z): return K(n, 'leg' + side, (HX + x, .92, z), [tube([[0, 0, 0, .1], [.02, -.4, 0, .062], [0, -.76, 0, .05]], .06, HB, 6, 1), cyl(0, -.73, 0, .052, .06, .16, SOCK, 6), cyl(0, -.86, 0, .065, .085, .12, '#2a2220', 7)])
cart = [box(-.85, .72, 0, 2.3, .14, 1.36, WD), *[box(-.85, .98, s * .66, 2.3, .34, .07, WD2) for s in (-1, 1)], box(-1.98, .98, 0, .07, .34, 1.36, WD2), box(.28, .92, 0, .07, .24, 1.36, WD2), *[box(-1.6 + i * .75, .98, s * .7, .1, .42, .05, IRON) for i in range(3) for s in (-1, 1)],
    *[q for x in (-1.6, -.95, -.3) for z in (-.34, .3) for q in barrel(x, .8, z)], *[q for x, z in ((-1.28, -.02), (-.62, .02)) for q in barrel(x, 1.4, z)],
    tube([[-1.28, 2.1, -.02], [-.95, 2.2, .14], [-.62, 2.1, .02], [-.1, 1.7, .3], [.2, 1.2, .5]], .025, '#e8d29a', 4, 2), box(-.85, 1.02, .71, .5, .3, .03, '#e8d9b0'), P('octa', (-.85, 1.02, .735), '#20181a', radius=.1), box(-.85, 1.02, -.71, .5, .3, .03, '#e8d9b0'), P('octa', (-.85, 1.02, -.735), '#20181a', radius=.1),
    *[tube([[.2, .72, s * .36, .045], [1.0, .95, s * .4, .04], [HX + .55, 1.08, s * .3, .03]], .04, WD, 5, 1) for s in (-1, 1)], cyl(-1.45, .46, 0, .05, .05, 1.5, IRON, 6, rot=[90, 0, 0]), cyl(-.2, .42, 0, .05, .05, 1.5, IRON, 6, rot=[90, 0, 0]),
    wheel('1', -1.45, .76, .46), wheel('2', -1.45, -.76, .46), wheel('3', -.2, .76, .42), wheel('4', -.2, -.76, .42), box(.34, 1.25, -.55, .05, .7, .05, WD2), box(.34, 1.62, -.55, .16, .2, .16, '#ffd98a', glow=.9), box(.34, 1.74, -.55, .2, .04, .2, IRON)]
save('powder_cart', cart + [{'name': 'horse', 'pos': [HX, 0, 0], 'children': body}, leg4('l1', 'L', .42, -.15), leg4('l2', 'R', .46, .15), leg4('l3', 'R', -.46, -.16), leg4('l4', 'L', -.42, .16)], 'v73: a horse cart full of powder barrels: what you guard, and what you blow up the treasure chest with. 2x2 tiles.')

# ------------------------------------------------------------------ gates (they stand in the frame "citadel_gate": 4 tiles wide along Z)
save('citadel_main_doors', [q for s in (-1, 1) for q in [box(0, 1.95, s * 1.92, .42, 3.9, 3.76, '#4a2f22'), *[box(0, y, s * 1.92, .54, .24, 3.76, '#33333c') for y in (.4, 1.6, 2.8, 3.7)], *[box(0, 1.95, s * (.3 + i * .82), .48, 3.9, .07, '#33231a') for i in range(5)], *[cone(f * .3, y, s * (.75 + i * 1.0), .11, .26, '#7a7f8a', 4, rot=[0, 0, -f * 90]) for y in (1.0, 2.2, 3.25) for i in range(3) for f in (-1, 1)], P('torus', (.36, 1.75, s * .55), '#8a8f9a', radius=.24, tube=.045, detail=10, rot=[0, 90, 0]), P('torus', (-.36, 1.75, s * .55), '#8a8f9a', radius=.24, tube=.045, detail=10, rot=[0, 90, 0])]]
    + [box(f * .42, 2.05, 0, .2, .34, 3.0, '#5c4030') for f in (1,)] + [box(-.46, 2.05, s * 1.1, .18, .6, .2, '#8a8f9a') for s in (-1, 1)], 'v73: the shut main gate of the citadel.')
save('citadel_winch', [box(0, .14, 0, 1.5, .28, 2.3, BW2), *[box(0, .95, s * .85, .34, 1.5, .24, BW) for s in (-1, 1)], cyl(0, 1.25, 0, .3, .3, 1.5, '#5a3a24', 9, rot=[90, 0, 0]), *[P('torus', (0, 1.25, -.5 + i * .25), '#9aa0ac', radius=.32, tube=.045, detail=10) for i in range(5)], P('torus', (0, 1.25, 1.12), '#7a5230', radius=.55, tube=.06, detail=14), *[box(0, 1.25, 1.12, 1.3, .07, .07, '#7a5230', rot=[0, 0, a]) for a in (0, 60, 120)], *[cone(.0, 1.95, s * .85, .16, .5, BW3, 4) for s in (-1, 1)], P('ico', (0, .55, -.0), '#ff5a3a', radius=.17, detail=0, glow=1)], 'v73: the winch behind an inner gate: break it, and the gate stays open.')

# ------------------------------------------------------------------ the end of the hall
save('king_throne', [box(0, .16, 0, 3.7, .32, 3.7, BW2), box(-.2, .44, 0, 2.9, .26, 2.9, BW), box(-.35, .95, 0, 1.3, .8, 1.5, BW3), box(-.35, 1.38, 0, 1.2, .1, 1.3, '#7a1c28'), box(-1.0, 2.2, 0, .34, 3.3, 1.7, BW), box(-.8, 2.1, 0, .1, 2.0, 1.1, '#7a1c28'), *[box(-.3, 1.45, s * .82, 1.2, .5, .26, BW2) for s in (-1, 1)], *[ico(.32, 1.78, s * .82, .2, '#d8c79e', [1, .9, .9], 1) for s in (-1, 1)], *[cone(-1.0, 4.2 - abs(i) * .28, i * .4, .17, 1.3 - abs(i) * .25, BW3, 4) for i in range(-2, 3)], P('octa', (-.82, 3.4, 0), '#ff3a2a', radius=.22, glow=1, scale=[.6, 1.4, 1]), *[q for s in (-1, 1) for q in [cyl(1.4, .9, s * 1.45, .1, .16, 1.2, BW2, 6), cyl(1.4, 1.55, s * 1.45, .3, .16, .2, BW3, 8), cone(1.4, 1.95, s * 1.45, .2, .6, '#ff8a3a', 6, glow=1)]]],
    'v73: the throne of the Black King. 2x2 tiles.', lamp={'color': '#ff7a3a', 'r': 9, 'power': 1.2, 'flicker': 1})
CH, CH2 = '#6a2430', '#4a1822'
save('royal_chest', [box(0, .12, 0, 2.0, .24, 3.0, BW2), box(0, .72, 0, 1.35, .96, 2.3, CH), *[box(0, .72, z, 1.43, 1.0, .16, GOLD) for z in (-1.0, 0, 1.0)], box(0, .3, 0, 1.45, .14, 2.4, GOLD), box(.7, .9, 0, .12, .42, .4, GOLD), P('octa', (.79, .9, 0), '#ff3a2a', radius=.1, glow=1), *[ico(-.35 + (i % 3) * .34, 1.16, -.8 + i * .26, .17, ['#ffd84a', '#6fd0ff', '#ff6a8a'][i % 3], None, 0, glow=.5) for i in range(7)],
    K('lid', None, (-.66, 1.2, 0), [lf((.66, 0, -1.15), CH2, [[0, .69, .02], [.02, .69, .5], [2.28, .69, .5], [2.3, .69, .02]], 10, rot=[90, 0, 0], facet=False), *[lf((.66, 0, z), GOLD, [[0, .73, .54], [.16, .73, .54]], 10, rot=[90, 0, 0], facet=False) for z in (-1.08, -.08, .92)]])],
    'v73: the treasure of the citadel, under the seal of its king.', lamp={'color': '#ffcf5a', 'r': 6, 'power': 1})
if __name__ == '__main__':
    for k, v in M.items(): open(os.path.join(OUT, k + '.json'), 'w').write(out(v))
    print(len(M), 'models', sum(len(out(v)) for v in M.values()) // 1024, 'KB')
