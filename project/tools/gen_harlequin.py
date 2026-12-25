"""Writes data/models/hero_harlequin.json (the anime Harlequin, v34.1):   python3 tools/gen_harlequin.py
It replaces edits made to that file in the Model editor. Measured on the concept picture: 1.9 m from the tips of her pointe shoes to the top
of the hair. She has the body and the head all heroines share (anime_kit), and always stands on her toes: she comes from the circus."""
from anime_kit import *
from base_body import rebody
HAIR, HAIR2, HAIR3 = '#dc7f94', '#eb97a8', '#b9607a'
BLACK, BLACK2, RED, RED2, WINE, GOLD, GOLD2, CREAM, CREAM2 = '#362b31', '#4b3d44', '#a51d36', '#bb2c46', '#641a2b', '#c79a57', '#e3c083', '#f3eae8', '#d8c9cb'
PALE, PALE2, DARK, DARK2 = '#f0e7e7', '#d6c9cd', '#4b3b40', '#2f2429'
SK = '#fbdccd'; P = []; B = Rings(F_TORSO)
def bow2(n, pos, w, h, rot=(0, 0, 0), c=BLACK, c2=RED, bl=.02, tails=None, thick=.03, lean=0, mid=None):
    """A bow of black cloth with red diamonds and gold hems, a bell for a knot. Faces +X. w: from the knot to the end of a loop, h: height of a loop."""
    K = []
    for o, q in ((-1, 'A'), (1, 'B')):
        L = [[0, 0, o * .06 * w, h * .3, thick * .8], [thick * .5, h * .06 + lean * o * w * .3, o * .36 * w, h * .72, thick * 1.25], [thick * .35, h * .1 + lean * o * w * .7, o * .74 * w, h, thick * 1.1], [0, h * .06 + lean * o * w, o * w, h * .84, thick * .35]]
        K += [lock(n + 'Rim' + q, GOLD, [[p[0] - .002, p[1], p[2] + (o * .006 if i == 3 else 0), p[3] + .012, p[4] * .62] for i, p in enumerate(L)], side=[0, 1, 0], smooth=1, detail=4), lock(n + 'Loop' + q, c, L, side=[0, 1, 0], smooth=1, detail=6),
              *([lock(n + 'Mid' + q, mid, [[p[0] + thick * .3 * (i > 0), p[1], p[2] * (.97 if i == 3 else 1), p[3] * .7, p[4] * .8] for i, p in enumerate(L)], side=[0, 1, 0], smooth=1, detail=6)] if mid else []), lock(n + 'Fold' + q, WINE, [[thick * .55, h * .02, o * .08 * w, h * .12, thick * .5], [thick * 1.12, h * .04 + lean * o * w * .25, o * .34 * w, h * .16, thick * .5], [thick * .95, h * .08 + lean * o * w * .5, o * .55 * w, .003, .004]], side=[0, 1, 0], smooth=1, detail=4)]
        for i, (u, v, z) in enumerate(((.5, .27, .2), (.52, -.24, .2), (.82, .03, .17))):
            x = thick * ((.86 if u < .7 else .66) + (.26 if mid else 0)); yy = h * .08 + lean * o * w * u; K.append(sheet(f'{n}Dia{i}{q}', c2, [[[x, yy + h * (v + z), o * u * w], [x, yy + h * (v + z), o * u * w + .0005]], [[x + .003, yy + h * v, o * (u - .15) * w], [x + .003, yy + h * v, o * (u + .15) * w]], [[x, yy + h * (v - z), o * u * w], [x, yy + h * (v - z), o * u * w + .0005]]]))
    if bl: K.append(bell(n + 'Bell', (thick * .55 + bl * .5, bl * 1.3, 0), bl))
    return {'name': n, 'pos': R(pos), 'rot': list(rot), 'children': K + (tails or [])}
def strip(n, a, b, c, c2=None, gold=True, bend=.0):
    """A ribbon with pointed end between two edges a and b (lists of points, top to bottom), gold hems, and a red lining at the tip."""
    m = [[(p[i] + q[i]) / 2 + (bend if i == 0 else 0) for i in range(3)] for p, q in zip(a, b)]; K = [sheet(n + 'Cloth', c, [[p, k, q] for p, k, q in zip(a, m, b)])]
    if gold: K += [cord(n + 'HemA', GOLD, a, .0036, detail=4, smooth=1), cord(n + 'HemB', GOLD, b, .0036, detail=4, smooth=1)]
    return K
