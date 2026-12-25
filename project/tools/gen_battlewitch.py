"""Writes data/models/merc_battlewitch.json (+ _town), the hired BattleWitch (v60), from the concept picture:   python3 tools/gen_battlewitch.py
Her left side is armoured, her right side is bound with red ribbons; a winged helm, long silver hair, high armoured heels.
It replaces edits made to that file in the Model editor. +X forward, +Z her right, +Y up; o = 1 for the right side, -1 for the left."""
from anime_kit import *
from base_body import rebody
H1, H2, H3 = '#b0a8b6', '#c0b9c6', '#8b8393'
DK, DK2, DK3, BR, BR2, BLK = '#454247', '#58545a', '#302d32', '#b8976a', '#87694a', '#262328'
RB, RB2, GF, GF2, RUB, W1, W2 = '#b02e36', '#86222b', '#d2aa62', '#a47d42', '#d2333c', '#e9e5ea', '#c9c3cd'
SK = '#fbdccb'; P = []; B = Rings(F_TORSO); D2R = math.pi / 180
def knot(n, pos, s=1.0, rot=(0, 0, 0)): # a golden flower with a red stone. Faces +X
    K = []
    for i in range(5):
        a = math.pi / 2 + i * 2 * math.pi / 5; c, q = math.cos(a), math.sin(a)
        K.append(egg(f'{n}Petal{i}', GF if i % 2 else '#c9a363', (0, q * .0185 * s, c * .0185 * s), (.0034 * s, .0145 * s, .0112 * s), 8, rot=[math.degrees(math.pi / 2 - a), 0, 0], facet=True))
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': K + [part(n + 'Set', 'octa', GF2, (.002 * s, 0, 0), radius=.0145 * s, scale=[.4, 1, 1]), part(n + 'Gem', 'octa', RUB, (.0085 * s, 0, 0), radius=.0085 * s, scale=[.7, 1.25, 1], glow=.3)]}
def ribbon(n, pts, w=.02, th=.005, c=RB, side=(0, 1, 0), **k): return lock(n, c, [[*p, w, th] for p in pts], side=list(side), detail=4, smooth=1, **k)
def winding(n, G, y0, y1, a0, a1, w=.02, d=.005, c=RB, m=9, **k): return ribbon(n, [G.on(y0 + (y1 - y0) * i / (m - 1), a0 + (a1 - a0) * i / (m - 1), d) for i in range(m)], w, .005, c, **k) # a ribbon wound round a limb
def tail(n, at, pts, w=.03, sway=.6, c=RB, side=(0, 0, 1)): return ribbon_tail(n, at, pts, c, w, None, sway, side, .005)
# ------------------------------------------------------------------ legs
def shoe(n, o, plated):
    F = [loft(n + 'FootTop', BLK, [[-.165, .03, .034, .045, 0, .02], [-.13, .05, .037, .026, 0, .04], [-.085, .05, .037, .01, 0, .046], [-.03, .04, .0375, 0, 0, .042], [.03, .0385, .038, 0, 0, .0415]], detail=12, facet=True, smooth=1) if plated else part(n + 'Foot', 'tube', SK, points=[[-.002, .05, 0, .029], [.002, -.01, 0, .0305], [.02, -.07, 0, .0315], [.047, -.125, 0, .029], [.076, -.178, 0, .023]], radius=.03, detail=12, glow=.25),
        lock(n + 'Shoe', DK, [[-.046, -.03, 0, .03, .03], [-.05, -.055, 0, .06, .04], [-.034, -.088, 0, .068, .052], [-.004, -.128, 0, .07, .05], [.03, -.168, 0, .076, .054], [.066, -.192, 0, .076, .05], [.104, -.206, 0, .062, .038], [.144, -.216, 0, .034, .022], [.178, -.2215, 0, .004, .006]], side=[0, 0, 1], smooth=1, detail=8, facet=True),
        cord(n + 'Heel', DK3, [[-.045, -.085, 0, .024], [-.054, -.125, 0, .0165], [-.053, -.18, 0, .0095], [-.049, -.2275, 0, .0065]], .02, detail=8), lock(n + 'Sole', BLK, [[-.05, -.09, 0, .05, .01], [-.018, -.135, 0, .056, .01], [.026, -.19, 0, .07, .01], [.068, -.219, 0, .078, .01], [.116, -.2265, 0, .06, .008], [.176, -.2275, 0, .01, .006]], side=[0, 0, 1], smooth=2, detail=6),
        *leaf(n + 'ToeA', DK2, [[.1, -.178, 0, .036], [.124, -.19, 0, .04], [.15, -.204, 0, .024], [.178, -.217, 0, .003]], [0, 0, 1], BR, .012, .007), *leaf(n + 'ToeB', DK2, [[.058, -.146, 0, .05], [.084, -.165, 0, .058], [.11, -.183, 0, .04], [.134, -.196, 0, .003]], [0, 0, 1], BR, .013, .007), *leaf(n + 'ToeC', DK, [[.026, -.1, 0, .05], [.052, -.13, 0, .062], [.074, -.152, 0, .044], [.096, -.17, 0, .003]], [0, 0, 1], BR, .013, .007)]
    if plated: F += [loft(n + 'AnkleBand', DK, [[-.03, .047, .0455, 0, 0, .05], [.004, .045, .044, 0, 0, .0475], [.03, .054, .052, 0, 0, .057]], detail=8, smooth=1, facet=True), ring(n + 'AnkleRim', BR, .031, .0545, .0525, .005, back=.0575, seg=10, detail=4), *leaf(n + 'AnkleBack', DK2, [[-.046, -.03, 0, .04], [-.053, .01, 0, .05], [-.06, .045, 0, .03], [-.074, .085, 0, .003]], [0, 0, 1], BR, .012, .007)]
    else: F += [loft(n + 'AnkleBand', DK, [[-.044, .046, .044, 0, 0, .05], [-.014, .043, .0425, 0, 0, .0465]], detail=8, smooth=1, facet=True), ring(n + 'AnkleRim', BR, -.013, .0435, .043, .0048, back=.047, seg=10, detail=4)]
    return F + leaf(n + 'Instep', DK2, [[.036, -.03, 0, .048], [.046, -.066, 0, .06], [.06, -.1, 0, .046], [.082, -.138, 0, .004]], [0, 0, 1], BR, .013, .008)
