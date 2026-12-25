"""v34: paints the heroes' faces: art/faces/<hero>.svg, two halves side by side (eyes open | eyes closed), wrapped on the shared head
(shape "head" in js/gl/geometry.js). Everything is given in millimetres as seen from the front: x to the viewer's right, y up, 0 = the middle
of the face near the eyes. Run: python3 tools/paint_faces.py   (it replaces edits made to the pictures by hand)."""
import math, os
HEAD = [[-0.0985, 0.0745, 0.05, 0.06, 0.004], [-0.0948, 0.081, 0.03, 0.053, 0.0165], [-0.088, 0.086, 0.004, 0.042, 0.0335], [-0.0785, 0.09, -0.026, 0.031, 0.051], [-0.0685, 0.0925, -0.05, 0.022, 0.065], [-0.056, 0.095, -0.074, 0.014, 0.0765], [-0.041, 0.0975, -0.093, 0.008, 0.0855], [-0.023, 0.0995, -0.107, 0.004, 0.0925], [-0.005, 0.1015, -0.119, 0.001, 0.0968], [0.015, 0.104, -0.126, 0, 0.0995], [0.04, 0.1085, -0.13, 0, 0.1005], [0.07, 0.1105, -0.13, -0.002, 0.1], [0.1, 0.104, -0.125, -0.005, 0.095], [0.128, 0.086, -0.107, -0.009, 0.08], [0.15, 0.054, -0.073, -0.012, 0.052], [0.164, 0.006, -0.03, -0.014, 0.006]]
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', 'faces')
def surface(z, y, chin):
    """How far forward the head is at a spot seen from the front (metres)."""
    y0 = .01 + (y - .01) * .1085 / (.01 - chin) if y < .01 else y; y0 = max(HEAD[0][0], min(HEAD[-1][0], y0))
    for a, b in zip(HEAD, HEAD[1:]):
        if a[0] <= y0 <= b[0]: t = (y0 - a[0]) / (b[0] - a[0]); _, xf, _, xm, w = [p + (q - p) * t for p, q in zip(a, b)]; break
    s = min(.985, abs(z) / w) ** (2.25 / 2); return xm + (xf - xm) * math.sqrt(1 - s * s) ** (2 / 2.25)