# ------------------------------------------------------------------ legs: one white, one black stocking with diamonds, pointe shoes with crossed ribbons
def ankle_bow(n, o):
    """The bow behind the ankle and its two long ribbons (v48): they fly behind her, then come to rest and hang straight down to the floor, just clear of the shoe."""
    y = math.radians(180 + 52 * o); out = [bow(n + 'Bow', (-.03, .002, o * .03), .74, RED, RED2, (0, 180 + 52 * o, 0), 0)]; spot = lambda x, z: (-.03 + x * math.cos(y) + z * math.sin(y), -.001, o * .03 - x * math.sin(y) + z * math.cos(y))
    for k, j, L, c in ((-1, 'A', .29, RED2), (1, 'B', .268, RED)):
        w = ((0, .008, .008, 0), (.16, .030, .012, .008), (.42, .038, .014, .013), (.72, .036, .013, .018), (.92, .033, .012, .021), (1, .024, .010, .022))  # (how far down, its width, how far out, how far to the side)
        T = [(a, r, t, u) for a, r, t, u in w]; at = lambda f, x, z, e=0: [x, -L * f + e, k * z]
        out.append(group(f'{n}Ribbon{j}', spot(.012, k * .005), [  # (beside the bow, not in it: a moving part keeps only its own turn)
            sheet(f'{n}Ribbon{j}Cloth', c, [[at(f, x, z - wd / 2, .012 if i == 5 else 0), at(f, x + .003 * (1 if i % 2 else -1), z), at(f, x, z + wd / 2, .012 if i == 5 else 0)] for i, (f, wd, x, z) in enumerate(T)]),
            *[cord(f'{n}Ribbon{j}Hem{q}', GOLD, [at(f, x, z + s * wd / 2, .012 if i == 5 else 0) for i, (f, wd, x, z) in enumerate(T)], .0015, detail=3, smooth=1) for q, s in (('A', -1), ('B', 1))]],
            rot=[0, 180 + 52 * o, 0], anim='sway', sway=.95, hangLoose=True, hangMax=170, hangSpring=.6))
    return out
def leg(sd):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd; sock, dia, shoe, sole = (PALE, PALE2, '#f1e7e6', RED) if sd == 'R' else (DARK, DARK2, '#352a2e', WINE)
    R_ = [[.03, .089, .083, 0, 0, .1], [-.07, .081, .077, 0, 0, .086], [-.18, .07, .067, -.013, 0, .071], [-.27, .058, .0565, -.03, 0, .058], [-.33, .0555, .055, -.04, -.002, .057], [-.41, .049, .0545, -.05, -.004, .062], [-.5, .039, .045, -.055, -.007, .05], [-.58, .0295, .0325, -.058, -.01, .034], [-.65, .0265, .028, -.057, -.012, .03]]
    G = Rings(sided(R_, o)); up = lambda rows, d: [[r[0], r[1] + d, r[2] + d, r[3], r[4], r[5] + d] for r in rows]
    # the foot, stretched to its tip: the shin runs on in a straight line in front, the heel stands out behind (heights below the ankle)
    F = [[.03, .0265, .028, 0, 0, .031], [-.02, .0265, .0285, 0, 0, .036], [-.05, .0265, .0315, 0, 0, .056], [-.076, .0265, .0355, 0, 0, .074], [-.1, .026, .0365, 0, 0, .0775], [-.14, .025, .0355, 0, 0, .0625], [-.18, .025, .0352, .001, 0, .049], [-.215, .0258, .034, .002, 0, .043], [-.25, .0235, .031, .002, 0, .037], [-.28, .017, .0235, .0, 0, .028], [-.305, .0125, .0185, -.002, 0, .019], [-.312, .011, .0165, -.002, 0, .017]]
    Q = Rings(F); S = Rings(up(F, .0036))
    vee = [(-.055, 118), (-.075, 96), (-.1, 78), (-.13, 62), (-.16, 48), (-.185, 34), (-.205, 17), (-.214, 0)] # the opening of the shoe
    def edge(y, most=92): # how far round the opening reaches at a height
        if y >= vee[0][0]: return most
        for (y0, a0), (y1, a1) in zip(vee, vee[1:]):
            if y0 >= y >= y1: return min(most, a0 + (a1 - a0) * (y0 - y) / (y0 - y1) - 3)
        return 0
    sides = [sheet(f'{n}ShoeSide{k}', shoe, [[S.on(y, a + (180 - a) * i / 6, 0) for i in range(7)] if k > 0 else [S.on(y, -a - (180 - a) * i / 6, 0) for i in range(7)] for y, a in vee[:-1] + [(-.214, 2)]]) for k in (1, -1)]
    foot = [loft(n + 'Foot', sock, F[:9], detail=14), *sides, loft(n + 'Shoe', shoe, up(F[7:], .0036), detail=26, smooth=1),
        cord(n + 'ShoeRim', GOLD, [S.on(y, a, .001) for y, a in vee] + [S.on(y, -a, .001) for y, a in vee[-2::-1]], .0034, detail=4), gem(n + 'ShoeDrop', GOLD2, S.on(-.217, 0, .003), .008, 1.5, .5),
        sheet(n + 'Sole', sole, [[S.on(y, a, .0025) for a in (180 - k, 180 - k * .5, 180, 180 + k * .5, 180 + k)] for y, k in ((-.142, 5), (-.158, 20), (-.18, 30), (-.21, 34), (-.25, 34), (-.285, 36), (-.309, 38))]),
        sheet(n + 'Heel', RED, [[S.on(y, 180 + k * u, .0028) for u in (-1, -.5, 0, .5, 1)] for y, k in ((-.058, 17), (-.072, 30), (-.088, 37), (-.104, 33), (-.12, 22), (-.138, 3))]),
        *[cord(f'{n}HeelRim{t}', GOLD, [S.on(y, 180 + u * k, .003) for y, k in ((-.056, 19), (-.072, 32), (-.088, 39), (-.104, 35), (-.12, 24), (-.141, 0))], .0032, detail=4) for t, u in (('A', -1), ('B', 1))],
        *[loft(f'{n}Tie{i}', c, [[y0, .0295 + e, .031 + e, 0, 0, .034 + e], [y1, .0295 + e, .0312 + e, 0, 0, .0345 + e]], detail=12, smooth=1) for i, (y0, y1, e, c) in enumerate(((-.012, .012, 0, RED), (-.0145, -.011, .001, GOLD), (.011, .0145, .001, GOLD)))],
        *[lock(f'{n}Lace{i}{t}', RED if i % 2 == 0 else RED2, [[*Q.on(y0 + (y1 - y0) * f, k * max(-edge(y0 + (y1 - y0) * f), min(edge(y0 + (y1 - y0) * f), a)), .0024 + (.0016 if k > 0 else 0)), .0125, .003] for f, a in ((0, 92), (.18, 68), (.34, 38), (.5, 0), (.66, -38), (.82, -68), (1, -92))], side=[0, 1, 0], smooth=1, detail=4) for i, (y0, y1) in enumerate(((-.014, -.075), (-.075, -.135), (-.135, -.188))) for k, t in ((1, 'A'), (-1, 'B'))],
        *ankle_bow(n, o)]
    ch = [*[sheet(f'{n}Dia{j}{i}', dia, [[G.on(y + h * f, a + (u - 2) / 2 * wd * g, .0016) for u in range(5)] for f, g in ((1, .02), (.5, .5), (0, 1), (-.5, .5), (-1, .02))]) for j, a in enumerate((o * 6, o * 96, 186, -o * 84)) for i, (y, h, wd) in enumerate(((-.12, .036, 15), (-.205, .034, 17), (-.285, .03, 18), (-.37, .034, 19), (-.455, .032, 20), (-.532, .027, 22)))], *([loft(n + 'Thigh', SK, [G.at(y, .0014) for y in (.03, 0, -.028)], detail=18, smooth=1, glow=.25), *G.strap(n + 'StockTop', PALE, -.066, .04, .0035, PALE2)] if sd == 'R' else []),
          *G.strap(n + 'Garter', RED, -.034, .02, .006, GOLD), *G.strap(n + 'GarterLow', BLACK, -.045, .011, .0055), *G.strap(n + 'GarterTop', BLACK, -.0145, .009, .0055)]
    a = o * 16; q = G.on(-.026, a, .014); t = []
    for k, j, dz, y in ((-1, 'A', -.034, -.075), (1, 'B', .03, -.085)):
        t.append(group(f'{n}GarterTail{j}', (0, -.006, k * .008), [*strip(f'{n}GarterStrip{j}', [[0, 0, k * -.006], [.004, y * .5, dz * .5 - .008], [.0, y, dz - .012]], [[0, 0, k * .006], [.004, y * .5, dz * .5 + .01], [.0, y * .92, dz + .014]], RED), bell(f'{n}GarterBell{j}', (.002, y, dz), .0145)], anim='sway', sway=.5))
    ch += [bow2(n + 'GarterBow', q, .05, .044, (0, -a, 0), bl=.0115, thick=.016, tails=t), group(n + 'FootPart', (-.057, -.64, -o * .012), foot)]
    return part(n, 'loft', sock, (.03, .95, o * .082), anim=n, detail=18, rings=G.rows[::-1], children=ch)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ body: a corset of black and red panels, open over the belly