def leg(sd):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd; G = Rings(sided(F_LEG, o)); foot = group(n + 'FootPart', (-.02, -.755, o * .014), shoe(n, o, sd == 'L'), rot=[o * 7, 0, 0])
    if sd == 'L': # plates from the thigh to the foot
        def lame(q, y0, y1, d, out, tip): # one ring of plate, wider at its top, with a bronze edge that rises to a point in front
            a, b = G.at(y0, d), G.at(y1, d + out); return [loft(n + q, DK, [a, G.at((y0 + y1) / 2, d + out * .3), b], detail=10, smooth=1, facet=True), ring(n + q + 'Rim', BR, y1, b[1] + .001, b[2] + .001, .0052, cx=b[3], cz=b[4], back=b[5] + .001, seg=12, detail=4),
                *leaf(n + q + 'Peak', DK2, [G.on(y0 + .01, 6 * o, d + .006) + [.05], G.on((y0 + y1) / 2, 6 * o, d + .011) + [.075], G.on(y1, 6 * o, d + out + .008) + [.06], [*[G.on(y1, 6 * o, d + out + .014)[k] + (tip if k == 1 else 0) for k in range(3)], .003]], [0, 0, 1], BR, .011, .008)]
        ch = [loft(n + 'Thigh', SK, [G.at(y, .0012) for y in (.06, 0, -.06, -.125)], detail=18, glow=.25), G.shell(n + 'Under', BLK, (-.76, -.7, -.62, -.53, -.45, -.38, -.3, -.19, -.12), .003, 14, facet=True, smooth=1), *lame('Low', -.375, -.31, .007, .013, .03), *lame('Mid', -.3, -.225, .008, .014, .034), *lame('Top', -.215, -.125, .008, .016, .045),
              *[q for i, a in enumerate((80, -84)) for q in leaf(f'{n}TopSpike{i}', DK2, [G.on(-.2, a * o, .012) + [.04], G.on(-.15, a * o, .02) + [.056], G.on(-.12, a * o, .026) + [.04], [*[G.on(-.12, a * o, .034)[k] + (.045 if k == 1 else 0) for k in range(3)], .003]], [-math.sin(a * o * D2R), 0, math.cos(a * D2R)], BR, .011, .007)],
              loft(n + 'KneeCop', DK, [G.at(-.47, .009), G.at(-.43, .02), G.at(-.39, .012)], detail=10, smooth=1, facet=True, below=True), *leaf(n + 'KneePlate', DK2, [[.032, -.515, o * .018, .02], [.056, -.48, o * .018, .078], [.066, -.43, o * .017, .07], [.074, -.36, o * .015, .004]], [0, 0, 1], BR, .016, .01, below=True), star(n + 'KneeStar', (.072, -.455, o * .018), 1.15, (0, 0, 0), BR, BR2), *leaf(n + 'KneeSide', DK2, [G.on(-.48, 86 * o, .012) + [.04], G.on(-.445, 88 * o, .022) + [.056], G.on(-.41, 90 * o, .024) + [.036], [*[G.on(-.4, 94 * o, .036)[k] + (.035 if k == 1 else 0) for k in range(3)], .003]], [1, 0, 0], BR, .011, .007, below=True),
              G.shell(n + 'Greave', DK, (-.77, -.7, -.62, -.55, -.49), .0085, 10, facet=True, smooth=1), *G.strap(n + 'GreaveTop', DK2, -.5, .02, .012, BR), *leaf(n + 'ShinA', DK2, [G.on(-.52, 6 * o, .012) + [.05], G.on(-.56, 6 * o, .015) + [.06], G.on(-.6, 6 * o, .015) + [.04], G.on(-.655, 6 * o, .013) + [.003]], [0, 0, 1], BR, .011, .008), cord(n + 'ShinRidge', BR, [G.on(y, 5 * o, .013) for y in (-.64, -.69, -.73)], .0055, detail=4), gem(n + 'ShinGem', BR, G.on(-.735, 5 * o, .016), .012, 1.8),
              *[cord(f'{n}Chevron{k}', BR2, [G.on(-.6, 100 * k, .011), G.on(-.655, 60 * k, .012), G.on(-.7, 24 * k, .012)], .0042, detail=4, smooth=1) for k in (1, -1)], foot]
        skin = BLK
    else: # bare, with ribbons and golden flowers
        a0 = 34 * o
        ch = [*[winding(f'{n}Bind{i}', G, y0, y1, a, a + w, .024, .0045) for i, (y0, y1, a, w) in enumerate(((-.2, -.2, 0, 360), (-.232, -.17, -10, 200), (-.172, -.24, 190, 170)))], knot(n + 'FlowerA', G.on(-.192, a0, .014), 1.75, (0, -a0, 0)), tail(n + 'TailA', G.on(-.21, a0 - 4, .012), [[0, 0, 0], [.012, -.05, 0], [.014, -.1, .002], [.012, -.14, .002]], .03, .4, side=(-math.sin(a0 * D2R), 0, math.cos(a0 * D2R))),
              tail(n + 'Stream', G.on(-.2, 128, .008), [[0, 0, 0], [-.05, -.06, .03], [-.1, -.16, .035], [-.12, -.27, .06], [-.17, -.37, .05], [-.2, -.48, .07], [-.24, -.58, .06]], .05, .95, side=(.45, .1, .9)), tail(n + 'StreamB', G.on(-.2, 146, .008), [[0, 0, 0], [-.04, -.07, .01], [-.07, -.17, .02], [-.085, -.28, .01], [-.12, -.36, .02]], .034, .8, RB2, (.3, 0, .95)),
              *[winding(f'{n}Knee{i}', G, y0, y1, a, a + w, .022, .0045, below=True) for i, (y0, y1, a, w) in enumerate(((-.49, -.49, 0, 360), (-.475, -.515, 20, 220)))], knot(n + 'FlowerB', G.on(-.482, 30 * o, .013), 1.6, (0, -30 * o, 0)), tail(n + 'TailB', G.on(-.5, 34 * o, .01), [[0, 0, 0], [.01, -.045, 0], [.01, -.1, .002]], .024, .4, side=(-.5, 0, .86)),
              winding(n + 'CrossA', G, -.51, -.735, 40, 400, .021, .0042, m=16, below=True), winding(n + 'CrossB', G, -.51, -.735, 20, -340, .021, .0042, m=16, below=True), winding(n + 'AnkleTie', G, -.735, -.735, 0, 360, .022, .005, below=True), tail(n + 'TailC', G.on(-.73, 60, .008), [[0, 0, 0], [.006, -.04, .008], [.004, -.085, .012]], .022, .4, side=(-.8, 0, .5)), tail(n + 'TailD', G.on(-.73, 82, .008), [[0, 0, 0], [-.004, -.035, .008], [-.012, -.07, .012]], .02, .4, RB2, side=(-.9, 0, .2)), foot]
        skin = SK
    return part(n, 'loft', skin, (0, .98, o * .086), anim=n, rot=[-o * 7.2, 0, 0], detail=18, glow=.25 if o > 0 else 0, rings=G.rows[::-1], children=ch)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ body: a dark breastplate, a bare middle with a small mark, a wide belt
