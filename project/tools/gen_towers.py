#!/usr/bin/env python3
"""v40: the towers and the portal.   python3 tools/gen_towers.py   (then node tools/build.js)
It writes data/models/tower_*.json, portal.json and portal_broken.json. +X is forward. The part with "socket": "turret" turns towards the target; the rest stands still
and is one mesh. Budget: about 550 triangles a tower (twice the old average)."""
import math, os
from gen_props import *
import gen_props as G0
G0.M.clear(); M = G0.M
TX = 'art/textures/'
stone = lambda k=.9, s=.8: {'texture': TX + 'stone.svg', 'texScale': s, 'texStrength': k}
brick = lambda k=.8, s=.9: {'texture': TX + 'bricks.svg', 'texScale': s, 'texStrength': k}
plank = lambda k=.8, s=1.0: {'texture': TX + 'planks.svg', 'texScale': s, 'texStrength': k}
sq = lambda x, y, z, top, bot, h, c, **k: cyl(x, y, z, top * .7071, bot * .7071, h, c, 4, rot=[0, 45, 0], **k)   # a square block that narrows upwards (sides in metres)
torus = lambda x, y, z, r, t, c, d=14, rot=(90, 0, 0), **k: P('torus', (x, y, z), c, radius=r, tube=t, detail=d, rot=rot, **k)
band = lambda y, r, h, c, d=10, r2_=None: cyl(0, y, 0, r2_ or r, r, h, c, d, open=True)   # a hoop round something
octa = lambda x, y, z, r, c, s=None, **k: P('octa', (x, y, z), c, radius=r, scale=s, **k)
pad = lambda R: [q + [0] * (max(map(len, R)) - len(q)) for q in R]
loft = lambda pos, c, rings, d=8, **k: P('loft', pos, c, rings=pad(rings), detail=d, smooth=k.pop('smooth', 1), facet=k.pop('facet', True), **k)
turret = lambda y, ch: {'name': 'turret', 'pos': r2([0, y, 0]), 'socket': 'turret', 'children': ch}
ring4 = lambda f, a0=0, n=4: [q for i in range(n) for q in f(a0 + i * math.tau / n, i)]
def foot(c, c2, c3, tex=True):
    t = stone(.55) if tex else {}
    return [sq(0, .15, 0, 1.62, 1.8, .3, c, **t), sq(0, .4, 0, 1.3, 1.5, .22, c2, **t)] + ring4(lambda a, i: [sq(math.cos(a) * .98, .2, math.sin(a) * .98, .26, .36, .42, c3)], math.pi / 4)
def save_t(id, parts, note, **k): save('tower_' + id, parts, note + ' The part with "socket": "turret" turns to face the target (+X = forward).', **k)

