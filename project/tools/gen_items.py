"""Writes the models of the shields, the lute, the long staffs and the torch (v36):   python3 tools/gen_items.py
They follow the concept sheets. Running it replaces edits made to these files in the Model editor. Metres; the origin is where the hand holds it.
Shields and the lute face +X, +Y is up along the item."""
from anime_kit import *
import random
IRON, IRON2, IRON3, BRONZE, BRONZE2, BRONZE3 = '#8b9099', '#a9aeb6', '#5f646d', '#94703f', '#b8925a', '#6d5230'
WOOD, WOOD2, WOOD3, HIDE, HIDE2 = '#7d5a37', '#8f6a43', '#5d4128', '#6e4128', '#8a5636'
S = lambda n, c, rows, **k: sheet(n, c, rows, **k)
def put(id, note, parts, **k): save({'id': id, 'note': note, 'merge': True, 'parts': parts, **k})
def oc(n, c, p, r, s=(1, 1, 1), **k): return part(n, 'octa', c, p, radius=r, scale=list(s), **k)
def bx(n, c, p, s, **k): return part(n, 'box', c, p, size=list(s), **k)
def cy(n, c, y, h, r0, r1=None, d=8, **k): return part(n, 'cylinder', c, (0, y, 0), radiusTop=r0 if r1 is None else r1, radiusBottom=r0, height=h, detail=d, **k)

# ------------------------------------------------------------------ shields: a plate with an outline [(z, y) ...], bent round the arm
def area(P): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) / 2
def inset(P, d):
    """The outline moved inwards by d."""
    out = []; n = len(P); s = 1 if area(P) > 0 else -1
    for i in range(n):
        (ax, ay), (bx_, by), (cx, cy_) = P[i - 1], P[i], P[(i + 1) % n]
        def nrm(x, y): l = math.hypot(x, y) or 1; return -y / l * s, x / l * s
        n1, n2 = nrm(bx_ - ax, by - ay), nrm(cx - bx_, cy_ - by); k = 1 + n1[0] * n2[0] + n1[1] * n2[1]
        out.append((bx_ + (n1[0] + n2[0]) * d / max(.4, k), by + (n1[1] + n2[1]) * d / max(.4, k)))
    return out
def plate(name, P, x, bend, rim, colours, back=(WOOD, WOOD2), planks=6, face=None):
    """Front face, a thick raised rim with bevels, and a back of planks. bend: how far the sides lie back per square metre."""
    X = lambda z, y, o: x + o - bend * z * z; loop = lambda Q, o: [[X(z, y, o), y, z] for z, y in Q + Q[:1]]; I = inset(P, rim); J = inset(P, rim * .28); K = inset(P, rim * .8); out = []
    c, c2, c3 = colours
    out += [S(name + 'RimSide', c3, [loop(P, -.02), loop(P, .014)]), S(name + 'RimBevel', c2, [loop(P, .014), loop(J, .026)]), S(name + 'RimTop', c, [loop(J, .026), loop(K, .026)]), S(name + 'RimIn', c3, [loop(K, .026), loop(I, .004)]), S(name + 'RimBack', c, [loop(P, -.02), loop(I, -.024)])]
    ys = sorted({round(y, 4) for _, y in I}); lo, hi = ys[0], ys[-1]
    def half(y):
        w = 0
        for (z0, y0), (z1, y1) in zip(I, I[1:] + I[:1]):
            if min(y0, y1) - 1e-6 <= y <= max(y0, y1) + 1e-6: w = max(w, abs(z0) if abs(y1 - y0) < 1e-6 else abs(z0 + (z1 - z0) * (y - y0) / (y1 - y0)))
        return w
    rows = sorted(set(ys + [lo + (hi - lo) * k / 9 for k in range(10)]))
    rows = [y for i, y in enumerate(rows) if i == 0 or y - rows[i - 1] > .004]
    out.append(S(name + 'Face', face or colours[0], [[[X(z, y, .004), y, z] for z in [half(y) * u for u in (-1, -.66, -.33, 0, .33, .66, 1)]] for y in rows]))
    out.append(S(name + 'Wood', back[-1], [[[X(z, y, -.01), y, z] for z in [half(y) * u for u in (-1, -.5, 0, .5, 1)]] for y in rows]))
    W = max(half(y) for y in rows)
    for k in range(planks):
        a, b = -W + 2 * W * k / planks + .003, -W + 2 * W * (k + 1) / planks - .003; R_ = [y for y in rows if half(y) > max(0, min(abs(a), abs(b)) if a * b > 0 else 0) + .004]
        if len(R_) > 1: out.append(S(f'{name}Plank{k}', back[k % 2], [[[X(z, y, -.022), y, z] for z in (max(-half(y), min(half(y), a)), max(-half(y), min(half(y), b)))] for y in R_]))
    return out, X, half