class Face:
    def __init__(s, chin): s.chin = chin / 1000; s.out = []; s.defs = []; s.shift = 0
    def at(s, x, y):
        """Millimetres on the face to dots of the picture."""
        z, h = x / 1000, y / 1000; a = math.atan2(z, surface(z, h, s.chin) + .06) / 2.5 + .5; return [a * 512 + s.shift, (1 - (h + .135) / .24) * 512]
    def path(s, pts, close=True):
        """A smooth line through points; a third value 1 makes a point a sharp corner."""
        Q = [[*s.at(p[0], p[1]), len(p) > 2 and p[2]] for p in pts]; n = len(Q); d = f'M{Q[0][0]:.1f} {Q[0][1]:.1f}'
        for i in range(n if close else n - 1):
            a, b = Q[i], Q[(i + 1) % n]; p = Q[i - 1] if (close or i) else a; q = Q[(i + 2) % n] if (close or i + 2 < n) else b
            u = [a[k] + (0 if a[2] else (b[k] - p[k]) / 6) for k in (0, 1)]; v = [b[k] - (0 if b[2] else (q[k] - a[k]) / 6) for k in (0, 1)]; d += f'C{u[0]:.1f} {u[1]:.1f} {v[0]:.1f} {v[1]:.1f} {b[0]:.1f} {b[1]:.1f}'
        return d + ('Z' if close else '')
    def fill(s, name, pts, c, o=1, clip=None): s.out.append(f'<path id="{name}" d="{s.path(pts)}" fill="{c}"' + (f' opacity="{o}"' if o < 1 else '') + (f' clip-path="url(#{clip})"' if clip else '') + '/>')
    def line(s, name, pts, c, w, o=1, clip=None):
        """A brush stroke that is thin at both ends: points [x, y], w = its width in the middle (or a list, one width per point)."""
        n = len(pts); W = w if isinstance(w, list) else [w * math.sin(math.pi * min(.96, max(.04, i / (n - 1)))) ** .6 for i in range(n)]; A, B = [], []
        for i, p in enumerate(pts):
            a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]; dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1; A.append([p[0] - dy / l * W[i] / 2, p[1] + dx / l * W[i] / 2]); B.append([p[0] + dy / l * W[i] / 2, p[1] - dx / l * W[i] / 2])
        A[-1] += [1]; B[0] += [1]; s.fill(name, A + B[::-1], c, o, clip)
    def blob(s, name, x, y, rx, ry, c, o=1, soft=True, clip=None):
        P = s.at(x, y); Q = s.at(x + rx, y); R = s.at(x, y + ry); a, b = abs(Q[0] - P[0]), abs(R[1] - P[1]); f = c
        if soft: s.defs.append(f'<radialGradient id="g{name}"><stop offset="0" stop-color="{c}"/><stop offset=".45" stop-color="{c}" stop-opacity=".62"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>'); f = f'url(#g{name})'
        s.out.append(f'<ellipse id="{name}" cx="{P[0]:.1f}" cy="{P[1]:.1f}" rx="{a:.1f}" ry="{b:.1f}" fill="{f}"' + (f' opacity="{o}"' if o < 1 else '') + (f' clip-path="url(#{clip})"' if clip else '') + '/>')
    def shade(s, name, y0, y1, stops):
        a, b = s.at(0, y0)[1], s.at(0, y1)[1]; s.defs.append(f'<linearGradient id="{name}" gradientUnits="userSpaceOnUse" x1="0" y1="{a:.1f}" x2="0" y2="{b:.1f}">' + ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>'); return f'url(#{name})'
def mix(a, b, t): return '#' + ''.join(f'{round(int(a[i:i + 2], 16) * (1 - t) + int(b[i:i + 2], 16) * t):02x}' for i in (1, 3, 5))

def paint(name, skin, iris, lash='#241a1c', brow='#4d3a37', dy=0, tall=1.0, wide=1.0, iw=18.5, chin=-98.5, mouth=-65, nose=-34, brows='soft', browdy=0, blush=.42, warm='#e79a86', glint=1.0, shadow=None, old=False, hair=.5, wing=False):
    """dy: how much lower the eyes are than the Warrior's; tall, wide, iw: size of the eyes and of the iris; iris: (dark, middle, light)."""
    F = Face(chin); shadow = shadow or mix(skin, '#b9705c', .45); red = mix(skin, '#a34a3e', .62); dark, mid, light = iris
    for k, part in enumerate(('open', 'closed')):
        F.shift = 512 * k; q = part[0]; F.out.append(f'<g id="{part}"><rect x="{F.shift}" width="512" height="512" fill="{skin}"/>')
        # soft light and shade of the skin: under the fringe, at the temples, cheeks, chin
        F.blob('topShade' + q, 0, 104, 130, 62, shadow, hair)
        for o, s in ((-1, 'L'), (1, 'R')):
            F.blob(f'temple{q}{s}', o * 101, 12, 30, 78, shadow, .42); F.blob(f'socket{q}{s}', o * 50, 34 + dy, 40, 20, mix(skin, warm, .5), .34)
            if blush: F.blob(f'blush{q}{s}', o * 74, -38 + dy * .8, 38, 25, warm, blush)
        F.blob('chinShade' + q, 0, chin - 3, 66, 15, shadow, .32); F.blob('noseShade' + q, 1.2, nose - 5.5, 6.5, 4, shadow, .5); F.blob('noseLight' + q, -1.2, nose + 5, 3, 4.6, '#ffffff', .5)
        if not old:
            F.line('mouth' + q, [[-13, mouth - .1], [-6, mouth + .2], [0, mouth], [6, mouth + .2], [12.5, mouth - .1]], mix(skin, '#a34a3e', .5), [1.3, 1.9, 1.8, 1.9, 1.1]); F.blob('lip' + q, 0, mouth - 7, 9, 3.2, shadow, .28)
        else:
            for o in (-1, 1): F.line(f'cheekLine{q}{o}', [[o * 20, -44], [o * 27, -52], [o * 31, -62]], shadow, 1.6, .7); F.line(f'eyeFold{q}{o}', [[o * 40, -37], [o * 54, -42], [o * 68, -39]], shadow, 1.5, .7)
        for o, s in ((-1, 'L'), (1, 'R')):
            n = q + s; T = lambda P: [[o * (54.5 + (p[0] - 54.5) * wide), 6 + (p[1] - 6) * tall + dy, *p[2:]] for p in P]  # the Warrior's eye, moved and stretched
            # brows
            if brows == 'soft': F.line('brow' + n, [[o * a, b + browdy] for a, b in ((25, 46.5), (33, 50.8), (43, 54), (55, 55.2), (67, 53.6), (79, 49))], brow, [1.2, 4.2, 5.3, 4.9, 3.3, .6], .92)
            elif brows == 'gentle': F.line('brow' + n, [[o * a, b + browdy] for a, b in ((27, 54.5), (36, 56.5), (47, 57), (58, 55.3), (69, 51), (79, 44.5))], brow, [.8, 2.9, 3.7, 3.4, 2.3, .5], .9)  # v50: the inner ends lifted: a kind look, also from above
            elif brows == 'firm': F.line('brow' + n, [[o * a, b + browdy] for a, b in ((24, 45), (32, 50), (45, 55), (58, 59), (70, 61.5), (80, 61))], brow, [2.4, 4.6, 5.0, 4.4, 3.0, .6], .95)
            elif brows == 'thin': F.line('brow' + n, [[o * a, b + browdy] for a, b in ((30, 50), (40, 53), (52, 56), (64, 58), (74, 57))], brow, [1.0, 2.3, 2.6, 2.0, .5], .95)
            else: # bushy
                B = [[15, 14, 1], [22, 27], [34, 32], [50, 36.5], [64, 35], [80, 29, 1], [70, 24.5], [56, 23], [40, 19], [27, 16]]
                F.fill('browRim' + n, [[o * (47 + (a - 47) * 1.035), 25 + (b - 25) * 1.16, *c] for a, b, *c in B], mix(brow, '#4c4654', .62)); F.fill('brow' + n, [[o * a, b, *c] for a, b, *c in B], brow); F.line('browHair' + n, [[o * 22, 21], [o * 38, 26], [o * 56, 29.5], [o * 72, 28]], mix(brow, '#ffffff', .4), 2.4, .8)
            if part == 'closed':
                F.line('shut' + n, T([[31, -3], [40, -9], [52, -12.5], [66, -12], [80, -6], [95, 4]]), lash, [1.0, 3.2, 4.4, 4.9, 4.2, .5]); F.line('shutFlick' + n, T([[78, -7], [86, -8.5], [92, -13]]), lash, [2.6, 1.8, .4]); F.line('fold' + n, T([[35, 9], [48, 5], [62, 5], [76, 10]]), red, 1.3, .5); continue
            # white of the eye, iris, pupil
            white = T([[31.5, 14], [33, 2], [37, -9], [44, -18.5], [53, -22], [64, -21.5], [74, -16.5], [83, -8], [87, 2], [86, 13], [76, 24], [56, 28], [38, 24]])
            F.defs.append(f'<clipPath id="eye{n}"><path d="{F.path(white)}"/></clipPath>'); F.fill('white' + n, white, F.shade('wh' + n, 24 * tall + dy, -20 * tall + dy, ((0, '#b9adb4'), (.42, '#eee6e6'), (1, '#fffaf6'))))
            c = 54.5; I = lambda w, lo: [[o * (c + (a * w)), 6 + (b - 6) * tall + dy] for a, b in ((-.8, 26), (-1, 13), (-1, 0), (-.86, lo + 10), (-.6, lo + 3), (-.36, lo), (.36, lo), (.6, lo + 3), (.86, lo + 10), (1, 0), (1, 13), (.8, 26))]
            Y = lambda v: 6 + (v - 6) * tall + dy
            F.fill('irisRim' + n, I(iw, -21.6), mix(dark, '#000000', .15), 1, 'eye' + n); F.fill('iris' + n, I(iw - 1.7, -19.8), F.shade('ir' + n, Y(20), Y(-20), ((0, dark), (.56, dark), (.7, mix(dark, mid, .8)), (.82, mix(mid, light, .55)), (1, light))), 1, 'eye' + n)
            lower = [[o * (c + a * (iw - 2.4)), Y(b)] for a, b in ((-.97, -6), (-.66, -3), (-.44, -5.5), (-.22, -9.4), (0, -10.4), (.22, -9.4), (.44, -5.5), (.66, -3), (.97, -6), (.84, -11), (.55, -17), (.3, -18.8), (-.3, -18.8), (-.55, -17), (-.84, -11))]
            F.fill('irisLight' + n, lower, F.shade('il' + n, Y(0), Y(-19), ((0, mix(mid, light, .35)), (.4, light), (1, mix(light, '#ffffff', .16)))), .92, 'eye' + n); F.blob('pupil' + n, o * c, Y(-.5), 8.0, 9.4 * tall, mix(dark, '#000000', .16), 1, False, 'eye' + n)
            if glint: F.blob('glint' + n, o * c - 11.5, Y(12), 5.4, 3.3, '#ffffff', glint, False); F.blob('glintB' + n, o * c + 9.5, Y(12.5), 2.9, 2.5, '#ffffff', .72 * glint, False); F.blob('glintC' + n, o * c + 11, Y(-8.5), 2.6, 1.6, '#ffffff', .4 * glint, False)
            # the lashes: one heavy wedge over the eye, pointed outwards, with a spike below
            if wing: F.fill('lash' + n, T([[32.5, 5.5, 1], [35, 14], [41.5, 22.5], [51.5, 27.6], [63, 28.6], [74, 26.6], [83, 22], [90, 18.8], [99, 18.6, 1], [93.5, 11], [88.5, 3.5], [84.5, -4.5, 1], [85, 5], [82.5, 12.5], [75.5, 18], [65.5, 21], [54.5, 20.8], [44.5, 16.6], [37.5, 11]]), lash)  # v50: a fine line at the nose, a soft wing outside
            else: F.fill('lash' + n, T([[29.5, 5, 1], [30.5, 14], [34.5, 22], [42, 29], [52, 32.5], [64, 33], [75, 30.5], [80.5, 28.4], [87, 28.8, 1], [87.5, 23], [97.5, 10.5, 1], [89, 0], [79.5, -11.5, 1], [82.5, -3], [84, 6], [82, 13.5], [75.5, 19.5, 1], [66, 22.6], [55, 23.2], [45, 21.4], [37.5, 16.5], [33, 9.5]]), lash)
            F.line('lashSoft' + n, T([[40, 24.5], [52, 28], [66, 28]]), mix(lash, light, .3), 2.2, .55); F.line('crease' + n, T([[27.5, 21], [31, 28.5], [38, 34.5], [48, 38], [57, 38.8]]), red, [.4, 1.6, 2.0, 1.5, .3], .72); F.line('under' + n, T([[44, -22.6], [55, -24.6], [68, -22.8]]), red, 1.1, .4)
        F.out.append('</g>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 512" width="1024" height="512">\n<!-- {name}: left half = eyes open, right half = eyes closed. Made by tools/paint_faces.py -->\n<defs>' + '\n'.join(F.defs) + '</defs>\n' + '\n'.join(F.out) + '\n</svg>\n'
    os.makedirs(ART, exist_ok=True); open(os.path.join(ART, name + '.svg'), 'w').write(svg)

FACES = {
    'warrior': dict(skin='#fadbca', iris=('#2a2327', '#4c3f47', '#a8959f'), brow='#4f3c3a'),
    'summoner': dict(skin='#fadbca', iris=('#3a1020', '#8c2145', '#f2687c'), lash='#260f16', brow='#7c343a', dy=-7.5, browdy=-7.5, mouth=-74, nose=-40, chin=-108),
    'ranger': dict(skin='#fadbca', iris=('#2d2930', '#6b6067', '#cbbfbb'), lash='#231d22', brow='#857a80', dy=-4.5, browdy=-5, mouth=-67.5, nose=-36, chin=-102),
    'beastmaster': dict(skin='#f6cdb4', iris=('#2c1a19', '#6c3c32', '#cf8a6b'), lash='#22171a', brow='#553c35', dy=-5, browdy=-4, mouth=-70.5, nose=-37, chin=-104),
    'bard': dict(skin='#fbdcc8', iris=('#301d1a', '#6c3a2c', '#d28d6d'), lash='#231819', brow='#4b352e', brows='firm', dy=-14.5, browdy=-14, mouth=-80, nose=-46, chin=-115, blush=.26),
    'mage': dict(skin='#f3d5c2', iris=('#38384c', '#77789a', '#bdb6cd'), lash='#26232b', brow='#cbc6d0', brows='bushy', dy=-19, tall=.7, wide=.93, iw=16, mouth=-80, nose=-52, chin=-108, blush=.12, old=True, glint=.9),
    'harlequin': dict(skin='#fbdccd', iris=('#3c1023', '#80203f', '#f0607c'), lash='#25100f', brow='#a94c60', dy=-10.5, browdy=-9.5, mouth=-76, nose=-44, chin=-109, blush=.55, warm='#ee8f86', hair=.42),
    # v37: the Engineer and the three mercenaries
    'engineer': dict(skin='#fbdcc8', iris=('#2e1d1a', '#6a4034', '#b98a72'), lash='#231819', brow='#4a332c', brows='firm', dy=-7, browdy=-13, tall=1.08, wide=1.06, iw=19.5, mouth=-72, nose=-40, chin=-106, blush=.26, hair=.36),
    'monk': dict(skin='#fadac6', iris=('#231a1c', '#56403f', '#a88c86'), lash='#1f1719', brow='#3b2e30', brows='firm', dy=-7, browdy=-11.5, tall=.9, wide=1.02, iw=18, mouth=-75, nose=-42, chin=-112, blush=.08, hair=.36),  # v58
    'merc_bard': dict(skin='#fbdcc8', iris=('#2a2120', '#574a47', '#a59389'), lash='#231819', brow='#4b352e', brows='soft', dy=-8, browdy=-13, tall=1.06, wide=1.05, iw=19.5, hair=.36, mouth=-73, nose=-39, chin=-107, blush=.26),
    'merc_archer': dict(skin='#fbdcc8', iris=('#301c18', '#70422f', '#c98a68'), lash='#231819', brow='#45302a', brows='firm', dy=-10, browdy=-15, tall=1.05, wide=1.05, iw=19.5, mouth=-75, nose=-42, chin=-109, blush=.24),
    'nun': dict(skin='#fde1d3', iris=('#2d2836', '#625874', '#b3a7c8'), lash='#241b20', brow='#b08f5c', brows='thin', dy=-11, browdy=-10, mouth=-76.5, nose=-45, chin=-109, blush=.62, warm='#f0a094', hair=.28),  # v49, v51
    'merc_battlewitch': dict(skin='#fbdccb', iris=('#2b2433', '#5d5270', '#b4a6c6'), lash='#231c26', brow='#8d8292', brows='thin', dy=-8, browdy=-9),
    'merc_cleric': dict(skin='#fbdcca', iris=('#2f1d1b', '#6d4238', '#c39480'), lash='#241719', brow='#55392f', brows='thin', dy=-11, browdy=-10, mouth=-77, nose=-45, chin=-109, blush=.5),
}
if __name__ == '__main__':
    for n, o in FACES.items(): paint(n, **o)