# ---------------------------------------------------------------- arrow
W1, W2, W3, W4 = '#8a6640', '#6b4a2b', '#4e3520', '#a67c4e'
save_t('arrow', foot('#857d70', '#9a9285', '#6f685d') + [sq(0, 1.24, 0, .86, 1.06, 1.5, W1, **plank())]
    + ring4(lambda a, i: [box(math.cos(a) * .67, 1.24, math.sin(a) * .67, .15, 1.62, .15, W3, rot=[math.sin(a) * 4.4, 0, -math.cos(a) * -4.4])], math.pi / 4)
    + [q for s in (1, -1) for q in (box(s * .5, 1.05, 0, .05, 1.15, .09, W2, rot=[44, 0, s * 3.8]), box(0, 1.05, s * .5, .09, 1.15, .05, W2, rot=[-s * 3.8, 0, 44]))]
    + [box(.475, 1.55, 0, .06, .34, .1, '#17100a'), box(0, 1.55, .475, .1, .34, .06, '#17100a')]
    + ring4(lambda a, i: [box(math.cos(a) * .52, 1.88, math.sin(a) * .52, .5, .09, .09, W3, rot=[0, -math.degrees(a), 38])], 0)
    + [box(0, 2.08, 0, 1.46, .13, 1.46, W4, **plank(.9, 1.3))]
    + ring4(lambda a, i: [box(math.cos(a) * .92, 2.33, math.sin(a) * .92, .16, .52, .16, W3), cone(math.cos(a) * .92, 2.64, math.sin(a) * .92, .12, .12, W2, 4, rot=[0, 45, 0])], math.pi / 4)
    + ring4(lambda a, i: [box(math.cos(a) * .67, 2.36, math.sin(a) * .67, .06, .2, 1.18, W1, rot=[0, -math.degrees(a), 0])], 0)
    + [cyl(-.65, 2.95, -.65, .022, .022, .75, W3, 4), box(-.65, 3.17, -.47, .02, .24, .36, '#b8392c')]
    + [turret(2.42, [cyl(0, -.1, 0, .1, .16, .34, '#3d3a38', 6), box(-.02, .12, 0, 1.0, .11, .16, W4), box(-.02, .19, -.065, .96, .05, .03, W3), box(-.02, .19, .065, .96, .05, .03, W3),
        *[tube([[.36, .15, s * .05, .055], [.38, .16, s * .3, .045], [.27, .17, s * .52, .032], [.12, .18, s * .62, .016]], .05, '#5a3820', 5, 1) for s in (1, -1)], *[tube([[.12, .18, s * .62, .012], [-.28, .19, 0, .012]], .012, '#e8dcc0', 3, 1) for s in (1, -1)],
        cyl(.1, .235, 0, .022, .022, .95, '#e9dcc0', 5, rot=[0, 0, 90]), cone(.64, .235, 0, .055, .16, '#d4dae2', 4, rot=[0, 0, -90]), box(-.33, .235, 0, .14, .1, .012, '#c23a2e'), box(-.33, .235, 0, .14, .012, .1, '#c23a2e'),
        cyl(-.42, .1, 0, .07, .07, .36, '#4a4642', 6, rot=[90, 0, 0]), box(-.42, .1, .2, .24, .04, .03, '#4a4642'), box(.44, .13, 0, .08, .15, .22, '#4a4642')])], 'Arrow Tower: a timber keep with a ballista.')

# ---------------------------------------------------------------- seismic
S1, S2, S3 = '#948b7d', '#7d766b', '#a8a092'
save_t('rock', foot('#7d766b', '#938b7e', '#68625a') + [cyl(0, .82, 0, .64, .74, .66, S1, 10, **stone(1, .9)), band(.66, .745, .09, '#4a4744'), cyl(0, 1.17, 0, .82, .76, .12, W2, 10, **plank(.9, 1.4))]
    + ring4(lambda a, i: [box(math.cos(a) * .8, 1.2, math.sin(a) * .8, .12, .2, .22, W3, rot=[0, -math.degrees(a), 0])], math.pi / 4, 4)
    + [ico(.66, .5, .56, .24, '#6c665d'), ico(.4, .46, .74, .17, '#7f786d'), ico(-.66, .5, -.5, .22, '#6c665d'), ico(-.42, .45, -.72, .16, S3), ico(-.7, .45, .55, .15, '#7f786d')]
    + [turret(1.26, [*[box(0, .08, s * .36, 1.06, .13, .13, W3) for s in (1, -1)], box(.44, .08, 0, .1, .1, .62, W2), box(-.44, .08, 0, .1, .1, .62, W2),
        *[box(.05 + d * .17, .46, s * .36, .09, .82, .1, W1, rot=[0, 0, d * 22]) for s in (1, -1) for d in (1, -1)], cyl(.05, .82, 0, .055, .055, .92, '#3d3a38', 6, rot=[90, 0, 0]), 
        {'name': 'arm', 'pos': [.05, .82, 0], 'rot': [0, 0, 32], 'children': [box(-.34, 0, 0, 1.3, .11, .12, W4), box(-.12, 0, 0, .08, .15, .16, '#c9b48a'), box(-.62, 0, 0, .08, .15, .16, '#c9b48a'), cyl(-1.0, .08, 0, .24, .13, .17, W3, 8), {'name': 'load', **ico(-1.0, .25, 0, .22, '#9a9286')}, box(.36, -.13, 0, .26, .32, .34, '#5b554d'), box(.36, -.13, 0, .28, .06, .36, '#3d3a38')]}])], 'Seismic Tower: a stone drum with a catapult.')

