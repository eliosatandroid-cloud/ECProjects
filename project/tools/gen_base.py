"""v58, refitted to the concept picture: writes data/models/base_male.json and base_female.json, two plain bodies to work on in the Model editor:   python3 tools/gen_base.py
CAREFUL: it replaces what was changed there. They are not a part of the game ("editorOnly"). Grown-up bodies with the proportions of the heroes, widths and depths measured
on the picture. The hair is one part ("hair") of its own: hide it in the editor to work on the head. +X forward, +Z the right side, +Y up."""
from anime_kit import *
from base_body import T, L, A, F, W, LW, AW, FW, CUP, BW, ring_at, over, torso_skin, hip_skin
CLOTH, CLOTH2, TRIM = '#d9d2cc', '#bfb6b0', '#6d5f5b'; H1, H2, H3 = '#5f4641', '#74574f', '#4a3532'
NOTE = "A plain body for the Model editor (made by tools/gen_base.py): hide 'hair', change the head (part headShape: the sliders, or 'Shape it row by row'), the neck, the body, and send the file back. +X is forward, +Z is the character's right, +Y is up."
def body(id_, P, knee): save({'id': id_, 'note': NOTE, 'editorOnly': True, 'merge': True, 'rig': {'knee': knee, 'elbow': .262}, 'parts': P})
skin = lambda n, c, rings, d=24, **k: loft(n, c, rings, detail=d, glow=.25, **k)
soft = lambda n, c, pts, r=.0024, **k: cord(n, c, pts, r, detail=4, smooth=2, glow=.25, **k)
# ------------------------------------------------------------------ hands and feet
def hand2(n, sd, y, SK, k=1.0):
    """A relaxed hand: the fingers bend a little towards the body. y: the middle of the palm."""
    o = 1 if sd == 'R' else -1; K = [lock(n + 'Palm', SK, [[.0, y + .052 * k, 0, .047 * k, .044 * k], [.001, y + .026 * k, 0, .054 * k, .043 * k], [.004, y - .008 * k, -o * .002, .066 * k, .04 * k], [.004, y - .036 * k, -o * .006, .062 * k, .031 * k]], side=[1, 0, 0], smooth=2, detail=10, facet=False, glow=.25)]
    for i, (x, L) in enumerate(((.0245, .92), (.0085, 1.05), (-.0075, 1), (-.0225, .8))):
        P_ = [(x, -.026, -.005, .0088), (x * 1.04, -.05, -.0075, .0086), (x * 1.03, -.05 - .022 * L, -.013, .008), (x, -.05 - .04 * L, -.021, .0072), (x * .97, -.05 - .053 * L, -.0285, .0056)]
        K.append(cord(f'{n}Finger{i}', SK, [[a * k, y + b * k, o * c * k, r * k] for a, b, c, r in P_], .008, detail=8, smooth=2, glow=.25))
    K.append(cord(n + 'Thumb', SK, [[a * k, y + b * k, o * c * k, r * k] for a, b, c, r in ((.018, .026, -.004, .0125), (.031, .006, -.0105, .0118), (.0385, -.016, -.0165, .0098), (.0405, -.034, -.0205, .0072))], .01, detail=8, smooth=2, glow=.25))
    return K + [group('grip' + sd, (0, y - .02, 0), [], anim='mainHand' if sd == 'R' else 'offHand', socket='mainHand' if sd == 'R' else 'offHand')]
