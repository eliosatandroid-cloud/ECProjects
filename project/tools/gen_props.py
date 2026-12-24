#!/usr/bin/env python3
"""v38: the scenery. Writes data/models/<prop>.json for trees, groves, rocks, wreckage, plants and the village's new things.
   python3 tools/gen_props.py            (then: node tools/build.js)
One tile is 2 x 2 metres. A 2 x 2 tile prop is drawn 4 x 4 m, a 2 x 1 tile prop 4 (along X) x 2 m, both at scale 1.
Which of them stand in which level, and how often: data/props.json (sets) and "props" in data/regions/*.json."""
import json, math, os, random
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'models')
M = {}
r2 = lambda v: [r2(q) for q in v] if isinstance(v, (list, tuple)) else round(v, 3) if isinstance(v, (int, float)) and not isinstance(v, bool) else v
def P(shape, pos, color, **k):
    p = {'shape': shape, 'pos': r2(pos)}
    if 'rot' in k: p['rot'] = r2(k.pop('rot'))
    for a, b in k.items():
        if b is not None: p[a] = r2(b) if isinstance(b, (int, float, list, tuple)) and not isinstance(b, bool) else b
    p['color'] = color; return p
box = lambda x, y, z, sx, sy, sz, c, **k: P('box', (x, y, z), c, size=[sx, sy, sz], **k)
cyl = lambda x, y, z, rt, rb, h, c, d=7, **k: P('cylinder', (x, y, z), c, radiusTop=rt, radiusBottom=rb, height=h, detail=d, **k)
cone = lambda x, y, z, r, h, c, d=7, **k: P('cone', (x, y, z), c, radius=r, height=h, detail=d, **k)
ico = lambda x, y, z, r, c, s=None, d=0, **k: P('ico', (x, y, z), c, radius=r, detail=d, scale=s, **k)
leaf = lambda x, y, z, r, c, s=None, d=1, **k: P('ico', (x, y, z), c, radius=r, detail=d, scale=s, facet=True, **k)
tube = lambda pts, r, c, d=5, sm=1, **k: P('tube', (0, 0, 0), c, points=[r2(p) for p in pts], radius=r, detail=d, smooth=sm, **k)
def save(id, parts, note=None, **k): M[id] = {'id': id, **({'note': note} if note else {}), **k, 'parts': parts}
def move(parts, x=0, z=0, s=1.0, turn=0, y=0):
    """A copy of some parts moved, scaled and turned (as one group)."""
    return {'pos': r2([x, y, z]), 'rot': r2([0, turn, 0]), **({'gscale': s} if s != 1 else {}), 'children': parts}
def flat(parts, x=0, z=0, s=1.0, turn=0, tint=1.0):
    """The same, worked out into plain parts (groups have no scale of their own)."""
    out = []; a = math.radians(turn); ca, sa = math.cos(a), math.sin(a)
    for p in parts:
        q = json.loads(json.dumps(p)); X, Y, Z = q['pos']; q['pos'] = r2([x + (X * ca + Z * sa) * s, Y * s, z + (-X * sa + Z * ca) * s])
        rot = q.get('rot', [0, 0, 0])
        if q['shape'] in ('cone', 'cylinder', 'ico', 'sphere') and not any(rot): q['rot'] = [0, round(turn % 360, 1), 0]
        elif q['shape'] == 'tube': q['points'] = [r2([(u[0] * ca + u[2] * sa) * s, u[1] * s, (-u[0] * sa + u[2] * ca) * s] + ([u[3] * s] if len(u) > 3 else [])) for u in q['points']]
        else: out.append({'pos': q['pos'], 'rot': [0, round(turn, 1), 0], 'children': [q]}); q['pos'] = [0, 0, 0]; q = scale(q, s, tint); continue
        out.append(scale(q, s, tint))
    return out
def scale(q, s, tint=1.0):
    for k in ('radius', 'radiusTop', 'radiusBottom', 'height', 'tube'):
        if k in q: q[k] = r2(q[k] * s)
    if 'size' in q: q['size'] = r2([v * s for v in q['size']])
    if tint != 1: q['color'] = shade(q['color'], tint)
    return q
def shade(c, k): return '#' + ''.join('%02x' % max(0, min(255, round(int(c[i:i + 2], 16) * k))) for i in (1, 3, 5))
def rnd(seed): return random.Random(seed)

# ------------------------------------------------------------------ trees
BARK, BARK2, BIRCH = '#5a3b22', '#6b4a2c', '#ded8c8'
def pine(h, w, n, c0, c1, trunk=0.8, tr=0.17, lean=0.0, seed=1, d=7):
    R = rnd(seed); out = [cyl(0, trunk / 2 + .1, 0, tr * .8, tr * 1.25, trunk + .3, BARK, 6)]; step = (h - trunk) / (n + .45)
    for i in range(n):
        u = i / max(1, n - 1); r = w * (1 - u * .62) * (1 + (R.random() - .5) * .1); hh = step * 1.85 * (1 - u * .1); y = trunk + step * i + hh / 2
        c = '#' + ''.join('%02x' % round(int(c0[k:k + 2], 16) * (1 - u) + int(c1[k:k + 2], 16) * u) for k in (1, 3, 5))
        out.append(cone(lean * (y - trunk), y, (R.random() - .5) * .08, r, hh, c, d, rot=[(R.random() - .5) * 5, R.random() * 60, (R.random() - .5) * 5 - lean * 40]))
    return out
def crown(balls, trunkh, tr, bark=BARK2, branches=()):
    out = [cyl(0, trunkh / 2, 0, tr * .72, tr * 1.3, trunkh, bark, 7)]
    for a in branches: out.append(tube([[0, trunkh * a[0], 0, tr * .6], [a[1] * .5, trunkh * a[0] + (a[2] - trunkh * a[0]) * .6, a[3] * .5, tr * .5], [a[1], a[2], a[3], tr * .3]], tr, bark))
    for i, (x, y, z, r, c) in enumerate(balls): out.append(leaf(x, y, z, r * (1 if r > .65 else 1.1), c, [1, .86, 1], 1 if r > .65 else 0, rot=[i * 37 % 60, i * 71 % 90, 0]))
    return out
T = {}
T['pine'] = pine(3.6, 1.05, 3, '#2f6b3a', '#3d8a4a')
T['pine_tall'] = pine(5.2, 1.0, 5, '#285f36', '#3a8248', 1.2, .17, seed=3)
T['pine_young'] = pine(1.9, .68, 2, '#3a7a40', '#4c9a52', .35, .09, seed=4, d=6)
T['pine_wide'] = pine(4.2, 1.35, 4, '#23563a', '#33784a', .7, .24, seed=6, d=8)
T['pine_bent'] = pine(3.1, .95, 4, '#48663a', '#5f8148', .7, .16, lean=.2, seed=8)
def oak(g, seed=0): return crown([(0, 2.55, 0, 1.0, g[0]), (.72, 2.1, .3, .66, g[1]), (-.66, 2.2, -.28, .7, g[2]), (.1, 2.15, -.72, .6, g[1]), (-.2, 2.05, .72, .58, g[2])], 1.9, .2, branches=[(.7, .6, 1.9, .25), (.62, -.55, 1.95, -.2)])
def round_(g): return crown([(0, 2.35, 0, 1.18, g[0]), (.35, 3.05, .1, .7, g[1]), (-.8, 1.95, .2, .5, g[2])], 1.7, .19)
def tall(g): return crown([(0, 2.3, 0, .72, g[2]), (.12, 3.0, .08, .78, g[0]), (-.1, 3.75, 0, .58, g[1])], 2.0, .13, BIRCH) + [box(.0, y, z, .28, .05, .1, '#3a3630') for y, z in ((.5, .06), (.95, -.05), (1.35, .05))]
GREEN, LIME, AUT, RED, PINK = ('#4a8a3a', '#5a9c46', '#3f7a34'), ('#7aa844', '#8dbb52', '#6a983c'), ('#d08a2c', '#e0a23a', '#b8701f'), ('#b84a2a', '#cc6034', '#9a3a22'), ('#e6a3bd', '#f2bdd0', '#d68aa8')
T['oak'] = oak(GREEN); T['oak_round'] = round_(('#55923f', '#66a84c', '#478036')); T['birch'] = tall(LIME)
T['autumn'] = oak(AUT); T['maple'] = round_(RED); T['birch_gold'] = tall(('#d9b23c', '#e8c654', '#c29a2e')); T['blossom'] = oak(PINK)
def dead(c='#5c4a3a', k=1.0): return [cyl(0, .9, 0, .12, .25, 1.8, c, 6, rot=[0, 0, 3]),
    tube([[0, 1.5, 0, .12], [.35, 2.1, .15, .09], [.95, 2.6, .2, .03]], .1, c), tube([[0, 1.6, 0, .12], [-.25, 2.3, -.1, .08], [-.2, 3.1, -.25, .02]], .1, c),
    tube([[.4, 2.15, .15, .06], [.4, 2.6, .4, .04], [.55, 2.95, .55, .015]], .06, c), tube([[-.02, 1.15, 0, .09], [-.5, 1.55, .25, .06], [-.8, 2.1, .3, .02]], .08, c), tube([[-.22, 2.2, -.1, .05], [-.65, 2.6, -.3, .02]], .05, c)]
T['dead'] = dead(); T['dead_pale'] = dead('#8a7d6c')
for k, v in T.items():
    if k != 'pine': save('tree_' + k, v)
# a stand of trees on 2 x 2 tiles
def grove(id, picks, seed, floor=()):
    R = rnd(seed); spots = [(-1.05, -1.0), (1.05, -.95), (0.05, .1), (-1.1, 1.05), (1.0, 1.1)]; out = []
    for (x, z), k in zip(spots, picks):
        if k: out += flat(T[k], x + (R.random() - .5) * .3, z + (R.random() - .5) * .3, .8 + R.random() * .3, R.random() * 360, .93 + R.random() * .14)
    for f in floor: out += f
    save(id, out, 'A stand of trees on 2 x 2 tiles.')

# ------------------------------------------------------------------ small plants (never in the way)
def blade(x, z, h, w, c, tx, tz): return cone(x + tx * h * .004, h / 2 - .03, z + tz * h * .004, w, h, c, 3, soft=True, open=True, rot=[tz, (x * 50 + z * 90) % 120, -tx])
def tuft(n, h, w, cols, seed, spread=.16, lean=20):
    R = rnd(seed); out = []
    for i in range(n):
        a = i / n * math.tau + R.random() * .5; d = spread * (.4 + R.random() * .6); hh = h * (.65 + R.random() * .5)
        out.append(blade(math.cos(a) * d, math.sin(a) * d, hh, w, cols[i % len(cols)], math.cos(a) * lean * (.5 + R.random()), math.sin(a) * lean * (.5 + R.random())))
    return out
save('grass_tuft', tuft(6, .4, .075, ['#5c9a3e', '#6fae48', '#4c8636'], 1))
save('grass_clump', tuft(6, .36, .075, ['#5c9a3e', '#6fae48', '#4c8636'], 2) + flat(tuft(4, .24, .05, ['#6fae48', '#5c9a3e'], 3), .42, .2) + flat(tuft(3, .2, .05, ['#4c8636'], 4), -.25, .38))
save('grass_long', tuft(8, .75, .08, ['#6d9a44', '#86b152', '#5a8538'], 5, .2, 14))
save('grass_dry', tuft(7, .52, .075, ['#b59a4e', '#c9af62', '#9a8240'], 6, .18, 20))
save('grass_gray', tuft(6, .4, .075, ['#7f8a5c', '#949e6c', '#6c764c'], 7, .16, 24))
def flowers(id, petals, heart, seed, n=5, h=.34):
    R = rnd(seed); out = tuft(4, .2, .05, ['#4f8d3a', '#61a046'], seed, .2, 26)
    for i in range(n):
        a = i / n * math.tau + R.random(); d = .12 + R.random() * .34; x, z, y = math.cos(a) * d, math.sin(a) * d, h * (.7 + R.random() * .5)
        out += [cyl(x, y / 2, z, .014, .02, y, '#5a9a42', 3, soft=True, open=True), P('octa', (x, y, z), petals[i % len(petals)], radius=.095, scale=[1, .45, 1]), cone(x, y + .05, z, .045, .05, heart, 3, open=True)]
    save(id, out)
