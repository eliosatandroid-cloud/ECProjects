"""Writes data/models/hero_ranger.json (the anime Ranger):   python3 tools/gen_ranger.py
It replaces edits made to that file in the Model editor.
Measured on the concept picture: 1.92 m from the soles to the top of the hair."""
from anime_kit import *
from base_body import rebody
HAIR, HAIR2, HAIR3 = '#d9d5de', '#eeebf2', '#b3adbd'
GREEN, GREEN2, OLIVE, OLIVE2, CREAM, LEA, LEA2, GOLD, GOLD2, SOCK, JADE = '#3b5a42', '#2b4331', '#7a8450', '#4c4c36', '#d6c9a6', '#3b2a26', '#54403a', '#b4904f', '#8c6c38', '#3a2b2c', '#2f9468'
SK = '#fadbca'; P = []
def star(n, pos, s=1.0, rot=(0, 0, 0), c=GOLD):
    """A four-pointed golden clasp with a green stone. Faces +X."""
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': [part(n + 'A', 'octa', c, radius=.02 * s, scale=[.42, 1.7, .62]), part(n + 'B', 'octa', c, radius=.02 * s, scale=[.4, .62, 1.7]), part(n + 'C', 'octa', GOLD2, radius=.0165 * s, scale=[.6, 1, 1], rot=[45, 0, 0]), part(n + 'Stone', 'octa', JADE, (.008 * s, 0, 0), radius=.0095 * s, scale=[.7, 1.3, 1])]}
def leaf(n, c, pts, side, trim=CREAM, th=.007, edge=.012):
    """A pointed cloth or leather leaf with a lighter rim behind it."""
    out = [pts[-1][k] - pts[0][k] for k in range(3)]; L = math.sqrt(sum(q * q for q in out)) or 1
    rim = [[*p[:3], p[3] + (edge if i < len(pts) - 1 else 0), th * .6] for i, p in enumerate(pts[:-1])] + [[*[pts[-1][k] + out[k] / L * edge * 1.3 for k in range(3)], .003, .003]]
    return [lock(n + 'Rim', trim, rim, side=side, detail=4, smooth=1), lock(n, c, [[*p[:3], p[3], th * 1.35] for p in pts], side=side, detail=4, smooth=1)]