def foot(n, o, SK, LINE, k=1.0):
    """A bare foot, flat on the ground, .1 below the ankle: heel, arch, ball and five toes. k: its size."""
    q = lambda P_: [[v * k for v in p] for p in P_]
    toes = [((.146, -.0835, -.031), (.03, .0145, .0148)), ((.151, -.0862, -.0085), (.0245, .012, .0102)), ((.144, -.0868, .0095), (.0228, .0112, .0095)), ((.133, -.0874, .0265), (.021, .0105, .0092)), ((.117, -.0878, .042), (.0195, .01, .0092))]
    return [lock(n + 'Foot', SK, q([[-.068, -.068, 0, .036, .05], [-.05, -.058, 0, .06, .078], [-.018, -.05, 0, .067, .094], [.03, -.0555, o * .002, .072, .082], [.075, -.068, o * .003, .087, .058], [.112, -.078, o * .003, .096, .04], [.135, -.084, o * .004, .084, .028]]), side=[0, 0, 1], smooth=2, detail=14, facet=False, glow=.25),
            skin(n + 'Ankle', SK, [[y * k, a * k, b * k, x * k, 0, c * k] for y, a, b, x, c in ((-.075, .058, .036, .006, .05), (-.04, .045, .035, .0, .044), (-.005, .036, .034, -.008, .0395), (.02, .031, .031, -.012, .036), (.045, .02, .02, -.014, .022))], 16),
            *[egg(f'{n}Toe{i}', SK, [p[0] * k, p[1] * k, o * p[2] * k], [v * k for v in r], 10, glow=.25) for i, (p, r) in enumerate(toes)],
            *[egg(f'{n}Bone{s}', SK, (-.012 * k, y * k, o * z * k), (.014 * k, .016 * k, .008 * k), 10, glow=.25) for s, z, y in (('In', -.0335, .006), ('Out', .0335, -.004))]]
def leg(sd, SK, LINE, rows, hip, side, lean, knee, end, size, clothes, turn=9):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd; G = Rings(sided(rows, o)); q = G.at(knee)
    ch = [soft(n + 'KneeLine', mix(SK, LINE, .55), [G.on(knee - .035 + abs(a) * .0004, a * o, .0002) for a in (-30, -12, 12, 30)], .002), soft(n + 'KneeBack', mix(SK, LINE, .55), [G.on(knee - .004, 180 + a, -.0006) for a in (-26, 0, 26)], .002),
          *clothes(n, G, o), group(n + 'FootPart', (G.at(end)[3], end, G.at(end)[4]), foot(n, o, SK, LINE, size), rot=[o * lean, -o * turn, 0])]
    return part(n, 'loft', SK, (0, hip, o * side), anim=n, rot=[-o * lean, 0, 0], detail=22, glow=.25, rings=G.rows[::-1], children=ch)
def arm(sd, SK, LINE, up, fore, y, side, palm, out, size):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd; U = Rings([[*r, 0, 0, r[1]] if len(r) == 3 else [*r, r[1]] for r in up])
    return part(n, 'loft', SK, (-.01, y, o * side), anim=n, rot=[-o * out, 0, 0], detail=18, glow=.25, rings=sided(up, o), children=[skin(n + 'Fore', SK, fore, 18), *hand2(n, sd, palm, SK, size)])
def head(face, y, hair): return group('head', (-.013, y, 0), painted_head(face) + hair, rot=[0, 0, 8], anim='head')
# ------------------------------------------------------------------ the man
SK, LN = '#fadac6', '#e8c1ad'
B = Rings(T)

def shorts(n, G, o):
    r = lambda y, d, w=0: [y, *[v + d for v in G.at(y)[1:3]], G.at(y)[3], G.at(y)[4], G.at(y)[5] + d]
    hem = r(-.118, .0205)
    return [loft(n + 'Short', CLOTH, [hem, r(-.07, .0165), r(-.03, .0115), r(.0, .0085), r(.03, .0075), r(.055, .006), r(.073, .004)], detail=22, smooth=2), loft(n + 'ShortIn', CLOTH2, [r(-.117, .0175), r(-.05, .003)], detail=18), ring(n + 'Hem', TRIM, *[hem[0], hem[1], hem[2]], .0032, cx=hem[3], cz=hem[4], back=hem[5], seg=20),
            *[cord(f'{n}Fold{i}', CLOTH2, [[*G.on(y, a * o, d)] for y, a, d in Q], .0028, detail=4, smooth=2) for i, Q in enumerate((((-.05, 88, .0145), (-.085, 88, .0185), (-.117, 88, .021)),))]]
