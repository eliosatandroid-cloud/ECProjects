"""Writes data/models/hero_nun.json (the Nun, v49):   python3 tools/gen_nun.py
It replaces edits made to that file in the Model editor. A black halter leotard bound in gold, white stockings, a veil that falls in two long pieces left and right,
two narrow stoles, sheer sleeves that hang like water, and golden crosses everywhere. +X forward, +Z her right, +Y up."""
from anime_kit import *
BLACK, BLACK2, BLACK3, GOLD, GOLD2, WHITE, WHITE2, WHITE3 = '#3a312f', '#584b48', '#2a2322', '#d0a660', '#a07a42', '#f8f4f4', '#e2d9e0', '#c3b7c4'
SHEER, SHEER2 = '#efe9f3', '#dcd2e2'; H1, H2, H3 = '#ecd08c', '#f6e2aa', '#c9a463'; SK = '#fcdfd0'; P = []; B = Rings(F_TORSO)
def gx(n, pos, s, rot=(0, 0, 0), c=GOLD, c2=GOLD2, **k):
    """A golden Latin cross whose arms widen to blunt points. Faces +X. s: its height in metres."""
    a = lambda q, L, up, w: lock(n + q, c, [[0, 0, 0, w * .62, w * .5], [0, up[0] * L * .7, up[1] * L * .7, w * .8, w * .52], [0, up[0] * L * .82, up[1] * L * .82, w * 1.7, w * .5], [0, up[0] * L, up[1] * L, .002, .003]], side=[0, 1, 0] if up[1] else [0, 0, 1], detail=4, smooth=1)
    return {'name': n, 'pos': R(pos), 'rot': list(rot), **k, 'children': [a('Up', .36 * s, (1, 0), .15 * s), a('Down', .64 * s, (-1, 0), .15 * s), a('Left', .33 * s, (0, -1), .15 * s), a('Right', .33 * s, (0, 1), .15 * s), part(n + 'M', 'octa', c2, (.004, 0, 0), radius=.12 * s, scale=[.62, 1, 1])]}
def fall(n, pos, pts, side, sway, cloth, lining, tip=None, lin=0.0, crosses=(), sag=.12, look={}, hem=.0052, mid=5, **k):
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
        V = [-.97, *U[1:-1], 1.22]; K += [sheet(n + 'Lining', lining, [[at(t, u, -.008) for u in V] for t in T] + [[low(u, lin, -.008, 1.04) for u in V]], **look), sheet(n + 'Inside', cloth, [[at(t, u, -.016) for u in U] for t in T], **look), cord(n + 'HemIn', GOLD, [at(.985, u, -.0175) for u in (-1, -.5, 0, .5, 1)], hem, detail=4, smooth=1)]
    elif lining: K.append(sheet(n + 'Lining', lining, [[at(t, u, -.005, 1.02) for u in U] for t in T], **look))
    if tip: K += [sheet(n + 'Point', GOLD, [[at(.985, u, .001) for u in (-1, -.5, 0, .5, 1)], [low(u, tip * (1 - abs(u)), .001) for u in (-1, -.5, 0, .5, 1)]]), sheet(n + 'PointIn', cloth, [[at(.985, u, .003) for u in (-.7, -.35, 0, .35, .7)], [low(u, tip * .62 * (1 - abs(u) / .7) + .0005, .0035) for u in (-.7, -.35, 0, .35, .7)]])]
    if hem: K += [cord(n + 'Hem' + q, GOLD, [at(t, u, .001) for t in (.04, .3, .55, .8, 1)], hem * .62, detail=4, smooth=1) for u, q in ((-1, 'A'), (1, 'B'))] + ([] if tip else [cord(n + 'HemLow', GOLD, [at(.985, u, .002) for u in (-1, -.5, 0, .5, 1)], hem * 1.25, detail=4, smooth=1)])
    yaw = math.degrees(math.atan2(-m[2], m[0])); K += [gx(f'{n}Cross{i}', at(t, u, .008), z, (0, yaw, math.degrees(math.atan2(end[0] * m[0] + end[2] * m[2], -end[1])))) for i, (t, u, z) in enumerate(crosses)]
    if lin: K += [gx(f'{n}CrossIn{i}', at(t, u, -.024), z, (0, yaw + 180, 0)) for i, (t, u, z) in enumerate(crosses)]
    return group(n, pos, K, anim='sway', sway=sway, **k)