# ------------------------------------------------------------------ legs: bare thighs, long stockings, folded boots with heels
def leg(sd):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd; S = face_side(o)
    R_ = [[.06, .09, .083, 0, -.012, .1], [0, .096, .0885, 0, -.002, .104], [-.06, .0955, .0885, 0, 0, .098], [-.19, .084, .079, -.003, .005, .085], [-.3, .068, .066, -.008, .011, .068], [-.38, .058, .0575, -.01, .014, .058], [-.45, .053, .054, -.014, .018, .061], [-.53, .049, .052, -.019, .02, .062], [-.62, .04, .042, -.021, .018, .05], [-.7, .034, .0345, -.022, .015, .04], [-.76, .034, .034, -.022, .014, .038]]
    R_ = [[*r[:4], o * r[4], r[5]] for r in R_]
    def at(y, d=0):
        for a, b in zip(R_, R_[1:]):
            if a[0] >= y >= b[0]: t = (a[0] - y) / (a[0] - b[0]); q = [a[i] + (b[i] - a[i]) * t for i in range(6)]; return [y, q[1] + d, q[2] + d, q[3], q[4], q[5] + d]
    def strap(nm, c, y, h, d, trim=GOLD): a, b = at(y, d), at(y + h, d); return [loft(n + nm, c, [a, b], detail=14, smooth=1), ring(n + nm + 'Lo', trim, y, a[1] + .001, a[2] + .001, .003, cx=a[3], cz=a[4], back=a[5] + .001, detail=4), ring(n + nm + 'Hi', trim, y + h, b[1] + .001, b[2] + .001, .003, cx=b[3], cz=b[4], back=b[5] + .001, detail=4)]
    foot = [ # a pointed boot with a golden toe cap and a solid heel
        loft(n + 'FootTop', OLIVE2, [[-.165, .03, .034, .045, 0, .02], [-.13, .05, .037, .026, 0, .04], [-.085, .052, .038, .01, 0, .048], [-.03, .04, .0375, 0, 0, .042], [.02, .0385, .038, 0, 0, .0415]], detail=12, facet=True, smooth=1),
        lock(n + 'Shoe', OLIVE2, [[-.046, -.03, 0, .03, .03], [-.05, -.055, 0, .06, .04], [-.03, -.09, 0, .07, .062], [.004, -.124, 0, .074, .07], [.036, -.158, 0, .077, .066], [.068, -.184, 0, .072, .052], [.1, -.199, 0, .056, .036], [.138, -.21, 0, .03, .02], [.158, -.2145, 0, .008, .008]], side=[0, 0, 1], smooth=2, detail=10),
        lock(n + 'ToeCap', GOLD, [[.078, -.186, 0, .062, .05], [.106, -.199, 0, .059, .042], [.14, -.21, 0, .034, .024], [.164, -.2155, 0, .004, .006]], side=[0, 0, 1], smooth=1, detail=8, facet=True),
        lock(n + 'Sole', LEA, [[-.052, -.088, 0, .05, .014], [-.02, -.131, 0, .058, .012], [.024, -.186, 0, .07, .012], [.066, -.214, 0, .078, .012], [.112, -.222, 0, .064, .01], [.168, -.223, 0, .012, .008]], side=[0, 0, 1], smooth=2, detail=6),
        cord(n + 'Heel', LEA, [[-.045, -.09, 0, .027], [-.054, -.13, 0, .021], [-.053, -.18, 0, .0155], [-.051, -.226, 0, .015]], .02, detail=8),
        loft(n + 'AnkleStrap', LEA, [[-.026, .0425, .0405, 0, 0, .045], [.002, .042, .041, 0, 0, .0445]], detail=12, smooth=1), ring(n + 'AnkleGold', GOLD, .003, .043, .042, .003, back=.0455, detail=4), star(n + 'AnkleStar', (.046, -.014, 0), 1.0),
        *leaf(n + 'AnkleLeafA', OLIVE, [[.034, -.02, o * .018, .03], [.05, -.055, o * .02, .034], [.062, -.096, o * .01, .003]], [0, 0, 1], GOLD, .006, .006), *leaf(n + 'AnkleLeafB', OLIVE, [[-.006, -.014, o * .042, .036], [-.012, -.045, o * .054, .034], [-.03, -.08, o * .06, .003]], [1, 0, 0], GOLD, .006, .006), *leaf(n + 'AnkleLeafC', OLIVE, [[-.006, -.014, -o * .042, .036], [-.012, -.045, -o * .05, .034], [-.03, -.075, -o * .052, .003]], [1, 0, 0], GOLD, .006, .006),
    ]
    boot = [at(-.76, .005), at(-.7, .0055), at(-.62, .006), at(-.53, .007), at(-.452, .009)]
    cuff = []
    for i in range(6): # the turned-down top of the boot: olive leather in points
        a = math.radians(i * 60 + 12); c, q = math.cos(a), math.sin(a); X = lambda r: [-.016 + r * c, 0, o * .018 + r * q]; p = [X(.054), X(.08), X(.1), X(.104)]; ln = (.17, .11, .15, .12, .16, .12)[i]
        cuff += leaf(f'{n}Cuff{i}', (OLIVE, '#74873f')[i % 2], [[p[0][0], -.385, p[0][2], .06], [p[1][0], -.395, p[1][2], .08], [p[2][0], -.4 - ln * .55, p[2][2], .084], [p[3][0], -.4 - ln, p[3][2], .004]], [-q, 0, c], GOLD2, .008, .005)
    top = at(-.25, .003)
    ch = [loft(n + 'Thigh', SK, [[r[0], r[1] + .0012, r[2] + .0012, r[3], r[4], r[5] + .0012] for r in R_[:4]] + [at(-.25, .0012)], detail=18, glow=.25), loft(n + 'StockBand', SOCK, [at(-.262, .0015), at(-.243, .0035)], detail=18, smooth=1), cord(n + 'StockTop', GOLD2, [[top[3] + (top[1] if math.cos(b) > 0 else top[5]) * math.cos(b), -.25, top[4] + top[2] * math.sin(b)] for b in [2 * math.pi * i / 16 for i in range(17)]], .0045, detail=5, smooth=1),
          loft(n + 'CuffBase', OLIVE, [at(-.475, .012), at(-.43, .014), at(-.385, .006)], detail=12, facet=True, smooth=1),
          loft(n + 'Boot', OLIVE2, boot, detail=14, facet=True, smooth=1), loft(n + 'BootPanel', LEA2, [[r[0], r[1] + .003, r[2] + .003, *r[3:]] for r in boot[1:]], detail=4, smooth=1, arc=[-32, 32]), *cuff,
          *strap('BootStrap', LEA, -.545, .026, .0115), star(n + 'BootStar', (at(-.53)[1] - .004, -.531, o * .02), 1.15), *leaf(n + 'BootLeaf', OLIVE, [[.034, -.56, o * .02, .036], [.034, -.6, o * .018, .036], [.026, -.65, o * .016, .003]], [0, 0, 1], GOLD, .006, .006),
          group(n + 'FootPart', (-.02, -.755, o * .014), foot, rot=[o * 7, 0, 0])]
    if o > 0: ch += [*strap('Garter', LEA, -.115, .03, .006), star(n + 'GarterStar', (.05, -.1, .078), .8, (0, -60, 0))]
    else: ch += [*strap('Garter', LEA, -.15, .02, .006), star(n + 'GarterStar', (.035, -.155, -.084), 1.35, (0, 70, 0)), *leaf(n + 'GarterLeaf', GREEN, [[.035, -.165, -.088, .026], [.034, -.215, -.09, .032], [.03, -.265, -.084, .003]], [1, 0, 0], GOLD, .006, .006), cord(n + 'GarterCord', LEA, [[.06, .05, -.07], [.055, -.05, -.084], [.036, -.14, -.086]], .005, detail=4)]
    return part(n, 'loft', SOCK, (0, .98, o * .086), anim=n, rot=[-o * 7.2, 0, 0], detail=18, rings=R_, children=ch)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ body