def rivets(name, X, pts, r=.009, c=IRON2, o=.03): return [egg(f'{name}{i}', c, (X(z, y, o), y, z), (r * .6, r, r), 6) for i, (z, y) in enumerate(pts)]
def corner(name, X, z, y, s, c=(IRON, IRON2), turn=0, o=.034):
    """A square metal corner piece with a point in the middle, standing on its tip."""
    q = lambda a: (z + s * math.cos(math.radians(a + turn)), y + s * math.sin(math.radians(a + turn))); R_ = [q(a) for a in (0, 90, 180, 270)]
    return [S(f'{name}{i}', c[i % 2], [[[X(*a, o - .02), a[1], a[0]], [X(*b, o - .02), b[1], b[0]]], [[X(*a, o), a[1], a[0]], [X(*b, o), b[1], b[0]]], [[X(z, y, o + .012), y, z], [X(z, y, o + .012), y, z + 1e-4]]]) for i, (a, b) in enumerate(zip(R_, R_[1:] + R_[:1]))] + [egg(name + 'Pin', IRON3, (X(z, y, o + .014), y, z), (.007, .009, .009), 6)]
def strap(name, X, pts, w=.02, c=HIDE, hold=True, up=(0, 1, 0)):
    return [lock(name, c, [[X(z, y, o), y, z, w, .008] for z, y, o in pts], side=list(up), smooth=1, detail=4), *[bx(f'{name}Plate{i}', IRON, (X(pts[k][0], pts[k][1], -.028), pts[k][1], pts[k][0]), (.012, .045, .045)) for i, k in enumerate((0, -1)) if hold]]
def bar(name, X, a, b, w, c, o=.02, n=5, c2=None):
    """A flat metal band across the face from a to b."""
    dz, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dz, dy); nz, ny = -dy / l * w / 2, dz / l * w / 2; P = [(a[0] + dz * i / n, a[1] + dy * i / n) for i in range(n + 1)]
    f = lambda k, h: [[X(z + nz * k, y + ny * k, h), y + ny * k, z + nz * k] for z, y in P]
    return [S(name, c, [f(-.72, o), f(.72, o)]), S(name + 'A', c2 or c, [f(-1, .002), f(-.72, o)]), S(name + 'B', c2 or c, [f(.72, o), f(1, .002)])]

# 1. the tower shield: worn steel, bronze cross, six corner pieces
P = [(0, .56), (.29, .43), (.262, .1), (.235, -.27), (0, -.55), (-.235, -.27), (-.262, .1), (-.29, .43)]
out, X, half = plate('tower', P, .1, .75, .05, (IRON, IRON2, IRON3), face='#9ba1a9')
I = inset(P, .05)
out += bar('barV', X, (0, .5), (0, -.49), .055, BRONZE, .024, c2=BRONZE2) + bar('barH', X, (-.245, .1), (.245, .1), .05, BRONZE, .022, c2=BRONZE2)
for (a, b), q in zip(((I[0], I[1]), (I[1], I[2]), (I[2], I[3]), (I[3], I[4]), (I[4], I[5]), (I[5], I[6]), (I[6], I[7]), (I[7], I[0])), 'abcdefgh'): out += bar('edge' + q, X, a, b, .03, BRONZE, .016, 3, BRONZE3)
for i, (sz, y0, y1, z) in enumerate(((1, .3, .22, .09), (-1, .02, -.08, .15), (1, -.12, -.22, .06), (-1, .36, .31, .17), (1, -.25, -.3, .13))): out.append(lock(f'scratch{i}', '#565b63', [[X(sz * z, y0, .006), y0, sz * z, .003, .002], [X(sz * (z - .02), (y0 + y1) / 2, .0065), (y0 + y1) / 2, sz * (z - .02), .008, .002], [X(sz * (z - .045), y1, .006), y1, sz * (z - .045), .002, .002]], side=[0, 0, 1], detail=4))
for i, (z, y, w, h) in enumerate(((.16, .02, .07, .05), (-.13, -.24, .05, .06), (-.17, .3, .05, .04))): out.append(S(f'rust{i}', '#7d6a58', [[[X(z - w, y, .0052), y, z - w], [X(z - w, y, .0052), y + .001, z - w]], [[X(z, y - h, .0056), y - h, z], [X(z, y + h, .0056), y + h, z]], [[X(z + w, y, .0052), y, z + w], [X(z + w, y, .0052), y + .001, z + w]]]))
for k, (z, y, s) in enumerate(((0, .535, .075), (.262, .41, .066), (-.262, .41, .066), (.21, -.255, .06), (-.21, -.255, .06), (0, -.51, .07))): out += corner(f'corner{k}', X, z, y, s, turn=0)
out += [oc('boss', IRON2, (X(0, .1, .03), .1, 0), .085, (.75, 1, 1)), oc('bossBack', IRON3, (X(0, .1, .022), .1, 0), .1, (.4, 1, 1))]
out += rivets('riv', X, [(.13, .485), (-.13, .485), (.268, .25), (-.268, .25), (.245, -.09), (-.245, -.09), (.12, -.4), (-.12, -.4), (0, .3), (0, -.12), (0, -.32), (.15, .1), (-.15, .1)])
out += [lock('pad', HIDE, [[X(z, 0, -.034), 0, z, .15, .014] for z in (-.14, -.05, .05, .14)], side=[0, 1, 0], smooth=1, detail=4)] + strap('strapL', X, [(-.09, .11, -.03), (-.09, .06, -.075), (-.09, -.06, -.075), (-.09, -.11, -.03)], .03, HIDE2, up=(0, 0, 1)) + strap('strapR', X, [(.09, .11, -.03), (.09, .06, -.075), (.09, -.06, -.075), (.09, -.11, -.03)], .03, HIDE2, up=(0, 0, 1))
put('item_tower_shield', 'Tower shield (concept 01): worn steel, a bronze cross, wood and leather behind. Origin at the grip, the face points +X.', out)