P += [loft('hips', BLK, [[.93, .05, .06, 0, 0, .075], [.965, .087, .13, 0, 0, .114], [1.02, .1065, .171, 0, 0, .137], [1.075, .1065, .164, 0, 0, .129], [1.1, .102, .152, 0, 0, .121]], detail=22), loft('bodySkin', SK, F_TORSO, detail=24, glow=.25), loft('neck', SK, [[1.5, .038, .046, -.006], [1.545, .0325, .0345, -.004], [1.63, .034, .035, .004]], detail=14, glow=.25)]
mk = lambda r, a: B.on(1.183 + r * math.sin(a * D2R), r * math.cos(a * D2R) / .085 / D2R, .0012)
P += [cord('bellyRing', '#3a3034', [mk(.021, a) for a in range(0, 361, 30)], .0026, detail=4, smooth=1), cord('bellyV', '#3a3034', [mk(.015, 90), mk(0, 0), mk(.015, 270)], .0036, detail=4), cord('bellyH', '#3a3034', [mk(.015, 180), mk(0, 0), mk(.015, 0)], .0036, detail=4)]
low = lambda a: 1.262 - .02 * math.cos(4 * a * D2R) if abs(a) < 100 else 1.262 # the lower edge of the short plate
P += [wrap(B, 'corset', DK, [(1.335, -112, 112), (1.3, -112, 112), (1.262, -112, 112)], .008, 15, facet=True), B.shell('corsetBack', DK3, (1.262, 1.3, 1.345), .006, 12, facet=True, arc=[105, 255]), ring('corsetRim', BR, 1.262, B.at(1.262, .009)[1], B.at(1.262, .009)[2], .0055, back=B.at(1.262, .008)[5], seg=20, detail=4)]
for a, w, d in ((0, .05, .036), (38, .05, .045), (-38, .05, .045), (80, .05, .03), (-80, .05, .03)): # its points
    c, q = math.cos(a * D2R), math.sin(a * D2R); P += leaf(f'corsetPoint{a}', DK2 if a else DK, [B.on(1.315, a, .011) + [w * .8], B.on(1.28, a, .012) + [w], B.on(1.25, a, .011) + [w * .8], B.on(1.262 - d, a, .009) + [.003]], [-q, 0, c], BR, .008, .007)
