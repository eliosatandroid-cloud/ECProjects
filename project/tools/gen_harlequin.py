"""Writes data/models/hero_harlequin.json (the anime Harlequin):   python3 tools/gen_harlequin.py
It replaces edits made to that file in the Model editor.
Measured on the concept picture: 1.86 m from the tips of her ballet heels to the top of the hair."""
from anime_kit import *
HAIR, HAIR2, HAIR3 = '#ef72a4', '#f582af', '#d95c90'
BLACK, BLACK2, RED, RED2, WINE, GOLD, GOLD2, CREAM = '#352a30', '#4a3b42', '#c4213c', '#8f1a2f', '#5a303b', '#e0a94c', '#b98238', '#f3ece4'
SK = '#fbdacb'; P = []
# ------------------------------------------------------------------ legs: one white, one black stocking with diamonds, ballet heels
def leg(sd):
    o = 1 if sd == 'R' else -1; n = 'leg' + sd; sock, dia, shoe, rim = ('#cfc7d6', '#f1edf4', CREAM, '#cfc3c0') if sd == 'R' else ('#2b2228', '#51424b', '#2a2126', CREAM)
    R_ = [[.03, .088, .079, 0, 0, .098], [-.07, .08, .0735, 0, 0, .084], [-.18, .069, .065, -.013, 0, .07], [-.27, .058, .0555, -.03, 0, .058], [-.33, .0555, .054, -.04, -.002, .057], [-.41, .05, .056, -.05, -.004, .064], [-.5, .041, .047, -.055, -.007, .052], [-.58, .0305, .034, -.058, -.01, .036], [-.65, .028, .0295, -.057, -.012, .032]]
    R_ = [[r[0], r[1], r[2], r[3], o * r[4], r[5]] for r in R_]
    def fr(y, up=0): # the leg's outline at a height
        for a, b in zip(R_, R_[1:]):
            if a[0] >= y >= b[0]: t = (a[0] - y) / (a[0] - b[0]); q = [a[i] + (b[i] - a[i]) * t for i in range(6)]; return [y, q[1] + up, q[2] + up, q[3], q[4], q[5] + up]
    F = [[.03, .03, .031, 0, 0, .034], [-.04, .032, .0315, .002, 0, .036], [-.095, .043, .0335, .006, 0, .05], [-.135, .05, .035, .01, 0, .048], [-.18, .05, .0355, .018, 0, .03], [-.23, .041, .033, .026, 0, .022], [-.275, .028, .0255, .032, 0, .016], [-.31, .013, .015, .035, 0, .011]]
    up = lambda rows, d: [[r[0], r[1] + d, r[2] + d, r[3], r[4], r[5] + d] for r in rows]
    foot = [
        loft(n + 'Foot', sock, F, detail=14), loft(n + 'FootDiamonds', dia, F[:6], check=[5, 3, .0014], detail=14),
        loft(n + 'Shoe', shoe, up([[-.175, .05, .0355, .017, 0, .032], *F[5:]], .0035), detail=14, facet=True), loft(n + 'ShoeBack', shoe, up(F[2:5], .004), detail=8, arc=[105, 255], facet=True),
        cord(n + 'ShoeRim', rim, [[.071, -.178, 0], [.052, -.172, .028], [.018, -.158, .0405], [-.018, -.13, .0385], [-.038, -.103, .026], [-.047, -.095, 0], [-.038, -.103, -.026], [-.018, -.13, -.0385], [.018, -.158, -.0405], [.052, -.172, -.028], [.071, -.178, 0]], .004, detail=5),
        cord(n + 'Heel', GOLD2, [[-.036, -.12, 0, .017], [-.047, -.165, 0, .011], [-.046, -.23, 0, .0065], [-.04, -.312, 0, .005]], .008, detail=7), cord(n + 'HeelTop', rim, [[-.03, -.125, 0, .02], [-.04, -.15, 0, .0145]], .015, detail=7),
        ring(n + 'Tie', RED, .0, .0315, .033, .0085, back=.0355), ring(n + 'TieGold', GOLD, .0095, .032, .0335, .0025, back=.036, detail=4),
        *[cord(f'{n}Lace{i}{t}', RED, [[-.012 + .004 * i, y0, k * .0345], [.02, (y0 * 2 + y1) / 3 - .004, k * .0265], [.0405 + .006 * i, (y0 + y1) / 2 - .006, 0], [.026 + .008 * i, (y0 + y1 * 2) / 3 - .008, -k * .027], [-.004 + .01 * i, y1, -k * .036]], .0052, detail=5) for i, (y0, y1) in enumerate(((-.012, -.075), (-.075, -.145))) for k, t in ((1, 'A'), (-1, 'B'))],
        bow(n + 'Bow', (-.004, .0, o * .04), .72, RED, RED2, (0, -70 * o, 0), 1.0),
    ]
    ch = [loft(n + 'Diamonds', dia, up(R_[1:], .0002), check=[5, 6, .0014], detail=16),
          loft(n + 'Thigh', SK, [[.03, .0895, .0805, 0, 0, .0995], [-.062, .0825, .0758, 0, 0, .0865]], detail=18, smooth=1, glow=.25), loft(n + 'Top', sock, [fr(-.079, .003), fr(-.056, .0045)], detail=18, smooth=1), ring(n + 'TopEdge', dia, -.057, .0835, .0775, .0035, back=.0885, detail=4),
          group(n + 'FootPart', (-.057, -.64, -o * .012), foot)]
    return part(n, 'loft', sock, (.03, .95, o * .078), anim=n, detail=18, rings=R_, children=ch)
