"""Writes the models of the one-handed hammers and the morning star (v37):   python3 tools/gen_hammers.py
It replaces edits made to these files in the Model editor. Metres; the origin is the grip, the head lies along +Y, the striking faces point to +X and -X."""
from anime_kit import *
IRON, IRON2, IRON3, BRASS, BRASS2 = '#7f858f', '#a4aab4', '#565b65', '#c39a4c', '#8f6d33'
WOOD, WOOD2, HIDE, HIDE2 = '#7a5233', '#94683f', '#3c2a24', '#54392e'
def bx(n, c, p, s, **k): return part(n, 'box', c, p, size=list(s), **k)
def put(id, note, parts, **k): save({'id': id, 'note': note, 'merge': True, 'parts': parts, **k})
def block(n, c, x0, x1, y, h, w, bev, **k):
    """A bevelled block along X (a loft lying down): ends smaller than the middle."""
    r = lambda x, f: [x, h / 2 * f, w / 2 * f]
    return loft(n, c, [r(x0, 1 - bev), r(x0 + (x1 - x0) * .12, 1), r(x1 - (x1 - x0) * .12, 1), r(x1, 1 - bev)], (0, y, 0), 8, facet=True, rot=[0, 0, -90], **k)
def haft(lo, hi, wood=WOOD, wood2=WOOD2):
    o = [loft('haft', wood, [[lo, .02, .024], [lo + .05, .024, .029], [-.02, .021, .026], [.14, .0205, .025], [hi, .023, .028]], detail=8, facet=True), loft('pommel', BRASS2, [[lo - .035, .012, .014], [lo - .02, .028, .032], [lo + .004, .027, .031]], detail=8, facet=True)]
    o += [loft(f'wrap{k}', (HIDE, HIDE2)[k % 2], [[-.0125, .025, .029], [0, .029, .033], [.0125, .025, .029]], (0, -.09 + .025 * k, 0), 8, rot=[(6, -5)[k % 2], 0, (-6, 6)[k % 2]]) for k in range(7)]
    return o + [loft('ringA', BRASS, [[.09, .026, .031], [.112, .026, .031]], detail=8, facet=True), lock('inlay', wood2, [[.021, .13, 0, .012, .004], [.022, .24, 0, .012, .004], [.024, hi - .06, 0, .006, .004]], side=[0, 0, 1], detail=4)]
# the smith's hammer: a square iron head with brass collars, a wedge at the back, a cog on its side
Y = .44
P = haft(-.17, .5) + [loft('neck', IRON3, [[Y - .085, .032, .038], [Y - .055, .046, .05], [Y + .055, .046, .05], [Y + .075, .036, .042]], detail=8, facet=True), bx('eye', IRON3, (0, Y, 0), (.1, .1, .094))]
P += [bx('headA', IRON, (.082, Y, 0), (.075, .108, .1)), bx('collarA', BRASS, (.115, Y, 0), (.02, .124, .116)), bx('faceA', IRON2, (.148, Y, 0), (.05, .134, .126)), bx('faceEdge', '#c9ced6', (.176, Y, 0), (.012, .112, .104)),
      bx('headB', IRON, (-.075, Y, 0), (.06, .1, .094)), bx('collarB', BRASS, (-.1, Y, 0), (.016, .112, .106)), lock('peen', IRON2, [[-.104, Y, 0, .1, .094], [-.14, Y, 0, .088, .06], [-.185, Y, 0, .078, .014]], side=[0, 1, 0], detail=4)]
for o, s in ((-1, 'L'), (1, 'R')):
    z = o * .053; P += [part('cog' + s, 'cylinder', BRASS, (0, Y, z), radiusTop=.034, radiusBottom=.034, height=.014, detail=10, rot=[90, 0, 0]), part('cogEye' + s, 'cylinder', IRON3, (0, Y, z + o * .005), radiusTop=.014, radiusBottom=.014, height=.014, detail=8, rot=[90, 0, 0])]
    P += [bx(f'tooth{s}{k}', BRASS, (.037 * math.cos(math.pi / 3 * k), Y + .037 * math.sin(math.pi / 3 * k), z), (.018, .014, .012), rot=[0, 0, 60 * k]) for k in range(6)]