for o, s in ((-1, 'L'), (1, 'R')):
    P += [egg('cup' + s, DK, (.06, 1.378, o * .056), (.0565, .053, .0575), 14, facet=True), cord('cupTop' + s, BR, [[.096, 1.388, o * .006], [.114, 1.417, o * .034], [.106, 1.432, o * .066], [.076, 1.438, o * .098], [.04, 1.43, o * .122]], .0052, detail=4), cord('cupLow' + s, BR, [[.088, 1.36, o * .006], [.106, 1.338, o * .03], [.098, 1.326, o * .062], [.066, 1.328, o * .098]], .0048, detail=4), cord('cupMid' + s, BR2, [[.1, 1.334, o * .05], [.119, 1.37, o * .054], [.112, 1.41, o * .056], [.106, 1.43, o * .06]], .0036, detail=4, smooth=1),
          cord('halter' + s, DK3, [[.03, 1.525, o * .028], [.034, 1.498, o * .066], [.044, 1.466, o * .092], [.07, 1.436, o * .098]], .0075, detail=5), cord('halterEdge' + s, BR2, [[.036, 1.52, o * .024], [.041, 1.494, o * .06], [.052, 1.462, o * .086], [.078, 1.436, o * .092]], .0034, detail=4), cord('halterBack' + s, DK3, [[-.036, 1.53, o * .03], [-.066, 1.47, o * .07], [-.084, 1.41, o * .09], [-.078, 1.345, o * .1]], .0075, detail=5)]
