#!/usr/bin/env python3
"""v53: lays out Haven, the round village:   python3 tools/gen_village.py   (then: node tools/build.js)
Writes data/regions/village.json (outline, palisade, roads, buildings, people, animals) and the houses' two faces by night
(data/models/*_lit.json with a light behind the windows, *_dark.json without). It replaces edits made to that file by hand.
Places are given as they are seen when you come home: u = metres to the right, v = metres up the screen; the middle of the village is 0, 0."""
import json, math, os, random
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); F = os.path.join(D, 'regions', 'village.json')
o = json.load(open(F)); S2 = math.sqrt(.5); r2 = lambda v: round(v + 0.0, 2)
W = lambda u, v: (r2((u - v) * S2), r2((-u - v) * S2))
old = {p['station']: p for p in o['placed'] if p.get('station')}
def turn(u, v, tu, tv): (x, z), (a, b) = W(u, v), W(tu, tv); return round(math.degrees(math.atan2(b - z, a - x)), 1)  # facing a spot
T = []
def put(m, u, v, to=None, r=None, **k):
    x, z = W(u, v); rot = k.pop('rot', None); rot = turn(u, v, *to) if to else rot or 0
    T.append({'model': m, 'x': x, 'z': z, 'rot': rot, **({'radius': r} if r else {'blocks': False}), **k})
def station(id, u, v, to, **k): x, z = W(u, v); T.append({**{a: b for a, b in old[id].items() if a != 'night'}, 'x': x, 'z': z, 'rot': turn(u, v, *to), **k})

# ------------------------------------------------------------------ the outline: a circle that wanders in and out
HALF = 34; NW, EA = 138, -15  # the two gates, as angles seen on the screen (0 = right, 90 = up)
rad = lambda a: 31.6 + 1.1 * math.sin(math.radians(3 * a + 40)) + .8 * math.sin(math.radians(5 * a + 200)) + .5 * math.sin(math.radians(7 * a))
ring = [(rad(a) * math.cos(math.radians(a)), rad(a) * math.sin(math.radians(a))) for a in range(0, 360, 6)]
line = [W(*p) for p in ring]
gate = {k: (rad(a) * math.cos(math.radians(a)), rad(a) * math.sin(math.radians(a))) for k, a in (('w', NW), ('e', EA))}
for k in ('w', 'e'):
    u, v = gate[k]; put('town_gate_iron', u * 1.012, v * 1.012, (0, 0))
# the palisade, two metres at a time, with a gap at each gate
P = [(u * 1.012, v * 1.012) for u, v in [(rad(a / 4) * math.cos(math.radians(a / 4)), rad(a / 4) * math.sin(math.radians(a / 4))) for a in range(0, 1441)]]
arc = [0]
for a, b in zip(P, P[1:]): arc.append(arc[-1] + math.dist(a, b))
def on(s):
    s %= arc[-1]; i = next(i for i in range(1, len(arc)) if arc[i] >= s); t = (s - arc[i - 1]) / (arc[i] - arc[i - 1]); return tuple(P[i - 1][k] + (P[i][k] - P[i - 1][k]) * t for k in (0, 1))
near = lambda g: min(range(len(P)), key=lambda i: math.dist(P[i], (g[0] * 1.012, g[1] * 1.012)))
stops = sorted(arc[near(gate[k])] for k in ('w', 'e')); GAP = 2.85
for a, b in ((stops[0], stops[1]), (stops[1], stops[0] + arc[-1])):
    n = round((b - a - 2 * GAP) / 2.05); L = (b - a - 2 * GAP) / n
    for i in range(n): p, q = on(a + GAP + i * L), on(a + GAP + (i + 1) * L); (x0, z0), (x1, z1) = W(*p), W(*q); T.append({'model': 'town_palisade', 'x': r2((x0 + x1) / 2), 'z': r2((z0 + z1) / 2), 'rot': round(math.degrees(math.atan2(z0 - z1, x0 - x1)), 1), 'blocks': False})