# ------------------------------------------------------------------ legs: white stockings held by a black and gold band, high black court shoes
def leg(sd):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd; G = Rings(sided(F_LEG, o)); top = -.135
    foot = pump(n, o, WHITE, BLACK, BLACK2, GOLD2, BLACK3) + [ring(n + 'Strap', GOLD, .03, .036, .034, .0046, cx=.0, back=.038, seg=14), gx(n + 'ToeCross', (.083, -.178, 0), .052, (0, 0, 56)), gx(n + 'HeelCross', (-.058, -.066, 0), .04, (0, 180, 8))]
    ch = [G.shell(n + 'Thigh', SK, (top - .01, -.09, -.05, 0, .04, .06), .0022, 18, glow=.25), *G.strap(n + 'Band', BLACK, top - .006, .022, .0055, GOLD), gx(n + 'BandCross', G.on(top - .012, o * 22, .012), .078, (0, -22 * o, 0)), gx(n + 'BandCrossB', G.on(top - .012, o * 118, .012), .06, (0, -118 * o, 0)),
          group(n + 'FootPart', (-.02, -.735, o * .014), foot, rot=[o * 7, 0, 0])]
    return part(n, 'loft', WHITE, (0, .98, o * .086), anim=n, rot=[-o * 7.2, 0, 0], detail=18, glow=.12, rings=G.rows[::-1], children=ch)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ body: the leotard, open at the sides, laced with gold
HP = [[.928, .046, .05, 0, 0, .07], [.965, .087, .13, 0, 0, .114], [1.02, .1065, .171, 0, 0, .137], [1.075, .1065, .164, 0, 0, .129], [1.105, .102, .15, 0, 0, .12]]; HR = Rings(HP)
P += [loft('hips', SK, HP, detail=22, glow=.25), loft('bodySkin', SK, F_TORSO, detail=24, glow=.25), loft('neck', SK, [[1.5, .038, .046, -.006], [1.545, .0325, .0345, -.004], [1.63, .034, .035, .004]], detail=14, glow=.25)]
FRONT = [(1.345, 66), (1.3, 64), (1.25, 60), (1.2, 61), (1.15, 72), (1.112, 84), (1.0905, 88)]; LOW = [(1.105, 86), (1.075, 80), (1.045, 66), (1.01, 48), (.975, 35), (.945, 38), (.93, 60)]
BACK = [(1.21, 56), (1.17, 66), (1.135, 80), (1.112, 88), (1.0905, 92)]; LOWB = [(1.105, 90), (1.075, 84), (1.045, 70), (1.01, 53), (.975, 40), (.945, 42), (.93, 70)]
band_ = lambda Q, n, rows, d, at0=0, c=BLACK: sheet(n, c, [[Q.on(y, at0 - a + 2 * a * i / 10, d) for i in range(11)] for y, a in rows])
P += [band_(B, 'suitFront', FRONT, .0046), band_(HR, 'suitLow', LOW, .0046), band_(B, 'suitBack', BACK, .0046, 180), band_(HR, 'suitLowBack', LOWB, .0046, 180), loft('suitMid', BLACK, [[.922, .03, .03, 0, 0, .045], [.934, .054, .056, 0, 0, .078]], detail=12, smooth=1),
      *[sheet('suitJoin' + q, BLACK, [[B.on(1.135, at0 + a, .0062) for a in A] , [B.on(1.105, at0 + a, .0095) for a in A], [HR.on(1.07, at0 + a, .0058) for a in A]]) for q, at0, A in (('A', 0, [-72 + 14.4 * i for i in range(11)]), ('B', 180, [-79 + 15.8 * i for i in range(11)]))],
      cord('suitSeam', BLACK2, [B.on(y, 0, .0056) for y in (1.33, 1.27, 1.2, 1.12)] + [HR.on(y, 0, .0056) for y in (1.07, 1.02)], .0022, detail=3, smooth=1), gx('backCross', HR.on(1.03, 180, .012), .085, (0, 180, 6))]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [cord('sideHem' + s, GOLD, [B.on(y, o * a, .006) for y, a in FRONT], .0036, detail=4, smooth=1), cord('legHem' + s, GOLD, [HR.on(y, o * a, .006) for y, a in LOW[:-1]], .0036, detail=4, smooth=1), cord('backHem' + s, GOLD, [B.on(y, 180 + o * a, .006) for y, a in BACK], .0034, detail=4, smooth=1), cord('legHemB' + s, GOLD, [HR.on(y, 180 + o * a, .006) for y, a in LOWB[:-1]], .0034, detail=4, smooth=1)]
    P += [cord(f'lace{i}{s}', GOLD if i % 2 else BLACK2, [B.on(y, o * a, .0055), B.on((y + yy) / 2, o * (a + b) / 2, .0062), B.on(yy, o * b, .0055)], .0029, detail=4) for i, (y, a, yy, b) in enumerate(((1.13, 78, 1.17, 114), (1.17, 68, 1.13, 100), (1.17, 68, 1.2, 122), (1.2, 62, 1.17, 114), (1.24, 61, 1.2, 122), (1.24, 61, 1.27, 108)))]
    # the chest: black cups joined to a high collar, with an opening between
    P += [egg('cup' + s, BLACK, (.06, 1.38, o * .056), (.0572, .054, .0585), 16, facet=False), cord('cupTop' + s, GOLD, [[.093, 1.379, o * .004], [.1135, 1.412, o * .026], [.108, 1.431, o * .058], [.08, 1.437, o * .092], [.046, 1.428, o * .118]], .0036, detail=4, smooth=1), cord('cupSeam' + s, BLACK2, [[.092, 1.335, o * .05], [.114, 1.362, o * .06], [.116, 1.392, o * .063], [.104, 1.424, o * .066]], .0024, detail=3, smooth=1)]
    Y = [(1.514, 2, 80), (1.488, 3, 60), (1.465, 10, 58), (1.44, 20, 60), (1.415, 34, 66)]; P += [wrap(B, 'yoke' + s, BLACK, [(y, o * a, o * b) for y, a, b in Y], .0065, 6), cord('yokeIn' + s, GOLD, [B.on(y, o * a, .009) for y, a, b in Y], .0034, detail=4, smooth=1), cord('yokeOut' + s, GOLD, [B.on(y, o * b, .008) for y, a, b in Y], .0034, detail=4, smooth=1)]
    # a bow on each hip, from which a strap with a cross hangs
    a = o * 66; q = HR.on(1.07, a, .014); P += [bow('hipBow' + s, q, .72, BLACK, BLACK2, (0, -a, 0), .6), gem('hipStone' + s, GOLD, HR.on(1.07, a, .034), .013, 1.2, .7), fall('hipStrap' + s, HR.on(1.06, a, .012), [[0, 0, 0, .02], [.003, -.07, o * .006, .025], [.002, -.15, o * .008, .022]], (math.sin(math.radians(-a)), 0, math.cos(math.radians(a))), .4, BLACK, None, .012, crosses=((.45, 0, .034),), sag=0, hem=.0036, mid=3, hangMax=50),
        ]
