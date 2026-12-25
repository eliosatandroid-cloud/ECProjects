"""Writes data/models/hero_nun.json (the Nun, v49):   python3 tools/gen_nun.py
It replaces edits made to that file in the Model editor. A black halter leotard bound in gold, white stockings, a veil that falls in two long pieces left and right,
two narrow stoles, sheer sleeves that hang like water, and golden crosses everywhere. +X forward, +Z her right, +Y up."""
from anime_kit import _lerp
from anime_kit import *
from base_body import rebody
BLACK, BLACK2, BLACK3, GOLD, GOLD2, WHITE, WHITE2, WHITE3 = '#383033', '#554a4e', '#292226', '#d0a660', '#a07a42', '#f8f4f4', '#e2d9e0', '#c3b7c4'
SHEER, SHEER2 = '#efe9f3', '#dcd2e2'; H1, H2, H3, H4 = '#efd294', '#f8e4b4', '#d6b073', '#b48c56'; SK = '#fcdfd0'; P = []; B = Rings(F_TORSO)
def gx(n, pos, s, rot=(0, 0, 0), c=GOLD, c2=GOLD2, w=.18, **k):
    """A golden Latin cross whose arms widen to blunt points. Faces +X. s: its height in metres."""
    a = lambda q, L, up, w: lock(n + q, c, [[0, 0, 0, w * .62, w * .5], [0, up[0] * L * .7, up[1] * L * .7, w * .8, w * .52], [0, up[0] * L * .82, up[1] * L * .82, w * 1.7, w * .5], [0, up[0] * L, up[1] * L, .002, .003]], side=[0, 1, 0] if up[1] else [0, 0, 1], detail=4, smooth=1)
    return {'name': n, 'pos': R(pos), 'rot': list(rot), **k, 'children': [a('Up', .36 * s, (1, 0), w * s), a('Down', .64 * s, (-1, 0), w * s), a('Left', .33 * s, (0, -1), w * s), a('Right', .33 * s, (0, 1), w * s), part(n + 'M', 'octa', c2, (.004, 0, 0), radius=.12 * s, scale=[.62, 1, 1])]}
