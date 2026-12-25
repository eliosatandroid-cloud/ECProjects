"""v58: writes the Monk (class, attacks, skills, trees) and the five unarmed skills:   python3 tools/gen_monk_class.py
It replaces edits made to these files by hand. His model: tools/gen_monk.py, his movements: tools/gen_monk_anims.py. The rules: js/monk.js."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
def put(folder, d): json.dump(d, open(os.path.join(D, folder, d['id'] + '.json'), 'w'), indent=1, ensure_ascii=False)
M, A = 'mult', 'add'
I, K = lambda n: f'art/icons/set/{n}.svg', lambda n: f'art/icons/skills/{n}.svg'
# ------------------------------------------------------------------ class
put('classes', {'id': 'monk', 'order': 10, 'name': 'Monk', 'title': 'Empty hands', 'model': 'hero_monk',
    'description': 'Fights with fists, palms and kicks, best with nothing in his hands. Qi-Burst floods him with energy: his mana streams back and his quick skills follow each other without a pause.',
    'basic': 'flowing_fists', 'items': {}, 'stats': {'maxHp': 175, 'hpRegen': 2.4, 'moveSpeed': 5.9, 'armour': 5, 'critChance': .03, 'maxMana': 80, 'manaRegen': 4.6},
    'bonus': {'name': 'Empty Hands', 'icon': I('fist'), 'text': 'With nothing in your hands: 30% more damage, 10% faster basic attacks and 8 armour.',
              'unarmed': [{'stat': 'damage', 'mode': M, 'value': .3}, {'stat': 'attackSpeed', 'mode': M, 'value': .1}, {'stat': 'armour', 'mode': A, 'value': 8}]}})
# ------------------------------------------------------------------ attacks
def blow(id_, name, ty, dmg, cd, color, mana, desc, **k):
    put('skills', {'id': id_, 'name': name, 'icon': K(id_), 'type': 'melee', 'damage': dmg, 'damageType': ty, 'cooldown': cd, 'range': 1.85, 'arc': 105, 'knockback': .2, 'color': color, 'anim': ['fist_combo'], 'sound': 'swing', 'critChance': .07, 'critMultiplier': 1.6, 'description': desc, 'mana': mana, 'attack': True, 'school': 'attack', **k})
blow('flowing_fists', 'Flowing Fists', 'physical', 11.5, .38, '#ffe6c4', 1, 'A punch, an open palm and a low kick that follow each other without a pause.')
blow('ember_fists', 'Ember Fists', 'fire', 11.5, .38, '#ff9a50', 1.4, 'His fists glow with heat: all their damage is fire. Crits set monsters on fire.', form='flowing_fists')
blow('frost_palms', 'Frost Palms', 'cold', 11.5, .38, '#a8e2ff', 1.4, 'Cold breath flows through his palms: all their damage is cold. Crits chill.', form='flowing_fists')
blow('mountain_fists', 'Mountain Fists', 'seismic', 13, .44, '#e2b878', 1.5, 'Blows with the weight of a mountain: all their damage is seismic. Crits quake.', form='flowing_fists', knockback=.35)
# ------------------------------------------------------------------ skills
put('skills', {'id': 'qi_burst', 'name': 'Qi-Burst', 'icon': K('qi_burst'), 'type': 'qiburst', 'movement': 'monk', 'color': '#ffe27a', 'sound': 'summon', 'anim': ['qi_gather'], 'duration': 10, 'cooldown': 22, 'longerCooldown': .6, 'mana': 0, 'regen': 1, 'haste': 1, 'cast': .8, 'delay': .42, 'invuln': .6, 'school': 'both',
    'tags': ['Attack', 'Spell', 'Dodge', 'Duration'], 'description': 'Your dodge (Monk). He puts his hands together and shines: for 10 seconds his mana comes back twice as fast and his skills recharge twice as fast. Nothing can hurt him while he gathers it (0.6 s).'})
BARE = {'weapon': ['unarmed'], 'active': True, 'school': 'attack', 'critMultiplier': 1.6}
put('skills', {'id': 'thunderfist', 'name': 'Thunderfist', 'icon': K('thunderfist'), 'type': 'thunderfist', 'damage': 21, 'damageType': 'lightning', 'cooldown': 3, 'mana': 9, 'range': 6.5, 'width': 1.4, 'fist': 1.9, 'fistBonus': .5, 'waveTime': .16, 'delay': .17, 'cast': .5, 'knockback': .9, 'leap': 4.5, 'color': '#ffe95c', 'anim': ['thunder_punch'], 'sound': 'swing', 'critChance': .08, **BARE,
    'tags': ['Attack', 'Unarmed', 'Melee', 'Lightning', 'Area'], 'description': 'A strong punch straight ahead (needs empty hands). A lightning shock leaps from the fist and runs 6.5 m through everything in a line; whatever the fist itself meets takes 50% more.'})
put('skills', {'id': 'soulpalm', 'name': 'Soulpalm', 'icon': K('soulpalm'), 'type': 'soulpalm', 'damage': 36, 'damageType': 'arcane', 'cooldown': 3, 'mana': 10, 'range': 2.5, 'arc': 75, 'delay': .22, 'cast': .55, 'knockback': .7, 'sealTime': 4, 'color': '#c79bff', 'anim': ['soul_palm'], 'sound': 'swing', 'critChance': .08, **BARE,
    'tags': ['Attack', 'Unarmed', 'Melee', 'Arcane'], 'description': 'A powerful palm strike (needs empty hands): strong arcane damage to everything in a small arc, 2.5 m before you.'})
put('skills', {'id': 'crescent_kick', 'name': 'Crescent Kick', 'icon': K('crescent_kick'), 'type': 'crescent', 'damage': 17, 'damageType': 'physical', 'cooldown': 3.2, 'mana': 9, 'range': 2.9, 'arc': 200, 'delay': .2, 'cast': .5, 'knockback': 2, 'stun': .9, 'color': '#ffd0a0', 'anim': ['crescent_kick'], 'sound': 'swing', 'critChance': .08, **BARE,
    'tags': ['Attack', 'Unarmed', 'Melee', 'Area', 'Stun'], 'description': 'A wide kick (needs empty hands) that sweeps half a circle, 2.9 m wide. It always stuns what it hits for 0.9 s and throws it back.'})
put('skills', {'id': 'taichi_spin', 'name': 'Taichi Spin', 'icon': K('taichi_spin'), 'type': 'taichi', 'damage': 18, 'damageType': 'physical', 'cooldown': 3.4, 'mana': 11, 'range': 2.8, 'arc': 360, 'delay': .24, 'cast': .62, 'knockback': 2.8, 'calmTime': 2.5, 'color': '#e8f4ff', 'anim': ['taichi_spin'], 'sound': 'swing', 'critChance': .05, **BARE,
    'tags': ['Attack', 'Unarmed', 'Melee', 'Area'], 'description': 'Turn on the spot with open arms (needs empty hands): everything within 2.8 m is flung away. It always lands a critical hit; your critical chance is the chance of a double one.'})
put('skills', {'id': 'willow_sway', 'name': 'Willow Sway', 'icon': K('willow_sway'), 'type': 'sway', 'damage': 46, 'damageType': 'physical', 'cooldown': 3, 'mana': 6, 'range': 6, 'reach': 6, 'window': .75, 'knockback': .5, 'color': '#a6ffd6', 'anim': ['willow_sway'], 'sound': 'dash', 'critChance': .12, **BARE,
    'tags': ['Attack', 'Unarmed', 'Melee', 'Movement', 'Wound'], 'description': 'Lean back like a willow (needs empty hands): for 0.75 s nothing hurts you. If a blow (not a shot) would have hit you, you lunge at the monster that struck and hit it with high physical damage that always wounds.'})
# ------------------------------------------------------------------ trees
for f in os.listdir(os.path.join(D, 'skilltree')):
    if f.startswith(('act_thunderfist', 'act_soulpalm', 'act_crescent_kick', 'act_taichi_spin', 'act_willow_sway', 'mv_qi', 'atk_monk')): os.remove(os.path.join(D, 'skilltree', f))
def node(id_, branch, name, icon, pos, gem, eff, desc, req=None, maxp=None, base=1, growth=1.35, **k):
    d = {'id': id_, 'branch': branch, 'name': name, 'icon': icon if '/' in icon else I(icon), 'pos': list(pos), 'cost': {'gem': gem, 'base': base, 'growth': growth}, 'effects': [{'stat': s, 'mode': m, 'perPoint': v} for s, m, v in eff], 'description': desc}
    if maxp: d['maxPoints'] = maxp
    if req: d['requires'] = req
    put('skilltree', {**d, **k})
MONK = {'classes': ['monk']}
def branch(sid, pre, common, mana_text='the skill costs {0}% more mana.'):
    def n(key, name, icon, pos, gem, eff, desc, req=None, mana=0, **k):
        e = [(f'skill_{sid}_{s}', A, v) for s, v in eff] + ([(f'skill_{sid}_mana', A, mana)] if mana else [])
        node(pre + ('_' + key if key else ''), sid, name, icon, pos, gem, e, desc + (f' Each point: {mana_text.format(f"{mana * 100:g}")}' if mana else ''), [pre + ('_' + r if r else '') for r in req] if req else None, tab='active', **common, **k)
    return n
HASTE = ('haste', 'Haste', 'clock', (1, 1), 'topaz', [('cooldown', -.05)], 'The skill recharges 5% faster per point (shrinks more and more slowly).', [''])
FOCUS = ('focus', 'Focus', 'mana', (1, 2), 'amethyst', [('mana', -.05)], 'The skill costs 5% less mana per point (shrinks more and more slowly).', ['haste'])
POWER = ('power', 'Empower', 'burst', (0, 1), 'amethyst', [('damage', .1)], '+10% skill damage per point.', [''], .03)
CRIT = ('crit', 'Precision', 'target', (0, 2), 'ruby', [('crit', .02)], '+2% critical strike chance for this skill per point (up to 10 points).', ['power'])
MASTER = lambda req, y=4: (('master', 'Mastery', 'crown', (1, y), 'amethyst', [('damage', .06), ('cooldown', -.02)], '+6% skill damage and 2% faster recharge per point.', req), {'base': 3})
def learn(n, sid, name, gem, desc): n('', name, K(sid), (1, 0), gem, [], f'Learn {name}: {desc}', base=3, maxp=1, unlockActive=sid)

n = branch('thunderfist', 'act_thunderfist', {})
learn(n, 'thunderfist', 'Thunderfist', 'topaz', 'a strong punch straight ahead (needs empty hands) that sends a lightning shock 6.5 m through everything in a line.')
n(*POWER); n(*HASTE)
n('3', 'Long Shock', 'range', (2, 1), 'ruby', [('area', .06)], 'The shock runs 6% further per point, and grows a little wider.', [''], maxp=15)
n(*CRIT, maxp=10); n(*FOCUS)
n('ailment', 'Overcharge', 'bolt', (2, 2), 'topaz', [('ailment', .1)], 'Critical hits shock 10% harder per point (up to 10 points).', ['3'], maxp=10)
n('fist', 'Iron Fist', 'fist', (0, 3), 'diamond', [('fist', .1)], 'What the fist itself meets takes 10% more damage per point.', ['crit'], .02, maxp=20)
n('echo', 'Rolling Thunder', 'storm', (1, 3), 'topaz', [('echo', .08)], '+8% chance per point of a second punch right after the first, 60% as strong (over 100%: always, and the rest is a chance of a third).', ['focus'], .03, maxp=25)
n('chain', 'Leaping Spark', 'chain', (2, 3), 'topaz', [('chain', .1)], '+10% chance per point that the lightning leaps on from each monster to another, half as strong.', ['ailment'], .02, maxp=20)
a_, k_ = MASTER(['fist', 'echo', 'chain']); n(*a_, **k_)

n = branch('soulpalm', 'act_soulpalm', {})
learn(n, 'soulpalm', 'Soulpalm', 'amethyst', 'a powerful palm strike (needs empty hands): strong arcane damage in a small arc, 2.5 m before you.')
n(*POWER); n(*HASTE)
n('3', 'Long Arm', 'range', (2, 1), 'ruby', [('area', .06)], 'The palm reaches 6% further per point, and its arc grows a little wider.', [''], maxp=15)
n(*CRIT, maxp=10); n(*FOCUS)
n('seal', 'Soul Seal', 'eye', (2, 2), 'emerald', [('seal', .015)], 'The palm leaves a seal for 4 s: the monster takes 1.5% more damage from everything per point (up to 15 points).', ['3'], .02, maxp=15)
n('critdmg', 'Inner Force', 'impact', (0, 3), 'ruby', [('critDamage', .1)], '+10% critical strike damage for this skill per point (up to 10 points).', ['crit'], maxp=10)
n('echo', 'Twin Palms', 'hand', (1, 3), 'amethyst', [('echo', .08)], '+8% chance per point that the other palm follows, half as strong (over 100%: always, and the rest is a chance of one more).', ['focus'], .03, maxp=25)
n('pierce', 'Through the Shell', 'shatter', (2, 3), 'onyx', [('pierce', .04)], 'The palm ignores 4% of the monster\'s armour per point (up to 20 points).', ['seal'], maxp=20)
n('sip', 'Borrowed Breath', 'drop', (0, 4), 'sapphire', [('sip', .15)], 'Every monster it strikes gives back 0.15 mana per point, for five monsters at most (up to 15 points).', ['critdmg'], maxp=15)
a_, k_ = MASTER(['critdmg', 'echo', 'pierce']); n(*a_, **k_)

n = branch('crescent_kick', 'act_crescent_kick', {})
learn(n, 'crescent_kick', 'Crescent Kick', 'diamond', 'a wide kick (needs empty hands) that always stuns what it hits for 0.9 s and throws it back.')
n(*POWER); n(*HASTE)
n('3', 'High Kick', 'range', (2, 1), 'ruby', [('area', .06)], 'The kick reaches 6% further per point.', [''], maxp=15)
n('crush', 'Crush', 'impact', (0, 2), 'onyx', [('crush', .06)], '+6% damage per point to monsters that were already stunned or frozen (up to 15 points).', ['power'], maxp=15)
n(*FOCUS)
n('arc', 'Full Moon', 'cycle', (2, 2), 'topaz', [('arc', 12)], 'The kick sweeps 12° wider per point (up to 14 points: all round).', ['3'], maxp=14)
n('stun', 'Ringing Ears', 'stun', (0, 3), 'topaz', [('stun', .05)], 'The stun lasts 5% longer per point (up to 15 points).', ['crush'], .02, maxp=15)
n('rhythm', 'Rhythm', 'drum', (1, 3), 'sapphire', [('rhythm', .015)], 'Every monster it hits takes 0.015 s off the recharge of your other skills per point, for four monsters at most (up to 20 points).', ['focus'], maxp=20)
n('push', 'Sweeping Force', 'fast', (2, 3), 'diamond', [('push', .08)], 'Monsters fly back 8% further per point (up to 15 points).', ['arc'], maxp=15)
a_, k_ = MASTER(['stun', 'rhythm', 'push']); n(*a_, **k_)

n = branch('taichi_spin', 'act_taichi_spin', {})
learn(n, 'taichi_spin', 'Taichi Spin', 'diamond', 'a turn on the spot (needs empty hands) that always lands a critical hit and flings everything within 2.8 m away.')
n(*POWER); n(*HASTE)
n('3', 'Wide Circle', 'range', (2, 1), 'ruby', [('area', .06)], 'The circle grows 6% per point.', [''], maxp=15)
n('critdmg', 'Yielding Force', 'impact', (0, 2), 'ruby', [('critDamage', .08)], '+8% critical strike damage for this skill per point (up to 15 points).', ['power'], .02, maxp=15)
n(*FOCUS)
n('push', 'Four Ounces', 'fast', (2, 2), 'diamond', [('push', .08)], 'Monsters are flung 8% further per point (up to 15 points).', ['3'], maxp=15)
n('double', 'Two Fishes', 'twin', (0, 3), 'ruby', [('crit', .02)], '+2% chance per point that the critical hit is a double one (up to 15 points).', ['critdmg'], .02, maxp=15)
n('echo', 'Endless Circle', 'swirl', (1, 3), 'amethyst', [('echo', .08)], '+8% chance per point of another turn, 60% as strong (over 100%: always, and the rest is a chance of a third).', ['focus'], .03, maxp=25)
n('calm', 'Still Centre', 'meditate', (2, 3), 'sapphire', [('calm', .015)], 'You take 1.5% less damage per point for 2.5 s after the turn (up to 20 points).', ['push'], .02, maxp=20)
a_, k_ = MASTER(['double', 'echo', 'calm']); n(*a_, **k_)

n = branch('willow_sway', 'act_willow_sway', {})
learn(n, 'willow_sway', 'Willow Sway', 'emerald', 'lean back (needs empty hands): for 0.75 s nothing hurts you, and a monster whose blow would have hit you gets the answer at once: a lunge and a strong strike that always wounds.')
n('power', 'Heavy Answer', 'burst', (0, 1), 'amethyst', [('damage', .1)], 'The answer deals 10% more damage per point.', [''], .03); n(*HASTE)
n('window', 'Long Breath', 'hourglass', (2, 1), 'emerald', [('window', .04)], 'You sway 4% longer per point (up to 15 points).', [''], .02, maxp=15)
n(*CRIT, maxp=10); n(*FOCUS)
n('wound', 'Deep Wound', 'blood', (2, 2), 'ruby', [('wound', .1)], 'The wound lasts 10% longer per point (up to 15 points).', ['window'], maxp=15)
n('mend', 'Unharmed', 'heart_green', (0, 3), 'emerald', [('mend', .004)], 'Every answer gives back 0.4% of your health per point (up to 15 points).', ['crit'], .02, maxp=15)
n('flow', 'Flowing Water', 'water', (1, 3), 'sapphire', [('flow', .1)], '+10% chance per point to answer one more monster in the same sway (over 100%: always, and the rest is a chance of a third).', ['focus'], .03, maxp=20)
n('quick', 'Light Feet', 'boot', (2, 3), 'topaz', [('quick', .08)], 'Every answer takes 0.08 s off this skill\'s recharge per point (up to 15 points).', ['wound'], maxp=15)
a_, k_ = MASTER(['mend', 'flow', 'quick']); n(*a_, **k_)

n = branch('qi_burst', 'mv_qi', {**MONK, 'movement': True})
n('', 'Qi-Burst', K('qi_burst'), (1, 0), 'sapphire', [('regen', .06)], 'Your dodge button (always known). Mana comes back 6% faster still per point during the burst (from twice as fast).')
n('duration', 'Long Breath', 'hourglass', (0, 1), 'emerald', [('duration', .06)], 'The burst lasts 6% longer per point; its recharge grows by 3.6% (up to 20 points).', [''], maxp=20)
n('haste', 'Flowing Qi', 'fast', (1, 1), 'topaz', [('haste', .05)], 'Your skills recharge 5% faster still per point during the burst (from twice as fast).', [''], maxp=30)
n('cd', 'Quick Recovery', 'clock', (2, 1), 'topaz', [('cooldown', -.05)], 'Qi-Burst recharges 5% faster per point (shrinks more and more slowly).', [''])
n('regen', 'Deep Well', 'drop', (0, 2), 'sapphire', [('regen', .1)], 'Mana comes back 10% faster still per point during the burst.', ['duration'])
n('element', 'Changing Winds', 'swirl', (1, 2), 'amethyst', [('element', .03)], 'Every burst carries a random element: your hits deal 3% of their damage more as that type per point (fire, cold, lightning, poison, arcane or seismic).', ['haste'])
n('as', 'Racing Heart', 'heart', (2, 2), 'topaz', [('as', .02)], '+2% basic attack speed per point during the burst (up to 20 points).', ['cd'], maxp=20)
n('spell', 'Clear Mind', 'eye', (0, 3), 'amethyst', [('spellCrit', .015)], '+1.5% critical chance for spells per point during the burst (up to 20 points).', ['regen'], maxp=20)
n('critdmg', 'Overflow', 'spark', (1, 3), 'ruby', [('critDamage', .05)], '+5% critical strike damage per point during the burst.', ['element'], maxp=25)
n('attack', 'Open Eye', 'target', (2, 3), 'ruby', [('attackCrit', .015)], '+1.5% critical chance for attacks per point during the burst (up to 20 points).', ['as'], maxp=20)
n('master', 'Golden Body', 'crown', (1, 4), 'diamond', [('regen', .04), ('haste', .02), ('element', .01)], '4% faster mana, 2% faster recharge and 1% more damage as the random element per point during the burst.', ['spell', 'critdmg', 'attack'], base=3)
MC = ('attackManaCost', A, .05); T = ' Each point: your basic attack costs +0.05 mana.'; p = 'atk_monk'
def a(key, name, icon, pos, gem, eff, desc, req=None, mana=False, **k): node(f'{p}_{key}', 'attack', name, icon, pos, gem, eff + ([MC] if mana else []), desc + (T if mana else ''), [f'{p}_{r}' for r in req] if req else None, **MONK, **k)
a('root', 'Flowing Fists', K('flowing_fists'), (1, 0), 'diamond', [('attackDamage', M, .05)], 'Your basic attack, with empty hands: a punch, a palm and a kick in turn. +5% basic attack damage per point.', None, True)
a('speed', 'Quick Hands', 'clock', (0, 1), 'topaz', [('attackSpeed', M, .03)], '+3% basic attack speed per point.', ['root'])
a('reach', 'Long Stance', 'range', (1, 1), 'topaz', [('attackRange', M, .04), ('attackArc', A, 6)], '+4% basic attack range per point and +6° wider blows.', ['root'], maxp=15)
a('keen', 'Pressure Points', 'target', (2, 1), 'ruby', [('basicCrit', A, .012)], '+1.2% crit chance for your basic attack per point.', ['root'], True, maxp=25)
a('more', 'Hundred Fists', 'fist', (0, 2), 'diamond', [('extraHits', A, .06)], '+6% chance per point that a blow lands twice (over 100%: always, and the rest is a chance of a third).', ['speed'], True)
a('thrift', 'Economy of Motion', 'mana', (1, 2), 'amethyst', [('manaCost', M, -.03)], 'Your basic attack costs 3% less mana per point (shrinks more and more slowly).', ['reach'])
a('impact', 'Shockwave', 'burst', (2, 2), 'onyx', [('splash', A, .12)], 'Each hit bursts around the monster: +0.12 m per point (half damage).', ['keen'], True, maxp=15)
for k, (f, nm, g, req, d) in enumerate((('ember_fists', 'Ember Fists', 'ruby', 'more', 'All its damage is fire. Crits set monsters on fire.'), ('frost_palms', 'Frost Palms', 'sapphire', 'thrift', 'All its damage is cold. Crits chill.'), ('mountain_fists', 'Mountain Fists', 'onyx', 'impact', 'Slower and heavier: all its damage is seismic. Crits quake.'))):
    a('form_' + f, nm, K(f), (k, 3), g, [], f'New form of your basic attack (with empty hands): {d} Once learned, choose it with "Use this attack".', [req], base=4, maxp=1, unlockAttack=f)
a('master', 'Way of the Fist', 'crown', (1, 4), 'diamond', [('attackDamage', M, .04), ('attackSpeed', M, .02)], '+4% basic attack damage and +2% basic attack speed per point.', ['form_frost_palms'], True, base=3)
print('the Monk, 4 attacks, Qi-Burst, 5 unarmed skills and their trees')