P += [loft('briefs', BLACK, [[.95, .05, .06, 0, 0, .075], [.975, .085, .125, 0, 0, .112], [1.02, .1045, .16, 0, 0, .13], [1.075, .1045, .155, 0, 0, .124], [1.105, .1, .148, 0, 0, .118]], detail=22), loft('bodySkin', SK, F_TORSO, detail=24, glow=.25), loft('neck', SK, [[1.5, .038, .046, -.006], [1.545, .0325, .0345, -.004], [1.63, .034, .035, .004]], detail=14, glow=.25)]
yb = [(1.345, 104), (1.335, 120), (1.322, 140), (1.308, 160), (1.295, 180)] # the top edge behind: a V
back = [[B.on(t * y + (1 - t) * 1.17, a, .0055) for y, a in yb + [(y, 360 - a) for y, a in yb[-2::-1]]] for t in (1, .72, .45, .2, 0)]
P += [sheet('corsetBack', BLACK, back), cord('corsetBackRim', RED, [B.on(y + .004, a, .008) for y, a in yb + [(y, 360 - a) for y, a in yb[-2::-1]]], .0062, detail=5), cord('corsetBackHem', GOLD, [B.on(y - .005, a, .0095) for y, a in yb + [(y, 360 - a) for y, a in yb[-2::-1]]], .003, detail=4)]
for i, (y, a) in enumerate(((1.25, 180), (1.25, 148), (1.25, 212), (1.205, 164), (1.205, 196), (1.29, 134), (1.29, 226))): P.append(sheet(f'backDia{i}', WINE, [[B.on(y + .026, a, .0066), B.on(y + .026, a + .4, .0066)], [B.on(y, a - 7, .0072), B.on(y, a + 7, .0072)], [B.on(y - .026, a, .0066), B.on(y - .026, a + .4, .0066)]]))
for o, s in ((-1, 'L'), (1, 'R')):
    ys = (1.338, 1.3, 1.26, 1.22, 1.187); inn = (9, 15, 22, 27, 33); mid = (34, 37, 42, 46, 40); out = (62, 64, 66, 66, 64)
    P += [wrap(B, 'panelIn' + s, BLACK, [(y, o * a, o * b) for y, a, b in zip(ys, inn, mid)], .006), wrap(B, 'panelRed' + s, RED, [(y + (.006 if i == 4 else 0), o * a, o * b) for i, (y, a, b) in enumerate(zip(ys, mid, out))], .006), wrap(B, 'panelSide' + s, BLACK, [(y + (.012 if i == 4 else 0), o * a, o * 106) for i, (y, a) in enumerate(zip(ys, out))], .0056),
          cord('hemIn' + s, GOLD, [B.on(y, o * a, .0085) for y, a in zip(ys, inn)] + [B.on(1.178, o * 37, .0085)], .0046, detail=5), cord('hemMid' + s, GOLD, [B.on(y, o * a, .0085) for y, a in zip(ys, mid)], .004, detail=5), cord('hemOut' + s, GOLD, [B.on(y, o * a, .008) for y, a in zip(ys, out)], .0032, detail=4),
          cord('hemLow' + s, GOLD, [B.on(1.178, o * 37, .0085), B.on(1.193, o * 52, .0085), B.on(1.199, o * 78, .0085), B.on(1.197, o * 104, .0085)], .0044, detail=5), gem('panelStud' + s, GOLD2, B.on(1.235, o * 33, .009), .008, 1.2, .5),
          egg('cup' + s, RED if o > 0 else BLACK, (.06, 1.378, o * .056), (.0565, .053, .0575), 14, facet=True), cord('cupTop' + s, GOLD, [[.098, 1.382, o * .005], [.1105, 1.407, o * .028], [.107, 1.426, o * .056], [.082, 1.434, o * .09], [.056, 1.426, o * .108]], .0046, detail=5), cord('cupSeam' + s, GOLD, [[.089, 1.335, o * .062], [.112, 1.36, o * .07], [.1135, 1.388, o * .072], [.1, 1.42, o * .07]], .0034, detail=4),
          cord('halter' + s, RED if o < 0 else BLACK, [[.036, 1.53, o * .026], [.048, 1.496, o * .05], [.064, 1.462, o * .078], [.078, 1.432, o * .092]], .0078, detail=5), cord('halterHem' + s, GOLD, [[.042, 1.528, o * .021], [.054, 1.494, o * .044], [.07, 1.46, o * .071], [.084, 1.432, o * .085]], .003, detail=4),
          cord('backStrap' + s, '#a99a9c', [[-.026, 1.505, o * .058], [-.066, 1.47, o * .07], [-.084, 1.42, o * .072], [-.082, 1.37, o * .072], [-.07, 1.322, o * .07]], .0042, detail=5)]