def fall(n, pos, pts, side, sway, cloth, lining, tip=None, lin=0.0, crosses=(), sag=.12, look={}, hem=.0052, mid=5, hem0=.04, **k):
    """A long piece of cloth that hangs from a joint: pts = (x, y, z, width) from the top down; side: across it. tip: a point at its end (metres). lin: how far the lining shows below it."""
    L = math.sqrt(sum(q * q for q in side)); s = [q / L for q in side]; e = [pts[-1][i] - pts[0][i] for i in range(3)]
    m = [e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]]; l = math.sqrt(sum(q * q for q in m)) or 1; w0 = [pos[0] + pts[len(pts) // 2][0], 0, pos[2] + pts[len(pts) // 2][2]]; o = 1 if m[0] * w0[0] + m[2] * w0[2] > 0 else -1; m = [q / l * o for q in m]
    def at(t, u, h=0.0, wide=1.0):
        f = min(len(pts) - 1.0001, max(0, t * (len(pts) - 1))); i = int(f); g = f - i; p = [pts[i][q] + (pts[i + 1][q] - pts[i][q]) * g for q in range(4)]; fold = sag * p[3] * (1 - u * u) * .5 + .012 * math.sin(u * 5.2 + t * 2.4) * min(1, t * 2) + h
        return [p[q] + s[q] * p[3] * wide * u / 2 + m[q] * fold for q in range(3)]
    T = [i / 8 for i in range(9)]; U = [-1 + 2 * i / (mid - 1) for i in range(mid)]; ext = lambda t, u, h, wide=1.0: at(t, u, h, wide)
    K = [sheet(n + 'Cloth', cloth, [[at(t, u) for u in U] for t in T], **look)]
    end = [pts[-1][i] - pts[-2][i] for i in range(3)]; q_ = math.sqrt(sum(q * q for q in end)) or 1; end = [q / q_ for q in end]; low = lambda u, d, h=0.0, wide=1.0: [a + b * d for a, b in zip(at(1, u, h, wide), end)]
    if lining and lin: # (between two black cloths: it shows along the inner edge and below)
        V = [-1.13, *U[1:-1], 1.15]; K += [sheet(n + 'Lining', lining, [[at(t, u, -.008) for u in V] for t in T] + [[low(u, lin, -.008, 1.04) for u in V]], **look), sheet(n + 'Inside', cloth, [[at(t, u, -.016) for u in U] for t in T], **look), cord(n + 'HemIn', GOLD, [at(.985, u, -.0175) for u in (-1, -.5, 0, .5, 1)], hem, detail=4, smooth=1)]
    elif lining: K.append(sheet(n + 'Lining', lining, [[at(t, u, -.005, 1.02) for u in U] for t in T], **look))
    if tip: K += [sheet(n + 'Point', GOLD, [[at(.985, u, .001) for u in (-1, -.5, 0, .5, 1)], [low(u, tip * (1 - abs(u)), .001) for u in (-1, -.5, 0, .5, 1)]]), sheet(n + 'PointIn', cloth, [[at(.985, u, .003) for u in (-.7, -.35, 0, .35, .7)], [low(u, tip * .62 * (1 - abs(u) / .7) + .0005, .0035) for u in (-.7, -.35, 0, .35, .7)]])]
    if hem: K += [cord(n + 'Hem' + q, GOLD, [at(t, u, .001) for t in [q for q in (hem0, .3, .55, .8, .92, 1) if q >= hem0]], hem * .62, detail=4, smooth=1) for u, q in ((-1, 'A'), (1, 'B'))] + ([] if tip else [cord(n + 'HemLow', GOLD, [at(.985, u, .002) for u in (-1, -.5, 0, .5, 1)], hem * 1.25, detail=4, smooth=1)])
    yaw = math.degrees(math.atan2(-m[2], m[0])); K += [gx(f'{n}Cross{i}', at(t, u, .008), z, (0, yaw, math.degrees(math.atan2(end[0] * m[0] + end[2] * m[2], -end[1])))) for i, (t, u, z) in enumerate(crosses)]
    if lin: K += [gx(f'{n}CrossIn{i}', at(t, u, -.024), z, (0, yaw + 180, 0)) for i, (t, u, z) in enumerate(crosses)]
    return group(n, pos, K, anim='sway', sway=sway, **k)
# ------------------------------------------------------------------ the court shoes (v50): a pointed toe, an arched sole, a slim high heel with a golden spine
FL = -.2335  # the floor below the ankle
def shoe(n):
    """In the ankle group. Rows from the tip of the toe to the back of the heel: x, height of the sole, height of the edge, half width, how far it closes over the foot (1 = shut)."""
    T = [(.196, .001, .007, .0015, 1), (.188, .0, .016, .0095, 1), (.172, .0, .0275, .023, 1), (.152, .0, .041, .037, 1), (.132, .0, .0515, .0475, 1), (.116, .0, .058, .0525, 1), (.103, .0, .0615, .0535, .9), (.088, .001, .0615, .0535, .4), (.066, .004, .062, .0505, .14), (.04, .014, .069, .043, .05), (.014, .036, .084, .0355, .02), (-.012, .066, .11, .0315, 0), (-.034, .093, .141, .029, 0), (-.052, .111, .186, .0275, 0), (-.0655, .118, .222, .0225, 0), (-.0735, .124, .2355, .0125, 0), (-.0755, .128, .2365, .002, 0)]
    KEEL = [[.0, 0], [.03, .003], [.066, .015], [.09, .025], [.116, .03], [.135, .027], [.155, .018], [.175, .0085], [.19, .002]]  # how much higher the sole's edge lies than its middle
    N = 9; rows = []
    def at(r, v, e=0.0):
        x, a, b, w, c = r; q = abs(v); o = 1 if v > 0 else -1
        u = _lerp(KEEL, x)
        if q < .4: z, y = w * .84 * q / .4, a + u * (q / .4) ** 1.15
        else: k = (q - .4) / .6; z = w * (.84 + .16 * math.sin(math.pi * min(1, k * 1.25))) * (1 - c * k ** 2.4) ; y = a + u + (b - a - u) * (math.sin(k * math.pi / 2) if c > .5 else k)
        x += .036 * max(0, min(1, (y - .135) / .1)) ** 1.2 * max(0, min(1, -x / .07))  # (the back hugs the ankle)
        return [x, FL + y + (e if q >= .4 else -e), o * (z + e)]
    V = [-1 + 2 * i / (2 * N) for i in range(2 * N + 1)]
    edge = lambda o: [at(r, o, .0008) for r in T[6:]]
    K = [sheet(n + 'Shoe', BLACK, [[at(r, v) for v in V] for r in T]), sheet(n + 'Sole', BLACK3, [[at(r, v * .42, .0012) for v in (-1, -.5, 0, .5, 1)] for r in T[1:]]),
         cord(n + 'Rim', BLACK2, edge(1) + edge(-1)[::-1][1:], .0021, detail=4, smooth=1), cord(n + 'RimToe', BLACK2, [at(T[6], 1, .0008), [T[6][0] + .003, FL + .063, 0], at(T[6], -1, .0008)], .0021, detail=4)]
    H = [(-.056, .122, .0205, .0165), (-.0585, .104, .0145, .0125), (-.0572, .08, .0098, .0092), (-.0545, .05, .0072, .0072), (-.0522, .02, .0062, .0064), (-.0515, .0, .006, .0062)]  # height, half depth, half width
    K += [sheet(n + 'Heel', BLACK, [[[x + dx * math.cos(b), FL + y, dz * math.sin(b)] for b in [2 * math.pi * k / 8 for k in range(9)]] for x, y, dx, dz in H]),
          lock(n + 'Spine', GOLD, [[x - dx * .93, FL + y, 0, dz * 1.15, .005] for x, y, dx, dz in [(-.0625, .137, .0145, .0125)] + H[1:5]] + [[-.0575, FL + .012, 0, .003, .003]], side=[0, 0, 1], detail=4, smooth=2, facet=False),
          gx(n + 'HeelCross', (-.0665, FL + .186, 0), .056, (0, 180, 14), w=.2), gx(n + 'ToeCross', (.126, FL + .0585, 0), .088, (0, 0, 58), w=.21)]
    # the foot in its stocking runs on from the leg: the instep, then the ball under the shoe
    Q = [(-.002, .012, .0284, .0305), (-.001, -.008, .0288, .0325), (.004, -.035, .0302, .0335), (.014, -.068, .0328, .0325), (.031, -.104, .0372, .03), (.054, -.138, .0425, .0262), (.078, -.166, .046, .021), (.1, -.187, .0455, .012), (.114, -.197, .04, .005)]  # x, height, half width, half thickness across the instep
    F = []
    for i, (x, y, w, h) in enumerate(Q):
        a, b = Q[max(0, i - 1)], Q[min(len(Q) - 1, i + 1)]; dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy); F.append([[x - dy / l * h * math.cos(c), y + dx / l * h * math.cos(c), w * math.sin(c)] for c in [2 * math.pi * k / 18 for k in range(18, -1, -1)]])
    K += [sheet(n + 'Foot', WHITE, F, glow=.12)]
    K += [egg(n + 'HeelIn', WHITE, (-.022, -.066, 0), (.036, .072, .0265), 14), cord(n + 'Strap', GOLD, [[-.002 + .0345 * math.cos(b), .008 - .006 * math.cos(b), .0312 * math.sin(b)] for b in [2 * math.pi * k / 18 for k in range(19)]], .0034, detail=5, smooth=1), gem(n + 'Buckle', GOLD2, (-.002, .008, .032), .006, 1.2, .8)]
    return K
def leg(sd):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd; G = Rings(sided([r for r in F_LEG if r[0] > -.6] + [[-.62, .038, .039, -.021, .0175, .0475], [-.68, .0325, .0325, -.0215, .0155, .039], [-.72, .0295, .0295, -.022, .0145, .0345], [-.76, .029, .0288, -.022, .014, .0335]], o)); top = -.135
    foot = shoe(n)
    ch = [G.shell(n + 'Thigh', SK, (top - .01, -.09, -.05, 0, .04, .06), .0022, 18, glow=.25), *G.strap(n + 'Band', BLACK, top - .006, .022, .0055, GOLD), gx(n + 'BandCross', G.on(top - .012, o * 22, .012), .078, (0, -22 * o, 0)), gx(n + 'BandCrossB', G.on(top - .012, o * 118, .012), .06, (0, -118 * o, 0)),
          group(n + 'FootPart', (-.02, -.735, o * .014), foot, rot=[o * 7, -o * 7, 0])]
    return part(n, 'loft', WHITE, (0, .98, o * .086), anim=n, rot=[-o * 7.2, 0, 0], detail=18, glow=.12, rings=[r for r in G.rows if r[0] > -.75][::-1] + [[-.737, *G.at(-.737)[1:]]], children=ch)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ body: the leotard, open at the sides, laced with gold
HP = [[.928, .046, .05, 0, 0, .07], [.965, .087, .13, 0, 0, .114], [1.02, .1065, .171, 0, 0, .137], [1.075, .1065, .164, 0, 0, .129], [1.105, .102, .15, 0, 0, .12]]; HR = Rings(HP)
P += [loft('hips', SK, HP, detail=22, glow=.25), loft('bodySkin', SK, F_TORSO, detail=24, glow=.25), loft('neck', SK, [[1.5, .038, .046, -.006], [1.545, .0325, .0345, -.004], [1.63, .034, .035, .004]], detail=14, glow=.25)]
FRONT = [(1.345, 66), (1.3, 64), (1.25, 60), (1.2, 61), (1.15, 72), (1.112, 84), (1.0905, 88)]; LOW = [(1.105, 84), (1.075, 74), (1.045, 60), (1.01, 44), (.975, 32), (.945, 30), (.93, 46)]
BACK = [(1.21, 56), (1.17, 66), (1.135, 80), (1.112, 88), (1.0905, 92)]; LOWB = [(1.105, 90), (1.075, 84), (1.045, 70), (1.01, 53), (.975, 40), (.945, 42), (.93, 70)]
band_ = lambda Q, n, rows, d, at0=0, c=BLACK, m=24: sheet(n, c, [[Q.on(y, at0 - a + 2 * a * i / m, d) for i in range(m + 1)] for y, a in rows])
def finer(rows, k=3): return [(y0 + (y1 - y0) * i / k, a0 + (a1 - a0) * i / k) for (y0, a0), (y1, a1) in zip(rows, rows[1:]) for i in range(k)] + [rows[-1]]
P += [band_(B, 'suitFront', FRONT, .0046), band_(HR, 'suitLow', finer(LOW), .006), band_(B, 'suitBack', BACK, .0046, 180), band_(HR, 'suitLowBack', finer(LOWB), .006, 180), loft('suitMid', BLACK, [[.922, .03, .03, 0, 0, .045], [.934, .054, .056, 0, 0, .078]], detail=12, smooth=1),
      *[sheet('suitJoin' + q, BLACK, [[B.on(1.135, at0 + a, .0062) for a in A] , [B.on(1.105, at0 + a, .0095) for a in A], [HR.on(1.07, at0 + a, .0058) for a in A]]) for q, at0, A in (('A', 0, [-72 + 14.4 * i for i in range(11)]), ('B', 180, [-79 + 15.8 * i for i in range(11)]))],
      cord('suitSeam', BLACK2, [B.on(y, 0, .0056) for y in (1.33, 1.27, 1.2, 1.12)] + [HR.on(y, 0, .0056) for y in (1.07, 1.02)], .0022, detail=3, smooth=1), gx('backCross', HR.on(1.03, 180, .012), .085, (0, 180, 6))]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [cord('sideHem' + s, GOLD, [B.on(y, o * a, .006) for y, a in FRONT], .0036, detail=4, smooth=1), cord('legHem' + s, GOLD, [HR.on(y, o * a, .0075) for y, a in finer(LOW)[:-3]], .0036, detail=4, smooth=1), cord('backHem' + s, GOLD, [B.on(y, 180 + o * a, .006) for y, a in BACK], .0034, detail=4, smooth=1), cord('legHemB' + s, GOLD, [HR.on(y, 180 + o * a, .0075) for y, a in finer(LOWB)[:-3]], .0034, detail=4, smooth=1)]
    P += [cord(f'lace{i}{s}', GOLD if i % 2 else BLACK2, [B.on(y, o * a, .0055), B.on((y + yy) / 2, o * (a + b) / 2, .0062), B.on(yy, o * b, .0055)], .0029, detail=4) for i, (y, a, yy, b) in enumerate(((1.13, 78, 1.17, 114), (1.17, 68, 1.13, 100), (1.17, 68, 1.2, 122), (1.2, 62, 1.17, 114), (1.24, 61, 1.2, 122), (1.24, 61, 1.27, 108)))]
    # the chest: black cups joined to a high collar, with an opening between
    P += [egg('cup' + s, BLACK, (.06, 1.38, o * .056), (.0572, .054, .0585), 16, facet=False), cord('cupTop' + s, GOLD, [[.093, 1.379, o * .004], [.1135, 1.412, o * .026], [.108, 1.431, o * .058], [.08, 1.437, o * .092], [.046, 1.428, o * .118]], .0036, detail=4, smooth=1), cord('cupSeam' + s, BLACK2, [[.092, 1.335, o * .05], [.114, 1.362, o * .06], [.116, 1.392, o * .063], [.104, 1.424, o * .066]], .0024, detail=3, smooth=1)]
    Y = [(1.514, 2, 80), (1.488, 3, 60), (1.465, 10, 58), (1.44, 20, 60), (1.415, 34, 66)]; P += [wrap(B, 'yoke' + s, BLACK, [(y, o * a, o * b) for y, a, b in Y], .0065, 6), cord('yokeIn' + s, GOLD, [B.on(y, o * a, .009) for y, a, b in Y], .0034, detail=4, smooth=1), cord('yokeOut' + s, GOLD, [B.on(y, o * b, .008) for y, a, b in Y], .0034, detail=4, smooth=1)]
    # a bow on each hip, from which a strap with a cross hangs
    a = o * 66; q = HR.on(1.07, a, .014); P += [bow('hipBow' + s, q, .72, BLACK, BLACK2, (0, -a, 0), .6), gem('hipStone' + s, GOLD, HR.on(1.07, a, .034), .013, 1.2, .7), fall('hipStrap' + s, HR.on(1.06, a, .012), [[0, 0, 0, .02], [.003, -.07, o * .006, .025], [.002, -.15, o * .008, .022]], (math.sin(math.radians(-a)), 0, math.cos(math.radians(a))), .4, BLACK, None, .012, crosses=((.45, 0, .034),), sag=0, hem=.0036, mid=3, hangMax=50),
        ]
P += [loft('collar', BLACK, [[1.505, .046, .056, -.006], [1.53, .041, .046, -.005], [1.582, .0425, .0445, -.002]], detail=14, smooth=1), ring('collarTop', GOLD, 1.582, .0435, .0455, .0036, cx=-.002, detail=4), ring('collarLow', GOLD, 1.508, .048, .058, .0036, cx=-.006, detail=4), gx('collarCross', (.062, 1.508, 0), .082, (0, 0, 10)), gx('chestCross', (.112, 1.437, 0), .088, (0, 0, 4)), cord('chestCord', GOLD2, [[.068, 1.485, 0], [.098, 1.462, 0], [.111, 1.45, 0]], .0026, detail=3, smooth=1)]
# ------------------------------------------------------------------ hair: long and golden, parted in the middle
def fall_of_hair():
    """Down her back to the hips: one mass of long strands that wave together (not a heap of locks), a little lighter below, the ends curling outwards. In four parts, each swinging from the crown."""
    MID = mix(H1, H3, .4); TOP = 1.80; prof = [(0, .12), (.1, .158), (.22, .165), (.42, .182), (.62, .205), (.8, .232), (1, .25)]; wide = [(0, .085), (.12, .118), (.3, .148), (.55, .166), (.8, .186), (1, .192)]
    def strand(n, c, u, end, w, k=1.0, th=.02, ph=0.0, curl=0.0, fade=None, amp=1.0, N=13):
        L = TOP - end; pts = []
        for i in range(N):
            t = i / (N - 1); d = t * L / .86; a = u * 1.28; q = max(0, min(1, (t - .12) * 1.6)) ** 1.2 * amp; f = d * 2 * math.pi * 1.72 + .55 * u + ph  # (all strands follow the same wave, a little later towards one side)
            z = ease(d, wide) * math.sin(a) * k + .05 * q * math.sin(f); x = -(ease(d, prof) * (.3 + .7 * math.cos(a)) * k + .028 * q * math.cos(f + .8)); b = max(0, t - .8) / .2
            z += curl * .075 * b ** 1.6; x -= .035 * abs(curl) * b * b
            pts.append([x, TOP - 1.8 - L * t + .05 * abs(curl) * b ** 2.4, z, (w * (.72 + .5 * math.sin(math.pi * min(1, .12 + t * .92))) * (1 if t < .72 else 1 - ((t - .72) / .28) ** 1.6 * .95)) if i < N - 1 else .002, th * (1 - .55 * t) if i < N - 1 else .002])
        return lock(n, c, pts, out=[.05, None, 0], smooth=2, detail=6, facet=False, **({'fade': fade, 'fadeAt': [.25, .95]} if fade else {}))
    U = [strand(f'under{i}', H4, u, 1.02 - .05 * math.cos(u * 1.5) + .02 * (i % 2), .1, .9, .02, .25, 0, H3) for i, u in enumerate((-.98, -.66, -.33, 0, .33, .66, .98))]
    # (position across the back, lower end, curl of the end, width, colour, shift of the wave: neighbours move together, in tresses)
    main = [(-1.08, 1.06, .7, .062, H3, 0), (-.9, .97, .95, .07, H1, .1), (-.7, .995, -.35, .054, MID, .2), (-.52, .925, .7, .074, H1, .75), (-.3, .96, -.5, .06, H2, .85), (-.12, .9, .5, .07, H1, .95), (.06, .945, -.65, .056, MID, .15), (.24, .905, .45, .074, H1, .25), (.45, .965, .75, .058, H2, .3), (.62, .92, -.7, .068, H1, .9), (.84, .985, .5, .06, MID, 1.0), (1.05, 1.04, -.8, .062, H3, 1.1)]
    O = [strand(f'over{i}', c, u, e, w, 1.0 + .02 * (i % 2), .026, ph, cu, mix(c, H2, .6)) for i, (u, e, cu, w, c, ph) in enumerate(main)]
    fine = [(-1.0, 1.02, 1.1, .3), (-.6, .99, .8, 1.1), (-.4, 1.03, -.7, .4), (-.03, .97, .9, 1.3), (.33, 1.0, -.9, .6), (.55, .99, .9, .2), (.93, 1.03, 1.0, .7)]
    X = [strand(f'fine{i}', H2 if i % 2 else MID, u, e, .026, 1.07, .013, ph, cu * .6, None, 1.2) for i, (u, e, cu, ph) in enumerate(fine)]
    g = lambda n, K, sw: group(n, (0, TOP, 0), K, anim='sway', sway=sw, hangMax=62)
    return [g('hairUnder', U, .24), g('hairL', O[:3] + X[:2], .33), g('hairM', O[3:9] + X[2:5], .29), g('hairR', O[9:] + X[5:], .33)]
P += fall_of_hair()
# ------------------------------------------------------------------ head: the fringe, a white band, the black veil in two long pieces
from anime_kit import _lerp
R4 = lambda v: round(v, 4)
hd = painted_head('nun', ears=False) + parted_hair(H1, H2, H3)  # (v51: the round face and the full fringe of v49 again, with smooth locks)
for o, s in ((-1, 'L'), (1, 'R')):
    L = lambda n, c, pts: lock(n + s, c, [[q[0], q[1], o * q[2], *q[3:]] for q in pts], out=(0, 0, 0))
    hd += [L('strandA', H1, [[.046, .08, .134, .06, .032], [.04, .0, .14, .076, .032], [.044, -.08, .134, .08, .027], [.058, -.17, .124, .07, .021], [.07, -.25, .126, .052, .016], [.066, -.33, .14, .03, .01], [.05, -.385, .154, .003, .003]]),
           L('strandB', H2, [[-.004, .1, .14, .06, .03], [-.016, .0, .154, .072, .032], [-.012, -.12, .15, .074, .027], [.002, -.24, .156, .062, .02], [-.002, -.35, .172, .04, .013], [-.02, -.43, .18, .003, .003]]),
           L('strandC', mix(H1, H3, .5), [[-.03, .06, .14, .06, .024], [-.045, -.06, .15, .064, .022], [-.05, -.2, .156, .056, .018], [-.07, -.34, .176, .044, .014], [-.085, -.46, .18, .026, .01], [-.09, -.55, .19, .003, .003]])]
closer(hd)
for q in hd:
    if q.get('shape') == 'lock': q['facet'] = False; q['smooth'] = 3; q['detail'] = 8; q.setdefault('fade', H2 if q['color'] != H2 else H1)
    elif q['name'] in ('crown', 'fringeShade', 'nape'): q['facet'] = False
    if q.get('shape') == 'lock' and q['name'][:4] in ('bang', 'tip', 'tipL', 'tipR'): q['points'] = [[R4(p[0] * (1 - .34 * u)), R4(p[1] - .012 * u), R4(p[2] * (1 - .2 * u)), *p[3:]] for p in q['points'] for u in [max(0, min(1, (p[1] - .15) / .03))]]
    if q['name'] == 'crown':
        for r in q['rings']: r[1] *= .9; r[2] *= .9; r[5] *= .86
CAP = [[-.1, .09, .137, -.02, 0, .188], [-.02, .115, .147, -.012, 0, .19], [.06, .135, .152, -.006, 0, .19], [.12, .148, .15, -.004, 0, .184], [.165, .15, .139, -.006, 0, .17], [.196, .135, .12, -.012, 0, .146], [.216, .106, .094, -.02, 0, .112], [.227, .062, .057, -.03, 0, .064], [.23, .004, .004, -.03, 0, .006]]; CR = Rings(CAP)
def rim(a): # the lower edge of the veil: over the brow in front, behind the ears, down to the nape
    a = abs((a + 180) % 360 - 180); return _lerp([[0, .155], [7, .165], [25, .159], [50, .132], [72, .09], [90, .035], [106, -.03], [128, -.07], [180, -.078]], a)
from anime_kit import _lerp
def up(a, d): # d metres higher along the cap (its upper line has no point in front)
    b = abs((a + 180) % 360 - 180); return min(.2295, rim(a) + d + (.01 * (1 - b / 7) * min(1, d / W_) if b < 7 else 0))
A_ = lambda a0, a1, n: [a0 + (a1 - a0) * i / n for i in range(n + 1)]
W_ = .05; front = A_(-108, 108, 22)
hd += [sheet('veilBand', WHITE, [[CR.on(up(a, W_ * t), a, .006 + .003 * math.sin(math.pi * t) + .022 * max(0, 1 - (a / 78) ** 2) * (1 - .55 * t)) for a in front] for t in (1, .66, .33, 0)]), cord('veilBandLow', GOLD, [CR.on(rim(a), a, .0085 + .022 * max(0, 1 - (a / 78) ** 2)) for a in front], .0044, detail=5, smooth=1)]
rows = [0, .1, .22, .36, .52, .68, .84, 1]; every = A_(0, 360, 40)
def dome(a, t): # from the band (or the hem behind) up to the crown
    if t == 1: return [-.03, .24, 0]
    y0 = up(a, W_ * .92 * max(0, min(1, (112 - abs((a + 180) % 360 - 180)) / 20))); y = y0 + (.23 - y0) * math.sin(t * math.pi / 2) ** .8; b = abs((a + 180) % 360 - 180); k = max(0, min(1, (b - 60) / 50)) * (1 - t); q = CR.on(min(.2298, y), a, .009 * (1 - t) + .006 + .013 * max(0, 1 - (b / 78) ** 2) * (1 - t) ** .6 + .0085 * k * math.cos(math.radians(a * 9))); return [q[0], q[1] + .008 * t * t, q[2]]
hd += [sheet('veilCap', BLACK, [[dome(a, t) for a in every] for t in rows[::-1]])]
hd += [gx('browCross', (*CR.on(.19, 0, .03)[:2], 0), .1, (0, 0, 24), w=.2)]
for o, s in ((-1, 'L'), (1, 'R')):
    hd += [gx('templeCross' + s, CR.on(.075, o * 74, .021), .155, (0, -64 * o, 0), w=.2)]
    # a white stripe with a golden edge runs from the crown down each side of the back
    st = lambda y, da, d: CR.on(y, o * (_lerp([[-.08, 134], [.08, 143], [.17, 150], [.215, 155]], y) + da), d); ys = (.216, .2, .17, .12, .06, 0, -.074)
    hd += [sheet('stripe' + s, WHITE, [[st(y, -_lerp([[0, 5], [.2, 7], [.216, 9]], y), .0195), st(y, 0, .02), st(y, _lerp([[0, 5], [.2, 7], [.216, 9]], y), .0195)] for y in ys]), cord('stripeHem' + s, GOLD, [st(y, -_lerp([[0, 5.4], [.2, 7.4], [.216, 9.4]], y), .021) for y in ys], .0026, detail=4, smooth=1)]
    # the veil: two broad pieces from the temples, black outside, white inside, that swing like hair
    hd.append(fall('veil' + s, (-.045, .06, o * .124), [[0, 0, 0, .07], [-.012, -.06, o * .014, .125], [-.034, -.14, o * .036, .155], [-.078, -.262, o * .076, .17], [-.12, -.375, o * .115, .182], [-.153, -.47, o * .15, .19], [-.17, -.53, o * .17, .195]], (.86, 0, o * -.5), .42, BLACK, WHITE, lin=.045, crosses=((.8, 0, .125),), hem0=.24, hangMax=80))
    # beneath them two narrow stoles, down to the knees
    hd.append(fall('stole' + s, (-.1, -.01, o * .12), [[0, 0, 0, .06], [-.06, -.2, o * .055, .07], [-.11, -.42, o * .105, .082], [-.14, -.64, o * .15, .096], [-.155, -.86, o * .19, .108], [-.162, -1.02, o * .215, .116]], (.62, 0, o * -.78), .55, BLACK, BLACK, .07, crosses=((.9, 0, .115),), sag=.06, mid=4, hangMax=88))
hd.append(fall('veilBack', (-.2, -.05, 0), [[0, 0, 0, .19], [-.009, -.03, 0, .2], [-.018, -.065, 0, .207], [-.024, -.097, 0, .21]], (0, 0, 1), .2, BLACK, BLACK3, hem=.0036, hem0=.85, hangMax=60))
P.append(group('head', (0, 1.695, 0), hd, rot=[0, 0, 11], anim='head'))
# ------------------------------------------------------------------ arms: a black band with a cross, then sheer sleeves that fall to the knee
def arm(sd):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd; look = {'alpha': .5}; r = lambda y, x, z, b=None: [y, x, z, 0, 0, b or x]
    ch = [loft(n + 'Fore', SK, F_FORE, detail=14, glow=.25), *band(n + 'Band', BLACK, -.118, -.066, .043, .0445, .042, .0435), gx(n + 'BandCross', (.0, -.088, o * .052), .085, face_side(o)), gx(n + 'BandCrossF', (.05, -.09, 0), .06),
          loft(n + 'SleeveUp', SHEER, [r(-.262, .062, .058, .068), r(-.2, .055, .052, .058), r(-.112, .043, .042)], detail=14, smooth=1, **look), loft(n + 'SleeveLow', SHEER, [r(-.4, .08, .06, .1), r(-.33, .07, .06, .082), r(-.262, .062, .058, .068)], detail=14, smooth=1, below=True, **look)]
    # the wide end of the sleeve: one cloth all the way round, short over the hand and long behind, swinging from the forearm
    def cloth(name, pos, x0, x1, z0, z1, short, long, waves, sway, c, hem=True, ex=1.4, rows=5, seg=30):
        T = [i / rows for i in range(rows + 1)]
        def at(t, a, d=0):
            q = math.radians(a); back = (1 - math.cos(q)) / 2; L_ = short + (long - short) * back ** ex + .05 * math.cos(waves * q) * (.35 + back); w = t ** .8; X = x0 + (x1 - x0) * w; Z = z0 + (z1 - z0) * w; f = 1 + .12 * t * math.cos(waves * q + 1.2)
            return [(X * math.cos(q) * (1 if math.cos(q) > 0 else 1.25)) * f - .1 * t * t * back, -L_ * t, (Z * math.sin(q)) * f + d]
        K = [sheet(name + 'Cloth', c, [[at(t, 360 * i / seg) for i in range(seg + 1)] for t in T], **look)]
        if hem: K += [cord(name + 'Hem', GOLD, [at(1, 360 * i / (seg * 2)) for i in range(seg * 2 + 1)], .0036, detail=4, smooth=1), cord(name + 'Line', WHITE, [at(.93, 360 * i / seg, .001) for i in range(seg + 1)], .0024, detail=3, smooth=1)]
        return group(name, pos, K, anim='sway', sway=sway, hangLoose=True, hangMax=150, hangSpring=.8, below=True), at(1, 180)
    a, end = cloth(n + 'Bell', (-.004, -.35, 0), .068, .135, .055, .1, .16, .5, 5, .8, SHEER); b, _ = cloth(n + 'BellIn', (-.03, -.36, 0), .05, .1, .045, .075, .2, .6, 5, .9, SHEER2, hem=False, ex=1.9)
    a['children'].append(gx(n + 'BellCross', (end[0], end[1] - .05, 0), .1, (0, 90, 0))); a['children'].append(cord(n + 'BellCord', GOLD2, [[end[0], end[1], 0], [end[0], end[1] - .024, 0]], .003, detail=3))
    ch += [a, b, *hand(n, sd, -.515, SK)]
    return part(n, 'loft', SK, (0, 1.448, o * .148), anim=n, rot=[-o * 16, 0, 0], detail=14, glow=.25, rings=sided(F_ARM, o), children=ch)
P += [arm('L'), arm('R')]
P = fuller(P, F_TORSO, ((.06, 1.38, .056), (.0572, .054, .0585)), SK, .95)
for s in 'LR': hang(P, ['strandA' + s], .28, 'frontLock' + s, hangMax=30); hang(P, ['strandB' + s, 'strandC' + s], .3, 'sideLock' + s, hangMax=34)
P = rebody(P, SK, body=F_TORSO, cup=((.06, 1.38, .056), (.0572, .054, .0585)), amount=.95, rim=24, side=False, legs=(.36, .735), chin=10)  # v59
save({'id': 'hero_nun', 'note': "The Nun (v49), made by tools/gen_nun.py. +X is forward, +Z is the character's right, +Y is up.", 'merge': True, 'rig': {'knee': .36, 'elbow': .262, 'heels': True}, 'quiverSocket': {'pos': [-.27, 1.3, .02], 'rot': [-14, 0, 8]}, 'parts': P})
