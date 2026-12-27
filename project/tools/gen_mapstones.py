#!/usr/bin/env python3
"""v64: the mystic stones:   python3 tools/gen_mapstones.py   (then node tools/build.js)
Writes data/items/stone_*.json and data/models/item_stone_*.json. What each number does: js/mapstones.js. A flat stone that faces +X, with a sign cut into it that glows."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
GEM = 'Every monster has a 0.1% chance of an extra random gem.'
def bar(z, y, w, h, rot=0): return ('b', -z, y, w, h, -rot) # (z: to the right, as one sees it)
def dot(z, y, r): return ('d', -z, y, r)
S = [ # id, name, colour, stone, what it does, text, sign
 ('stone_haste', 'Restless Stone', '#ffb347', '#a5978a', {'rest': .8, 'gem': .001}, f'The time between waves is 20% shorter. {GEM} Any number of these can work at once.',
  [bar(-.09, .05, .17, .04, 42), bar(-.09, -.05, .17, .04, -42), bar(.07, .05, .17, .04, 42), bar(.07, -.05, .17, .04, -42)]),
 ('stone_giants', 'Stone of Giants', '#ff6b5a', '#a39aa6', {'heroHp': .2, 'gem': .001}, f'Monsters have 20% more health for every hero in play. {GEM} Any number of these can work at once.',
  [bar(0, .09, .1, .1), bar(0, -.03, .24, .11), bar(-.07, -.14, .07, .12), bar(.07, -.14, .07, .12)]),
 ('stone_challenger', "Challenger's Stone", '#c98bff', '#9a92ad', {'boss': 1, 'most': 4}, 'Every 5th wave brings one more boss, out of any area that you have cleared. It drops an extra gem, but no items. Two of these stones: every 3rd wave, three: every 2nd wave, four: every wave. More than four do not work.',
  [bar(0, -.1, .3, .07), bar(-.12, .02, .05, .2, 14), bar(0, .04, .05, .24), bar(.12, .02, .05, .2, -14)]),
 ('stone_volley', 'Volley Stone', '#8fe06a', '#9aa58e', {'shooters': True, 'gem': .001, 'most': 1}, f'Only monsters that shoot come to this battle (bosses are as always). {GEM} Only one of these can work at a time.',
  [bar(-.11, -.03, .035, .22), bar(-.145, .07, .09, .032, -48), bar(-.075, .07, .09, .032, 48), bar(.11, -.03, .035, .22), bar(.075, .07, .09, .032, -48), bar(.145, .07, .09, .032, 48), bar(0, .03, .04, .26), bar(-.045, .14, .12, .036, -48), bar(.045, .14, .12, .036, 48)]),
 ('stone_shadows', 'Stone of Shadows', '#7fc8ff', '#92a0b4', {'shy': True, 'gem': .001, 'most': 1}, f'Monsters pay no attention to heroes and mercenaries: they go straight for what you defend, and for the towers in their way. {GEM} Only one of these can work at a time.',
  [bar(-.085, .055, .2, .035, -27), bar(.085, .055, .2, .035, 27), bar(-.085, -.055, .2, .035, 27), bar(.085, -.055, .2, .035, -27), dot(0, 0, .05), bar(0, 0, .4, .036, 58)]),
 ('stone_outlaws', "Outlaw's Stone", '#ff8a4a', '#8f7a68', {'bandits': .2, 'gem': .001, 'weight': 0}, f"Word gets round: every wave brings 20% more monsters, all of them bandits as strong as the mission and the wave. {GEM} Any number of these can work at once. Only the boss of the Bandit's Lair drops it.",
  [bar(-.02, .02, .05, .36, 38), bar(.02, .02, .05, .36, -38), bar(-.1, -.1, .15, .035, -52), bar(.1, -.1, .15, .035, 52), dot(-.125, -.135, .032), dot(.125, -.135, .032)]),
 ('stone_deep', 'Stone of the Deep', '#5af0d8', '#5f7488', {'noTowers': True, 'gem': .01, 'most': 1, 'weight': 0}, 'The deep swallows every tower: none can be built in this battle. But every monster has a 1% chance to drop a random gem. Only one of these can work at a time. Only the Kraken of the Black Sea drops it.',
  [bar(-.1, .1, .13, .035, 32), bar(.02, .1, .13, .035, -32), bar(.13, .1, .1, .035, 32), bar(-.1, 0, .13, .035, 32), bar(.02, 0, .13, .035, -32), bar(.13, 0, .1, .035, 32), bar(0, -.13, .035, .14), bar(-.045, -.17, .11, .035, 45), bar(.045, -.17, .11, .035, -45)]),
]
def model(id_, col, stone, sign):
    P = [{'name': 'slab', 'shape': 'cylinder', 'pos': [0, .3, 0], 'rot': [0, 0, 90], 'radiusTop': .3, 'radiusBottom': .33, 'height': .1, 'detail': 7, 'color': stone},
         {'name': 'rim', 'shape': 'cylinder', 'pos': [-.03, .3, 0], 'rot': [0, 0, 90], 'radiusTop': .34, 'radiusBottom': .33, 'height': .06, 'detail': 7, 'color': '#4a4650'}]
    for i, q in enumerate(sign):
        k, z, y = q[:3]; at = {'name': f'sign{i}', 'pos': [.055, .3 + y, z], 'color': col, 'glow': .75}
        P.append({**at, 'shape': 'box', 'size': [.03, q[4], q[3]], 'rot': [q[5], 0, 0]} if k == 'b' else {**at, 'shape': 'sphere', 'radius': q[3], 'detail': 7})
    return {'id': 'item_' + id_, 'note': 'v64: a mystic stone (tools/gen_mapstones.py).', 'parts': P}
for id_, name, col, stone, what, text, sign in S:
    json.dump({'id': id_, 'name': name, 'icon': '🪨', 'kind': 'mapstone', 'size': [1, 1], 'model': 'item_' + id_, 'mapStone': {**what, 'color': col}, 'noDrop': True, 'dropWeight': 0, 'noShop': True, 'description': text}, open(os.path.join(D, 'items', id_ + '.json'), 'w'), indent=1, ensure_ascii=False)
    json.dump(model(id_, col, stone, sign), open(os.path.join(D, 'models', f'item_{id_}.json'), 'w'), indent=1, ensure_ascii=False)
print(len(S), 'stones')