P += [leg('L'), leg('R')]
# ------------------------------------------------------------------ skirt: five frilled tiers
def tier(n, c, y0, r0, y1, r1, wave, trim=None, seg=44):
    q = [loft(n, c, [[y1, r1 * .88, r1, 0, 0, r1 * .9], [(y0 * .45 + y1 * .55), (r0 * .42 + r1 * .6) * .88, r0 * .42 + r1 * .6, 0, 0, (r0 * .42 + r1 * .6) * .9], [y0, r0 * .92, r0, 0, 0, r0 * .92]], detail=seg, smooth=1, wave=wave, facet=True)]
    return q + ([wavy(n + 'Edge', trim, y1, r1 * .88, r1, wave, .0042, back=r1 * .9)] if trim else [])
P += tier('skirtE', WINE, 1.02, .2, .905, .272, [13, .022], None, 52) + tier('skirtD', RED, 1.08, .19, .962, .285, [12, .023], GOLD, 48) + tier('skirtC', BLACK, 1.12, .16, 1.035, .248, [11, .024]) + tier('skirtB', WINE, 1.16, .13, 1.082, .212, [10, .021], None, 40) + tier('skirtA', BLACK, 1.222, .07, 1.13, .174, [9, .019], None, 36)
P += [loft('pants', BLACK, [[.9, .06, .1, 0, 0, .075], [.95, .095, .15, 0, 0, .115], [1.03, .1, .15, 0, 0, .12], [1.12, .075, .1, 0, 0, .08]], detail=14)]
# a gold chain, pendants, the hip bow and the long ribbons
Z = lambda px: -(px - 310) * .001962; Y = lambda py: (990 - py) * .001962
P += [cord('chain', GOLD, [[.105, 1.165, .075], [.15, 1.135, .045], [.166, 1.13, .01], [.158, 1.15, -.035], [.128, 1.18, -.075]], .0045, detail=5), cord('chainB', GOLD, [[.105, 1.165, .075], [.165, 1.118, .035], [.183, 1.112, -.0], [.17, 1.13, -.045], [.128, 1.18, -.075]], .0035, detail=4),
      gem('pendantA', GOLD, (.2, 1.088, .098), .021), gem('pendantB', GOLD, (.176, 1.112, .028), .015), gem('pendantC', GOLD, (.198, 1.075, -.142), .034), bow('hipBow', (.112, 1.175, -.108), 1.15, RED, RED2, (0, 32, 6), 1.1, GOLD, .008), bow('hipBowBack', (.1, 1.168, -.105), 1.25, BLACK, BLACK2, (0, 32, -14), 1.2, None, .02)]