# ------------------------------------------------------------------ roads: one paved, from gate to gate through the square; earth paths to the doors
road = lambda w, *p, **k: {'points': [list(W(*q)) for q in p], 'width': w, **k}
gw, ge = gate['w'], gate['e']
paths = [{'x': 0, 'z': 0, 'r': 6.4}, road(3.3, (-5, 3), (-9.5, 9), (-15, 14.5), (gw[0] * .9, gw[1] * .9), gw, (gw[0] * 1.25, gw[1] * 1.3), (gw[0] * 1.8, gw[1] * 1.75), (gw[0] * 2.8, gw[1] * 2.5)),
         road(3.3, (5, .5), (12, 1), (19, -2.5), (ge[0] * .9, ge[1] * .9), ge, (ge[0] * 1.3, ge[1] * 1.25), (ge[0] * 2.4, ge[1] * 2.6))]
E = lambda w, *p: paths.append(road(w, *p, dirt=True))
E(2.2, (-6, 1), (-12, 3.5), (-17.5, 4.5)); E(1.7, (-13, 11.5), (-13.5, 17), (-12.5, 20.6)); E(1.9, (-3.6, 5), (-2, 11), (-1.6, 16.5)); E(2.2, (9, 1.6), (9, 7), (9.6, 10.6))
E(2.0, (15, .4), (18, 5), (21, 6.2)); E(1.7, (20, 6.4), (21, 12), (18.4, 16)); E(1.8, (-3, -5.4), (-5.5, -10), (-3.6, -13.6)); E(1.7, (-5.4, -9.6), (-13, -11.4), (-16.6, -13)); E(1.6, (-12, -11.2), (-11, -18.5), (-9.4, -21))
E(1.8, (3, -5.4), (6.5, -10), (7.4, -12.6)); E(1.6, (6.4, -9.8), (13, -12.6), (17.6, -13.4)); E(1.6, (7.8, -13), (6, -20), (5.6, -22)); E(1.7, (-5.8, -1.4), (-14, -3.4), (-20.6, -3.8)); E(1.6, (-17.6, 4.4), (-23.4, 2), (-25, 3.2))
E(2.6, *[(rad(a) * k * math.cos(math.radians(a)), rad(a) * k * math.sin(math.radians(a))) for a, k in ((146, 1.42), (165, 1.2), (190, 1.16), (212, 1.22), (232, 1.17), (252, 1.24), (272, 1.17), (292, 1.2), (312, 1.17), (330, 1.24), (341, 1.45))])  # the track outside, round the palisade

