"""Writes data/models/hero_summoner.json (the anime Summoner):   python3 tools/gen_summoner.py
It replaces edits made to that file in the Model editor. Measured on the concept picture: 1.92 m to the top of the hair."""
from anime_kit import *
from base_body import rebody
HAIR, HAIR2, HAIR3, TIP = '#8a1f2c', '#a62c36', '#5f1620', '#e8463a'
BLACK, BLACK2, WINE, EMBER, GOLD, GOLD2, RUBY, HORN, HORN2, TATTOO, HOSE = '#2b1d20', '#3d2529', '#5c1c26', '#e24a32', '#b48a5c', '#84603c', '#d8232f', '#31262b', '#4a3a40', '#c8423f', '#6f3f3a'
SK = '#fadbca'; P = []; B = Rings(F_TORSO)
def ragged(n, pos, pts, side, sway, seed=0, ends=5, a=BLACK, b=WINE, glow=.45, alpha=1, fade=(.35, 1), length=.2, **k):
    """A torn piece of dress: dark at the top, embers at the ragged end."""
    L = math.sqrt(sum(q * q for q in side)); s = [q / L for q in side]; end, pr = pts[-1], pts[-2]; d = [end[q] - pr[q] for q in range(3)]; l = math.sqrt(sum(q * q for q in d)) or 1; d = [q / l for q in d]; w = end[3]; look = {'alpha': alpha} if alpha < 1 else {}
    kids = [part(n + 'Cloth', 'ribbon', a, points=pts, side=side, across=2, smooth=1, bend=.05, fade=EMBER if b == EMBER else b, fadeAt=list(fade), **look)]
    for i in range(ends): # strips of different length, glowing at the tips
        u = (i + .5) / ends - .5; h = length * (.4 + .8 * abs(math.sin(i * 2.4 + seed * 1.7))); ww = w / ends * 1.5; c = [end[q] + s[q] * w * u for q in range(3)]; j = .012 * math.sin(i * 3.1 + seed)
        kids.append(part(f'{n}Rag{i}', 'ribbon', b, points=[[*[c[q] - d[q] * .035 for q in range(3)], ww], [*[c[q] + d[q] * h * .4 + s[q] * j for q in range(3)], ww * .95], [*[c[q] + d[q] * h * .72 - s[q] * j for q in range(3)], ww * .6], [*[c[q] + d[q] * h + s[q] * j * 1.5 for q in range(3)], .003]], side=side, across=1, smooth=1, bend=.04, fade=EMBER, fadeAt=[.1, .85], fadeGlow=glow, **look))
    return group(n, pos, kids, anim='sway', sway=sway, **k)
