"""Writes the models of the holy crosses (v49):   python3 tools/gen_crosses.py
It replaces edits made to these files in the Model editor. Metres; the origin is the grip, the long beam lies along +Y, the arms along Z, the broad faces look to +X and -X."""
from anime_kit import *
def bx(n, c, p, s, **k): return part(n, 'box', c, p, size=list(s), **k)
def put(id, note, parts, **k): save({'id': id, 'note': note, 'merge': True, 'parts': parts, **k})
def beam(n, a, b, w, d, C, along='Y', line=True):
    """A stone beam from a to b: dark sides, pale faces with a bevel, a fine gold line down the middle."""
    m, L = (a + b) / 2, b - a; at = (0, m, 0) if along == 'Y' else (0, C['y'], m); s = lambda x, l, z: (x, l, z) if along == 'Y' else (x, z, l)
    return [bx(n + 'Side', C['side'], at, s(d, L, w)), bx(n + 'Face', C['face2'], at, s(d + .02, L, w * .8)), bx(n + 'Top', C['face'], at, s(d + .034, L, w * .56)), *([bx(n + 'Line', C['gold'], at, s(d + .038, L * .8, .007))] if line else [])]
def end(n, at, way, w, d, C, k=1.0):
    """A golden bracket at the end of a beam. way: (y, z) outwards."""
    y, z = way; p = lambda q: (0, at[1] + y * q, at[2] + z * q); s = lambda x, l, t: (x, l, t) if y else (x, t, l)
    return [bx(n + 'A', C['gold2'], p(-.055 * k), s(d + .046, .05 * k, w * 1.12)), bx(n + 'B', C['gold'], p(-.012 * k), s(d + .062, .052 * k, w * 1.42)), bx(n + 'C', C['gold2'], p(.026 * k), s(d + .036, .034 * k, w * 1.12)), *[part(n + 'D' + q, 'octa', C['gold'], (0, p(-.012 * k)[1] + (0 if y else o * w * .72), p(-.012 * k)[2] + (o * w * .72 if y else 0)), radius=.034 * k, scale=[1.1, 1, 1]) for o, q in ((-1, 'a'), (1, 'b'))]]
CY = .735 # v54: the crossing sits lower (0.28 of the length from the top) and the arms are longer and broader; only the look: blows and Sanctuary reach as before
def heavy(C, lo=-.44, hi=1.2, y=CY, arm=.5, w=.15, d=.08):
    C = {**C, 'y': y}; # v50: one whole cross: the long beam runs down to a golden end of its own, and is held like a log
    P = [*beam('shaft', lo + .03, hi - .03, w, d, C), *beam('arms', -arm + .03, arm - .03, w, d, C, 'Z', line=False), bx('armLineA', C['gold'], (0, y, -.31), (d + .038, .008, .2)), bx('armLineB', C['gold'], (0, y, .31), (d + .038, .008, .2)),
         *end('top', (0, hi, 0), (1, 0), w, d, C), *end('foot', (0, lo, 0), (-1, 0), w, d, C), *end('left', (0, y, -arm), (0, -1), w, d, C), *end('right', (0, y, arm), (0, 1), w, d, C)]
    for x, q in ((-1, 'A'), (1, 'B')):
        P += [{**cross('mark' + q, (x * (d / 2 + .021), y - .36, 0), 2.3, (0, 0, 0), C['gold'], .5)}, {**cross('markLow' + q, (x * (d / 2 + .021), -.12, 0), 1.9, (0, 0, 0), C['gold'], .5)}, {**cross('markTop' + q, (x * (d / 2 + .021), y + .325, 0), 1.5, (0, 0, 0), C['gold'], .5)}]
    return P
def jewel(C, y, r=.082, d=.074, glow=.35): return [part('jewelSeat', 'octa', C['gold'], (0, y, 0), radius=r * 1.36, scale=[.7, 1, 1]), part('jewel', 'octa', C['gem'], (0, y, 0), radius=r, scale=[1.55, 1, 1], glow=glow)]
def halo(n, c, y, r, t=.014, **k): return part(n, 'torus', c, (0, y, 0), rot=[0, 90, 0], radius=r, tube=t, detail=20, **k)

HOLY = dict(face='#f8f5f1', face2='#ddd6dc', side='#2f2a33', gold='#cba25c', gold2='#97733c', gem='#3f63d8')
P = heavy(HOLY) + jewel(HOLY, CY, .094, .08) + [halo('ring', HOLY['gold2'], CY, .235, .018)]
put('item_holy_cross', 'The heavy holy cross (v49, v50: one whole cross): white stone with dark sides, bound in gold, a blue stone in the middle, as tall as she is.', P)

