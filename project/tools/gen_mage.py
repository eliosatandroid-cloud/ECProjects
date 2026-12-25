"""Writes data/models/hero_mage.json (the anime Mage):   python3 tools/gen_mage.py
It replaces edits made to that file in the Model editor. Measured on the concept picture: 1.95 m to the top of the hat."""
from anime_kit import *
from base_body import rebody
HAIR, HAIR2, HAIR3 = '#d8d3da', '#efebf1', '#b9b2be'
NAVY, NAVY2, BLUE, BLUE2, GREY, GREY2, PALE, GOLD, GOLD2, STONE, BELT, SHOE = '#2a3152', '#20253f', '#3f5285', '#334472', '#b1aeba', '#85849a', '#d2ccd6', '#cdb68c', '#9a8258', '#4aa0ea', '#34313c', '#2b2a35'
SK = '#fadbca'; P = []; C360 = [math.radians(i * 15) for i in range(25)]
def pt(R_, a, d=0): c, q = math.cos(math.radians(a)), math.sin(math.radians(a)); return [R_[3] + ((R_[1] if c > 0 else R_[5]) + d) * c, R_[0], (R_[2] + d) * q]
def hem(n, c, R_, a0, a1, r=.008, d=.002, seg=14): return cord(n, c, [pt(R_, a0 + (a1 - a0) * i / seg, d) for i in range(seg + 1)], r, detail=4, smooth=1)
def leg(sd): # only shoes and trouser ends show under the robe
    o = 1 if sd == 'R' else -1; n = 'leg' + sd
    ch = [lock(n + 'Shoe', SHOE, [[-.062, -.16, 0, .06, .07], [-.02, -.158, 0, .09, .085], [.04, -.168, 0, .098, .074], [.1, -.182, 0, .1, .054], [.15, -.192, 0, .08, .036], [.186, -.198, 0, .012, .012]], side=[0, 0, 1], smooth=1, detail=10, facet=True), lock(n + 'Sole', GOLD2, [[-.066, -.206, 0, .06, .014], [-.01, -.207, 0, .09, .014], [.06, -.207, 0, .1, .012], [.13, -.207, 0, .088, .012], [.192, -.206, 0, .012, .01]], side=[0, 0, 1], smooth=1, detail=6), part(n + 'Heel', 'box', SHOE, (-.034, -.2, 0), size=[.062, .034, .076]),
          cord(n + 'Trim', GOLD, [[-.03, -.13, o * .044], [.03, -.13, o * .046], [.075, -.15, 0], [.03, -.13, -o * .046], [-.03, -.13, -o * .044]], .009, detail=5), star(n + 'Star', (.074, -.14, 0), 1.7, (0, 0, 45), GOLD, GOLD2, STONE)]
    return part(n, 'loft', NAVY2, (0, .22, o * .13), anim=n, detail=12, rings=[[.06, .055, .055], [-.06, .052, .052], [-.15, .05, .046]], children=ch)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ robes: an inner gown with pale stripes, two open overskirts with constellations
IN = [[.14, .25, .31, 0, 0, .27], [.3, .225, .275, 0, 0, .24], [.6, .18, .22, 0, 0, .19], [.9, .135, .175, 0, 0, .14], [1.06, .11, .145, 0, 0, .115]]
P += [loft('gownIn', GREY2, [[.12, .235, .29, 0, 0, .255], [.3, .2, .25, 0, 0, .22], [.6, .16, .2, 0, 0, .17]], detail=20, smooth=1, facet=True, wave=[8, .008]), loft('gown', NAVY, IN, detail=24, smooth=1, facet=True, wave=[6, .01])]
Q = Rings(IN)
for i, (z, y1, w, c) in enumerate(((0, .27, .1, PALE), (.118, .33, .07, GREY), (-.118, .33, .07, GREY))): # stripes down the front, folded over at the hem
    f = lambda y: Q.at(y)[1] * math.sqrt(max(.1, 1 - (z * (.7 + .3 * (1.06 - y)) / Q.at(y)[2]) ** 2)) + .012
    ys = (1.02, .8, .55, y1 + .02, y1 - .03 if i == 0 else y1 - .05); P.append(lock(f'stripe{i}', c, [[f(y), y, z * (.62 + .5 * (1.06 - y)), w * (.62 + .45 * (1.06 - y)) if j < 4 else (.03 if i == 0 else .02), .014] for j, y in enumerate(ys)], side=[0, 0, 1], smooth=1, detail=6))