P += [sheet('belowFrill', CREAM, [[[.0885, 1.352, -.024], [.094, 1.354, -.008], [.094, 1.354, .008], [.0885, 1.352, .024]], [[.092, 1.325, -.03], [.1, 1.318, -.01], [.1, 1.318, .01], [.092, 1.325, .03]]]), gem('heartDrop', GOLD2, (.109, 1.372, 0), .013, 1.7, .5), gem('heartDropLow', GOLD, (.105, 1.35, 0), .008, 1.4, .6)]
# the collar, its bow and bell
P += [loft('collar', BLACK, [[1.512, .041, .05, -.006], [1.53, .038, .043, -.005], [1.566, .039, .041, -.002]], detail=14, smooth=1), loft('collarTop', BLACK2, [[1.552, .0375, .0395, -.003], [1.576, .046, .049, -.001]], detail=36, smooth=1, wave=[9, -.004], facet=True), loft('collarLow', BLACK2, [[1.5, .051, .061, -.006], [1.52, .0395, .046, -.005]], detail=36, smooth=1, wave=[9, .004], facet=True), *band('collarBand', RED, 1.53, 1.55, .0395, .0395, .0425, .0425, cx=-.004)]
nt = [group('neckTail' + s, (.006, -.012, o * .012), strip('neckStrip' + s, [[0, 0, -o * .008], [.012, -.03, o * .008], [.012, -.062, o * .026]], [[0, .004, o * .012], [.012, -.022, o * .034], [.008, -.05, o * .062]], RED), anim='sway', sway=.3, hangMax=26) for o, s in ((-1, 'L'), (1, 'R'))]
P += [bow2('neckBow', (.05, 1.532, 0), .07, .062, (0, 0, 6), RED, BLACK, .0225, nt, .022), gem('neckDrop', GOLD, (.066, 1.478, 0), .012, 1.5, .5), bow('neckBowBack', (-.046, 1.538, 0), .5, RED, RED2, (0, 180, 0), 0)]
# ------------------------------------------------------------------ skirt: a white petticoat, red and black frills, red drapes with a chain, a black apron
def tier(n, c, y0, r0, y1, r1, wave, trim=None, seg=44, front=.82, rear=.78):
    q = [loft(n, c, [[y1, r1 * front, r1, 0, 0, r1 * rear], [(y0 * .42 + y1 * .58), (r0 * .4 + r1 * .62) * front, r0 * .4 + r1 * .62, 0, 0, (r0 * .4 + r1 * .62) * rear], [y0, r0 * .8, r0, 0, 0, r0 * .92]], detail=seg, smooth=1, wave=wave, facet=True)]
    return q + ([wavy(n + 'Edge', trim, y1, r1 * front, r1, wave, .0042, back=r1 * rear)] if trim else [])