# ---------------------------------------------------------------- fire
flame = lambda h, r, c, g=1, **k: loft((0, 0, 0), c, [[-.12, r * .5, r * .5], [h * .12, r, r], [h * .4, r * .78, r * .78, .02, .02], [h * .7, r * .36, r * .36, .07, -.03], [h, .012, .012, .02, .05]], 6, glow=g, **k)
save_t('fire', foot('#453e3b', '#5a514c', '#332d2b') + [loft((0, .5, 0), '#4b4340', [[0, .56, .56], [.3, .42, .42], [.9, .34, .34], [1.4, .36, .36], [1.62, .5, .5]], 7, **stone(.7, .9))]
    + ring4(lambda a, i: [tube([[math.cos(a) * .56, .55, math.sin(a) * .56, .05], [math.cos(a + .25) * .45, .85, math.sin(a + .25) * .45, .045], [math.cos(a - .1) * .39, 1.25, math.sin(a - .1) * .39, .04], [math.cos(a + .15) * .39, 1.75, math.sin(a + .15) * .39, .015]], .04, '#ff6a1a', 3, 1, glow=.95)], .5)
    + [loft((0, 2.06, 0), '#2e2826', [[0, .3, .3], [.12, .5, .5], [.32, .66, .66], [.38, .66, .66]], 10), band(2.4, .69, .13, '#8a4a22', 10), cyl(0, 2.42, 0, .58, .58, .06, '#ff7a22', 10, glow=.8)]
    + ring4(lambda a, i: [tube([[math.cos(a) * .52, 2.14, math.sin(a) * .52, .08], [math.cos(a) * .8, 2.34, math.sin(a) * .8, .07], [math.cos(a) * .84, 2.66, math.sin(a) * .84, .045], [math.cos(a) * .66, 2.92, math.sin(a) * .66, .008]], .07, '#3b322e', 4, 1)], math.pi / 4)
    + [ico(.3, 2.48, .2, .13, '#2a2220'), ico(-.25, 2.48, -.28, .14, '#3a2a24')]
    + [turret(2.5, [flame(.95, .36, '#ff7a1e'), {'pos': [.02, .02, 0], 'rot': [0, 50, 0], 'children': [flame(.66, .24, '#ffb03a')]}, {'pos': [.03, .02, 0], 'rot': [0, 100, 0], 'children': [flame(.4, .15, '#fff0b0')]}, octa(.42, .28, .1, .07, '#ffb03a', glow=1), octa(-.3, .6, -.2, .05, '#ffd070', glow=1)])], 'Fire Tower: an obsidian brazier.',
    lamp={'color': '#ff8a35', 'r': 5, 'power': 1.1, 'flicker': 1}, emitters=[{'offset': [0, 2.95, 0], 'color': '#ffb347', 'rate': 10, 'rise': 1.6, 'life': .7, 'size': .18, 'spread': .4}])

# ---------------------------------------------------------------- venom
BR = '#b08a4a'
save_t('poison', foot('#5f6b52', '#74805f', '#4c5742') + [loft((0, .5, 0), '#6a5a40', [[0, .54, .54], [.22, .66, .66], [.6, .7, .7], [.95, .63, .63], [1.04, .6, .6]], 10, **plank(.9, 1.5)), band(.78, .7, .09, '#2f2b22', 10, .715), band(1.3, .71, .09, '#2f2b22', 10, .69), band(1.55, .66, .12, '#3a352a', 10), cyl(0, 1.57, 0, .57, .57, .04, '#7dff4d', 10, glow=.8),
        *[ico(x, 1.6, z, r, '#b4ff88', d=0, glow=.9) for x, z, r in ((.3, .2, .12), (-.32, -.12, .09), (.1, -.36, .1))],
        tube([[.0, 1.45, -.66, .06], [0, 1.1, -.86, .06], [0, .62, -.84, .06], [.1, .45, -.62, .06]], .06, BR, 5, 1), cyl(-.62, .98, .5, .16, .16, .56, '#9be86a', 6, glow=.35), cyl(-.62, 1.3, .5, .12, .18, .1, BR, 6), cyl(-.62, .68, .5, .18, .18, .08, BR, 6),
        loft((.71, 1.02, 0), '#d8dcc0', [[-.13, .02, .06], [-.06, .03, .1], [.04, .03, .13], [.13, .02, .06]], 6), box(.745, 1.04, -.05, .02, .05, .05, '#23281c'), box(.745, 1.04, .05, .02, .05, .05, '#23281c')]
    + [turret(1.72, [cyl(0, -.05, 0, .14, .2, .26, '#3a3a33', 8), tube([[-.12, .12, 0, .13], [.12, .3, 0, .14], [.4, .4, 0, .11], [.62, .42, 0, .1]], .1, '#5c7048', 6, 1), *[cyl(x, y, 0, .145, .145, .06, BR, 7, rot=[0, 0, 90 + t]) for x, y, t in ((.3, .375, 18), (.52, .415, 4))],
        loft((.6, .42, 0), '#4a6038', [[0, .1, .11], [.1, .15, .18], [.24, .12, .14], [.36, .05, .07]], 6, rot=[0, 0, -90]), *[octa(.76, .53, s * .09, .04, '#ffe04a', glow=.9) for s in (1, -1)], *[cone(.9, .33, s * .05, .02, .12, '#f0ead0', 4, rot=[180, 0, 0]) for s in (1, -1)], octa(.99, .39, 0, .06, '#7dff4d', glow=1)])], 'Venom Tower: a brewing vat with a snake-headed spout.', lamp={'color': '#7ddc55', 'r': 3.4, 'power': .5})