def jewel(n, pos, s=1.0, rot=(0, 0, 0)): return star(n, pos, s, rot, GOLD, GOLD2, RUBY)
def leg(sd):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd; S = face_side(o); G = Rings(sided(F_LEG, o)); ch = []
    col = dict(glow=.25) if o > 0 else dict(fade='#4a2a2a', fadeAt=[.05, .5])
    skin = SK if o > 0 else '#b98876'
    foot = pump(n, o, SK if o > 0 else '#5a3533', BLACK, WINE, '#8a5f48') + [cord(n + 'ShoeEdge', RUBY, [[-.05, -.03, 0], [-.03, -.062, o * .034], [.012, -.12, o * .038], [.05, -.176, o * .037], [.078, -.186, 0], [.05, -.176, -o * .037], [.012, -.12, -o * .038], [-.03, -.062, -o * .034], [-.05, -.03, 0]], .0034, detail=4), jewel(n + 'ToeGem', (.1, -.19, 0), 1.3, (0, 0, 52)), cord(n + 'ToeWing', GOLD, [[.07, -.205, o * .04], [.096, -.19, o * .016], [.12, -.2, 0], [.096, -.19, -o * .016], [.07, -.205, -o * .04]], .004, detail=4),
        *[cord(f'{n}Lace{i}{t}', BLACK, [[-.02, y0, k * .034], [.024, (y0 + y1) / 2 + .012, k * .026], [.048 + .02 * i, (y0 + y1) / 2 - .006, 0], [.03 + .022 * i, (y0 + y1) / 2 - .03, -k * .028], [.0 + .02 * i, y1, -k * .036]], .0066, detail=5) for i, (y0, y1) in enumerate(((-.0, -.1), (-.07, -.17))) for k, t in ((1, 'A'), (-1, 'B'))],
        loft(n + 'Anklet', BLACK, [[.012, .0375, .037, 0, 0, .041], [.04, .038, .0375, 0, 0, .042]], detail=12, smooth=1), ring(n + 'AnkletLo', RUBY, .012, .0385, .038, .004, back=.042, detail=4), ring(n + 'AnkletHi', RUBY, .04, .039, .0385, .004, back=.043, detail=4), jewel(n + 'AnkletGem', (.042, .026, 0), 1.35)]
    if o > 0: # burning tattoos on the bare leg
        for i, line in enumerate((((10, -.02), (30, -.05), (22, -.09), (42, -.12), (58, -.1), (66, -.06)), ((22, -.09), (40, -.15), (60, -.19), (50, -.24), (66, -.29)), ((58, -.1), (78, -.15), (72, -.2), (92, -.25), (84, -.31), (96, -.36)), ((60, -.19), (80, -.22), (96, -.18)), ((40, -.15), (28, -.19), (36, -.23)), ((84, -.31), (66, -.34), (72, -.4)))):
            ch.append(part(f'{n}Tattoo{i}', 'tube', TATTOO, points=[[*G.on(y, a, -.0035), (.0125 if 0 < j < len(line) - 1 else .0045)] for j, (a, y) in enumerate(line)], radius=.008, detail=5, smooth=2, glow=.35))
        for i, line in enumerate((((-20, -.62), (10, -.655), (40, -.63), (62, -.67)), ((50, -.6), (18, -.64), (-10, -.68), (-34, -.66)), ((20, -.56), (34, -.6), (22, -.64)))):
            ch.append(part(f'{n}TattooLow{i}', 'tube', '#8a3535', points=[[*G.on(y, a, -.0025), (.0075 if 0 < j < len(line) - 1 else .004)] for j, (a, y) in enumerate(line)], radius=.007, detail=5, smooth=2, glow=.2))
    ch.append(group(n + 'FootPart', (-.02, -.735, o * .014), foot, rot=[o * 7, 0, 0]))
    return part(n, 'loft', skin, (0, .98, o * .086), anim=n, rot=[-o * 7.2, 0, 0], detail=18, rings=G.rows[::-1], children=ch, **col)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ body
HP = [[.935, .05, .06, 0, 0, .075], [.97, .085, .125, 0, 0, .112], [1.02, .1045, .166, 0, 0, .134], [1.075, .1045, .16, 0, 0, .126], [1.105, .1, .148, 0, 0, .118]]
P += [loft('hips', SK, HP, detail=22, glow=.25)] + [loft('briefs' + q, BLACK, [[r[0], r[1] + .004, r[2] + .004, 0, 0, r[5] + .004] for r in HP], detail=10, arc=a) for q, a in (('F', [-46, 46]), ('B', [128, 232]))] + [cord('briefsTie' + q, BLACK, [[.082, 1.085, o * .118], [.0, 1.092, o * .16], [-.09, 1.085, o * .12]], .007, detail=5) for o, q in ((-1, 'L'), (1, 'R'))]
P += [loft('bodySkin', SK, F_TORSO, detail=24, glow=.25), loft('neck', SK, [[1.5, .038, .046, -.006], [1.545, .0325, .0345, -.004], [1.63, .034, .035, .004]], detail=14, glow=.25)]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [B.shell('side' + s, BLACK, (1.1, 1.135, 1.18, 1.235, 1.285, 1.335), .005, 6, arc=[20, 58] if o > 0 else [-58, -20], facet=True), cord('sideIn' + s, WINE, [B.on(y, o * a, .007) for y, a in ((1.12, 30), (1.16, 20), (1.2, 26), (1.24, 19), (1.28, 25), (1.32, 14))], .0055, detail=4, smooth=1), cord('sideOut' + s, WINE, [B.on(y, o * a, .006) for y, a in ((1.11, 60), (1.16, 56), (1.21, 61), (1.26, 56), (1.31, 60))], .005, detail=4, smooth=1),
          *[cord(f'lace{i}{s}', BLACK, [B.on(y0, o * 58, .005), B.on((y0 + y1) / 2, o * 88, .005), B.on(y1, o * 122, .006)], .006, detail=5) for i, (y0, y1) in enumerate(((1.31, 1.25), (1.24, 1.31), (1.24, 1.17), (1.16, 1.24)))],
          egg('cup' + s, BLACK, (.06, 1.38, o * .056), (.0575, .054, .0585), 14, facet=True), lock('cupRim' + s, WINE, [[0.096, 1.405, o * .006, .02, .012], [0.115, 1.416, o * .034, .034, .014], [0.108, 1.428, o * .072, .034, .014], [0.076, 1.437, o * .108, .03, .012], [0.036, 1.433, o * .13, .02, .01]], side=[0, 1, 0], smooth=2, detail=6), cord('cupEmber' + s, RUBY, [[0.104, 1.415, o * .008], [0.122, 1.437, o * .036], [0.113, 1.451, o * .074], [0.08, 1.45, o * .11]], .0036, detail=4, glow=.4), cord('cupSeam' + s, WINE, [[.093, 1.335, o * .045], [.118, 1.365, o * .06], [.12, 1.4, o * .062]], .0035, detail=4)]
