"""v59: the two base bodies as numbers (from tools/gen_base.py, with the user's own changes), and rebody(), which moves a hero from the older, thinner bodies onto them."""
from anime_kit import *
from anime_kit import _lerp
T = [[.885, .05, .055, 0, 0, .062], [.92, .078, .105, 0, 0, .094], [.96, .096, .142, 0, 0, .116], [1.01, .103, .152, 0, 0, .117], [1.06, .1, .143, 0, 0, .107], [1.12, .094, .13, .004, 0, .089], [1.18, .094, .127, .007, 0, .0805], [1.24, .101, .136, .005, 0, .0825], [1.3, .111, .149, .001, 0, .089], [1.355, .118, .159, -.002, 0, .088], [1.4, .115, .163, -.005, 0, .085], [1.445, .096, .169, -.01, 0, .076], [1.468, .08, .162, -.014, 0, .067], [1.483, .069, .14, -.017, 0, .061], [1.498, .06, .104, -.02, 0, .056], [1.516, .052, .073, -.021, 0, .052], [1.54, .046, .053, -.02, 0, .049], [1.6, .0435, .047, -.015, 0, .047], [1.63, .043, .046, -.012, 0, .046]]
L = [[.07, .06, .058, 0, -.01, .07], [.04, .084, .08, 0, -.004, .096], [-.02, .098, .092, 0, 0, .108], [-.09, .1, .094, 0, .002, .106], [-.18, .092, .087, 0, .004, .096], [-.27, .08, .076, -.002, .006, .084], [-.35, .066, .064, -.005, .008, .068], [-.41, .06, .0585, -.009, .009, .06], [-.47, .054, .0575, -.013, .01, .063], [-.54, .0525, .062, -.018, .011, .073], [-.6, .05, .0595, -.021, .01, .071], [-.67, .044, .049, -.021, .008, .058], [-.74, .038, .0395, -.02, .006, .046], [-.8, .035, .0355, -.018, .005, .0405], [-.88, .0345, .035, -.016, .004, .0395]]
A = [[.03, .01, .01, 0, -.012], [.02, .028, .027, 0, -.007], [-.002, .041, .04, 0, -.002], [-.04, .0445, .045, 0, 0], [-.09, .0425, .0415, 0, 0], [-.15, .039, .0375, 0, 0], [-.21, .0355, .0345, 0, 0], [-.262, .0345, .0335, 0, 0]]
F = [[-.262, .0345, .0335], [-.31, .0385, .0365], [-.36, .0365, .0335], [-.42, .0305, .0275], [-.475, .0255, .0225], [-.5, .0245, .0215], [-.512, .012, .011]]
W = [[.885, .04, .05, 0, 0, .06], [.915, .066, .096, 0, 0, .094], [.955, .088, .146, 0, 0, .124], [1.0, .0985, .17, 0, 0, .136], [1.045, .101, .168, 0, 0, .13], [1.095, .097, .15, 0, 0, .112], [1.15, .088, .125, .004, 0, .088], [1.205, .082, .1055, .007, 0, .0765], [1.255, .083, .118, .006, 0, .076], [1.305, .091, .1285, .003, 0, .077], [1.36, .097, .139, 0, 0, .077], [1.405, .105, .1435, -.004, 0, .073], [1.443, .092, .15, -.01, 0, .065], [1.464, .069, .143, -.013, 0, .059], [1.479, .06, .121, -.016, 0, .054], [1.493, .053, .088, -.018, 0, .05], [1.51, .0455, .059, -.019, 0, .047], [1.535, .04, .0445, -.018, 0, .0445], [1.6, .038, .0395, -.013, 0, .042], [1.63, .038, .0395, -.011, 0, .042]]
LW = [[.075, .055, .06, 0, -.012, .072], [.045, .08, .083, 0, -.006, .102], [-.01, .096, .096, 0, 0, .115], [-.08, .0985, .0965, 0, .002, .111], [-.17, .0915, .088, -.001, .005, .1], [-.26, .08, .0755, -.003, .008, .086], [-.34, .067, .063, -.007, .01, .07], [-.4, .0595, .0565, -.011, .011, .061], [-.46, .053, .0545, -.015, .012, .062], [-.53, .0505, .058, -.02, .013, .07], [-.59, .0475, .055, -.023, .012, .068], [-.67, .041, .0445, -.023, .009, .0545], [-.75, .0345, .0355, -.022, .007, .043], [-.82, .032, .0325, -.02, .006, .0385], [-.9, .032, .032, -.018, .005, .038]]
AW = [[.027, .009, .009, 0, -.011], [.018, .025, .0245, 0, -.006], [-.002, .036, .0355, 0, -.002], [-.04, .0385, .0385, 0, 0], [-.09, .0365, .0358, 0, 0], [-.15, .0335, .0325, 0, 0], [-.21, .031, .03, 0, 0], [-.262, .03, .0292, 0, 0]]
FW = [[-.262, .03, .0292], [-.31, .0335, .0318], [-.36, .0315, .0292], [-.42, .0262, .024], [-.475, .0218, .0194], [-.5, .021, .0185], [-.512, .01, .009]]
CUP = ((.0585, 1.372, .0575), (.0798, .062, .062))
BW = Rings(W)
def ring_at(y):
    """The ribs' ring at a height, on a smooth curve through the rows (BW.at goes straight from row to row)."""
    R_ = BW.rows; n = len(R_); y = max(R_[0][0], min(R_[-1][0], y)); i = next(i for i in range(n - 1) if R_[i][0] <= y <= R_[i + 1][0]); a, b = R_[i], R_[i + 1]; h = b[0] - a[0]; t = (y - a[0]) / h
    def m(j, k): # the tangent there, never overshooting
        if j in (0, n - 1): return (b[k] - a[k]) / h
        u, v = (R_[j][k] - R_[j - 1][k]) / (R_[j][0] - R_[j - 1][0]), (R_[j + 1][k] - R_[j][k]) / (R_[j + 1][0] - R_[j][0]); return 0 if u * v <= 0 else 2 * u * v / (u + v)
    f = lambda k: a[k] * (2 * t ** 3 - 3 * t * t + 1) + b[k] * (3 * t * t - 2 * t ** 3) + h * (m(i, k) * (t ** 3 - 2 * t * t + t) + m(i + 1, k) * (t ** 3 - t * t))
    return [y] + [f(k) for k in range(1, 6)]
