"""v57: drawing with facets, for the Cold Steel icons (tools/gen_icons_steel.py). A picture is a list of (contours, colour) in a 64 x 64 square:
straight edges, sharp ends, no outlines. The same list becomes an SVG file or a glyph of the emblem font."""
import math
def pts(s): v = [float(q) for q in s.split()] if isinstance(s, str) else s; return [(v[i], v[i + 1]) for i in range(0, len(v), 2)] if v and not isinstance(v[0], tuple) else list(v)
def P(s, c): return [([pts(s)], c)]                                                                  # a facet
def H(s, a, b): q = pts(s); return [([q], a), ([[(64 - x, y) for x, y in q][::-1]], b)]              # its left half in the light, the right one in the shade
def M(s, c): return H(s, c, c)
def N(x1, y1, x2, y2, w, c, at=.3):                                                                 # a needle, widest at `at`
    dx, dy = x2 - x1, y2 - y1; l = math.hypot(dx, dy) or 1; nx, ny = -dy / l * w / 2, dx / l * w / 2; mx, my = x1 + dx * at, y1 + dy * at
    return [([[(x1, y1), (mx + nx, my + ny), (x2, y2), (mx - nx, my - ny)]], c)]
def O(x, y, r, c, n=20, a=0, ry=None): return [([[(x + r * math.cos(a + i * 2 * math.pi / n), y + (ry or r) * math.sin(a + i * 2 * math.pi / n)) for i in range(n)]], c)]
def R(x, y, r, w, c, n=28, ry=None):                                                                # a ring
    e = (ry or r) / r; f = lambda q: [(x + q * math.cos(i * 2 * math.pi / n), y + q * e * math.sin(i * 2 * math.pi / n)) for i in range(n)]; return [([f(r), f(r - w)[::-1]], c)]
def A(x, y, r, w, a0, a1, c, n=16, at=.5, ry=None):                                                 # a crescent: thick in the middle, sharp at both ends
    out, inn, e = [], [], (ry or r) / r
    for i in range(n + 1):
        t = i / n; k = math.sin(math.pi * t ** (math.log(.5) / math.log(at))); q = math.radians(a0 + (a1 - a0) * t); C, S = math.cos(q), math.sin(q); out.append((x + (r + w * k / 2) * C, y + (r + w * k / 2) * S * e)); inn.append((x + (r - w * k / 2) * C, y + (r - w * k / 2) * S * e))
    return [([out + inn[1:-1][::-1]], c)]
def Z(s, w, c, close=False):                                                                         # a line of even width with sharp corners
    q = pts(s); n = len(q); a, b = [], []
    for i in range(n):
        p0 = q[i - 1] if i or close else None; p1 = q[(i + 1) % n] if i < n - 1 or close else None; d = []
        for u, v in ((p0, q[i]), (q[i], p1)):
            if u and v: l = math.hypot(v[0] - u[0], v[1] - u[1]) or 1; d.append((-(v[1] - u[1]) / l, (v[0] - u[0]) / l))
        if len(d) == 1: m = d[0]; k = 1
        else: m = (d[0][0] + d[1][0], d[0][1] + d[1][1]); l = math.hypot(*m) or 1; m = (m[0] / l, m[1] / l); k = min(2.6, 1 / max(.2, m[0] * d[0][0] + m[1] * d[0][1]))
        a.append((q[i][0] + m[0] * w / 2 * k, q[i][1] + m[1] * w / 2 * k)); b.append((q[i][0] - m[0] * w / 2 * k, q[i][1] - m[1] * w / 2 * k))
    return [([a, b[::-1]], c)] if close else [([a + b[::-1]], c)]
def star(x, y, r, q, n, a, b=None, t=-90):                                                           # points, each with a light and a dark side
    o = []
    for i in range(n):
        g = math.radians(t + i * 360 / n); h = math.pi / n; T = (x + r * math.cos(g), y + r * math.sin(g))
        for s, c in ((-1, a), (1, b or a)): o.append(([[(x, y), T, (x + q * math.cos(g + s * h), y + q * math.sin(g + s * h))]], c))
    return o
def G(s, dx=0, dy=0, k=1, r=0, flip=False):
    c, z = math.cos(math.radians(r)) * k, math.sin(math.radians(r)) * k
    def f(p): x, y = (32 - p[0] if flip else p[0] - 32), p[1] - 32; return (32 + dx + c * x - z * y, 32 + dy + z * x + c * y)
    return [([[f(p) for p in q] for q in qs], col) for qs, col in s]
def tint(s, m): return [(q, m.get(c, c)) for q, c in s]
num = lambda v: ('%.1f' % v).rstrip('0').rstrip('.').replace('-0', '0' if abs(v) < .05 else '-0').replace('0.', '.', 1) if abs(v) < 1 else ('%.1f' % v).rstrip('0').rstrip('.')
def d_of(qs):
    return ''.join('M' + ' '.join(f'{num(x)} {num(y)}' for x, y in q) + 'Z' for q in qs)
def svg(s, head='', tail=''):
    out, last = [], None
    for qs, c in s:  # neighbours of one colour share a path
        if c == last: out[-1][0] += d_of(qs)
        else: out.append([d_of(qs), c]); last = c
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><!-- steel -->{head}' + ''.join(f'<path d="{d}" fill="{c}"/>' for d, c in out) + tail + '</svg>\n'
