"""Shared parts for anime-style heroes (used by tools/gen_beastmaster2.py, gen_harlequin.py and gen_ranger.py): the face, hair locks, tassels, flower knots, scarves.
+X forward, +Z the character's right, +Y up. o = 1 for the right side, -1 for the left."""
import json, math, os
R = lambda v: [round(x, 4) if isinstance(x, (int, float)) else R(x) if isinstance(x, (list, tuple)) else x for x in v]
SKIN, SKIN2, BLUSH = '#f6cdb4', '#eab597', '#f3b09c'
LEA, LEA2, IVORY = '#332a2c', '#4a3b3b', '#efe6da'
RED, RED2, CORD = '#a32b32', '#7a1f27', '#b02c33'
GOLD, GOLD2 = '#d9af60', '#b0853d'

def part(name, shape, color, pos=(0, 0, 0), **k):
    d = {'name': name, 'pos': R(pos), 'shape': shape, 'color': color}
    for a, b in k.items(): d[a] = R(b) if isinstance(b, (list, tuple)) and a != 'children' else b
    return d
def loft(n, c, rings, pos=(0, 0, 0), detail=16, **k): return part(n, 'loft', c, pos, rings=rings, detail=detail, **k)
def egg(n, c, pos, radii, detail=12, **k): return part(n, 'ellipsoid', c, pos, radii=radii, detail=detail, **k)
def cord(n, c, pts, r=0.012, pos=(0, 0, 0), **k): return part(n, 'tube', c, pos, points=pts, radius=r, **k)
def lock(n, c, pts, pos=(0, 0, 0), **k): return part(n, 'lock', c, pos, points=pts, facet=k.pop('facet', True), **k)
def group(name, pos=(0, 0, 0), children=(), **k): return {'name': name, 'pos': R(pos), 'children': list(children), **k}
def ring(n, c, y, rx, rz, r=0.01, cx=0, cz=0, back=None, tilt=0, lean=0, seg=12, **k):
    """A band all round a limb or the body. tilt: higher on the right, lean: higher in front."""
    back = rx if back is None else back; k.setdefault('detail', 4)
    return cord(n, c, [[cx + (rx if math.cos(a) > 0 else back) * math.cos(a), y + tilt * math.sin(a) + lean * math.cos(a), cz + rz * math.sin(a)] for a in [2 * math.pi * i / seg for i in range(seg + 1)]], r, smooth=1, **k)
def band(n, c, y0, y1, r0, r1, rz0=None, rz1=None, back0=None, back1=None, trim=GOLD, cx=0, **k):
    """A leather strap with two thin edges."""
    rz0 = rz0 or r0; rz1 = rz1 or r1; back0 = back0 or r0; back1 = back1 or r1
    return [loft(n, c, [[y0, r0, rz0, cx, 0, back0], [y1, r1, rz1, cx, 0, back1]], detail=14, smooth=1, **k), ring(n + 'Lo', trim, y0, r0 + .001, rz0 + .001, .0035, cx=cx, back=back0 + .001, detail=4), ring(n + 'Hi', trim, y1, r1 + .001, rz1 + .001, .0035, cx=cx, back=back1 + .001, detail=4)]
def tassel(n, pos, s=1.0, sway=0, **k):
    """A red silk tassel: bead, bound neck, gold ring, flared fringe."""
    kids = [egg(n + 'Bead', GOLD, (0, -.01 * s, 0), (.012 * s,) * 3, 6), loft(n + 'Neck', CORD, [[-.05 * s, .013 * s, .013 * s], [-.034 * s, .015 * s, .015 * s], [-.02 * s, .008 * s, .008 * s]], detail=6, smooth=1),
            loft(n + 'Band', GOLD, [[-.06 * s, .0125 * s, .0125 * s], [-.05 * s, .0125 * s, .0125 * s]], detail=6, smooth=1), loft(n + 'Fringe', RED, [[-.17 * s, .023 * s, .023 * s], [-.06 * s, .011 * s, .011 * s]], detail=6, smooth=1, facet=True)]
    return group(n, pos, kids, **({'anim': 'sway', 'sway': sway} if sway else {}), **k)
def flower(n, pos, s=1.0, rot=(0, 0, 0)):
    """A knot flower: red petals over a gold filigree back, a gem in the middle. Faces +X; rot (0, -90 * o, 0) faces it sideways."""
    kids = []
    for i in range(5):
        a = math.pi / 2 + i * 2 * math.pi / 5; c, q = math.cos(a), math.sin(a)
        kids.append(egg(f'{n}Petal{i}', CORD, (.004 * s, q * .019 * s, c * .019 * s), (.008 * s, .0135 * s, .0095 * s), 6, rot=[90 - math.degrees(a) if 0 else math.degrees(math.pi / 2 - a), 0, 0]))
        b = a + math.pi / 5; kids.append(part(f'{n}Loop{i}', 'torus', GOLD, (0, math.sin(b) * .026 * s, math.cos(b) * .026 * s), rot=[0, 90, 0], radius=.0095 * s, tube=.0033 * s, detail=5))
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': kids + [egg(n + 'Gem', GOLD, (.011 * s, 0, 0), (.007 * s, .0085 * s, .0085 * s), 6)]}
def face_side(o): return (0, -90 * o, 0)
def stud(n, pos, s=1.0, rot=(0, 0, 0)):
    """A small gold diamond with a red gem."""
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': [part(n + 'Gold', 'octa', GOLD, radius=.014 * s, scale=[.5, 1.25, 1]), part(n + 'Gem', 'octa', CORD, (.005 * s, 0, 0), radius=.007 * s, scale=[.6, 1.25, 1])]}
def scarf(n, pos, pts, side, sway, clouds=(), color='#b0353d', alpha=.52, bend=.07, edge='#98303a', fine=1):
    """A see-through panel with a darker hem and curling gold clouds, trailing when she walks. clouds: (place along 0..1, across -1..1, size)."""
    wid = max(.02, min(p[3] for p in pts[1:-1]))
    if fine > 1: # (v66: round instead of cut at every point; its lower end stays a point)
        n_ = len(pts); C = lambda i, t: [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(n_ - 1, i + 2)])]; pts = [C(i, k / fine) for i in range(n_ - 1) for k in range(fine)] + [list(pts[-1])]
    L = math.sqrt(sum(q * q for q in side)); s = [q / L for q in side]
    def at(t, u):  # a point on the panel (the same curve the game draws)
        f = min(len(pts) - 1.0001, max(0, t * (len(pts) - 1))); i = int(f); t = f - i; b, c = pts[i], pts[i + 1]
        p = [b[k] + (c[k] - b[k]) * t for k in range(4)]
        v = [c[k] - b[k] for k in range(3)]; m = [v[1] * s[2] - v[2] * s[1], v[2] * s[0] - v[0] * s[2], v[0] * s[1] - v[1] * s[0]]; l = math.sqrt(sum(q * q for q in m)) or 1; w = bend * p[3] * (1 - u * u) / l
        return [p[k] + s[k] * p[3] * u / 2 + m[k] * w for k in range(3)]
    kids = [part(n + 'Cloth', 'ribbon', color, points=pts, side=side, across=2, smooth=1, bend=bend, alpha=alpha)]
    for u, q in ((1, 'A'), (-1, 'B')): kids.append(cord(n + 'Hem' + q, edge, [at(t / (len(pts) - 1), u) for t in range(len(pts))], .0022, detail=3, smooth=1))
    swirl = [[[-.5, -.1], [-.34, .1], [-.14, .06], [-.12, -.1], [-.24, -.12], [-.26, -.02]], [[-.14, .06], [.0, .26], [.2, .2], [.2, .02], [.07, .0], [.08, .1]], [[.2, .02], [.36, .12], [.52, -.02], [.4, -.14]], [[-.36, -.26], [-.1, -.2], [.12, -.3], [.34, -.22]]]
    for ci, (t0, u0, z) in enumerate(clouds):
        length = sum(math.dist(pts[i][:3], pts[i + 1][:3]) for i in range(len(pts) - 1))
        for i, line in enumerate(swirl): kids.append(cord(f'{n}Cloud{ci}{i}', GOLD, [at(t0 - y * z / length, max(-.92, min(.92, u0 + 2 * x * z / wid))) for x, y in line], .0036, detail=3, smooth=2))
    return group(n, pos, kids, anim='sway', sway=sway)

