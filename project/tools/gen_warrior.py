"""Writes data/models/hero_warrior.json (the anime Warrior):   python3 tools/gen_warrior.py
It replaces edits made to that file in the Model editor. Measured on the concept picture: 1.92 m to the top of the hair."""
from anime_kit import *
from base_body import rebody
HAIR, HAIR2, HAIR3 = '#393435', '#524c4e', '#292526'
BLACK, BLACK2, SIL, SIL2, SIL3, BRASS, WHITE, WHITE2, SOCK = '#2d282b', '#423b3f', '#a39f9f', '#cdcaca', '#6b6566', '#8b7a62', '#f3f0f6', '#d2cbda', '#dcd6e2'
SK = '#fadbca'; P = []; B = Rings(F_TORSO)
def leg(sd):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd; S = face_side(o); G = Rings(sided(F_LEG, o))
    foot = [ # an armoured shoe: silver plates over black, a steel heel
        loft(n + 'FootTop', BLACK, [[-.165, .03, .034, .045, 0, .02], [-.13, .05, .037, .026, 0, .04], [-.085, .05, .037, .01, 0, .046], [-.03, .04, .0375, 0, 0, .042], [.03, .0385, .038, 0, 0, .0415]], detail=12, facet=True, smooth=1),
        lock(n + 'Shoe', SIL, [[-.046, -.03, 0, .03, .03], [-.05, -.055, 0, .06, .04], [-.034, -.088, 0, .068, .052], [-.004, -.128, 0, .07, .05], [.03, -.168, 0, .076, .054], [.066, -.192, 0, .076, .05], [.104, -.206, 0, .062, .038], [.144, -.216, 0, .034, .022], [.178, -.2215, 0, .004, .006]], side=[0, 0, 1], smooth=1, detail=8, facet=True),
        cord(n + 'Heel', SIL3, [[-.045, -.085, 0, .024], [-.054, -.125, 0, .0165], [-.053, -.18, 0, .0095], [-.049, -.2275, 0, .0065]], .02, detail=8), lock(n + 'Sole', BLACK, [[-.05, -.09, 0, .05, .01], [-.018, -.135, 0, .056, .01], [.026, -.19, 0, .07, .01], [.068, -.219, 0, .078, .01], [.116, -.2265, 0, .06, .008], [.176, -.2275, 0, .01, .006]], side=[0, 0, 1], smooth=2, detail=6),
        *leaf(n + 'ToePlate', SIL2, [[.03, -.128, 0, .058], [.066, -.158, 0, .066], [.106, -.184, 0, .046], [.142, -.203, 0, .004]], [0, 0, 1], SIL3, .012, .008), *leaf(n + 'Instep', SIL2, [[.032, -.04, 0, .05], [.046, -.076, 0, .062], [.062, -.112, 0, .05], [.086, -.15, 0, .004]], [0, 0, 1], SIL3, .012, .008),
        loft(n + 'AnkleBand', SIL, [[-.026, .046, .0445, 0, 0, .049], [.004, .044, .043, 0, 0, .0465], [.022, .05, .048, 0, 0, .053]], detail=8, smooth=1, facet=True), star(n + 'AnkleStar', (.05, .0, 0), 1.25, (0, 0, 0), SIL2, SIL3),
        *leaf(n + 'WingA', SIL2, [[-.012, -.012, o * .044, .034], [-.045, .02, o * .054, .034], [-.09, .06, o * .06, .003]], [0, .8, .3 * o], SIL3, .01, .006), *leaf(n + 'WingB', SIL, [[-.012, -.034, o * .042, .03], [-.05, -.016, o * .052, .028], [-.092, .012, o * .056, .003]], [0, .8, .3 * o], SIL3, .01, .006),
        *leaf(n + 'WingC', SIL2, [[-.012, -.012, -o * .044, .034], [-.045, .02, -o * .05, .034], [-.085, .055, -o * .052, .003]], [0, .8, -.3 * o], SIL3, .01, .006), cross(n + 'FootStud', (.012, -.1, o * .042), .8, S, BRASS)]
    ch = [loft(n + 'Thigh', SK, [G.at(y, .0012) for y in (.06, 0, -.06, -.115)], detail=18, glow=.25), *G.strap(n + 'StockTop', SOCK, -.135, .025, .003), *G.strap(n + 'Garter', BLACK, -.1, .026, .006, SIL3), star(n + 'GarterStar', G.on(-.088, o * 38, .012), 1.3, (0, -38 * o, 0), SIL2, SIL3), cord(n + 'GarterCord', BLACK, [G.on(.05, o * 30, .012), G.on(-.02, o * 34, .008), G.on(-.08, o * 38, .008)], .006, detail=5), cord(n + 'GarterDrop', BLACK, [G.on(-.1, o * 62, .008), G.on(-.15, o * 66, .006)], .007, detail=5),
          # greaves: black leather, a pointed knee plate, shin plates
          G.shell(n + 'Greave', BLACK, (-.76, -.7, -.62, -.53, -.455), .007, 14, facet=True, smooth=1), loft(n + 'GreaveTop', SIL, [G.at(-.5, .01), [-.462, *[q + .017 for q in G.at(-.462)[1:3]], *G.at(-.462)[3:5], G.at(-.462)[5] + .017], [-.448, *[q + .02 for q in G.at(-.448)[1:3]], *G.at(-.448)[3:5], G.at(-.448)[5] + .02]], detail=8, smooth=1, facet=True),
          *leaf(n + 'KneePlate', SIL2, [[.03, -.535, o * .018, .02], [.052, -.5, o * .018, .074], [.06, -.455, o * .017, .064], [.05, -.395, o * .015, .004]], [0, 0, 1], SIL3, .014, .01, below=True), star(n + 'KneeStar', (.066, -.48, o * .018), 1.0, (0, 0, 0), BLACK, BLACK2, SIL2),
          *[q for i, (a, up_) in enumerate(((75, .03), (-75, .025), (180, .02))) for q in leaf(f'{n}TopSpike{i}', SIL, [G.on(-.49, a * o, .014) + [.05], G.on(-.455, a * o, .022) + [.046], [*[c * (1.12 if j != 1 else 1) for j, c in enumerate(G.on(-.455 + 0, a * o, .024))][:1], -.445 + up_, G.on(-.455, a * o, .03)[2], .004]], [-math.sin(math.radians(a * o)), 0, math.cos(math.radians(a))], SIL3, .02, .007, below=True)],
          *leaf(n + 'Shin', SIL, [[.034, -.55, o * .02, .03], [.036, -.6, o * .02, .04], [.028, -.66, o * .017, .034], [.018, -.73, o * .015, .004]], [0, 0, 1], SIL3, .012, .008), *leaf(n + 'Calf', SIL, [G.on(-.56, 85 * o, .01) + [.03], G.on(-.61, 85 * o, .012) + [.044], G.on(-.66, 85 * o, .012) + [.036], G.on(-.72, 85 * o, .01) + [.004]], [1, 0, 0], SIL3, .01, .007), cross(n + 'ShinCross', (.045, -.595, o * .02), .7, (0, 0, -6), BRASS),
          group(n + 'FootPart', (-.02, -.755, o * .014), foot, rot=[o * 7, 0, 0])]
    return part(n, 'loft', SOCK, (0, .98, o * .086), anim=n, rot=[-o * 7.2, 0, 0], detail=18, rings=G.rows[::-1], children=ch)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ body: a black corset with a pale middle, a silver breastplate, belts
