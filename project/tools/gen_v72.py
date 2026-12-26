#!/usr/bin/env python3
"""v72: the horse-drawn caravan of the Saltwind Shore, the watchtowers of the Black Citadel and what is left of one.
   python3 tools/gen_v72.py   (then node tools/build.js)      It writes data/models/*.json. +X is forward, +Z to the right."""
import math, os
from gen_foes import *
import gen_props as G0
M.clear()
C, S_ = math.cos, math.sin

# ------------------------------------------------------------------ the caravan (2 x 2 tiles: 4 x 4 m)
RED, RED2, CREAM, CREAM2, GOLD, WD, WD2, IRON = '#a83c34', '#7d2a28', '#efe3c4', '#d8c79e', '#d9aa48', '#7a4f2c', '#5a381e', '#4a4a50'
def wheel(x, z, r):
    return [P('torus', (x, r, z), WD2, radius=r * .9, tube=.06, detail=14), cyl(x, r, z, .09, .09, .16, GOLD, 8, rot=[90, 0, 0])] + [box(x, r, z, r * 1.7, .06, .05, GOLD, rot=[0, 0, a]) for a in (0, 45, 90, 135)]
arch_ = lambda y0, w, h, n=8: [[y0 + h * S_(math.pi * k / n), -w * C(math.pi * k / n)] for k in range(n + 1)]
def tilt(x0, x1, y0, w, h, c):  # a round canvas roof
    a = arch_(y0, w, h); return P('sheet', (0, 0, 0), c, rows=[[[x, y, z] for y, z in a] for x in (x0, (x0 + x1) / 2, x1)])
HB, HB2, MANE, SOCK = '#8a5230', '#a4683e', '#33211a', '#efe6d6'
def hleg(x, z, f=0): return [tube([[x, .92, z, .1], [x + .04 * f, .52, z, .062], [x - .02 * f, .16, z, .05]], .06, HB, 6, 1), cyl(x - .02 * f, .19, z, .052, .06, .16, SOCK, 6), cyl(x, .06, z, .065, .085, .12, '#2a2220', 7)]
horse = [ell(0, 1.08, 0, .66, .3, .27, HB, 9), ell(-.42, 1.12, 0, .32, .31, .28, HB2, 8), ell(.4, 1.1, 0, .32, .33, .27, HB, 8),
    tube([[.5, 1.2, 0, .22], [.78, 1.52, 0, .16], [.92, 1.74, 0, .13]], .17, HB, 8, 2), ell(1.02, 1.76, 0, .17, .14, .11, HB2, 8), tube([[1.04, 1.76, 0, .115], [1.3, 1.58, 0, .085]], .1, HB2, 7, 1), ell(1.32, 1.56, 0, .09, .08, .08, '#6a4030', 7), box(1.2, 1.7, 0, .24, .03, .06, SOCK, rot=[0, 0, -36]),
    *[cone(.93, 1.95, s * .07, .04, .16, HB, 5, rot=[s * 12, 0, 6]) for s in (-1, 1)], *[ico(1.08, 1.8, s * .1, .022, '#17110e') for s in (-1, 1)],
    *[ell(.52 + i * .1, 1.42 + i * .13, 0, .11, .13, .055, MANE, 6) for i in range(4)], ell(.98, 1.9, 0, .1, .06, .05, MANE, 6), tube([[-.7, 1.24, 0, .06], [-.86, 1.02, 0, .085], [-.88, .62, .03, .03]], .07, MANE, 6, 2),
    *hleg(.42, -.15, 1), *hleg(.46, .15, -1), *hleg(-.46, -.16, -1), *hleg(-.42, .16, 1),
    P('torus', (.6, 1.18, 0), WD2, radius=.27, tube=.055, detail=12, rot=[0, 90, 28]), box(-.02, 1.38, 0, .34, .05, .3, RED2), P('torus', (1.17, 1.66, 0), RED2, radius=.105, tube=.018, detail=8, rot=[0, 90, 36]), tube([[1.16, 1.62, .1], [.6, 1.46, .22], [-.5, 1.36, .24]], .018, WD2, 4), tube([[1.16, 1.62, -.1], [.6, 1.46, -.22], [-.5, 1.36, -.24]], .018, WD2, 4)]