def hips(n, c, body_, rows, hip, side, lean, ys, d, blend=.012, low=None):
    """Cloth round the pelvis and the tops of both thighs in one piece, from ys[0] down to ys[-1]."""
    G = Rings(rows); ln = math.radians(lean); K = []
    for y in ys:
        q = body_.at(max(y, body_.rows[0][0])); g = G.at((y - hip) / math.cos(ln)); zc = side + (hip - y) * math.tan(ln) + g[4]; row = []
        for i in range(73):
            a = 2 * math.pi * i / 72; co, si = math.cos(a), math.sin(a); far = [1 / math.sqrt((co / (q[1] if co > 0 else q[5])) ** 2 + (si / q[2]) ** 2)]
            for o in (-1, 1):
                rx = g[1] if co > 0 else g[5]; A2 = (co / rx) ** 2 + (si / g[2]) ** 2; B2 = -2 * si * o * zc / g[2] ** 2; C2 = (zc / g[2]) ** 2 - 1; D = B2 * B2 - 4 * A2 * C2
                if D > 0 and -B2 + math.sqrt(D) > 0: far.append((-B2 + math.sqrt(D)) / (2 * A2))
            m = max(far); e = sum(math.exp((v - m) / blend) for v in far); w = m + blend * math.log(e) * .5 + d; row.append([q[3] + w * co, y, w * si])
        K.append(row)
    return group(n, (0, 0, 0), [sheet(n + 'Cloth', c, K), cord(n + 'Seam', CLOTH2, K[-1][::2] + [K[-1][0]], .0016, detail=4, smooth=1)])
lay = lambda R_, d, Q: [R_.on(y, a, d) for y, a in Q]
def gusset(R_, d): # the cloth between the legs
    y0 = R_.rows[0][0]; g = R_.at(y0, d); return loft('gusset', CLOTH, [[y0 - .012, g[1] * .45, g[2] * .45, 0, 0, g[5] * .45], [y0 - .006, g[1] * .85, g[2] * .85, 0, 0, g[5] * .85], *[R_.at(y, d) for y in (y0 + .012, y0 + .035, y0 + .07, y0 + .1)]], detail=24, smooth=2)
def tie(n, p, s=1.0):
    """A small bow of cord, facing +X."""
    x, y, z = p; c = lambda q, P_: cord(n + q, TRIM, [[x + a * s, y + b * s, z + v * s] for a, b, v in P_], .0042 * s, detail=5, smooth=2)
    return [egg(n + 'Knot', TRIM, (x + .003 * s, y, z), (.007 * s, .0075 * s, .008 * s), 8), *[c('Loop' + q, [(.001, 0, 0), (.006, .009, o * .016), (.005, .004, o * .031), (.004, -.007, o * .024), (.001, -.001, 0)]) for q, o in (('A', -1), ('B', 1))], *[c('End' + q, [(.001, 0, 0), (.006, -.02, o * .008), (.007, -.05 - .008 * o, o * .013)]) for q, o in (('A', -1), ('B', 1))]]
