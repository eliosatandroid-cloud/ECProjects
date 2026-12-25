"""v58: writes data/models/hero_monk.json (the Monk):   python3 tools/gen_monk.py
It replaces edits made to that file in the Model editor. After the concept picture: black and gold over one shoulder, red cords, a wide sleeve on the right arm,
the left one bare with a cloud tattoo. +X forward, +Z his right, +Y up."""
from anime_kit import *
from base_body import rebody
HAIR, HAIR2, HAIR3 = '#4a3b39', '#5e4e4a', '#352a29'
BLACK, BLACK2, BLACK3, TRIM, TRIM2, RED, RED2, CLOUD, INK, VEIL, WOOD = '#483b39', '#5b4c49', '#352b2a', '#ab8658', '#806343', '#98343a', '#74252b', '#7a6a64', '#574649', '#968e8e', '#5b4540'
SK = '#fadac6'; P = []; HIP = .965
TORSO = [[.9, .062, .074, 0, 0, .074], [.945, .094, .13, 0, 0, .106], [1.01, .103, .148, 0, 0, .118], [1.08, .096, .132, 0, 0, .102], [1.15, .092, .124, 0, 0, .092], [1.22, .097, .134, 0, 0, .094], [1.3, .106, .15, 0, 0, .1], [1.385, .105, .161, 0, 0, .1], [1.44, .084, .156, -.003, 0, .09], [1.475, .058, .116, -.006, 0, .07], [1.505, .044, .062, -.006, 0, .05]]
B = Rings(TORSO)
SWIRL = [[[-.5, -.1], [-.34, .1], [-.14, .06], [-.12, -.1], [-.24, -.12], [-.26, -.02]], [[-.14, .06], [.0, .26], [.2, .2], [.2, .02], [.07, .0], [.08, .1]], [[.2, .02], [.36, .12], [.52, -.02], [.4, -.14]], [[-.36, -.26], [-.1, -.2], [.12, -.3], [.34, -.22]]]
def clouds(n, at, z, c=CLOUD, r=.0042, flip=1, lines=SWIRL, **k):
    """Curling clouds on a surface: at(across, up) = a point on it, in metres."""
    return [cord(f'{n}{i}', c, [at(x * z * flip, y * z) for x, y in L], r, detail=3, smooth=2, **k) for i, L in enumerate(lines)]
def flap(n, a, y, w, L, out, sway, tip=.075, cloth=BLACK, lining=BLACK3, trim=TRIM, start=.6, cl=(), skew=0, look={}, d=.02, **k):
    """A pointed panel that hangs from the belt at angle a (0 = front, 90 = his right). w: width below, L: length, out: how far it stands off, cl: clouds (along 0..1, across -1..1, size)."""
    pos = B.on(y, a, d); f = math.radians(a); nx, nz = math.cos(f), math.sin(f); sx, sz = -nz, nx; rows = 6; cols = 4
    def at(t, u, h=0.0): # t: 0..1 down, u: -1..1 across
        ww = w * (start + (1 - start) * t ** .8) / 2; q = out * t ** 1.25 + h + .014 * (1 - u * u) * t; o = u * ww + skew * t; return [nx * q + sx * o, -L * t, nz * q + sz * o]
    T = [i / rows for i in range(rows + 1)]; U = [-1 + 2 * i / cols for i in range(cols + 1)]; low = lambda u, e=0, h=0: [v + g for v, g in zip(at(1, u, h), (nx * .008, -(tip + e) * (1 - abs(u)) - e * .4, nz * .008))]
    K = [sheet(n + 'Cloth', cloth, [[at(t, u) for u in U] for t in T] + [[low(u) for u in U]], **look)]
    if lining: K.append(sheet(n + 'Lining', lining, [[at(t, u, -.005) for u in U] for t in T] + [[low(u, 0, -.005) for u in U]], **look))
    if trim: K += [cord(n + 'Trim' + q, trim, [at(t, o, .002) for t in (.0, .35, .7, 1)] + [low(0, .002, .002)], .0062, detail=4, smooth=1) for o, q in ((-1, 'A'), (1, 'B'))]
    for i, (t0, u0, z) in enumerate(cl): K += clouds(f'{n}Cloud{i}_', lambda x, v: at(min(1.0, t0 - v / L), max(-.9, min(.9, u0 + 2 * x / w)), .0045), z, r=.0062)
    return group(n, pos, K, anim='sway', sway=sway, **k)
