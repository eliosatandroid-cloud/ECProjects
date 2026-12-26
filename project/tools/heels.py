"""A foot on a high heel and the shoe that is cut on it (v66): used by gen_nun.py, gen_summoner.py, gen_beastmaster2.py and gen_battlewitch.py.
Everything is measured on one surface, the foot: at(s, a, d) is the point at section s (0 = the ankle, 3 = the back of the heel, 5 = the arch, 8 = the ball, 11 = the toes),
at the angle a round it (0 = the sole, 180 = the instep, + = her right side), d metres above the skin. So the shoe, its lining, straps, laces and jewels lie on the foot:
no holes, nothing in the air. It lives in the ankle group (the floor is FL below the ankle). +X forward, +Y up, +Z her right."""
import math
from anime_kit import part, sheet, cord, lock, gem, _lerp
FL = -.2335  # the floor below the ankle
# section: instep (x, y), sole or back of the heel (x, y), half width, how square it is underneath
FOOT = [((.0225, .028), (-.031, .028), .0255, 2), ((.033, .013), (-.0425, .012), .0338, 2), ((.0385, -.028), (-.0565, -.034), .0355, 2), ((.0465, -.06), (-.0705, -.07), .037, 2.1), ((.0565, -.09), (-.0655, -.108), .0372, 2.3),
        ((.0675, -.118), (-.037, -.131), .0358, 2.4), ((.0785, -.141), (-.007, -.155), .0368, 2.4), ((.0905, -.16), (.021, -.189), .0405, 2.6), ((.104, -.1755), (.05, -.2155), .0448, 3), ((.1185, -.188), (.079, -.2258), .0455, 3.2), ((.1335, -.2005), (.109, -.2285), .0385, 3), ((.1465, -.213), (.135, -.2295), .0255, 2.6), ((.155, -.2225), (.153, -.2298), .0105, 2.2)]
# the shoe goes on in front of the toes to its own point (its first section: where a strap lies on the leg)
TOE = [((.0325, .046), (-.0415, .046), .0345, 2), *FOOT[1:10]] + [((.135, -.1985), (.1095, -.2292), .041, 3), ((.1525, -.2085), (.137, -.2297), .0295, 2.8), ((.167, -.2175), (.16, -.2299), .0165, 2.5), ((.1775, -.224), (.1755, -.2301), .006, 2.2), ((.181, -.2275), (.181, -.2279), .0004, 2)]
def _cr(K, s):
    """A smooth curve through the sections."""
    F = [[*k[0], *k[1], k[2], k[3]] for k in K]; n = len(F); s = max(0, min(n - 1.0001, s)); i = int(s); t = s - i; a, b, c, d = F[max(0, i - 1)], F[i], F[i + 1], F[min(n - 1, i + 2)]
    return [.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) for q in range(6)]
def _raw(K, s, a):
    tx, ty, bx, by, w, e = _cr(K, s); a = math.radians(a); c, z = math.cos(a), math.sin(a); mx, my, hx, hy = (tx + bx) / 2, (ty + by) / 2, (bx - tx) / 2, (by - ty) / 2
    p = 2 / (e if c > 0 else 2.0); C = math.copysign(abs(c) ** p, c); Z = math.copysign(abs(z) ** p, z); f = 1 + .05 * c  # (a little wider below)
    return [mx + hx * C, my + hy * C, w * Z * f]
def at(s, a, d=0.0, K=TOE):
    p = _raw(K, s, a)
    if not d: return p
    n = normal(s, a, K); return [p[i] + n[i] * d for i in range(3)]
def normal(s, a, K=TOE):
    h, g = .06, 4; u = [x - y for x, y in zip(_raw(K, s + h, a), _raw(K, s - h, a))]; v = [x - y for x, y in zip(_raw(K, s, a + g), _raw(K, s, a - g))]
    n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; l = math.sqrt(sum(q * q for q in n)) or 1; n = [q / l for q in n]; p = _raw(K, s, a); q = _cr(K, s); o = 1 if (p[0] - (q[0] + q[2]) / 2) * n[0] + (p[1] - (q[1] + q[3]) / 2) * n[1] + p[2] * n[2] > 0 else -1
    return [x * o for x in n]