ON = (0, .02, 0, .1055, .217, .1045)  # the egg the face details lie on (inside the head group)
def oval(z, y, rz, ry, n=8): return [[z + rz * math.cos(2 * math.pi * i / n), y + ry * math.sin(2 * math.pi * i / n)] for i in range(n)]
def mix(a, b, t): return '#' + ''.join(f'{round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t):02x}' for i in (1, 3, 5))
def anime_face(iris=('#38211e', '#6d4035', '#b57b66'), brow='#5c423b', skin=SKIN, glow=.78):
    """Head group contents (eyes at height -0.006, chin at -0.112, hairline at 0.094) with big anime eyes."""
    P = [loft('headShape', skin, [[-.112, .012, .015, .058, 0, .012], [-.104, .03, .032, .05, 0, .028], [-.088, .05, .056, .04, 0, .05], [-.066, .075, .081, .024, 0, .085], [-.038, .094, .0965, .011, 0, .11], [-.006, .1015, .103, .004, 0, .125], [.04, .103, .106, 0, 0, .13], [.09, .1, .104, 0, 0, .125], [.13, .08, .085, -.006, 0, .1], [.158, .045, .05, -.01, 0, .06], [.166, .006, .006, -.01, 0, .006]], detail=26, glow=glow)]
    pt = lambda n, c, pts, lift, g=.8, **k: part(n, 'patch', c, points=pts, on=ON, lift=lift, glow=g, **k)
    P += [egg('nose', skin, (.0995, -.049, 0), (.0095, .0065, .0048), 8, glow=.9), pt('noseShade', '#e6b096', oval(0, -.0565, .0032, .0011, 6), .0045, .8, smooth=1, detail=1),
          pt('mouth', '#8f5a50', [[-.0125, -.0785, .0009], [-.005, -.0793, .0021], [.005, -.0793, .0021], [.0125, -.0785, .0009]], .0035)]
    # an open mouth for screams (closed = not there; animation track "mouth" opens it)
    my = -.0815; mx = ON[3] * math.sqrt(1 - ((my - ON[1]) / ON[4]) ** 2); back = [-mx, -my, 0]
    P += [group('scream', (mx, my, 0), [group('screamIn', back, [pt('screamRim', '#7d2f30', oval(0, my, .0195, .0215, 12), .0042, .8, smooth=1, detail=1), pt('screamDark', '#3a1216', oval(0, my, .0165, .0185, 12), .0052, .9, smooth=1, detail=1), pt('screamTongue', '#d0646a', oval(0, my - .0085, .0115, .0075, 10), .006, .8, smooth=1, detail=1), pt('screamTeeth', '#fff8f2', oval(0, my + .0135, .0115, .003, 8), .006, .9, smooth=1, detail=1)])], anim='mouth')]
    for o, s in ((-1, 'L'), (1, 'R')):
        DZ, DY = .003, .006; m = lambda pts: [[o * (q[0] - DZ), q[1] - DY, *q[2:]] for q in pts]; C = .0575
        P += [pt(f'blush{i}{s}', mix(skin, BLUSH, .22 * (i + 1)), m(oval(.0655, -.0455, .026 - i * .0055, .0155 - i * .0034, 12)), .0022 + i * .0002, glow, smooth=1, detail=2 if i == 0 else 1) for i in range(4)]
        P += [pt('eyeWhite' + s, '#fdf6f1', m([[.0325, -.004], [.037, .0085], [.046, .016], [.0585, .018], [.07, .0155], [.0805, .007], [.0838, -.004], [.0798, -.0165], [.0705, -.0248], [.0575, -.027], [.045, -.0248], [.0365, -.0165]]), .0032, .85, smooth=1)]
        P += [pt(f'iris{i}{s}', c, m(oval(C, y, rz, ry, 16)), .0042 + i * .0006, .85, smooth=1, detail=2 if i == 0 else 1) for i, (c, y, rz, ry) in enumerate(((iris[0], -.0045, .0198, .0243), (mix(iris[0], iris[1], .5), -.0105, .0176, .0172), (iris[1], -.014, .0152, .0132), (mix(iris[1], iris[2], .5), -.0175, .0122, .0092), (iris[2], -.0203, .0085, .0058)))]
        P += [pt('pupil' + s, mix(iris[0], '#000000', .35), m(oval(C, -.0025, .0075, .0105, 12)), .0074, smooth=1, detail=1), pt('glint' + s, '#ffffff', oval(o * (C - DZ) - .0088, .0055 - DY, .0045, .0055, 8), .0082, 1, smooth=1, detail=1), pt('glintB' + s, '#ffeee4', oval(o * (C - DZ) + .0085, .002 - DY, .0024, .003, 6), .0082, 1, smooth=1, detail=1),
              pt('lash' + s, '#281815', m([[.0315, -.003, .0012], [.037, .0095, .0055], [.046, .017, .0092], [.0585, .0192, .0112], [.0705, .0167, .0114], [.0805, .0082, .0098], [.0875, .0015, .005], [.0945, .0018, .0005]]), .0088, .7),
              pt('flick' + s, '#281815', m([[.076, .0145, .0055], [.086, .0115, .0035], [.0945, .0125, .0005]]), .0084, .7), pt('lashLow' + s, '#6b463b', m([[.0655, -.0285, .0006], [.0745, -.0235, .0016], [.082, -.0125, .0022], [.0855, -.002, .0018]]), .0052, .7),
              pt('lid' + s, '#dca58d', m([[.0385, .0245, .0006], [.05, .0295, .0018], [.064, .0297, .0018], [.0775, .0225, .0006]]), .003, .75), pt('brow' + s, brow, m([[.026, .0402, .0024], [.036, .043, .0052], [.051, .0432, .0048], [.0645, .0388, .0028], [.073, .0333, .0006]]), .0035, .75),
              egg('ear' + s, skin, (-.004, -.028, o * .1095), (.018, .028, .013), 10, glow=glow * .8), egg('earIn' + s, SKIN2, (.001, -.026, o * .119), (.01, .018, .005), 8, glow=glow * .8)]
    return P

# ---- v31: shared by the Harlequin and the Ranger
def reface(P, eyes=1.0, down=0.0, low=0.0, shape=None, blush=1.0):
    """Another face from the same parts: eyes bigger and lower, nose and mouth lower, other cheeks, less blush."""
    out = []
    for q in P:
        n = q['name']; q = dict(q); s = 1 if n.endswith('R') else -1
        if n == 'headShape' and shape: q['rings'] = shape
        elif n.startswith('blush'):
            if blush <= 0: continue
            q['color'] = mix(SKIN, q['color'], 1) if blush == 1 else mix(P[0]['color'], q['color'], blush); q['points'] = [[a[0], a[1] - down * .7 - low * .3] for a in q['points']]
        elif n[:4] in ('eyeW', 'iris', 'pupi', 'glin', 'lash', 'flic', 'lid' + n[3:4]) or n.startswith('brow'):
            cz = s * .0545; k = eyes; dy = -down - (.004 if n.startswith('brow') else 0)
            q['points'] = [[cz + (a[0] - cz) * k, -.006 + (a[1] + .006) * k + dy, *[w * k for w in a[2:]]] for a in q['points']]
        elif n in ('nose', 'noseShade', 'mouth'):
            if n == 'nose': q['pos'] = [q['pos'][0] - low * .5, q['pos'][1] - low, 0]
            else: q['points'] = [[a[0], a[1] - low, *a[2:]] for a in q['points']]
        out.append(q)
    return out
def scaled(o, k):
    """The same parts, k times as big (positions, points and sizes; not colours, turns or directions)."""
    if isinstance(o, list): return [scaled(x, k) for x in o]
    big = lambda v: v * k if isinstance(v, (int, float)) else [big(x) for x in v] if isinstance(v, (list, tuple)) else v
    return {a: scaled(b, k) if a == 'children' else big(b) if a in ('pos', 'rings', 'points', 'radii', 'radius', 'size', 'height', 'tube', 'on', 'lift', 'radiusTop', 'radiusBottom', 'out', 'rows') else b for a, b in o.items()}