# 2. the buckler: a spiked round shield of wood with iron spokes
R0 = .25; P = [(R0 * math.cos(2 * math.pi * i / 24), R0 * math.sin(2 * math.pi * i / 24)) for i in range(24)]
out, X, half = plate('round', P, .07, .9, .036, (IRON, IRON2, IRON3), face=WOOD)
for k in range(6): a, b = -.21 + .42 * k / 6 + .002, -.21 + .42 * (k + 1) / 6 - .002; out.append(S(f'front{k}', (WOOD, WOOD2)[k % 2], [[[X(z, y, .007), y, z] for z in (a, b)] for y in [q * math.sqrt(max(.0001, .213 ** 2 - max(abs(a), abs(b)) ** 2)) for q in (-1, -.5, 0, .5, 1)]]))
for k in range(8):
    a = math.pi / 4 * k; c, s = math.cos(a), math.sin(a); out += bar(f'spoke{k}', X, (.085 * c, .085 * s), (.222 * c, .222 * s), .034, IRON, .02, 2, IRON3) + rivets(f'sr{k}_', X, [(.15 * c, .15 * s), (.232 * c, .232 * s)], .0085, IRON2, .024)
for k in range(12):
    a = math.pi / 6 * k; big = k % 3 == 0; L = .095 if big else .07; c, s = math.cos(a), math.sin(a); w = .022 if big else .018; m = lambda r, t, o: [X(R0 * c, R0 * s, .0) + o, r * s + t * c, r * c - t * s]; tip = m(R0 + L, 0, 0)
    for j, (u, v) in enumerate((((w, 0), (0, w * .8)), ((0, w * .8), (-w, 0)), ((-w, 0), (0, -w * .8)), ((0, -w * .8), (w, 0)))): out.append(S(f'spike{k}_{j}', (IRON2, IRON)[j % 2], [[m(R0 - .008, *u), m(R0 - .008, *v)], [tip, [tip[0], tip[1], tip[2] + 1e-4]]]))
out += [loft('bossRing', BRONZE, [[0, .098, .098], [.018, .09, .09], [.03, .07, .07]], (X(0, 0, .006), 0, 0), 20, rot=[0, 0, -90]), loft('boss', IRON2, [[0, .072, .072], [.028, .062, .062], [.052, .036, .036], [.066, .004, .004]], (X(0, 0, .03), 0, 0), 10, rot=[0, 0, -90], facet=True)]
out += rivets('br', X, [(.081 * math.cos(math.pi / 5 * k), .081 * math.sin(math.pi / 5 * k)) for k in range(10)], .0075, BRONZE2, .03)
for k in range(4): a = math.pi / 4 + math.pi / 2 * k; out.append(lock(f'backBar{k}', IRON3, [[X(r * math.cos(a), r * math.sin(a), -.028), r * math.sin(a), r * math.cos(a), .03, .008] for r in (.03, .12, .21)], side=[0, math.cos(a), -math.sin(a)], detail=4))
out += [loft('backHub', IRON, [[0, .055, .055], [.012, .045, .045]], (X(0, 0, -.024), 0, 0), 12, rot=[0, 0, 90])] + strap('grip', X, [(.09, .08, -.03), (.09, .045, -.07), (.09, -.045, -.07), (.09, -.08, -.03)], .022, HIDE2, up=(0, 0, 1)) + strap('band', X, [(-.1, .09, -.03), (-.115, .05, -.06), (-.115, -.05, -.06), (-.1, -.09, -.03)], .03, HIDE, up=(0, 0, 1))
put('item_buckler', 'Spiked round shield (concept 02): wood, iron spokes and spikes, a bronze-ringed boss. Origin at the grip, the face points +X.', out)