B = [[1.09, .099, .148, 0, 0, .118], [1.135, .092, .128, 0, 0, .1], [1.18, .082, .108, 0, 0, .082], [1.235, .0735, .0905, 0, 0, .067], [1.285, .076, .095, 0, 0, .067], [1.335, .084, .109, 0, 0, .074], [1.39, .087, .125, 0, 0, .081], [1.435, .077, .139, -.002, 0, .08], [1.47, .058, .12, -.005, 0, .066], [1.5, .042, .068, -.006, 0, .048], [1.522, .036, .046, -.006, 0, .04]]
def bd(y, d=0):
    for a, b in zip(B, B[1:]):
        if a[0] <= y <= b[0]: t = (y - a[0]) / (b[0] - a[0]); q = [a[i] + (b[i] - a[i]) * t for i in range(6)]; return [y, q[1] + d, q[2] + d, q[3], q[4], q[5] + d]
def on(y, a, d=.004): q = bd(y, d); c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); return [q[3] + (q[1] if c > 0 else q[5]) * c, y, q[2] * s]
P += [loft('shorts', LEA, [[.945, .055, .1, 0, 0, .075], [.97, .085, .145, 0, 0, .112], [1.02, .1045, .172, 0, 0, .134], [1.075, .1045, .16, 0, 0, .126], [1.105, .1, .148, 0, 0, .118]], detail=22), loft('bodySkin', SK, B, detail=24, glow=.25),
      loft('neck', SK, [[1.5, .038, .046, -.006], [1.545, .0325, .0345, -.004], [1.63, .034, .035, .004]], detail=14, glow=.25), loft('collar', LEA, [[1.505, .046, .056, -.006], [1.525, .038, .043, -.005], [1.572, .0385, .04, -.002]], detail=12, smooth=1, facet=True), ring('collarTop', GOLD2, 1.572, .0395, .041, .0035, cx=-.002, detail=4)]
P += [loft('band', LEA, [bd(1.32, .004), bd(1.345, .006), bd(1.385, .005)], detail=22, smooth=1), loft('bandBack', GREEN, [bd(1.35, .009), bd(1.4, .009)], detail=12, smooth=1, arc=[70, 290]), ring('bandLow', GOLD2, 1.319, bd(1.319, .005)[1], bd(1.319, .005)[2], .0035, back=bd(1.319, .005)[5], detail=4)]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [egg('cup' + s, GREEN, (.058, 1.383, o * .055), (.0555, .053, .056), 14, facet=True), cord('cupTop' + s, GOLD, [[.09, 1.39, o * .008], [.106, 1.418, o * .032], [.1, 1.436, o * .062], [.07, 1.438, o * .095]], .004, detail=4), cord('cupSeam' + s, GOLD2, [[.092, 1.337, o * .05], [.116, 1.37, o * .062], [.112, 1.405, o * .07], [.09, 1.434, o * .078]], .0028, detail=4),
          cord('halter' + s, LEA, [[.034, 1.53, o * .02], [.062, 1.485, o * .012], [.088, 1.445, o * .045], [.087, 1.432, o * .075]], .006, detail=5), cord('halterX' + s, LEA, [[.05, 1.5, o * .035], [.075, 1.468, -o * .008], [.095, 1.425, -o * .03]], .005, detail=5),
          cord('wrapA' + s, LEA, [on(1.345, o * 70, .006), on(1.315, o * 38, .008), on(1.28, o * 6, .008)], .0085, detail=5), cord('wrapB' + s, LEA2, [on(1.33, o * 85, .006), on(1.285, o * 55, .007), on(1.235, o * 26, .007), on(1.18, o * 24, .008), on(1.13, o * 30, .012)], .0055, detail=5), cord('wrapC' + s, LEA, [on(1.32, o * 95, .006), on(1.27, o * 80, .006), on(1.19, o * 66, .008), on(1.13, o * 62, .012)], .0055, detail=5), star('wrapStud' + s, on(1.235, o * 26, .012), .55, (0, -26 * o, 0))]