M = [skin('bodySkin', SK, T, 28), *[soft('pec' + s, LN, lay(B, -.0002, ((1.352, o * 8), (1.338, o * 24), (1.342, o * 40), (1.366, o * 54)))) for o, s in ((-1, 'L'), (1, 'R'))], *[soft('collarBone' + s, LN, lay(B, .0004, ((1.486, o * 14), (1.476, o * 34), (1.466, o * 56), (1.462, o * 72))), .003) for o, s in ((-1, 'L'), (1, 'R'))],
     soft('midLine', LN, lay(B, -.0004, ((1.3, 0), (1.24, 0), (1.17, 0)))), egg('navel', LN, [B.on(1.135, 0, -.0025)[0], 1.135, 0], (.004, .0075, .0035), 8, glow=.2), soft('spine', LN, lay(B, -.0004, ((1.42, 180), (1.32, 180), (1.2, 180), (1.12, 180)))), *[soft('blade' + s, LN, lay(B, .0004, ((1.425, o * 158), (1.38, o * 149), (1.335, o * 147), (1.315, o * 155)))) for o, s in ((-1, 'L'), (1, 'R'))],
     gusset(B, .013), hips('shorts', CLOTH, B, L, .965, .084, 8, (1.078, 1.055, 1.03, 1.005, .98, .958, .94), .0165), B.shell('waistband', TRIM, (1.066, 1.096), .0205, 26), *tie('cord', B.on(1.07, 0, .024), 1.15)]
hair_m = group('hair', (0, 0, 0), spiky_hair(H1, H2, H3, seed=2))
body('base_male', [*[leg(s, SK, LN, L, .965, .084, 8, -.41, -.868, 1.0, shorts) for s in 'LR'], *M, head('monk', 1.65, [hair_m]), *[arm(s, SK, LN, A, F, 1.45, .166, -.535, 17, 1.0) for s in 'LR']], .41)
# ------------------------------------------------------------------ the woman: a grown figure, waist and hips as in the picture, in a sports top and briefs
SK, LN = '#f8d3bc', '#e6b8a2'


_s = lambda t: (lambda q: q * q * (3 - 2 * q))(max(0, min(1, t)))
def up(a): # the upper edge: a scoop in front, straps, armholes, a shallow scoop behind
    a = abs((a + 180) % 360 - 180)
    return 1.392 + .044 * _s(a / 30) if a < 34 else 1.436 - .05 * _s((a - 40) / 30) if a < 90 else 1.386 + .05 * _s((a - 108) / 30) if a < 145 else 1.436 - .024 * _s((a - 152) / 28)
from anime_kit import _lerp as _top
AN = [3 * i for i in range(121)]; YS = [i / 9 for i in range(10)]; at = lambda t, a, d=.0052: over(1.283 + (up(a) - 1.283) * t, a, d + .0012)
IN_, OUT_ = ((1.436, 28), (1.45, 31), (1.466, 40), (1.481, 60), (1.487, 90), (1.482, 124), (1.468, 143), (1.452, 151), (1.436, 154)), ((1.436, 42), (1.4425, 47), (1.453, 57), (1.465, 72), (1.4705, 90), (1.469, 110), (1.458, 125), (1.446, 134), (1.436, 138))
def lie(y, a, d): return over(y, a, d + .0026)
def trims(d=.0078):
    e = lambda a: at(1, a, .0056); f = lambda o, L: [lie(y, o * a, d) for y, a in L]; K = []
    K.append(cord('neckline', TRIM, [e(a) for a in range(-24, 25, 3)] + f(1, IN_) + [e(a) for a in range(159, 202, 3)] + f(-1, IN_[::-1]) + [e(-24)], .003, detail=5, smooth=2))
    return K + [cord('armhole' + q, TRIM, [e(o * a) for a in range(48, 133, 6)] + f(o, OUT_[::-1]) + [e(o * 48)], .003, detail=5, smooth=2) for o, q in ((-1, 'L'), (1, 'R'))]
top = [sheet('top', CLOTH, [[at(t, a) for a in AN] for t in YS[::-1]]), *trims(), sheet('topBand', TRIM, [[over(y, a, .008) for a in AN] for y in (1.303, 1.281)]),
       *[sheet('strap' + s, CLOTH, [[lie(p[0] + (q[0] - p[0]) * t, o * (p[1] + (q[1] - p[1]) * t), .0072) for t in ((1, .67, .33, 0) if o > 0 else (0, .33, .67, 1))] for p, q in zip(IN_, OUT_)]) for o, s in ((-1, 'L'), (1, 'R'))]]