# ------------------------------------------------------------------ legs: wide trousers gathered below the knee, wrapped calves, open sandals
def leg(sd):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd
    G = Rings(sided([[.05, .092, .088, 0, -.004, .102], [-.06, .108, .102, 0, .002, .11], [-.18, .119, .114, 0, .006, .118], [-.3, .132, .128, 0, .01, .13], [-.4, .142, .138, -.002, .012, .142], [-.48, .137, .134, -.006, .012, .142], [-.535, .108, .106, -.01, .01, .114], [-.56, .074, .073, -.012, .008, .08]], o))
    L = Rings(sided([[-.54, .056, .056, -.012, .006, .062], [-.62, .05, .05, -.013, .004, .056], [-.7, .043, .043, -.014, .003, .048], [-.79, .037, .037, -.014, .003, .04], [-.86, .036, .036, -.013, .003, .039]], o))
    turn = lambda c, q, s0, r=.0062: cord(n + q, c, [L.on(-.625 - .115 * i / 12, s0 + (300 * i / 12) * (1 if s0 > 0 else -1), .0085) for i in range(13)], r, detail=4, smooth=1, below=True)
    foot = [loft(n + 'FootTop', BLACK, [[-.075, .058, .044, .008, 0, .05], [-.03, .047, .043, 0, 0, .047], [.03, .042, .042, 0, 0, .045]], detail=12, facet=True, smooth=1),
            lock(n + 'Foot', BLACK, [[-.064, -.05, 0, .056, .07], [-.03, -.05, 0, .084, .086], [.03, -.056, 0, .09, .076], [.082, -.068, 0, .094, .05], [.106, -.074, 0, .09, .04]], side=[0, 0, 1], smooth=1, detail=10, facet=True),
            *[egg(f'{n}Toe{i}', SK, (.136 - .009 * i - (.004 if i == 0 else 0), -.083, -o * (.034 - .0165 * i)), (.03 - .0025 * i, .0145 - .0012 * i, .0108 - .0012 * i + (.0035 if i == 0 else 0)), 8, glow=.25) for i in range(5)],
            lock(n + 'Sole', WOOD, [[-.078, -.1, 0, .068, .026], [-.03, -.101, 0, .098, .026], [.05, -.102, 0, .108, .024], [.13, -.102, 0, .112, .024], [.166, -.101, 0, .086, .022], [.182, -.1, 0, .04, .018]], side=[0, 0, 1], smooth=1, detail=6), part(n + 'Heel', 'box', WOOD, (-.045, -.108, 0), size=[.055, .016, .078]),
            *[cord(n + q, c, [[x, -.094, .052], [x + .012, -.074, .044], [x + .02 + dx, -.052 + dy, 0], [x + .012, -.074, -.044], [x, -.094, -.052]], r, detail=5, smooth=1) for q, c, x, dx, dy, r in (('StrapA', TRIM, .082, .004, .012, .0085), ('StrapB', RED, .102, .004, .004, .0065))], part(n + 'Stud', 'octa', TRIM, (.11, -.036, 0), radius=.013, scale=[1, .8, 1]),
            cord(n + 'HeelStrap', TRIM, [[.056, -.012, 0], [.022, -.03, .046], [-.04, -.046, .044], [-.066, -.05, 0], [-.04, -.046, -.044], [.022, -.03, -.046], [.056, -.012, 0]], .0068, detail=5, smooth=1), gem(n + 'SideStud', TRIM, (.018, -.034, o * .05), .011, 1, .9)]
    ch = [L.shell(n + 'Calf', BLACK2, (-.85, -.78, -.7, -.62, -.55), .003, 12, facet=True, smooth=1), loft(n + 'Gather', BLACK3, [[-.612, .068, .067, -.012, o * .006, .074], [-.6, .073, .072, -.012, o * .006, .079], [-.558, .076, .075, -.012, o * .007, .083]], detail=12, facet=True, smooth=1, below=True), ring(n + 'GatherTrim', TRIM, -.61, .0705, .0695, .005, cx=-.012, cz=o * .006, back=.0765, below=True),
          turn(RED, 'WrapA', 20), turn(RED, 'WrapB', -20), turn(TRIM, 'WrapC', 90, .0045), turn(TRIM, 'WrapD', -90, .0045), ring(n + 'WrapLow', RED, -.748, .047, .047, .0068, cx=-.014, cz=o * .003, back=.051, below=True),
          loft(n + 'Cuff', BLACK, [[-.822, .05, .049, -.013, o * .003, .053], [-.8, .054, .053, -.013, o * .003, .057], [-.765, .053, .052, -.014, o * .003, .056]], detail=12, facet=True, smooth=1, below=True), ring(n + 'CuffTrim', TRIM, -.768, .0545, .0535, .0045, cx=-.014, cz=o * .003, back=.0575, below=True),
          *[cord(f'{n}Fold{i}', BLACK3, [G.on(y, a * o, .0015) for y, a in Q], .0042, detail=4, smooth=1) for i, Q in enumerate((((.0, 24), (-.16, 34), (-.32, 30), (-.47, 14)), ((-.1, 118), (-.26, 128), (-.42, 122), (-.5, 112)), ((-.05, -40), (-.24, -46), (-.42, -38))))],
          *clouds(n + 'Cloud', lambda x, y: G.on(-.4 + y, 78 * o + math.degrees(x / .14) * o, .003), .2, r=.0085), *clouds(n + 'CloudF', lambda x, y: G.on(-.45 + y, 14 * o + math.degrees(x / .14) * o, .003), .12, r=.007, flip=-1),
          group(n + 'FootPart', (-.014, -.852, o * .003), foot, rot=[o * 9, -o * 12, 0])]
    return part(n, 'loft', BLACK, (0, HIP, o * .084), anim=n, rot=[-o * 9, 0, 0], detail=16, facet=True, rings=G.rows[::-1], children=ch)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ body: a wrapped top over the right shoulder, the left one bare