for i, (x, z, y0, y1, dx, dz, w) in enumerate(((.1, .215, .96, .79, -.02, .018, .03), (.045, .165, .95, .79, -.01, .008, .028), (.12, -.17, .98, .79, .0, -.012, .034), (.15, -.2, 1.04, .72, -.02, -.09, .04), (-.13, .19, .95, .79, -.03, .02, .03), (-.12, -.2, .95, .7, -.05, -.05, .04))):
    P.append(ribbon_tail(f'ribbon{i}', (x, y0, z), [[0, 0, 0], [dx * .4 + .008, (y1 - y0) * .5, dz * .45], [dx, y1 - y0, dz]], RED if i % 2 == 0 else '#b31d36', w, GOLD, .5 + .08 * i, (-.35 if z * x > 0 else .35, 0, 1)))
# the big bow behind, with two pointed tails over the skirt
P += [bow('backBow', (-.085, 1.185, 0), 1.65, RED, RED2, (0, 180, 0), 0), gem('backGem', GOLD, (-.135, 1.18, 0), .042, 1.4)]
for o, s in ((-1, 'L'), (1, 'R')):
    t = [[0, 0, 0, .06, .012], [-.075, -.06, o * .055, .11, .012], [-.15, -.16, o * .105, .15, .01], [-.185, -.255, o * .125, .004, .004]]
    P.append(group('backTail' + s, (-.115, 1.165, o * .02), [lock('backTailTrim' + s, GOLD, [[q[0] + .004, q[1] - .006, q[2], q[3] + (.012 if i < 3 else 0), q[4] * .5] for i, q in enumerate(t)], side=[-.25 * 1, 0, -o], detail=4, smooth=1), lock('backTailCloth' + s, RED, [[q[0] - .003, q[1], q[2], *q[3:]] for q in t], side=[-.25, 0, -o], detail=4, smooth=1)], anim='sway', sway=.3))
# ------------------------------------------------------------------ body: a black and red corset, bare shoulders, a choker with a bow
C = [[1.2, .064, .07, 0, 0, .058], [1.25, .066, .073, 0, 0, .058], [1.3, .077, .088, 0, 0, .063], [1.35, .083, .103, 0, 0, .074], [1.385, .079, .113, 0, 0, .078]]
up = lambda rows, d: [[r[0], r[1] + d, r[2] + d, r[3], r[4], r[5] + d] for r in rows]
P += [loft('corset', BLACK, C, detail=22), loft('corsetRed', RED, up(C[:4], .0028), detail=6, arc=[-48, -6]), loft('corsetRedB', RED2, up(C[:4], .0028), detail=4, arc=[52, 78]), loft('corsetBack', RED2, up(C, .0028), detail=4, arc=[166, 194])]
P += [gem(f'lace{i}', RED if i % 2 else BLACK2, (.071 + i * .0035 + (.004 if i > 1 else 0), 1.225 + i * .031, .0), .014, 1.3, .35) for i in range(3)] + [gem(f'laceB{i}', '#e04a5a', (-.0635 - i * .003, 1.22 + i * .04, 0), .015, 1.3, .35) for i in range(4)]
P += [ring('waist', RED2, 1.208, .069, .075, .008, back=.063, seg=16), ring('corsetTop', RED, 1.387, .081, .1145, .0055, back=.08, seg=18)]
P += [loft('chest', SK, [[1.33, .076, .098, 0, 0, .066], [1.38, .0765, .11, 0, 0, .07], [1.415, .067, .119, -.003, 0, .066], [1.442, .05, .098, -.005, 0, .055], [1.468, .035, .05, -.005, 0, .04]], detail=22, glow=.25), loft('neck', SK, [[1.445, .035, .042, -.005], [1.49, .029, .031, -.003], [1.56, .03, .031, .004]], detail=14, glow=.25)]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [egg('cup' + s, BLACK, (.052, 1.352, o * .049), (.053, .05, .053), 12, facet=True), cord('cupEdge' + s, RED2, [[.074, 1.386, o * .004], [.092, 1.398, o * .03], [.086, 1.4, o * .058], [.074, 1.392, o * .074]], .0045, detail=4), lock('cupStripe' + s, RED, [[.07, 1.3, o * .066, .014, .008], [.099, 1.345, o * .069, .026, .012], [.086, 1.388, o * .072, .022, .012], [.066, 1.4, o * .077, .012, .006]], side=[0, 0, 1], smooth=2),
          cord('strap' + s, RED, [[.03, 1.476, o * .02], [.052, 1.44, o * .05], [.066, 1.398, o * .072]], .006, detail=5), gem('strapGem' + s, GOLD, (.068, 1.402, o * .074), .016)]