P += [star('heartStar', (.113, 1.358, 0), 1.35), star('throatStar', (.05, 1.508, 0), 1.2, (0, 0, 14)), gem('throatDrop', JADE, (.06, 1.475, 0), .009, 1.8)]
# two crossed belts, a big buckle and a skirt of leaves
def belt(n, c, y, tilt, lean, d, h=.034):
    seg = 22; ys = lambda a, k: y + k * h / 2 + tilt * math.sin(a) + lean * math.cos(a); pt = []
    for i in range(seg + 1):
        a = 2 * math.pi * i / seg; q = bd(max(1.0901, min(1.5, ys(a, 0) + .0)), d); w = 1 + max(0, 1.12 - ys(a, 0)) * 1.1; ca = math.cos(a); pt.append([(q[1] if ca > 0 else q[5]) * w * ca, ys(a, 0), q[2] * w * math.sin(a), h, .011])
    m = lambda k: [[p[0] * 1.03, p[1] + k * h / 2, p[2] * 1.03] for p in pt]
    return [lock(n, c, pt, side=[0, 1, 0], detail=6, smooth=1), cord(n + 'Hi', GOLD2, m(1), .003, detail=4, smooth=1), cord(n + 'Lo', GOLD2, m(-1), .003, detail=4, smooth=1)]
P += belt('beltA', LEA, 1.135, .012, -.006, .012) + belt('beltB', LEA2, 1.095, -.03, -.004, .02, .03)
P += [star('buckle', (.122, 1.115, 0), 2.2), part('buckleRing', 'torus', GOLD, (.116, 1.115, 0), rot=[0, 90, 0], radius=.034, tube=.007, detail=8)] + [star(f'beltStud{i}', (.13 * math.cos(a), 1.125 - .0 * i, .165 * math.sin(a)), .7, (0, -math.degrees(a), 0)) for i, a in enumerate((-1.1, .75, 1.3))]
for i, (a, ln, w, c, sway) in enumerate(((0, .165, .1, GREEN, 0), (-34, .12, .085, OLIVE2, 0), (34, .12, .085, OLIVE2, 0), (-64, .15, .09, GREEN, 0), (64, .15, .09, GREEN, 0), (-96, .13, .09, GREEN2, 0), (96, .13, .09, GREEN2, 0), (-130, .15, .1, LEA, 0), (130, .15, .1, LEA, 0), (180, .16, .12, LEA, 0), (-17, .1, .07, CREAM, 0), (17, .1, .07, CREAM, 0), (-49, .14, .06, CREAM, 0), (49, .14, .06, CREAM, 0))):
    r = math.radians(a); ca, sa = math.cos(r), math.sin(r); k = lambda q: [(.108 if ca > 0 else .13) * q * ca, 0, .16 * q * sa]; b = [k(1.0 if c != CREAM else .96), k(1.12 if c != CREAM else 1.05), k(1.2 if c != CREAM else 1.1), k(1.2)]
    P += leaf(f'skirt{i}', c, [[b[0][0], 1.11, b[0][2], w * .8], [b[1][0], 1.06, b[1][2], w], [b[2][0], 1.105 - ln * .62, b[2][2], w * .95], [b[3][0], 1.105 - ln, b[3][2], .004]], [-sa * .13, 0, ca * .16], GOLD2 if c != CREAM else GOLD2, .007, .008)
# ------------------------------------------------------------------ hood on the shoulders, leaves over the arms, long pointed cloak panels
P += [loft('hood', GREEN, [[1.455, .064, .15, -.012, 0, .112], [1.485, .07, .148, -.014, 0, .122], [1.52, .062, .118, -.016, 0, .108], [1.54, .046, .08, -.014, 0, .082], [1.53, .036, .056, -.012, 0, .062]], detail=16, smooth=1, facet=True, arc=[38, 322]), cord('hoodEdge', GOLD, [[.05 * math.cos(a) + .012 * math.cos(a) - .012 if math.cos(a) > 0 else .112 * math.cos(a) - .012, 1.4535, .151 * math.sin(a)] for a in [math.radians(38 + 284 * i / 18) for i in range(19)]], .0045, detail=4, smooth=1),
      loft('hoodFold', GREEN2, [[1.5, .03, .085, -.055, 0, .098], [1.53, .035, .09, -.05, 0, .108], [1.56, .03, .07, -.05, 0, .085], [1.565, .012, .03, -.05, 0, .04]], detail=12, smooth=1, facet=True)]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [lock('hoodFront' + s, GREEN, [[.012, 1.515, o * .085, .05, .024], [.046, 1.5, o * .055, .052, .022], [.058, 1.492, o * .018, .03, .016]], side=[0, 1, .2], smooth=2)]