CHEST_UP, CHEST_BACK = .108, .36 # above its fullest point: how far the chest reaches up, and how much it leans back towards the collar bones
def over(y, a, d=0.0):
    """The skin of the upper body at a height and an angle (0 = front), ribs and chest melted into one surface: also what a garment lies on.
    Above the fullest point the chest runs up to the collar bones in one long slope (v58.3)."""
    q = ring_at(y); c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); r = [q[1] if c > 0 else q[5], q[2]]; R0 = 1 / math.sqrt((c / r[0]) ** 2 + (s / r[1]) ** 2)
    (cx, cy, cz), (rx, ry, rz) = CUP; u = y - cy; t = max(0, min(1, (u + .03) / .09)); K_ = .006 + .013 * t * t * (3 - 2 * t); cx = cx - q[3] - CHEST_BACK * (math.sqrt(max(0, u) ** 2 + .0004) - .02 if u > 0 else 0); h = u / (CHEST_UP if u > 0 else ry)
    def f(R): # below 0: inside
        x, z = R * c, R * s; F = [(R / R0 - 1) * R0] + [(math.sqrt(((x - cx) / rx) ** 2 + h * h + ((z - o * cz) / rz) ** 2) - 1) * rx for o in (-1, 1)]; m = min(F); return m - K_ * math.log(sum(math.exp((m - v) / K_) for v in F))
    lo, hi = R0 * .98, R0 + .12
    if c < -.2: return [q[3] + (R0 + d) * c, y, (R0 + d) * s]
    for _ in range(30): m_ = (lo + hi) / 2; lo, hi = (m_, hi) if f(m_) < 0 else (lo, m_)
    R1 = lo + d; return [q[3] + R1 * c, y, R1 * s]
CUP_D = .0055 # how far a cup of cloth stands off the skin
def torso_skin(n, SK, detail=36, rows=34, **k):
    """The woman's upper body as one part (shape "torso"): it starts a little inside the hips."""
    return part(n, 'torso', SK, rings=[[1.035, .07, .12, 0, 0, .09], [1.062, .0925, .155, 0, 0, .118]] + [r for r in W if r[0] > 1.09], chestAt=list(CUP[0]), chestSize=list(CUP[1]), rise=CHEST_UP, lean=CHEST_BACK, detail=detail, across=rows, glow=.25, **k)
def hip_skin(SK, detail=24): return loft('hipSkin', SK, [r for r in W if r[0] < 1.09] + [[1.09, .094, .148, 0, 0, .11]], detail=detail, glow=.25)