# 3. the shield: a flanged kite shield with a winged beast in bronze
P = [(0, .4), (.27, .315), (.268, .12), (.235, -.07), (.165, -.24), (.08, -.345), (0, -.4), (-.08, -.345), (-.165, -.24), (-.235, -.07), (-.268, .12), (-.27, .315)]
out, X, half = plate('kite', P, .095, 1.0, .044, (BRONZE, BRONZE2, BRONZE3), face='#7d848f')
Q = inset(P, .088); loop = Q + Q[:1]
for i, (a, b) in enumerate(zip(loop, loop[1:])): out += bar(f'inner{i}', X, a, b, .016, BRONZE, .016, 2, BRONZE3)
Q2 = inset(P, .097); hw = lambda y: max([0] + [abs(z0 + (z1 - z0) * (y - y0) / (y1 - y0)) for (z0, y0), (z1, y1) in zip(Q2, Q2[1:] + Q2[:1]) if abs(y1 - y0) > 1e-6 and min(y0, y1) <= y <= max(y0, y1)])
ys = [min(q[1] for q in Q2) + .002 + (max(q[1] for q in Q2) - min(q[1] for q in Q2) - .004) * k / 10 for k in range(11)]
for sg, c in ((1, '#a5abb5'), (-1, '#8f959f')): out.append(S(f'field{sg}', c, [[[X(z, y, .012 + .02 * (1 - abs(u))), y, z] for u in (0, .5, 1) for z in (sg * hw(y) * u,)] for y in ys]))
for z0, y0, z1, y1 in ((0, .375, 0, .31), (0, -.31, 0, -.37), (.17, .06, .245, .07), (-.17, .06, -.245, .07)): out += bar(f'tie{z0}{y0}', X, (z0, y0), (z1, y1), .026, BRONZE, .02, 2, BRONZE2)
def ink(name, pts, w=.027, c='#c79a5c'):
    """A stroke of the emblem: [z, y, width factor]."""
    return lock('emblem' + name, c, [[X(z, y, .036 - .02 * min(1, abs(z) / .16)), y, z, w * k, .007] for z, y, k in pts], out=[1, 0, 0], smooth=1, detail=4)
for sg, q in ((1, 'R'), (-1, 'L')):
    out += [ink('Wing' + q, [(sg * .022, .06, .8), (sg * .06, .1, 1.1), (sg * .1, .165, 1), (sg * .112, .215, .2)]), ink('WingOut' + q, [(sg * .104, .175, .6), (sg * .132, .11, 1), (sg * .13, .03, .8), (sg * .112, -.03, .15)]), *[ink(f'Feather{q}{i}', [(sg * a, b, .7), (sg * (a + .012), b - .05, .8), (sg * (a + .004), b - .1, .1)]) for i, (a, b) in enumerate(((.105, .13), (.08, .115), (.056, .09)))],
            ink('Leg' + q, [(sg * .026, -.03, .7), (sg * .062, -.05, .9), (sg * .07, -.085, .5), (sg * .09, -.1, .1)]), ink('Claw' + q, [(sg * .066, -.082, .5), (sg * .05, -.105, .1)], .02)]
out += [ink('Neck', [(0, .05, .9), (.016, .1, 1), (.0, .145, 1), (-.02, .17, 1.2)], .03), ink('Head', [(-.004, .188, .3), (-.03, .178, 1.4), (-.062, .16, .7), (-.076, .15, .1)], .032), ink('Horn', [(-.01, .185, .7), (.018, .205, .5), (.04, .212, .1)], .02), ink('Jaw', [(-.03, .165, .6), (-.052, .142, .1)], .018),
        ink('BodyA', [(0, .06, .3), (.03, .025, 1), (0, -.012, .3)]), ink('BodyB', [(0, .06, .3), (-.03, .025, 1), (0, -.012, .3)]), ink('Tail', [(.0, -.01, .8), (.026, -.06, 1), (-.016, -.115, 1), (.014, -.165, .9), (.034, -.15, .5), (.022, -.135, .1)])]
for k, (z, y, s) in enumerate(((0, .372, .062), (.242, .292, .058), (-.242, .292, .058), (0, -.372, .055))): out += corner(f'corner{k}', X, z, y, s, (BRONZE, BRONZE2))
out += rivets('riv', X, [(.12, .345), (-.12, .345), (.25, .19), (-.25, .19), (.242, .02), (-.242, .02), (.185, -.16), (-.185, -.16), (.1, -.295), (-.1, -.295)], .008, BRONZE2)
out += strap('grip', X, [(.09, .09, -.03), (.09, .05, -.07), (.09, -.05, -.07), (.09, -.09, -.03)], .022, HIDE2, up=(0, 0, 1)) + strap('arm', X, [(-.16, -.09, -.03), (-.12, -.02, -.062), (-.06, .08, -.062), (-.03, .14, -.03)], .034, HIDE, up=(0, .6, -.8))
put('item_shield', 'Flanged kite shield (concept 03): steel with a bronze frame and a winged beast. Origin at the grip, the face points +X.', out)

# ------------------------------------------------------------------ the lute: a round back of ribs, a pale soundboard with a carved rose, a bent pegbox
OUT = [(-.02, .036), (-.06, .068), (-.12, .108), (-.19, .144), (-.27, .166), (-.33, .169), (-.4, .158), (-.45, .135), (-.485, .096), (-.505, .045)]; F0 = .055; out = []
dep = lambda y, w: .165 * (w / .169) ** .8 * (1.0 if y > -.4 else 1 - .25 * ((-.4 - y) / .1) ** 2)
N = 9
for i in range(N):
    A = [math.pi * k / N for k in (i, i + 1)]; out.append(S(f'rib{i}', ('#7b4a2b', '#8d5936')[i % 2], [[[F0 - dep(y, w) * math.sin(a), y, w * math.cos(a)] for a in A] for y, w in [(.0, .028)] + OUT + [(-.512, .006)]]))