def gem(n, c, pos, r, tall=1.35, flat=.6, **k): return part(n, 'octa', c, pos, radius=r, scale=[flat, tall, 1], **k)
def bow(n, pos, s, c, c2, rot=(0, 0, 0), tails=1, jewel=None, droop=0, **k):
    """A ribbon bow, facing +X: two loops, a knot, two tails."""
    kids = []
    for o, q in ((-1, 'A'), (1, 'B')):
        kids += [lock(n + 'Loop' + q, c, [[.004 * s, 0, o * .006 * s, .02 * s, .02 * s], [.012 * s, .012 * s, o * .03 * s, .046 * s, .03 * s], [.008 * s, .016 * s, o * .062 * s, .066 * s, .026 * s], [0, .012 * s, o * .078 * s, .056 * s, .006 * s]], side=[0, 1, 0], smooth=1),
                 lock(n + 'Fold' + q, c2, [[.012 * s, 0, o * .006 * s, .01 * s, .014 * s], [.026 * s, .008 * s, o * .034 * s, .02 * s, .012 * s], [.018 * s, .01 * s, o * .06 * s, .026 * s, .006 * s]], side=[0, 1, 0], smooth=1)]
        if tails: kids.append(lock(n + 'Tail' + q, c if o > 0 else c2, [[.004 * s, -.004 * s, o * .006 * s, .018 * s, .012 * s], [.01 * s, -.045 * s * tails, o * (.022 + droop) * s, .034 * s, .01 * s], [.004 * s, -.1 * s * tails, o * (.038 + droop) * s, .042 * s, .005 * s]], side=[0, 0, 1], smooth=1))
    kids.append(egg(n + 'Knot', c2, (.012 * s, 0, 0), (.014 * s, .015 * s, .013 * s), 6, facet=True))
    if jewel: kids.append(gem(n + 'Gem', jewel, (.026 * s, 0, 0), .019 * s))
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': kids, **k}
def wavy(n, c, y, rx, rz, wave, r=.003, back=None, cx=0, seg=72, **k):
    """A thin edge along a frilled hem (the same wave as the loft's)."""
    back = rx if back is None else back; wn, wd = wave; P = []
    for i in range(seg + 1):
        a = 2 * math.pi * i / seg; w = abs(wd) * math.cos(wn * a); q = math.cos(a); P.append([cx + ((rx if q > 0 else back) + w) * q, y + w * .5, (rz + w) * math.sin(a)])
    return cord(n, c, P, r, smooth=1, detail=4, **k)
def ribbon_tail(n, pos, pts, c, w, tip=None, sway=.6, side=(0, 0, 1), th=.006):
    """A long hanging ribbon that sways, with a jewel at its end."""
    kids = [lock(n + 'Cloth', c, [[*p, w * (1 if i else .7), th] for i, p in enumerate(pts)], side=list(side), detail=4, smooth=1)]
    if tip: kids.append(gem(n + 'Tip', tip, (pts[-1][0], pts[-1][1] - w * .6, pts[-1][2]), w * .85, 1.4, .7))
    return group(n, pos, kids, anim='sway', sway=sway)
def hand(n, sd, y=-.515, skin=SKIN, glove=None, k=.88):
    """The base bodies' relaxed hand (v59): palm, four fingers, thumb and the grip socket; y = the middle of the palm. glove: colour of a fingerless glove; k: its size (.88 a woman's, .97 a man's)."""
    o = 1 if sd == 'R' else -1; y += .001; C = lambda n_, P_: cord(n + n_, skin, [[a * k, y + b * k, o * c * k, r * k] for a, b, c, r in P_], .008, detail=6, smooth=1, glow=.25)
    H = [lock(n + 'Palm', glove or skin, [[.0, y + .052 * k, 0, .047 * k, .044 * k], [.001, y + .026 * k, 0, .054 * k, .043 * k], [.004, y - .008 * k, -o * .002, .066 * k, .04 * k], [.004, y - .036 * k, -o * .006, .062 * k, .031 * k]], side=[1, 0, 0], smooth=1, detail=8, facet=False, glow=.25)]
    for i, (x, L) in enumerate(((.0245, .92), (.0085, 1.05), (-.0075, 1), (-.0225, .8))): H.append(C(f'Finger{i}', [(x, -.026, -.005, .0088), (x * 1.04, -.05, -.0075, .0086), (x * 1.03, -.05 - .022 * L, -.013, .008), (x, -.05 - .04 * L, -.021, .0072), (x * .97, -.05 - .053 * L, -.0285, .0056)]))
    H.append(C('Thumb', [(.018, .026, -.004, .0125), (.031, .006, -.0105, .0118), (.0385, -.016, -.0165, .0098), (.0405, -.034, -.0205, .0072)]))
    return H + [group('grip' + sd, (0, y - .021, 0), [], anim='mainHand' if sd == 'R' else 'offHand', socket='mainHand' if sd == 'R' else 'offHand')]

# ---- v32: shared by the Warrior, Bard, Mage and Summoner
class Rings:
    """A body or a leg as rings [y, front, side, x, z, back]; at(y) = its outline there, on(y, angle) = a point on it."""
    def __init__(s, rows): s.rows = sorted(rows, key=lambda r: r[0])
    def at(s, y, d=0):
        R_ = s.rows; y = max(R_[0][0], min(R_[-1][0], y))
        for a, b in zip(R_, R_[1:]):
            if a[0] <= y <= b[0]: t = (y - a[0]) / (b[0] - a[0]); q = [a[i] + (b[i] - a[i]) * t for i in range(6)]; return [y, q[1] + d, q[2] + d, q[3], q[4], q[5] + d]
    def on(s, y, a, d=.004): q = s.at(y, d); c, z = math.cos(math.radians(a)), math.sin(math.radians(a)); return [q[3] + (q[1] if c > 0 else q[5]) * c, y, q[4] + q[2] * z]
    def strap(s, n, c, y, h, d=.006, trim=None, **k):
        a, b = s.at(y, d), s.at(y + h, d); out = [loft(n, c, [a, b], detail=14, smooth=1, **k)]
        for q, r in (('Lo', a), ('Hi', b)):
            if trim: out.append(ring(n + q, trim, r[0], r[1] + .001, r[2] + .001, .0032, cx=r[3], cz=r[4], back=r[5] + .001, detail=4))
        return out
    def shell(s, n, c, ys, d=.004, detail=16, **k): return loft(n, c, [s.at(y, d) for y in ys], detail=detail, **k)