SUN = dict(face='#f7e3bd', face2='#d99a52', side='#5a1f1c', gold='#e0a03c', gold2='#a5601f', gem='#ff7a22')
P = heavy(SUN) + jewel(SUN, CY, .098, .08, glow=1) + [halo('ring', SUN['gold'], CY, .222, .016)]
for i in range(12): # a sun behind the crossing: long and short rays
    a = math.pi / 12 + i * math.pi / 6; r = .37 if i % 2 else .32; c, s = math.cos(a), math.sin(a); P.append(lock(f'ray{i}', SUN['gold'] if i % 2 else '#ff9a3a', [[0, CY + c * .2, s * .2, .056, .02], [0, CY + c * .26, s * .26, .044, .016], [0, CY + c * r, s * r, .003, .003]], side=[0, -s, c], detail=4, glow=.35))
put('item_sunfire_cross', 'The Sunfire Cross (v49): red and gold, with a small sun behind the crossing. A flame burns there.', P, lamp={'color': '#ffa63d', 'r': 3.2, 'power': .9}, emitters=[{'type': 'fire', 'offset': [0, .8, 0], 'rate': 7, 'spread': .16, 'rise': 1.1, 'life': .5, 'size': .15, 'color': '#ffb347'}])

BUL = dict(face='#dfe7f0', face2='#9fb0c4', side='#26364c', gold='#c9b27a', gold2='#6f7f96', gem='#39c7b2')
P = heavy(BUL, hi=1.16, y=.705, arm=.485, w=.155, d=.086)
for x, q in ((-1, 'A'), (1, 'B')): # a shield on each face
    X = lambda e: x * (.066 + e); O = [(.225, 0), (.2, .135), (.1, .185), (-.055, .17), (-.19, .096), (-.3, 0)]
    for n, c, k, e in (('Rim', BUL['gold'], 1.0, 0), ('Plate', '#3d5877', .86, .008), ('Field', '#e8eef5', .6, .015)): P.append(sheet('shield' + n + q, c, [[[X(e), .705 + y * k, -z * k], [X(e + .02 * (1 if z else .4)), .705 + y * k, 0], [X(e), .705 + y * k, z * k]] for y, z in O]))
P += [part('jewel', 'octa', BUL['gem'], (0, .725, 0), radius=.064, scale=[2.05, 1.2, .9], glow=.4)]
put('item_bulwark_cross', 'The Bulwark Cross (v49): steel and white, with a shield on both sides of the crossing.', P)

C = {**HOLY, 'y': .34}; w, d = .044, .026
P = [*beam('shaft', -.13, .5, w, d, C), *beam('arms', -.13, .13, w, d, C, 'Z', line=False), *end('top', (0, .51, 0), (1, 0), w, d, C, .55), *end('foot', (0, -.15, 0), (-1, 0), w, d, C, .55), *end('left', (0, .34, -.145), (0, -1), w, d, C, .55), *end('right', (0, .34, .145), (0, 1), w, d, C, .55), *jewel(HOLY, .34, .034), halo('ring', HOLY['gold2'], .34, .085, .007)]
P.append(group('beads', (0, -.14, .03), [egg(f'bead{i}', '#7c3340' if i % 4 else HOLY['gold'], (.012 * math.sin(i), -.022 * i - .01, .004 * i), (.0105,) * 3, 6) for i in range(8)] + [cross('beadCross', (0, -.205, .03), 1.25, (0, 0, 0), HOLY['gold'], .4)], anim='sway', sway=.5, hangMax=60))
put('item_hand_cross', "The Pilgrim's Cross (v49): a small cross for one hand, with a string of beads.", P)

# v51: the small see-through crosses that circle a Sanctuary. The origin is the crossing.
a = lambda q, L, up, w: lock(q, '#ffe6a0', [[0, 0, 0, w * .7, w * .6], [0, up[0] * L * .72, up[1] * L * .72, w * .8, w * .6], [0, up[0] * L * .84, up[1] * L * .84, w * 1.7, w * .6], [0, up[0] * L, up[1] * L, .004, .006]], side=[0, 1, 0] if up[1] else [0, 0, 1], detail=4, smooth=1, glow=.5)
put('holy_ward', 'A small cross of light (v51): two of them circle the edge of a Sanctuary.', [a('Up', .33, (1, 0), .13), a('Down', .58, (-1, 0), .13), a('Left', .29, (0, -1), .13), a('Right', .29, (0, 1), .13), part('Heart', 'octa', '#fffbe8', (0, 0, 0), radius=.11, scale=[.75, 1, 1], glow=.8)])