# ------------------------------------------------------------------ the square: fountain, mission board, benches and trees
C = (0, 0)
put('fountain', 0, 0, r=2.3); station('board', 4.6, 8.4, (1.5, 0), radius=1.35); put('torch', 1.9, 9.2); put('torch', 7.6, 8.2)
for u, v in ((-7.8, -3.2), (7.4, -3.8), (-6.6, 7.6)): put('town_tree', u, v, r=1.0, rot=u * 30 % 360)
for u, v in ((-3.2, -6.6), (3.6, -6.4), (-7, 4.2)): put('town_bench', u, v, C, .5)
for u, v in ((-5.4, -5.2), (5.6, -5.4), (7.4, 3.2), (-3.4, 7.4)): put('lantern_post', u, v, C)
for a, b in (((-11.4, 12.6), (-10, 11)), ((-18.4, 18.4), (-17, 17)), ((12.4, -1.6), (12, 0)), ((20.4, -5.2), (20, -3)), ((-13.6, 1.6), (-13, 3)), ((-8, -9), (-7, -10)), ((9.2, -10), (8, -11)), ((17, 3.8), (17.6, 4.6)), ((23, 6.6), (22, 5)), ((-10, 16.2), (-11, 15)), ((11.4, 6), (10, 6)), ((-15.6, -13.6), (-15, -12))): put('lantern_post', *a, b)
put('town_signpost', 2.2, 5.6, rot=30)
# ------------------------------------------------------------------ left: the tavern, your house, the wizard behind them
station('tavern', -20.6, 7.8, (-12.4, 3)); put('torch', -15.4, 6.4); put('town_barrels', -23.8, 3.8, r=.7, rot=10); put('town_crates', -17.4, 12, r=.7, rot=60)
for m, u, v, to in (('merc_cleric_town', -14, 7.6, (-11, 3)), ('merc_archer_town', -15.2, 8.8, (-11, 4)), ('merc_bard_town', -17.8, 2.4, (-13, 0)), ('merc_battlewitch_town', -12.2, 9.0, (-9.6, 4))): put(m, u, v, to, r=.35); T[-1]['blocks'] = False
put('house_slate', -26.6, -3, (-21, -7.4), 2.1); station('stash', -21.2, -5.6, (-14, -4), stationName='Shared Stash'); put('town_garden', -25.6, -8, r=1.2, rot=turn(-25.6, -8, -20, -8) + 90); put('town_woodpile', -27.4, .8, r=.6, rot=60); put('town_doghouse', -22.6, -1, (-18, -2.4), .45)
put('wizard_hut', -12.6, 23.8, (-13, 16), 2.3); station('wizard', -10.6, 18.6, (-12, 10))
for m, u, v, r, s in (('crystal_violet', -16.4, 21.6, .5, .8), ('crystal_violet', -8.4, 24.2, .5, .65), ('standing_stone', -16.6, 25.4, .5, 1), ('mushroom_giant', -7.8, 21.4, .6, .8)): put(m, u, v, r=r, scale=s)
put('mushrooms_red', -9.6, 20.6); put('mushrooms_brown', -14.8, 19.8)
# ------------------------------------------------------------------ above: the mill, the foundry and the smith
put('town_windmill', -1.6, 20.6, (-1.4, 8), 2.0); put('hay_bale', 2, 19, r=.5, rot=20); put('town_cart', -5.4, 17.6, r=1.1, rot=30)
put('town_foundry', 10.4, 15.4, (9.6, 4), 3.1); put('town_smithy', 15.6, 11.2, (12, 5), 2.2); put('town_crates', 5.6, 13, r=.7, rot=100); put('town_woodpile', 14.4, 18.4, r=.6)
# ------------------------------------------------------------------ right: the market, the barn and its fields
station('shop', 21.4, 8.2, (17, 2), stationRadius=4.4, stationName='Shopkeeper'); put('npc_old_man', 17.6, 8.8, (14, 2), .35); T[-1]['blocks'] = False; put('town_stall_fruit', 24.6, 4.4, (19, 1), 1.0); put('town_stall_cloth', 26, 8.8, (20, 4), 1.0); put('town_barrels', 23.2, 10.6, r=.6, rot=20); put('town_crates', 27.4, 5.4, r=.6, rot=40)
put('town_barn', 17.6, 21, (19, 12), 2.4)
for m, u, v in (('crops_wheat', 24.6, 15.4), ('crops_corn', 8.4, 24.8), ('crops_cabbage', 3.6, 25.8)): put(m, u, v, r=2.0, footprint=[2, 2])
put('scarecrow', 6, 21.8, (4, 14), .3); put('haystack', 13.2, 24.4, r=.8); put('hay_bale', 21.6, 17.6, r=.5, rot=80, scale=.9)
# ------------------------------------------------------------------ below: the houses, each on its own patch
H = [('house_thatch', -13, -7, (-9, -11), 2.0), ('house_brick_cottage', -20.6, -14, (-16, -18), 2.2), ('house_slate', -2.4, -16.8, (-7, -21), 2.1), ('house_brick', -9.4, -24, (-4, -28), 2.4), ('house_brick_bakery', 9.4, -15.6, (4, -20), 2.5),
     ('house_thatch', 4.4, -24.6, (8.6, -28), 2.0), ('house_thatch', 15.4, -7.4, (11, -11), 2.0), ('house_brick_cottage', 22.4, -10.2, (18, -14), 2.2), ('house_slate', 20.6, -17.4, (16, -22), 2.1)]
for m, u, v, to, r in H: put(m, u, v, to, r)
def fence(m, cu, cv, r, a0, a1):  # a piece of fence on a circle
    n = max(1, round(math.radians(abs(a1 - a0)) * r / 2))
    for i in range(n): a, b = (math.radians(a0 + (a1 - a0) * (i + k) / n) for k in (0, 1)); p, q = (W(cu + r * math.cos(t), cv + r * math.sin(t)) for t in (a, b)); T.append({'model': m, 'x': r2((p[0] + q[0]) / 2), 'z': r2((p[1] + q[1]) / 2), 'rot': round(math.degrees(math.atan2(q[1] - p[1], q[0] - p[0])), 1), 'blocks': False})