P += tier('skirtE', CREAM, 1.1, .17, 1.008, .262, [17, .014], None, 68) + tier('skirtD', RED, 1.14, .155, 1.042, .27, [12, .02], GOLD, 48) + tier('skirtC', BLACK, 1.18, .125, 1.112, .232, [11, .02], GOLD, 44) + tier('skirtB', WINE, 1.2, .112, 1.142, .21, [10, .017], None, 40) + tier('skirtA', BLACK, 1.222, .1, 1.166, .18, [8, .014], None, 40)
P += [loft('waist', BLACK, [[1.196, .089, .104, 0, 0, .084], [1.222, .083, .096, 0, 0, .076]], detail=18, smooth=1), sheet('waistPoint', BLACK, [[[.0835, 1.246, -.001], [.0835, 1.246, .001]], [[.09, 1.222, -.03], [.09, 1.222, .03]], [[.097, 1.198, -.045], [.097, 1.198, .045]]]), cord('waistHem', GOLD, [[.092, 1.2, -.052], [.0925, 1.222, -.031], [.0865, 1.248, 0], [.0925, 1.222, .031], [.092, 1.2, .052]], .0038, detail=4), gem('waistRuby', '#e0304a', (.094, 1.222, 0), .0125, 1.35, .55, glow=.2), gem('waistDrop', BLACK2, (.1, 1.195, 0), .01, 1.5, .5)]
ap = [[(.094, 1.2), (.166, 1.158), (.212, 1.118), (.236, 1.076)], [.03, .06, .09, .108]]
P.append(group('apron', (.09, 1.2, 0), [sheet('apronCloth', BLACK, [[[x - .09 - abs(u) * .012 + .008 * math.cos(u * 9) * (i / 3), y - 1.2 + (.006 * math.cos(u * 9) if i == 3 else 0), w * u] for u in (-1, -.75, -.5, -.25, 0, .25, .5, .75, 1)] for i, ((x, y), w) in enumerate(zip(*ap))]), cord('apronHem', GOLD, [[.146 - abs(u) * .012 + .008 * math.cos(u * 9), -.124 + .006 * math.cos(u * 9), .108 * u] for u in [k / 8 - 1 for k in range(17)]], .004, detail=4, smooth=1)], anim='sway', sway=.12, hangMax=14))
for o, s in ((-1, 'L'), (1, 'R')): # the drapes: curved over the hips from the middle, gold hems, a chain and bells
    X = lambda z, y: .2 * math.sqrt(max(.02, 1 - (z / .262) ** 2)) * (1.0 - (y - 1.09) * 2.6) + .016
    top = [(.024, 1.196), (.06, 1.192), (.1, 1.187), (.14, 1.182), (.176, 1.178)]; low = [(.066, 1.158), (.1, 1.13), (.138, 1.116), (.176, 1.12), (.206, 1.146)]
    g = lambda q, d=0: [X(q[0], q[1]) + d, q[1], o * q[0]]; md = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(top, low)]
    P += [sheet('drape' + s, RED, [[g(q) for q in top], [g(q, .004) for q in md], [g(q, .003) for q in low]]), cord('drapeHem' + s, GOLD, [g(q, .005) for q in low], .0046, detail=5), cord('drapeEdge' + s, GOLD, [g(top[0], .003), g(md[0], .007), g(low[0], .005)], .0036, detail=4), cord('chain' + s, GOLD2, [g((.06, 1.158), .012), g((.09, 1.118), .014), g((.135, 1.1), .014), g((.18, 1.114), .012)], .0032, detail=4),
          bell('skirtBell' + s, g((.146, 1.106), .022), .0165, anim='sway', sway=.35), bell('skirtBellB' + s, g((.118, 1.1), .018), .012, anim='sway', sway=.35), bell('hemBell' + s, (.02, 1.012, o * .246), .0155, anim='sway', sway=.45), bell('hemBellB' + s, (-.13, 1.012, o * .2), .0145, anim='sway', sway=.45)]