P += [B.shell('back', BLACK, (1.1, 1.15, 1.2), .006, 12, arc=[118, 242], facet=True), B.shell('backBand', BLACK, (1.33, 1.38, 1.405), .007, 12, arc=[66, 294], facet=True, smooth=1), jewel('heartA', (.116, 1.395, 0), 1.7), jewel('heartB', (.108, 1.35, 0), 1.25), loft('collar', BLACK, [[1.512, .044, .053, -.006], [1.53, .039, .044, -.005], [1.572, .0415, .043, -.002]], detail=12, smooth=1, facet=True), ring('collarTop', RUBY, 1.573, .0425, .044, .004, cx=-.002, detail=4), ring('collarLow', WINE, 1.511, .045, .054, .005, cx=-.006, detail=4), jewel('collarGem', (.05, 1.535, 0), 1.7, (0, 0, 8)), jewel('collarDrop', (.064, 1.49, 0), 1.3, (0, 0, 14))]
# hips: a golden chain with rubies, and the torn dress, open over both legs
P += [cord('chain', GOLD, [[.122 * math.cos(a) * (1 if math.cos(a) > 0 else 1.12), 1.105 - .028 * math.cos(a) + .012 * math.sin(3 * a), .162 * math.sin(a)] for a in [2 * math.pi * i / 24 for i in range(25)]], .0085, detail=5, smooth=1), cord('chainB', GOLD2, [[.128 * math.cos(a) * (1 if math.cos(a) > 0 else 1.12), 1.082 - .034 * math.cos(a) - .012 * math.sin(3 * a), .17 * math.sin(a)] for a in [2 * math.pi * i / 24 for i in range(25)]], .0065, detail=5, smooth=1), B.shell('waistband', BLACK2, (1.09, 1.13), .009, 16, smooth=1), jewel('chainGem', (.132, 1.075, 0), 2.1)]
P += [jewel(f'chainGem{i}', (.13 * math.cos(math.radians(a)) * (1 if abs(a) < 90 else 1.1), 1.09, .17 * math.sin(math.radians(a))), 1.25, (0, -a, 0)) for i, a in enumerate((38, -38, 74, -74, 180))]
P += [group('chainDrop', (.06, 1.075, -.165), [cord('chainDropCord', GOLD, [[0, 0, 0], [.004, -.05, -.008], [.004, -.09, -.01]], .005, detail=5), jewel('chainDropGem', (.004, -.1, -.012), 1.3, (0, 70, 0)), gem('chainDropTip', RUBY, (.004, -.155, -.013), .014, 2.2, .7, glow=.3)], anim='sway', sway=.35), group('chainBack', (-.14, 1.07, -.09), [cord('chainBackCord', GOLD, [[0, 0, .06], [-.03, -.07, .03], [-.035, -.085, -.02], [-.02, -.03, -.06]], .006, detail=5), jewel('chainBackGem', (-.04, -.1, .0), 1.6, (0, 180, 0)), gem('chainBackTip', RUBY, (-.045, -.17, .0), .018, 2.2, .7, glow=.3)], anim='sway', sway=.3)]
P += [ragged('front', (.118, 1.085, .0), [[0, 0, 0, .12], [.022, -.14, -.004, .15], [.034, -.28, -.012, .165], [.034, -.36, -.016, .15]], (0, 0, 1), .15, 1, 4, fade=(.45, 1), length=.24)]
for i, (x, z, pts, sd, sw, e, ln) in enumerate((
    (-.03, .165, [[0, 0, 0, .1], [-.03, -.2, .05, .17], [-.06, -.38, .1, .18], [-.075, -.48, .125, .14]], (.85, 0, -.52), .45, 3, .42), (-.085, .11, [[0, 0, 0, .1], [-.06, -.22, .04, .17], [-.11, -.36, .065, .19], [-.13, -.46, .085, .17]], (.55, 0, -.84), .5, 3, .34), (-.13, .03, [[0, 0, 0, .12], [-.06, -.2, .01, .19], [-.1, -.3, .02, .21], [-.12, -.38, .025, .19]], (.1, 0, -1), .45, 4, .26),
    (-.13, -.05, [[0, 0, 0, .12], [-.06, -.2, -.01, .19], [-.115, -.4, -.025, .22], [-.14, -.52, -.035, .2]], (.1, 0, 1), .45, 4, .3), (-.085, -.115, [[0, 0, 0, .1], [-.055, -.22, -.04, .18], [-.115, -.46, -.08, .2], [-.145, -.62, -.105, .16]], (.55, 0, .84), .5, 3, .36), (-.02, -.165, [[0, 0, 0, .1], [-.02, -.2, -.045, .17], [-.05, -.38, -.085, .17], [-.065, -.52, -.11, .13]], (.88, 0, .48), .45, 3, .4))):
    P.append(ragged(f'dress{i}', (x, 1.085, z), pts, sd, sw, i + 2, e, fade=(.4, 1.05), length=ln))