P += [loft('briefs', BLACK, [[.93, .05, .06, 0, 0, .075], [.97, .085, .125, 0, 0, .112], [1.02, .1045, .166, 0, 0, .134], [1.075, .1045, .16, 0, 0, .126], [1.105, .1, .148, 0, 0, .118]], detail=22), loft('bodySkin', SK, F_TORSO, detail=24, glow=.25), loft('neck', SK, [[1.5, .038, .046, -.006], [1.545, .0325, .0345, -.004], [1.63, .034, .035, .004]], detail=14, glow=.25)]
P += [B.shell('belly', '#efe2e2', (1.1, 1.18, 1.25, 1.34), .0025, 8, arc=[-24, 24], glow=.15)]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [B.shell('corset' + s, BLACK, (1.1, 1.135, 1.18, 1.235, 1.285, 1.335), .0055, 8, arc=[22, 72] if o > 0 else [-72, -22], facet=True), cord('corsetIn' + s, SIL, [B.on(y, o * a, .008) for y, a in ((1.12, 34), (1.16, 24), (1.21, 23), (1.26, 28), (1.3, 20), (1.34, 6))], .0055, detail=5), cord('corsetOut' + s, SIL3, [B.on(y, o * 72, .006) for y in (1.11, 1.18, 1.235, 1.285, 1.33)], .0045, detail=4), cord('seam' + s, BLACK2, [B.on(y, o * 48, .008) for y in (1.12, 1.18, 1.24, 1.3, 1.335)], .004, detail=4),
          egg('cup' + s, BLACK, (.06, 1.378, o * .056), (.0565, .053, .0575), 14, facet=True), egg('cupPlate' + s, SIL, (.057, 1.399, o * .058), (.0565, .043, .057), 10, facet=True), cord('cupLine' + s, SIL3, [[.085, 1.352, o * .006], [.114, 1.38, o * .034], [.119, 1.393, o * .064], [.1, 1.4, o * .098], [.072, 1.404, o * .114]], .0045, detail=4), lock('cupPoint' + s, SIL, [[.1, 1.35, o * .012, .022, .012], [.118, 1.374, o * .032, .02, .012], [.123, 1.402, o * .056, .003, .003]], side=[0, .7, -.7 * o], smooth=1),
          cord('halter' + s, BLACK, [[.03, 1.535, o * .024], [.03, 1.5, o * .07], [.036, 1.468, o * .108], [.05, 1.43, o * .116]], .0085, detail=5), cord('halterEdge' + s, SIL3, [[.036, 1.53, o * .018], [.038, 1.498, o * .062], [.045, 1.464, o * .1], [.06, 1.43, o * .108]], .004, detail=4), cord('halterBack' + s, BLACK, [[-.036, 1.53, o * .03], [-.066, 1.47, o * .075], [-.084, 1.41, o * .1], [-.078, 1.35, o * .11]], .0085, detail=5)]