LOW = [[.17, .335, .425, -.02, 0, .37], [.4, .28, .36, -.014, 0, .31], [.7, .205, .265, -.008, 0, .225], [1.02, .125, .165, 0, 0, .135]]
TOP = [[.5, .3, .405, -.02, 0, .335], [.72, .235, .31, -.012, 0, .26], [.95, .16, .21, -.004, 0, .175], [1.07, .12, .158, 0, 0, .13]]
A0 = 42
for n, R_, a, c, f in (('skirtLow', LOW, A0, BLUE2, '#5f749f'), ('skirtTop', TOP, A0 + 6, BLUE, '#5a6f9e')):
    P += [loft(n, c, R_, detail=16, smooth=1, facet=True, arc=[a, 360 - a], fade=f, fadeAt=[.45, 1]), loft(n + 'In', NAVY2, [[r[0] + .004, r[1] - .008, r[2] - .008, r[3], 0, r[5] - .008] for r in R_], detail=16, smooth=1, arc=[a, 360 - a]), hem(n + 'Hem', GREY, R_[0], a, 360 - a, .0125), hem(n + 'Line', PALE, Rings(R_).at(R_[0][0] + .045), a + 4, 356 - a, .004, .005)]
    for o, s in ((-1, 'L'), (1, 'R')): P.append(cord(n + 'Edge' + s, GREY, [pt(r, o * a, .003) for r in R_], .0115, detail=5, smooth=1))
def sky(n, R_, a, y, k=1): # a small constellation: stars joined by fine lines
    G = Rings(R_); q = lambda da, dy: pt(G.at(y + dy * k), a + da * k, .006); Z = [(-9, .0), (-3, .07), (4, .03), (8, .11), (2, .15)]
    return [cord(n + 'Line', '#b9bdd0', [q(*z) for z in Z], .003, detail=4, smooth=1), cord(n + 'LineB', '#b9bdd0', [q(4, .03), q(10, .0), q(13, .05)], .0028, detail=4, smooth=1)] + [{**star(f'{n}Star{i}', q(*z), .5 + .25 * (i % 2), (0, -a, 0), PALE, GOLD)} for i, z in enumerate(Z)]