def panel(n, pos, pts, side, sway, vine=True):
    """A cloak panel: green cloth, cream border, a golden vine along it."""
    L = math.sqrt(sum(q * q for q in side)); s = [q / L for q in side]; tip = pts[-1]; pr = pts[-2]; d = [tip[k] - pr[k] for k in range(3)]; l = math.sqrt(sum(q * q for q in d))
    e = [tip[k] - pts[0][k] for k in range(3)]; m = [e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]]; q = math.sqrt(sum(v * v for v in m)); out = 1 if m[0] * (pos[0] + tip[0]) + m[2] * (pos[2] + tip[2]) > 0 else -1; m = [v / q * out for v in m]
    off = lambda P_, h: [[*[p[k] + m[k] * h for k in range(3)], p[3]] for p in P_]; B_ = .03 * out # m: away from the body
    rim = [[*p[:3], p[3] + .036] for p in pts[:-1]] + [[*[tip[k] + d[k] / l * .055 for k in range(3)], .004]]
    kids = [part(n + 'Rim', 'ribbon', CREAM, points=rim, side=side, across=2, smooth=1, bend=B_), part(n + 'Cloth', 'ribbon', GREEN, points=off(pts, .006), side=side, across=2, smooth=1, bend=B_), part(n + 'Back', 'ribbon', GREEN2, points=off(pts, -.006), side=side, across=2, smooth=1, bend=B_)]
    if vine:
        def at(t, u): f = min(len(pts) - 1.0001, t * (len(pts) - 1)); i = int(f); g = f - i; p = [pts[i][k] + (pts[i + 1][k] - pts[i][k]) * g for k in range(4)]; w = .03 * p[3] * (1 - u * u) + .0085; return [p[k] + s[k] * p[3] * u / 2 + m[k] * w for k in range(3)]
        for q, z in ((-1, 'A'), (1, 'B')): kids += [cord(n + 'Vine' + z, '#c3b283', [at(t, q * u) for t, u in ((.5, .74), (.58, .62), (.64, .74), (.7, .56), (.76, .66), (.82, .4), (.88, .34), (.93, .05))], .0038, detail=4, smooth=2), cord(n + 'Curl' + z, '#c3b283', [at(t, q * u) for t, u in ((.64, .74), (.66, .4), (.71, .28), (.74, .4))], .0032, detail=4, smooth=2)]
    return group(n, pos, kids, anim='sway', sway=sway)
for o, s in ((-1, 'L'), (1, 'R')):
    P += [panel('cloakA' + s, (-.075, 1.47, o * .13), [[0, 0, 0, .1], [-.055, -.22, o * .045, .15], [-.085, -.48, o * .13, .19], [-.12, -.78, o * .225, .215], [-.15, -.95, o * .265, .17], [-.17, -1.08, o * .285, .004]], (.5, 0, -.85 * o), .45),
          panel('cloakB' + s, (-.1, 1.12, o * .12), [[0, 0, 0, .09], [-.05, -.2, o * .07, .16], [-.1, -.42, o * .16, .2], [-.13, -.56, o * .215, .16], [-.15, -.7, o * .25, .004]], (.75, 0, -.66 * o), .6),
          panel('cloakC' + s, (-.02, 1.1, o * .165), [[0, 0, 0, .05], [-.03, -.16, o * .05, .09], [-.05, -.34, o * .09, .11], [-.06, -.48, o * .1, .004]], (.9, 0, -.4 * o), .7, False)]
# ------------------------------------------------------------------ head and hair: silver, parted in the middle, a feather clasp on her left
OUT = (0, 0, 0)
hd = painted_head('ranger')
hd += [loft('crown', HAIR, [[.1, .13, .137, -.002, 0, .16], [.14, .126, .131, -.003, 0, .157], [.17, .109, .114, -.006, 0, .14], [.195, .08, .084, -.01, 0, .108], [.212, .046, .05, -.014, 0, .066], [.217, .005, .005, -.016, 0, .006]], detail=14, facet=True, smooth=1), loft('crownBack', HAIR, [[-.02, .11, .128, 0, 0, .163], [.05, .122, .137, -.002, 0, .171], [.115, .13, .138, -.002, 0, .168], [.165, .11, .118, -.006, 0, .15]], detail=9, facet=True, smooth=1, arc=[92, 268]), loft('fringeShade', HAIR, [[.092, .1075, .11], [.106, .126, .132]], detail=10, smooth=1, arc=[-80, 80]),
       loft('nape', HAIR3, [[-.115, .04, .092, -.02, 0, .12], [-.05, .08, .116, -.01, 0, .147], [.02, .11, .13, -.002, 0, .158], [.118, .127, .135, -.002, 0, .16]], detail=14, facet=True, smooth=1, arc=[72, 288])]