P += [B.shell('backStrap', BLACK, (1.33, 1.365), .006, 14, arc=[68, 292], smooth=1), ring('backStrapEdge', SIL3, 1.329, B.at(1.33, .006)[1] - .008, B.at(1.33, .007)[2], .0035, back=B.at(1.33, .007)[5], detail=4)]
P += leaf('sternum', SIL2, [[.1, 1.375, 0, .02], [.106, 1.345, 0, .05], [.092, 1.3, 0, .036], [.084, 1.235, 0, .004]], [0, 0, 1], SIL3, .014, .008) + [star('sternumStar', (.112, 1.343, 0), 1.1, (0, 0, 0), SIL2, SIL3, BLACK2), loft('collar', BLACK, [[1.51, .043, .052, -.006], [1.53, .039, .044, -.005], [1.572, .0405, .042, -.002]], detail=12, smooth=1, facet=True), ring('collarTop', SIL, 1.573, .0415, .043, .0045, cx=-.002, detail=4), ring('collarLow', SIL, 1.511, .044, .053, .0045, cx=-.006, detail=4), cross('collarCross', (.047, 1.522, 0), 1.35, (0, 0, 10), SIL2, .5)]
def belt(n, c, y, tilt, lean, d, h, trim):
    pt = []
    for i in range(23):
        a = 2 * math.pi * i / 22; yy = y + tilt * math.sin(a) + lean * math.cos(a); q = B.at(max(1.0901, yy), d); w = 1 + max(0, 1.12 - yy) * 1.1; ca = math.cos(a); pt.append([(q[1] if ca > 0 else q[5]) * w * ca, yy, q[2] * w * math.sin(a), h, .012])
    m = lambda k: [[p[0] * 1.03, p[1] + k * h / 2, p[2] * 1.03] for p in pt]
    return [lock(n, c, pt, side=[0, 1, 0], detail=6, smooth=1), cord(n + 'Hi', trim, m(1), .0035, detail=4, smooth=1), cord(n + 'Lo', trim, m(-1), .0035, detail=4, smooth=1)]