F_TORSO = [[1.09, .099, .148, 0, 0, .118], [1.135, .092, .128, 0, 0, .1], [1.18, .082, .108, 0, 0, .082], [1.235, .0735, .0905, 0, 0, .067], [1.285, .076, .095, 0, 0, .067], [1.335, .084, .109, 0, 0, .074], [1.39, .087, .125, 0, 0, .081], [1.435, .077, .139, -.002, 0, .08], [1.47, .058, .12, -.005, 0, .066], [1.5, .042, .068, -.006, 0, .048], [1.522, .036, .046, -.006, 0, .04]]
F_LEG = [[.06, .09, .083, 0, -.012, .1], [0, .096, .0885, 0, -.002, .104], [-.06, .0955, .0885, 0, 0, .098], [-.19, .084, .079, -.003, .005, .085], [-.3, .068, .066, -.008, .011, .068], [-.38, .058, .0575, -.01, .014, .058], [-.45, .053, .054, -.014, .018, .061], [-.53, .049, .052, -.019, .02, .062], [-.62, .04, .042, -.021, .018, .05], [-.7, .034, .0345, -.022, .015, .04], [-.76, .034, .034, -.022, .014, .038]]
THIGH = [[.09, .008, .012, 0, .042, .01], [.083, .024, .03, 0, .042, .024], [.067, .048, .058, 0, .0265, .03], [.042, .0715, .077, 0, .0115, .058], [.01, .0885, .087, 0, .002, .087], [-.02, .0945, .0885, 0, 0, .0995], [-.06, .0955, .0885, 0, 0, .098]]  # its upper end: it lies against the hips where they are widest, so that no step shows (v66)
ANKLE = [[-.62, .0405, .0412, -.021, .0175, .05], [-.68, .0352, .0355, -.0215, .0155, .0425], [-.714, .0338, .034, -.022, .0145, .04], [-.724, .0318, .032, -.0215, .0143, .037], [-.738, .0275, .028, -.021, .014, .0315], [-.75, .019, .0195, -.021, .014, .021], [-.757, .006, .006, -.021, .014, .006]]  # its lower end, round like a joint, in a high-heeled foot (tools/heels.py)
F_ARM = [[.036, .007, .007, 0, -.014], [.028, .024, .024, 0, -.011], [.01, .035, .0345, 0, -.005], [-.022, .0385, .038], [-.08, .0365, .0355], [-.16, .0325, .032], [-.26, .029, .029]]
F_FORE = [[-.26, .029, .029], [-.315, .0315, .031], [-.39, .0275, .0265], [-.49, .0195, .0185]]
def sided(rows, o): return [[*r[:4], o * r[4], *r[5:]] if len(r) > 4 else r for r in rows]
def star(n, pos, s=1.0, rot=(0, 0, 0), c=GOLD, c2=GOLD2, stone=None):
    """A four-pointed clasp with a stone. Faces +X."""
    K = [part(n + 'A', 'octa', c, radius=.02 * s, scale=[.42, 1.7, .62]), part(n + 'B', 'octa', c, radius=.02 * s, scale=[.4, .62, 1.7]), part(n + 'C', 'octa', c2, radius=.0165 * s, scale=[.6, 1, 1], rot=[45, 0, 0])]
    if stone: K.append(part(n + 'Stone', 'octa', stone, (.008 * s, 0, 0), radius=.0098 * s, scale=[.7, 1.3, 1], glow=.25))
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': K}
def cross(n, pos, s=1.0, rot=(0, 0, 0), c=GOLD, flat=.25):
    """A cross with pointed ends. Faces +X."""
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': [part(n + 'V', 'octa', c, (0, -.006 * s, 0), radius=.02 * s, scale=[flat, 2, .38]), part(n + 'H', 'octa', c, (0, .008 * s, 0), radius=.02 * s, scale=[flat, .38, 1.35]), part(n + 'M', 'octa', c, (0, .008 * s, 0), radius=.009 * s, scale=[flat * 2.6, 1, 1])]}
def leaf(n, c, pts, side, trim=GOLD, th=.007, edge=.008, **k):
    """A pointed leaf, plate or feather, with a rim behind it (trim None: no rim)."""
    out = [pts[-1][q] - pts[0][q] for q in range(3)]; L = math.sqrt(sum(q * q for q in out)) or 1; K = []; b = {'below': True} if k.pop('below', False) else {}
    if trim: K.append(lock(n + 'Rim', trim, [[*p[:3], p[3] + (edge if i < len(pts) - 1 else 0), th * .6] for i, p in enumerate(pts[:-1])] + [[*[pts[-1][q] + out[q] / L * edge * 1.3 for q in range(3)], .003, .003]], side=side, detail=4, smooth=1, **b))
    return K + [lock(n, c, [[*p[:3], p[3], th * 1.35] for p in pts], side=side, detail=4, smooth=1, **k, **b)]
def panel(n, pos, pts, side, sway, cloth, back, rim, edge=.036, tip=.055, extra=None, look={}, **k):
    """A hanging cloth panel with a border, a lining and an outer side (away from the body). extra(at) adds details; at(t, u) = a point just above it."""
    L = math.sqrt(sum(q * q for q in side)); s = [q / L for q in side]; end = pts[-1]; pr = pts[-2]; d = [end[q] - pr[q] for q in range(3)]; l = math.sqrt(sum(q * q for q in d)) or 1
    e = [end[q] - pts[0][q] for q in range(3)]; m = [e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]]; q_ = math.sqrt(sum(v * v for v in m)); out = 1 if m[0] * (pos[0] + end[0]) + m[2] * (pos[2] + end[2]) > 0 else -1; m = [v / q_ * out for v in m]
    off = lambda P_, h: [[*[p[q] + m[q] * h for q in range(3)], p[3]] for p in P_]; B_ = .03 * out
    kids = [part(n + 'Cloth', 'ribbon', cloth, points=off(pts, .006), side=side, across=2, smooth=1, bend=B_, **look), part(n + 'Back', 'ribbon', back, points=off(pts, -.006 if rim else .0), side=side, across=2, smooth=1, bend=B_, **look)]
    if rim: kids.append(part(n + 'Rim', 'ribbon', rim, points=[[*p[:3], p[3] + edge] for p in pts[:-1]] + [[*[end[q] + d[q] / l * tip for q in range(3)], .004]], side=side, across=2, smooth=1, bend=B_))
    def at(t, u, h=.0085): f = min(len(pts) - 1.0001, max(0, t * (len(pts) - 1))); i = int(f); g = f - i; p = [pts[i][q] + (pts[i + 1][q] - pts[i][q]) * g for q in range(4)]; w = .03 * p[3] * (1 - u * u) + h; return [p[q] + s[q] * p[3] * u / 2 + m[q] * w for q in range(3)]
    if extra: kids += extra(at)
    return group(n, pos, kids, anim='sway', sway=sway, **k)
def ease(t, keys):
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if t <= b: u = (t - a) / (b - a); u = u * u * (3 - 2 * u); return x + (y - x) * u
    return keys[-1][1]
def silk_hair(H1, H2, H3, H4, TOP=1.80, up=0.0, wide_=1.0, wave=1.0, curls=1.0, tip=None, hold=0):
    """(v51, for all since v66) Down her back to the hips: one mass of long strands that wave together (not a heap of locks), a little lighter below, the ends curling outwards. In four parts, each swinging from the crown.
    up: this much shorter; wave, curls: how much it waves and curls; tip: (colour, from, to, glow) of the ends; hold: how far it is drawn together at the nape (a clip)."""
    MID = mix(H1, H3, .4); TOP = 1.80; prof = [(0, .12), (.1, .158), (.22, .165), (.42, .182), (.62, .205), (.8, .232), (1, .25)]; wide = [(0, .085), (.12, .118), (.3, .148), (.55, .166), (.8, .186), (1, .192)]
    def strand(n, c, u, end, w, k=1.0, th=.02, ph=0.0, curl=0.0, fade=None, amp=1.0, N=13):
        end += up; L = TOP - end; pts = []
        for i in range(N):
            t = i / (N - 1); d = t * L / .86; a = u * 1.28; q = max(0, min(1, (t - .12) * 1.6)) ** 1.2 * amp * wave; curl_ = curl * curls; f = d * 2 * math.pi * 1.72 + .55 * u + ph  # (all strands follow the same wave, a little later towards one side)
            z = ease(d, wide) * wide_ * math.sin(a) * k * (1 - hold * math.exp(-((d - .3) / .16) ** 2)) + .05 * q * math.sin(f); x = -(ease(d, prof) * (.3 + .7 * math.cos(a)) * k + .028 * q * math.cos(f + .8)); b = max(0, t - .8) / .2
            z += curl_ * .075 * b ** 1.6; x -= .035 * abs(curl_) * b * b
            pts.append([x, TOP - 1.8 - L * t + .05 * abs(curl_) * b ** 2.4, z, (w * (.72 + .5 * math.sin(math.pi * min(1, .12 + t * .92))) * (1 if t < .72 else 1 - ((t - .72) / .28) ** 1.6 * .95)) if i < N - 1 else .002, th * (1 - .55 * t) if i < N - 1 else .002])
        return lock(n, c, pts, out=[.05, None, 0], smooth=2, detail=6, facet=False, **({'fade': tip[0], 'fadeAt': [tip[1], tip[2]], 'fadeGlow': tip[3]} if tip else {'fade': fade, 'fadeAt': [.25, .95]} if fade else {}))
    U = [strand(f'under{i}', H4, u, 1.02 - .05 * math.cos(u * 1.5) + .02 * (i % 2), .1, .9, .02, .25, 0, H3) for i, u in enumerate((-.98, -.66, -.33, 0, .33, .66, .98))]
    # (position across the back, lower end, curl of the end, width, colour, shift of the wave: neighbours move together, in tresses)
    main = [(-1.08, 1.06, .7, .062, H3, 0), (-.9, .97, .95, .07, H1, .1), (-.7, .995, -.35, .054, MID, .2), (-.52, .925, .7, .074, H1, .75), (-.3, .96, -.5, .06, H2, .85), (-.12, .9, .5, .07, H1, .95), (.06, .945, -.65, .056, MID, .15), (.24, .905, .45, .074, H1, .25), (.45, .965, .75, .058, H2, .3), (.62, .92, -.7, .068, H1, .9), (.84, .985, .5, .06, MID, 1.0), (1.05, 1.04, -.8, .062, H3, 1.1)]
    O = [strand(f'over{i}', c, u, e, w, 1.0 + .02 * (i % 2), .026, ph, cu, mix(c, H2, .6)) for i, (u, e, cu, w, c, ph) in enumerate(main)]
    fine = [(-1.0, 1.02, 1.1, .3), (-.6, .99, .8, 1.1), (-.4, 1.03, -.7, .4), (-.03, .97, .9, 1.3), (.33, 1.0, -.9, .6), (.55, .99, .9, .2), (.93, 1.03, 1.0, .7)]
    X = [strand(f'fine{i}', H2 if i % 2 else MID, u, e, .026, 1.07, .013, ph, cu * .6, None, 1.2) for i, (u, e, cu, ph) in enumerate(fine)]
    g = lambda n, K, sw: group(n, (0, TOP, 0), K, anim='sway', sway=sw, hangMax=62)
    return [g('hairUnder', U, .24), g('hairL', O[:3] + X[:2], .33), g('hairM', O[3:9] + X[2:5], .29), g('hairR', O[9:] + X[5:], .33)]