P += [loft('choker', BLACK, [[1.474, .034, .037, -.004], [1.51, .0315, .034, -.003]], detail=14, smooth=1), loft('chokerFrill', RED2, [[1.462, .046, .05, -.004], [1.48, .034, .037, -.004]], detail=32, smooth=1, wave=[8, .004], facet=True), bow('neckBow', (.034, 1.466, 0), .72, RED, RED2, (0, 0, 8), .55, GOLD), bow('neckBowBack', (-.036, 1.485, 0), .95, RED2, BLACK, (0, 180, 0), 1.0)]
# ------------------------------------------------------------------ head, fringe and little top hats
hd = reface(anime_face(iris=('#4a0f18', '#8c1d2f', '#cf5560'), brow='#c4557f', skin=SK), 1.12, .036, .012, [[-.121, .01, .013, .058, 0, .01], [-.114, .027, .031, .05, 0, .026], [-.1, .048, .057, .038, 0, .05], [-.08, .07, .078, .025, 0, .085], [-.052, .09, .0925, .012, 0, .108], [-.012, .101, .1, .004, 0, .125], [.04, .103, .106, .002, 0, .13], [.1, .1, .104, 0, 0, .128]], .5)
hd += [loft('crown', HAIR, [[.08, .136, .143, -.004, 0, .158], [.12, .133, .141, -.004, 0, .158], [.152, .119, .127, -.006, 0, .143], [.178, .092, .1, -.009, 0, .112], [.195, .054, .06, -.012, 0, .068], [.2, .005, .005, -.014, 0, .006]], detail=12, facet=True, smooth=1),
       loft('nape', HAIR, [[-.092, .03, .05, -.03, 0, .085], [-.05, .07, .098, -.015, 0, .125], [.01, .108, .13, -.006, 0, .15], [.09, .134, .142, -.004, 0, .158]], detail=10, facet=True, smooth=1, arc=[66, 294]), loft('fringe', HAIR, [[.024, .134, .13, -.002, 0, .12], [.065, .14, .14, -.003, 0, .13], [.11, .137, .142, -.004, 0, .14], [.15, .121, .13, -.006, 0, .143]], detail=9, facet=True, smooth=1, arc=[-72, 72]), loft('fringeShade', HAIR3, [[.022, .1055, .108], [.034, .129, .127]], detail=10, smooth=1, arc=[-72, 72])]
for i, (z, w, y, dz, c) in enumerate(((-.106, .06, -.04, .004, HAIR), (-.066, .062, -.012, .012, HAIR2), (-.026, .05, -.004, -.006, HAIR), (.008, .056, -.047, .004, HAIR2), (.05, .062, -.01, -.01, HAIR), (.1, .066, -.034, -.008, HAIR2))): # the points of the fringe
    x = lambda q: .137 * math.sqrt(max(.05, 1 - (q / .142) ** 2)); hd.append(lock(f'bang{i}', c, [[x(z) - .012, .13, z * .97, w * .4, .012], [x(z) + .0, .075, z, w * .95, .016], [x(z) - .001, .026, z, w, .018], [x(z + dz) - .012, y, z + dz, .003, .003]], out=[0, None, 0], smooth=1, detail=4))