# ---------------------------------------------------------------- arcane
A1, A2, A3, AG = '#6a5a96', '#4c4166', '#3b3155', '#e0c8ff'
save_t('arcane', foot('#6f6a74', '#837d89', '#5a5560') + [cyl(0, .68, 0, .5, .62, .36, A2, 8, **stone(.6)), band(.84, .54, .07, '#c9a24a', 8)] + [sq(0, 1.02 + i * .28, 0, .62 - i * .075, .7 - i * .075, .29, [A1, '#5e4f86'][i % 2]) | {'rot': [0, 45 + i * 21, 0]} for i in range(4)]
    + [band(1.99, .27, .07, '#c9a24a', 8), cyl(0, 2.09, 0, .3, .2, .18, A3, 8)]
    + ring4(lambda a, i: [tube([[math.cos(a) * .22, 2.12, math.sin(a) * .22, .055], [math.cos(a) * .46, 2.26, math.sin(a) * .46, .05], [math.cos(a) * .48, 2.52, math.sin(a) * .48, .035], [math.cos(a) * .36, 2.72, math.sin(a) * .36, .006]], .05, A3, 4, 1)], math.pi / 4)
    + ring4(lambda a, i: [box(math.cos(a) * .72, 1.25 + .16 * (i % 2), math.sin(a) * .72, .09, .46, .24, '#5a5072', rot=[0, -math.degrees(a), 7]), box(math.cos(a) * .77, 1.25 + .16 * (i % 2), math.sin(a) * .77, .02, .26, .09, '#d7b8ff', rot=[0, -math.degrees(a), 7], glow=1)], 0)
    + [turret(2.62, [octa(0, .06, 0, .3, '#b36bff', [1, 1.45, 1], glow=.75), octa(.04, .08, 0, .15, '#ffffff', [1, 1.5, 1], glow=1), torus(0, .06, 0, .46, .022, AG, 14, (76, 0, 14), glow=1), *[octa(math.cos(a) * .58, .06 + .1 * math.sin(a * 2), math.sin(a) * .58, .085 if i else .11, AG, [1, 1.4, 1], glow=1) for i, a in enumerate((0, 2.1, 4.2))]])], 'Arcane Tower: a twisted spire with a floating crystal.', lamp={'color': '#b777ff', 'r': 3.8, 'power': .75})

# ---------------------------------------------------------------- storm
CU = '#d08040'
save_t('lightning', foot('#6a6f78', '#7e848e', '#575c65') + [cyl(0, .66, 0, .52, .6, .32, '#4b5563', 8, **stone(.5)), loft((0, .8, 0), '#3f4856', [[0, .36, .36], [.2, .27, .27], [1.0, .2, .2], [1.34, .16, .16]], 8)]
    + [cyl(0, .98 + i * .2, 0, .36 - i * .03, .4 - i * .03, .1, [CU, '#b96a30'][i % 2], 8) for i in range(5)]
    + ring4(lambda a, i: [cyl(math.cos(a) * .62, .72, math.sin(a) * .62, .06, .08, .44, '#e8ecf2', 5), ico(math.cos(a) * .62, 1.0, math.sin(a) * .62, .09, CU), tube([[math.cos(a) * .62, 1.02, math.sin(a) * .62, .02], [math.cos(a) * .5, 1.5, math.sin(a) * .5, .018], [math.cos(a) * .2, 1.98, math.sin(a) * .2, .016]], .02, '#8a4a20', 3, 1)], math.pi / 4)
    + [cyl(0, 2.1, 0, .3, .2, .1, '#aab2c0', 8)]
    + [turret(2.36, [loft((0, 0, 0), '#c3cad6', [[-.1, .3, .3], [-.05, .42, .42], [.05, .42, .42], [.1, .3, .3]], 10), P('ico', (0, .16, 0), '#fff27a', radius=.25, detail=1, glow=.9), cyl(0, .52, 0, .02, .035, .6, '#d9dde4', 5), octa(0, .88, 0, .08, '#ffffff', [1, 1.5, 1], glow=1), *[tube([[.26 * math.cos(a), .08, .26 * math.sin(a), .04], [.5 * math.cos(a), .2, .5 * math.sin(a), .03], [.58 * math.cos(a), .42, .58 * math.sin(a), .006]], .03, '#e8ecf2', 4, 1) for a in (0, 2.094, 4.189)], cone(.52, .02, 0, .07, .3, '#fff27a', 4, rot=[0, 0, -90], glow=.9)])], 'Storm Tower: a copper coil.', lamp={'color': '#fff08a', 'r': 3.8, 'power': .6})

