"""Writes the Block branch of the hero tree (data/skilltree/block_*.json), v43:   python3 tools/gen_block.py
Running it again replaces edits made to those files by hand."""
import json, os
D = os.path.join(os.path.dirname(__file__), '..', 'data', 'skilltree')
def node(id, name, icon, pos, gem, effects, text, req=None, maxp=None, base=1, growth=1.35):
    n = {'id': id, 'branch': 'block', 'name': name, 'icon': f'art/icons/set/{icon}.svg', 'pos': pos, 'cost': {'gem': gem, 'base': base, 'growth': growth},
         'effects': [{'stat': s, 'mode': 'add', 'perPoint': v} for s, v in effects], 'description': text}
    if req: n['requires'] = req
    if maxp: n['maxPoints'] = maxp
    json.dump(n, open(os.path.join(D, id + '.json'), 'w'), indent=2, ensure_ascii=False)
node('block_root', 'Block', 'shield', [2, 0], 'onyx', [('canBlock', 1)],
     'Hold the shield button beside your skills (F, or the right mouse button) to raise your shield or weapon for up to 2 seconds. Hits from the front in the first 0.25 seconds do nothing at all; after that a shield or two weapons stop 80%, a two-handed weapon 75%, a single weapon 50%. Every blocked hit gives back 1 mana. You do not attack and walk 80% slower meanwhile. 5 seconds recharge.', maxp=1)
node('block_firm', 'Firm Guard', 'bricks', [1, 1], 'onyx', [('blockFlat', 1)], 'Blocked hits do 1 damage less per point, on top of the share your guard takes off.', ['block_root'])
node('block_time', 'Steady Arm', 'hourglass', [2, 1], 'onyx', [('blockTime', 0.2)], 'You can hold a block 0.2 seconds longer per point.', ['block_root'])
node('block_step', 'Shifting Feet', 'boot', [3, 1], 'topaz', [('blockStep', 0.05)], 'Blocking slows you 5 points less for each point spent (80% to begin with, 30% at the most points).', ['block_root'], 10)
node('block_wide', 'Wide Guard', 'area', [1, 2], 'onyx', [('blockArc', 12)], 'Your guard covers 12 degrees more per point (120 to begin with, 240 at the most points).', ['block_firm'], 10)
node('block_mana', 'Drawn Strength', 'mana', [3, 2], 'sapphire', [('blockMana', 0.5)], 'Every blocked hit gives back 0.5 more mana per point.', ['block_step'])
node('block_perfect', 'Perfect Timing', 'target', [2, 2], 'ruby', [('blockPerfect', 0.02)], 'The moment in which nothing gets through lasts 0.02 seconds longer per point (0.25 to begin with).', ['block_time'], 10)
node('block_stun', 'Turned Aside', 'stun', [2, 3], 'onyx', [('blockStun', 0.15)], 'A perfect block stuns the monster that struck you for 0.15 seconds per point.', ['block_perfect'], 10)
node('block_counter', 'Counterstrike', 'swords', [0, 1], 'diamond', [('counterStrike', 1)],
     'With a weapon in each hand: after a perfect block, let go of the block button to send out a wave in front of you. It hits as hard as one and a half basic attacks.', ['block_root'], 1, 3)
node('block_counter_power', 'Heavier Answer', 'fist', [0, 2], 'diamond', [('skill_counter_strike_damage', 0.12)], '+12% counterstrike damage per point.', ['block_counter'])
node('block_counter_wide', 'Sweeping Answer', 'wave', [0, 3], 'topaz', [('counterArc', 10), ('skill_counter_strike_area', 0.04)], 'The counterstrike wave is 10 degrees wider and reaches 4% further per point.', ['block_counter_power'], 10)