for o, s in ((-1, 'L'), (1, 'R')):
    z = lambda pts: [[q[0], q[1], o * q[2], *q[3:]] for q in pts]
    hd += [lock('side' + s, HAIR, z([[.05, .16, .09, .06, .03], [.082, .1, .118, .08, .034], [.078, .02, .124, .074, .032], [.056, -.06, .13, .056, .028], [.05, -.1, .122, .04, .02], [.056, -.15, .1, .003, .003]]), out=[0, 0, 0], smooth=1),
           lock('sideB' + s, HAIR2, z([[.0, .17, .08, .05, .03], [.02, .1, .143, .056, .034], [.02, .02, .145, .046, .028], [.014, -.05, .14, .034, .02], [.022, -.112, .132, .003, .003]]), out=[0, 0, 0], smooth=1),
           lock('pull' + s, HAIR3, z([[-.12, .06, .07, .07, .02], [-.075, .1, .13, .07, .03], [-.03, .125, .155, .05, .03]]), out=[0, 0, 0], smooth=1)]
hd = scaled(hd, 1.1)
for o, s in ((-1, 'L'), (1, 'R')):
    hat = [loft('hatBrim' + s, BLACK, [[-.006, .05, .054], [.004, .053, .057]], detail=10, smooth=1, facet=True), loft('hatBody' + s, BLACK2, [[.0, .031, .033], [.03, .034, .036], [.078, .042, .044], [.084, .038, .04]], detail=8, smooth=1, facet=True), loft('hatBand' + s, RED2, [[.004, .0335, .0355], [.02, .035, .037]], detail=8, smooth=1, facet=True)]
    hd += [{'name': 'hat' + s, 'pos': R([.0, .186, o * .172]), 'rot': [o * 22, 0, 0], 'children': hat},
           bow('hatBowDark' + s, (.03, .15, o * .188), 1.15, BLACK, BLACK2, (0, -28 * o, 14 * o), 1.25, None, .012), bow('hatBow' + s, (.04, .155, o * .186), 1.05, RED, RED2, (0, -28 * o, 0), 1.25, GOLD, .004)]
P.append(group('head', (0, 1.645, 0), hd, rot=[0, 0, 13], anim='head'))
# ------------------------------------------------------------------ twin tails: long folded sheets of hair down to the thighs
for o, s in ((-1, 'L'), (1, 'R')):
    T_ = [[.0, .02, .0, .05, .05], [-.045, -.03, .03, .13, .11], [-.1, -.2, .075, .17, .125], [-.115, -.36, .11, .18, .125], [-.135, -.5, .15, .165, .115], [-.195, -.645, .245, .155, .1], [-.155, -.76, .212, .125, .085], [-.21, -.87, .275, .125, .06], [-.2, -.95, .262, .075, .035], [-.17, -1.03, .225, .004, .004]]
    m = lambda pts: [[q[0], q[1], o * q[2], *q[3:]] for q in pts]; side = [.35, 0, o]
    P.append(group('pigtail' + s, (-.045, 1.815, o * .198), [
        lock('tail' + s, HAIR, m(T_), side=side, detail=6, smooth=1), lock('tailFold' + s, HAIR2, m([[q[0] + .026, q[1] - .01, q[2] + .022, q[3] * .5, q[4] * .8] for q in T_[1:8]] + [[-.165, -.93, .32, .003, .003]]), side=side, detail=5, smooth=1),
        lock('tailShade' + s, HAIR3, m([[q[0] - .03, q[1] - .01, q[2] - .024, q[3] * .55, q[4] * .7] for q in T_[1:8]] + [[-.24, -.96, .22, .003, .003]]), side=side, detail=5, smooth=1),
        lock('tipA' + s, HAIR2, m([[-.18, -.74, .24, .07, .05], [-.2, -.84, .315, .08, .04], [-.19, -.92, .325, .05, .025], [-.17, -1.0, .29, .003, .003]]), side=side, detail=4, smooth=1), lock('tipB' + s, HAIR, m([[-.18, -.76, .2, .07, .05], [-.21, -.86, .21, .07, .04], [-.19, -.96, .185, .003, .003]]), side=side, detail=4, smooth=1)], anim='sway', sway=.32))