# ---------------------------------------------------------------- ice
def shard(x, y, z, r, h, c, rx, rz, g=.35, turn=0): return {'pos': r2([x, y, z]), 'rot': r2([rx, turn, rz]), 'children': [cyl(0, h * .3, 0, r, r * .72, h * .6, c, 6, glow=g), cone(0, h * .8, 0, r, h * .4, shade(c, 1.06), 6, glow=g)]}
save_t('ice', foot('#9aa7b3', '#b6c3cf', '#84919d') + [cyl(0, .64, 0, .58, .7, .3, '#c9d6e2', 9, **stone(.4)), ico(0, .8, 0, .56, '#f2f8fd', [1, .3, 1], d=1), shard(0, .7, 0, .3, 2.0, '#9fe6ff', 0, 0, .4), shard(.36, .72, .16, .2, 1.25, '#bdf0ff', 8, -17), shard(-.34, .72, -.22, .21, 1.4, '#8fd8ff', -10, 15), shard(-.14, .72, .38, .17, 1.0, '#cff6ff', 20, 5), shard(.2, .72, -.4, .16, .9, '#a8e8ff', -22, -8), shard(-.52, .62, .22, .12, .55, '#dff8ff', 14, 30), shard(.56, .6, -.18, .12, .5, '#dff8ff', -10, -32)]
    + ring4(lambda a, i: [ico(math.cos(a) * .86, .36, math.sin(a) * .86, .17, '#f2f8fd', [1.3, .5, 1.1]), cone(math.cos(a) * .82, .2, math.sin(a) * .82, .045, .24, '#dff4ff', 4, rot=[180, 0, 0], glow=.2)], .3, 5)
    + [turret(3.02, [octa(0, 0, 0, .26, '#e8fbff', [1, 1.5, 1], glow=.9), torus(0, 0, 0, .44, .02, '#bdf0ff', 6, (90, 0, 0), glow=.8), *[octa(math.cos(a) * .46, 0, math.sin(a) * .46, .1 if i else .13, '#bdf0ff', [1.5, .8, .6], glow=.7, rot=[0, -math.degrees(a), 0]) for i, a in enumerate([k * math.tau / 6 for k in range(6)])]])], 'Ice Tower: grown from one crystal.',
    lamp={'color': '#7fc4ff', 'r': 3.8, 'power': .65}, emitters=[{'offset': [0, 2.9, 0], 'color': '#cfefff', 'rate': 5, 'rise': -.4, 'life': 1.2, 'size': .1, 'spread': .9}])