def briefs(n, G, o):
    r = lambda y, d: [y, *[v + d for v in G.at(y)[1:3]], G.at(y)[3], G.at(y)[4], G.at(y)[5] + d]; e = r(-.085, .0055)
    return [loft(n + 'Brief', CLOTH, [e, r(-.06, .0045), r(-.03, .0038), r(.0, .0036), r(.03, .0034), r(.055, .003), r(.073, .002)], detail=22, smooth=2), ring(n + 'Hem', TRIM, e[0], e[1], e[2], .0032, cx=e[3], cz=e[4], back=e[5], seg=20)]
N = [hip_skin(SK, 28), torso_skin('bodySkin', SK, 56, 48), *[soft('collarBone' + s, LN, [over(y, o * a, .0022) for y, a in ((1.486, 15), (1.479, 26), (1.472, 38), (1.467, 50), (1.464, 62), (1.462, 74))], .0027) for o, s in ((-1, 'L'), (1, 'R'))],
     soft('midLine', LN, lay(BW, -.0006, ((1.265, 0), (1.215, 0), (1.17, 0)))), egg('navel', LN, [BW.on(1.13, 0, -.0025)[0], 1.13, 0], (.004, .008, .0033), 8, glow=.2), soft('spine', LN, lay(BW, -.0006, ((1.27, 180), (1.2, 180), (1.13, 180)))),
     gusset(BW, .0065), hips('briefs', CLOTH, BW, LW, .975, .087, 7.4, (1.062, 1.04, 1.015, .99, .968, .948, .932), .0082, .009), BW.shell('waistband', TRIM, (1.054, 1.076), .0095, 26), *top]
def curls():
    """Long wavy hair to the waist, parted in the middle, thin curls standing off at the sides."""
    P_ = long_hair((H1, H2), H3, top=1.85, ends=(1.19, 1.13, 1.1, 1.08, 1.07, 1.07, 1.09, 1.1, 1.14, 1.18), curl=.26, k0=1.09, w=.086, low=1.16)
    for g in P_:
        for q in g['children']: # (the locks start inside the crown, so no edge shows)
            x, _, z = q['pos']; q['points'][0][:3] = [-x * .5, .03, -z * .5]
    def curl(n, c, o, x, z, y0, y1, w, ph): # a corkscrew that leaves the mass
        m = 13; return lock(n, c, [[x - .03 * i / m + .013 * math.cos(ph + i * 1.25), y0 + (y1 - y0) * i / (m - 1), o * (z + .075 * (i / m) ** 1.3 + .017 * math.sin(ph + i * 1.25)), w * (1 - .55 * i / m) if i < m - 1 else .003, .016 if i < m - 1 else .003] for i in range(m)], out=[1e-4, None, o], smooth=2, detail=5)
    S = [curl(f'curl{i}{s}', c, o, x, z, y0, y1, w, ph + o) for o, s in ((-1, 'L'), (1, 'R')) for i, (c, x, z, y0, y1, w, ph) in enumerate(((H2, -.02, .135, 1.66, 1.2, .046, 0), (H1, -.07, .145, 1.6, 1.13, .048, 2), (H2, -.12, .14, 1.55, 1.1, .044, 4), (H1, .035, .13, 1.62, 1.3, .026, 1)))]
    return P_ + S
hair_f = group('hair', (0, 0, 0), closer(parted_hair(H1, H2, H3)))
hf = head('beastmaster', 1.65, [hair_f]); next(c for c in hf['children'] if c['name'] == 'headShape')['nose'] = -.036 # (the user's own)
body('base_female', [*[leg(s, SK, LN, LW, .975, .087, 7.4, -.4, -.89, .92, briefs, 8) for s in 'LR'], *N, group('hairLong', (-.013, -.045, 0), curls()), hf, *[arm(s, SK, LN, AW, FW, 1.448, .15, -.53, 17, .88) for s in 'LR']], .4)
print('base_male, base_female')