# ------------------------------------------------------------------ arms: puffed sleeves of black and red, frilled cuffs
def arm(sd):
    o = 1 if sd == 'R' else -1; n = 'arm' + sd; pf = [[-.142, .04, .04], [-.126, .056, .055], [-.09, .065, .063], [-.052, .057, .056], [-.028, .041, .04]]
    ch = [loft(n + 'Fore', SK, [[-.24, .0285, .028], [-.29, .031, .03], [-.35, .0265, .0255], [-.44, .0185, .0175]], detail=14, glow=.25),
          *[loft(f'{n}Puff{i}', RED if i % 2 else BLACK, pf, detail=2, smooth=1, arc=[i * 45 - 22.5, i * 45 + 22.5], facet=True) for i in range(8)], ring(n + 'PuffTop', RED, -.026, .042, .043, .008, seg=10), ring(n + 'PuffLow', GOLD, -.144, .043, .043, .005, seg=10, detail=4),
          loft(n + 'Frill', BLACK, [[-.178, .062, .061], [-.144, .041, .04]], detail=32, smooth=1, wave=[8, .006], facet=True),
          loft(n + 'CuffUp', BLACK, [[-.395, .027, .026], [-.35, .054, .052]], detail=32, smooth=1, wave=[8, -.006], facet=True), loft(n + 'CuffLow', BLACK2, [[-.45, .058, .056], [-.4, .027, .026]], detail=32, smooth=1, wave=[8, .007], facet=True), ring(n + 'CuffTie', RED, -.397, .0295, .0285, .008, seg=10), bow(n + 'CuffBow', (.006, -.396, o * .034), .62, RED, RED2, (0, -80 * o, 0), .7, None),
          *hand(n, sd, -.48, SK)]
    return part(n, 'loft', SK, (0, 1.418, o * .126), anim=n, rot=[-o * 17, 0, 0], detail=14, glow=.25, rings=[[.032, .007, .007, 0, -o * .012], [.024, .022, .022, 0, -o * .009], [.008, .032, .0315, 0, -o * .004], [-.022, .0355, .035], [-.08, .034, .033], [-.15, .031, .0305], [-.24, .0285, .028]], children=ch)
P += [arm('L'), arm('R')]
P = fuller(P, C[:4] + [[1.385, .0795, .113, 0, 0, .078], [1.415, .067, .119, -.003, 0, .066], [1.442, .05, .098, -.005, 0, .055], [1.468, .035, .05, -.005, 0, .04]], ((.052, 1.352, .049), (.053, .05, .053)), SK, .8, -.035, 'corsetTop')  # a healthy figure: chest, ribs, back
for b in ('hipBow', 'hipBowBack', 'neckBowBack', 'hatBowDarkL', 'hatBowDarkR', 'hatBowL', 'hatBowR'):
    for q in 'AB': hang(P, b + 'Tail' + q, .4, hangMax=42)
for s in 'LR': hang(P, 'side' + s, .22, hangMax=20)
save({'id': 'hero_harlequin', 'note': "The anime Harlequin, made by tools/gen_harlequin.py. +X is forward, +Z is the character's right, +Y is up.", 'merge': True, 'rig': {'knee': .32, 'elbow': .242, 'ankle': .64}, 'quiverSocket': {'pos': [-.2, 1.3, .06], 'rot': [-22, 0, 8]}, 'parts': P})