P += [star('sternum', (.106, 1.34, 0), 2.3, (0, 0, 0), BR, BR2, RUB), *leaf('sternumLow', DK2, [[.1, 1.325, 0, .03], [.098, 1.3, 0, .036], [.092, 1.27, 0, .02], [.086, 1.236, 0, .003]], [0, 0, 1], BR, .01, .007)]
# the gorget: a high collar of plate, wide at its foot
P += [loft('collar', DK, [[1.488, .062, .082, -.01, 0, .07], [1.51, .05, .062, -.007, 0, .054], [1.535, .043, .049, -.005, 0, .046], [1.578, .052, .055, -.004, 0, .052]], detail=12, smooth=1, facet=True), ring('collarTop', BR, 1.579, .0525, .0555, .0055, cx=-.004, back=.0525, detail=4), ring('collarLow', BR, 1.488, .063, .083, .0055, cx=-.01, back=.071, detail=4), ring('collarMid', BR2, 1.53, .0445, .051, .0035, cx=-.005, detail=4), *leaf('collarPeak', DK2, [[.046, 1.572, 0, .036], [.044, 1.535, 0, .034], [.056, 1.5, 0, .04], [.082, 1.462, 0, .003]], [0, 0, 1], BR, .012, .007), gem('collarGem', RUB, (.06, 1.512, 0), .01, 1.5, glow=.3)]
# belt and the skirt of plated strips
BL = [[1.072, .122, .182, 0, 0, .147], [1.105, .112, .163, 0, 0, .133], [1.14, .104, .143, 0, 0, .116]]; Q = Rings(BL)
P += [loft('belt', DK, BL, detail=16, smooth=1, facet=True), ring('beltHi', BR, 1.141, .1055, .1445, .0065, back=.1175, seg=20, detail=4), ring('beltLo', BR, 1.073, .1235, .1835, .0065, back=.1485, seg=20, detail=4)] + [cord(f'beltLine{i}', BR2, [Q.on(1.09, a - 15, .003), Q.on(1.117, a, .003), Q.on(1.09, a + 15, .003)], .0042, detail=4) for i, a in enumerate((52, 92, 132, 180, 228, 268, 308))]
P += [knot('beltFlower', (.128, 1.1, 0), 2.1), star('beltStar', (.122, 1.1, 0), 2.6, (0, 0, 0), BR, BR2)]
def strips(lo, hi, x0, z0):
    out = []
    for r, (cnt, y0, L, sp, w, off) in enumerate(((13, 1.062, .185, .062, .072, 13.8), (13, 1.066, .215, .045, .07, 0))): # an outer row, and one below it that shows between
        for i in range(cnt):
            a = (off + i * 360 / cnt) % 360
            if not (lo <= a < hi or lo <= a - 360 < hi): continue
            c, q = math.cos(a * D2R), math.sin(a * D2R); f = 1 - .16 * max(0, c) ** 2; k = .006 if r == 0 else -.003; X = lambda t, d=0: [((.124 if c > 0 else .146) + k + d + sp * t) * c - x0, y0 - L * f * t - 1.06, ((.178) + k + d + sp * t) * q - z0]
            S_ = [-q, 0, c]; out += leaf(f'strip{r}_{i}', DK if r == 0 else DK3, [X(0) + [w * .8], X(.4) + [w * .92], X(.82) + [w * .9], X(1) + [.004]], S_, BR if r == 0 else BR2, .009, .011)
            if r == 0: out += [part(f'stripStud{i}', 'octa', BR, X(.72, .009), radius=.0125, scale=[.8, 1.5, .8])]
    return out
for n, lo, hi, x0, z0 in (('F', -45, 45, .12, 0), ('R', 45, 135, 0, .17), ('B', 135, 225, -.14, 0), ('L', 225, 315, 0, -.17)): P.append(group('skirt' + n, (x0, 1.06, z0), strips(lo, hi, x0, z0), anim='sway', sway=.3))
# ------------------------------------------------------------------ head: silver hair under a winged helm
hd = painted_head('merc_battlewitch') + parted_hair(H1, H2, H3)
for o, s in ((-1, 'L'), (1, 'R')):
    L = lambda n, c, pts: lock(n + s, c, [[q[0], q[1], o * q[2], *q[3:]] for q in pts], out=(0, 0, 0))
    hd += [L('strandA', H2, [[.034, .07, .136, .05, .03], [.026, -.01, .146, .05, .028], [.034, -.1, .138, .042, .022], [.05, -.19, .128, .032, .016], [.056, -.29, .13, .003, .003]]), L('strandB', H1, [[-.004, .08, .142, .06, .03], [-.014, -.01, .156, .058, .03], [-.008, -.12, .15, .05, .024], [.006, -.23, .156, .036, .014], [.0, -.34, .162, .003, .003]])]
closer(hd)
for q in hd: # (the hair lies flat under the helm)
    if q.get('points'): q['points'] = [[p_[0] * (1 - .12 * min(1, max(0, (p_[1] - .115) / .04))), p_[1] - .5 * max(0, p_[1] - .19), p_[2] * (1 - .1 * min(1, max(0, (p_[1] - .115) / .04))), *p_[3:]] for p_ in q['points']]
def rim(a): # how low the helm reaches: a point between the eyes, high over them, down in front of the ears, straight behind
    a = abs((a + 180) % 360 - 180); K = ((0, .086), (10, .104), (26, .122), (46, .112), (66, .068), (84, .03), (100, .024), (130, .022), (180, .006)); 
    for (p, x), (q, y) in zip(K, K[1:]):
        if a <= q: return x + (y - x) * (a - p) / (q - p)