P += [loft('cap', BRASS, [[.495, .034, .038], [.51, .038, .043], [.535, .012, .014]], detail=8, facet=True)]
put('item_hammer', "A smith's one-handed hammer: an iron head with brass collars and a cog on each side. Origin at the grip, head along +Y, the striking face points +X.", P)
# the quakestone hammer: a rough block of dark stone, split by glowing cracks, held in bronze claws
S1, S2, S3, G = '#5b5550', '#6f6860', '#46403c', '#ffa63d'; Y = .46
P = haft(-.18, .5, '#4b3a34', '#6b5146') + [lock('rockA', S1, [[-.17, Y - .004, .004, .09, .09], [-.12, Y + .006, 0, .15, .14], [-.03, Y, 0, .162, .15], [.06, Y - .006, .003, .172, .156], [.13, Y + .003, -.003, .156, .15], [.175, Y, 0, .11, .11]], side=[0, 1, 0], detail=7), lock('rockB', S2, [[-.1, Y + .05, .03, .06, .05], [0, Y + .072, .02, .08, .06], [.1, Y + .062, .024, .05, .05]], side=[0, 1, 0], detail=5),
     lock('rockC', S3, [[-.12, Y - .05, -.03, .05, .05], [-.01, Y - .07, -.02, .07, .06], [.12, Y - .056, -.026, .05, .05]], side=[0, 1, 0], detail=5)]
for o, s in ((-1, 'L'), (1, 'R')):
    P += [cord(f'crack{s}{i}', G, pts, .0062, detail=4, glow=1) for i, pts in enumerate(([[-.12, Y + .02, o * .07], [-.06, Y - .012, o * .0785], [-.01, Y + .026, o * .079], [.05, Y - .004, o * .082], [.13, Y + .03, o * .074]], [[-.01, Y + .026, o * .079], [.01, Y + .066, o * .062]], [[.05, Y - .004, o * .082], [.075, Y - .05, o * .066]]))]
    P += [lock(f'claw{s}{k}', BRASS, [[x * .4, Y - .1, o * .036, .034, .016], [x * .9, Y - .06, o * .07, .03, .014], [x, Y + .0, o * .086, .024, .012], [x * .95, Y + .055, o * .076, .004, .004]], side=[1, 0, 0], detail=4, smooth=1) for k, x in enumerate((-.062, .062))]
P += [loft('neck', BRASS2, [[Y - .13, .03, .035], [Y - .105, .05, .056], [Y - .085, .04, .046]], detail=8, facet=True), part('coreA', 'octa', G, (.176, Y, 0), radius=.022, scale=[.5, 1.4, 1.4], glow=1), loft('cap', BRASS, [[Y + .085, .03, .034], [Y + .1, .036, .04], [Y + .13, .004, .004]], detail=8, facet=True)]
put('item_quake_hammer', 'Quakestone hammer: a split block of living stone in bronze claws, on a dark haft. Origin at the grip, head along +Y, the striking face points +X.', P, lamp={'color': '#ffa63d', 'r': 2.6, 'power': .7})
# the morning star: as long as a sword, a spiked ball on a slim steel haft with a guard
Y = .74; P = [loft('haft', IRON3, [[-.2, .015, .015], [.06, .0165, .0165], [.3, .015, .015], [Y - .06, .018, .018]], detail=8, facet=True), loft('pommel', BRASS, [[-.245, .006, .006], [-.225, .026, .026], [-.2, .02, .02]], detail=8, facet=True), loft('guard', BRASS, [[.055, .02, .02], [.07, .042, .042], [.085, .02, .02]], detail=8, facet=True)]
P += [loft(f'wrap{k}', (HIDE, HIDE2)[k % 2], [[-.0125, .02, .02], [0, .024, .024], [.0125, .02, .02]], (0, -.17 + .025 * k, 0), 8, rot=[(6, -5)[k % 2], 0, (-6, 6)[k % 2]]) for k in range(9)]
P += [loft(f'ring{k}', BRASS2, [[y, .022, .022], [y + .02, .022, .022]], detail=8, facet=True) for k, y in enumerate((.2, .42, .6))] + [loft('collar', BRASS, [[Y - .11, .02, .02], [Y - .085, .046, .046], [Y - .066, .036, .036]], detail=8, facet=True), part('ball', 'ico', IRON, (0, Y, 0), radius=.088, detail=1)]
import itertools
dirs = [(x, y, z) for x, y, z in itertools.product((-1, 0, 1), repeat=3) if (abs(x) + abs(y) + abs(z)) in (1, 3) and not (x == z == 0 and y < 0)]
for i, d in enumerate(dirs):
    l = math.sqrt(sum(q * q for q in d)); d = [q / l for q in d]; q = lambda r: [d[0] * r, Y + d[1] * r, d[2] * r]
    P += [cord(f'spike{i}', IRON2, [[*q(.075), .023], [*q(.1), .015], [*q(.145), .001]], .02, detail=5, facet=True), part(f'boss{i}', 'octa', BRASS2, q(.084), radius=.021)]
put('item_morning_star', 'Morning star (v37): as long as a sword, a spiked iron ball on a slim steel haft. Origin at the grip, head along +Y.', P)