P += [B.shell('trousers', BLACK, (.9, .945, 1.01, 1.08), 0, 16, facet=True), loft('bodySkin', SK, [r for r in TORSO if r[0] > 1.1], detail=24, glow=.25), *man_neck(SK)]
P += [egg('pec' + s, SK, (.064, 1.392, o * .068), (.047, .038, .06), 14, glow=.25, rot=[0, o * -14, 0]) for o, s in ((-1, 'L'),)] + [cord('collarBone', '#e0b59e', [[.05, 1.478, -.04], [.052, 1.474, -.08], [.036, 1.468, -.12]], .0032, detail=4, smooth=1, glow=.25), cord('bladeBone', '#e0b59e', [B.on(1.43, -150, -.001), B.on(1.38, -146, -.0005), B.on(1.34, -138, -.001)], .003, detail=4, smooth=1, glow=.25)]
EDGE = [(1.497, 40, 140), (1.478, 27, 153), (1.45, 9, 170), (1.415, -13, 192), (1.375, -36, 216), (1.33, -60, 240), (1.29, -78, 258), (1.262, -89, 269)]
fine = [(y0 + (y1 - y0) * i / 2, a0 + (a1 - a0) * i / 2, b0 + (b1 - b0) * i / 2) for (y0, a0, b0), (y1, a1, b1) in zip(EDGE, EDGE[1:]) for i in range(2)] + [EDGE[-1]]
lift = lambda y, a: .009 + (.012 * max(0, math.cos(math.radians(a))) if 1.36 < y < 1.43 else 0)
P += [sheet('wrapTop', BLACK, [[B.on(y, a + (b - a) * i / 26, lift(y, a + (b - a) * i / 26)) for i in range(27)] for y, a, b in fine]), B.shell('wrapLow', BLACK, (1.06, 1.15, 1.2, 1.264), .009, 24)]
P += [cord('edgeF', TRIM, [B.on(y, a, lift(y, a) + .002) for y, a, b in fine], .0062, detail=5, smooth=1), cord('edgeB', TRIM, [B.on(y, b, lift(y, b) + .002) for y, a, b in fine], .0062, detail=5, smooth=1), cord('edgeSide', TRIM, [B.on(1.262, a, .011) for a in (-89, -95, -100)] , .0062, detail=5)]
P += [cord('cordF', RED, [B.on(y - .028, a + 6, lift(y - .028, a + 6) + .007) for y, a, b in fine[1:]], .0056, detail=5, smooth=1), cord('cordF2', RED, [B.on(y, a, lift(y, a) + .006) for y, a in ((1.385, 34), (1.36, 24), (1.335, 13), (1.31, 2), (1.285, -11), (1.26, -24), (1.23, -39), (1.2, -52), (1.17, -66))], .005, detail=5, smooth=1), cord('overlap', TRIM, [B.on(y, a, lift(y, a) + .004) for y, a in ((1.375, 48), (1.34, 40), (1.3, 30), (1.26, 19), (1.22, 8), (1.165, -8))], .0048, detail=4, smooth=1),
      cord('cordB', RED, [B.on(y - .028, b - 6, .0145) for y, a, b in fine[1:]], .0056, detail=5, smooth=1)]