# ------------------------------------------------------------------ the great bow behind: two loops, two red tails, two long tails with diamonds and bells
P += [bow2('backBow', (-.13, 1.2, 0), .182, .158, (0, 180, 0), RED, RED2, bl=.034, thick=.05, lean=-.07, mid=BLACK)]
for o, s in ((-1, 'L'), (1, 'R')):
    v = lambda p: [p[0] + .14, p[1] - 1.19, o * p[2]]
    A = [v(p) for p in ((-.145, 1.185, .006), (-.195, 1.03, .044), (-.25, .86, .088), (-.302, .69, .128))]; C = [v(p) for p in ((-.14, 1.195, .04), (-.2, 1.06, .115), (-.262, .92, .19), (-.316, .792, .256))]; tip = v((-.325, .645, .186))
    m = lambda t, u, d=0: (lambda i, f: [A[i][k] * (1 - u) * (1 - f) + A[i + 1][k] * (1 - u) * f + C[i][k] * u * (1 - f) + C[i + 1][k] * u * f - (d if k == 0 else 0) for k in range(3)])(min(2, int(t * 3)), t * 3 - min(2, int(t * 3)))
    K = [sheet('tailCloth' + s, BLACK, [[m(t, u, .008 * math.sin(math.pi * u)) for u in (0, .33, .67, 1)] for t in (0, .2, .4, .6, .8, 1)]), sheet('tailTip' + s, RED, [[A[3], m(1, .33, .008), m(1, .67, .008), C[3]], [tip, tip, [tip[0], tip[1], tip[2] + .0004], [tip[0], tip[1], tip[2] + .0004]]]),
         cord('tailHemA' + s, GOLD, A, .0052, detail=5, smooth=2), cord('tailHemB' + s, GOLD, C, .0052, detail=5, smooth=2), cord('tailHemC' + s, GOLD, [A[3], m(1, .5, .01), C[3]], .0068, detail=5), cord('tailHemD' + s, WINE, [A[3], tip], .003, detail=4, smooth=1), cord('tailHemE' + s, WINE, [C[3], tip], .003, detail=4, smooth=1), bell('tailBell' + s, tip, .026)]
    for i in range(5): # diamonds down the middle, seen from behind; halves at the sides
        t = .2 + i * .165; e = .085; K.append(sheet(f'tailDia{i}{s}', RED, [[m(t - e, .5, .012), m(t - e, .505, .012)], [m(t, .27, .0125), m(t, .73, .0125)], [m(min(1, t + e), .5, .012), m(min(1, t + e), .505, .012)]]))
        if i < 4: K += [sheet(f'tailHalf{i}{j}{s}', WINE, [[m(t + .083 - e * .8, u0, .006), m(t + .083 - e * .8, u0 + .004, .006)], [m(t + .083, u0, .006), m(t + .083, u1, .0105)], [m(min(1, t + .083 + e * .8), u0, .006), m(min(1, t + .083 + e * .8), u0 + .004, .006)]]) for j, u0, u1 in ((0, .03, .22), (1, .966, .78))]
    P.append(group('bowTail' + s, (-.14, 1.19, 0), K, anim='sway', sway=.42))
    P.append(group('redTail' + s, (-.15, 1.18, o * .02), strip('redStrip' + s, [[0, 0, o * .004], [-.045, -.09, o * .045], [-.078, -.185, o * .085]], [[0, .008, o * .03], [-.045, -.06, o * .092], [-.074, -.13, o * .142]], RED, bend=-.01) + [sheet('redTip' + s, RED2, [[[-.078, -.185, o * .085], [-.074, -.13, o * .142]], [[-.082, -.185, o * .13], [-.082, -.1851, o * .1305]]])], anim='sway', sway=.36))
# ------------------------------------------------------------------ head: rose hair parted in the middle, bows with bells
hd = painted_head('harlequin') + parted_hair(HAIR, HAIR2, HAIR3, True)
cap = [[-.075, .07, .088, -.012, 0, .104], [-.03, .1, .118, -.006, 0, .142], [.04, .12, .137, -.002, 0, .169], [.11, .13, .1395, -.002, 0, .17], [.16, .112, .122, -.006, 0, .152], [.195, .08, .088, -.01, 0, .112], [.214, .046, .052, -.014, 0, .068]]; C_ = Rings(cap)
hd.append(loft('backCap', HAIR, cap, detail=22, smooth=2, arc=[88, 272]))
for o, s in ((-1, 'L'), (1, 'R')):
    for i, (y, a, w, c) in enumerate(((.2, 168, .03, HAIR2), (.15, 172, .026, HAIR3), (.09, 173, .03, HAIR2), (.03, 172, .024, HAIR3), (-.025, 171, .03, HAIR2), (-.065, 158, .026, HAIR3), (-.068, 132, .028, HAIR2))):
        hd.append(lock(f'strand{i}{s}', c, [[*C_.on(y + (.15 - y) * t ** 1.25, o * (a + (103 - a) * t), .0), w * k, .011] for t, k in ((0, .15), (.25, .8), (.55, 1), (.8, .9), (1, .6))], out=(0, 0, 0), smooth=1, detail=5))