board = [(.0, .026)] + OUT + [(-.512, .004)]
out += [S('board', '#d3a265', [[[F0, y, w * u] for u in (-1, -.5, 0, .5, 1)] for y, w in board]), *[cord('binding' + q, '#5b3820', [[F0 + .001, y, s * w] for y, w in board], .0045, detail=4) for s, q in ((1, 'R'), (-1, 'L'))]]
ry = -.215; ring_ = lambda r, n=16: [[F0 + .003, ry + r * math.sin(2 * math.pi * k / n), r * math.cos(2 * math.pi * k / n)] for k in range(n + 1)]
out += [S('roseHole', '#2c1a10', [[[F0 + .0015, ry + r * math.sin(2 * math.pi * k / 16), r * math.cos(2 * math.pi * k / 16)] for k in range(17)] for r in (.001, .052)]), cord('roseRing', '#8a5a34', ring_(.055), .0038, detail=4), cord('roseRing2', '#a8743f', ring_(.063), .002, detail=4), cord('roseMid', '#b98a50', ring_(.028), .0026, detail=4)]
for k in range(8): a = math.pi / 4 * k; pt = lambda r, b: [F0 + .0035, ry + r * math.sin(b), r * math.cos(b)]; out.append(cord(f'petal{k}', '#b98a50', [pt(.008, a), pt(.034, a - .3), pt(.053, a), pt(.034, a + .3), pt(.008, a)], .0024, detail=4))
out += [bx('bridge', '#3e2416', (F0 + .009, -.41, 0), (.016, .02, .1)), *[lock('bridgeEnd' + q, '#3e2416', [[F0 + .006, -.41, s * .048, .018, .01], [F0 + .006, -.405, s * .066, .012, .008], [F0 + .006, -.397, s * .076, .014, .008], [F0 + .006, -.39, s * .08, .003, .004]], side=[0, 1, 0], detail=4) for s, q in ((1, 'R'), (-1, 'L'))]]
out += [loft('neck', '#7a4a2c', [[-.02, .03, .03, F0 - .018, 0, .036], [.05, .02, .029, F0 - .012, 0, .026], [.2, .018, .027, F0 - .01, 0, .022], [.325, .017, .025, F0 - .008, 0, .02]], detail=10), S('fretboard', '#3a2418', [[[F0 + .0085, y, -w], [F0 + .0085, y, w]] for y, w in ((-.03, .029), (.325, .025))]), *[bx(f'fretSide{q}', '#3a2418', (F0 + .004, .148, s * .0268), (.009, .355, .002)) for s, q in ((1, 'R'), (-1, 'L'))]]
out += [bx(f'fret{k}', '#c9a767', (F0 + .0098, .305 - .04 * k + .0012 * k * k, 0), (.003, .0032, .053)) for k in range(9)] + [bx(f'boardFret{k}', '#6b4226', (F0 + .0015, -.045 - .02 * k, .012 + .004 * k), (.003, .003, .04 - .004 * k)) for k in range(4)] + [bx('nut', '#ecdcb8', (F0 + .009, .328, 0), (.012, .01, .052))]
hd = [[.33, F0 - .006, .026], [.4, F0 - .045, .025], [.47, F0 - .1, .021], [.51, F0 - .14, .017]]
for s, q in ((1, 'R'), (-1, 'L')): out.append(lock('pegWall' + q, '#6f4327', [[x, y, s * w, .034, .009] for y, x, w in hd], side=[.7, .7, 0], detail=4))
out += [lock('pegBack', '#5b3620', [[x - .016, y - .012, 0, w * 2, .008] for y, x, w in hd], side=[0, 0, 1], detail=4), bx('pegTop', '#7a4a2c', (hd[-1][1] + .002, .514, 0), (.034, .016, .044), rot=[0, 0, 40])]
for k in range(4):
    for s, q in ((1, 'R'), (-1, 'L')): t = .14 + k * .22 + (.09 if s < 0 else 0); j = min(2, int(t * 3)); f = t * 3 - j; y, x, w = [hd[j][i] + (hd[j + 1][i] - hd[j][i]) * f for i in range(3)]; out += [cord(f'peg{k}{q}', '#4a2c1a', [[x, y, s * w * .4], [x, y, s * (w + .026)]], .0042, detail=5), egg(f'pegHead{k}{q}', '#5f3a22', (x, y, s * (w + .037)), (.0065, .012, .015), 6, facet=True)]
for k in range(7): z = (k - 3) / 3; out.append(cord(f'string{k}', '#efe6d0', [[F0 + .016, -.41, z * .03], [F0 + .015, .328, z * .018], [hd[2][1] - .004, .46 - abs(z) * .05, z * .012]], .0014, detail=3))
out += [egg('button', '#3e2416', (F0 - .03, -.52, 0), (.011, .012, .011), 6)]
put('item_lute', "The bard's travelling lute (from the concept sheet). Origin where the neck meets the body, the strings face +X.", out)