def soft_locks(hd, c, c2, names=('bang', 'tip', 'strand', 'sweep', 'hairSide')):
    """v66: the locks round the face smooth and shaded towards their ends, as the Nun has them, instead of cut like stone."""
    for q in hd:
        if q.get('children'): soft_locks(q['children'], c, c2, names)
        if q.get('shape') == 'lock' and q['name'].startswith(names): q['facet'] = False; q['smooth'] = 2; q['detail'] = 7; q.setdefault('fade', c2 if q['color'] != c2 else c)
        elif q['name'] in ('crown', 'fringeShade', 'nape', 'crownBack'): q['facet'] = False
    return hd
def long_hair(cols, dark, top=1.71, ends=(1.04, 1.02, .98, 1.02, .955, .975, 1.01, .97, 1.02, 1.05), curl=.3, k0=1, w=.078, low=1.05, fade=None, name='', wavy=1.0):
    """Long wavy hair down the back: an inner layer and ten locks over it, in four swaying groups."""
    def one(n, c, a, end, k, w, wave, th=.034):
        a = math.radians(a); pts = []
        for i in range(9):
            t = i / 8; g = t ** .8; b = a + math.sin(i * 1.75 + wave) * curl * g; bk = ease(t, [(0, .15), (.25, .175), (.55, .225), (.82, .285), (1, .27)]) * k; sd = ease(t, [(0, .14), (.35, .17), (.7, .185), (1, .16)]) * k; q = math.sin(i * 1.75 + wave * 1.7) * .05 * g * wavy; ww = w * (.85 + .3 * math.sin(math.pi * min(1, t * 1.2)))
            pts.append([-.015 - (bk + q) * max(.12, math.cos(b)), (end - top) * t, sd * math.sin(b) * (1.03 + .16 * wavy * g * math.sin(i * 1.75 + wave * 1.3)), ww if i < 8 else .003, th * (1 - .35 * t) if i < 8 else .003])
        x0, z0 = pts[0][0], pts[0][2]; return lock(n, c, [[q[0] - x0, q[1], q[2] - z0, *q[3:]] for q in pts], (x0, 0, z0), out=[-x0, None, -z0], smooth=2, detail=4 if n[0] == 'u' else 6, **(fade or {}))
    under = [one(f'under{i}', dark, a, low + abs(a) * .001, .88 * k0, w * 1.4, i * 1.3) for i, a in enumerate((-66, -42, -20, 0, 20, 42, 66))]
    over = [one(f'over{i}', cols[i % 2], a, ends[i] + abs(a) * .0008, k0, w, i * 2.1) for i, a in enumerate((-86, -66, -46, -27, -9, 9, 27, 46, 66, 86))]
    return [group('hairUnder', (0, top, 0), under, anim='sway', sway=.25), group('hairL', (0, top, 0), over[:3], anim='sway', sway=.36), group('hairM', (0, top, 0), over[3:7], anim='sway', sway=.3), group('hairR', (0, top, 0), over[7:], anim='sway', sway=.36)]
def parted_hair(c, c2, dark, updo=False):
    """Crown, nape and a fringe parted in the middle (inside the head group). updo: the hair is drawn up from the neck."""
    H = [loft('crown', c, [[.1, .13, .137, -.002, 0, .16], [.14, .126, .131, -.003, 0, .157], [.17, .109, .114, -.006, 0, .14], [.195, .08, .084, -.01, 0, .108], [.212, .046, .05, -.014, 0, .066], [.217, .005, .005, -.016, 0, .006]], detail=14, facet=True, smooth=1), loft('fringeShade', c, [[.092, .1075, .11], [.106, .126, .132]], detail=10, smooth=1, arc=[-80, 80], glow=.45),
         loft('nape', dark, ([[-.105, .03, .05, -.025, 0, .05], [-.06, .07, .092, -.012, 0, .108]] if updo else [[-.115, .04, .092, -.02, 0, .12], [-.05, .08, .116, -.01, 0, .147]]) + [[.02, .11, .13, -.002, 0, .158], [.118, .127, .135, -.002, 0, .16]], detail=14, facet=True, smooth=1, arc=[80, 280] if updo else [72, 288]), *([] if updo else [loft('crownBack', c, [[-.02, .11, .128, 0, 0, .163], [.05, .122, .137, -.002, 0, .171], [.115, .13, .138, -.002, 0, .168], [.165, .11, .118, -.006, 0, .15]], detail=9, facet=True, smooth=1, arc=[92, 268])])]
    for o, s in ((-1, 'L'), (1, 'R')):
        L = lambda n, col, pts: lock(n + s, col, [[q[0], q[1], o * q[2], *q[3:]] for q in pts], out=(0, 0, 0))
        H += [L('bangA', c2, [[.05, .215, .006, .05, .03], [.1, .193, .028, .07, .04], [.134, .148, .056, .078, .042], [.13, .085, .092, .07, .038], [.1, .034, .124, .054, .032], [.08, -.006, .142, .034, .022], [.068, -.03, .162, .004, .004]]),
              L('bangIn', c, [[.112, .176, .01, .036, .026], [.137, .137, .032, .046, .028], [.136, .092, .054, .044, .026], [.12, .05, .078, .032, .02], [.104, .02, .088, .003, .003]]), L('tip', c2, [[.124, .17, .006, .026, .02], [.144, .138, .014, .034, .022], [.145, .11, .024, .024, .016], [.138, .08, .03, .003, .003]]),
              L('bangB', c, [[.015, .218, .008, .06, .03], [.052, .2, .07, .08, .04], [.066, .15, .114, .08, .04], [.068, .085, .14, .066, .034], [.064, .02, .148, .05, .028], [.062, -.04, .138, .038, .02], [.072, -.085, .132, .024, .014], [.066, -.125, .14, .003, .003]])]
    return H
def pump(n, o, skin, shoe, inner, heel, sole='#1c1518'):
    """A court shoe with a slim high heel and the foot in it (inside the ankle group, foot turned out by the leg's lean)."""
    return [part(n + 'Foot', 'tube', skin, points=[[-.002, .05, 0, .029], [.002, -.01, 0, .0305], [.02, -.07, 0, .0315], [.047, -.125, 0, .029], [.076, -.178, 0, .023]], radius=.03, detail=12, glow=.25),
            lock(n + 'Shoe', shoe, [[-.05, -.016, 0, .012, .012], [-.053, -.042, 0, .05, .024], [-.042, -.077, 0, .062, .036], [-.017, -.111, 0, .064, .033], [.009, -.151, 0, .066, .035], [.035, -.197, 0, .076, .044], [.071, -.2175, 0, .086, .041], [.108, -.2235, 0, .072, .031], [.138, -.229, 0, .042, .02], [.168, -.2335, 0, .004, .004]], side=[0, 0, 1], detail=12),
            cord(n + 'Heel', heel, [[-.043, -.088, 0, .021], [-.0515, -.124, 0, .0145], [-.0505, -.175, 0, .008], [-.046, -.232, 0, .0056]], .008, detail=8), cord(n + 'HeelTip', sole, [[-.0465, -.226, 0], [-.046, -.234, 0]], .0062, detail=6)]