for o, s in ((-1, 'L'), (1, 'R')):
    z = lambda pts: [[q[0], q[1], o * q[2], *q[3:]] for q in pts]; L = lambda n, c, pts: lock(n + s, c, z(pts), out=OUT)
    hd += [L('bangA', HAIR2, [[.05, .215, .006, .05, .03], [.1, .193, .028, .07, .04], [.134, .148, .056, .078, .042], [.13, .085, .092, .07, .038], [.1, .034, .124, .054, .032], [.08, -.006, .142, .034, .022], [.068, -.03, .162, .004, .004]]),
           L('bangIn', HAIR, [[.112, .176, .01, .036, .026], [.137, .137, .032, .046, .028], [.136, .092, .054, .044, .026], [.12, .05, .078, .032, .02], [.104, .02, .088, .003, .003]]), L('tip', HAIR2, [[.124, .17, .006, .026, .02], [.144, .138, .014, .034, .022], [.145, .11, .024, .024, .016], [.138, .08, .03, .003, .003]]),
           L('bangB', HAIR, [[.015, .218, .008, .06, .03], [.052, .2, .07, .08, .04], [.066, .15, .114, .08, .04], [.068, .085, .14, .066, .034], [.064, .02, .148, .05, .028], [.062, -.04, .138, .038, .02], [.072, -.085, .132, .024, .014], [.066, -.125, .14, .003, .003]]),
           L('bangC', HAIR2, [[.032, .08, .141, .056, .032], [.014, .02, .151, .056, .032], [.012, -.05, .15, .046, .026], [.034, -.12, .138, .036, .02], [.05, -.2, .13, .03, .016], [.062, -.3, .122, .026, .014], [.085, -.38, .13, .02, .012], [.09, -.44, .118, .003, .003]]),
           L('sweepA', HAIR2, [[-.005, .219, .008, .06, .03], [.0, .199, .07, .084, .038], [-.045, .147, .118, .084, .038], [-.105, .09, .122, .072, .034], [-.16, .048, .075, .054, .032], [-.182, .03, .014, .03, .026]]), L('sweepB', HAIR, [[-.06, .213, .006, .06, .03], [-.08, .192, .062, .084, .036], [-.128, .136, .09, .08, .034], [-.172, .068, .042, .05, .03], [-.183, .036, .0, .03, .026]])]
# the braid behind, and the clasp with feathers and ribbons
hd += [egg(f'braid{i}{s}', (HAIR2, HAIR)[i % 2], (-.182 + .0055 * i * i * .55, .034 + .004 * i, o * (.014 + .027 * i)), (.014, .017, .02), 6, facet=True, rot=[(28 if i % 2 else -28), o * 14 * i, 0]) for o, s in ((-1, 'L'), (1, 'R')) for i in range(5)]
F = []
for i, (a, ln, w, c) in enumerate(((22, .19, .05, '#1f6a55'), (-8, .165, .046, '#2c8268'), (52, .15, .046, CREAM), (82, .12, .04, '#e6dcc0'), (-40, .11, .04, CREAM), (112, .1, .036, CREAM))): # feathers in a fan, up and back
    r = math.radians(a); u, v = -math.sin(r), math.cos(r); kid = lambda t, d=0: [u * ln * t, v * ln * t, d]
    F += [lock(f'feather{i}', c, [[*kid(.08, .0), .014, .01], [*kid(.4, .012), w, .012], [*kid(.75, .02), w * .8, .01], [*kid(1, .022), .003, .003]], side=[v, -u, 0], detail=4, smooth=1), cord(f'quill{i}', GOLD, [[*kid(.05, .008)], [*kid(.45, .02)], [*kid(.85, .026)]], .0022, detail=3, smooth=1)]
hd.append({'name': 'featherClasp', 'pos': R([.05, .085, -.142]), 'rot': [0, -48, 0], 'children': [{'name': 'featherFan', 'rot': [0, 180, 0], 'children': [dict(q, points=[[-p[0], *p[1:]] for p in q['points']], **({'side': [-q['side'][0], *q['side'][1:]]} if 'side' in q else {})) for q in F]},
    star('claspStar', (0, 0, -.02), 1.9, (0, 90, 0)), bow('claspBow', (-.012, -.022, -.012), .62, GREEN, GREEN2, (0, 90, 0), 0), gem('claspDropA', GOLD, (.022, -.06, -.014), .009, 2), gem('claspDropB', JADE, (.022, -.086, -.014), .007, 2)]})