# ------------------------------------------------------------------ head: horns, pointed ears, long burning hair
hd = painted_head('summoner', ears=False) + parted_hair(HAIR, HAIR2, HAIR3)
for o, s in ((-1, 'L'), (1, 'R')):
    L = lambda n, c, pts, **k: lock(n + s, c, [[q[0], q[1], o * q[2], *q[3:]] for q in pts], out=(0, 0, 0), **k)
    hd += [lock('ear' + s, SK, [[.008, -.045, o * .1, .03, .02], [-.006, -.02, o * .12, .05, .022], [-.03, .012, o * .146, .036, .016], [-.06, .05, o * .172, .003, .003]], side=[.7, .6, 0], smooth=2, detail=8, glow=.25), lock('earIn' + s, SKIN2, [[.008, -.035, o * .113, .014, .01], [-.004, -.012, o * .13, .026, .01], [-.026, .014, o * .152, .003, .003]], side=[.7, .6, 0], smooth=1, detail=6, glow=.2),
           L('strandA', HAIR2, [[.03, .08, .14, .05, .028], [.016, .0, .15, .05, .028], [.02, -.08, .146, .04, .024], [.05, -.16, .13, .032, .02], [.06, -.25, .128, .003, .003]], fade=TIP, fadeAt=[.5, 1], fadeGlow=.15), L('strandB', HAIR, [[-.01, .1, .14, .05, .03], [-.03, .02, .162, .05, .026], [-.03, -.05, .186, .003, .003]]), group('earring' + s, (.01, -.075, o * .122), [jewel('earringGem' + s, (0, -.02, 0), 1.0, (0, -60 * o, 0)), gem('earringTip' + s, RUBY, (0, -.065, 0), .011, 2.2, .7, glow=.3)], anim='sway', sway=.2),
           part('horn' + s, 'tube', HORN, points=[[-.01, .12, o * .1, .043], [-.012, .13, o * .155, .041], [-.012, .154, o * .198, .035], [-.01, .194, o * .213, .026], [-.004, .23, o * .198, .016], [.006, .256, o * .168, .003]], radius=.04, detail=8, smooth=2, facet=True), *[cord(f'hornRing{i}{s}', HORN2, [[p[0] + r * math.cos(b), p[1] + r * math.sin(b) * ny, o * (p[2] + r * math.sin(b) * nz)] for b in [2 * math.pi * j / 10 for j in range(11)]], .005, detail=4, smooth=1) for i, (p, r, ny, nz) in enumerate((((-.011, .126, .13), .042, .98, -.2), ((-.012, .141, .178), .039, .86, -.5), ((-.011, .172, .208), .0315, .5, -.86)))]]