# ---------------------------------------------------------------- healing
MA, GO = '#ece6d6', '#d8b45a'
save_t('healer', foot('#a39d90', '#c4beb0', '#8f897d') + [cyl(0, .66, 0, .56, .66, .34, MA, 8), band(.83, .6, .07, GO, 8), loft((0, .84, 0), '#e2dccb', [[0, .34, .34], [.12, .25, .25], [.9, .2, .2], [1.02, .28, .28]], 8), band(1.72, .25, .08, GO, 8), loft((0, 1.86, 0), MA, [[0, .24, .24], [.1, .42, .42], [.26, .56, .56], [.3, .56, .56]], 10), band(2.12, .59, .09, GO, 10), cyl(0, 2.15, 0, .5, .5, .05, '#6ff0a0', 10, glow=.75)]
    + ring4(lambda a, i: [box(math.cos(a) * .6, .66, math.sin(a) * .6, .05, .26, .09, '#4fe08a', rot=[0, -math.degrees(a), 0], glow=.9), box(math.cos(a) * .6, .69, math.sin(a) * .6, .05, .09, .25, '#4fe08a', rot=[0, -math.degrees(a), 0], glow=.9)], 0)
    + [tube([[.5, .5, .3, .035], [.36, .9, .22, .03], [-.05, 1.2, .3, .025], [-.28, 1.5, 0, .02], [0, 1.8, -.26, .012]], .03, '#5a9a42', 3, 1), *[leaf(x, y, z, .11, c, [1.2, .5, 1], 0) for x, y, z, c in ((.4, .82, .3, '#5fae4a'), (.1, 1.12, .33, '#6fbe56'), (-.25, 1.38, .17, '#5fae4a'), (-.2, 1.62, -.16, '#6fbe56'), (.55, .56, .42, '#5fae4a'), (.62, .52, .18, '#6fbe56'))]]
    + [turret(2.66, [box(0, 0, 0, .17, .62, .17, '#6ff0a0', glow=.85), box(0, .06, 0, .17, .19, .52, '#6ff0a0', glow=.85), torus(0, .06, 0, .46, .025, '#f6e6a8', 14, (0, 90, 0), glow=.8), *[loft((0, .06 + .5 * math.sin(a), .5 * math.cos(a)), '#c8ffd8', [[-.09, .01, .01], [0, .03, .06], [.13, .01, .01]], 4, rot=[-math.degrees(a) + 90 + 180, 0, 0], glow=.8) for a in [k * math.tau / 6 for k in range(6)]]])], 'Healing Tower: a marble font.', lamp={'color': '#7dffa8', 'r': 3.6, 'power': .55}, emitters=[{'offset': [0, 2.7, 0], 'rate': 4, 'rise': .8, 'life': 1.2, 'size': .12, 'spread': .6, 'color': '#7dffa4'}])

# ---------------------------------------------------------------- wall
def merlon(x, z, c): return [box(x, 1.6, z, .44, .34, .44, c), sq(x, 1.82, z, .22, .5, .12, shade(c, .9))]
save_t('wall', [sq(0, .14, 0, 1.86, 1.98, .28, '#7a7368', **stone()), box(0, .8, 0, 1.76, 1.1, 1.76, '#b3aa9a', **brick(.9, .75)), box(0, 1.39, 0, 1.94, .13, 1.94, '#8e8679', **stone(.7))]
    + [box(sx * .86, .42 + i * .26, sz * .86, .3 if (i % 2) else .22, .24, .22 if (i % 2) else .3, ['#c4bbab', '#a39a8b'][i % 2]) for sx in (1, -1) for sz in (1, -1) for i in range(4)]
    + [q for x in (-.68, 0, .68) for z in (-.68, 0, .68) if x or z for q in merlon(x, z, '#bab1a1' if (x + z) else '#aca393')]
    + [box(.885, .85, 0, .04, .42, .1, '#1d1a16'), box(0, .85, .885, .1, .42, .04, '#1d1a16'), leaf(.6, .28, .92, .24, '#5d7a3e', [1.2, .7, .6], 0), leaf(.94, .3, -.5, .2, '#6b8a48', [.6, .8, 1.2], 0), leaf(-.3, 1.46, .8, .16, '#5d7a3e', [1.3, .4, .8], 0), ico(.96, .2, .62, .12, '#8e8679')], 'Stone Wall.')