for i, (R_, a, y) in enumerate(((LOW, 62, .25), (LOW, -62, .25), (LOW, 100, .24), (LOW, -100, .24), (LOW, 135, .27), (LOW, -135, .27), (TOP, 66, .57), (TOP, -66, .57), (TOP, 106, .57), (TOP, -106, .57))): P += sky(f'sky{i}', R_, a, y, 1 if i < 6 else .9)
# the back: one long panel with golden stars
P += [loft('backPanel', '#36487a', [[.24, .36, .2, -.03, 0, .41], [.6, .25, .17, -.014, 0, .285], [1.03, .13, .12, 0, 0, .15]], detail=6, smooth=1, arc=[118, 242], fade='#6d84b2', fadeAt=[.4, 1]), cord('backHem', GREY, [[-.03 + .413 * math.cos(math.radians(a)), .24 - .05 * (1 - abs(a - 180) / 62), .203 * math.sin(math.radians(a))] for a in range(118, 243, 31)], .013, detail=5, smooth=1)]
for i, (y, s) in enumerate(((.74, 3.0), (.6, 1.4), (.42, 3.0), (.3, 1.4))): b = -.03 - .413 + (y - .24) * .345; P.append(star(f'backStar{i}', (b + .012 - .008, y, 0), s, (0, 180, 0), GOLD, GOLD2, STONE if i % 2 == 0 else None))
# belts, hanging gems
P += [loft('belt', BELT, [[1.035, .128, .166, 0, 0, .139], [1.095, .122, .158, 0, 0, .13]], detail=18, smooth=1), ring('beltLo', GOLD2, 1.036, .13, .168, .004, back=.141, detail=4, seg=18), ring('beltHi', GOLD2, 1.095, .124, .16, .004, back=.132, detail=4, seg=18), star('buckle', (.136, 1.06, .0), 2.7, (0, 0, 0), GOLD, GOLD2, STONE)]
P += [cord('beltSlant', BELT, [[.13, 1.05, .03], [.15, 1.0, -.06], [.12, .955, -.15], [.02, .94, -.2]], .017, detail=6), cord('backRope', GREY2, [[-.12, 1.03, .12], [-.165, .965, .06], [-.18, .945, 0], [-.165, .965, -.06], [-.12, 1.03, -.12]], .009, detail=6), star('backBeltStar', (-.142, 1.06, 0), 1.7, (0, 180, 0), GOLD, GOLD2, STONE), star('backRopeStar', (-.185, .945, 0), 1.5, (0, 180, 0), GOLD, GOLD2, STONE)]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [cord('backCross' + s, BELT, [[-.14, 1.03, o * .11], [-.18, .92, o * .03], [-.19, .87, -o * .05]], .014, detail=6), group('gems' + s, (.115, 1.05, o * .115), [star('gemA' + s, (.03, -.1, o * .006), 1.35, (0, -20 * o, 0), GOLD, GOLD2, STONE), star('gemB' + s, (.036, -.155, o * .008), 1.1, (0, -20 * o, 0), GOLD, GOLD2, STONE), lock('gemRibbon' + s, BLUE, [[.034, -.17, o * .008, .02, .01], [.052, -.26, o * .012, .034, .01], [.06, -.33, o * .014, .02, .01]], side=[0, 0, 1], smooth=1, detail=4), gem('gemDrop' + s, STONE, (.062, -.37, o * .014), .027, 1.9, .7, glow=.35), cord('gemCord' + s, GREY, [[.0, .02, 0], [.022, -.05, o * .004], [.03, -.1, o * .006]], .005, detail=4)], anim='sway', sway=.35)]
# ------------------------------------------------------------------ chest, collar and the pointed double cape
B = [[1.03, .112, .146, 0, 0, .118], [1.12, .102, .135, 0, 0, .104], [1.25, .108, .15, 0, 0, .108], [1.34, .1, .155, 0, 0, .108], [1.4, .075, .13, -.004, 0, .088], [1.45, .05, .07, -.004, 0, .06]]
P += [loft('tunic', NAVY, B, detail=20, smooth=1, facet=True), loft('neck', SK, [[1.42, .04, .045, -.004], [1.55, .034, .036, 0]], detail=12, glow=.25), loft('collar', NAVY2, [[1.43, .055, .07, -.004, 0, .064], [1.5, .056, .062, -.004, 0, .064]], detail=12, smooth=1, facet=True)]
CP = [[1.2, .185, .335, -.02, 0, .235], [1.3, .15, .28, -.016, 0, .19], [1.39, .1, .19, -.012, 0, .135], [1.43, .066, .11, -.01, 0, .09]]
CU = [[1.32, .145, .27, -.018, 0, .2], [1.4, .102, .18, -.014, 0, .14], [1.45, .064, .098, -.01, 0, .09], [1.475, .058, .078, -.01, 0, .078]]
for n, R_, a, wv in (('capeLow', CP, 30, [4, .03]), ('capeTop', CU, 24, [4, .026])):
    P += [loft(n, BLUE, R_, detail=24, smooth=1, facet=True, arc=[a, 360 - a], wave=wv), cord(n + 'Hem', GREY, [[R_[0][3] + ((R_[0][1] if math.cos(b) > 0 else R_[0][5]) + wv[1] * math.cos(4 * b)) * math.cos(b), R_[0][0] + wv[1] * .5 * math.cos(4 * b), (R_[0][2] + wv[1] * math.cos(4 * b)) * math.sin(b)] for b in [math.radians(a + (360 - 2 * a) * i / 40) for i in range(41)]], .0115, detail=4, smooth=1)]
    for o, s in ((-1, 'L'), (1, 'R')): P.append(cord(n + 'Edge' + s, GREY, [pt(r, o * a, .003) for r in R_], .009, detail=4, smooth=1))