# ------------------------------------------------------------------ the long staffs
def gem6(n, c, y, r, up, down, c2, glow=.5, d=6, tw=0, **k):
    """A long cut crystal: two points and a waist, in facets."""
    return [loft(n, c, [[y - down, .003, .003], [y - down * .42, r * .82, r * .82], [y, r, r], [y + up * .5, r * .86, r * .86], [y + up, .003, .003]], detail=d, facet=True, glow=glow, rot=[0, tw, 0], **k), loft(n + 'Core', c2, [[y - down * .6, .003, .003], [y, r * .5, r * .5], [y + up * .6, .003, .003]], detail=d, facet=True, glow=1)]
def collar(n, y, r, c=BRONZE2, h=.03): return [cy(n, c, y, h, r), cy(n + 'Lip', BRONZE, y + h * .5, h * .3, r * 1.14)]
def spiral(n, y0, y1, r, turns, c, w=.02, s=0): return lock(n, c, [[(r + .004) * math.cos(s + a * 2 * math.pi * turns), y0 + (y1 - y0) * a, (r + .004) * math.sin(s + a * 2 * math.pi * turns), w, .008] for a in [k / (turns * 8) for k in range(int(turns * 8) + 1)]], side=[0, 1, 0], smooth=1, detail=4)
def winged(id, note, shaft, metal, metal2, metal3, gem, core, ice=False):
    out = [cy('shaft', shaft, .31, 1.42, .032, .03, 10), cy('ferrule', metal, -.42, .05, .038), loft('point', metal2, [[-.64, .003, .003], [-.53, .04, .04], [-.455, .024, .024], [-.44, .034, .034]], detail=6, facet=True)]
    for i, y in enumerate((-.4, -.17, .52, .95)): out += [cy(f'band{i}', metal2, y, .034, .041, d=10), cy(f'bandLine{i}', metal3, y, .012, .0425, d=10)]
    out += [spiral('wrapLow', -.38, -.19, .032, 1.25, metal), spiral('wrapHigh', .56, .93, .031, 2.2, metal), *[lock(f'carve{i}', metal3, [[.031, y, -.006, .004, .003], [.032, y + .03, .008, .008, .003], [.031, y + .06, -.004, .003, .003]], out=[1, 0, 0], detail=3) for i, y in enumerate((.02, .12, .22, .32))]]
    out += [loft('cup', metal, [[.96, .034, .034], [1.0, .05, .05], [1.03, .036, .036], [1.07, .062, .062], [1.085, .05, .05]], detail=10, facet=True)]
    for k in range(4): a = math.pi / 2 * k; c, s = math.cos(a), math.sin(a); out.append(lock(f'claw{k}', metal2, [[.045 * c, 1.05, .045 * s, .03, .016], [.078 * c, 1.12, .078 * s, .026, .014], [.07 * c, 1.2, .07 * s, .004, .004]], side=[-s, 0, c], detail=4))
    out += gem6('gem', gem, 1.23, .075, .19, .17, core)
    for s, q in ((1, 'R'), (-1, 'L')):
        out.append(lock('wingArm' + q, metal, [[0, 1.05, s * .04, .035, .02], [0, 1.1, s * .1, .04, .022], [0, 1.2, s * .135, .035, .02], [0, 1.3, s * .155, .02, .012]], side=[0, .5, s * .8], smooth=1, detail=5))
        for j, (y, z, dy, dz, w) in enumerate(((1.27, .14, .13, .15, .05), (1.21, .13, .08, .155, .05), (1.15, .115, .03, .14, .046), (1.1, .095, -.03, .105, .04), (1.055, .07, -.075, .055, .032))):
            if ice: out.append(loft(f'shard{j}{q}', ('#d8f3ff', '#a9dcf5')[j % 2], [[0, .004, .004], [.035, w * .42, w * .3], [math.hypot(dy, dz) * 1.05, .002, .002]], (0, y, s * z), 5, facet=True, glow=.35, rot=[s * math.degrees(math.atan2(dz, dy)), 0, 0]))
            else: out.append(lock(f'feather{j}{q}', (metal2, metal)[j % 2], [[0, y, s * z, w * .7, .02], [0, y + dy * .55, s * (z + dz * .6), w, .018], [0, y + dy, s * (z + dz), w * .18, .008]], side=[0, dz, -s * dy], detail=4))
    put(id, note, out)
winged('item_crystal_staff', 'Arcane crystal staff (concept 01): a blue crystal between bronze wings. Origin at the grip.', '#5c2f2a', BRONZE, BRONZE2, BRONZE3, '#3f86f0', '#cfe6ff')
winged('item_frost_staff', 'Frost staff: the arcane crystal staff in silver, its wings are shards of ice. Origin at the grip.', '#3b4a63', '#8fa3b8', '#c3d3e2', '#5d7088', '#8fdcff', '#ffffff', True)