# ---- v32.1: healthy figures for the women. The old and the new surface of the upper body are compared, and all that lies on it moves along.
FULL_F = [[1.04, 0], [1.1, .003], [1.18, .005], [1.235, .008], [1.285, .012], [1.335, .014], [1.39, .013], [1.435, .013], [1.47, .01], [1.5, .003], [1.522, 0]]
FULL_B = [[.92, 0], [1.0, .009], [1.09, .009], [1.18, .003], [1.235, .002], [1.285, .007], [1.335, .013], [1.39, .018], [1.435, .018], [1.47, .012], [1.5, .003], [1.522, 0]]
def _lerp(rows, y):
    if y <= rows[0][0]: return rows[0][1]
    for a, b in zip(rows, rows[1:]):
        if y <= b[0]: return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0])
    return rows[-1][1]
def _egg_front(c, r, y, z, tilt=0):
    """The foremost x of an egg (tilted about z) at height y, side z; None outside it."""
    q, w = math.cos(math.radians(tilt)), math.sin(math.radians(tilt)); y -= c[1]; k = 1 - ((abs(z) - c[2]) / r[2]) ** 2
    a = (q / r[0]) ** 2 + (w / r[1]) ** 2; b = 2 * y * q * w * (1 / r[0] ** 2 - 1 / r[1] ** 2); e = (y * w / r[0]) ** 2 + (y * q / r[1]) ** 2 - k; d = b * b - 4 * a * e
    return None if d < 0 else c[0] + (-b + math.sqrt(d)) / (2 * a)
def _rot(v):
    """Rx*Ry*Rz, as in the game."""
    (a, b, c), (d, e, f) = [[g(math.radians(x)) for x in v] for g in (math.cos, math.sin)]
    return [[b * c, -b * f, e], [a * f + d * e * c, a * c - d * e * f, -d * b], [d * f - a * e * c, d * c + a * e * f, a * b]]