P += [cord('capeLine', PALE, [pt([1.245, .176, .318, -.018, 0, .222], a, .012 * math.cos(math.radians(4 * a))) for a in range(38, 323, 12)], .0038, detail=4, smooth=1)]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [star('capeStar' + s, (.15, 1.25, o * .108), 1.6, (0, -30 * o, 0), GOLD, GOLD2, STONE), group('braid' + s, (.15, 1.23, o * .108), [cord('braidCord' + s, GREY2, [[0, 0, 0], [.008, -.06, 0], [.012, -.11, 0]], .008, detail=5), gem('braidGem' + s, STONE, (.014, -.15, 0), .02, 1.9, .7, glow=.35), gem('braidCap' + s, GOLD, (.014, -.118, 0), .012, 1)], anim='sway', sway=.3)]
P += [cord('chestRope', GREY2, [[.122, 1.24, .1], [.13, 1.19, .05], [.132, 1.175, 0], [.13, 1.19, -.05], [.122, 1.24, -.1]], .006, detail=5)]
# ------------------------------------------------------------------ head: an old wizard with a long beard and a bent, starry hat
hd = painted_head('mage')
for q in hd:
    if q['name'].startswith('brow'): q['points'] = [[a[0] * 1.04, a[1] - .003 + abs(a[0]) * .05, a[2] * 2.3] for a in q['points']]; q['lift'] = .012
hd += [loft('hairBack', HAIR3, [[-.12, .04, .09, -.03, 0, .12], [-.05, .08, .118, -.012, 0, .145], [.03, .11, .132, -.004, 0, .158], [.12, .128, .136, -.003, 0, .158]], detail=12, facet=True, smooth=1, arc=[70, 290]), loft('crown', HAIR, [[.08, .126, .135, -.002, 0, .155], [.14, .12, .13, -.003, 0, .15]], detail=12, facet=True, smooth=1)]
for o, s in ((-1, 'L'), (1, 'R')):
    L = lambda n, c, pts, **k: lock(n + s, c, [[q[0], q[1], o * q[2], *q[3:]] for q in pts], out=(0, 0, 0), **k)
    hd += [L('templeA', HAIR2, [[.09, .12, .05, .06, .03], [.102, .06, .092, .056, .03], [.08, .0, .118, .05, .028], [.066, -.06, .122, .044, .026], [.06, -.13, .12, .03, .02], [.065, -.17, .13, .003, .003]]), L('templeB', HAIR, [[.05, .12, .11, .06, .03], [.05, .04, .138, .06, .032], [.03, -.04, .142, .056, .03], [.02, -.12, .15, .044, .024], [.02, -.17, .178, .03, .018], [.034, -.19, .206, .003, .003]]),
           L('templeC', HAIR2, [[.0, .1, .135, .06, .03], [-.01, .02, .152, .06, .03], [-.02, -.07, .158, .056, .028], [-.03, -.15, .17, .042, .022], [-.026, -.2, .2, .028, .016], [-.01, -.225, .23, .003, .003]]),
           L('moustache', HAIR2, [[.106, -.066, .0, .03, .026], [.112, -.071, .026, .042, .03], [.1, -.084, .056, .036, .026], [.088, -.08, .082, .02, .014], [.08, -.062, .098, .003, .003]], smooth=2), L('beardSide', HAIR, [[.04, -.02, .102, .036, .016], [.062, -.07, .094, .06, .03], [.086, -.13, .074, .08, .04], [.096, -.2, .05, .066, .034], [.096, -.27, .026, .003, .003]])]