P += belt('beltA', BLACK, 1.125, 0, -.012, .014, .036, SIL3) + [star('buckle', (.128, 1.108, 0), 2.1, (0, 0, 0), SIL2, SIL, BLACK2)]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [star('beltStar' + s, (.098, 1.122, o * .092), 1.6, (0, -40 * o, 0), SIL2, SIL, BLACK2), cord('hipBelt' + s, BLACK, [[.122, 1.1, o * .02], [.115, 1.075, o * .09], [.07, 1.05, o * .155], [0, 1.045, o * .185], [-.09, 1.06, o * .15]], .017, detail=6), cord('hipBeltEdge' + s, SIL, [[.13, 1.085, o * .02], [.123, 1.058, o * .095], [.076, 1.032, o * .165], [0, 1.027, o * .197], [-.095, 1.044, o * .16]], .0055, detail=4), star('hipStar' + s, (.055, 1.052, o * .178), 1.2, (0, -65 * o, 0), SIL2, SIL3)]
# tabards, front and back, with a silver cross
for n, x, k, ys, w, sw in (('tabard', .128, 1, (1.085, .95, .82, .735, .69), .074, .12), ('tabardBack', -.14, -1, (1.1, .95, .84, .79, .755), .1, .2)):
    t = [[k * q, y - ys[0], 0, w * f] for y, q, f in zip(ys, (0, .022, .032, .034, .034) if k > 0 else (0, .1, .165, .19, .21), (.85, 1, 1.06, 1.0, .05))]
    P.append(panel(n, (x, ys[0], 0), t, (0, 0, 1), sw, BLACK, BLACK2, SIL, .012, .02, lambda at, n=n, k=k: [cross(n + 'Cross', at(.62, 0, .006), 1.7, (0, 0 if k > 0 else 180, 0), SIL2), *[cord(n + f'Line{q}', SIL3, [at(v, q * .72) for v in (.02, .25, .5, .72)], .003, detail=4, smooth=1) for q in (-1, 1)]]))
# the skirt of white feathers: three rows, open in front
def feathers(lo, hi):
    F = []
    for r, (cnt, y0, ln, sp, w) in enumerate(((16, .99, .38, .225, .076), (17, 1.025, .275, .18, .07), (15, 1.055, .17, .12, .062))):
        for i in range(cnt):
            a = 44 + (272 / (cnt - 1)) * i; t = abs(a - 180) / 136 # t: 0 behind, 1 at the front edges
            if not lo <= a < hi: continue
            c, q = math.cos(math.radians(a)), math.sin(math.radians(a)); L = ln * (1.12 - .42 * t ** 2.2); S_ = sp * (1.05 - .25 * t * t); X = lambda k, y: [(.112 if c > 0 else .135) * c + c * k * .95, y, .172 * q + q * k]
            F.append(lock(f'feather{r}_{i}', WHITE if (i + r) % 2 else '#e3dde9', [[*X(0, y0), w * .5, .012], [*X(S_ * .38, y0 - L * .28), w * .95, .016], [*X(S_ * .74, y0 - L * .66), w, .013], [*X(S_, y0 - L), .004, .004]], side=[-q, 0, c], smooth=1, detail=4, fade='#b9b0c4', fadeAt=[.62 - .1 * r, 0]))
    return F