WZ = -.55  # the wagon and the horse stand on the left half, the camp is on the right
van = [box(-.75, .82, 0, 2.0, .16, 1.14, WD), box(-.75, 1.12, .55, 2.0, .5, .08, RED), box(-.75, 1.12, -.55, 2.0, .5, .08, RED), box(-1.73, 1.12, 0, .08, .5, 1.14, RED), box(.23, 1.05, 0, .08, .36, 1.14, RED),
    *[box(-.75, 1.39, s * .56, 2.08, .07, .13, GOLD) for s in (-1, 1)], *[box(-1.4 + i * .65, 1.12, s * .6, .4, .28, .03, CREAM2 if i % 2 else GOLD) for i in range(3) for s in (-1, 1)],
    tilt(-1.8, .28, 1.4, .6, 1.02, CREAM), *[tilt(x - .035, x + .035, 1.4, .625, 1.05, CREAM2) for x in (-1.72, -.76, .2)], P('sheet', (-1.76, 0, 0), RED2, rows=[[[0, 1.4, -.5], [0, 1.4, 0], [0, 1.4, .5]], [[0, 2.0, -.42], [0, 2.1, 0], [0, 2.0, .42]], [[0, 2.24, -.18], [0, 2.38, 0], [0, 2.24, .18]]]),
    box(.42, 1.12, 0, .34, .07, .9, WD2), box(.5, .82, 0, .3, .06, .8, WD), *wheel(-1.35, .68, .46), *wheel(-1.35, -.68, .46), *wheel(-.12, .68, .4), *wheel(-.12, -.68, .4), cyl(-1.35, .46, 0, .05, .05, 1.36, IRON, 6, rot=[90, 0, 0]), cyl(-.12, .4, 0, .05, .05, 1.36, IRON, 6, rot=[90, 0, 0]),
    *[tube([[.3, .74, s * .36, .045], [1.1, .98, s * .4, .04], [2.0, 1.1, s * .3, .03]], .04, WD, 5, 1) for s in (-1, 1)],
    cyl(-1.9, 1.62, .4, .02, .02, .3, IRON, 4, rot=[0, 0, 70]), box(-2.02, 1.5, .4, .14, .2, .14, '#ffd98a', glow=.9), box(-2.02, 1.62, .4, .18, .04, .18, IRON), cyl(-.75, .62, .3, .16, .16, .5, WD2, 8, rot=[0, 0, 90])]
FX, FZ = .35, 1.15
camp = [*[ico(FX + C(a) * .42, .08, FZ + S_(a) * .42, .13, ['#8a8478', '#6f6a62'][i % 2], [1, .75, 1]) for i, a in enumerate([k * math.tau / 8 for k in range(8)])], *[cyl(FX, .16, FZ, .05, .06, .7, WD2, 6, rot=[0, a, 80]) for a in (0, 60, 120)], cone(FX, .4, FZ, .2, .56, '#ff9a3a', 6, glow=1), cone(FX + .04, .32, FZ - .03, .12, .36, '#ffe08a', 5, glow=1),
    *[cyl(FX + s * .5, .5, FZ, .025, .03, 1.0, WD2, 5, rot=[0, 0, s * 10]) for s in (-1, 1)], cyl(FX, .98, FZ, .02, .02, 1.0, IRON, 5, rot=[0, 0, 90]), cyl(FX, .78, FZ, .17, .12, .2, IRON, 8),
    cyl(-.85, .2, 1.42, .17, .19, 1.05, WD, 8, rot=[0, 24, 90]), box(1.45, .24, 1.35, .62, .48, .5, WD, rot=[0, 18, 0]), box(1.45, .5, 1.35, .66, .06, .54, WD2, rot=[0, 18, 0]), cyl(1.55, .3, .75, .2, .23, .6, WD, 8), P('torus', (1.55, .3, .75), IRON, radius=.225, tube=.02, detail=10, rot=[90, 0, 0]),
    ell(-1.5, .13, 1.25, .2, .13, .5, '#4f6f8c', 7), ell(-1.5, .16, .86, .16, .1, .14, CREAM, 6), box(-1.72, .5, 1.72, .05, 1.0, .05, WD2)]