for o, s in ((-1, 'L'), (1, 'R')):
    L = lambda n, c, pts: lock(n + s, c, [[q[0], q[1], o * q[2], *q[3:]] for q in pts], out=(0, 0, 0))
    hd += [L('sweepUpA', HAIR2, [[-.02, -.05, .118, .04, .02], [-.05, .03, .13, .07, .028], [-.05, .1, .132, .07, .03], [-.045, .15, .138, .04, .03]]), L('sweepTop', HAIR2, [[.0, .216, .012, .06, .03], [-.02, .21, .06, .085, .03], [-.03, .185, .11, .075, .03], [-.04, .16, .138, .045, .03]]),
           L('templeFill', HAIR3, [[.03, .16, .112, .08, .02], [.022, .1, .124, .085, .022], [.01, .04, .122, .06, .02], [.0, -.005, .116, .003, .003]]),
           L('flick', HAIR2, [[.07, .07, .122, .05, .026], [.056, .02, .14, .058, .026], [.045, -.012, .156, .036, .02], [.046, -.02, .182, .003, .003]]), L('sideLock', HAIR, [[.04, .04, .128, .03, .02], [.034, -.03, .13, .034, .018], [.036, -.1, .122, .024, .014], [.045, -.17, .108, .016, .01], [.055, -.22, .094, .003, .003]])]
closer(hd, .8)
for q in hd: # pinned up: nothing hangs beside the cheeks
    if q['name'] == 'nape': q['color'] = HAIR; q['rings'][0] = [-.1, .008, .03, -.05, 0, .03]; q['rings'][1] = [-.055, .03, .07, -.03, 0, .085]
for o, s in ((-1, 'L'), (1, 'R')):
    fl = strip('hairFlare' + s, [[0, 0, o * -.012], [.004, -.05, o * -.012], [.0, -.12, o * -.004]], [[0, 0, o * .014], [.0, -.05, o * .034], [-.006, -.098, o * .092]], BLACK) + [sheet('hairFlareHem' + s, GOLD, [[[.002, -.112, o * -.0045], [-.004, -.09, o * .083]], [[.0, -.124, o * -.004], [-.006, -.1, o * .094]]]), sheet('hairFlareDia' + s, RED, [[[.006, -.03, o * .008], [.006, -.03, o * .0085]], [[.007, -.062, o * -.004], [.006, -.062, o * .03]], [[.006, -.1, o * .02], [.006, -.1, o * .0205]]])]
    b2 = [group('hairTail' + s, (-.004, -.03, o * .02), fl, anim='sway', sway=.3, hangMax=34), group('hairBellHang' + s, (.0, -.03, 0), [cord('hairBellCord' + s, RED, [[0, 0, 0], [.006, -.09, o * -.002], [.006, -.175, o * -.004]], .0055, detail=5), bell('hairBell' + s, (.006, -.17, o * -.004), .021)], anim='sway', sway=.32, hangMax=40)]
    hd += [bow2('hairBow' + s, (.02, .172, o * .152), .088, .088, (o * 60, -14 * o, 0), bl=.0145, thick=.04), group('hairBowTails' + s, (.02, .15, o * .16), b2)]
P.append(group('head', (0, 1.695, 0), hd, rot=[0, 0, 11], anim='head'))
# ------------------------------------------------------------------ twin tails: a full fall of hair that ends in corkscrew curls
for o, s in ((-1, 'L'), (1, 'R')):
    p0 = (-.045, 1.85, .15); m = lambda pts: [[q[0] - p0[0], q[1] - p0[1], o * (q[2] - p0[2]), *[w if w < .01 else round(w * 1.17, 4) for w in q[3:]]] for q in pts]; e = lambda q: [q[0] - p0[0], q[1] - p0[1], o * (q[2] - p0[2])]; side = [.45, 0, o]
    K = [lock('tailA' + s, HAIR, m([[-.045, 1.845, .14, .06, .06], [-.06, 1.9, .19, .12, .1], [-.085, 1.83, .245, .125, .105], [-.115, 1.7, .265, .1, .085], [-.165, 1.57, .3, .078, .06], [-.2, 1.45, .325, .06, .045], [-.225, 1.35, .37, .003, .003]]), side=side, detail=7, smooth=1),
         lock('tailB' + s, HAIR2, m([[-.03, 1.87, .165, .05, .04], [-.03, 1.89, .225, .08, .055], [-.035, 1.79, .3, .078, .055], [-.055, 1.65, .315, .068, .05], [-.11, 1.53, .37, .06, .042], [-.165, 1.44, .405, .045, .03], [-.18, 1.36, .43, .003, .003]]), side=side, detail=6, smooth=1),
         lock('tailC' + s, HAIR3, m([[-.07, 1.85, .16, .05, .05], [-.12, 1.84, .2, .085, .06], [-.15, 1.71, .2, .08, .055], [-.185, 1.57, .235, .066, .046], [-.24, 1.45, .255, .048, .034], [-.26, 1.35, .3, .003, .003]]), side=side, detail=6, smooth=1),
         lock('tailD' + s, HAIR2, m([[-.08, 1.87, .18, .04, .04], [-.125, 1.85, .235, .07, .05], [-.16, 1.73, .27, .066, .046], [-.175, 1.6, .275, .056, .04], [-.23, 1.48, .315, .048, .032], [-.265, 1.37, .33, .003, .003]]), side=side, detail=6, smooth=1),
         lock('tailE' + s, HAIR, m([[-.015, 1.84, .17, .03, .03], [-.01, 1.82, .22, .056, .038], [-.04, 1.7, .245, .052, .034], [-.075, 1.59, .285, .044, .03], [-.135, 1.49, .295, .034, .022], [-.165, 1.39, .33, .003, .003]]), side=side, detail=5, smooth=1),
         lock('tailLoop' + s, HAIR2, m([[-.05, 1.78, .325, .03, .02], [-.055, 1.68, .372, .036, .022], [-.1, 1.56, .39, .034, .02], [-.15, 1.47, .36, .003, .003]]), side=side, detail=4, smooth=1),
         ringlet('curlA' + s, HAIR, e((-.19, 1.47, .4)), e((-.29, 1.03, .43)), .052, 2.4, .07, .024, 0 if o > 0 else math.pi), ringlet('curlB' + s, HAIR2, e((-.22, 1.46, .32)), e((-.33, 1.1, .36)), .048, 2.0, .066, .022, 2.2), ringlet('curlC' + s, HAIR3, e((-.25, 1.47, .26)), e((-.35, 1.2, .3)), .04, 1.6, .056, .02, 4.2), ringlet('curlD' + s, HAIR2, e((-.17, 1.42, .45)), e((-.25, 1.16, .485)), .034, 1.6, .045, .018, 1.1)]
    P.append(group('pigtail' + s, p0[:2] + (o * p0[2],), K, anim='sway', sway=.36))
