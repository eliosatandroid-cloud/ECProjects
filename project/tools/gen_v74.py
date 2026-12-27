#!/usr/bin/env python3
"""v74: the marks that show whose tower it is, and all pieces of armour (helms, coats, gloves, boots) made anew.
   python3 tools/gen_v74.py   (then node tools/build.js)      It writes data/models/*.json. +X is forward, +Z to the right."""
import math, os
from gen_foes import *
import gen_props as G0
M.clear()
C, S_ = math.cos, math.sin

# ------------------------------------------------------------------ whose tower is it? blue: yours, green: another player's
for who, c, c2 in (('blue', '#2f8dff', '#8cc6ff'), ('green', '#2fd05a', '#a0f5b0')):
    rim = lambda h, y, w, t: [q for s in (-1, 1) for q in (box(s * h, y, 0, t, w, h * 2 + t, c, glow=.45), box(0, y, s * h, h * 2 - t, w, t, c, glow=.45))]
    save(f'own_{who}', rim(.99, .06, .11, .06) + [cyl(-.95, .95, .95, .028, .036, 1.9, '#4a3a2c', 6), ico(-.95, 1.93, .95, .06, '#e0b75a'),
        P('sheet', (-.95, 0, .95), c, rows=[[[0, 1.84, 0], [-.02, 1.8, -.3], [.03, 1.76, -.62]], [[0, 1.64, 0], [-.03, 1.62, -.3], [.02, 1.6, -.44]], [[0, 1.44, 0], [-.02, 1.44, -.3], [.03, 1.42, -.62]]], glow=.35), box(-.96, 1.64, .79, .03, .4, .05, c2, glow=.3)], f'v74: a frame and a flag: {who}.')
    save(f'own_{who}_wall', rim(1.015, .07, .14, .06), f'v74: a frame for walls: {who}.')

# ------------------------------------------------------------------ armour
def at(a, rx, rz, ox=0): return (ox + rx * C(math.radians(a)), rz * S_(math.radians(a)))
def stud(a, y, rx, rz, r, c, **k): x, z = at(a, rx, rz); return P('ico', (x, y, z), c, radius=r, detail=0, **k)
def ring(a, y, rx, rz, r, c, t=.0075, lean=0): x, z = at(a, rx, rz); return P('torus', (x, y, z), c, radius=r, tube=t, detail=6, rot=[lean, 90 - a, 0])
def plate(a, y, rx, rz, w, h, t, c, **k): x, z = at(a, rx, rz); return box(x, y, z, w, h, t, c, rot=[0, 90 - a, 0], **k)
def buckle(x, y, z, s, c='#d9b25a', a=0): return [q for q in (box(x, y + s * .45, z, .012, s * .2, s * 1.2, c, rot=[0, a, 0]), box(x, y - s * .45, z, .012, s * .2, s * 1.2, c, rot=[0, a, 0]), box(x, y, z + s * .5, .012, s, s * .2, c), box(x, y, z - s * .5, .012, s, s * .2, c), box(x + .004, y, z, .01, s * .14, s, c))]
ST0, ST1, ST2_, ST3_, DARK, GLD, LTH, LTH2, LTH3 = '#aeb6c2', '#8d96a4', '#69717f', '#d4dbe4', '#343a44', '#d9b25a', '#7a4a28', '#5a3319', '#a06a3c'
def sleeve(s, c, L, r0, r1, lean=38, y=.375, z=.175, **k): return P('loft', (0, y, s * z), c, rings=[[0, r0, r0], [-L * .5, (r0 + r1) / 2, (r0 + r1) / 2], [-L, r1, r1]], detail=k.pop('d', 12), smooth=1, facet=True, rot=[-s * lean, 0, 0], **k)