# ---------------------------------------------------------------- the portal: a ring of old stones, the spiral in it is drawn by a shader ("swirl")
def portal():
    out = [cyl(0, .1, 0, 1.0, 1.12, .2, '#6e7078', 8, **stone(.8)) | {'scale': [.72, 1, 1.75]}, cyl(0, .27, 0, .82, .9, .16, '#82858e', 8) | {'scale': [.66, 1, 1.7]}]
    n = 14
    for i in range(n):
        a = -math.pi / 2 + (i + .5) * math.tau / n; r = 1.62; y, z = 1.86 + math.sin(a) * r, math.cos(a) * r; big = i % 3 == 1
        if y < .32: continue
        out.append({'pos': r2([0, y, z]), 'rot': r2([-math.degrees(a), 0, 0]), 'children': [loft((0, 0, 0), ['#7b7e88', '#6a6d77', '#8a8d97'][i % 3], [[-.34, .2, .15], [-.3, .27, .2], [.3, .27 if big else .23, .2], [.34, .2, .15]], 4, rot=[0, 0, 0], smooth=1, texture=TX + 'stone.svg', texScale=.9, texStrength=.7)]})
        if i % 2: out.append({'pos': r2([.26, 1.86 + math.sin(a) * 1.62, math.cos(a) * 1.62]), 'rot': r2([-math.degrees(a), 0, 0]), 'children': [box(0, 0, 0, .04, .3, .07, '#c9a8ff', glow=1), box(0, .07, 0, .04, .06, .2, '#c9a8ff', glow=1)]})
    for s in (1, -1):
        out += [sq(0, .55, s * 1.72, .5, .66, .9, '#6a6d77', **stone(.8)), tube([[0, .9, s * 1.8, .17], [0, 1.7, s * 2.12, .14], [.02, 2.6, s * 2.1, .1], [.06, 3.3, s * 1.66, .06], [.1, 3.72, s * 1.2, .008]], .14, '#565963', 6, 1), octa(.3, .62, s * 1.72, .13, '#a878ff', [.6, 1.4, 1], glow=1), ico(.35, .12, s * 2.05, .22, '#5e6068')]
    out += [octa(.0, 3.9, 0, .2, '#b48bff', [.8, 1.6, .8], glow=1), octa(0, 3.76, .42, .1, '#d8c4ff', [.8, 1.5, .8], glow=1), octa(0, 3.76, -.42, .1, '#d8c4ff', [.8, 1.5, .8], glow=1)]
    return out
save('portal', portal(), 'Where the monsters come from. The spiral is "swirl": pos, half height and half width (r), its colours from the rim to the heart, how fast it turns.', lamp={'color': '#8f6bff', 'r': 5, 'power': .85, 'flicker': .3}, emitters=[{'offset': [.2, 1.2, 0], 'color': '#b48bff', 'rate': 5, 'rise': .7, 'life': 1.1, 'size': .13, 'spread': 2.2}],
    swirl=[{'pos': [0, 1.86, 0], 'r': [1.62, 1.62], 'colors': ['#3a1c8c', '#7c4dff', '#e4d4ff'], 'speed': 1}])
P0 = portal(); R = rnd(5)
brk = [json.loads(json.dumps(p)) for p in P0[:2]]
for s, h in ((1, .9), (-1, .6)): brk += [sq(0, .5 if s > 0 else .4, s * 1.72, .54, .66, h, '#6a6d77', **stone(.8)), ico(.05, .5 + h * .55, s * 1.7, .24, '#5e6068', [1, .6, 1.1])]
brk += [tube([[.0, .9, 1.8, .17], [0, 1.4, 2.0, .14], [.03, 1.75, 2.12, .09]], .14, '#565963', 6, 1), tube([[.7, .14, -1.9, .13], [1.1, .16, -1.2, .1], [1.2, .14, -.5, .02]], .1, '#565963', 6, 1)]
for i, (x, z) in enumerate(((.7, .5), (.35, -.6), (1.05, -.1), (-.5, .9), (-.65, -.4), (.9, 1.3), (-.3, -1.4), (.1, .2))): brk.append({'pos': [x, .3 if abs(x) < .6 and abs(z) < 1.4 else .16, z], 'rot': r2([R.random() * 30, R.random() * 180, 70 + R.random() * 40]), 'children': [loft((0, 0, 0), ['#7b7e88', '#6a6d77', '#8a8d97'][i % 3], [[-.3, .18, .14], [-.26, .25, .19], [.26, .24, .19], [.3, .16, .13]], 4, smooth=1)]})
brk += [octa(.8, .12, -.7, .12, '#6a5a94', [.8, 1.4, .8]), octa(.4, .4, .6, .09, '#6a5a94', [.8, 1.4, .8])]
save('portal_broken', brk, 'What is left of a destroyed portal (v35).')
if __name__ == '__main__':
    for k, v in M.items(): open(os.path.join(OUT, k + '.json'), 'w').write(out(v))
    print(len(M), 'models', sum(len(out(v)) for v in M.values()) // 1024, 'KB')