# ------------------------------------------------------------------ arms: short puffed sleeves off the shoulder, white cuffs, black mitts
def arm(sd):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd; S = face_side(o); fr = lambda q, c, y0, r0, y1, r1, w, trim=None, seg=36: [loft(n + q, c, [[min(y0, y1), *([r1, r1 * .97] if y1 < y0 else [r0, r0 * .97])], [max(y0, y1), *([r0, r0 * .97] if y1 < y0 else [r1, r1 * .97])]], detail=seg, smooth=1, wave=[w, .005 if y1 < y0 else -.005], facet=True)] + ([wavy(n + q + 'Hem', trim, y1, r1, r1 * .97, [w, .005], .003, seg=54)] if trim else [])
    ch = [loft(n + 'Fore', SK, F_FORE, detail=14, glow=.25), *fr('TopFrill', CREAM2, -.066, .046, -.034, .06, 9), loft(n + 'PuffA', BLACK, [[-.112, .043, .042], [-.095, .053, .052], [-.07, .055, .054], [-.045, .048, .047]], detail=10, smooth=1, facet=True), *fr('PuffC', WINE, -.108, .044, -.052, .066, 8, GOLD), *fr('PuffD', BLACK, -.106, .046, -.066, .07, 7), *fr('PuffB', BLACK, -.112, .043, -.182, .069, 8, GOLD),
          *[sheet(f'{n}PuffDia{i}', RED, [[[.0445 * math.cos(b), -.118, .0435 * math.sin(b)], [.0445 * math.cos(b), -.118, .0435 * math.sin(b) + .0005]], [[.057 * math.cos(b - .2), -.146, .056 * math.sin(b - .2)], [.057 * math.cos(b + .2), -.146, .056 * math.sin(b + .2)]], [[.069 * math.cos(b), -.175, .067 * math.sin(b)], [.069 * math.cos(b), -.175, .067 * math.sin(b) + .0005]]]) for i, b in enumerate([math.pi / 8 * (2 * k + 1) for k in range(8)])],
          *band(n + 'PuffBand', RED, -.119, -.105, .0455, .0455, .0445, .0445), bell(n + 'PuffBell', (0, -.1, o * .052), .0125),
          *fr('CuffWhite', CREAM, -.398, .029, -.352, .052, 9), *fr('CuffWhiteB', CREAM2, -.4, .029, -.43, .046, 9), *band(n + 'CuffBand', RED, -.41, -.394, .0315, .0315, .0305, .0305), *fr('CuffA', BLACK, -.412, .031, -.452, .054, 8, None), *fr('CuffB', BLACK2, -.43, .029, -.482, .05, 7, None),
          bow2(n + 'CuffBow', (0, -.402, o * .036), .036, .036, S, RED, BLACK, .0095, None, .014), *hand(n, sd, -.515, SK, BLACK)]
    return part(n, 'loft', SK, (0, 1.46, o * .143), anim=n, rot=[-o * 17, 0, 0], detail=14, glow=.25, rings=sided(F_ARM, o), children=ch)
P += [arm('L'), arm('R')]
P = fuller(P, F_TORSO, ((.06, 1.378, .056), (.0565, .053, .0575)), SK, .95)  # a healthy figure: chest, ribs, back
for s in 'LR': hang(P, 'sideLock' + s, .28, hangMax=28)
P = rebody(P, SK, body=F_TORSO, cup=((.06, 1.378, .056), (.0565, .053, .0575)), amount=.95, low=1.329, legs=(.32, .64), chin=10)  # v59
save({'id': 'hero_harlequin', 'note': "The anime Harlequin, made by tools/gen_harlequin.py. She stands en pointe. +X is forward, +Z is the character's right, +Y is up.", 'merge': True, 'rig': {'knee': .32, 'gait': 'dancer', 'elbow': .262, 'waist': .96, 'ankle': .64}, 'quiverSocket': {'pos': [-.26, 1.28, .06], 'rot': [-18, 0, 8]}, 'parts': P})