# ------------------------------------------------------------------ moving a hero onto a base body
_pl = lambda K, y: K[0][1] + (y - K[0][0]) if y <= K[0][0] else K[-1][1] + (y - K[-1][0]) if y >= K[-1][0] else next(a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]) for a, b in zip(K, K[1:]) if y <= b[0])
_ell = lambda q, c, s: 1 / math.sqrt((c / (q[1] if c > 0 else q[5])) ** 2 + (s / q[2]) ** 2)
_six = lambda r: [*r, *([0] * (5 - len(r))), r[1]] if len(r) < 6 else list(r)
_sm = lambda t: (lambda q: q * q * (3 - 2 * q))(max(0, min(1, t)))
def _ray_egg(o, c, s, m, r, tilt=0):
    """Where a level ray from o (x, y) in the direction (c, s) leaves an egg; None if it misses."""
    q, w = math.cos(math.radians(tilt)), math.sin(math.radians(tilt)); x0, y0, z0 = o[0] - m[0], o[1] - m[1], -m[2]
    P0 = ((x0 * q + y0 * w) / r[0], (-x0 * w + y0 * q) / r[1], z0 / r[2]); D = (c * q / r[0], -c * w / r[1], s / r[2]); a = sum(v * v for v in D); b = 2 * sum(u * v for u, v in zip(P0, D)); e = sum(v * v for v in P0) - 1; d = b * b - 4 * a * e
    return None if d < 0 else (-b + math.sqrt(d)) / (2 * a)