def fuller(P, body, cup, skin, amount=1.0, dy=0.0, under=()):
    """Deeper ribs, shoulder blades and hips, and a fuller chest. body: the torso's rings; cup: (centre, radii) of the right cup as built; under: names of bands that run under the cups."""
    B = Rings([[*r, 0, 0, r[1]] if len(r) == 3 else r for r in body]); c0, r0 = cup; m = amount
    c1 = [c0[0] + .017 * m, c0[1] + .005 * m, c0[2] + .003 * m]; r1 = [r0[0] + .0125 * m, r0[1] + .011 * m, r0[2] + .0055 * m]
    ct, rt, tilt = [c0[0] - .013 + .006 * m, c0[1] + .044, c0[2] + .001], [.039 + .005 * m, .068, .05 + .003 * m], 34
    F = lambda y: _lerp(FULL_F, y - dy); K = lambda y: _lerp(FULL_B, y - dy)
    def front(y, z, new, cups=True):
        q = B.at(y); e = math.sqrt(max(0, 1 - (z / q[2]) ** 2)); inside = B.rows[0][0] <= y <= B.rows[-1][0]
        X = [q[3] + (q[1] + (F(y) if new else 0)) * e]
        if new: X += [_egg_front(c1, r1, y, z), _egg_front(ct, rt, y, z, tilt)]
        else: X.append(_egg_front(c0, r0, y, z))
        return max(x for x in X if x is not None) if inside and cups else X[0]
    def push(p, cups=True):
        """How far the surface under this point moves: [forward or back, up]."""
        x, y, z = p; q = B.at(y)
        if x < 0: return [-K(y) * min(1, -x / (.6 * q[5])), 0]
        a = front(y, z, False, cups); near = max(0, min(1, x / max(.02, .8 * a))); up = near * m * max(0, 1 - abs(z / .12) ** 4) * _lerp([[c0[1], 0], [c0[1] + .045, .0145], [c0[1] + .075, .0085], [c0[1] + .125, 0]], y) if cups else 0
        return [(front(y + up, z, True, cups) - a) * near, up] # a neckline sits a little higher on a fuller chest
    def on_cup(p, o): return [c1[i] * s + (p[i] - c0[i] * s) * r1[i] / r0[i] for i, s in ((0, 1), (1, 1), (2, o))]
    def walk(parts, M, t, rigid):
        for p in parts:
            n = p['name']; pos = p.get('pos', [0, 0, 0]); w = [t[i] + sum(M[i][j] * pos[j] for j in range(3)) for i in range(3)]
            if n in ('armL', 'armR', 'legL', 'legR'): continue
            turned = any(p.get('rot', [0])) and n != 'head'; world = lambda v: [w[i] + sum(M2[i][j] * v[j] for j in range(3)) for i in range(3)]
            r = _rot(p.get('rot', [0, 0, 0])); M2 = [[sum(M[i][k] * r[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
            if n.startswith('cup') and M is EYE:
                o = 1 if w[2] > 0 or (p.get('points') and sum(q[2] for q in p['points']) > 0) else -1
                if p.get('points'): p['points'] = [[*[a - b for a, b in zip(on_cup(world(q[:3]), o), pos)], *q[3:]] for q in p['points']]
                else: p['pos'] = on_cup(w, o)
                if p.get('radii'): p['radii'] = [a * b / c for a, b, c in zip(p['radii'], r1, r0)]
                continue
            if p.get('shape') == 'loft' and M is EYE and not turned and abs(w[2]) < .01 and all(len(q) < 5 or abs(q[4]) < .01 for q in p['rings']):
                p['rings'] = [[q[0], q[1] + F(q[0] + w[1]), q[2], q[3] if len(q) > 3 else 0, q[4] if len(q) > 4 else 0, (q[5] if len(q) > 5 else q[1]) + K(q[0] + w[1])] for q in p['rings']]; walk(p.get('children', []), M2, w, turned); continue
            if p.get('shape') == 'patch': continue
            if p.get('rows') and not turned: # (sheets)
                p['rows'] = [[[q[i] + M2[0][i] * d[0] + M2[1][i] * d[1] for i in range(3)] for q in row for d in [push(world(q))]] for row in p['rows']]
            if p.get('points') and not turned:
                out = []
                for q in p['points']: d = push(world(q[:3]), not n.startswith(under or '-')); out.append([*[q[i] + M2[0][i] * d[0] + M2[1][i] * d[1] for i in range(3)], *q[3:]])
                p['points'] = out
            elif (p.get('shape') or turned) and n != 'head':
                d = push(w); p['pos'] = [pos[i] + M[0][i] * d[0] + M[1][i] * d[1] for i in range(3)]
                if turned or p.get('children'): continue
            walk(p.get('children', []), M2, w, turned)
    EYE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; walk(P, EYE, [0, 0, 0], False)
    return P + [egg('chestTop' + s, skin, (ct[0], ct[1], o * ct[2]), rt, 14, glow=.25, rot=[0, 0, tilt]) for s, o in (('L', -1), ('R', 1))]

# ---- v34.1: cloth panels, bells and curls (the Harlequin)
def sheet(n, c, rows, **k): return part(n, 'sheet', c, rows=[[list(q) for q in r] for r in rows], **k)
def wrap(B, n, c, rows, d=.006, cols=5, **k):
    """A panel that lies on the body. rows: (height, from angle, to angle), top to bottom (0 = front, 90 = the right side)."""
    return sheet(n, c, [[B.on(y, a0 + (a1 - a0) * i / (cols - 1), d) for i in range(cols)] for y, a0, a1 in rows], **k)
def bell(n, pos, r=.02, c='#c79a57', dark='#7d5a2e', **k):
    """A round jingle bell with a loop, a seam and a slit. pos = where it hangs."""
    return group(n, pos, [part(n + 'Loop', 'torus', dark, (0, -.12 * r, 0), radius=.26 * r, tube=.09 * r, detail=8, rot=[0, 90, 0]), egg(n + 'Ball', c, (0, -1.3 * r, 0), (r, r * 1.02, r), 9, facet=True, glow=.12), ring(n + 'Seam', '#e0bb7c', -1.38 * r, r * 1.03, r * 1.03, r * .1, seg=12),
                          egg(n + 'Slit', '#3a2a1a', (r * .72, -1.82 * r, 0), (r * .34, r * .3, r * .12), 6), egg(n + 'Hole', '#3a2a1a', (r * .84, -1.62 * r, 0), (r * .18, r * .18, r * .18), 6)], **k)
def ringlet(n, c, a, b, r, turns, w, th=.02, start=0, **k):
    """A corkscrew curl from a to b, wider in the middle."""
    N = int(turns * 7) + 1; P = []
    for i in range(N):
        t = i / (N - 1); f = start + turns * 2 * math.pi * t; q = r * min(1, .25 + t * 2.4) * (1 - .45 * max(0, t - .6) / .4); P.append([a[0] + (b[0] - a[0]) * t + q * math.cos(f), a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + q * math.sin(f), w * (1 - .6 * max(0, t - .55) / .45) if i < N - 1 else .004, th if i < N - 1 else .003])
    return lock(n, c, P, side=[0, 1, 0], detail=4, smooth=1, **k)

# ---- v34: the head all heroes share, with a painted face (tools/paint_faces.py, art/faces/*.svg)
def painted_head(name, ears=True, wide=1.0, jaw=1.0, sharp=1.0, glow=.74, ear=(0, 0, 0)):
    """The head (shape "head"), its ears and the mouth that opens in screams. The heights of eyes, nose, mouth and chin come from the painted face."""
    from paint_faces import FACES, surface
    f = FACES[name]; skin = f['skin']; chin = f.get('chin', -98.5) / 1000; mouth = f.get('mouth', -65) / 1000; my = mouth - .003
    P = [part('headShape', 'head', skin, size=1.0, chin=chin, eyes=round(.006 + f.get('dy', 0) / 1000, 4), nose=f.get('nose', -34) / 1000, mouth=mouth, wide=wide, jaw=jaw, sharp=sharp, detail=34, smooth=2, glow=glow, texture=f'art/faces/{name}.svg', wrap='face')]
    s = [q for q in anime_face(skin=skin) if q['name'] == 'scream'][0]; s = json.loads(json.dumps(s)); s['pos'] = R([surface(0, my, chin) + .0025, my, 0]); P.append(s)
    if ears:
        for o, k in ((-1, 'L'), (1, 'R')): P += [egg('ear' + k, skin, (-.02 + ear[0], f.get('dy', 0) / 1000 * .6 - .027 + ear[1], o * (.1005 * wide + ear[2])), (.019, .0275, .0125), 10, glow=.6, rot=[o * -8, 0, -14]), egg('earIn' + k, mix(skin, '#b9604c', .35), (-.0165 + ear[0], f.get('dy', 0) / 1000 * .6 - .026 + ear[1], o * (.1095 * wide + ear[2])), (.0105, .018, .005), 8, glow=.6, rot=[o * -8, 0, -14])]
    return P

def closer(H, k=1.0):
    """v34: the fringe frames the face as in the pictures: its lower ends come nearer to the eyes."""
    D = {'bangA': .017, 'bangIn': .01, 'tip': .004, 'bangB': .009, 'bangD': .008, 'bangC': .004}
    for q in H:
        n = q['name']; d = D.get(n[:-1])
        if d is None or not q.get('points'): continue
        P = []
        for p in q['points']:
            t = max(0, min(1, (.12 - p[1]) / .08)); s = 1 if p[2] > 0 else -1; near = .013 * t if n[:-1] in ('bangA', 'bangIn', 'tip') else 0  # (and closer to the forehead: the game looks down on them)
            P.append([p[0] - near, p[1], p[2] - s * d * k * t, *p[3:]])
        q['points'] = R(P)
    return H

# ---- v33: things that swing (js/gl/hang.js)
def hang(P, names, sway, name=None, at=None, **k):
    """Hang parts (one name or several, all beside each other) from the top of the first one: they swing as one strand. k: hangMax, hangUp."""
    names = [names] if isinstance(names, str) else names
    def look(L):
        mine = [p for p in L if p['name'] in names]
        if mine:
            p = mine[0]; k2 = {a: b for a, b in k.items() if b is not None}
            if len(mine) == 1 and not p.get('shape') and not any(p.get('rot', [0])): p.update(anim='sway', sway=sway, **k2); return True
            o = p.get('pos', [0, 0, 0]); q = at or [o[i] + (p['points'][0][i] if p.get('points') else 0) for i in range(3)]
            for m in mine: m['pos'] = R([a - b for a, b in zip(m.get('pos', [0, 0, 0]), q)])
            i = L.index(p); L[:] = [m for m in L if m not in mine]; L.insert(i, group(name or names[0] + 'Hang', q, mine, anim='sway', sway=sway, **k2)); return True
        return any(look(p['children']) for p in L if p.get('children'))
    assert look(P), names

def save(model):
    def tidy(o):
        if isinstance(o, float): return int(o) if o == int(o) else round(o, 4)
        if isinstance(o, (list, tuple)): return [tidy(x) for x in o]
        if isinstance(o, dict): return {k: tidy(v) for k, v in o.items() if not (k == 'children' and not v) and not (k == 'pos' and list(v) == [0, 0, 0])}
        return o
    json.dump(tidy(model), open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'models', model['id'] + '.json'), 'w'), indent=1)

# ---- v37: young men (the Engineer, the hired bard and archer)
M_TORSO = [[.9, .06, .07, 0, 0, .07], [.945, .09, .125, 0, 0, .1], [1.01, .1, .144, 0, 0, .115], [1.08, .093, .127, 0, 0, .1], [1.15, .087, .115, 0, 0, .088], [1.22, .089, .12, 0, 0, .088], [1.3, .095, .132, 0, 0, .092], [1.385, .093, .143, 0, 0, .092], [1.44, .078, .142, -.003, 0, .084], [1.475, .055, .108, -.006, 0, .066], [1.505, .042, .058, -.006, 0, .048]]
M_ARM = [[.03, .01, .01, 0, -.01], [.0, .034, .033], [-.08, .035, .034], [-.16, .033, .032], [-.26, .031, .031]]
M_FORE = [[-.26, .031, .031], [-.315, .033, .032], [-.39, .029, .028], [-.49, .0215, .0205]]
def man_neck(skin): return [loft('neck', skin, [[1.48, .036, .042, -.006], [1.53, .031, .033, -.004], [1.61, .032, .033, .004]], detail=14, glow=.25)]
def spiky_hair(c, c2, dark, bangs=None, top=True, seed=0, back=1.0):
    """Short tousled hair in the head group: a cap, a fringe that falls forward from the crown, tufts in front of the ears and rows of spikes round the back. top False: only what shows under a hat."""
    H = [loft('hairNape', dark, [[-.085, .04, .07, -.03, 0, .085], [-.04, .08, .104, -.012, 0, .132], [.03, .11, .126, -.004, 0, .148], [.12, .126, .133, -.003, 0, .154]], detail=12, facet=True, smooth=1, arc=[84, 276])]
    cap = [[.085, .122, .132, -.002, 0, .154], [.13, .124, .131, -.003, 0, .152], [.17, .104, .112, -.006, 0, .134], [.198, .072, .078, -.01, 0, .098], [.212, .03, .034, -.012, 0, .04], [.215, .004, .004, -.012, 0, .005]]
    H.append(loft('hairCap', dark, cap if top else cap[:3], detail=14, facet=True, smooth=1))
    X = lambda z: .134 * math.sqrt(max(.05, 1 - (z / .142) ** 2))
    if top: # clumps from the crown over the brow: the middle ones to the eyes, gaps between them
        for i, (z0, z1, zt, w, y) in enumerate(bangs or ((-.034, -.1, -.142, .066, -.012), (-.024, -.066, -.1, .072, .026), (-.012, -.03, -.044, .07, .008), (.004, .002, .02, .07, -.012), (.014, .038, .03, .07, .032), (.024, .07, .09, .072, .014), (.034, .102, .146, .064, -.014))):
            H.append(lock(f'bang{i}', c2 if i % 2 else c, [[-.03, .212, z0 * .6, .03, .02], [.05, .213, z0 * 1.6, w * .8, .034], [X(z1) * .8 + .016, .17, z1 * .8, w * 1.12, .04], [X(z1) + .02, .108, z1, w * .95, .036], [X(zt) + .02, .05 + y * .4, z1 * .45 + zt * .55, w * .5, .026], [X(zt) + .012, y, zt, .003, .003]], out=[0, 0, 0], smooth=1, detail=6))
    else:
        for i, (z, w, y, dz) in enumerate(bangs or ((-.112, .05, -.045, .008), (-.078, .054, .008, .016), (-.038, .056, -.02, .02), (.002, .058, .012, .01), (.04, .056, -.022, -.008), (.076, .054, .004, -.014), (.11, .05, -.05, -.004))):
            H.append(lock(f'bang{i}', c2 if i % 2 else c, [[X(z) - .01, .13, z * .97, w * .7, .02], [X(z) + .01, .085, z, w * 1.05, .028], [X(z) + .009, .045, z + dz * .5, w * .8, .024], [X(z + dz), y, z + dz, .003, .003]], out=[0, None, 0], smooth=1, detail=6))
    for o, s in ((-1, 'L'), (1, 'R')): # in front of the ear, and one that flies out over it
        for i, (x, y0, y1, ox, w) in enumerate(((.05, .09, -.05, .0, .042), (.006, .1, .0, .062, .062), (-.056, .09, -.006, .068, .064))):
            H.append(lock(f'tuft{i}{s}', (c2, c)[i % 2], [[x, y0 + .035, o * .118, w * .7, .02], [x - .002, y0 * .62, o * .146, w, .03], [x - .008, (y0 + y1 * 2) / 3 + .008, o * (.15 + ox * .3), w * .72, .024], [x - .022, y1, o * (.138 + ox), .003, .003]], out=[0, None, 0], smooth=1, detail=6))
    def spike(n, col, a, y0, r0, y1, r1, y2, r2, w, th=.04):
        a = math.radians(a); q = lambda y, r, k=0: [-.012 + r * math.cos(a + k), y, r * .93 * math.sin(a + k)]
        return lock(n, col, [[*q(y0, r0), w * .7, th * .7], [*q(y1, r1), w, th], [*q(y1 * .45 + y2 * .55, r1 * .5 + r2 * .5 + .004), w * .72, th * .8], [*q(y2, r2, .06), .003, .003]], out=[.012, 0, 0], smooth=1, detail=6)
    rows = [(5, 128, .0, .122, -.045, .134, -.092, .138, .058), (6, 112, .075, .132, .015, .152, -.036, .184, .084), (7, 92, .14, .122, .09, .161, .036, .216, .094)] + ([(8, 62, .19, .085, .155, .14, .105, .2, .104), (5, 100, .208, .03, .2, .1, .172, .17, .092)] if top else [])
    for r, (cnt, a0, y0, r0, y1, r1, y2, r2, w) in enumerate(rows):
        for i in range(cnt):
            a = a0 + (360 - 2 * a0) * i / (cnt - 1); j = math.sin(i * 2.3 + r * 1.7 + seed)
            H.append(spike(f'spike{r}_{i}', (c, c2)[(i + r) % 2], a, y0, r0, y1, r1, y2 + .02 * j, r2 * back + .012 * j, w))
    if top:
        for i, (a, h, l) in enumerate(((30, .035, .075), (190, .05, .07), (110, .03, .08), (290, .036, .08))): # a tuft that stands up on the crown
            a = math.radians(a + seed * 20); d = [math.cos(a), math.sin(a)]; H.append(lock(f'crownTuft{i}', (c2, c)[i % 2], [[-.02 + d[0] * .012, .196, d[1] * .012, .04, .026], [-.02 + d[0] * l * .5, .212 + h * .6, d[1] * l * .5, .042, .024], [-.02 + d[0] * l, .204 + h, d[1] * l, .003, .003]], out=[0, None, 0], smooth=1, detail=6))
    return H
def sash_belt(B, n, c, y, tilt, lean, d, h, trim=None, th=.013):
    """A belt or sash all round the body: tilt = higher on the right, lean = higher in front."""
    pt = []
    for i in range(25): a = 2 * math.pi * i / 24; yy = y + tilt * math.sin(a) + lean * math.cos(a); pt.append([*B.on(yy, math.degrees(a), d), h, th])
    m = lambda k: [[p[0] * 1.03, p[1] + k * h / 2, p[2] * 1.03] for p in pt]
    return [lock(n, c, pt, side=[0, 1, 0], detail=6, smooth=1)] + ([cord(n + 'Hi', trim, m(1), .003, detail=4, smooth=1), cord(n + 'Lo', trim, m(-1), .003, detail=4, smooth=1)] if trim else [])
def pouch(n, pos, size, rot, c, c2, metal, **k):
    """A leather pouch with a flap and a buckle; it faces +X before it is turned."""
    w, h, d = size
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': [part(n + 'Bag', 'box', c, (0, 0, 0), size=[d, h, w]), part(n + 'Base', 'box', c2, (.002, -h * .42, 0), size=[d * 1.08, h * .18, w * 1.05]),
        part(n + 'Flap', 'box', c2, (.003, h * .32, 0), size=[d * 1.14, h * .42, w * 1.07]), part(n + 'FlapTip', 'box', c2, (d * .53, h * .06, 0), size=[d * .12, h * .24, w * .5]), part(n + 'Clasp', 'box', metal, (d * .62, h * .06, 0), size=[.008, h * .22, w * .22]), *k.get('extra', [])]}