hd += [lock('beardTop', HAIR2, [[.09, -.084, 0, .1, .034], [.1, -.12, 0, .165, .056], [.108, -.18, 0, .165, .066], [.106, -.25, 0, .12, .058], [.1, -.31, 0, .05, .04]], side=[0, 0, 1], smooth=2, detail=8, facet=True)] + [lock(f'beardLock{i}', c, [[.112, -.08 - abs(z) * .2, z * .8, w * .5, .016], [.136 - abs(z) * .5, -.14, z * 1.15, w, .022], [.138 - abs(z) * .6, -.21, z * 1.05, w * .85, .02], [.118, y, z * .6, .003, .003]], side=[0, 0, 1], smooth=2, detail=6) for i, (z, w, y, c) in enumerate(((-.056, .05, -.29, HAIR), (-.02, .046, -.33, HAIR2), (.018, .05, -.31, HAIR), (.054, .05, -.28, HAIR2)))]
hat = []
HB = [[-.125, .215, .4, .01, 0, .335], [-.068, .195, .29, .004, 0, .25], [-.015, .165, .19, 0, 0, .18], [.0, .14, .146, 0, 0, .154]]
hat += [loft('hatBrim', BLUE2, HB, detail=20, smooth=1, facet=True, arc=[0, 360], wave=[2, .04], fade='#4a5f94', fadeAt=[0, 1]), loft('hatBrimIn', NAVY2, [[r[0] - .007, *r[1:]] for r in HB], detail=20, smooth=1, arc=[0, 360], wave=[2, .04]), wavy('hatEdge', GREY, -.127, .217, .402, [2, .04], .0115, back=.337, cx=.01), wavy('hatLine', PALE, -.0935, .205, .348, [2, .024], .004, back=.297, cx=.008),
        part('hatCone', 'tube', BLUE2, points=[[0, -.01, 0, .152], [0, .06, 0, .136], [-.006, .13, .002, .108], [-.03, .185, -.004, .078], [-.085, .205, -.05, .058], [-.15, .175, -.11, .044], [-.205, .11, -.165, .028], [-.245, .02, -.21, .003]], radius=.1, detail=9, smooth=2, facet=True), loft('hatBand', GREY, [[-.004, .154, .156, 0, 0, .16], [.05, .143, .146, -.001, 0, .15]], detail=14, smooth=1, facet=True), star('hatStar', (.128, .03, -.09), 3.0, (0, 36, -10), GOLD, GOLD2, STONE), star('hatStarB', (.126, .03, -.09), 1.9, (45, 36, 0), GOLD2, GOLD2)]
for i, (x, y, z, a, s) in enumerate(((.116, .1, .06, -28, 1.0), (-.02, .11, .118, -100, 1.1), (-.12, .08, -.05, 160, 1.3), (-.1, .13, .05, -150, .9), (.05, .12, -.098, 66, .8))): hat.append(star(f'hatSpark{i}', (x, y, z), s, (0, a, 0), '#8fa9dc', '#6f8cc8'))
for i in range(6): # stars on the brim
    a = math.radians(30 + i * 60); hat.append(star(f'brimStar{i}', (.01 + (.26 if math.cos(a) < 0 else .19) * math.cos(a), -.066 + .008 * math.cos(2 * a), .3 * math.sin(a)), .8, (0, -math.degrees(a), 62), PALE, GOLD))