P += [loft('collar', BLACK, [[1.505, .046, .056, -.006], [1.53, .041, .046, -.005], [1.582, .0425, .0445, -.002]], detail=14, smooth=1), ring('collarTop', GOLD, 1.582, .0435, .0455, .0036, cx=-.002, detail=4), ring('collarLow', GOLD, 1.508, .048, .058, .0036, cx=-.006, detail=4), gx('collarCross', (.062, 1.508, 0), .082, (0, 0, 10)), gx('chestCross', (.112, 1.437, 0), .088, (0, 0, 4)), cord('chestCord', GOLD2, [[.068, 1.485, 0], [.098, 1.462, 0], [.111, 1.45, 0]], .0026, detail=3, smooth=1)]
# ------------------------------------------------------------------ hair: long and golden, parted in the middle
P += long_hair((H1, H2), H3, ends=(1.0, .97, .93, .96, .9, .92, .95, .92, .97, 1.01), curl=.34, k0=.96, w=.074, low=.99)
# ------------------------------------------------------------------ head: the fringe, a white band, the black veil in two long pieces
hd = painted_head('nun', ears=False) + parted_hair(H1, H2, H3)
for o, s in ((-1, 'L'), (1, 'R')):
    L = lambda n, c, pts: lock(n + s, c, [[q[0], q[1], o * q[2], *q[3:]] for q in pts], out=(0, 0, 0))
    hd += [L('strandA', H2, [[.036, .08, .136, .05, .03], [.022, .0, .146, .048, .028], [.03, -.09, .138, .04, .022], [.055, -.18, .128, .034, .016], [.06, -.27, .136, .026, .012], [.05, -.34, .15, .003, .003]]), L('strandB', H1, [[-.004, .1, .14, .06, .03], [-.016, .0, .154, .06, .03], [-.01, -.12, .15, .05, .024], [.012, -.24, .158, .038, .016], [.006, -.36, .172, .003, .003]])]
closer(hd)
CAP = [[-.14, .05, .1, -.03, 0, .14], [-.07, .08, .148, -.022, 0, .176], [0, .11, .16, -.012, 0, .19], [.07, .135, .166, -.006, 0, .194], [.13, .15, .163, -.004, 0, .19], [.17, .15, .15, -.006, 0, .178], [.2, .128, .124, -.01, 0, .154], [.225, .088, .086, -.016, 0, .112], [.24, .04, .04, -.02, 0, .056], [.243, .004, .004, -.022, 0, .006]]; CR = Rings(CAP)
def rim(a): # the lower edge of the veil: over the brow in front, behind the ears, down to the nape
    a = abs((a + 180) % 360 - 180); return _lerp([[0, .148], [25, .142], [50, .12], [72, .082], [92, .03], [112, -.03], [135, -.07], [180, -.08]], a)