def hm(t, a, d=0.0): # a point on the helm: t = 0 at the rim .. 1 at the top, a = angle from the front
    c, q = math.cos(a * D2R), math.sin(a * D2R); lo = rim(a); y = lo + (.254 - lo) * t; h = max(0, min(1, (y - .09) / .164)); g = math.sqrt(max(0, 1 - h ** 2.6)); f = (.176 if c > 0 else .188)
    return [-.006 * (1 - g) + (f * g + d) * c, y + d * h, (.171 * g + d) * q]
AN = list(range(0, 361, 15)); TS = (0, .2, .42, .62, .78, .9, .97, 1)
hel = [sheet('helm', DK, [[hm(t, a) for a in AN] for t in TS], facet=True), sheet('helmIn', DK3, [[hm(t, a, -.006) for a in AN] for t in (0, .2, .42)][::-1]), cord('helmRim', BR, [hm(0, a, .002) for a in range(0, 361, 10)], .0085, detail=5, smooth=1), cord('helmBrow', BR, [hm(.24 if abs(a) > 8 else .3, a, .004) for a in range(-66, 67, 11)], .006, detail=4, smooth=1), cord('helmRidge', BR, [hm(t, 0, .005) for t in (.06, .3, .55, .78, .93)] + [[-.02, .261, 0], hm(.93, 180, .004), hm(.7, 180, .004), hm(.4, 180, .004), hm(.05, 180, .004)], .0085, detail=5, smooth=1),
       *leaf('helmCrest', DK2, [[.17, .13, 0, .046], [.17, .18, 0, .062], [.146, .236, 0, .044], [.122, .305, 0, .003]], [0, 0, 1], BR, .02, .009), gem('helmStone', BR, hm(.12, 0, .016), .016, 1.9), cord('helmBack', BR2, [hm(.3, a, .004) for a in range(110, 251, 14)], .0055, detail=4, smooth=1), *leaf('helmBackPoint', DK2, [hm(.3, 180, .006) + [.05], hm(.12, 180, .008) + [.06], hm(0, 180, .008) + [.05], [-.19, -.045, 0, .003]], [0, 0, 1], BR, .012, .008)]
for o, s in ((-1, 'L'), (1, 'R')):
    hel += [cord(f'filigree{s}{i}', BR, [hm(t, o * a, .005) for t, a in p], .0062, detail=4, smooth=2) for i, p in enumerate((((.34, 6), (.46, 16), (.6, 20), (.66, 11), (.56, 8)), ((.36, 14), (.42, 28), (.56, 38), (.68, 32), (.62, 24)), ((.3, 34), (.36, 48), (.5, 56), (.6, 48))))]
    c0 = [.0, .075, o * .176]; W = []; dv = (-.72, .0, o * .69) # the wing at the side: a fan of feathers, outwards and back
    def fea(n, c, ln, th, w, r0, h, **k):
        t_ = th * D2R; u = [dv[0] * math.sin(t_), math.cos(t_), dv[2] * math.sin(t_)]; v = [dv[0] * math.cos(t_), -math.sin(t_), dv[2] * math.cos(t_)]; pt = lambda t, x=0: [u[q] * (r0 + ln * t) + v[q] * (-.05 * ln * math.sin(t * 3.1) * 2) + (.7 * h, 0, .7 * h * o)[q] for q in range(3)]
        return lock(n, c, [pt(0) + [w * .55, .011], pt(.35) + [w, .015], pt(.72) + [w * .84, .012], pt(1) + [.004, .004]], side=v, smooth=1, detail=4, glow=.1, **k)
    W += [fea(f'wing{s}{i}', W1 if i % 2 == 0 else W2, ln, th, w, .015, -.002 * i, fade='#8f8796', fadeAt=[1.15, .1]) for i, (ln, th, w) in enumerate(((.33, 14, .06), (.31, 29, .062), (.275, 45, .062), (.23, 62, .058), (.18, 80, .05), (.13, 100, .042)))]
    W += [fea(f'wingIn{s}{i}', '#d9d4dc', ln, th, .046, .01, .013) for i, (ln, th) in enumerate(((.17, 20), (.155, 42), (.125, 66), (.095, 90)))]
    hel += [group('wing' + s, c0, W), *leaf('wingPlate' + s, DK2, [[.045, .02, o * .17, .05], [.045, .07, o * .184, .066], [.045, .12, o * .186, .044], [.045, .18, o * .184, .003]], [1, 0, 0], BR, .014, .009), *leaf('cheek' + s, DK2, [[.04, .075, o * .176, .046], [.042, .02, o * .177, .054], [.04, -.03, o * .17, .036], [.034, -.085, o * .16, .003]], [1, 0, 0], BR, .012, .008), knot('helmFlower' + s, (.044, .05, o * .192), 1.6, (0, -74 * o, 0)), knot('helmFlowerB' + s, (.06, .0, o * .183), 1.0, (0, -68 * o, 0))]