flowers('flowers_yellow', ['#f2cf3c', '#f7e07a'], '#b5741e', 11); flowers('flowers_blue', ['#5a86e0', '#8aa8f0'], '#f2e28a', 12)
flowers('flowers_white', ['#f4f1e6', '#fff'.replace('#fff', '#ffffff')], '#f0c23c', 13, 6); flowers('flowers_red', ['#d8402e', '#e8604a'], '#2c1c18', 14, 5, .4); flowers('flowers_violet', ['#9a62c8', '#b98ade'], '#f2e28a', 15)
save('fern', [q for a in range(0, 360, 52) for q in [P('lock', (0, 0, 0), ['#3f7f3a', '#4c9444', '#357030'][a // 52 % 3], points=[r2([0, .04, 0, .05, .02]), r2([math.cos(math.radians(a)) * .28, .34, math.sin(math.radians(a)) * .28, .17, .03]), r2([math.cos(math.radians(a)) * .6, .2, math.sin(math.radians(a)) * .6, .01, .01])], out=[0, -3, 0], detail=4, smooth=1)]])
def bush(balls): return [leaf(x, y, z, r, c, [1.1, .85, 1.1], d=1 if r > .4 else 0, rot=[i * 40 % 70, i * 63 % 90, 0]) for i, (x, y, z, r, c) in enumerate(balls)]
save('bush_round', bush([(0, .36, 0, .5, '#4a8c3c')]) + bush([(.5, .2, .2, .28, '#5a9c48')]))
save('bush_wide', bush([(-.35, .3, 0, .42, '#3b7a38'), (.3, .34, .08, .46, '#478a40'), (.02, .22, .42, .3, '#549a4a')]))
save('bush_berry', bush([(0, .34, 0, .48, '#3a7238'), (.36, .24, -.2, .32, '#468240')]) + [P('octa', p, '#d23a3a', radius=.06) for p in ((.3, .62, .22), (-.28, .58, .26), (.02, .74, -.1), (.5, .4, .1), (-.42, .36, -.12), (.12, .46, .46))])
save('bush_flower', bush([(0, .34, 0, .48, '#4c8a44'), (-.38, .22, .18, .3, '#5a9a4e')]) + [P('octa', p, c, radius=.075) for p, c in (((.28, .62, .24), '#f0a6c4'), ((-.25, .62, .22), '#fbe3ee'), ((.02, .76, -.12), '#f0a6c4'), ((.42, .4, -.1), '#fbe3ee'), ((-.55, .36, .26), '#f0a6c4'), ((.1, .5, .46), '#f7c8da'))])
save('bush_dry', [tube([[0, 0, 0, .03], [math.cos(a) * .22, .28, math.sin(a) * .22, .022], [math.cos(a + .3) * .5, .42 + (i % 3) * .08, math.sin(a + .3) * .5, .008]], .02, ['#8a6f48', '#a08458'][i % 2], 3) for i, a in enumerate([k * math.tau / 9 for k in range(9)])])
def shroom(x, z, h, r, c, stem='#e8dcc4', spots=None):
    o = [cyl(x, h / 2, z, r * .3, r * .38, h, stem, 5), cone(x, h + r * .28, z, r, r * .75, c, 7)]
    if spots: o += [P('octa', (x + math.cos(a) * r * .55, h + r * .36, z + math.sin(a) * r * .55), spots, radius=r * .13) for a in (0.4, 2.4, 4.4)]
    return o
save('mushrooms_red', shroom(0, 0, .22, .17, '#c93a2e', spots='#fff4e4') + shroom(.24, .12, .14, .11, '#d84c3a', spots='#fff4e4') + shroom(-.16, .2, .1, .08, '#c93a2e'))
save('mushrooms_brown', shroom(0, 0, .17, .15, '#9a6a3c') + shroom(-.2, .1, .12, .11, '#b07e4a') + shroom(.17, .17, .1, .1, '#8a5c34') + shroom(.08, -.2, .08, .07, '#b07e4a'))
save('leaves_fallen', [P('octa', (math.cos(i * 2.4) * (.1 + i * .055), .02, math.sin(i * 2.4) * (.1 + i * .055)), ['#c8792c', '#d9a23c', '#a8542a'][i % 3], radius=.1, scale=[1, .12, .6], rot=[0, i * 50, 0]) for i in range(9)])
save('twigs', [tube([[-.4, .03, .05, .02], [0, .06, 0, .025], [.42, .03, -.1, .012]], .02, '#6b4f34', 4), tube([[.05, .05, 0, .016], [.22, .06, .2, .008]], .016, '#6b4f34', 4), tube([[-.2, .03, -.25, .015], [.2, .04, -.32, .01]], .016, '#7d6040', 4)])
save('lily_pads', [cyl(x, -.115, z, r, r, .025, c, 8) for x, z, r, c in ((0, 0, .3, '#4c9a4a'), (.52, .2, .22, '#5aab54'), (-.35, .42, .2, '#3f8a42'), (.18, -.5, .17, '#5aab54'))] + [P('octa', (.04, -.03, .02), '#f6c3d8', radius=.13, scale=[1, .7, 1]), P('octa', (.04, .02, .02), '#fff1c4', radius=.05)], 'Floats on water.')
save('cattails', [q for i, (x, z, h) in enumerate(((0, 0, 1.1), (.18, .1, .9), (-.15, .14, 1.0), (.06, -.2, .8), (-.2, -.1, .7))) for q in [cyl(x, h / 2, z, .016, .024, h, '#7d9a48', 3, soft=True, open=True, rot=[(i - 2) * 3, 0, (i % 3 - 1) * 5]), cyl(x, h - .06, z, .042, .042, .2, '#6b4526', 5, rot=[(i - 2) * 3, 0, (i % 3 - 1) * 5])]] + tuft(6, .75, .045, ['#6d9a44', '#5a8538'], 21, .22, 12))

# ------------------------------------------------------------------ rocks
G1, G2, G3, MOSS = '#7a7f86', '#6b7077', '#8b9097', '#5d8a3e'
rock = lambda x, y, z, r, c, s, a=0, d=1: P('ico', (x, y, z), c, radius=r, detail=d, scale=s, facet=True, rot=[a % 40, a, a % 25])
def rocks(pre, c1, c2, c3):
    save(pre + '_tall', [rock(0, 1.05, 0, .95, c1, [.75, 1.35, .7], 15), rock(.62, .4, .35, .5, c2, [1, .9, .9], 50, 0), rock(-.55, .3, -.4, .42, c3, [1.1, .8, 1], 80, 0)])
    save(pre + '_slabs', [rock(0, .28, 0, 1.0, c2, [1.15, .34, .95], 10), rock(.1, .72, -.08, .82, c1, [1.05, .34, .95], 40), rock(-.12, 1.1, .05, .55, c3, [1.05, .36, 1], 75)])
    save(pre + '_split', [rock(-.42, .7, 0, .85, c1, [.62, 1.05, .95], 5), rock(.5, .55, .1, .75, c3, [.62, .95, .95], 28), rock(.1, .15, .75, .3, c2, [1.1, .7, 1], 60, 0)])
    save(pre + '_outcrop', [rock(-.6, 1.15, -.5, 1.4, c1, [.85, 1.15, .8], 12), rock(.75, .8, -.3, 1.15, c3, [.9, .95, .9], 42), rock(.1, .6, .85, 1.1, c2, [1.15, .7, .75], 70), rock(-1.25, .4, .8, .62, c3, [1, .85, 1], 25, 0), rock(1.35, .3, 1.0, .5, c1, [1, .8, 1], 55, 0), rock(1.4, .25, -1.2, .42, c2, [1, .8, 1], 85, 0)], 'Rocks on 2 x 2 tiles.')
rocks('rock', G1, G2, G3); rocks('rock_tan', '#a8926c', '#94805c', '#bca67e'); rocks('rock_dark', '#5a544d', '#4c4741', '#69625a')
save('rock_mossy', [rock(0, .55, 0, 1.0, '#747a72', [1.1, .8, 1], 20), rock(.05, .86, -.02, .82, MOSS, [1.0, .62, .95], 44), rock(.85, .24, .45, .42, '#676c66', [1, .8, 1], 60, 0), rock(-.8, .2, .4, .34, MOSS, [1, .7, 1], 10, 0)])
save('cairn', [rock(0, .16, 0, .5, G2, [1, .42, .9], 10, 0), rock(.03, .5, .02, .4, G3, [1, .42, .95], 60, 0), rock(-.03, .78, 0, .31, G1, [1, .45, 1], 95, 0), rock(.02, 1.02, .01, .22, G3, [1, .5, 1], 30, 0), rock(0, 1.2, 0, .13, G2, [1, .7, 1], 70, 0)], 'Stones a traveller has piled up.')
save('standing_stone', [P('loft', (0, 0, 0), '#80857f', rings=[[-.1, .5, .3], [.6, .46, .28], [1.5, .38, .24], [2.1, .22, .16]], detail=6, smooth=1, facet=True, rot=[3, 20, 4]), box(.0, 1.35, .27, .07, .5, .05, '#9fe0d0', glow=.55, rot=[3, 20, 4]), box(.0, 1.5, .27, .3, .07, .05, '#9fe0d0', glow=.55, rot=[3, 20, 40]), rock(.55, .12, .3, .25, MOSS, [1, .6, 1], 30, 0)], 'An old stone with a rune that still glows a little.', lamp={'color': '#8fe8d0', 'r': 2.4, 'power': .35})
save('pebbles_wide', [rock(x, .05, z, r, c, [1, .6, 1], i * 40, 0) for i, (x, z, r, c) in enumerate(((0, 0, .15, G3), (.35, .15, .11, G1), (-.28, .22, .12, G2), (.1, -.35, .09, G3), (-.4, -.2, .08, G1), (.5, -.25, .07, G2)))])

# ------------------------------------------------------------------ what earlier fights and travellers left behind
WOOD, WOOD2, OLD, IRON, STEEL, RUST = '#7a5430', '#92683e', '#6e5a44', '#5c6068', '#b9c0c8', '#8a5a3c'
def wheel(r=.5, broken=False, c=WOOD2):
    o = [P('torus', (0, 0, 0), c, radius=r, tube=r * .11, detail=12), cyl(0, 0, 0, r * .17, r * .17, r * .3, '#5c3e24', 6, rot=[90, 0, 0])]
    return o + [box(math.cos(math.radians(a)) * r * .5, math.sin(math.radians(a)) * r * .5, 0, r * .95, r * .1, r * .09, c, rot=[0, 0, a]) for a in ((0, 60, 120, 180, 240) if broken else range(0, 360, 45))]
G = lambda pos, rot, ch: {'pos': r2(pos), 'rot': r2(rot), 'children': ch}
_w = P('torus', (0, 0, 0), WOOD, radius=.5, tube=.05)
save('cart_wheel', [G((0, .07, 0), (84, 20, 0), wheel(.48, True)), G((.42, .05, .4), (0, 35, 0), [box(0, 0, 0, .6, .05, .09, OLD)])])
save('cart_broken', [G((-.1, .5, 0), (0, 0, -14), [box(0, 0, 0, 2.1, .1, 1.1, WOOD), box(0, .25, .52, 2.1, .42, .07, WOOD2), box(-.35, .22, -.52, 1.4, .36, .07, WOOD2), box(1.02, .24, 0, .07, .4, 1.1, WOOD2), box(-.3, .07, 0, .06, .03, 1.1, '#5c3e24'), box(.4, .07, 0, .06, .03, 1.1, '#5c3e24')]),
    G((-.45, .5, .72), (0, 0, 10), wheel(.5)), G((.85, .09, .95), (82, 0, 30), wheel(.48, True)), box(-1.55, .42, .25, 1.1, .08, .08, OLD, rot=[0, 8, 24]), box(-1.6, .32, -.25, 1.1, .08, .08, OLD, rot=[0, -6, 17]),
    ico(.2, .72, .1, .28, '#c9a55a', [1.2, .7, 1]), ico(.62, .55, -.18, .24, '#b8924a', [1.1, .8, 1]), box(.95, .16, -.75, .42, .34, .4, WOOD2, rot=[0, 25, 0]), box(-.7, .05, -.85, .8, .05, .16, OLD, rot=[0, 30, 0])], 'A cart that did not make it, on 2 x 1 tiles.')
save('wagon_wreck', [G((.1, .62, -.1), (12, 12, 5), [box(0, 0, 0, 2.7, .12, 1.4, WOOD), box(0, .28, .68, 2.7, .46, .08, WOOD2), box(-.4, .28, -.68, 1.9, .46, .08, WOOD2), box(-1.32, .28, 0, .08, .46, 1.4, WOOD2)] + [tube([[x, .4, -.66, .035], [x, 1.3, -.45, .035], [x, 1.55, 0, .035], [x, 1.3, .45, .035], [x, .4, .66, .035]], .035, OLD, 4) for x in (-1.1, -.1, .9)] + [P('ribbon', (0, 0, 0), '#d8cba8', points=[[-.6, 1.42, -.32, 1.1], [-.6, 1.6, 0, 1.1], [-.6, 1.4, .36, 1.05], [-.62, .75, .7, .9]], side=[1, 0, 0], smooth=1, across=2, bend=.02)]),
    G((-.9, .5, 1.0), (4, 12, 0), wheel(.52)), G((1.2, .08, 1.35), (84, 0, 10), wheel(.5, True)), G((1.05, .5, -1.05), (10, 12, 0), wheel(.52, True)), box(-1.4, .22, -1.25, .5, .44, .5, WOOD2, rot=[0, 20, 0]), box(-.8, .17, -1.5, .4, .34, .4, WOOD, rot=[0, -15, 0]), cyl(1.65, .2, .3, .2, .2, .5, WOOD2, 8, rot=[90, 40, 0]), box(.3, .04, 1.55, 1.0, .05, .16, OLD, rot=[0, 12, 0])], 'A covered wagon lost to monsters, on 2 x 2 tiles.')
mound = lambda c='#6e5638', r=.24: ico(0, .02, 0, r, c, [1, .35, 1])
save('sword_ground', [mound(), G((0, .55, 0), (6, 25, 10), [box(0, -.08, 0, .1, .9, .03, STEEL), box(0, .4, 0, .4, .07, .08, '#b08a3c'), cyl(0, .54, 0, .035, .035, .22, '#5a3222', 5), P('octa', (0, .68, 0), '#b08a3c', radius=.06)])], 'Somebody lost it, or left it.')
save('greatsword_ground', [mound(r=.3), G((0, .85, 0), (-8, 60, -9), [box(0, -.1, 0, .15, 1.45, .035, '#9aa2ab'), box(0, -.1, 0, .04, 1.4, .05, '#c6ccd4'), box(0, .66, 0, .6, .09, .1, IRON), cyl(0, .88, 0, .04, .04, .36, '#3c2c22', 5), P('octa', (0, 1.1, 0), IRON, radius=.08), P('ribbon', (.06, 0, 0), '#a83a30', points=[[0, .72, 0, .1], [.16, .5, .03, .13], [.12, .2, .06, .09]], side=[0, 0, 1], smooth=1, across=1, bend=0)])], 'A grave marker for a knight.')
save('spear_ground', [mound(r=.16), G((0, .8, 0), (14, 40, -16), [cyl(0, 0, 0, .026, .03, 1.7, WOOD, 5), cone(0, .95, 0, .07, .3, STEEL, 4), cyl(0, .76, 0, .045, .045, .08, '#a83a30', 5)])])
save('axe_ground', [ico(0, .12, 0, .3, OLD, [1.1, .45, 1.0]), G((.02, .5, 0), (0, 15, 28), [cyl(0, 0, 0, .03, .035, .85, WOOD, 5), box(-.1, -.34, 0, .26, .2, .05, STEEL), box(-.24, -.34, 0, .05, .3, .04, '#d5dade')])])
def arrow(x, z, rx, rz, c='#c9b48a', f='#e8e2d2'): return G((x, .3, z), (rx, 0, rz), [cyl(0, 0, 0, .014, .014, .66, c, 4), box(0, .27, 0, .09, .13, .008, f), box(0, .27, 0, .008, .13, .09, f)])
save('arrow_ground', [arrow(0, 0, 18, -22)]); save('arrows_ground', [arrow(0, 0, 18, -20), arrow(.38, .16, 26, -14, f='#c84a3a'), arrow(-.22, .36, 10, -30), arrow(.2, -.36, 32, -20, f='#c84a3a')])
save('shield_ground', [G((0, .22, 0), (-52, 30, 0), [cyl(0, 0, 0, .42, .42, .06, '#8a3b30', 10, rot=[90, 0, 0]), P('torus', (0, 0, .02), IRON, radius=.42, tube=.035, detail=10), P('sphere', (0, 0, .05), IRON, radius=.1, detail=6), box(0, 0, .035, .8, .06, .02, '#d8c08a'), box(.14, .2, .035, .05, .3, .02, '#3c2018', rot=[0, 0, 40])])])
save('helmet_ground', [G((0, .15, 0), (20, 40, 24), [P('sphere', (0, .02, 0), '#8d949c', radius=.2, scale=[1, .95, 1], detail=8), box(.17, -.02, 0, .08, .05, .24, '#22262c'), box(0, .2, 0, .34, .05, .04, '#b08a3c'), cyl(0, -.12, 0, .2, .21, .06, IRON, 8)])])
save('banner_torn', [cyl(0, 1.05, 0, .035, .045, 2.1, WOOD, 5, rot=[4, 0, 6]), cyl(-.35, 1.9, 0, .025, .025, .8, WOOD, 4, rot=[0, 0, 96]), P('ribbon', (-.42, 0, .0), '#8a3344', points=[[0, 1.86, 0, .6], [.02, 1.4, .06, .58], [-.03, .98, .0, .4], [.05, .72, .05, .1]], side=[1, .1, 0], smooth=2, across=2, bend=.05), P('octa', (-.42, 1.45, .06), '#e0c060', radius=.12, scale=[1, 1, .25]), mound(r=.2)])
save('skull', [P('sphere', (0, .13, 0), '#e0d8c2', radius=.14, scale=[1.05, .95, .9], detail=7), box(.1, .05, 0, .1, .08, .14, '#d4cbb2'), box(.125, .14, .055, .04, .05, .05, '#2a2420'), box(.125, .14, -.055, .04, .05, .05, '#2a2420'), tube([[-.3, .04, .2, .03], [.05, .04, .32, .02]], .03, '#d4cbb2', 4)])
save('giant_ribs', [tube([[-1.7, .35, 0, .15], [-.6, .75, 0, .17], [.6, .72, 0, .16], [1.6, .25, 0, .1]], .15, '#d8cfb6', 6)] + [tube([[x, .72 - abs(x) * .12, s * .1, .09], [x + .08, 1.35 - abs(x) * .3, s * .62, .075], [x + .16, .7 - abs(x) * .15, s * .92, .055], [x + .1, .04, s * .74, .03]], .08, '#e4dcc6', 5) for x in (-1.1, -.45, .2, .85) for s in (1, -1)] + [P('sphere', (1.75, .3, .08), '#e0d8c2', radius=.34, scale=[1.25, .85, .95], detail=7), box(2.08, .16, .08, .3, .16, .36, '#d4cbb2')], 'What is left of something very big, on 2 x 1 tiles.')
save('crates_old', [box(-.3, .34, -.1, .68, .66, .68, WOOD2, rot=[0, 14, 0]), box(-.3, .34, -.1, .72, .1, .72, WOOD, rot=[0, 14, 0]), box(.45, .26, .2, .52, .5, .52, WOOD, rot=[0, -24, 0]), box(-.22, .9, -.06, .44, .42, .44, WOOD, rot=[0, 48, 0]), cyl(.35, .3, -.55, .2, .2, .6, WOOD2, 8), cyl(.35, .3, -.55, .215, .215, .07, IRON, 8), box(.1, .04, .75, .7, .05, .12, OLD, rot=[0, 20, 0])])
save('barrel_broken', [G((0, .24, 0), (90, 35, 0), [cyl(0, 0, 0, .22, .25, .6, WOOD2, 9), cyl(0, .2, 0, .25, .255, .06, IRON, 9), cyl(0, .305, 0, .2, .2, .02, '#2c1e14', 9)]), box(.5, .03, .3, .5, .04, .1, OLD, rot=[0, 50, 0]), box(.35, .03, -.35, .42, .04, .1, OLD, rot=[0, -20, 0])])
save('gravestones', [box(-.42, .4, -.1, .5, .8, .16, '#8b8f8c', rot=[4, 85, 3]), cyl(-.42, .8, -.1, .25, .25, .16, '#8b8f8c', 9, rot=[94, 85, 3]), box(.45, .32, .25, .42, .64, .14, '#7b807e', rot=[-6, 95, -9]), box(-.05, .06, -.05, 1.5, .1, .8, '#6d5a3c'), leaf(.05, .05, .55, .2, MOSS, [1.2, .4, 1], 0), box(-.33, .5, -.1, .02, .05, .26, '#5c605e'), box(-.33, .38, -.1, .02, .05, .2, '#5c605e')])
save('grave_cross', [ico(0, .03, 0, .42, '#6d5a3c', [1.5, .32, .75]), box(-.45, .42, 0, .08, .85, .09, OLD, rot=[3, 0, 5]), box(-.45, .56, 0, .08, .09, .5, OLD, rot=[7, 0, 5])])
save('catapult_wreck', [box(0, .3, .62, 2.6, .18, .16, WOOD, rot=[0, 4, 4]), box(0, .3, -.62, 2.6, .18, .16, WOOD, rot=[0, -3, -3]), box(.9, .3, 0, .16, .16, 1.4, WOOD2), box(-.9, .26, 0, .16, .16, 1.4, WOOD2), box(.25, .95, .6, .14, 1.2, .14, WOOD2, rot=[0, 0, 14]), box(.25, .85, -.6, .14, 1.1, .14, WOOD2, rot=[0, 0, -8]), box(.3, 1.45, .1, .14, .14, 1.3, WOOD, rot=[8, 0, 0]), box(-.75, .75, .1, 2.2, .13, .13, OLD, rot=[0, 12, 28]), P('sphere', (-1.72, .22, .35), IRON, radius=.26, scale=[1, .5, 1], detail=7), G((1.05, .42, .95), (4, 0, 0), wheel(.42)), G((-1.0, .07, -1.25), (86, 0, 0), wheel(.42, True)), G((-1.0, .42, .95), (-8, 0, 0), wheel(.42)), rock(1.45, .22, -1.0, .3, G1, [1, .9, 1], 20, 0), rock(1.05, .18, -1.4, .24, G3, [1, .9, 1], 60, 0)], 'An old siege engine, on 2 x 2 tiles.')
save('campfire_old', [ico(math.cos(a) * .38, .07, math.sin(a) * .38, .12, [G1, G2, G3][i % 3], [1, .75, 1]) for i, a in enumerate([k * math.tau / 8 for k in range(8)])] + [cyl(0, .02, 0, .3, .32, .04, '#2a2522', 8), tube([[-.24, .08, .05, .045], [.24, .1, -.05, .04]], .04, '#2f2822', 5), tube([[.05, .08, -.24, .045], [-.05, .13, .22, .035]], .04, '#3a2f26', 5)])
save('signpost', [cyl(0, .8, 0, .05, .065, 1.6, WOOD, 6), G((0, 1.36, 0), (0, 25, 3), [box(.32, 0, .06, .8, .2, .05, WOOD2), cone(.78, 0, .06, .14, .16, WOOD2, 4, rot=[0, 0, -90])]), G((0, 1.08, 0), (0, 200, -4), [box(.28, 0, .06, .68, .18, .05, OLD), cone(.68, 0, .06, .13, .14, OLD, 4, rot=[0, 0, -90])]), ico(.12, .05, .1, .16, G1, [1, .6, 1])])
save('milestone', [P('loft', (0, 0, 0), '#9a9c96', rings=[[-.05, .28, .18], [.45, .26, .17], [.72, .14, .1]], detail=7, smooth=1, facet=True), box(.0, .4, .165, .2, .05, .03, '#5c605e'), box(.0, .3, .17, .14, .05, .03, '#5c605e'), leaf(.2, .04, .15, .12, MOSS, [1, .5, 1], 0)])
def bricks(L, seed, c1, c2, hs):
    R = rnd(seed); o = []; y = 0
    for row in range(5):
        x = -L / 2 + (row % 2) * .22
        while x < L / 2 - .1:
            w = .4 + R.random() * .18
            if row < hs(x / (L / 2)): o.append(box(x + w / 2, y + .15, (R.random() - .5) * .05, w - .02, .28, .5, [c1, c2, shade(c1, .9)][R.randrange(3)], rot=[0, (R.random() - .5) * 5, 0]))
            x += w
        y += .29
    return o
save('ruin_wall_low', bricks(3.5, 5, '#9a958a', '#88837a', lambda u: 4.4 - abs(u + .35) * 3.6) + [box(1.2, .13, .62, .42, .26, .34, '#88837a', rot=[0, 35, 0]), box(.4, .12, -.66, .36, .22, .3, '#9a958a', rot=[0, -25, 0]), leaf(-.8, .1, .5, .28, MOSS, [1.4, .5, .8], 0)], 'A stretch of broken wall, on 2 x 1 tiles.')
save('statue_broken', [box(0, .22, 0, 1.1, .44, 1.1, '#8f8c84'), box(0, .5, 0, .86, .14, .86, '#a19e95'), cyl(-.05, .95, .12, .11, .14, .8, '#a8a59c', 7), cyl(-.05, .85, -.14, .12, .14, .62, '#a8a59c', 7, rot=[8, 0, 0]), P('loft', (0, 1.3, 0), '#b2afa6', rings=[[0, .2, .27], [.35, .18, .24], [.62, .22, .34], [.72, .1, .14]], detail=8, smooth=1, facet=True), P('ico', (.72, .22, .62), '#b2afa6', radius=.2, detail=1, facet=True), tube([[.02, 1.95, .3, .08], [.3, 1.75, .42, .07], [.5, 1.9, .4, .05]], .07, '#a8a59c', 6), leaf(-.45, .5, .3, .22, MOSS, [1.2, .4, 1], 0)])
save('fence_broken', [cyl(-.85, .42, 0, .05, .06, .85, OLD, 5, rot=[0, 0, 5]), cyl(.8, .3, .05, .05, .06, .6, OLD, 5, rot=[12, 0, -16]), box(-.1, .6, 0, 1.6, .08, .05, WOOD, rot=[0, 2, -9]), box(-.35, .32, 0, 1.0, .08, .05, WOOD, rot=[0, 0, 4]), box(.45, .05, .4, .9, .05, .08, WOOD, rot=[0, 35, 0])])

# ------------------------------------------------------------------ farms round the village
HAY, HAY2 = '#d8b252', '#c39a3e'
save('hay_bale', [cyl(0, .5, 0, .5, .5, 1.0, HAY, 12, rot=[90, 20, 0]), P('torus', (0, .5, 0), HAY2, radius=.5, tube=.03, detail=12, rot=[0, 20, 0]), P('torus', (.0, .5, 0), '#a8822e', radius=.24, tube=.03, detail=10, rot=[0, 20, 0], scale=[1, 1, 17])] + flat(tuft(5, .22, .05, [HAY, HAY2], 31, .25, 40), .5, .5))
save('haystack', [P('loft', (0, 0, 0), HAY, rings=[[0, .85, .85], [.5, .9, .9], [1.0, .68, .68], [1.45, .3, .3], [1.6, .05, .05]], detail=9, smooth=1, facet=True), cyl(0, 1.7, 0, .03, .04, .5, WOOD, 4), G((.85, .62, .35), (0, 20, 24), [cyl(0, .1, 0, .025, .03, 1.5, WOOD, 4), box(0, -.62, 0, .03, .05, .3, IRON), box(0, -.78, .13, .03, .3, .03, IRON), box(0, -.78, 0, .03, .3, .03, IRON), box(0, -.78, -.13, .03, .3, .03, IRON)])] + flat(tuft(6, .25, .05, [HAY, HAY2], 32, .5, 40), .3, -.6))
save('scarecrow', [cyl(0, .75, 0, .05, .06, 1.5, WOOD, 5), cyl(0, 1.2, 0, .035, .035, 1.5, WOOD, 5, rot=[90, 0, 3]), P('loft', (0, .72, 0), '#5a6f9a', rings=[[0, .2, .27], [.35, .17, .24], [.58, .13, .22]], detail=8, smooth=1, facet=True), cyl(0, 1.2, .5, .09, .12, .5, '#5a6f9a', 6, rot=[90, 0, 0]), cyl(0, 1.2, -.5, .12, .09, .5, '#5a6f9a', 6, rot=[90, 0, 0]), P('sphere', (.02, 1.6, 0), '#d8bd84', radius=.19, detail=7), cyl(0, 1.74, 0, .34, .36, .04, '#8a6a34', 9, rot=[0, 0, -6]), cone(.0, 1.9, 0, .2, .34, '#9a783c', 8, rot=[0, 0, -6]), box(.18, 1.63, .07, .03, .05, .05, '#2a2018'), box(.18, 1.63, -.07, .03, .05, .05, '#2a2018')] + [cone(.0, 1.2, s * .8, .07, .22, HAY, 5, rot=[s * 90, 0, 0]) for s in (1, -1)] + [cone(.0, .66, s * .1, .1, .24, HAY, 5, rot=[180, 0, 0]) for s in (1, -1)])
def pumpkin(x, z, r, c='#dd7a24'): return [P('sphere', (x, r * .72, z), c, radius=r, scale=[1, .78, 1], detail=8, facet=True), cyl(x, r * 1.5, z, r * .12, r * .16, r * .4, '#5d7a34', 4, rot=[0, 0, 14])]
save('pumpkins', pumpkin(0, 0, .28) + pumpkin(.5, .25, .2, '#e88e34') + pumpkin(-.35, .42, .17) + [tube([[-.5, .04, -.1, .02], [0, .06, -.32, .025], [.6, .04, -.05, .015]], .02, '#5d8a3a', 4), leaf(-.45, .1, -.15, .17, '#5a9440', [1.3, .3, 1], 0), leaf(.3, .1, -.3, .15, '#4c8438', [1.3, .3, 1], 0)])
def crops(id, plant, n=4, m=3, L=3.6, W=3.4):
    o = []
    for r_ in range(m):
        z = -W / 2 + W / m * (r_ + .5); o.append(cyl(0, .02, z, .3, .42, L, '#6a4c30', 5, rot=[0, 0, 90], scale=[.32, 1, 1]))
        for i in range(n): o += flat(plant(i + r_), -L / 2 + L / n * (i + .5), z, .92 + ((i * 7 + r_ * 5) % 5) * .05, i * 77 + r_ * 31)
    save(id, o, 'A field on 2 x 2 tiles.')
crops('crops_cabbage', lambda i: [leaf(0, .22, 0, .2, '#8cc060', [1, .85, 1], 0), leaf(.0, .15, .0, .3, '#5f9c48', [1, .42, 1], 0)], 5)
crops('crops_wheat', lambda i: tuft(8, .85, .05, ['#dcb850', '#c9a03c', '#e6c768'], 40 + i % 3, .26, 9), 5, 4)
crops('crops_corn', lambda i: tuft(5, 1.2, .07, ['#5c9440', '#6faa4c'], 50 + i % 3, .16, 13) + [cyl(.1, .7, .06, .05, .06, .26, '#f0c840', 5, rot=[0, 0, -14])], 4)
save('training_dummy', [cyl(0, .6, 0, .06, .08, 1.2, WOOD, 6), P('loft', (0, .62, 0), '#c7a566', rings=[[0, .2, .26], [.4, .22, .28], [.62, .13, .17]], detail=8, smooth=1, facet=True), P('sphere', (0, 1.42, 0), '#c7a566', radius=.18, detail=7), cyl(0, 1.1, 0, .045, .045, 1.1, WOOD2, 5, rot=[90, 0, 0]), cyl(0, .82, 0, .235, .24, .06, '#6a4024', 8), box(.21, 1.0, 0, .02, .22, .05, '#a8322a', rot=[45, 0, 0]), box(.21, 1.0, 0, .02, .22, .05, '#a8322a', rot=[-45, 0, 0]), box(0, .06, 0, .9, .1, .14, WOOD), box(0, .06, 0, .14, .1, .9, WOOD)])
save('spike_barrier', [cyl(0, .45, 0, .08, .08, 1.7, WOOD, 6, rot=[90, 0, 0])] + [q for z in (-.6, -.2, .2, .6) for q in [cyl(0, .5, z, .04, .06, 1.35, WOOD2, 5, rot=[0, 0, 48]), cyl(0, .5, z + .1, .04, .06, 1.35, OLD, 5, rot=[0, 0, -48])]])

# ------------------------------------------------------------------ caves and dens
save('stalagmite_group', [cone(-.35, .85, -.2, .42, 1.8, '#5e574e', 6), cone(.35, .55, .1, .34, 1.15, '#6d655b', 6, rot=[0, 20, -5]), cone(-.05, .35, .5, .26, .75, '#544e46', 5, rot=[6, 40, 0]), cone(.55, .28, -.5, .2, .58, '#6d655b', 5), rock(-.6, .12, .45, .25, '#4c4741', [1, .7, 1], 30, 0)])
save('stalagmite_tall', [cone(0, 1.4, 0, .5, 2.9, '#5e574e', 7), cyl(0, .5, 0, .42, .62, .5, '#544e46', 7), cone(.45, .4, .3, .22, .85, '#6d655b', 5), P('torus', (0, 1.1, 0), '#6d655b', radius=.27, tube=.08, detail=7, rot=[90, 0, 0])])
def crystal(id, cs, lampc, note):
    o = []
    for i, (x, z, h, r, rx, rz) in enumerate(((0, 0, 1.5, .24, 4, -4), (.32, .15, 1.0, .18, 8, -24), (-.3, .2, 1.15, .19, 12, 20), (.05, -.34, .85, .16, -24, -4), (-.4, -.25, .6, .13, -18, 26), (.48, -.22, .5, .11, -14, -34))):
        o.append(G((x, 0, z), (rx, i * 30, rz), [cyl(0, h * .4, 0, r, r * .75, h * .8, cs[i % 2], 6, glow=.35), cone(0, h * .8 + r * .7, 0, r, r * 1.4, cs[(i + 1) % 2], 6, glow=.45)]))
    save(id, o + [rock(.1, .08, .45, .3, '#4c4741', [1.2, .6, 1], 20, 0), rock(-.55, .08, -.05, .26, '#5a544d', [1.2, .6, 1], 70, 0)], note, lamp={'color': lampc, 'r': 4.6, 'power': .75})
crystal('crystal_violet', ['#8a5ad8', '#b48af0'], '#9a6af0', 'Lights up its surroundings.'); crystal('crystal_amber', ['#e0902c', '#f4bc58'], '#ffae48', 'Lights up its surroundings.')
save('mushroom_giant', [P('loft', (0, 0, 0), '#cfd8c8', rings=[[0, .24, .24], [.5, .15, .15], [1.25, .13, .13], [1.6, .2, .2]], detail=8, smooth=1), P('loft', (0, 1.55, 0), '#3aa89a', rings=[[0, .85, .85], [.12, .82, .82], [.42, .5, .5], [.58, .12, .12]], detail=10, smooth=1, facet=True, glow=.35)] + [P('octa', (math.cos(a) * .5, 1.93, math.sin(a) * .5), '#c8fff0', radius=.09, glow=.7) for a in (.3, 1.7, 3.1, 4.6)] + flat(shroom(0, 0, .5, .3, '#4cc0ae', '#cfd8c8'), .5, .35) + flat(shroom(0, 0, .3, .2, '#3aa89a', '#cfd8c8'), -.45, .3), 'As tall as a hero; it glows.', lamp={'color': '#5fe8d0', 'r': 4.4, 'power': .6})
rail = [box(0, .1, .42, 3.9, .07, .07, IRON), box(0, .1, -.42, 3.9, .07, .07, IRON)] + [box(x, .04, 0, .2, .07, 1.3, OLD, rot=[0, (i * 5) % 7 - 3, 0]) for i, x in enumerate((-1.7, -1.05, -.4, .25, .9, 1.55))]
save('mine_cart', rail + [P('loft', (.35, .38, 0), '#6a5a4c', rings=[[0, .5, .36], [.62, .68, .5]], detail=4, smooth=1, facet=True, rot=[0, 45, 0]), box(.35, .4, 0, 1.0, .1, .64, IRON)] + [cyl(.35 + x, .24, z, .17, .17, .08, '#3a3c40', 8, rot=[90, 0, 0]) for x in (-.34, .34) for z in (.42, -.42)] + [rock(.35 + x, .98, z, .22, c, [1, .9, 1], i * 40, 0) for i, (x, z, c) in enumerate(((-.25, .1, '#4c4741'), (.2, -.12, '#5a544d'), (.05, .18, '#c8963a'), (.28, .16, '#4c4741')))], 'A mine cart full of ore, on 2 x 1 tiles.')
save('mine_rail', rail[:2] + rail[2:5] + [box(1.5, .05, .1, .2, .07, 1.2, OLD, rot=[0, 24, 0])], 'Rails to nowhere (flat: nothing bumps into them).')
save('skeleton_rest', [G((-.05, .3, 0), (0, 0, 24), [P('loft', (0, 0, 0), '#d8cfb6', rings=[[-.2, .1, .13], [0, .13, .17], [.18, .11, .16]], detail=6, smooth=1, facet=True), P('sphere', (.02, .36, .02), '#e0d8c2', radius=.13, detail=7), box(.12, .37, .06, .03, .04, .04, '#2a2420'), box(.12, .37, -.03, .03, .04, .04, '#2a2420')]), tube([[0, .1, .08, .035], [.4, .24, .16, .03], [.72, .04, .12, .025]], .03, '#d8cfb6', 4), tube([[0, .1, -.08, .035], [.42, .12, -.2, .03], [.78, .04, -.24, .025]], .03, '#d8cfb6', 4), tube([[-.06, .42, .18, .03], [.12, .2, .34, .025], [.34, .06, .38, .02]], .03, '#d8cfb6', 4), box(.4, .04, .52, .75, .03, .06, '#8d949c', rot=[0, 20, 0]), box(.05, .05, .4, .06, .04, .24, RUST, rot=[0, 20, 0])], 'He sat down for a rest.')
save('skull_pike', [cyl(0, .8, 0, .035, .05, 1.6, OLD, 5, rot=[3, 0, 5]), G((-.07, 1.62, .02), (0, 60, 6), [P('sphere', (0, .06, 0), '#e0d8c2', radius=.15, scale=[1.05, .95, .9], detail=7), box(.11, -.03, 0, .1, .08, .14, '#d4cbb2'), box(.135, .07, .06, .04, .05, .05, '#2a2420'), box(.135, .07, -.06, .04, .05, .05, '#2a2420'), cone(.0, .22, .11, .04, .22, '#c9b98e', 5, rot=[28, 0, 0]), cone(.0, .22, -.11, .04, .22, '#c9b98e', 5, rot=[-28, 0, 0])]), P('ribbon', (0, 0, 0), '#8a3a2e', points=[[-.05, 1.42, .03, .12], [.05, 1.15, .1, .14], [.0, .9, .06, .04]], side=[0, 0, 1], smooth=1, across=1, bend=0), mound(r=.18)])
save('monster_totem', [P('loft', (0, 0, 0), '#6b4a30', rings=[[0, .34, .34], [.7, .3, .3], [.72, .38, .38], [1.35, .33, .33], [1.37, .4, .4], [2.0, .3, .3]], detail=7, smooth=1, facet=True), box(.3, .42, .12, .1, .1, .12, '#e8c23c', glow=.4), box(.3, .42, -.12, .1, .1, .12, '#e8c23c', glow=.4), box(.32, .2, 0, .08, .08, .34, '#2a1c14'), box(.36, 1.1, .13, .08, .12, .12, '#c83a2a', glow=.45), box(.36, 1.1, -.13, .08, .12, .12, '#c83a2a', glow=.45), box(.37, .88, 0, .08, .1, .4, '#e0d8c2'), box(.38, 1.75, .13, .08, .1, .12, '#e8c23c', glow=.4), box(.38, 1.75, -.13, .08, .1, .12, '#e8c23c', glow=.4), cone(.42, 1.58, 0, .1, .3, '#a8462e', 4, rot=[0, 0, -110]), cone(0, 2.15, .42, .1, .55, '#d8cfb6', 5, rot=[52, 0, 0]), cone(0, 2.15, -.42, .1, .55, '#d8cfb6', 5, rot=[-52, 0, 0])], 'The monsters of the den carved it.')
save('bone_pile', [tube([[-.4, .08, .1, .045], [.3, .14, -.1, .04]], .04, '#d8cfb6', 5), tube([[-.2, .06, -.35, .04], [.35, .1, .25, .035]], .04, '#e4dcc6', 5), tube([[.1, .18, -.3, .035], [-.25, .16, .3, .03]], .03, '#cfc5aa', 5), P('sphere', (.12, .2, .02), '#e0d8c2', radius=.15, detail=7), box(.24, .2, .06, .04, .05, .05, '#2a2420'), box(.23, .2, -.05, .04, .05, .05, '#2a2420'), P('sphere', (-.38, .12, -.18), '#d4cbb2', radius=.12, detail=6), tube([[-.5, .04, .4, .03], [-.05, .04, .5, .025]], .03, '#d8cfb6', 4)])
save('cage_old', [box(0, .07, 0, 1.3, .12, 1.3, OLD), box(0, 1.5, 0, 1.3, .12, 1.3, OLD)] + [cyl(x, .78, z, .035, .035, 1.4, IRON, 5) for x, z in [(sx * .56, t) for sx in (1, -1) for t in (-.56, -.28, 0, .28, .56)] + [(t, sz * .56) for sz in (1, -1) for t in (-.28, 0, .28)] if not (x == .56 and abs(z) < .3)] + [G((.62, .76, -.3), (0, -65, 0), [box(0, 0, .3, .05, 1.3, .06, IRON), box(0, 0, .02, .05, 1.3, .06, IRON), box(0, .55, .16, .05, .06, .32, IRON), box(0, -.55, .16, .05, .06, .32, IRON)]), tube([[-.2, .16, -.1, .03], [.2, .17, .2, .025]], .03, '#d8cfb6', 4), P('sphere', (-.25, .24, .25), '#e0d8c2', radius=.12, detail=6)], 'The door stands open.')

# ------------------------------------------------------------------ dry lands and the shore
CAC, CAC2 = '#4f8a4a', '#5f9d56'
save('cactus_round', [P('sphere', (0, .38, 0), CAC, radius=.45, scale=[1, .9, 1], detail=9, facet=True), P('sphere', (.5, .22, .25), CAC2, radius=.26, scale=[1, .9, 1], detail=8, facet=True), P('octa', (0, .82, 0), '#e8588a', radius=.13, scale=[1, .7, 1]), P('octa', (.52, .48, .25), '#f0a04a', radius=.08)])
save('cactus_flat', [G(p, r, [P('sphere', (0, h * .8, 0), c, radius=h, scale=[.32, 1, .72], detail=8)]) for p, r, h, c in (((0, 0, 0), (0, 20, 0), .48, CAC), ((.02, .72, .1), (24, 20, 0), .34, CAC2), ((.0, .68, -.16), (-30, 20, 0), .3, CAC2), ((.35, 0, .3), (10, 60, -14), .3, CAC))] + [P('octa', (.0, 1.3, .35), '#f0c03a', radius=.09), P('octa', (0, 1.17, -.42), '#e8588a', radius=.08)])
save('tumbleweed', [P('torus', (0, .3, 0), '#a5854e', radius=.26, tube=.02, detail=8, rot=r) for r in ([0, 0, 0], [0, 60, 20], [0, 120, 40], [90, 0, 0], [60, 40, 0], [40, 100, 60])])
save('boat_wreck', [G((0, .3, 0), (22, 0, 5), [P('sheet', (0, 0, 0), WOOD2, rows=[[[-1.6, .35, 0], [-1.0, .42, .5], [0, .4, .72], [1.0, .42, .5], [1.7, .5, 0]], [[-1.5, -.15, 0], [-.95, -.2, .3], [0, -.25, .42], [.95, -.2, .3], [1.5, -.1, 0]]]), P('sheet', (0, 0, 0), WOOD, rows=[[[-1.6, .35, 0], [-1.0, .42, -.5], [0, .4, -.72], [1.0, .42, -.5], [1.7, .5, 0]], [[-1.5, -.15, 0], [-.95, -.2, -.3], [0, -.25, -.42], [.95, -.2, -.3], [1.5, -.1, 0]]]), box(0, -.2, 0, 2.6, .06, .5, '#5c3e24'), box(-.4, .22, 0, .2, .06, 1.2, WOOD2), box(.6, .24, 0, .2, .06, 1.05, WOOD2)]), box(-.2, .08, 1.0, 1.7, .05, .1, OLD, rot=[0, 14, 0]), P('ico', (.1, .02, .75), '#cdb47a', radius=.5, detail=0, scale=[2, .3, .8])], 'A rowing boat with a hole in it, on 2 x 1 tiles.')
save('anchor', [G((0, .5, 0), (0, 30, 26), [box(0, 0, 0, .1, 1.0, .1, IRON), box(0, .36, 0, .1, .09, .6, IRON), P('torus', (0, .6, 0), IRON, radius=.12, tube=.035, detail=8, rot=[0, 90, 0]), tube([[0, -.2, -.42, .03], [0, -.5, -.22, .06], [0, -.56, 0, .07], [0, -.5, .22, .06], [0, -.2, .42, .03]], .06, IRON, 5)]), ico(.1, .0, .0, .4, '#c0a86e', [1.2, .3, 1])])

# ------------------------------------------------------------------ small animals (js/critters.js moves them; none of them is ever in the way)
def J(name, pos, ch, rot=None): return {'name': name, 'anim': name, 'pos': r2(pos), **({'rot': rot} if rot else {}), 'children': ch}
ell = lambda x, y, z, rx, ry, rz, c, d=8, **k: P('ellipsoid', (x, y, z), c, radii=[rx, ry, rz], detail=d, facet=True, **k)
def pet(id, c, c2, belly, L, H, R, headr, ear, tail, snout, legr, note, collar=None):
    """hips = the joint everything hangs from; the front legs, the hind legs, the head and the tail turn by themselves."""
    leg = lambda n, x, z: J(n, (x, -.02, z), [cyl(0, -H * .42, 0, legr * .85, legr * 1.15, H * .84, c, 5), ell(legr * .5, -H + .05, 0, legr * 1.7, .045, legr * 1.3, belly, 5)])
    parts = [J('hips', (-L * .5, H, 0), [ell(L * .5, .02, 0, L * .62, R, R * .88, c), ell(L * .82, .03, 0, L * .3, R * 1.05, R * .95, c2), ell(L * .5, -R * .55, 0, L * .42, R * .5, R * .6, belly, 7),
        leg('legFL', L * .86, -R * .55), leg('legFR', L * .86, R * .55), leg('legBL', L * .06, -R * .55), leg('legBR', L * .06, R * .55),
        J('head', (L * 1.08, R * .9, 0), ([cyl(-.03, -.03, 0, headr * .72, headr * .8, .05, collar, 8, rot=[0, 0, 35])] if collar else []) + [ell(headr * .5, headr * .55, 0, headr * 1.05, headr * .95, headr, c), ell(headr * .5 + snout, headr * .36, 0, headr * .55 + snout * .4, headr * .42, headr * .52, belly, 6), P('octa', (headr * 1.1 + snout * 1.35, headr * .5, 0), '#2a1e1c', radius=headr * .17)] + [P('octa', (headr * 1.38, headr * .78, z * headr * .5), '#1c1a1e', radius=headr * .16) for z in (1, -1)] + ear(headr, c, c2)),
        J('tail', (-L * .1, R * .45, 0), tail)])]
    save(id, parts, note, merge=True, live=True)
cat_ear = lambda r, c, c2: [cone(r * .3, r * 1.45, z * r * .55, r * .34, r * .75, c, 4, rot=[z * 10, 0, 0]) for z in (1, -1)]
flop = lambda r, c, c2: [ell(r * .3, r * .72, z * r * .98, r * .3, r * .62, r * .16, c2, 6, rot=[z * -12, 0, 12]) for z in (1, -1)]
perk = lambda r, c, c2: [cone(r * .2, r * 1.5, z * r * .55, r * .36, r * .85, c2, 4, rot=[z * 14, 0, 6]) for z in (1, -1)]
cat_tail = lambda c, tip: [tube([[0, 0, 0, .035], [-.16, .1, 0, .035], [-.24, .3, .02, .032], [-.2, .46, .03, .026]], .03, c, 5, 2), P('octa', (-.2, .47, .03), tip, radius=.035)]
for n, c, c2, b in (('grey', '#8b8e97', '#777a84', '#d8d6d2'), ('orange', '#e09544', '#cc7f30', '#f6e6cc'), ('black', '#3d3a44', '#34313a', '#5a5662'), ('white', '#ece6da', '#ddd2c0', '#fbf7ee')):
    pet('pet_cat_' + n, c, c2, b, .42, .26, .125, .125, cat_ear, cat_tail(c, b), .03, .034, 'A village cat (looks only).')
pet('pet_dog_brown', '#a9713e', '#8d5a30', '#e6c9a0', .58, .4, .18, .165, flop, [tube([[0, 0, 0, .045], [-.14, .14, 0, .04], [-.2, .32, 0, .025]], .04, '#a9713e', 5, 2)], .1, .05, 'A village dog (looks only).', '#c23a34')
pet('pet_dog_spotted', '#ebe4d6', '#4a4048', '#fbf7ee', .56, .4, .17, .16, flop, [tube([[0, 0, 0, .045], [-.14, .14, 0, .04], [-.2, .32, 0, .025]], .04, '#4a4048', 5, 2)], .1, .048, 'A village dog (looks only).', '#3a6ab0')
pet('pet_dog_grey', '#7c828c', '#5f6570', '#d5d6d8', .62, .44, .19, .17, perk, [tube([[0, 0, 0, .06], [-.16, .12, 0, .07], [-.26, .28, 0, .035]], .05, '#7c828c', 5, 2)], .11, .052, 'A village dog (looks only).', '#4f8a4a')
def hen(id, c, c2, comb): save(id, [J('hips', (0, .17, 0), [ell(0, .1, 0, .19, .15, .13, c), ell(-.02, .13, .1, .12, .08, .035, c2, 6), ell(-.02, .13, -.1, .12, .08, .035, c2, 6), cone(-.2, .22, 0, .09, .2, c2, 5, rot=[0, 0, 55]), J('head', (.14, .18, 0), [cyl(.02, .06, 0, .045, .07, .16, c, 6, rot=[0, 0, -12]), ell(.05, .17, 0, .07, .065, .055, c, 6), cone(.13, .16, 0, .025, .07, '#e8a63a', 4, rot=[0, 0, -90]), box(.05, .24, 0, .08, .05, .02, comb), box(.09, .11, 0, .03, .05, .025, comb), P('octa', (.085, .185, .045), '#1c1a1e', radius=.014), P('octa', (.085, .185, -.045), '#1c1a1e', radius=.014)]), J('legFL', (0, .0, -.05), [cyl(0, -.09, 0, .014, .014, .18, '#e8a63a', 4)]), J('legFR', (0, .0, .05), [cyl(0, -.09, 0, .014, .014, .18, '#e8a63a', 4)])])], 'A hen (looks only).', merge=True, live=True)
hen('pet_hen_white', '#f0ebe0', '#d9d0bf', '#d43a30'); hen('pet_hen_brown', '#b8703a', '#94552a', '#d43a30')
save('pet_duck', [J('hips', (0, .04, 0), [ell(0, .06, 0, .2, .1, .13, '#e9e4d8'), ell(-.03, .1, .09, .13, .07, .03, '#cfc8b8', 6), ell(-.03, .1, -.09, .13, .07, .03, '#cfc8b8', 6), cone(-.2, .12, 0, .06, .12, '#e9e4d8', 4, rot=[0, 0, 60]), J('head', (.14, .1, 0), [cyl(.02, .07, 0, .035, .05, .16, '#2f7a52', 6, rot=[0, 0, -10]), ell(.04, .17, 0, .065, .06, .055, '#2f7a52', 6), box(.125, .155, 0, .09, .025, .06, '#f0b23a'), P('octa', (.075, .19, .042), '#121214', radius=.013), P('octa', (.075, .19, -.042), '#121214', radius=.013)])])], 'A duck for the pond (looks only).', merge=True, live=True)
save('critter_bird', [ell(0, .11, 0, .13, .08, .075, '#ffffff', 7, rot=[0, 0, 14]), ell(.1, .19, 0, .06, .058, .055, '#ffffff', 6), cone(.175, .185, 0, .02, .06, '#f0b23a', 4, rot=[0, 0, -90]), box(-.17, .09, 0, .13, .015, .05, '#b8b8b8', rot=[0, 0, -12]), ell(.05, .085, 0, .07, .06, .06, '#f4e2c8', 6), P('octa', (.13, .205, .04), '#1c1a1e', radius=.013), P('octa', (.13, .205, -.04), '#1c1a1e', radius=.013)], 'A small bird; the game gives it its colour and its wings.')
save('critter_rabbit', [ell(-.03, .15, 0, .17, .13, .11, '#ffffff', 7), ell(.15, .25, 0, .085, .08, .07, '#ffffff', 7), ell(.1, .4, .035, .028, .11, .02, '#ffffff', 5, rot=[6, 0, 14]), ell(.1, .4, -.035, .028, .11, .02, '#ffffff', 5, rot=[-6, 0, 14]), P('octa', (-.2, .17, 0), '#ffffff', radius=.055), ell(.06, .04, .06, .08, .035, .03, '#ffffff', 5), ell(.06, .04, -.06, .08, .035, .03, '#ffffff', 5), ell(-.08, .05, .09, .1, .045, .035, '#ffffff', 5), ell(-.08, .05, -.09, .1, .045, .035, '#ffffff', 5), P('octa', (.2, .275, .05), '#1c1a1e', radius=.016), P('octa', (.2, .275, -.05), '#1c1a1e', radius=.016), P('octa', (.235, .245, 0), '#d88a8a', radius=.014)], 'A wild rabbit; the game gives it its colour.')

# groves (after all the trees are there)
fern = lambda x, z, s=.8: flat(M['mushrooms_brown']['parts'], x, z, s)
grove('grove_pine', ['pine', 'pine_tall', 'pine', 'pine_young', 'pine_wide'], 1); grove('grove_pine2', ['pine_tall', 'pine', 'pine_wide', 'pine', 'pine_young'], 2)
grove('grove_oak', ['oak', 'oak_round', None, 'oak_round', 'oak'], 3, [flat(M['bush_round']['parts'], .1, .1, .8)]); grove('grove_birch', ['birch', 'birch', 'birch', 'birch', 'birch'], 4); grove('grove_mixed', ['pine', 'oak', 'pine_young', 'birch', 'pine_tall'], 5)
grove('grove_autumn', ['autumn', 'birch_gold', None, 'maple', 'autumn'], 6, [flat(M['bush_berry']['parts'], .1, 0, .8)]); grove('grove_dead', ['dead', 'dead_pale', 'dead', None, 'dead'], 7, [flat(M['rock_split']['parts'], -.9, 1.0, .55)])
save('tree_stump', [cyl(0, .26, 0, .4, .5, .52, BARK2, 9), cyl(0, .53, 0, .37, .37, .03, '#c9a878', 9), cyl(0, .55, 0, .22, .22, .02, '#b08e5e', 8), tube([[.35, .12, .1, .12], [.7, .02, .25, .04]], .1, BARK2, 5), tube([[-.3, .12, .25, .12], [-.55, .02, .6, .04]], .1, BARK2, 5), tube([[-.1, .12, -.4, .1], [.05, .02, -.75, .04]], .1, BARK2, 5)] + flat(M['mushrooms_brown']['parts'], .55, -.25, .9))
save('stump_axe', M['tree_stump']['parts'][:6] + [G((.02, .82, 0), (8, 30, 26), [cyl(0, .1, 0, .028, .032, .8, WOOD, 5), box(-.08, -.26, 0, .2, .17, .05, STEEL), box(-.19, -.26, 0, .05, .26, .035, '#d5dade')]), cyl(.85, .12, .3, .12, .12, .6, BARK, 6, rot=[90, 40, 0]), cyl(.7, .12, .62, .11, .11, .55, BARK2, 6, rot=[90, 75, 0])])
save('log_fallen', [cyl(0, .42, 0, .34, .42, 3.4, BARK2, 9, rot=[0, 4, 90]), cyl(1.7, .42, .12, .3, .3, .04, '#c9a878', 9, rot=[0, 4, 90]), cyl(-1.71, .42, -.12, .28, .28, .04, '#2a1c12', 9, rot=[0, 4, 90]), leaf(-.5, .72, 0, .5, MOSS, [1.6, .32, .8], 1), leaf(.7, .72, .05, .34, '#6a9a48', [1.5, .32, .8], 0), tube([[.5, .6, .2, .1], [.8, 1.05, .5, .05], [.9, 1.35, .6, .02]], .08, BARK2, 5), tube([[-1.0, .5, -.3, .1], [-1.2, .75, -.75, .03]], .08, BARK2, 5)] + flat(M['mushrooms_red']['parts'], -.2, .72, 1.1) + flat(M['mushrooms_brown']['parts'], 1.0, .7, 1.1) + flat(M['grass_tuft']['parts'], -1.3, .6, 1.2), 'A fallen tree on 2 x 1 tiles.')

# ------------------------------------------------------------------ the village's new things
ROOF, ROOF2, WALL, BEAM, STONE = '#a8452f', '#8f3826', '#d9c7a2', '#5c3e24', '#8f8b82'
def gable(w, d, y, h, c, c2, over=.25):
    """A roof along X: two slopes and the gable ends."""
    a = math.degrees(math.atan2(h, d / 2 + over)); L = math.hypot(h, d / 2 + over)
    return [box(0, y + h / 2, s * (d / 4 + over / 2), w + over * 2, .12, L + .08, c if s > 0 else c2, rot=[s * a, 0, 0]) for s in (1, -1)] + [box(0, y + h, 0, w + over * 2 + .04, .14, .2, shade(c2, .85))] + [P('sheet', (0, 0, 0), WALL, rows=[[[x, y, -d / 2], [x, y + h * .5, -d / 4], [x, y + h * .93, 0]], [[x, y, d / 2], [x, y + h * .5, d / 4], [x, y + h * .935, .01]]]) for x in (w / 2 - .02, -w / 2 + .02)]
win = lambda x, y, z, ry=0, w=.5, h=.6: G((x, y, z), (0, ry, 0), [box(0, 0, 0, .06, h, w, '#ffd98a', glow=.35), box(.02, 0, 0, .06, h + .12, .07, BEAM), box(.02, 0, 0, .06, .07, w + .12, BEAM), box(.02, h / 2 + .04, 0, .08, .09, w + .2, BEAM), box(.03, -h / 2 - .04, 0, .12, .09, w + .2, BEAM)])
save('town_windmill', [cyl(0, .3, 0, 1.75, 1.85, .6, STONE, 8), cyl(0, 2.6, 0, 1.05, 1.6, 4.2, WALL, 8), P('torus', (0, 1.9, 0), BEAM, radius=1.42, tube=.07, detail=8, rot=[90, 22.5, 0]), P('torus', (0, 3.4, 0), BEAM, radius=1.22, tube=.07, detail=8, rot=[90, 22.5, 0]), cone(0, 5.45, 0, 1.4, 1.6, ROOF, 8), box(1.55, 1.05, 0, .16, 1.5, .85, BEAM), box(1.62, 1.0, 0, .12, 1.3, .7, WOOD2), win(1.28, 3.0, 0), win(.0, 2.4, 1.34, -90), cyl(1.35, 4.35, 0, .12, .12, .9, BEAM, 6, rot=[0, 0, 90]),
    {'name': 'sails', 'anim': 'mill', 'pos': [1.82, 4.35, 0], 'rot': [12, 0, 0], 'children': [q for a in range(0, 360, 90) for q in [G((0, 0, 0), (a, 0, 0), [box(0, 1.35, 0, .09, 2.6, .1, BEAM), box(.02, 1.6, .3, .05, 1.9, .5, '#efe6cc'), box(.0, .7, .3, .07, .06, .56, BEAM), box(.0, 1.6, .3, .07, .06, .56, BEAM), box(.0, 2.5, .3, .07, .06, .56, BEAM)])]] + [P('sphere', (.05, 0, 0), IRON, radius=.18, detail=7)]}], 'The village mill; its sails turn slowly.')
save('town_smithy', [box(0, .12, 0, 4.2, .24, 3.4, STONE), box(-1.1, 1.3, 0, 1.9, 2.3, 3.0, '#a59a86'), box(-.14, 1.3, 1.42, .16, 2.3, .16, BEAM), box(-.14, 1.3, -1.42, .16, 2.3, .16, BEAM), cyl(1.85, 1.3, 1.42, .1, .1, 2.2, BEAM, 6), cyl(1.85, 1.3, -1.42, .1, .1, 2.2, BEAM, 6)] + gable(4.1, 3.2, 2.42, 1.25, '#5f6b78', '#515c68') + [box(-1.5, 3.2, -.7, .7, 2.2, .7, '#7f7a72'), box(-1.5, 4.35, -.7, .84, .16, .84, '#6a665f'), box(-.05, 1.05, -.5, .5, 1.1, 1.0, '#6a665f'), box(.2, 1.0, -.5, .06, .5, .6, '#ff8a2c', glow=.9), box(.95, .55, .55, .5, .6, .4, OLD), box(.95, .95, .55, .75, .2, .28, IRON), cone(1.42, .97, .55, .11, .3, IRON, 5, rot=[0, 0, -90]), G((.9, 1.1, .5), (0, 30, 0), [box(0, .02, 0, .1, .1, .18, '#7c828a'), cyl(-.2, .02, 0, .02, .025, .4, WOOD, 4, rot=[0, 0, 90])]), cyl(1.5, .5, -.85, .3, .26, .55, WOOD2, 9), cyl(1.5, .76, -.85, .26, .26, .03, '#4a86a8', 9), win(-1.1, 1.5, 1.53, -90), box(.02, 1.7, .75, .06, .06, 1.0, BEAM)] + [G((.08, 1.42, z), (0, 0, 0), [box(0, 0, 0, .04, .56, .07, STEEL), box(0, .24, 0, .05, .05, .2, '#b08a3c')]) for z in (.45, .8, 1.1)], 'The smithy: the forge glows all day.', lamp={'color': '#ff9a3d', 'r': 4, 'power': .8, 'flicker': .3, 'offset': [.6, -.5]}, emitters=[{'offset': [-1.5, 4.5, -.7], 'color': '#8a8680', 'rate': 2.2, 'rise': .8, 'life': 2.2, 'size': .3, 'spread': .25}])
save('town_barn', [box(0, .1, 0, 4.4, .2, 3.6, STONE), box(0, 1.35, 0, 4.1, 2.4, 3.3, '#9c4634')] + [box(x, 1.35, s * 1.67, .12, 2.4, .08, '#e4dac4') for x in (-2, 0, 2) for s in (1, -1)] + [box(0, 2.5, s * 1.67, 4.1, .12, .08, '#e4dac4') for s in (1, -1)] + gable(4.1, 3.3, 2.5, 1.7, '#6a5a4c', '#5a4c40') + [box(2.08, 1.05, 0, .1, 1.8, 1.7, '#7c3426'), box(2.12, 1.05, 0, .08, 1.8, .1, '#e4dac4'), box(2.12, 1.05, .84, .08, 1.9, .1, '#e4dac4'), box(2.12, 1.05, -.84, .08, 1.9, .1, '#e4dac4'), box(2.12, 1.95, 0, .08, .1, 1.8, '#e4dac4'), box(2.13, 1.05, .42, .06, .1, 1.7, '#e4dac4', rot=[62, 0, 0]), box(2.13, 1.05, -.42, .06, .1, 1.7, '#e4dac4', rot=[-62, 0, 0]), box(2.06, 3.0, 0, .1, .7, .7, '#3a241a'), ico(1.9, 2.85, 0, .3, HAY, [.8, .7, 1.1]), box(2.1, 3.42, 0, .12, .1, .9, '#e4dac4')])
def stall(c, goods): return [box(0, .5, 0, .9, .1, 2.0, WOOD2), box(0, .25, 0, .8, .5, 1.9, WOOD)] + [cyl(x, 1.1, z, .04, .05, 2.2, BEAM, 5) for x in (-.55, .55) for z in (-1.0, 1.0)] + [box(.02, 2.2, -1.0 + .29 * i + .14, 1.5, .06, .29, c if i % 2 else '#f0e8d6', rot=[0, 0, -14]) for i in range(7)] + [box(.76, 1.96, -1.0 + .29 * i + .14, .05, .2, .26, c if i % 2 else '#f0e8d6') for i in range(7)] + goods
crate = lambda x, z, c, n=5: [box(x, .64, z, .5, .18, .42, OLD)] + [P('sphere', (x + math.cos(i * 2.4) * .13, .77, z + math.sin(i * 2.4) * .11), c, radius=.085, detail=5) for i in range(n)]
save('town_stall_fruit', stall('#4f8f4a', crate(0, -.65, '#d23a2e') + crate(0, -.15, '#e8952c') + crate(0, .35, '#7fb040') + pumpkin(0, .78, .17) and (crate(0, -.65, '#d23a2e') + crate(0, -.15, '#e8952c') + crate(0, .35, '#7fb040') + [P('sphere', (0, .7, .78), '#dd7a24', radius=.17, scale=[1, .8, 1], detail=7)])) + [box(-.2, .2, 1.4, .5, .4, .45, WOOD2, rot=[0, 15, 0])])
save('town_stall_cloth', stall('#3f6fae', [cyl(-.05, .64, z, .1, .1, .7, c, 7, rot=[0, 0, 90]) for z, c in ((-.75, '#b03a4a'), (-.5, '#d8a83a'), (-.25, '#3f7f8a'))] + [box(.02, .6, .35, .6, .1, .5, '#8a5aa8'), box(.02, .7, .35, .56, .09, .46, '#e0d6c0'), cyl(.0, .72, .8, .1, .13, .34, '#b8794a', 7)]) + [box(-.55, 1.5, .1, .04, .9, 1.5, '#a8404e')])
save('town_crates', M['crates_old']['parts'][:4] + [cyl(.4, .32, -.55, .24, .22, .62, WOOD2, 9), cyl(.4, .32, -.55, .255, .255, .06, IRON, 9), ico(.25, .22, .65, .3, '#c9a55a', [1, .75, .9]), ico(-.2, .2, .72, .26, '#b8924a', [1, .8, .9])])
save('town_woodpile', [cyl(0, .16 + r_ * .27, -.75 + i * .3 + r_ * .15, .14, .14, .95, [BARK, BARK2][(i + r_) % 2], 7, rot=[0, 0, 90]) for r_ in range(3) for i in range(6 - r_)] + [cyl(.485, .16 + r_ * .27, -.75 + i * .3 + r_ * .15, .11, .11, .02, '#c9a878', 7, rot=[0, 0, 90]) for r_ in range(3) for i in range(6 - r_)])
save('town_doghouse', [box(0, .06, 0, 1.0, .1, .9, STONE), box(0, .4, 0, .85, .6, .76, WOOD2)] + [box(0, .86, s * .22, 1.05, .07, .66, ROOF if s > 0 else ROOF2, rot=[s * 38, 0, 0]) for s in (1, -1)] + [box(.43, .32, 0, .04, .44, .36, '#2a1c14'), cyl(.43, .54, 0, .18, .18, .04, '#2a1c14', 8, rot=[0, 0, 90]), box(.46, .74, 0, .04, .12, .3, '#e4dac4'), cyl(.75, .06, .5, .16, .12, .1, '#4a78b0', 8), tube([[.7, .05, -.45, .03], [.95, .05, -.4, .03]], .03, '#e8e0cc', 4)])
save('town_garden', [box(0, .1, z, 3.2, .18, .1, OLD) for z in (-1.1, 1.1)] + [box(x, .1, 0, .1, .18, 2.3, OLD) for x in (-1.6, 1.6)] + [box(0, .06, 0, 3.1, .1, 2.1, '#6a4c30')] + [q for i in range(5) for q in flat([leaf(0, .24, 0, .19, '#8cc060', [1, .85, 1], 0), leaf(0, .17, 0, .28, '#5f9c48', [1, .42, 1], 0)], -1.25 + i * .62, -.65, .95, i * 50)] + [q for i in range(5) for q in flat(tuft(5, .4, .055, ['#6faa4c', '#5c9440'], 60, .1, 18), -1.25 + i * .62, .02, 1, i * 40)] + [q for i in range(4) for q in flat(M['pumpkins']['parts'][:1], -1.1 + i * .74, .68, .75, i * 60)])
save('town_tree', [cyl(0, .22, 0, 1.0, 1.08, .44, STONE, 9), cyl(0, .43, 0, .84, .84, .06, '#5d4a30', 9)] + [{**q, 'pos': r2([q['pos'][0], q['pos'][1] + .3, q['pos'][2]])} for q in round_(('#55923f', '#66a84c', '#478036'))] + flat(M['flowers_white']['parts'], .55, .4, 1) and ([cyl(0, .22, 0, 1.0, 1.08, .44, STONE, 9), cyl(0, .43, 0, .84, .84, .06, '#5d4a30', 9)] + [{**q, 'pos': r2([q['pos'][0], q['pos'][1] + .3, q['pos'][2]])} for q in round_(('#55923f', '#66a84c', '#478036'))]), 'A tree in a ring of stones to sit on.')
save('town_pond', [cyl(0, .02, 0, 2.05, 2.1, .06, '#a89c84', 16), cyl(0, .055, 0, 1.75, 1.75, .02, '#4a9ab8', 16), cyl(.1, .06, .05, 1.25, 1.25, .02, '#3a86ac', 14)] + [rock(math.cos(a) * (1.9 + (i % 3) * .06), .12, math.sin(a) * (1.9 + (i % 2) * .08), .24 + (i * 7 % 5) * .025, [G1, G3, '#9a948a'][i % 3], [1, .7, 1], i * 33, 0) for i, a in enumerate([k * math.tau / 15 for k in range(15)])] + [{**q, 'pos': r2([q['pos'][0] - .6, .085 + (q['pos'][1] + .115), q['pos'][2] + .5])} for q in M['lily_pads']['parts']] + flat(M['cattails']['parts'], .9, -1.0, .95) + flat(M['cattails']['parts'], 1.35, -.6, .75, 90), 'The duck pond.')
save('town_bell', [box(0, .2, 0, 1.5, .4, 1.5, STONE)] + [box(x, 1.5, z, .15, 2.3, .15, BEAM) for x in (-.52, .52) for z in (-.52, .52)] + [box(0, 2.6, 0, 1.25, .14, 1.25, BEAM), P('cone', (0, 3.15, 0), ROOF, radius=1.15, height=1.0, detail=4, rot=[0, 45, 0]), P('loft', (0, 1.72, 0), '#c8983a', rings=[[0, .34, .34], [.1, .27, .27], [.42, .2, .2], [.6, .1, .1]], detail=10, smooth=1), P('sphere', (0, 1.7, 0), IRON, radius=.09, detail=6), cyl(0, 2.42, 0, .04, .04, .3, IRON, 5), tube([[0, 1.65, .02, .015], [.06, 1.1, .05, .015]], .015, '#d8c08a', 4)])
save('town_signpost', M['signpost']['parts'] + [G((0, .82, 0), (0, 110, 2), [box(.28, 0, .06, .66, .18, .05, WOOD2), cone(.66, 0, .06, .13, .14, WOOD2, 4, rot=[0, 0, -90])])] + flat(M['flowers_yellow']['parts'], .1, .28, .9))
save('town_arch', [cyl(0, 1.1, s * 1.15, .07, .08, 2.2, '#e4dac4', 6) for s in (1, -1)] + [tube([[0, 2.1, -1.15, .07], [0, 2.75, -.7, .07], [0, 2.95, 0, .07], [0, 2.75, .7, .07], [0, 2.1, 1.15, .07]], .07, '#e4dac4', 6, 2)] + [leaf(0, y, z, r, c, [.8, 1, 1], 0, rot=[i * 40, i * 30, 0]) for i, (y, z, r, c) in enumerate(((.5, 1.15, .3, '#4a8c3c'), (1.1, -1.18, .3, '#3f7a34'), (1.55, 1.17, .28, '#5a9c46'), (2.2, -1.1, .32, '#4a8c3c'), (2.72, -.7, .3, '#5a9c46'), (3.0, -.1, .32, '#3f7a34'), (2.82, .55, .3, '#4a8c3c'), (2.25, 1.1, .3, '#5a9c46')))] + [P('octa', (.24, y, z), c, radius=.09) for y, z, c in ((2.85, -.45, '#f0a6c4'), (3.1, .1, '#fbe3ee'), (2.7, .8, '#f0a6c4'), (2.1, 1.2, '#fbe3ee'), (2.35, -1.0, '#f0a6c4'), (1.2, 1.2, '#f0a6c4'), (1.3, -1.15, '#fbe3ee'))])

# ------------------------------------------------------------------ v53: the round village: its palisade and gates, the foundry, two more kinds of houses
_q = rnd(53); _l = []
for i in range(8): # 2.1 m of logs along X (they stand side by side, a little uneven)
    h = 1.75 + _q.random() * .4; x = -.92 + i * .262; c = ['#7c5a40', '#8b6447', '#70543d', '#946d4b'][_q.randrange(4)]; z = (_q.random() - .5) * .07
    _l += [cyl(x, h / 2, z, .115, .135, h, c, 5, rot=[(_q.random() - .5) * 3, i * 37 % 72, (_q.random() - .5) * 3]), cone(x, h + .13, z, .118, .28, '#b08a60', 5, rot=[0, i * 37 % 72, 0])]
save('town_palisade', _l + [box(0, 1.25, -.15, 2.12, .11, .07, '#94704c'), box(0, .5, -.15, 2.12, .11, .07, '#94704c')], 'Two metres of the palisade round the village (along X; the beams are on the inner side, -Z).')
BR, BR2, SLATE, SLATE2, THATCH, THATCH2, SOOT = '#a2563c', '#8b4732', '#5f7078', '#526169', '#a88a52', '#957845', '#4a4442'
def pillar(s): return [box(0, .2, s, 1.0, .4, 1.0, STONE), box(0, 1.35, s, .8, 2.0, .8, BR), box(0, .95, s, .84, .1, .84, BR2), box(0, 1.65, s, .84, .1, .84, BR2), box(0, 2.42, s, 1.0, .18, 1.0, STONE), box(0, 2.58, s, .74, .16, .74, STONE), box(0, 2.9, s, .4, .5, .4, '#ffb44a', glow=.9)] + [box(x, 2.9, s + z, .06, .52, .06, IRON) for x in (-.21, .21) for z in (-.21, .21)] + [cone(0, 3.33, s, .42, .4, IRON, 4, rot=[0, 45, 0])]
def leafgate(s): return G((-.1, 0, s * 1.92), (0, s * 68, 0), [box(0, y, -s * .95, .07, .09, 1.8, IRON) for y in (.35, 1.25, 2.0)] + [box(0, 1.2, -s * (.12 + i * .28), .05, 2.1 + .25 * math.sin(i / 6 * math.pi), .05, IRON) for i in range(7)])
save('town_gate_iron', pillar(2.4) + pillar(-2.4) + [leafgate(1), leafgate(-1)], 'A way into the village: brick pillars with lanterns and iron gates that stand open. The road runs along X.', lamp={'color': '#ffb050', 'r': 6.5, 'power': 1, 'flicker': .3})
arch = lambda x, y, z, ry=0, w=.62, h=.95: G((x, y, z), (0, ry, 0), [box(0, 0, 0, .06, h, w, '#ffd98a', glow=.35), box(.02, 0, 0, .06, h, .06, SOOT), box(.02, .08, 0, .06, .06, w, SOOT), box(.02, h / 2 + .06, 0, .1, .14, w + .16, STONE), box(.03, -h / 2 - .05, 0, .14, .1, w + .16, STONE)])
save('town_foundry', [box(0, .25, 0, 5.4, .5, 5.2, STONE), box(0, .56, 0, 5.0, .12, 4.8, '#7d6f62'), box(-.2, 3.2, 0, 4.0, 5.3, 4.0, BR, texture='art/textures/bricks.svg', texScale=.75)] + [box(x, 3.2, z, .34, 5.4, .34, BR2) for x in (-2.12, 1.74) for z in (-1.94, 1.94)] + [box(-.2, y, 0, 4.2, .16, 4.2, STONE) for y in (2.35, 4.1, 5.85)] + gable(4.1, 4.0, 5.9, 1.7, '#57504e', '#4b4543', .22) +
    [G((1.86, 1.5, 0), (0, 0, 0), [box(0, 0, 0, .12, 1.9, 1.3, '#2a1d18'), box(.03, -.2, 0, .1, 1.4, .9, '#ff8430', glow=.75), box(.06, 1.02, 0, .2, .2, 1.7, STONE), box(.05, 0, .74, .16, 2.0, .18, STONE), box(.05, 0, -.74, .16, 2.0, .18, STONE)])] + [box(2.62, .12 + i * .13, 0, .9 - i * .24, .14, 1.7, STONE) for i in range(3)] +
    [arch(1.82, y, z) for y, z in ((3.25, -1.2), (3.25, 0), (3.25, 1.2), (5.0, -1.2), (5.0, 0), (5.0, 1.2))] + [arch(1.82, 1.5, z) for z in (-1.35, 1.35)] + [arch(x, y, 2.02, -90) for x in (-1.2, .8) for y in (1.5, 3.25, 5.0)] + [arch(x, y, -2.02, 90) for x in (-1.2, .8) for y in (1.5, 3.25, 5.0)] +
    [cyl(-1.35, 5.9, -1.35, .52, .72, 6.6, SOOT, 9), cyl(-1.35, 9.3, -1.35, .66, .58, .3, '#5a5250', 9), cyl(-1.35, 9.62, -1.35, .56, .62, .36, '#3c3735', 9), cyl(-1.35, 7.9, -1.35, .66, .66, .14, '#5a5250', 9), cyl(-1.35, 9.8, -1.35, .4, .4, .05, '#ff7a30', 8, glow=.5)] +
    [box(1.6, .95, 2.3, .8, .7, .7, WOOD2), box(1.6, 1.4, 2.25, .5, .3, .5, OLD), cyl(2.2, .9, -2.1, .28, .24, .62, WOOD2, 9)], 'The foundry: four floors of brick and the tallest chimney far and wide. Front +X.', emitters=[{'offset': [-1.35, 10.1, -1.35], 'color': '#57514f', 'rate': 5, 'rise': 1.5, 'life': 3.2, 'size': .55, 'spread': .3}])
def frame(w, d, y0, h): return [box(x, y0 + h / 2, z, .14, h, .14, BEAM) for x in (w / 2, -w / 2) for z in (d / 2, -d / 2)] + [box(w / 2, y0 + y, 0, .1, .12, d, BEAM) for y in (.08, h - .06)] + [box(0, y0 + y, s * d / 2, w, .12, .1, BEAM) for y in (.08, h - .06) for s in (1, -1)]
door = lambda x, z=0, h=1.5: [box(x, .3 + h / 2, z, .1, h, .86, BEAM), box(x + .03, .28 + h / 2, z, .1, h - .1, .7, WOOD2), box(x + .3, .12, z, .6, .14, 1.0, STONE)]
smoke = lambda x, y, z: [{'offset': [x, y, z], 'color': '#d9d6d0', 'rate': 1.6, 'rise': .7, 'life': 1.8, 'size': .32, 'spread': .12}]
save('house_thatch', [box(0, .14, 0, 3.7, .28, 3.3, STONE), box(0, 1.28, 0, 3.3, 2.1, 2.9, WALL)] + frame(3.3, 2.9, .28, 2.05) + gable(3.3, 2.9, 2.28, 1.75, THATCH, THATCH2, .34) + [box(0, 2.45 + i * .5, s * (1.62 - i * .52), 4.02, .1, .16, shade(THATCH2, .86), rot=[s * 43, 0, 0]) for i in range(3) for s in (1, -1)] + door(1.68, .55) + [win(1.68, 1.4, -.6), win(1.7, 3.0, 0, 0, .42, .5), win(-.4, 1.4, 1.48, -90), win(-.4, 1.4, -1.48, 90), box(-1.0, 3.3, -.55, .6, 1.9, .6, STONE), box(-1.0, 4.28, -.55, .74, .14, .74, shade(STONE, .8))] + flat(M['town_flowers']['parts'][:0] if 'town_flowers' in M else [], 0, 0), 'A small timbered house under a thatched roof. Front +X.', emitters=smoke(-1.0, 4.6, -.55))
save('house_slate', [box(0, .16, 0, 3.5, .32, 3.5, STONE), box(0, 1.5, 0, 3.0, 2.5, 3.1, '#8d8578'), box(.08, 3.6, 0, 3.3, 1.9, 3.3, WALL)] + frame(3.46, 3.3, 2.68, 1.84) + [box(1.75, 3.6, 0, .08, 1.8, .11, BEAM)] + gable(3.4, 3.3, 4.5, 1.9, SLATE, SLATE2, .3) + door(1.53, .6) + [win(1.54, 1.55, -.75), win(1.76, 3.65, -.85), win(1.76, 3.65, .85), win(0, 1.55, 1.58, -90), win(0, 3.65, 1.68, -90), win(0, 1.55, -1.58, 90), win(0, 3.65, -1.68, 90), win(1.72, 5.2, 0, 0, .42, .5)] +
    [box(2.2, 2.3, .5, 1.5, .1, 2.3, SLATE, rot=[0, 0, -20]), cyl(2.75, 1.1, 1.45, .07, .08, 2.0, BEAM, 5), cyl(2.75, 1.1, -.45, .07, .08, 2.0, BEAM, 5), box(-.95, 5.7, .8, .62, 2.4, .62, BR), box(-.95, 6.9, .8, .76, .14, .76, BR2)], 'A tall house: stone below, timber above, a slate roof and a porch. Front +X.', emitters=smoke(-.95, 7.2, .8))

# ------------------------------------------------------------------ write
def out(o):
    n = json.dumps
    head = ',\n'.join(f'  {n(k)}: {n(v, ensure_ascii=False)}' for k, v in o.items() if k != 'parts')
    return '{\n' + head + ',\n  "parts": [\n' + ',\n'.join('    ' + n(p, separators=(',', ':')) for p in o['parts']) + '\n  ]\n}\n'
if __name__ == '__main__':
    for k, v in M.items():
        for p in v['parts']: p.pop('gscale', None)
        open(os.path.join(OUT, k + '.json'), 'w').write(out(v))
    print(len(M), 'props,', sum(len(out(v)) for v in M.values()) // 1024, 'KB')