P += [cord('foldR' + str(i), BLACK3, [B.on(y, a, .0098) for y, a in Q], .0038, detail=4, smooth=1) for i, Q in enumerate((((1.26, 60), (1.2, 40), (1.15, 26)), ((1.24, 150), (1.19, 170), (1.15, 182)), ((1.24, -70), (1.19, -50), (1.15, -40))))]
# the stand-up collar, held by a strap to the right shoulder
P += [loft('collar', BLACK, [[1.488, .064, .084, -.008, 0, .07], [1.51, .056, .066, -.008, 0, .062], [1.575, .06, .064, -.004, 0, .064]], detail=16, smooth=1, facet=True), loft('collarIn', BLACK3, [[1.52, .05, .058, -.007, 0, .055], [1.574, .056, .06, -.004, 0, .06]], detail=14, smooth=1), ring('collarTop', TRIM, 1.576, .0605, .0645, .0052, cx=-.004, back=.0645), ring('collarLow', TRIM, 1.49, .065, .085, .0045, cx=-.008, back=.071),
      *[cord('collarV' + s, TRIM, [[.057, 1.574, o * .014], [.053, 1.54, o * .008], [.058, 1.503, 0]], .0046, detail=4) for o, s in ((-1, 'L'), (1, 'R'))]]
def knot(n, pos, a, s):
    k = flower(n, pos, s, (0, -a, 0))
    for q in k['children']: q['color'] = RED if 'Petal' in q['name'] else TRIM if 'Loop' in q['name'] or 'Gem' in q['name'] else q['color']
    return k
def drop(n, pos, s, sway):
    t = tassel(n, pos, s, sway)
    for q in t['children']: q['color'] = {'Bead': TRIM, 'Neck': RED2, 'Band': TRIM, 'Fringe': RED}[q['name'][len(n):]]
    t['children'].append(cord(n + 'Cord', RED, [[0, .03 * s, 0], [0, -.004 * s, 0]], .0042 * s, detail=4)); return t