fence('fence_rail', -2.4, -16.8, 4.6, 200, 345); fence('fence_rail', -20.6, -14, 4.4, 130, 290); fence('fence_picket', 9.4, -15.6, 4.8, 215, 330); fence('fence_rail', -13, -7, 4.0, 160, 290); fence('fence_picket', 22.4, -10.2, 4.2, -60, 60); fence('fence_rail', -9.4, -24, 4.4, 110, 200)
put('town_garden', 14.8, -19.6, r=1.2, rot=20); put('town_laundry', -14.6, -19.4, rot=70); put('town_laundry', 13, -23.6, rot=20); put('town_flowers', -7.4, -13.4, rot=30); put('town_flowers', 4.4, -9.4, rot=110); put('town_flowers', 17.2, -4.2, rot=60)
put('town_well', 3.2, -12.6, r=.9, rot=20); put('town_bell', -7.6, 13.4, (-3, 6), 1.0)
# two dummies by the gate to train on
put('training_dummy', 26.6, 1.4, (22, -1), .4); put('training_dummy', 24.2, .8, (21, -2), .4); put('sword_ground', 25.6, -.6)
# the duck pond in the lower left
put('town_pond', -17.6, -21.2, r=2.0, rot=20); put('town_bench', -14.6, -23.4, (-17.6, -21.2), .5)
# ------------------------------------------------------------------ trees along the palisade and between the gardens
for m, u, v, s in (('tree_oak', -27.6, -9.8, 1.0), ('tree_birch', -23.6, -18.4, 1.1), ('tree_birch', -14, -26.6, 1.1), ('tree_oak_round', -3.4, -27.8, 1.05), ('tree_maple', 10.8, -26.6, 1.0), ('tree_oak', 17, -22.6, 1.05), ('tree_birch', 25.2, -15.2, 1.1), ('tree_autumn', 28.4, 12, 1.0),
                   ('tree_oak_round', 22.8, 19.6, 1.1), ('tree_pine_wide', 9.4, 27.8, 1.0), ('tree_maple', -4.8, 27.4, 1.05), ('tree_birch', -20.8, 15.2, 1.0), ('tree_oak', -26.6, 11.6, 1.1), ('tree_blossom', -17, -1.2, 1.0), ('tree_blossom', .8, -8.4, .9), ('tree_maple', 12.6, -5.2, .85), ('tree_blossom', 13.6, 27, .9), ('tree_birch', -29.4, 4.6, .95)): put(m, u, v, r=.7, rot=(u * 47 + v * 31) % 360, scale=s)
# ------------------------------------------------------------------ people and animals
for i, (u, v, tu, tv) in enumerate(((-3.6, 3.4, 0, 0), (10.6, -2, 5, 0), (-9.2, 5.4, -5, 4), (19.4, 5, 21, 8), (-6.4, -11.6, -3, -15), (8.4, 8.6, 10, 15), (-14.6, -10.4, -13, -7), (5.2, -16.8, 9, -15), (-15.6, 13, -20, 17))): put(('npc_villager_a', 'npc_villager_b')[i % 2], u, v, (tu, tv))
def pet(m, kind, u, v, rg): x, z = W(u, v); return {'model': m, 'kind': kind, 'x': x, 'z': z, 'range': rg}
pets = [pet('pet_dog_brown', 'dog', -19, -7.4, 11), pet('pet_dog_spotted', 'dog', 2.6, -5.2, 13), pet('pet_dog_grey', 'dog', 14, 4, 10), pet('pet_cat_orange', 'cat', -8.4, 1, 9), pet('pet_cat_grey', 'cat', 3, -14, 9), pet('pet_cat_black', 'cat', -11, 15.6, 9), pet('pet_cat_white', 'cat', 14.8, -11.6, 9),
        pet('pet_hen_white', 'hen', 20.8, 14.6, 5), pet('pet_hen_brown', 'hen', 19.4, 15.8, 5), pet('pet_hen_white', 'hen', 21.8, 13.4, 5), pet('pet_hen_brown', 'hen', 18.4, 13.8, 5), pet('pet_duck', 'duck', -17.9, -20.9, 1.0), pet('pet_duck', 'duck', -17, -21.8, 1.15)]