# the elderwood staff: a crooked branch that holds a green crystal
B1, B2, B3 = '#6b4e33', '#7f6042', '#4b3422'; random.seed(11); W_ = lambda y: (.022 * math.sin(y * 5.1 + .6) + .01 * math.sin(y * 11), .02 * math.sin(y * 4.2 + 2))
ys = [-.62, -.58, -.5, -.38, -.25, -.1, .05, .2, .35, .5, .65, .8, .92, 1.0, 1.06]; rr = [.028, .046, .04, .035, .034, .037, .034, .038, .034, .036, .041, .036, .04, .052, .05]
out = [loft('wood', B1, [[y, r, r * .92, *W_(y)] for y, r in zip(ys, rr)], detail=7, facet=True), *[lock(f'grain{k}', (B2, B3)[k % 2], [[W_(y)[0] + .036 * math.cos(a + y * 1.4), y, W_(y)[1] + .034 * math.sin(a + y * 1.4), .012, .01] for y in (y0, y0 + .12, y0 + .26, y0 + .4)], detail=3, smooth=1) for k, (a, y0) in enumerate(((.3, -.55), (2.2, -.3), (4.2, -.1), (1.2, .2), (3.2, .42), (5.3, .5)))]]
x, z = W_(.78); out += [lock('knot', B2, [[x, .74, z + .02, .05, .045], [x + .01, .79, z + .055, .036, .034], [x + .012, .83, z + .075, .016, .016]], detail=6)]
top = W_(1.03)
for k, (a, r, h, tw, w) in enumerate(((0, .125, .36, .5, .04), (72, .12, .3, -.4, .036), (144, .135, .38, .45, .04), (216, .12, .27, -.5, .034), (288, .13, .34, .4, .038))):
    a = math.radians(a + 20); p = lambda t, q: [top[0] + q * math.cos(a + tw * t), 1.02 + h * t, top[1] + q * math.sin(a + tw * t)]
    out += [lock(f'branch{k}', (B1, B2)[k % 2], [[*p(0, .03), w * 1.2, w * 1.1], [*p(.25, r * .72), w, w * .9], [*p(.52, r * .98), w * .74, w * .7], [*p(.76, r * .72), w * .55, w * .5], [*p(1, r * (1.05 if k % 2 else .8)), .004, .004]], detail=6, smooth=1), lock(f'twig{k}', B2, [[*p(.5, r), w * .55, w * .5], [*p(.62, r * 1.35), w * .4, w * .36], [*p(.84, r * 1.5), .004, .004]], detail=5)]
out += [{**g, 'pos': [top[0], 0, top[1]]} for g in gem6('gem', '#3ecf52', 1.235, .078, .17, .16, '#d8ffd0', .5, 7, 15)]
for n, y, h, t in (('wrapTop', .93, .07, 3), ('wrapMid', .52, .13, 4), ('wrapLow', -.42, .06, 3)):
    for k in range(t): yy = y + h * k / (t - 1); x, z = W_(yy); out.append(loft(f'{n}{k}', (HIDE, HIDE2)[k % 2], [[-.012, .046, .043], [0, .05, .047], [.012, .046, .043]], (x, yy, z), 8, facet=True, rot=[(-7, 6)[k % 2], 0, (5, -6)[k % 2]]))
x, z = W_(.93)
for k, (dz, dy, w, tilt) in enumerate(((.06, -.17, .036, .02), (.028, -.22, .034, -.03))): out += [cord(f'thong{k}', HIDE2, [[x + .02, .93, z + .04], [x + .03 + tilt, .885, z + .05 + dz * .5]], .004, detail=4), lock(f'feather{k}', '#cdbfa4', [[x + .03 + tilt, .89, z + .05 + dz * .5, .012, .006], [x + .035 + tilt, .89 + dy * .5, z + .055 + dz * .9, w, .006], [x + .035 + tilt, .89 + dy, z + .055 + dz * 1.15, .003, .003]], out=[1, 0, .4], detail=4), lock(f'featherTip{k}', '#5d4836', [[x + .038 + tilt, .89 + dy * .66, z + .055 + dz, w * .74, .008], [x + .037 + tilt, .89 + dy, z + .055 + dz * 1.16, .003, .004]], out=[1, 0, .4], detail=4)]
x, z = W_(.52)
for k in range(2): out.append(lock(f'tail{k}', HIDE, [[x + .03, .53, z + .03, .012, .006], [x + .045, .45, z + .05 + .02 * k, .012, .006], [x + .035, .36 - .03 * k, z + .06 + .035 * k, .006, .004]], out=[1, 0, .5], detail=4))
put('item_staff', 'Elderwood staff (concept 02): a crooked branch that holds a green crystal. Origin at the grip.', out)