P += [knot('knotF', B.on(1.418, 38, .024), 38, 1.45), drop('tasselF', B.on(1.36, 38, .034), 1.0, .3), knot('knotF2', [.062, 1.478, .034], 20, .8), knot('knotB', B.on(1.41, 146, .02), 146, 1.4), drop('tasselB', B.on(1.352, 146, .03), 1.0, .3), knot('knotB2', B.on(1.475, 166, .014), 166, .8)]
# ------------------------------------------------------------------ the sash and what hangs from it
P += [B.shell('waist', BLACK2, (1.035, 1.08, 1.13, 1.165), .016, 20, facet=True), ring('waistTrim', TRIM, 1.166, *[v + .018 for v in B.at(1.166)[1:3]], .0042, back=B.at(1.166)[5] + .018), ring('waistLow', TRIM2, 1.036, *[v + .018 for v in B.at(1.036)[1:3]], .0042, back=B.at(1.036)[5] + .018)]
P += sash_belt(B, 'sash', RED, 1.1, .006, 0, .023, .062, RED2, .014) + sash_belt(B, 'sash2', RED2, 1.072, -.012, .006, .026, .03, None, .012)
q = B.on(1.092, -10, .044); P += [{'name': 'boss', 'pos': R(q), 'rot': [0, 10, 0], 'children': [part('bossDisc', 'cylinder', TRIM, (0, 0, 0), radiusTop=.044, radiusBottom=.044, height=.012, detail=12, rot=[0, 0, 90]), part('bossRim', 'torus', '#c79f68', (.004, 0, 0), rot=[0, 90, 0], radius=.041, tube=.0065, detail=12), *[part(f'bossLoop{i}', 'torus', '#c79f68', (.009, .02 * math.sin(math.pi / 2 * i + .78), .02 * math.cos(math.pi / 2 * i + .78)), rot=[0, 90, 0], radius=.013, tube=.0036, detail=7) for i in range(4)], part('bossHeart', 'octa', '#d9b57c', (.012, 0, 0), radius=.016, scale=[.6, 1, 1])]}]
P += [flap('strip', 15, 1.06, .085, .4, .06, .5, .06, RED, RED2, TRIM, .8, d=.036, hangMax=60), drop('beltTassel', [v + d for v, d in zip(B.on(1.035, -12, .056), (0, 0, 0))], 1.5, .4), flap('tailL', -62, 1.07, .07, .3, .07, .55, .04, RED, RED2, None, .55, skew=-.03, d=.034, hangMax=60), flap('tailL2', -54, 1.07, .055, .2, .05, .5, .035, RED2, RED2, None, .55, d=.03, hangMax=60)]
S_ = [(44, .2, .4, .075, .02, ((.62, 0, .13),)), (92, .2, .3, .1, 0, ()), (132, .21, .33, .1, 0, ((.7, 0, .12),)), (180, .22, .4, .09, 0, ((.72, 0, .15),)), (-132, .21, .33, .1, 0, ()), (-90, .2, .32, .1, 0, ((.66, 0, .12),)), (-44, .19, .28, .075, -.02, ())]
P += [flap(f'skirt{i}', a, 1.05, w, L, out, .34, .085, start=.62, cl=cl, skew=sk, d=.017 + .004 * (i % 2), hangMax=55) for i, (a, w, L, out, sk, cl) in enumerate(S_)]
P += [flap('veil' + s, a, 1.045, .17, .6, .17, .5, .09, VEIL, None, TRIM, .5, skew=k, look={'alpha': .5}, d=.028, hangMax=70) for s, a, k in (('L', -152, -.05), ('R', 156, .05))]
# ------------------------------------------------------------------ head
P.append(group('head', (0, 1.672, 0), painted_head('monk') + spiky_hair(HAIR, HAIR2, HAIR3, seed=1, back=1.02), rot=[0, 0, 11], anim='head'))
# ------------------------------------------------------------------ arms
ARM = [[.034, .012, .012, 0, -.012], [.01, .037, .037, 0, -.004], [-.03, .043, .043], [-.09, .041, .04], [-.17, .0355, .035], [-.26, .032, .032]]; FORE = [[-.26, .032, .032], [-.315, .0355, .0345], [-.39, .031, .03], [-.49, .023, .022]]
def arm(sd):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd; A = Rings([[*r, 0, 0, r[1]] for r in FORE]); U = Rings([[r[0], r[1], r[2], 0, 0, r[1]] for r in ARM])
    x = lambda c, q, a0: cord(n + q, c, [A.on(-.335 - .1 * i / 8, o * (a0 + 170 * i / 8), .0125) for i in range(9)], .0048, detail=4, smooth=1)
    ch = [loft(n + 'Fore', SK, FORE, detail=14, glow=.25),
          loft(n + 'Bracer', BLACK, [[-.47, .034, .033], [-.44, .036, .035], [-.36, .0425, .041], [-.318, .048, .047], [-.306, .046, .045]], detail=12, facet=True, smooth=1), ring(n + 'BracerTop', TRIM, -.309, .049, .048, .0045), x(RED, 'LaceA', -20), x(RED, 'LaceB', 150), ring(n + 'LaceTop', RED, -.334, .049, .0475, .0055), ring(n + 'LaceLow', RED, -.446, .0385, .0375, .0055), ring(n + 'LaceLow2', TRIM2, -.458, .037, .036, .004), egg(n + 'LaceKnot', RED, A.on(-.334, 62 * o, .02), (.011, .009, .011), 6),
          loft(n + 'Glove', BLACK, [[-.5, .0255, .0245], [-.462, .031, .03]], detail=12, facet=True, smooth=1), *hand(n, sd, -.52, SK, BLACK, 0.97)]
    if sd == 'L': # bare, with the clouds
        spiral = [[.023 * (1 - .8 * i / 16) * math.cos(1.2 + i * .72), .023 * (1 - .8 * i / 16) * math.sin(1.2 + i * .72)] for i in range(17)]; at = lambda x_, y_: U.on(-.06 + y_, -90 + math.degrees(x_ / .042), .0012)
        ch += [cord(n + 'Swirl', INK, [at(*q) for q in spiral], .0058, detail=5, smooth=1), cord(n + 'SwirlOut', INK, [at(.034 * math.cos(a), .034 * math.sin(a)) for a in [2.6 + i * .42 for i in range(11)]], .0048, detail=4, smooth=1), *[cord(f'{n}Tat{i}', INK, [at(a, b) for a, b in Q], .0045, detail=4, smooth=2) for i, Q in enumerate((((-.03, -.03), (-.012, -.05), (.01, -.044), (.006, -.034)), ((.032, -.026), (.026, -.05), (.004, -.06), (-.014, -.072), (-.004, -.082)), ((.03, .012), (.05, .0), (.046, -.022), (.034, -.012)), ((-.034, .008), (-.052, -.006), (-.044, -.028)), ((-.024, -.058), (-.03, -.076), (-.012, -.09), (.012, -.084))))],
               loft(n + 'Band', BLACK, [[-.19, .0405, .0395], [-.16, .0425, .0415]], detail=12, smooth=1), ring(n + 'BandA', RED, -.162, .0425, .0415, .0042), ring(n + 'BandB', RED, -.188, .041, .04, .0042)]
    else: # the wide sleeve
        r = lambda y, x_, z, b=None: [y, x_, z, 0, 0, b or x_]; ch += [loft(n + 'Shoulder', BLACK, [r(-.13, .0635, .062, .066), r(-.05, .06, .059, .062), r(.0, .053, .052, .056), r(.03, .037, .037, .039), r(.044, .004, .004, .004)], detail=14, facet=True, smooth=1), loft(n + 'SleeveUp', BLACK, [r(-.262, .078, .07, .086), r(-.2, .07, .066, .076), r(-.12, .063, .0615, .0655)], detail=14, smooth=1, facet=True), loft(n + 'SleeveLow', BLACK, [r(-.33, .092, .077, .106), r(-.262, .078, .07, .086)], detail=14, smooth=1, facet=True, below=True), loft(n + 'SleeveIn', BLACK3, [r(-.33, .089, .074, .103), r(-.27, .05, .05, .055)], detail=12, below=True)]
        T = [i / 4 for i in range(5)]; SEG = 24
        def at(t, a, d=0):
            q = math.radians(a); back = (1 - math.cos(q)) / 2; L_ = .105 + .13 * back ** 1.3; w = t ** .85; X = .088 + (.128 - .088) * w; Z = .074 + (.108 - .074) * w; f = 1 + .06 * t * math.cos(5 * q + 1.2)
            return [((X + d) * math.cos(q) * (1 if math.cos(q) > 0 else 1.22)) * f - .05 * t * t * back, -L_ * t, (Z + d) * math.sin(q) * f]
        A_ = [360 * i / SEG for i in range(SEG + 1)]
        ch.append(group(n + 'Bell', (0, -.32, 0), [sheet(n + 'BellCloth', BLACK, [[at(t, a) for a in A_] for t in T]), sheet(n + 'BellIn', BLACK3, [[at(t, a, -.005) for a in A_] for t in T]), sheet(n + 'BellTrim', TRIM, [[at(t, a, .0025) for a in A_] for t in (.86, 1.0)]), *clouds(n + 'BellCloud', lambda x_, y_: at(max(0, min(.8, .5 - y_ / .19)), 95 + math.degrees(x_ / .12), .004), .19, r=.0072), *clouds(n + 'BellCloudB', lambda x_, y_: at(max(0, min(.8, .5 - y_ / .19)), 200 + math.degrees(x_ / .12), .004), .19, r=.0072, flip=-1)],
                        anim='sway', sway=.55, hangLoose=True, hangMax=120, hangSpring=.9, below=True))
    return part(n, 'loft', SK, (0, 1.45, o * .162), anim=n, rot=[-o * 15, 0, 0], detail=14, glow=.25, rings=sided(ARM, o), children=ch)
P += [arm('L'), arm('R')]
P = rebody(P, SK, 'm', body=TORSO, drop=('pecL',), legs=(.36, .852), chin=10)  # v59
save({'id': 'hero_monk', 'note': "The Monk (v58), made by tools/gen_monk.py. +X is forward, +Z is the character's right, +Y is up.", 'merge': True, 'rig': {'knee': .36, 'elbow': .262, 'gait': 'martial'}, 'quiverSocket': {'pos': [-.25, 1.27, .06], 'rot': [-18, 0, 8]}, 'parts': P})