from anime_kit import _lerp
def up(a, d): # d metres higher along the cap
    return min(.2425, rim(a) + d)
A_ = lambda a0, a1, n: [a0 + (a1 - a0) * i / n for i in range(n + 1)]
W_ = .058; front = A_(-108, 108, 22)
hd += [sheet('veilBand', WHITE, [[CR.on(up(a, W_ * t), a, .006 + .003 * math.sin(math.pi * t)) for a in front] for t in (1, .66, .33, 0)]), cord('veilBandLow', GOLD, [CR.on(rim(a), a, .0085) for a in front], .0044, detail=5, smooth=1), cord('veilBandTop', GOLD, [CR.on(up(a, W_), a, .009) for a in front], .0034, detail=4, smooth=1)]
rows = [0, .1, .22, .36, .52, .68, .84, 1]; every = A_(0, 360, 40)
def dome(a, t): # from the band (or the hem behind) up to the crown
    if t == 1: return [-.024, .257, 0]
    y0 = up(a, W_ * .92 * max(0, min(1, (112 - abs((a + 180) % 360 - 180)) / 20))); y = y0 + (.243 - y0) * math.sin(t * math.pi / 2) ** .8; b = abs((a + 180) % 360 - 180); k = max(0, min(1, (b - 60) / 50)) * (1 - t); q = CR.on(min(.2428, y), a, .009 * (1 - t) + .006 + .0085 * k * math.cos(math.radians(a * 9))); return [q[0], q[1] + .012 * t * t, q[2]]
hd += [sheet('veilCap', BLACK, [[dome(a, t) for a in every] for t in rows[::-1]]), cord('veilNape', GOLD2, [CR.on(rim(a), a, .0125) for a in A_(108, 252, 14)], .0036, detail=4, smooth=1)]
hd += [gx('browCross', (*CR.on(.186, 0, .022)[:2], 0), .098, (0, 0, -8))]
for o, s in ((-1, 'L'), (1, 'R')):
    hd += [gx('templeCross' + s, CR.on(.075, o * 84, .024), .165, (0, -84 * o, 0)), cord('capFold' + s, BLACK2, [dome(o * a, t) for a, t in ((128, .02), (124, .3), (112, .55), (80, .78), (40, .92))], .0042, detail=4, smooth=1)]
    side = (.5, 0, o * -.87)
    # the veil: two broad pieces, black outside, white inside, that swing like hair
    hd.append(fall('veil' + s, (-.05, .05, o * .152), [[0, 0, 0, .1], [-.022, -.1, o * .022, .125], [-.045, -.24, o * .062, .15], [-.06, -.38, o * .105, .175], [-.07, -.5, o * .142, .195], [-.076, -.6, o * .17, .205]], side, .42, BLACK, WHITE, lin=.05, crosses=((.84, 0, .13),), hangMax=80))
    # beneath them two narrow stoles, down to the knees
    hd.append(fall('stole' + s, (-.1, -.01, o * .13), [[0, 0, 0, .06], [-.045, -.2, o * .045, .07], [-.08, -.42, o * .09, .082], [-.1, -.64, o * .135, .096], [-.112, -.86, o * .175, .108], [-.118, -1.02, o * .2, .116]], (.62, 0, o * -.78), .55, BLACK, BLACK2, .07, crosses=((.9, 0, .115),), sag=.06, mid=4, hangMax=88))
hd.append(fall('veilBack', (-.19, .03, 0), [[0, 0, 0, .16], [-.045, -.08, 0, .19], [-.07, -.17, 0, .21], [-.082, -.26, 0, .22]], (0, 0, 1), .26, BLACK, WHITE2, hem=.0046, hangMax=60))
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
for s in 'LR': hang(P, ['strandA' + s], .28, 'frontLock' + s, hangMax=30); hang(P, ['strandB' + s], .3, 'sideLock' + s, hangMax=34)
save({'id': 'hero_nun', 'note': "The Nun (v49), made by tools/gen_nun.py. +X is forward, +Z is the character's right, +Y is up.", 'merge': True, 'rig': {'knee': .36, 'elbow': .262}, 'quiverSocket': {'pos': [-.27, 1.3, .02], 'rot': [-14, 0, 8]}, 'parts': P})