for n, lo, hi, x, z in (('R', 0, 130, 0, .17), ('B', 130, 230, -.13, 0), ('L', 230, 360, 0, -.17)):
    P.append(group('featherSkirt' + n, (x, 1.05, z), [dict(f, points=[[p[0] - x, p[1] - 1.05, p[2] - z, *p[3:]] for p in f['points']]) for f in feathers(lo, hi)], anim='sway', sway=.22))
for o, s in ((-1, 'L'), (1, 'R')): # the long black trains with pale crossed ends
    P.append(panel('train' + s, (-.075, 1.04, o * .17), [[0, 0, 0, .08], [-.05, -.2, o * .07, .11], [-.095, -.44, o * .135, .14], [-.12, -.6, o * .165, .15], [-.135, -.7, o * .18, .11], [-.145, -.8, o * .19, .004]], (.7, 0, -.72 * o), .5, BLACK, BLACK2, SIL3, .016, .03,
        lambda at, o=o, s=s: [cross('trainCross' + s, at(.72, 0, .007), 2.0, (0, -46 * o, 0), BLACK), cord('trainLine' + s, SIL3, [at(.5, -1), at(.58, -.4), at(.545, 0), at(.58, .4), at(.5, 1)], .0045, detail=4, smooth=1)], dict(fade='#b5abb8', fadeAt=[.6, .74])))
# ------------------------------------------------------------------ head: dark hair in a high ponytail with a silver cross
hd = painted_head('warrior') + parted_hair(HAIR, HAIR2, HAIR3, True)
for o, s in ((-1, 'L'), (1, 'R')):
    L = lambda n, c, pts: lock(n + s, c, [[q[0], q[1], o * q[2], *q[3:]] for q in pts], out=(0, 0, 0))
    hd += [L('sweepUpA', HAIR2, [[-.02, -.06, .125, .05, .02], [-.07, .02, .128, .07, .028], [-.12, .09, .1, .066, .03], [-.17, .15, .03, .04, .03]]), L('sweepUpB', HAIR, [[-.08, -.1, .08, .05, .02], [-.13, -.01, .085, .066, .026], [-.165, .08, .055, .056, .03], [-.18, .15, .015, .04, .03]]), L('sweepTop', HAIR2, [[.0, .218, .02, .06, .03], [-.07, .213, .06, .08, .03], [-.13, .185, .055, .07, .03], [-.17, .16, .02, .04, .03]]),
           L('templeFill', HAIR3, [[.03, .16, .112, .08, .02], [.022, .1, .124, .085, .022], [.01, .04, .122, .06, .02], [.0, -.005, .116, .003, .003]]), L('sideLock', HAIR2, [[.03, .08, .14, .05, .028], [.02, .0, .148, .052, .028], [.024, -.07, .138, .034, .02], [.04, -.13, .134, .022, .014], [.036, -.2, .144, .003, .003]]), L('sideTuft', HAIR, [[-.02, .08, .14, .05, .02], [-.03, .01, .158, .04, .02], [-.02, -.05, .178, .003, .003]])]