closer(hd)
P.append(group('head', (0, 1.695, 0), hd, rot=[0, 0, 11], anim='head'))
FD = dict(fade=TIP, fadeAt=[.55, 1], fadeGlow=.2)
P += long_hair((HAIR, HAIR2), HAIR3, 1.71, (1.0, .97, .95, 1.0, .93, .95, .99, .94, .97, 1.0), .3, 1, .08, 1.03, FD)
for o, s in ((-1, 'L'), (1, 'R')):
    P.append(group('hairSide' + s, (-.02, 1.68, o * .15), [lock('hairSideA' + s, HAIR2, [[0, 0, 0, .04, .022], [-.03, -.13, o * .035, .042, .02], [-.05, -.27, o * .05, .04, .018], [-.05, -.42, o * .11, .036, .016], [-.075, -.55, o * .15, .032, .014], [-.05, -.68, o * .23, .003, .003]], out=[-.04, None, -o * .15], **FD), lock('hairSideB' + s, HAIR, [[-.04, 0, 0, .04, .022], [-.08, -.16, o * .045, .044, .02], [-.1, -.34, o * .05, .04, .018], [-.13, -.52, o * .12, .036, .014], [-.12, -.7, o * .13, .03, .012], [-.13, -.84, o * .2, .003, .003]], out=[-.04, None, -o * .15], **FD)], anim='sway', sway=.4))
# ------------------------------------------------------------------ arms: off-shoulder sleeves, sheer and torn, ember tips
def arm(sd):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd; S = face_side(o); A = Rings([[*r, *([0] * (5 - len(r))), r[1]] for r in F_FORE])
    ch = [loft(n + 'Fore', '#5a3a38', F_FORE, detail=14), loft(n + 'ForeSleeve', BLACK, [[-.45, .036, .034, -.004, 0, .04], [-.36, .046, .043, -.006, 0, .054], [-.262, .046, .044, -.002, 0, .05]], detail=10, facet=True, smooth=1), loft(n + 'UpSleeve', BLACK2, [[-.262, .046, .044, -.002, 0, .05], [-.18, .045, .044], [-.1, .044, .043]] if 0 else [[-.262, .046, .044, -.002, 0, .05], [-.18, .046, .044, 0, 0, .048], [-.1, .044, .043, 0, 0, .044]], detail=10, facet=True, smooth=1),
          loft(n + 'Ruff', BLACK, [[-.11, .05, .049], [-.08, .062, .06], [-.045, .062, .06], [-.022, .05, .049]], detail=16, facet=True, smooth=1, wave=[5, .008]), ring(n + 'RuffHi', RUBY, -.024, .051, .05, .005, seg=10, detail=4), ring(n + 'RuffLo', WINE, -.108, .052, .051, .006, seg=10, detail=4), jewel(n + 'RuffGem', (.006, -.068, o * .066), 1.7, S),
          *A.strap(n + 'Wrist', BLACK, -.49, .055, .009, WINE), jewel(n + 'WristGem', (.004, -.462, o * .036), 1.1, S),
          ragged(n + 'DrapeA', (-.02, -.2, o * .03), [[0, 0, 0, .07], [-.05, -.12, o * .025, .15], [-.09, -.25, o * .045, .19], [-.11, -.34, o * .055, .17]], (.85, 0, -.5 * o), .5, 3 + o, 4, length=.26, fade=(.2, 1.0)), ragged(n + 'DrapeB', (-.03, -.23, -o * .005), [[0, 0, 0, .06], [-.055, -.11, -o * .01, .12], [-.1, -.22, -o * .02, .14]], (.8, 0, .55 * o), .55, 5 + o, 3, length=.22, fade=(.2, 1.0)),
          *hand(n, sd, -.515, SK)]
    return part(n, 'loft', SK, (0, 1.46, o * .143), anim=n, rot=[-o * 17, 0, 0], detail=14, glow=.25, rings=sided(F_ARM, o), children=ch)
P += [arm('L'), arm('R')]
P = fuller(P, F_TORSO, ((.06, 1.38, .056), (.0575, .054, .0585)), SK)  # a healthy figure: chest, ribs, back
for s in 'LR': hang(P, 'strandA' + s, .3, hangMax=28)
for q in P:
    if q['name'].startswith('cupEmber'): q['points'] = [[a, b - .016, c] for a, b, c in q['points']]
P = rebody(P, SK, body=F_TORSO, cup=((.06, 1.38, .056), (.0575, .054, .0585)), legs=(.4, .735), chin=10)  # v59
save({'id': 'hero_summoner', 'note': "The anime Summoner, made by tools/gen_summoner.py. +X is forward, +Z is the character's right, +Y is up.", 'merge': True, 'rig': {'knee': .4, 'elbow': .262, 'waist': .96, 'heels': True}, 'quiverSocket': {'pos': [-.26, 1.28, .06], 'rot': [-18, 0, 8]}, 'parts': P})