def buckle(n, pos, w, h, metal, rot=(0, 0, 0), t=.0065):
    """A square buckle, facing +X."""
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': [group(n + 'Frame', (0, 0, 0), [part(f'{n}Bar{i}', 'box', metal, p, size=s) for i, (p, s) in enumerate((((0, h / 2, 0), [t * 1.6, t * 1.7, w + t]), ((0, -h / 2, 0), [t * 1.6, t * 1.7, w + t]), ((0, 0, w / 2), [t * 1.6, h, t * 1.7]), ((0, 0, -w / 2), [t * 1.6, h, t * 1.7])))]), part(n + 'Pin', 'box', metal, (t * .6, 0, w * .12), size=[t, t * 1.1, w * .7])]}
def high_collar(n, c, inner, rim, y0, y1, r0, r1, gap=34, cx=-.012, lean=.03, wing=0):
    """A stand-up collar open in front, with a lining and an edge. r0, r1: (front, side, back) below and above."""
    A = [[y0, r0[0], r0[1], cx, 0, r0[2]], [(y0 + y1) / 2, (r0[0] + r1[0]) / 2, (r0[1] + r1[1]) / 2, cx, 0, (r0[2] + r1[2]) / 2 - .003], [y1, r1[0], r1[1], cx, 0, r1[2]]]
    pt = lambda q, a, d=0: [q[3] + ((q[1] if math.cos(a) > 0 else q[5]) + d) * math.cos(a), q[0], (q[2] + d) * math.sin(a)]; g = [math.radians(gap + (360 - 2 * gap) * i / 16) for i in range(17)]
    out = [loft(n, c, A, detail=14, smooth=1, facet=True, arc=[gap, 360 - gap]), loft(n + 'In', inner, [[q[0] + .002, q[1] - .006, q[2] - .006, q[3], 0, q[5] - .006] for q in A], detail=14, smooth=1, arc=[gap, 360 - gap]), cord(n + 'Rim', rim, [pt(A[2], a) for a in g], .0055, detail=4, smooth=1)]
    return out + [cord(n + 'End' + s, rim, [pt(q, math.radians(gap * o)) for q in A], .0055, detail=4) for o, s in ((1, 'R'), (-1, 'L'))]
def treble(n, c, at, s=1.0, r=.0065):
    """A treble clef; at(u, v) = the point in space for u to the right and v up."""
    P = [(.004, -.012), (.013, -.002), (.009, .014), (-.008, .016), (-.022, -.002), (-.016, -.028), (.006, -.036), (.03, -.02), (.032, .006), (.014, .034), (-.012, .062), (-.018, .09), (-.004, .124), (.012, .112), (.01, .08), (.002, .02), (.004, -.05), (.004, -.09), (-.01, -.106), (-.022, -.094), (-.016, -.08)]
    return [cord(n, c, [at(u * s, v * s) for u, v in P], r, detail=5, smooth=2)]