closer(hd)
P.append(group('head', (0, 1.7, 0), hd, rot=[0, 0, 12], anim='head'))
P += [group('hairRibbon' + q, (-.0, 1.755, -.168), [lock('hairRibbonCloth' + q, c, [[0, 0, 0, .02, .008], [-.03 - k, -.09, -.02, .026, .007], [-.05 - k * 1.4, -.2, -.022, .028, .006], [-.085 - k * 2, -.3, -.035, .02, .005]], side=[1, .2, 0], detail=4, smooth=1), gem('hairRibbonTip' + q, GOLD, (-.087 - k * 2, -.31, -.036), .011, 1.7)], anim='sway', sway=.5) for q, k, c in (('A', .0, GREEN), ('B', .035, GREEN2))]
def bend(t, keys):
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if t <= b: u = (t - a) / (b - a); u = u * u * (3 - 2 * u); return x + (y - x) * u
    return keys[-1][1]
def long_lock(n, c, a, top, end, k0, w, wave, th=.034):
    """One wavy lock: over the cloak, out behind her at the waist, curling at the ends."""
    a = math.radians(a); pts = []
    for i in range(9):
        t = i / 8; g = t ** .8; b = a + math.sin(i * 1.75 + wave) * .3 * g; back = bend(t, [(0, .15), (.25, .175), (.55, .225), (.82, .285), (1, .27)]) * k0; side = bend(t, [(0, .14), (.35, .17), (.7, .185), (1, .16)]) * k0; q = math.sin(i * 1.75 + wave * 1.7) * .05 * g; k = w * (.85 + .3 * math.sin(math.pi * min(1, t * 1.2)))
        pts.append([-.015 - (back + q) * max(.12, math.cos(b)), (end - top) * t, side * math.sin(b) * (1.03 + .16 * g * math.sin(i * 1.75 + wave * 1.3)), k if i < 8 else .003, th * (1 - .35 * t) if i < 8 else .003])
    x0, z0 = pts[0][0], pts[0][2]; return lock(n, c, [[q[0] - x0, q[1], q[2] - z0, *q[3:]] for q in pts], (x0, top - 1.71, z0), out=[-x0, None, -z0], smooth=2, detail=4 if n[0] == 'u' else 6)
under = [long_lock(f'under{i}', HAIR3, a, 1.71, 1.05 + abs(a) * .001, .88, .11, i * 1.3) for i, a in enumerate((-66, -42, -20, 0, 20, 42, 66))]
over = [long_lock(f'over{i}', (HAIR, HAIR2)[i % 2], a, 1.73 - abs(a) * .0004, (1.04, 1.02, .98, 1.02, .955, .975, 1.01, .97, 1.02, 1.05)[i] + abs(a) * .0008, 1, .078, i * 2.1) for i, a in enumerate((-86, -66, -46, -27, -9, 9, 27, 46, 66, 86))]
P += [group('hairUnder', (0, 1.71, 0), under, anim='sway', sway=.25), group('hairL', (0, 1.71, 0), over[:3], anim='sway', sway=.36), group('hairM', (0, 1.71, 0), over[3:7], anim='sway', sway=.3), group('hairR', (0, 1.71, 0), over[7:], anim='sway', sway=.36)]
for o, s in ((-1, 'L'), (1, 'R')):
    P.append(group('strand' + s, (-.01, 1.69, o * .15), [lock('strandA' + s, HAIR2, [[0, 0, 0, .036, .02], [-.03, -.12, o * .03, .036, .018], [-.05, -.24, o * .03, .032, .016], [-.04, -.36, o * .075, .028, .014], [-.07, -.5, o * .06, .024, .012], [-.05, -.62, o * .11, .003, .003]], out=[-.04, None, -o * .15]), lock('strandB' + s, HAIR, [[-.03, 0, o * .0, .04, .02], [-.075, -.14, o * .035, .04, .018], [-.09, -.3, o * .02, .034, .016], [-.12, -.46, o * .07, .03, .014], [-.1, -.6, o * .1, .003, .003]], out=[-.04, None, -o * .15])], anim='sway', sway=.4))