# ------------------------------------------------------------------ night: a light in some of the windows
PANE = ('#ffe0a0', '#ffd98a', '#ffd27a'); LAMP = {'house': 2.6, 'house_brick': 2.7, 'house_brick_cottage': 2.6, 'house_brick_bakery': 2.9, 'house_thatch': 2.5, 'house_slate': 2.6, 'tavern': 3.6, 'town_foundry': 3.4, 'town_windmill': 2.4}
used = sorted({p['model'] for p in T if p['model'] in LAMP})
for f in os.listdir(os.path.join(D, 'models')):
    if f.endswith(('_lit.json', '_dark.json')): os.remove(os.path.join(D, 'models', f))
for m in used:
    big = m in ('tavern', 'town_foundry')
    json.dump({'id': m + '_lit', 'note': 'By night, with light behind the windows (tools/gen_village.py).', 'base': m, 'recolor': {c: '#ffb648' for c in PANE}, 'lamp': {'color': '#ff9a3c' if big else '#ffb458', 'r': 7 if big else 4.8, 'power': 1.1 if big else .85, 'offset': [LAMP[m], 0]}}, open(os.path.join(D, 'models', m + '_lit.json'), 'w'), indent=1)
    if m not in ('tavern', 'town_foundry'): json.dump({'id': m + '_dark', 'note': 'By night, everybody asleep (tools/gen_village.py).', 'base': m, 'recolor': {c: '#2b3350' for c in PANE}}, open(os.path.join(D, 'models', m + '_dark.json'), 'w'), indent=1)
json.dump({'id': 'lantern_post_lit', 'note': 'By night, burning (tools/gen_village.py).', 'base': 'lantern_post', 'parts': [{'shape': 'box', 'pos': [.48, 1.71, 0], 'size': [.27, .2, .27], 'color': '#ffc45a', 'glow': 1}]}, open(os.path.join(D, 'models', 'lantern_post_lit.json'), 'w'), indent=1)
asleep = 0
for p in T:
    if p['model'] == 'lantern_post': p['night'] = 'lantern_post_lit'
    if p['model'] in used: p['night'] = p['model'] + ('_lit' if p['model'] in ('tavern', 'town_foundry', 'house_brick_bakery') or asleep % 3 != 2 else '_dark'); asleep += p['model'] not in ('tavern', 'town_foundry', 'house_brick_bakery')

T.sort(key=lambda p: ['board', 'tavern', 'stash', 'shop', 'wizard'].index(p['station']) if p.get('station') else 9)  # (the five you can visit first: the language files count the places)
o['size'] = {'base': 2 * HALF, 'perDifficulty': 0, 'max': 2 * HALF, 'perPlayer': 0}
x, z = W(0, -4.6); o['start'] = [round(x / HALF, 3), round(z / HALF, 3)]
o['shape'] = {'half': HALF, 'line': [list(p) for p in line]}
o['ground'] = {**o['ground'], 'stone': '#a59d8c', 'stone2': '#807a6e'}
o['night'] = {'props': [{'model': 'fireflies', 'zone': 'inside', 'count': 14, 'blocks': False}]}
for p in o['props']:
    if p.get('zone') == 'outside': p['count'] = {'light_trees': 120, 'border_forest': 110, 'bushes': 60, 'grass': 80, 'meadow_flowers': 30}.get(p.get('set'), p['count'])
o['placed'], o['paths'], o['pets'] = T, paths, pets; o.pop('rows', None)
big = ('props', 'placed', 'paths', 'pets'); J = lambda v: json.dumps(v, ensure_ascii=False)
open(F, 'w').write('{\n' + ',\n'.join(f'  {J(k)}: ' + ('[\n' + ',\n'.join('    ' + J(q) for q in v) + '\n  ]' if k in big else J(v)) for k, v in o.items()) + '\n}\n')
# anything standing in something else?
B = [p for p in T if p.get('radius')]
for i, a in enumerate(B):
    for b in B[i + 1:]:
        d = math.hypot(a['x'] - b['x'], a['z'] - b['z']); need = a['radius'] + b['radius']
        if d < need - .15: print('too close:', a['model'], b['model'], round(d, 2), '<', round(need, 2))
    u, v = (a['x'] - a['z']) * S2, -(a['x'] + a['z']) * S2
    if math.hypot(u, v) + a['radius'] > rad(math.degrees(math.atan2(v, u))) - .2: print('over the fence:', a['model'], round(u, 1), round(v, 1))
print(len(T), 'things in the village,', len(used), 'kinds of houses')