hd.append({'name': 'hat', 'pos': [0, 0, 0], 'rot': [0, 0, 0], 'children': hel}); P.append(group('head', (0, 1.695, 0), hd, rot=[0, 0, 11], anim='head'))
P += long_hair((H1, H2), H3, 1.7, (.98, .94, .9, .93, .87, .89, .93, .89, .95, .99), .12, .95, .092, .98, wavy=.3)
# ------------------------------------------------------------------ arms
def arm(sd):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd; A = Rings([[*r, *([0] * (5 - len(r))), r[1]] for r in F_FORE]); U = Rings([[-.26, .029, .029, 0, 0, .029], [-.16, .0325, .032, 0, 0, .0325], [-.08, .0365, .0355, 0, 0, .0365], [-.02, .038, .0375, 0, 0, .038]])
    ch = [loft(n + 'Fore', SK if o > 0 else DK3, F_FORE, detail=14, glow=.25 if o > 0 else 0)]
    if sd == 'L': # the armoured one: a pauldron of three plates with spikes, a full sleeve of plate
        ch += [U.shell(n + 'Sleeve', DK3, (-.26, -.16, -.08, -.02), .005, 12, facet=True, smooth=1), egg(n + 'Dome', DK, (0, .012, -.008), (.074, .056, .066), 10, facet=True)]
        for i, (y0, y1, r0, r1, z) in enumerate(((.0, -.055, .064, .086, -.012), (-.045, -.1, .06, .08, -.008), (-.09, -.145, .05, .068, -.002))):
            rg = lambda y, r: [y, r, r + .006, 0, z, r]; X = Rings([rg(y1, r1), rg(y0, r0)]); ar = [-172, -8]
            ch += [loft(f'{n}Plate{i}', DK if i % 2 else DK2, [rg(y1, r1), rg((y0 + y1) / 2, (r0 + r1) / 2 + .004), rg(y0, r0)], detail=9, smooth=1, facet=True, arc=ar), loft(f'{n}PlateIn{i}', DK3, [rg(y1, r1 - .006), rg(y0, r0 - .006)], detail=9, smooth=1, arc=ar), cord(f'{n}PlateRim{i}', BR, [X.on(y1, a, .001) for a in range(-172, -7, 12)], .0055, detail=4, smooth=1)]
            for k, a in enumerate((-128, -90, -52)):
                c, q = math.cos(a * D2R), math.sin(a * D2R); s_ = (1.2 if k == 1 else .85) * (1 - .1 * i); ch += leaf(f'{n}Spike{i}{k}', DK2 if i % 2 else DK, [X.on(y0, a, .006) + [.036 * s_], X.on((y0 + y1) / 2, a, .008) + [.05 * s_], X.on(y1, a, .01) + [.038 * s_], [(r1 + .034 * s_) * c, y1 - .022, (r1 + .04 * s_) * q + z, .003]], [-q, 0, c], BR, .012, .007)
        ch += [star(n + 'PauldronStar', (.03, .05, -.062), 2.6, (0, 62, 24), BR, BR2), gem(n + 'PauldronGem', RUB, (.04, .053, -.079), .009, 1.3, glow=.3), *leaf(n + 'Crest', DK2, [[-.0, .055, .0, .05], [0, .07, -.03, .064], [0, .082, -.066, .044], [0, .105, -.11, .003]], [1, 0, 0], BR, .016, .009), *leaf(n + 'CrestIn', DK2, [[-.0, .03, .05, .06], [0, .062, .034, .066], [0, .09, .03, .046], [0, .128, .034, .003]], [1, 0, 0], BR, .014, .009),
               *U.strap(n + 'UpBand', DK2, -.215, .035, .009, BR), egg(n + 'ElbowCop', DK, (-.004, -.262, -.004), (.045, .042, .044), 9, facet=True, below=True), *leaf(n + 'Elbow', DK2, [[-.03, -.3, -.016, .05], [-.042, -.262, -.026, .064], [-.054, -.225, -.036, .046], [-.082, -.165, -.052, .003]], [.4, 0, -1], BR, .02, .008, below=True), star(n + 'ElbowStar', (.01, -.262, -.047), 1.2, face_side(o), BR, BR2),
               loft(n + 'Vambrace', DK, [A.at(-.485, .0095), A.at(-.43, .0095), A.at(-.37, .011), A.at(-.325, .015), A.at(-.295, .024)], detail=9, facet=True, smooth=1, below=True), ring(n + 'VamTop', BR, -.295, A.at(-.295, .025)[1], A.at(-.295, .025)[2], .0052, seg=10, detail=4, below=True), *leaf(n + 'VamPlate', DK2, [[0, -.465, -.034, .036], [0, -.41, -.04, .056], [0, -.35, -.047, .05], [0, -.285, -.062, .003]], [1, 0, 0], BR, .014, .008, below=True), *leaf(n + 'VamFin', DK2, [[-.034, -.43, -.006, .04], [-.044, -.38, -.008, .05], [-.056, -.33, -.01, .034], [-.078, -.275, -.014, .003]], [.1, 0, 1], BR, .012, .007, below=True), *A.strap(n + 'VamBand', DK2, -.495, .03, .014, BR), *leaf(n + 'Cuff', DK2, [[0, -.5, -.034, .05], [0, -.475, -.044, .058], [0, -.455, -.058, .003]], [1, 0, 0], BR, .012, .007, below=True), *hand(n, sd, -.515, '#3c393e', DK)]
    else: # the bare one: ribbons, a golden flower, a wrist guard
        ch += [winding(n + 'Band', U, -.115, -.115, 0, 360, .024, .0045), winding(n + 'BandB', U, -.095, -.14, 60, 250, .02, .005), knot(n + 'Flower', U.on(-.112, 80, .013), 1.75, (0, -80, 0)), tail(n + 'TailA', U.on(-.125, 86, .01), [[0, 0, 0], [0, -.05, .008], [.002, -.105, .01]], .03, .4, side=(1, 0, 0)), tail(n + 'TailB', U.on(-.12, 150, .008), [[0, 0, 0], [-.02, -.06, .006], [-.034, -.13, .008], [-.05, -.19, .004]], .026, .7, RB2, side=(.6, 0, .8)),
               winding(n + 'Elbow', A, -.272, -.272, 0, 360, .024, .005, below=True), winding(n + 'ElbowB', A, -.29, -.322, 30, 280, .02, .0055, below=True), winding(n + 'CrossA', A, -.315, -.455, 60, 420, .019, .0045, m=14, below=True), winding(n + 'CrossB', A, -.315, -.455, 20, -340, .019, .0045, m=14, below=True), *A.strap(n + 'Wrist', RB, -.482, .03, .007, BR), knot(n + 'WristFlower', A.on(-.466, 84, .014), 1.35, (0, -84, 0)), tail(n + 'TailC', A.on(-.47, 120, .01), [[0, 0, 0], [-.008, -.04, .008], [-.014, -.085, .01]], .02, .5, side=(.9, 0, .4)), *hand(n, sd, -.515, SK, DK3)]
    return part(n, 'loft', SK if o > 0 else DK3, (0, 1.46, o * .143), anim=n, rot=[-o * 17, 0, 0], detail=14, glow=.25 if o > 0 else 0, rings=sided(F_ARM, o), children=ch)
P += [arm('L'), arm('R')]
C_ = ((.06, 1.378, .056), (.0565, .053, .0575)); P = fuller(P, F_TORSO, C_, SK)
for s in 'LR': hang(P, 'strandA' + s, .3, hangMax=28)
P = rebody(P, SK, body=F_TORSO, cup=C_, low=1.312, legs=(.4, .755), chin=10)
save({'id': 'merc_battlewitch', 'note': 'Mercenary: the BattleWitch (v60), armoured on her left, bound with red ribbons on her right, a winged helm; made by tools/gen_battlewitch.py. She holds the shield she is given.', 'merge': True, 'rig': {'knee': .4, 'elbow': .262, 'waist': .96, 'heels': True}, 'quiverSocket': {'pos': [-.26, 1.28, .06], 'rot': [-18, 0, 8]}, 'parts': P})
save({'id': 'merc_battlewitch_town', 'note': 'Village decoration: the same figure with her shield. "base" is the figure, "hold" what it carries.', 'merge': True, 'base': 'merc_battlewitch', 'hold': [{'at': 'gripL', 'model': 'item_tower_shield', 'pos': [0, 0, 0], 'rot': [0, 90, 0]}], 'parts': []})