hd += [loft('hairTie', BLACK, [[-.03, .04, .04], [.03, .036, .036]], (-.155, .15, 0), detail=10, smooth=1, rot=[0, 0, 48])]
closer(hd)
P.append(group('head', (0, 1.695, 0), hd, rot=[0, 0, 11], anim='head'))
T_ = [[0, 0], [-.03, .07], [-.085, .1], [-.15, .06], [-.185, -.08], [-.19, -.28], [-.21, -.46], [-.255, -.62], [-.285, -.74], [-.25, -.84]]
tail = []
for i, (dx, dz, w, th, ln, ph, c) in enumerate(((.0, .0, .15, .13, .92, .0, HAIR3), (-.035, .04, .1, .06, .95, 1.0, HAIR2), (-.035, -.04, .1, .06, 1.0, 2.2, HAIR), (.03, .05, .09, .07, .86, 3.0, HAIR), (.03, -.05, .09, .07, .82, 4.1, HAIR2), (-.055, .0, .085, .06, .98, 5.0, HAIR), (.0, .078, .06, .06, .74, 1.7, HAIR2), (.0, -.078, .06, .06, .7, 2.9, HAIR), (.05, .02, .06, .05, .68, 3.7, HAIR2), (-.06, .045, .05, .045, 1.03, .6, HAIR), (-.06, -.05, .05, .045, .9, 1.9, HAIR2))):
    pts = []
    for j, (x, y) in enumerate(T_):
        x *= .7; g = min(1, j / 3); q = max(0, (j - 3) / 6); k = 1 - .45 * q
        pts.append([x + dx * g * (1 + .7 * q) + .035 * q * math.sin(j * 1.9 + ph), y * (ln if y < 0 else 1), dz * g * (1 + .9 * q) + .05 * q * math.sin(j * 1.7 + ph * 1.7), w * (.42 + .58 * g) * k if j < 9 else .003, th * (.5 + .5 * g) * k if j < 9 else .003])
    tail.append(lock(f'tail{i}', c, pts, side=[0, 0, 1], smooth=2, detail=6, facet=i > 0))