# the battlemage's staff: black iron, a crown of blades round a red crystal
D1, D2, D3 = '#3d4148', '#565b64', '#2a2d33'
out = [cy('shaft', D1, .31, 1.42, .031, .031, 8, facet=True), loft('point', D2, [[-.66, .003, .003], [-.54, .045, .045], [-.47, .02, .02], [-.44, .034, .034]], detail=4, facet=True), cy('pointRing', BRONZE, -.445, .022, .042)]
for i, y in enumerate((-.38, -.12, .19, .86)):
    out += [cy(f'band{i}', BRONZE, y, .05 if i in (0, 3) else .032, .044, d=10)]
    if i in (0, 3): out += [oc(f'stud{i}{k}', BRONZE2, (.047 * math.cos(math.pi / 2 * k), y, .047 * math.sin(math.pi / 2 * k)), .018) for k in range(4)]
out += [loft('gripWrap', HIDE, [[-.105 + .028 * k, .037 + .003 * (k % 2), .037 + .003 * (k % 2)] for k in range(11)], detail=9, facet=True), cy('neck', D2, .93, .1, .036, d=8), loft('crownBase', BRONZE, [[.975, .038, .038], [1.0, .054, .054], [1.03, .044, .044]], detail=10, facet=True), loft('crownCup', D2, [[1.02, .04, .04], [1.065, .08, .08], [1.09, .072, .072], [1.1, .02, .02]], detail=8, facet=True)]
out += gem6('gem', '#e8273a', 1.2, .068, .13, .13, '#ffb0a8', .5, 7)
for k in range(4):
    a = math.pi / 2 * k; c, s = math.cos(a), math.sin(a); q = lambda r, y, w, t: [r * c, y, r * s, w, t]
    out += [lock(f'blade{k}', D2, [q(.06, 1.06, .05, .022), q(.112, 1.13, .046, .024), q(.118, 1.22, .042, .022), q(.09, 1.31, .032, .018), q(.082, 1.42, .003, .003)], side=[-s, 0, c], detail=4), lock(f'bladeEdge{k}', '#8d939d', [q(.128, 1.13, .01, .008), q(.133, 1.22, .01, .008), q(.102, 1.31, .008, .007), q(.085, 1.415, .002, .002)], side=[-s, 0, c], detail=3), lock(f'barb{k}', D1, [q(.1, 1.11, .04, .024), q(.16, 1.105, .028, .018), q(.2, 1.14, .003, .003)], side=[0, 1, 0], detail=4), lock(f'glowIn{k}', '#ff5a4a', [q(.098, 1.14, .012, .004), q(.103, 1.22, .012, .004), q(.077, 1.31, .003, .003)], side=[-s, 0, c], detail=3, glow=.8)]
put('item_fire_staff', "The battlemage's spire (concept 03): black iron, a crown of blades round a red crystal. Origin at the grip.", out)

# ------------------------------------------------------------------ the torch: held in the off hand at night
out = [loft('stick', WOOD3, [[-.2, .014, .014, .004], [-.17, .02, .02], [0, .018, .018, -.003], [.16, .021, .021], [.27, .026, .026, .002]], detail=7, facet=True)]
out += [loft(f'grip{k}', (HIDE, HIDE2)[k % 2], [[-.012, .021, .021], [0, .025, .025], [.012, .021, .021]], (0, -.045 + .022 * k, 0), 8, rot=[6, 0, (5, -5)[k % 2]]) for k in range(5)]
out += [loft('rag', '#4a3a2e', [[.22, .028, .028], [.26, .048, .046], [.32, .054, .052], [.37, .044, .046], [.4, .024, .024]], detail=8, facet=True), *[loft(f'wire{k}', IRON3, [[-.006, .049 + .004 * (k == 1), .048 + .004 * (k == 1)], [.006, .049 + .004 * (k == 1), .048 + .004 * (k == 1)]], (0, .265 + .042 * k, 0), 8, rot=[(8, -6, 7)[k], 0, (-6, 7, 5)[k]]) for k in range(3)]]
out += [loft('ember', '#ff6a1e', [[.35, .045, .045], [.39, .04, .04], [.42, .02, .02]], detail=8, facet=True, glow=1), loft('flame', '#ff7d1f', [[.33, .035, .035], [.4, .06, .056, .004], [.48, .042, .04, -.006], [.58, .003, .003, .012]], detail=7, facet=True, glow=1)]
for k in range(4): a = math.pi / 2 * k + .5; c, q = math.cos(a), math.sin(a); out.append(loft(f'tongue{k}', ('#ffb43a', '#ffd66e')[k % 2], [[.37, .012, .012, .036 * c, .036 * q], [.42 + .012 * k, .032, .03, .04 * c, .04 * q], [.47 + .012 * k, .018, .017, .032 * c, .032 * q], [.53 + .022 * (k % 3), .003, .003, .03 * c + .008, .03 * q]], detail=5, facet=True, glow=1))
put('item_torch', 'A torch for the off hand (v36). Origin at the grip; "lamp" makes it shine in the dark, "emitters" are its sparks.', out, lamp={'color': '#ffb566', 'r': 6, 'power': 2.4, 'flicker': .7}, emitters=[{'offset': [0, .5, 0], 'color': '#ffa63d', 'rate': 9, 'rise': 1.1, 'life': .5, 'size': .1, 'spread': .08}])