def foot(n, c, end=11.0, **k):
    """The foot itself: ankle, heel, arch, instep and toes in one skin (as far as section end)."""
    S = [0, .5, 1, 2, 3, 4, 5, 5.8, 6.6, 7.4, 8.2, 9, 9.6, 10.2, 10.8, 11.3, 11.7, 12]; S = [q for q in S if q < end] + [end]
    m = [(at(0, 0, 0, FOOT)[i] + at(0, 180, 0, FOOT)[i]) / 2 for i in range(3)]; dome = [[[m[i] + (p[i] - m[i]) * r + (h if i == 1 else 0) for i in range(3)] for p in [at(0, 360 * j / 16, 0, FOOT) for j in range(17)]] for r, h in ((.02, .009), (.55, .0065))]  # (round at the top: the leg turns on it)
    return sheet(n, c, dome + [[at(s, 360 * j / 16, 0, FOOT) for j in range(17)] for s in S], **k)
def topline(cut):
    """How far up the shoe reaches at section s. cut: where it begins at the back, then (s, angle) along the side, then where it closes over the toes."""
    s0, side, s1 = cut[0], cut[1:-1], cut[-1]
    def f(s):
        if s >= s1: return 180
        if s <= side[0][0]: return side[0][1] * max(0, (s - s0) / (side[0][0] - s0)) ** .85  # (a point at the back of the heel)
        if s >= side[-1][0]: a = side[-1][1]; return a + (180 - a) * (1 - math.sqrt(max(0, 1 - ((s - side[-1][0]) / (s1 - side[-1][0])) ** 2)))
        i = next(i for i in range(len(side) - 1) if s <= side[i + 1][0]); p = [side[max(0, i - 1)], side[i], side[i + 1], side[min(len(side) - 1, i + 2)]]; t = (s - p[1][0]) / (p[2][0] - p[1][0]); a, b, c, d = [q[1] for q in p]
        return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
    return f
COURT = [1.1, (2.3, 52), (3.3, 73), (4.6, 83), (6, 86), (7.3, 92), 9.0]  # a court shoe: high at the heel, low at the arch, cut round over the toes
def upper(n, c, lining, cut=COURT, d=.0034, rim=None, rimr=.0021, **k):
    """The leather with its lining and a rolled edge."""
    f = topline(cut); s0, one, m0, m1 = cut[0], cut[-1], cut[1][0], cut[-2][0]; E = [i / 5 * math.pi / 2 for i in range(6)]
    S = [s0 + (m0 - s0) * i / 5 for i in range(6)] + [m0 + (m1 - m0) * i / 6 for i in range(1, 6)] + [m1 + (one - m1) * math.sin(q) for q in E] + [one + .7, one + 1.5, 11.3, 12, 12.6, 13.2, 13.65, 14]
    S = sorted(set(round(s, 4) for s in S)); V = [-1 + i / 7 for i in range(15)]; U = [-1 + i / 5 for i in range(11)]
    K = [sheet(n + 'Shoe', c, [[at(s, v * f(s), d) for v in V] for s in S], **k), sheet(n + 'Lining', lining, [[at(s, v * f(s), .0009) for v in U] for s in S if s <= one])]
    if rim:
        L_ = [s for s in S if s <= one]; e = lambda o: [at(s, o * f(s), d * .72) for s in L_]
        K.append(cord(n + 'Rim', rim, e(1) + e(-1)[::-1][1:], rimr, detail=4, smooth=1))
    return K
def sole(n, c, s0=4.6, d=.0054, w=62, edge=None):
    """The sole under the arch, the ball and the toes; edge: a thin welt round it."""
    S = [s0, 5.1, 5.6, 6.2, 6.8, 7.4, 8, 8.6, 9.2, 10, 10.8, 11.5, 12.2, 12.9, 13.5]; W = lambda s: w * min(1, .55 + (s - s0) * .4) * (1 if s < 12.9 else 1.1); K = [sheet(n + 'Sole', c, [[at(s, W(s) * v, d) for v in (-1, -.72, -.36, 0, .36, .72, 1)] for s in S])]
    if edge: e = lambda o: [at(s, o * W(s), d * .8) for s in S]; K.append(cord(n + 'Welt', edge, e(1) + e(-1)[::-1], .0021, detail=4, smooth=1))
    return K