save('horse_caravan', [q for q in flat(van, 0, WZ, 1)] + flat(horse, 1.42, WZ, .96) + camp, 'v72: your caravan with its horse, and a fire beside it. 2x2 tiles (4 m). +X faces the field.', lamp={'color': '#ffb45e', 'r': 9, 'power': 1.2, 'flicker': 1},
    emitters=[{'offset': [FX, .5, FZ], 'color': '#ff9a3a', 'rate': 9, 'rise': 1.5, 'life': .55, 'size': .16, 'spread': .25}, {'offset': [FX, 1.0, FZ], 'color': '#cfc8bc', 'rate': 3, 'rise': 1.4, 'life': 1.5, 'size': .16, 'spread': .15}])

# ------------------------------------------------------------------ the watchtowers of the citadel (2 x 2 tiles)
BW, BW2, BW3, EM = '#3c3c48', '#2c2c36', '#565666', '#ff6a2a'
ring = lambda n, r, y, f: [f(C(a) * r, y, S_(a) * r, -math.degrees(a)) for a in [k * math.tau / n for k in range(n)]]
save('citadel_watchtower', [cyl(0, .35, 0, 1.45, 1.7, .7, BW2, 8), cyl(0, 2.1, 0, .98, 1.3, 3.0, BW, 8), cyl(0, 1.5, 0, 1.2, 1.24, .16, BW3, 8), cyl(0, 2.9, 0, 1.03, 1.07, .16, BW3, 8), cyl(0, 3.8, 0, 1.45, .98, .5, BW2, 8), cyl(0, 4.12, 0, 1.5, 1.5, .16, BW3, 8)]
    + ring(8, 1.32, 4.5, lambda x, y, z, a: cone(x, y + .1, z, .19, .9, BW, 4, rot=[0, a, 0])) + ring(4, 1.02, 2.2, lambda x, y, z, a: box(x * 1.06, y, z * 1.06, .1, .62, .2, EM, glow=.85, rot=[0, a, 0])) + ring(4, 1.38, .9, lambda x, y, z, a: cone(x, y, z, .2, 1.5, BW3, 4, rot=[0, a + 45, 0]))
    + [cyl(0, 4.45, 0, .5, .34, .55, BW3, 8), P('ico', (0, 5.05, 0), EM, radius=.5, detail=1, scale=[1, 1.15, 1], glow=1), P('ico', (0, 5.12, 0), '#ffd27a', radius=.3, detail=0, scale=[1, 1.5, 1], glow=1), *[tube([[C(a) * .5, 4.4, S_(a) * .5, .07], [C(a) * .85, 5.0, S_(a) * .85, .06], [C(a) * .42, 5.95, S_(a) * .42, .015]], .06, BW2, 5, 2) for a in [k * math.tau / 4 + .785 for k in range(4)]]],
    'v72: a watchtower of the Black Citadel (a monster that never moves: data/monsters/citadel_watchtower.json).', lamp={'color': '#ff7a3a', 'r': 7, 'power': 1, 'flicker': 1})
R = rnd(72)
save('watchtower_ruin', [cyl(0, .12, 0, 1.62, 1.78, .24, BW2, 8), cyl(0, .3, 0, 1.2, 1.3, .3, BW, 8)] + ring(8, 1.1, .5, lambda x, y, z, a: box(x, .3 + R.random() * .3, z, .4, .5 + R.random() * .5, .55, [BW, BW3][R.random() > .5], rot=[R.random() * 10 - 5, a, R.random() * 14 - 7]))
    + [box((R.random() - .5) * 2.6, .28, (R.random() - .5) * 2.6, .3 + R.random() * .4, .3, .3 + R.random() * .3, [BW, BW2, BW3][i % 3], rot=[R.random() * 40, R.random() * 180, R.random() * 40]) for i in range(9)] + [cone(.5, .5, -.4, .17, .85, BW, 4, rot=[60, 20, 0]), cone(-.6, .45, .5, .17, .8, BW, 4, rot=[-70, 10, 20]), ico(.1, .5, .1, .3, '#5a2a1c', [1.2, .5, 1], 0, glow=.35)], 'v72: what is left of a watchtower until it is built again.')
if __name__ == '__main__':
    for k, v in M.items(): open(os.path.join(OUT, k + '.json'), 'w').write(out(v))
    print(len(M), 'models', sum(len(out(v)) for v in M.values()) // 1024, 'KB')