# ------------------------------------------------------------------ arms: leaf sleeves tied on at the upper arm, bracers, fingerless gloves
def arm(sd):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd; S = face_side(o)
    ch = [loft(n + 'Fore', SK, [[-.26, .029, .029], [-.315, .0315, .031], [-.39, .0275, .0265], [-.49, .0195, .0185]], detail=14, glow=.25),
          loft(n + 'SleeveUp', GREEN, [[-.264, .046, .044], [-.19, .044, .043], [-.13, .04, .039]], detail=10, facet=True, smooth=1), loft(n + 'SleeveLow', '#cbbf9f', [[-.375, .04, .038], [-.33, .046, .044], [-.262, .0445, .043]], detail=10, facet=True, smooth=1), *band(n + 'Band', LEA, -.136, -.102, .0405, .0395, .0395, .0385, trim=GOLD), star(n + 'BandStar', (.006, -.118, o * .043), .8, S),
          # shoulder leaves
          *leaf(n + 'LeafA', GREEN, [[.0, .045, o * .012, .085], [.0, -.03, o * .06, .105], [-.004, -.12, o * .072, .078], [-.01, -.19, o * .064, .004]], [1, 0, 0], GOLD, .009, .008), *leaf(n + 'LeafB', OLIVE, [[.026, .008, o * .03, .05], [.04, -.045, o * .046, .06], [.05, -.1, o * .046, .05], [.05, -.15, o * .036, .004]], [.7, 0, -.7 * o], GOLD, .008, .007), *leaf(n + 'LeafC', GREEN2, [[-.028, .008, o * .03, .05], [-.05, -.05, o * .044, .064], [-.062, -.11, o * .044, .054], [-.064, -.17, o * .034, .004]], [.7, 0, .7 * o], GOLD, .008, .007),
          # hanging sleeve
          group(n + 'Hang', (-.012, -.2, o * .03), [*leaf(n + 'HangA', GREEN, [[0, 0, 0, .06], [-.03, -.12, o * .03, .11], [-.05, -.25, o * .045, .12], [-.075, -.41, o * .05, .004]], [.85, 0, -.5 * o], CREAM, .006, .022), *leaf(n + 'HangB', CREAM, [[.012, 0, -o * .01, .05], [.0, -.1, o * .012, .07], [-.012, -.2, o * .02, .06], [-.02, -.3, o * .02, .004]], [.6, 0, .8 * o], GOLD2, .005, .006)], anim='sway', sway=.5),
          loft(n + 'Bracer', LEA, [[-.482, .026, .0245], [-.44, .0305, .029], [-.395, .035, .034], [-.365, .037, .036]], detail=12, facet=True, smooth=1), ring(n + 'BracerTop', GOLD, -.366, .038, .037, .004, detail=4), ring(n + 'BracerMid', GOLD2, -.425, .033, .032, .006, detail=5), ring(n + 'BracerLow', GOLD, -.48, .027, .0255, .0045, detail=4), star(n + 'BracerStar', (.006, -.425, o * .034), 1.0, S),
          *hand(n, sd, -.515, SK, LEA)]
    return part(n, 'loft', SK, (0, 1.46, o * .143), anim=n, rot=[-o * 17, 0, 0], detail=14, glow=.25, rings=[[.036, .007, .007, 0, -o * .014], [.028, .024, .024, 0, -o * .011], [.01, .035, .0345, 0, -o * .005], [-.022, .0385, .038], [-.08, .0365, .0355], [-.16, .0325, .032], [-.26, .029, .029]], children=ch)
P += [arm('L'), arm('R')]
P = fuller(P, F_TORSO, ((.058, 1.383, .055), (.0555, .053, .056)), SK, .9)  # a healthy figure: chest, ribs, back
hang(P, 'featherFan', .3, hangMax=22, hangUp=True); hang(P, 'legLGarterCord', .3)
for s in 'LR': hang(P, 'bangC' + s, .32, hangMax=26)
for q, w in (('Front', lambda x, z: x > .08), ('Right', lambda x, z: z > .08), ('Left', lambda x, z: z < -.08), ('Back', lambda x, z: True)): # the leaves of the skirt, in four bunches
    L_ = [p for p in P if p['name'].startswith('skirt') and w(p['points'][0][0], p['points'][0][2])]; hang(P, [p['name'] for p in L_], .2, 'leaves' + q, [sum(p['points'][0][i] for p in L_) / len(L_) for i in range(3)])
P = rebody(P, SK, body=F_TORSO, cup=((.058, 1.383, .055), (.0555, .053, .056)), amount=.9, low=1.318, waist=(LEA, 1.075, 1.135), legs=(.4, .735), chin=10)  # v59: on the base woman
save({'id': 'hero_ranger', 'note': "The anime Ranger, made by tools/gen_ranger.py. The quiver (an item) hangs at her right hip. +X is forward, +Z is the character's right, +Y is up.", 'merge': True, 'rig': {'knee': .4, 'elbow': .262, 'waist': .96, 'heels': True}, 'quiverSocket': {'pos': [-.11, 1.1, .2], 'rot': [24, 0, 14], 'scale': .62}, 'parts': P})