EYE3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
def _mm(M, r): return [[sum(M[i][k] * r[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
def _carry(parts, move, ring=None, M=EYE3, t=(0, 0, 0), rigid=(), skip=(), turned=False):
    """Move everything in these parts by move(point) -> how far. Whatever is turned or hangs moves as one piece."""
    for p in parts:
        n = p['name']
        if n in skip: continue
        pos = p.get('pos', [0, 0, 0]); w = [t[i] + sum(M[i][j] * pos[j] for j in range(3)) for i in range(3)]; tr = any(p.get('rot', [0])); lone = tr or p.get('anim') == 'sway' or n.startswith(tuple(rigid) or '-')
        back = lambda d, m=M: [sum(m[j][i] * d[j] for j in range(3)) for i in range(3)]
        if lone or p.get('shape') in ('box', 'sphere', 'cylinder', 'cone', 'ico', 'octa', 'torus', 'ellipsoid', 'patch'):
            d = back(move(w)); p['pos'] = [a + b for a, b in zip(pos, d)]; continue
        go = lambda q: [a + b for a, b in zip(q[:3], back(move([w[i] + sum(M[i][j] * q[j] for j in range(3)) for i in range(3)], n)))] + list(q[3:])
        if p.get('shape') == 'loft':
            if ring and all(abs(w[i]) < 1e-6 for i in (0, 2)) and M is EYE3:
                R_ = [_six(r) for r in p['rings']]
                if ring.__name__ == 'body_ring': # (a row between two that are far apart, on the loft's own curve)
                    out = []
                    for i, b in enumerate(R_):
                        out.append(b)
                        if i < len(R_) - 1 and abs(R_[i + 1][0] - b[0]) > .042: a, c, d = R_[max(0, i - 1)], R_[i + 1], R_[min(len(R_) - 1, i + 2)]; out.append([.5 * (b[q] + c[q]) + .0625 * (b[q] + c[q] - a[q] - d[q]) for q in range(6)])
                    R_ = out
                p['rings'] = R_; p['rings'] = [ring([r[0] + w[1], *_six(r)[1:]], n) for r in p['rings']]; p['rings'] = [[r[0] - w[1], *r[1:]] for r in p['rings']]
            else: d = back(move(w)); p['pos'] = [a + b for a, b in zip(pos, d)]; continue
        elif p.get('rows'): p['rows'] = [[go(q) for q in R_] for R_ in p['rows']]
        elif p.get('points'): p['points'] = [go(q) for q in p['points']]
        elif p.get('shape') is None and pos != [0, 0, 0] and not p.get('children'): d = back(move(w)); p['pos'] = [a + b for a, b in zip(pos, d)]
        _carry(p.get('children', []), move, None, M, w, rigid, skip)
def _limb(limb, old, new, fixed):
    """New thickness for an arm or a leg and all that lies on it; its bend (the shifts of the rings) stays. old, new: rings; fixed(y): 0..1, how much of the change is taken there."""
    O, N_ = Rings([_six(r) for r in old]), Rings([_six(r) for r in new])
    def D(y): a, b, k = O.at(y), N_.at(y), fixed(y); return [(b[i] - a[i]) * k for i in (1, 2, 5)], a
    def move(p, n='', e=0):
        (f, s, b), q = D(p[1]); f, s, b = f + e, s + e, b + e; x, z = p[0] - q[3], p[2] - q[4]; l = math.hypot(x, z)
        if l < 1e-4: return [0, 0, 0]
        g = min(1, l / (.6 * _ell(q, x / l, z / l))); return [(f if x > 0 else b) * x / l * g, 0, s * z / l * g]
    def ring(r, n=''): (f, s, b), q = D(r[0]); return [r[0], r[1] + f, r[2] + s, r[3], r[4], r[5] + b]
    limb['rings'] = [ring(_six(r)) for r in limb['rings']]; _carry(limb.get('children', []), lambda p, n='': move(p, n, .0015), lambda r, n='': [r[0], *[v + (.0015 if i in (0, 1, 4) else 0) for i, v in enumerate(ring(r)[1:])]])
def _leg_f(knee, ankle):
    """The base woman's leg for a hero with other knees and ankles (high heels: the lower leg is shorter)."""
    to = [(-.4, -knee), (-.89, -ankle)]; return [[r[0] if r[0] > -.05 else -.05 + (r[0] + .05) * (knee - .05) / .35 if r[0] > -.4 else to[0][1] + (r[0] + .4) * (ankle - knee) / .49, *r[1:]] for r in LW]
HUG = ('cup', 'halter', 'yoke', 'side', 'suit', 'corset', 'panel', 'hem', 'lace', 'pipe', 'wrap', 'seam', 'belly', 'back', 'longCord', 'waist')
# (for the men, body is the outline the clothes were made on; chest and shoulders grow to the base man's)
def rebody(P, SK, sex='f', body=None, cup=None, amount=1.0, drop=(), top=None, head=None, dy=0.0, legs=None, rigid=(), chin=None, plate=None, waist=None, rim=None, side=True, low=1.303, lift=0.0):
    """Put a finished hero on the base body. body, cup, amount: what fuller() was given; drop: old skin parts that go;
    top: the upper edge of the cups as (angle, height) where no cord marks it; legs: (knee, ankle) below the hip."""
    by = {p['name']: p for p in P}; H = by['head']; hy = H['pos'][1]; woman = sex == 'f'; base = Rings([[r[0] + dy, *r[1:]] for r in (W if woman else T)])
    ay = by['armR']['pos'][1]; AY, AZ, HY = (1.448, .15, 1.65) if woman else (1.45, .166, 1.65); AY += dy; HY = head or HY + dy
    if woman:
        rows = [_six(r) for r in body]; F = lambda y: _lerp(FULL_F, y); K = lambda y: _lerp(FULL_B, y); m = amount; c0, r0 = cup
        old = Rings([[.93, .046, .055, 0, 0, .07], [.968, .086, .127, 0, 0, .113], [1.02, .1045, .166, 0, 0, .134], [1.075, .1045, .16, 0, 0, .127]] + [[r[0], r[1] + F(r[0]), r[2], r[3], r[4], r[5] + K(r[0])] for r in rows if r[0] < 1.5] + [[1.51, .0385, .048, -.006, 0, .041], [1.545, .0325, .0345, -.004, 0, .0325], [1.64, .034, .035, .004, 0, .034]])
        c1 = [c0[0] + .017 * m, c0[1] + .005 * m, c0[2] + .003 * m]; r1 = [r0[0] + .0125 * m, r0[1] + .011 * m, r0[2] + .0055 * m]; ct, rt = [c0[0] - .013 + .006 * m, c0[1] + .044, c0[2] + .001], [.039 + .005 * m, .068, .05 + .003 * m]
        up = [(1.1, 1.1), (1.39, 1.386), (ay, AY), (1.5, 1.494), (1.545, 1.518), (hy, HY)]
    else:
        old = Rings([_six(r) for r in body] + ([[body[-1][0] + .04, .031, .034, -.004, 0, .031], [body[-1][0] + .13, .032, .033, .004, 0, .032]])); up = [(1.385 + dy, 1.388 + dy), (ay, AY), (body[-1][0], body[-1][0] - .004), (hy, HY)]
    def surface(y, c, s):
        """The old outline there, and whether it is a cup of cloth."""
        q = old.at(y); R0 = _ell(q, c, s); cloth = False
        if woman and c > -.2:
            z = 1 if s >= 0 else -1
            for m_, r_, tilt, cl in ((c1, r1, 0, True), (ct, rt, 34, False)):
                v = _ray_egg((q[3], y), c, s * z, m_, r_, tilt)
                if v and v > R0: R0, cloth = v, cl
        return q, R0, cloth
    def goal(y, c, s):
        if woman: p = over(y - dy, math.degrees(math.atan2(s, c))); return p[0], p[2]
        q = base.at(y); R_ = _ell(q, c, s); return q[3] + R_ * c, q[4] + R_ * s
    def move(p, name='', d=0.0):
        x, y, z = p; Y_ = _pl(up, y); y_ = max(y, .945 + dy); q, R0, cloth = None, 0, False
        o = old.at(y_); l = math.hypot(x - o[3], z)
        if l < .004: b = base.at(max(Y_, .945 + dy)); return [b[3] - o[3], Y_ - y, 0]
        c, s = (x - o[3]) / l, z / l; q, R0, cloth = surface(y_, c, s); gx, gz = goal(max(Y_, .945 + dy), c, s); g = min(1, l / (.6 * R0)); e = d + (CUP_D if cloth else 0)
        ox, oz = q[3] + R0 * c, R0 * s; b = base.at(max(Y_, .945 + dy)); sx = b[3] - o[3]
        if lift: e += lift if l > .75 * R0 else 0 # (v60: thick clothes: what is sewn on them comes out with them)
        elif l > .75 * R0 and name.startswith(HUG): e += max(.0025 + (CUP_D if cloth else 0), min(.0125, l - R0 + e)) - (l - R0 + e) # (cords and cloth that lie on the body: neither in it nor in the air)
        k = _sm((y - .975 - dy) / .08) if woman else 1; return [((gx + e * c - ox) * g + sx * (1 - g)) * k, Y_ - y if y > 1.1 else 0, (gz + e * s - oz) * g * k]
    def body_ring(r, name=''):
        y = r[0]; Y_ = _pl(up, y) if y > 1.1 or not woman else y; a, b = old.at(max(y, .92 + dy)), base.at(max(Y_, .9 + dy)); k = _sm((y - .975) / .08) if woman else 1; b = [b[0]] + [u + (v - u) * k for u, v in zip(a[1:], b[1:])]; q = [Y_, max(.004, r[1] + b[1] - a[1]), max(.004, r[2] + b[2] - a[2]), r[3] + b[3] - a[3], r[4], max(.004, r[5] + b[5] - a[5])]
        e = .0035 if Y_ < 1.47 + dy or Y_ > 1.54 + dy else .011 if Y_ < 1.515 + dy else .006
        if woman and name == 'hips': return [q[0], q[1] - .003, q[2] - .003, *q[3:5], q[5] - .003]
        if not woman and name in ('bodySkin', 'neck', 'chestSkin'): return q
        if not woman and Y_ > .97 + dy: # layer over layer, in the order they were
            x, f = q[3] - b[3], lambda v: max(.002, (v if v > 0 else v * .4) + .0075 + e - .0035)
            q[1], q[2], q[5] = b[1] - x + f(q[1] + x - b[1]), b[2] + f(q[2] - b[2]), b[5] + x + f(q[5] - x - b[5]); return q
        if Y_ > 1.03 + dy: x = q[3] - b[3]; q[1], q[2], q[5] = max(q[1], b[1] - x + e), max(q[2], b[2] + e), max(q[5], b[5] + x + e) # (it stays outside the skin)
        return q
    drop = set(drop) | {'bodySkin', 'neck', 'chestTopL', 'chestTopR', 'cupL', 'cupR', 'cupPlateL', 'cupPlateR'} if woman else set(drop)
    hair = [p['name'] for p in P if p['name'].startswith(('hair', 'strand', 'pigtail', 'ponytail'))]; limbs = ['armL', 'armR', 'legL', 'legR', 'head']
    out = [p for p in P if p['name'] not in drop]; _carry(out, move, body_ring, rigid=rigid, skip=(*hair, *limbs))
    hd = [-.013 - H['pos'][0], HY - hy, 0]
    for p in out:
        if p['name'] in hair or p is H: p['pos'] = [a + b for a, b in zip(p.get('pos', [0, 0, 0]), hd)]
    if chin is not None: H['rot'] = [0, 0, chin]
    for o, s in ((-1, 'L'), (1, 'R')):
        a = by['arm' + s]; a['pos'] = [a['pos'][0] - .01, AY, o * max(AZ, abs(a['pos'][2]))]
        fo, fn = (F_ARM + F_FORE[1:], AW + FW[1:]) if woman else (M_ARM + M_FORE[1:], A + globals()['F'][1:])
        _limb(a, sided(fo, o), sided(fn, o), lambda y: 1 - _sm((-.42 - y) / .06))
        if legs and not woman: # trousers: as wide as they were, or as the base man's leg needs
            g = by['leg' + s]; k, an = legs; O = Rings([_six(q) for q in g['rings']]); B_ = Rings([[r[0] if r[0] > -.05 else -.05 + (r[0] + .05) * (k - .05) / .36 if r[0] > -.41 else -k + (r[0] + .41) * (an - k) / .458, *r[1:]] for r in globals()['L']])
            _limb(g, O.rows, [[y, *[max(q[i], b[i] + .005) for i in (1, 2)], q[3], q[4], max(q[5], b[5] + .005)] for y in [q[0] for q in O.rows] for q, b in [(O.at(y), B_.at(y))]], lambda y: 1 - _sm((-y - (an - .2)) / .15))
        if legs and woman:
            g = by['leg' + s]; k, an = legs; _limb(g, [_six(r) for r in g['rings']], [_six(r) for r in sided(_leg_f(k, an), o)], lambda y: _sm((-y - .02) / .11) * (1 - _sm((-y - (an - .16)) / .13)))
    if woman:
        skin_, cups = [torso_skin('bodySkin', SK)], []
        for o, s in ((-1, 'L'), (1, 'R')):
            e = by.get('cup' + s)
            if not e: continue
            if top: E = list(top)
            else:
                r = by.get('cupTop' + s) or by['cupRim' + s]; E = sorted((math.degrees(math.atan2(abs(q[2]), q[0] + .004)), q[1]) for q in r['points'])
            E = [(0, E[0][1] - .008)] + E + ([(E[-1][0] + 9, min(E[-1][1] - .012, 1.41)), (max(E[-1][0] + 26, 112), 1.365)] if side else [])
            lo_ = lambda a, z=E[-1][0] - 34: low + ((1.331 - low) * _sm((a - z) / 16) if side else 0)
            N_ = 15; a0, a1 = E[0][0], E[-1][0]
            def sheet_(n, c, lo, hi, d, facet, a0=a0, a1=a1, m=7):
                rows = []
                for i in range(m):
                    row = []
                    for j in range(N_):
                        a = a0 + (a1 - a0) * j / (N_ - 1); y0, y1 = lo(a), hi(a); y = y0 + (y1 - y0) * i / (m - 1); row.append(over(y, o * a, d * .9 if not i and y < 1.335 else d if j < N_ - 2 else d * .7 if j < N_ - 1 else .0005))
                    rows.append(row)
                return sheet(n, c, rows, **({'facet': True} if facet else {}))
            _cl = lambda K, a: _pl(K, max(K[0][0], min(K[-1][0], a))); hi = lambda a: _cl(E, a)
            if plate: # the lower part in one colour, the upper in another
                L_ = sorted((math.degrees(math.atan2(abs(q[2]), q[0] + .004)), q[1]) for q in by['cupLine' + s]['points']); mid = lambda a: min(_cl(L_, a), hi(a) - .004)
                cups += [sheet_('cup' + s, e['color'], lo_, mid, CUP_D, True), sheet_('cupPlate' + s, plate, mid, hi, CUP_D + .001, True, m=3)]
            else: cups.append(sheet_('cup' + s, e['color'], lo_, hi, CUP_D, e.get('facet', False)))
        if rim: # the cord on a cup ends where another seam goes on
            for s in 'LR': q = by['cupTop' + s]; q['points'] = [v for v in q['points'] if math.degrees(math.atan2(abs(v[2]), v[0])) < rim]
        if waist: skin_.append(loft('waistTop', waist[0], [[y, b[1] + .003, b[2] + .003, b[3], 0, b[5] + .003] for y in (waist[1], (waist[1] + waist[2]) / 2, waist[2]) for b in [BW.at(y)]], detail=20)) # (no skin between belt and shorts)
        out = skin_ + out[:] + cups
    return [p for p in out if p['name'] in ('legL', 'legR')] + [p for p in out if p['name'] not in ('legL', 'legR')]