# chainmail: real rings, row over row, on a dark coat
coat = [[-.1, .185, .235], [.02, .165, .205], [.12, .162, .2], [.24, .178, .225], [.35, .165, .222], [.42, .1, .145], [.45, .075, .09]]
def coat_at(y, R=coat):
    for a, b in zip(R, R[1:]):
        if a[0] <= y <= b[0]: u = (y - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u
    return R[-1][1], R[-1][2]
mail = [lf((0, 0, 0), '#4c535f', coat, 16), *[sleeve(s, '#4c535f', .2, .092, .085) for s in (-1, 1)]]
for j, y in enumerate((-.085, -.04, .005, .13, .175, .22, .265, .31, .35, .385, .41)):
    rx, rz = coat_at(y); n = 13 if y < .33 else 11 if y < .4 else 9
    for i in range(n): a = i * 360 / n + (j & 1) * 180 / n; mail.append(ring(a, y, rx + .006, rz + .006, .031, ST0 if (i + j) % 3 else ST3_, .0095, 14 if y < .34 else -44))
for s in (-1, 1):
    for j in range(4):
        d = .045 + j * .047; ca, sa = C(math.radians(38)), S_(math.radians(38)); cy, cz = .375 - d * ca, s * (.175 + d * sa)
        for i in range(7):
            a = i * 360 / 7 + (j & 1) * 26; r = .098; mail.append(P('torus', (r * C(math.radians(a)), cy + r * S_(math.radians(a)) * sa, cz + s * r * S_(math.radians(a)) * ca), ST0 if i % 2 else ST3_, radius=.03, tube=.0095, detail=6, rot=[0, 90 - s * a, 0]))
mail += [lf((0, .435, 0), LTH, [[0, .092, .118], [.035, .08, .1]], 14), lf((0, .08, 0), LTH2, [[0, .176, .214], [.048, .176, .214]], 16), cyl(0, .472, 0, .072, .072, .006, '#17151b', 12), *buckle(.182, .104, 0, .055), *[stud(a, .104, .179, .217, .012, GLD) for a in (40, 65, 90, 115, 245, 270, 295, 320)], box(.178, .0, -.055, .012, .16, .035, LTH2, rot=[0, 0, -4])]
mail += [P('cone', (*(lambda q: (q[0], -.12, q[1]))(at(i * 24, .188, .238)),), ST1, radius=.024, height=.05, detail=4, rot=[180, 0, 0]) for i in range(15)]
save('item_chainmail', mail, 'v74: chainmail, ring by ring, with a leather belt.')

# plate armour: breastplate, lames, gorget, shoulders in layers
bp = [[.06, .15, .185], [.14, .165, .195], [.26, .2, .225], [.35, .18, .22], [.42, .1, .14]]
pl = [lf((0, 0, 0), DARK, [[-.1, .15, .19], [.1, .14, .175], [.35, .15, .195], [.43, .08, .12]], 14), lf((0, 0, 0), ST0, bp, 18, facet=False), lf((.004, 0, 0), ST3_, [[.09, .165, .06], [.24, .212, .075], [.36, .176, .06]], 10, arc=[-90, 90], facet=False),
    *[lf((0, y, 0), [ST1, ST0, ST1][i], [[0, .172 + i * .012, .208 + i * .012], [.055, .158 + i * .01, .194 + i * .01]], 18) for i, y in enumerate((.03, -.015, -.06))], *[lf((0, y, 0), GLD, [[0, .176 + i * .012, .212 + i * .012], [.009, .176 + i * .012, .212 + i * .012]], 18) for i, y in enumerate((.026, -.019, -.064))],
    lf((0, .4, 0), ST1, [[0, .125, .165], [.03, .09, .11], [.075, .098, .118]], 16), cyl(0, .476, 0, .09, .09, .006, '#17151b', 14), P('torus', (0, .475, 0), GLD, radius=.108, tube=.01, detail=16, rot=[90, 0, 0], scale=[.92, 1.1, 1]),
    tube([[.168, .1, 0], [.206, .24, 0], [.186, .34, 0]], .009, GLD, 6), *[tube([[.17, .33, s * .03], [.17, .31, s * .1], [.12, .33, s * .17]], .007, GLD, 5) for s in (-1, 1)], P('octa', (.212, .25, 0), '#c23a44', radius=.03, glow=.35, scale=[.6, 1.3, 1]), P('torus', (.206, .25, 0), GLD, radius=.034, tube=.007, detail=10, rot=[0, 90, 0], scale=[1, 1.25, 1])]
for s in (-1, 1):
    for i, (dy, dz, r, c) in enumerate(((0, 0, .118, ST0), (-.045, .035, .112, ST1), (-.09, .065, .104, ST0))): pl += [P('ellipsoid', (0, .385 + dy, s * (.225 + dz)), c, radii=[r, .062, r * .92], detail=12, rot=[s * 24, 0, 0]), P('torus', (0, .375 + dy - .012, s * (.232 + dz)), GLD, radius=r * .97, tube=.0065, detail=14, rot=[90 + s * 24, 0, 0])]
    pl += [cone(0, .47, s * .235, .022, .07, ST3_, 6, rot=[s * 24, 0, 0]), *[ico(x, .42, s * .3, .012, GLD) for x in (-.05, .05)], lf((.05, -.2, s * .11), ST0, [[0, .03, .05], [.06, .04, .085], [.13, .03, .08]], 8, arc=[-95, 95]), box(.085, -.075, s * .11, .012, .012, .14, GLD)]
save('item_plate_armour', pl, 'v74: a full harness: breastplate with a ridge, three lames, layered shoulders.')

# leather jerkin
jk = [[-.12, .19, .24], [.05, .16, .2], [.16, .165, .205], [.3, .175, .225], [.38, .14, .2], [.43, .085, .11]]
lj = [lf((0, 0, 0), LTH, jk, 14), lf((-.003, 0, 0), LTH3, [[r[0] + .001, r[1] + .012, r[2] + .012] for r in jk[1:5]], 14, arc=[38, 322]), *[sleeve(s, LTH2, .1, .1, .1) for s in (-1, 1)], *[P('ellipsoid', (0, .385, s * .205), LTH3, radii=[.095, .05, .085], detail=9, rot=[s * 26, 0, 0]) for s in (-1, 1)], *[P('torus', (0, .372, s * .215), LTH2, radius=.09, tube=.01, detail=12, rot=[90 + s * 26, 0, 0]) for s in (-1, 1)]]
for i in range(5): y = .1 + i * .052; rx = coat_at(y, jk)[0] + .012; lj += [tube([[rx, y, -.032], [rx + .008, y + .025, 0], [rx, y + .05, .032]], .006, '#e8d3a4', 4, 1), tube([[rx, y, .032], [rx + .006, y + .025, 0], [rx, y + .05, -.032]], .006, '#e8d3a4', 4, 1), ico(rx, y, -.034, .009, GLD), ico(rx, y, .034, .009, GLD)]
for a in (45, 75, 105, 135, 225, 255, 285, 315): lj += [plate(a, -.07, .178, .226, .1, .12, .018, LTH3 if a % 2 else LTH), stud(a, -.045, .19, .24, .01, GLD)]
lj += [cyl(0, .432, 0, .078, .078, .006, '#17151b', 12), lf((0, .015, 0), LTH2, [[0, .178, .22], [.05, .174, .215]], 14), *buckle(.184, .04, 0, .06), box(.13, -.02, .16, .075, .085, .07, LTH3, rot=[0, -45, 0]), box(.142, .012, .172, .085, .03, .08, LTH2, rot=[0, -45, 0]), ico(.17, .004, .2, .011, GLD), tube([[-.1, .38, -.18], [.13, .3, -.1], [.17, .16, .05], [.14, .06, .16]], .014, LTH2, 5, 3), *[ico(.05 + C(a) * .06, .42 + .012 * (i % 2), S_(a) * .12, .042, ['#c9b494', '#b39c7a'][i % 2], [1, .75, 1]) for i, a in enumerate([k * math.tau / 11 for k in range(11)]) if C(a) < .75]]
save('item_leather_jerkin', lj, 'v74: a laced jerkin with a fur collar, a strap and a pouch.')

# padded tunic: quilted
pt = [[-.13, .2, .245], [.05, .165, .205], [.18, .17, .21], [.31, .17, .222], [.39, .12, .18], [.43, .08, .1]]
CL, CL2, CL3 = '#c9b48a', '#b59d70', '#7c8f5a'
tu = [lf((0, 0, 0), CL2, pt, 16), *[sleeve(s, CL2, .2, .09, .082) for s in (-1, 1)], *[sleeve(s, CL3, .035, .09, .088, y=.375 - .165 * C(math.radians(38)), z=.175 + .165 * S_(math.radians(38))) for s in (-1, 1)]]
for j in range(8):
    y = -.1 + j * .062
    if y > .36: continue
    rx, rz = coat_at(y, pt); n = 14
    for i in range(n):
        a = i * 360 / n + (j & 1) * 180 / n
        if y > .02 and (a < 11 or a > 349): continue
        x, z = at(a, rx - .004, rz - .004); tu.append(P('ellipsoid', (x, y, z), CL, radii=[.041, .037, .02], detail=6, rot=[0, 90 - a, 0]))
for s in (-1, 1):
    for j in range(3): d = .05 + j * .05; tu.append(P('torus', (0, .375 - d * C(math.radians(38)), s * (.175 + d * S_(math.radians(38)))), CL, radius=.078, tube=.022, detail=10, rot=[90 - s * 38, 0, 0]))
tu += [cyl(0, .457, 0, .068, .068, .006, '#17151b', 12), lf((0, .41, 0), CL3, [[0, .1, .125], [.045, .085, .1]], 14), tube([[.17, .05, 0], [.18, .2, 0], [.17, .33, 0]], .01, CL3, 5), *[P('sphere', (.186, y, .0), '#efe2c0', radius=.013, detail=6) for y in (.08, .145, .21, .275, .33)], P('torus', (0, .045, 0), '#8a6a3c', radius=.187, tube=.013, detail=18, rot=[90, 0, 0], scale=[.93, 1.14, 1]), tube([[.18, .04, .05, .012], [.2, -.03, .055, .011], [.2, -.1, .045, .009]], .012, '#8a6a3c', 5), tube([[.18, .04, .06, .012], [.205, -.02, .085, .011], [.205, -.07, .09, .009]], .012, '#8a6a3c', 5), lf((0, -.14, 0), CL3, [[0, .206, .252], [.025, .202, .247]], 16)]
save('item_padded_tunic', tu, 'v74: a quilted tunic with buttons and a rope belt.')

# mage robe
RB, RB2, RB3, TR = '#4a3f9a', '#382f78', '#6a5cc4', '#e0b75a'
rb = [[-.2, .27, .32], [-.1, .22, .27], [.06, .155, .195], [.18, .158, .2], [.31, .165, .215], [.39, .12, .175], [.43, .08, .1]]
mr = [lf((0, 0, 0), RB, rb, 18, wave=[9, .02]), lf((.006, 0, 0), RB3, [[r[0] + .002, r[1] + .006, r[2] * .34] for r in rb[:5]], 8, arc=[-90, 90]), *[tube([[rb[k][1] * .95 + .012, rb[k][0], s * rb[k][2] * .33] for k in range(5)], .007, TR, 5) for s in (-1, 1)],
    cyl(0, .432, 0, .07, .07, .006, '#17151b', 12), P('torus', (0, -.195, 0), TR, radius=.295, tube=.01, detail=20, rot=[90, 0, 0], scale=[.95, 1.1, 1]), lf((0, .035, 0), RB2, [[0, .17, .21], [.05, .164, .203]], 16), box(.175, .06, 0, .02, .06, .075, TR), P('octa', (.188, .06, 0), '#66e0ff', radius=.026, glow=.6),
    box(.19, -.05, .04, .012, .17, .045, RB2, rot=[0, 0, -14]), box(.196, -.06, -.02, .012, .2, .045, RB2, rot=[0, 0, -14]),
    lf((-.015, .37, 0), RB2, [[0, .17, .235], [.05, .14, .17], [.1, .125, .14]], 14, arc=[42, 318]), *[tube([[.1, .37, s * .16], [.055, .43, s * .125], [.02, .475, s * .1]], .008, TR, 5) for s in (-1, 1)], P('octa', (.125, .37, 0), '#66e0ff', radius=.03, glow=.6, scale=[.7, 1.2, 1]), P('torus', (.12, .37, 0), TR, radius=.034, tube=.007, detail=10, rot=[0, 90, 0])]
for s in (-1, 1): mr += [P('loft', (0, .375, s * .17), RB, rings=[[0, .088, .088], [-.12, .085, .082], [-.24, .13, .1]], detail=12, smooth=2, facet=True, rot=[-s * 40, 0, 0]), P('torus', (0, .375 - .236 * C(math.radians(40)), s * (.17 + .236 * S_(math.radians(40)))), TR, radius=.114, tube=.01, detail=14, rot=[90 - s * 40, 0, 0], scale=[1.12, .88, 1])]
for i, (a, y, r) in enumerate(((55, -.08, .02), (75, -.14, .014), (300, -.06, .018), (285, -.14, .02), (60, .22, .013), (300, .24, .013), (100, -.05, .013), (255, -.1, .014), (45, -.15, .012))): rx, rz = coat_at(y, rb); mr.append(stud(a, y, rx + .008, rz + .008, r, '#ffe9a8', glow=.5))
save('item_mage_robe', mr, 'v74: a star-strewn robe with wide sleeves, a sash and a clasp.')

# iron helm
ih = [lf((0, 0, 0), ST0, [[.0, .205, .19], [.1, .212, .196], [.2, .185, .172], [.275, .12, .11], [.31, .02, .02]], 16, facet=False), lf((0, -.12, 0), ST1, [[0, .15, .165], [.06, .19, .186], [.13, .207, .193]], 16, arc=[48, 312]), lf((-.002, -.115, 0), '#2a2622', [[0, .14, .155], [.12, .195, .182]], 12, arc=[50, 310]),
    lf((0, .005, 0), ST2_, [[0, .218, .203], [.05, .22, .205]], 18), *[stud(a, .03, .222, .207, .013, GLD) for a in range(0, 360, 24)], *[lf((0, -.15, s * .004), ST0, [[0, .16, .15], [.08, .205, .19], [.16, .21, .194]], 6, arc=[24 if s > 0 else -62, 62 if s > 0 else -24]) for s in (-1, 1)], *[tube([[*(lambda q: (q[0], .01, q[1]))(at(s * 24, .216, .2))], [*(lambda q: (q[0], -.07, q[1]))(at(s * 24, .21, .194))], [*(lambda q: (q[0], -.15, q[1]))(at(s * 26, .165, .155))]], .008, GLD, 5) for s in (-1, 1)],
    box(.226, -.035, 0, .022, .15, .042, ST3_), box(.236, -.035, 0, .012, .15, .014, GLD), box(.224, .045, 0, .02, .05, .08, ST3_), P('sheet', (0, 0, 0), ST3_, rows=[[[.2, .12, -.012], [.21, .16, 0], [.2, .12, .012]], [[.1, .27, -.014], [.11, .33, 0], [.1, .27, .014]], [[-.05, .3, -.014], [-.05, .355, 0], [-.05, .3, .014]], [[-.17, .2, -.012], [-.21, .24, 0], [-.17, .2, .012]]]),
    *[tube([[.17, .13, s * .1], [.1, .24, s * .085], [-.05, .27, s * .08], [-.17, .16, s * .09]], .006, ST2_, 4) for s in (-1, 1)], ico(0, -.02, .206, .022, GLD), ico(0, -.02, -.206, .022, GLD)]
save('item_iron_helm', ih, 'v74: a riveted helm with a ridge, a nose guard and cheek plates.')

# leather cap
lc = [lf((0, 0, 0), LTH, [[0, .2, .185], [.09, .2, .186], [.18, .16, .15], [.235, .07, .065], [.245, .01, .01]], 14), lf((0, -.005, 0), LTH2, [[0, .21, .195], [.05, .212, .197]], 16), *[tube([[C(a) * .207, .04, S_(a) * .192], [C(a) * .196, .12, S_(a) * .182], [C(a) * .12, .218, S_(a) * .112], [0, .25, 0]], .008, LTH2, 4) for a in [k * math.tau / 6 for k in range(6)]], P('sphere', (0, .25, 0), LTH3, radius=.02, detail=7),
    *[stud(a, .02, .213, .198, .011, GLD) for a in range(15, 360, 30)], *[q for s in (-1, 1) for q in (P('ellipsoid', (-.01, -.07, s * .178), LTH3, radii=[.075, .1, .016], detail=9, rot=[s * 6, 0, 0]), P('torus', (-.01, -.07, s * .186), LTH2, radius=.072, tube=.007, detail=12, scale=[1, 1.3, 1], rot=[s * 6, 0, 0]), tube([[0, -.14, s * .172], [.03, -.21, s * .14], [.06, -.25, s * .09]], .009, LTH2, 4), ico(-.01, -.07, s * .196, .012, GLD))], P('sheet', (0, 0, 0), LTH3, rows=[[[.2, .02, -.12], [.226, .025, 0], [.2, .02, .12]], [[.25, .0, -.1], [.3, -.005, 0], [.25, .0, .1]]]), *[ico(-.05 + C(a) * .16, .0, S_(a) * .19, .034, ['#c9b494', '#b39c7a'][i % 2], [1, .7, 1]) for i, a in enumerate([1.5 + k * .37 for k in range(10)])]]
save('item_leather_cap', lc, 'v74: a stitched cap with fur, a brim and ear flaps.')

# hunter's hood
HG, HG2, HG3 = '#3f6b36', '#2d5029', '#5a8a48'
hh = [lf((0, 0, 0), HG, [[-.02, .17, .185, -.01], [.08, .185, .19, -.01], [.2, .17, .165, -.015], [.3, .1, .1, -.05], [.36, .02, .02, -.12]], 16, arc=[46, 314]), lf((.004, 0, 0), '#1c2a18', [[-.01, .155, .17, -.01], [.08, .168, .175, -.01], [.2, .152, .15, -.015], [.29, .08, .08, -.045]], 14, arc=[50, 310]), tube([[.115, -.02, -.135, .018], [.13, .1, -.135, .019], [.11, .22, -.09, .019], [.075, .285, 0, .02], [.11, .22, .09, .019], [.13, .1, .135, .019], [.115, -.02, .135, .018]], .018, HG3, 6, 3), tube([[-.06, .32, 0, .05], [-.16, .34, 0, .035], [-.24, .28, 0, .02], [-.27, .2, 0, .008]], .04, HG, 7, 3),
    lf((0, -.16, 0), HG2, [[0, .26, .31], [.08, .21, .25], [.15, .16, .18]], 16, wave=[8, .025]), lf((0, -.165, 0), HG3, [[0, .264, .314], [.018, .258, .306]], 16, wave=[8, .025]), P('ellipsoid', (.175, -.03, 0), GLD, radii=[.014, .035, .035], detail=9), P('octa', (.19, -.03, 0), '#5ae08a', radius=.018, glow=.4), *[tube([[.17, -.03, s * .03], [.165, -.02, s * .1], [.12, 0, s * .15]], .008, GLD, 4) for s in (-1, 1)],
    P('lock', (0, 0, 0), '#e8e0cc', points=[[.02, .16, .17, .012, .01], [-.06, .27, .2, .03, .006], [-.16, .36, .2, .024, .005], [-.24, .4, .18, .004, .003]], side=[.2, .3, 1], detail=5, smooth=2), P('lock', (0, 0, 0), '#b8442e', points=[[.01, .15, .172, .01, .008], [-.03, .24, .2, .022, .005], [-.1, .31, .21, .004, .003]], side=[.2, .3, 1], detail=5, smooth=2), stud(82, .15, .18, .182, .018, GLD)]
save('item_hunter_hood', hh, 'v74: a hood with a short cape, a clasp and two feathers.')

# wizard hat
WH, WH2, WH3 = '#40378a', '#2f2868', '#5a4eb0'
wh = [lf((0, 0, 0), WH, [[-.022, .34, .34], [.004, .27, .27], [.022, .17, .17]], 24, wave=[3, .05]), P('torus', (0, -.02, 0), WH2, radius=.2, tube=.01, detail=16, rot=[90, 0, 0]), tube([[C(a) * .34 * (1 + .05 * C(3 * a)), -.02, S_(a) * .34 * (1 + .05 * C(3 * a))] for a in [k * math.tau / 24 for k in range(25)]], .01, TR, 5, 1),
    lf((0, 0, 0), WH, [[0, .185, .185], [.1, .155, .155], [.2, .115, .12, -.01], [.29, .085, .09, -.035]], 14), tube([[-.035, .28, 0, .09], [-.07, .38, .0, .064], [-.15, .46, .01, .042], [-.24, .47, .02, .024], [-.3, .42, .03, .008]], .06, WH, 9, 3), *[P('torus', (x, y, 0), WH2, radius=r, tube=.007, detail=12, rot=[90, 0, 0], scale=[1, 1, 1]) for x, y, r in ((-.008, .19, .124), (-.035, .285, .092))],
    lf((0, .03, 0), '#7a2f4a', [[0, .186, .186], [.055, .174, .174]], 16), *[P('torus', (0, y, 0), TR, radius=r, tube=.006, detail=18, rot=[90, 0, 0]) for y, r in ((.032, .187), (.084, .175))], *buckle(.186, .058, 0, .075, TR), P('octa', (.195, .058, 0), '#66e0ff', radius=.024, glow=.6), P('octa', (-.305, .405, .03), '#ffe9a8', radius=.034, glow=.7), *[stud(a, y, r, r, q, '#ffe9a8', glow=.5) for a, y, r, q in ((35, .13, .152, .018), (-40, .17, .136, .014), (100, .14, .147, .016), (-100, .13, .152, .018), (10, .22, .112, .015), (160, .16, .142, .015))], box(.115, .15, .085, .05, .05, .01, WH3, rot=[0, -50, 14])]
save('item_wizard_hat', wh, 'v74: a bent, star-strewn hat with a band and a buckle.')

# gloves and boots: a pair, the right one is the left one mirrored
def mirror(parts):
    out = []
    for p in parts:
        q = json.loads(json.dumps(p)); q['pos'][2] = -q['pos'][2]
        if 'rot' in q: q['rot'] = [-q['rot'][0], -q['rot'][1], q['rot'][2]]
        for u in q.get('points', []): u[2] = -u[2]
        for row in q.get('rows', []):
            for u in row: u[2] = -u[2]
        if q['shape'] == 'lock' and 'side' in q: q['side'][2] = -q['side'][2]
        if 'rings' in q: q['rings'] = [r + ([] if len(r) < 5 else []) for r in q['rings']]
        out.append(q)
    return out
def pair(parts, z, turn=0):
    L = []
    for p in parts: q = json.loads(json.dumps(p)); q['pos'] = r2([q['pos'][0], q['pos'][1], q['pos'][2]]); L.append(q)
    return [{'pos': [0, 0, z], 'rot': [0, turn, 0], 'children': mirror(L)}, {'pos': [0, 0, -z], 'rot': [0, -turn, 0], 'children': L}]
import json
def hand(c, c2, fingers=.012, curl=1):  # the back of the hand looks forward (+X), the fingers hang down
    o = [P('ellipsoid', (0, .075, 0), c, radii=[.026, .042, .042], detail=10)]
    for i, z in enumerate((-.03, -.01, .01, .03)): L = (.056, .066, .064, .05)[i]; o.append(tube([[.002, .05, z, fingers], [.006 * curl, .05 - L * .5, z * 1.05, fingers * .95], [-.012 * curl, .05 - L, z * 1.05, fingers * .7]], fingers, c, 6, 2))
    return o + [tube([[0, .085, -.036, fingers * 1.1], [.008, .06, -.058, fingers], [.006, .032, -.062, fingers * .75]], fingers, c2, 6, 2)]
ga = hand(DARK, DARK, .011) + [lf((0, .1, 0), ST0, [[0, .034, .038], [.05, .042, .046], [.12, .062, .066]], 14), lf((0, .215, 0), GLD, [[0, .063, .067], [.012, .066, .07]], 14), lf((0, .098, 0), GLD, [[0, .036, .04], [.01, .036, .04]], 12), P('ellipsoid', (.02, .078, 0), ST0, radii=[.014, .03, .042], detail=10), P('ellipsoid', (.045, .175, 0), ST3_, radii=[.014, .036, .022], detail=8, rot=[0, 0, -14])]
for z, L in ((-.03, .056), (-.01, .066), (.01, .064), (.03, .05)): ga += [box(.014, .045 - k * L * .33, z, .012, L * .28, .017, [ST3_, ST0, ST1][k], rot=[0, 0, 6 + k * 8]) for k in range(3)] + [cone(.03, .056, z, .008, .022, GLD, 5, rot=[0, 0, -80])]
ga += [cyl(0, .229, 0, .054, .054, .004, '#17151b', 12), box(.018, .062, -.06, .012, .024, .017, ST0), *[ico(C(a) * .052, .16, S_(a) * .056, .006, GLD) for a in [k * .7 - 1.4 for k in range(5)]]]
save('item_gauntlets', pair(ga, .085, 14), 'v74: iron gauntlets with plated fingers and spiked knuckles.')
lg = hand(LTH, LTH, .012) + [lf((0, .1, 0), LTH, [[0, .032, .036], [.05, .038, .042], [.1, .05, .054]], 12), lf((0, .185, 0), '#c9b494', [[0, .052, .056], [.018, .06, .064], [.036, .054, .058]], 12), lf((0, .12, 0), LTH2, [[0, .04, .044], [.02, .042, .046]], 12), cyl(0, .222, 0, .043, .043, .004, '#17151b', 12), *buckle(.044, .13, 0, .024), P('ellipsoid', (.018, .078, 0), LTH3, radii=[.013, .03, .036], detail=9), *[tube([[.028, .1, z], [.032, .078, z], [.02, .054, z * 1.2]], .0035, '#e8d3a4', 4, 1) for z in (-.014, 0, .014)]]
save('item_leather_gloves', pair(lg, .085, 14), 'v74: gloves with a fur cuff, a strap and stitches.')
SK, SK2 = '#d9c9ea', '#b79ed6'
sg = hand(SK, SK, .0105) + [lf((0, .1, 0), SK, [[0, .03, .034], [.06, .034, .038], [.13, .044, .048]], 14), lf((0, .215, 0), '#f4ecfb', [[-.004, .046, .05], [.022, .066, .07]], 18, wave=[9, .012]), lf((0, .108, 0), SK2, [[0, .034, .038], [.014, .035, .039]], 14), cyl(0, .238, 0, .05, .05, .004, '#5a4a6a', 12), P('octa', (.034, .08, 0), '#ff8ad0', radius=.017, glow=.5, scale=[.6, 1.3, 1]), P('torus', (.031, .08, 0), GLD, radius=.02, tube=.004, detail=10, rot=[0, 90, 0], scale=[1, 1.25, 1]), *[tube([[.036, .13, s * .004], [.04, .155, s * .018], [.043, .18, s * .008], [.046, .2, s * .02]], .0035, GLD, 4, 2) for s in (-1, 1)], *[P('sphere', (.031, .122 + k * .001, z), '#ffffff', radius=.005, detail=5) for k, z in enumerate((-.02, 0, .02))]]
save('item_silk_gloves', pair(sg, .085, 14), 'v74: silk gloves with lace, gold thread and a gem.')

def boot(c, c2, sole, h=.2, r=.044, toe=.0):
    return [lf((0, 0, 0), c, [[.03, .046, .042, .005], [.08, .04, .036], [h * .75, r, r * .95], [h, r * 1.12, r * 1.08]], 12), P('loft', (0, 0, 0), c, rings=[[.012, .1 + toe, .044, .02, 0, .05], [.045, .09 + toe * .7, .042, .02, 0, .05], [.075, .05, .034, .008, 0, .044]], detail=14, smooth=1, facet=True), P('loft', (0, 0, 0), sole, rings=[[0, .106 + toe, .048, .02, 0, .056], [.014, .104 + toe, .047, .02, 0, .055]], detail=14, smooth=1), box(-.022, .008, 0, .04, .02, .07, sole)]
ig = boot(DARK, DARK, '#22262d', .22) + [lf((.004, .07, 0), ST0, [[0, .044, .042], [.07, .053, .048], [.14, .058, .054]], 12, arc=[-100, 100]), tube([[.05, .075, 0], [.06, .14, 0], [.064, .205, 0]], .006, ST3_, 5), P('ellipsoid', (.05, .235, 0), ST0, radii=[.03, .036, .046], detail=10), P('ellipsoid', (.0, .235, .0), ST1, radii=[.05, .024, .058], detail=10), cone(.085, .24, 0, .014, .04, GLD, 6, rot=[0, 0, -90]), *[P('ellipsoid', (.045 + k * .03, .06 - k * .012, 0), [ST0, ST3_, ST0][k], radii=[.032, .026 - k * .004, .046 - k * .003], detail=10) for k in range(3)], lf((.004, .068, 0), GLD, [[0, .05, .046], [.009, .05, .046]], 12), lf((.004, .204, 0), GLD, [[0, .061, .057], [.009, .061, .057]], 12, arc=[-100, 100]), cyl(-.02, .222, 0, .034, .034, .004, '#17151b', 12), *[box(-.03, y, 0, .04, .014, .094, LTH2) for y in (.11, .17)], *[ico(.03, y, .048, .007, GLD) for y in (.11, .17)]]
save('item_iron_greaves', pair(ig, .075, 8), 'v74: greaves with knee caps and plated feet.')
lb = boot(LTH, LTH, '#2c1a0e', .2) + [lf((0, .175, 0), LTH3, [[0, .056, .053], [.045, .062, .059]], 12), lf((0, .168, 0), LTH2, [[0, .058, .055], [.01, .058, .055]], 12), lf((0, .07, 0), LTH2, [[0, .05, .046], [.02, .048, .044]], 12), cyl(0, .221, 0, .05, .05, .004, '#17151b', 12), *buckle(.05, .08, 0, .024), *[tube([[.046, y, -.018], [.052, y + .008, 0], [.046, y + .016, .018]], .004, '#e8d3a4', 4, 1) for y in (.105, .125, .145)], *[tube([[.046, y, .018], [.05, y + .008, 0], [.046, y + .016, -.018]], .004, '#e8d3a4', 4, 1) for y in (.105, .125, .145)], P('ellipsoid', (.085, .036, 0), LTH3, radii=[.036, .024, .04], detail=9)]
save('item_leather_boots', pair(lb, .075, 8), 'v74: laced boots with a turned cuff and a strap.')
SB, SB2 = '#3a8ac0', '#2a6796'
def wing(z): return [P('lock', (0, 0, 0), c, points=[[-.02, .1 + k * .02, z, .012, .006], [-.06 - k * .006, .13 + k * .03, z * 1.35, .018, .005], [-.12 + k * .012, .15 + k * .045, z * 1.6, .003, .002]], side=[.4, .9, 0], detail=5, smooth=2, glow=.25) for k, c in enumerate(('#dff2ff', '#f4fbff', '#ffffff'))]
sb = boot(SB, SB, '#1c3a52', .2, toe=.01) + [tube([[.1, .03, 0, .026], [.14, .036, 0, .018], [.16, .064, 0, .011], [.145, .082, 0, .005]], .02, SB, 7, 2), P('sphere', (.142, .084, 0), GLD, radius=.01, detail=6), lf((0, .165, 0), '#e8f6ff', [[0, .05, .047], [.05, .068, .064]], 12, wave=[4, .02]), cyl(0, .216, 0, .05, .05, .004, '#1c3a52', 12), tube([[.052, .06, 0], [.045, .11, 0], [.052, .165, 0]], .006, GLD, 5), lf((0, .085, 0), GLD, [[0, .043, .039], [.012, .043, .039]], 12), P('octa', (.048, .1, 0), '#8affff', radius=.015, glow=.7), *wing(-.045)]
save('item_swift_boots', pair(sb, .075, 8), 'v74: light boots with wings at the heels.')

if __name__ == '__main__':
    for k, v in M.items(): open(os.path.join(OUT, k + '.json'), 'w').write(out(v))
    print(len(M), 'models', sum(len(out(v)) for v in M.values()) // 1024, 'KB')