hd.append({'name': 'hat', 'pos': R([-.024, .126, 0]), 'rot': [0, 0, 18], 'children': hat})
P.append(group('head', (0, 1.62, 0), hd, rot=[0, 0, 12], anim='head'))
P.append(group('beardTail', (.09, 1.325, 0), [star('beardStar', (.03, 0, 0), 2.1, (0, 0, 0), GOLD, GOLD2, STONE), loft('beardRing', GOLD2, [[-.014, .024, .028], [.014, .026, .032]], detail=8, smooth=1), lock('beardEnd', HAIR2, [[.0, .02, 0, .04, .034], [.012, -.05, 0, .076, .044], [.02, -.11, 0, .07, .036], [.02, -.17, .006, .034, .02], [.018, -.205, .012, .003, .003]], side=[0, 0, 1], smooth=2, detail=8, facet=True), lock('beardEndB', HAIR, [[.0, .01, .0, .03, .024], [.008, -.06, -.026, .04, .03], [.014, -.13, -.028, .026, .018], [.018, -.17, -.02, .003, .003]], side=[0, 0, 1], smooth=1, detail=6)], anim='sway', sway=.2))
P += [dict(g, pos=[-.01, 1.62, 0]) for g in long_hair((HAIR, HAIR2), HAIR3, 1.62, (1.1, 1.06, 1.12, 1.05, 1.1, 1.04, 1.11, 1.12, 1.07, 1.1), .42, .95, .088, 1.12)]
# ------------------------------------------------------------------ arms: wide starry sleeves over dark ones
def arm(sd):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd
    UP = [[-.262, .098, .092, -.012, 0, .115], [-.16, .08, .077, -.006, 0, .088], [-.05, .066, .064, 0, 0, .068], [.02, .045, .044]]
    LO = [[-.455, .155, .138, -.03, 0, .22], [-.36, .13, .118, -.022, 0, .168], [-.25, .1, .094, -.012, 0, .118]]
    UP[-1] = [*UP[-1], 0, 0, .046]
    ch = [loft(n + 'Fore', NAVY2, [[-.26, .034, .034], [-.36, .034, .033], [-.46, .03, .029]], detail=12), loft(n + 'Under', NAVY, [[-.47, .036, .035], [-.44, .04, .039], [-.4, .036, .035]], detail=12, facet=True, smooth=1),
          loft(n + 'SleeveUp', BLUE2, UP, detail=12, smooth=1, facet=True), loft(n + 'SleeveLow', BLUE, LO, detail=12, smooth=1, facet=True, arc=[0, 360], below=True, fade='#98a0b8', fadeAt=[.3, .55]), loft(n + 'SleeveIn', NAVY2, [[r[0] + .003, r[1] - .007, r[2] - .007, r[3], 0, r[5] - .007] for r in LO], detail=12, smooth=1, arc=[0, 360], below=True), egg(n + 'SleeveElbow', BLUE2, (-.012, -.262, 0), (.106, .06, .094), 10, facet=True, below=True),
          cord(n + 'Hem', GREY, [pt(LO[0], a, .001) for a in range(0, 361, 24)], .012, detail=5, smooth=1, below=True), cord(n + 'Line', PALE, [pt(Rings(LO).at(-.415), a, .004) for a in range(0, 361, 24)], .004, detail=4, smooth=1, below=True), cord(n + 'LineB', GREY, [pt(Rings(LO).at(-.325), a, .004) for a in range(0, 361, 24)], .008, detail=4, smooth=1, below=True),
          lock(n + 'Drop', '#98a0b8', [[-.2, -.41, 0, .18, .012], [-.24, -.48, 0, .14, .012], [-.275, -.57, 0, .004, .004]], side=[0, 0, 1], smooth=1, detail=4, below=True), lock(n + 'DropRim', GREY, [[-.202, -.41, 0, .2, .007], [-.243, -.485, 0, .162, .007], [-.282, -.595, 0, .004, .004]], side=[0, 0, 1], smooth=1, detail=4, below=True)]
    ch += [star(f'{n}Star{i}', pt(Rings(UP).at(y), a * o, .006), s, (0, -a * o, 0), PALE, GOLD) for i, (y, a, s) in enumerate(((-.12, 90, .8), (-.19, 60, .6), (-.2, 125, .7)))] + [star(n + 'Clasp', pt(Rings(UP).at(-.235), 90 * o, .01), 1.6, (0, -90 * o, 0), GOLD, GOLD2, STONE)]
    return part(n, 'loft', NAVY, (0, 1.355, o * .15), anim=n, rot=[-o * 17, 0, 0], detail=12, rings=[[.03, .02, .02, 0, -o * .01], [0, .036, .036], [-.1, .037, .036], [-.26, .034, .034]], children=ch + hand(n, sd, -.5, SK, None, 0.94))
P += [arm('L'), arm('R')]
def calm(L):
    for p in L:
        if p['name'].startswith('hair') and p.get('anim') == 'sway': p['hangMax'] = 24
        calm(p.get('children', []))
calm(P)
for s in 'LR': hang(P, [f'arm{s}Drop', f'arm{s}DropRim'], .4)
P = rebody(P, SK, 'm', body=[[r[0] - .092, *r[1:]] for r in M_TORSO], dy=-.095, head=1.585, chin=11)  # v59
save({'id': 'hero_mage', 'note': "The anime Mage, made by tools/gen_mage.py. +X is forward, +Z is the character's right, +Y is up.", 'merge': True, 'rig': {'elbow': .262, 'waist': 1.03}, 'quiverSocket': {'pos': [-.3, 1.2, .1], 'rot': [-18, 0, 8]}, 'parts': P})