tail += [cross('hairCross', (-.2, -.04, 0), 2.6, (0, 180, 6), SIL2, .5), cross('hairCrossB', (-.194, -.04, 0), 2.95, (0, 180, 6), SIL3, .3)] + [lock(f'hairRibbon{q}', '#d9d3d8', [[-.2, -.07, k * .008, .022, .008], [-.226, -.15, k * .03, .032, .008], [-.226, -.25, k * .042, .036, .007], [-.226, -.31, k * .046, .004, .004]], side=[0, 0, 1], detail=4, smooth=1) for k, q in ((1, 'A'), (-1, 'B'))]
P.append(group('ponytailHair', (-.14, 1.845, 0), tail, anim='sway', sway=.3))
# ------------------------------------------------------------------ arms: pauldrons with feathers, spiked gauntlets, fingerless gloves
def arm(sd):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd; S = face_side(o); Y = [0, 0, o]
    A = Rings([[*r, *([0] * (5 - len(r))), r[1]] for r in F_FORE]); U = Rings([[-.26, .029, .029, 0, 0, .029], [-.16, .0325, .032, 0, 0, .0325], [-.08, .0365, .0355, 0, 0, .0365]])
    ch = [loft(n + 'Fore', SK, F_FORE, detail=14, glow=.25), *U.strap(n + 'Band', BLACK, -.17, .055, .006, SIL3),
          egg(n + 'Dome', BLACK, (0, .004, o * .012), (.066, .05, .056), 10, facet=True), *leaf(n + 'PlateTop', SIL2, [[0, .062, -o * .022, .05], [0, .058, o * .024, .09], [0, .026, o * .066, .078], [0, -.02, o * .088, .004]], [1, 0, 0], SIL3, .026, .012), star(n + 'PlateStar', (0, .03, o * .076), 1.35, (0, -90 * o, 38 * 0), SIL2, SIL3, BLACK2)]
    for k, q in ((1, 'A'), (-1, 'B')):
        ch += [*leaf(n + 'PlateSide' + q, SIL, [[k * .03, .05, o * .0, .04], [k * .058, .02, o * .022, .054], [k * .07, -.024, o * .036, .044], [k * .066, -.066, o * .046, .004]], [.3 * k, 0, o], SIL3, .022, .009), *leaf(n + 'PlateSpike' + q, SIL2, [[k * .036, .04, o * .02, .03], [k * .056, .07, o * .034, .028], [k * .07, .11, o * .042, .003]], [0, .3, o], SIL3, .018, .006)]
    ch += leaf(n + 'PlateLow', BLACK, [[0, -.012, o * .05, .07], [0, -.046, o * .066, .08], [0, -.08, o * .07, .06], [0, -.104, o * .066, .004]], [1, 0, 0], SIL, .022, .012)
    for i, a in enumerate((-62, -34, -8, 20, 48, 74)): # feathers under the pauldron (0 = outwards)
        r = math.radians(a); d = [math.sin(r), 0, o * math.cos(r)]; ch.append(lock(f'{n}Feather{i}', WHITE if i % 2 else '#e6e1ec', [[d[0] * .04, -.05, d[2] * .044, .03, .012], [d[0] * .056, -.1, d[2] * .062, .046, .013], [d[0] * .064, -.145, d[2] * .074, .04, .01], [d[0] * .07, -.19 + .012 * (i % 2), d[2] * .086, .003, .003]], side=[-d[2], 0, d[0]], smooth=1, detail=4, fade=WHITE2, fadeAt=[1, 0]))
    ch += [A.shell(n + 'Gauntlet', BLACK, (-.485, -.44, -.39, -.33, -.285), .008, 12, facet=True, smooth=1, below=True), ring(n + 'GauntletTop', SIL3, -.284, .0385, .038, .0045, detail=4), *leaf(n + 'Elbow', BLACK, [[-.02, -.33, o * .022, .06], [-.026, -.27, o * .03, .066], [-.03, -.195, o * .042, .004]], [1, 0, .3 * o], SIL3, .026, .008, below=True),
           *leaf(n + 'PlateA', SIL2, [[.0, -.4, o * .034, .054], [.0, -.34, o * .04, .074], [.0, -.29, o * .048, .058], [.0, -.215, o * .076, .004]], [1, 0, 0], SIL3, .026, .009, below=True), *leaf(n + 'PlateB', SIL, [[.0, -.33, o * .036, .056], [.0, -.4, o * .038, .066], [.0, -.45, o * .034, .05], [.0, -.505, o * .03, .004]], [1, 0, 0], SIL3, .026, .009, below=True),
           *leaf(n + 'PlateC', SIL, [[.034, -.385, o * .014, .034], [.042, -.335, o * .022, .04], [.052, -.28, o * .036, .003]], [.3, 0, o], SIL3, .02, .007, below=True), star(n + 'GauntletStar', (.0, -.385, o * .056), 1.0, S, SIL2, SIL3), *A.strap(n + 'WristBand', SIL, -.49, .022, .01, SIL3), *hand(n, sd, -.515, SK, BLACK)]
    return part(n, 'loft', SK, (0, 1.46, o * .143), anim=n, rot=[-o * 17, 0, 0], detail=14, glow=.25, rings=sided(F_ARM, o), children=ch)
P += [arm('L'), arm('R')]
P = fuller(P, F_TORSO, ((.06, 1.378, .056), (.0565, .053, .0575)), SK)  # a healthy figure: chest, ribs, back
for s in 'LR': hang(P, 'sideLock' + s, .3, hangMax=28); hang(P, [f'arm{s}Feather{i}' for i in range(6)], .3, f'arm{s}Feathers', [0, -.05, 0])
P = rebody(P, SK, body=F_TORSO, cup=((.06, 1.378, .056), (.0565, .053, .0575)), top=((3, 1.392), (18, 1.425), (35, 1.44), (60, 1.442), (85, 1.426), (104, 1.41)), waist=(BLACK, 1.075, 1.12), plate=SIL, legs=(.4, .755), chin=10)  # v59
save({'id': 'hero_warrior', 'note': "The anime Warrior, made by tools/gen_warrior.py. +X is forward, +Z is the character's right, +Y is up.", 'merge': True, 'rig': {'knee': .4, 'elbow': .262, 'waist': .96, 'heels': True}, 'quiverSocket': {'pos': [-.26, 1.28, .06], 'rot': [-18, 0, 8]}, 'parts': P})