# the heel: back edge (x, y), front edge (x, y), half width: from under the seat down to the tip
STILETTO = [((-.0702, -.0885), (-.0215, -.1345), .0335), ((-.0712, -.105), (-.033, -.1435), .0292), ((-.0692, -.125), (-.043, -.1535), .0205), ((-.0655, -.149), (-.0475, -.1665), .0135), ((-.0618, -.174), (-.0478, -.1825), .0095), ((-.059, -.201), (-.047, -.2045), .0076), ((-.0575, -.2275), (-.0465, -.2275), .0067)]
def heel(n, c, tip, H=STILETTO, seg=14, **k):
    R_ = lambda b, f, w, g=1.0: [[(b[0] + f[0]) / 2 + (b[0] - f[0]) / 2 * g * math.cos(q), (b[1] + f[1]) / 2 + (b[1] - f[1]) / 2 * math.cos(q), w * g * math.sin(q)] for q in [2 * math.pi * (j / seg + .5) for j in range(seg + 1)]]
    b, f, w = H[-1]; y = b[1]; T = [R_((b[0], y + .0015), (f[0], y + .0015), w, 1.16), R_((b[0], FL + .0004), (f[0], FL + .0004), w, 1.2), R_((b[0], FL + .0002), (f[0], FL + .0002), w, .02)]
    cup = [at(4.2 - .85 * math.cos(q), 52 * math.sin(q), .0052) for q in [2 * math.pi * (j / seg + .5) for j in range(seg + 1)]]  # (its top lies on the shoe)
    return [sheet(n + 'Heel', c, [cup, *[R_(*h) for h in H[1:]]], **k), sheet(n + 'HeelTip', tip, T)]
def spine(n, c, w=1.0, top=0, H=STILETTO, **k):
    """A strip of metal down the back of the heel, wide at its top."""
    R_ = [(b, h) for b, f, h in H][top:]; return [lock(n + 'Spine', c, [[R_[0][0][0] - .0008, R_[0][0][1] + .012, 0, .004, .002]] + [[b[0] - .0012, b[1], 0, h * w * (.62 if i else .8), .004] for i, (b, h) in enumerate(R_[:-1])] + [[R_[-1][0][0] - .0008, R_[-1][0][1] + .012, 0, .003, .002]], side=[0, 0, 1], detail=4, smooth=2, facet=False, **k)]
def strap(n, c, path, w, d=.0042, th=.0022, m=None, K=TOE, trim=None, **k):
    """A flat strap that lies on the foot: path = (section, angle) from end to end; th: how much it is raised in the middle."""
    m = m or max(6, 5 * (len(path) - 1)); P = []
    for i in range(m + 1):
        f = min(len(path) - 1.0001, i / m * (len(path) - 1)); j = int(f); t = f - j; a, b, e, g = path[max(0, j - 1)], path[j], path[j + 1], path[min(len(path) - 1, j + 2)]
        P.append([.5 * (2 * b[q] + (e[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * e[q] - g[q]) * t * t + (3 * b[q] - a[q] - 3 * e[q] + g[q]) * t ** 3) for q in range(2)])
    C = [at(s, a, d, K) for s, a in P]; rows = []; ed = [[], []]
    for i, (s, a) in enumerate(P):
        p, q = C[max(0, i - 1)], C[min(m, i + 1)]; t = [q[v] - p[v] for v in range(3)]; N = normal(s, a, K); x = [t[1] * N[2] - t[2] * N[1], t[2] * N[0] - t[0] * N[2], t[0] * N[1] - t[1] * N[0]]; l = math.sqrt(sum(v * v for v in x)) or 1; x = [v / l * w / 2 for v in x]; pt = lambda u, h: [C[i][v] + x[v] * u + N[v] * h for v in range(3)]
        rows.append([pt(-1, -d * .8), pt(-.92, 0), pt(-.4, th), pt(.4, th), pt(.92, 0), pt(1, -d * .8)]); ed[0].append(pt(-1, .0004)); ed[1].append(pt(1, .0004))
    out = [sheet(n, c, rows, **k)]
    return out + [cord(n + 'Hem' + q, trim, e, .0016, detail=4, smooth=1) for q, e in zip('AB', ed)] if trim else out
def line(n, c, path, r=.0025, d=.0046, K=TOE, **k):
    """A thin cord on the shoe through (section, angle)."""
    k.setdefault('detail', 5); return cord(n, c, [at(s, a, d, K) for s, a in path], r, **k)
def patch(n, c, rows, d=.0042, cols=7, **k):
    """A piece of leather set on the shoe: rows of (section, from angle, to angle)."""
    return sheet(n, c, [[at(s, a0 + (a1 - a0) * j / (cols - 1), d) for j in range(cols)] for s, a0, a1 in rows], **k)
def seat(s, a, d=.004):
    """Place and turn for a jewel that faces +X: it then lies on the shoe at (s, a)."""
    N = normal(s, a); return at(s, a, d), (0, -math.degrees(math.atan2(N[2], N[0])), math.degrees(math.atan2(N[1], math.hypot(N[0], N[2]))))
