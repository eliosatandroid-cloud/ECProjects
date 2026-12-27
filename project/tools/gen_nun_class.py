"""v49: writes the Nun (class, skills, trees), the attack with a holy cross and its forms, the crosses and the three holy skills:   python3 tools/gen_nun_class.py
It replaces edits made to these files by hand. The Nun's model and the crosses' models: tools/gen_nun.py. The rules: js/holy.js."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
def put(folder, d): json.dump(d, open(os.path.join(D, folder, d['id'] + '.json'), 'w'), indent=2, ensure_ascii=False)
M, A, LESS = 'mult', 'add', 'less'
I, K = lambda n: f'art/icons/set/{n}.svg', lambda n: f'art/icons/skills/{n}.svg'
# ------------------------------------------------------------------ class
put('classes', {'id': 'nun', 'order': 9, 'name': 'Nun', 'title': 'Cross and prayer', 'model': 'hero_nun',
    'description': 'Heals, cleanses and strikes with holy spells. Her Sanctuary plants the heavy cross in the ground, where it heals friends, mends towers and beats back monsters.',
    'basic': 'holy_smite', 'items': {'mainHand': 'holy_cross'}, 'stats': {'maxHp': 155, 'hpRegen': 2.4, 'moveSpeed': 5.4, 'armour': 4, 'maxMana': 95, 'manaRegen': 5},
    'bonus': {'name': 'Pure Heart', 'icon': I('venom_drop'), 'text': 'Immune to poison: poison damage and poison ailments do nothing to you.', 'immune': ['poison']}})
# ------------------------------------------------------------------ attacks
def blow(id_, name, ty, dmg, cd, color, mana, desc, **k):
    put('skills', {'id': id_, 'name': name, 'icon': K(id_), 'type': 'melee', 'damage': dmg, 'damageType': ty, 'cooldown': cd, 'range': 2.1, 'arc': 125, 'knockback': .6, 'color': color, 'anim': ['swing_dual', 'cross_swing', 'hammer_blow'], 'sound': 'thud',
        'critChance': .05, 'critMultiplier': 1.5, 'description': desc, 'mana': mana, 'attack': True, 'school': 'both', **k})
blow('holy_smite', 'Holy Smite', 'physical', 18, .74, '#ffe9b0', 1.8, 'A swing with a holy cross. Both Attack Mastery and Spell Mastery help it.', like='slash')
blow('radiant_smite', 'Radiant Smite', 'arcane', 18, .74, '#e6d2ff', 2.4, 'The cross shines as it falls. All its damage is arcane; crits disrupt.', form='holy_smite')
blow('censer_swing', 'Censer Swing', 'fire', 18, .74, '#ffb060', 2.4, 'A swing wrapped in the fire of a censer. Crits set monsters on fire.', form='holy_smite', arc=150)
blow('bell_toll', 'Bell Toll', 'seismic', 21, .88, '#e0c080', 2.6, 'A blow that rings through the ground like a great bell. All its damage is seismic; crits quake.', form='holy_smite')
put('skills', {'id': 'bare_hands', 'name': 'Bare Hands', 'icon': K('bare_hands'), 'type': 'melee', 'damage': 8, 'damageType': 'physical', 'cooldown': .55, 'range': 1.35, 'arc': 90, 'knockback': .25, 'color': '#ffe2cc', 'anim': ['palm_strike'], 'sound': 'swing', 'critChance': .05, 'critMultiplier': 1.5,
    'description': 'A slap with the open hand, while your weapon is elsewhere. Weak, but it costs no mana.', 'mana': 0, 'attack': True, 'school': 'attack'})
# ------------------------------------------------------------------ the crosses (kind "cross": a melee weapon and a holy one)
def item(id_, name, two, stats, desc, lvl, **k):
    put('items', {'id': id_, 'name': name, 'icon': '✝', 'kind': 'cross', 'slot': 'mainHand', 'twoHanded': two, 'model': 'item_' + id_, 'grip': {'pos': [-.2, -.06, 0] if two else [0, 0, 0], 'rot': [0, 0, -90]}, **({} if two else {'offHand': True}), 'attack': 'holy_smite',
        'stats': [{'stat': s, 'mode': m, 'value': v} for s, m, v in stats], 'description': desc, 'minDropLevel': lvl, **k})
HEAVY = 'Two hands; it can also be carried on the back.'
# v52: the two blows of a great cross, picked at random. time: seconds the blow takes (shorter with a lot of attack speed), at: when it lands (0..1 of it; keep it in step with the animation)
BLOWS = {'blows': [{'kind': 'chop', 'anim': 'cross_chop', 'time': .98, 'at': .57, 'arc': 70, 'range': 1.1, 'damage': 1.25}, {'kind': 'sweep', 'anim': 'cross_sweep', 'time': .95, 'at': .52, 'arc': 150, 'kb': 1.35}]}
item('holy_cross', 'Heavy Holy Cross', True, [('attackDamage', M, .3), ('attackSpeed', LESS, .34), ('attackRange', M, .12), ('attackArc', A, 20), ('gainPhysicalSeismic', A, .15), ('gainPhysicalArcane', A, .15), ('maxMana', A, 10)], f'A great cross of white stone, bound in gold: slow to swing, but every blow brings a little seismic and arcane damage with it. {HEAVY}', 2, **BLOWS)
item('sunfire_cross', 'Sunfire Cross', True, [('attackDamage', M, .28), ('attackSpeed', LESS, .36), ('attackRange', M, .12), ('attackArc', A, 20), ('gainPhysicalFire', A, .45), ('fireDamage', A, .15), ('fireCritPower', A, .2), ('manaCost', M, .1)], f'A flame burns where its arms meet: a lot of extra fire damage, stronger fire spells and longer burning. {HEAVY}', 9, **BLOWS)
item('bulwark_cross', 'Bulwark Cross', True, [('attackDamage', M, .15), ('attackSpeed', LESS, .38), ('attackRange', M, .12), ('attackArc', A, 20), ('critGuard', A, .5), ('armour', A, 10), ('maxHp', A, 25), ('gainPhysicalSeismic', A, .1)], f'As much a shield as a weapon: while you hold it, monsters are only half as likely to land a critical hit on you. Armour and health on top. {HEAVY}', 7, **BLOWS)
item('hand_cross', 'Pilgrim\'s Cross', False, [('gainPhysicalArcane', A, .12), ('spellDamage', A, .08), ('manaRegen', A, .4)], 'A small cross for one hand. It counts as holy for spells, but it is too light for Sanctuary or White Fire.', 3)
# ------------------------------------------------------------------ skills
put('skills', {'id': 'sanctuary', 'name': 'Sanctuary', 'icon': K('sanctuary'), 'awayIcon': 'art/icons/set/cycle.svg', 'type': 'sanctuary', 'movement': 'nun', 'weapon': ['twoHandHoly'], 'damageType': 'seismic', 'color': '#ffe9a8', 'sound': 'swing', 'anim': ['cross_plant'],
    'damage': 13, 'arcane': 1, 'kb': .35, 'radius': 4.2, 'pulse': 1, 'healShare': .02, 'healFlat': 3, 'mend': .012, 'drain': 6, 'regenSlow': .6, 'regenSlowLeast': .3, 'mana': 10, 'cooldown': 7, 'delay': .77, 'cast': 1.2, 'ahead': .95, 'flySpeed': 16, 'flyWidth': 1.1, 'flyKb': .8, 'dazeTime': .8, 'catchTime': 1.5, 'fling': {'at': .24, 'spin': .72, 'radius': 3.6, 'damage': 1.1, 'seismic': .7, 'perPoint': .1, 'perMetre': .08, 'most': 20, 'kb': 1.3}, 'invuln': .9, 'school': 'spell', 'tags': ['Spell', 'Dodge', 'Holy', 'Area', 'Heal', 'Seismic', 'Arcane', 'Towers'],
    'description': 'Your dodge (Nun, with a two-handed holy cross in your hands or on your back). Heave the cross up and ram it into the ground (about a second; nothing can hurt you until it stands): once a second it heals friends, mends towers and strikes monsters within 4.2 m for seismic and arcane damage, pushing them back a little. It drains 6 mana a second, and your mana comes back 60% slower meanwhile. Press again to call the cross back (it comes by itself when your mana runs out): you stand still until it is in your hands, and it strikes every monster on its way as hard as a blow with it. Taken from your hands, it leaves you unarmed until then.'})
put('skills', {'id': 'healing_light', 'name': 'Healing Light', 'icon': K('healing_light'), 'type': 'healnova', 'radius': 5.5, 'share': .1, 'flat': 16, 'cooldown': 11, 'mana': 24, 'lingerTime': 5, 'shieldMax': .3, 'shieldTime': 8, 'color': '#ffe9a0', 'weapon': ['holy'], 'anim': ['cross_raise', 'cast_summon'], 'sound': 'heal', 'active': True, 'school': 'spell',
    'tags': ['Spell', 'Holy', 'Heal', 'Area', 'Nova'], 'description': 'A nova of warm light (5.5 m) heals you, your friends and your mercenaries for 10% of their health + 16 (needs a holy weapon).'})
put('skills', {'id': 'purify', 'name': 'Purify', 'icon': K('purify'), 'type': 'cleanse', 'radius': 6, 'cooldown': 12, 'mana': 16, 'swiftTime': 4, 'weakTime': 4, 'color': '#bfe8ff', 'weapon': ['holy'], 'anim': ['cross_raise', 'cast_summon'], 'sound': 'heal', 'active': True, 'school': 'spell',
    'tags': ['Spell', 'Holy', 'Area', 'Nova', 'Duration'], 'description': 'A nova of clear light (6 m) washes every ailment off heroes: burns, poison, chill, shock, weakness and roots. Jammed towers work again (needs a holy weapon).'})
put('skills', {'id': 'white_fire', 'name': 'White Fire', 'icon': K('white_fire'), 'type': 'whitefire', 'damage': 30, 'damageType': 'arcane', 'also': {'type': 'fire', 'share': .8}, 'radius': 4.4, 'range': 3.6, 'ringTime': .35, 'delay': .3, 'ahead': .7, 'blindTime': .8, 'emberTime': 3, 'cooldown': 8, 'mana': 18, 'knockback': .6, 'color': '#fff4d8', 'weapon': ['twoHandHoly'], 'anim': ['slam'], 'sound': 'thud',
    'critChance': .05, 'critMultiplier': 1.6, 'active': True, 'school': 'attack', 'tags': ['Attack', 'Melee', 'Holy', 'Area', 'Fire', 'Arcane'], 'description': 'Slam the heavy cross into the ground (needs a two-handed holy cross): a ring of white fire bursts out 4.4 m to every side and strikes everything it passes for arcane and fire damage.'})
# ------------------------------------------------------------------ trees
for f in os.listdir(os.path.join(D, 'skilltree')):
    if f.startswith(('act_healing_light', 'act_purify', 'act_white_fire', 'mv_sanct', 'atk_nun')): os.remove(os.path.join(D, 'skilltree', f))
def node(id_, branch, name, icon, pos, gem, eff, desc, req=None, maxp=None, base=1, growth=1.35, **k):
    d = {'id': id_, 'branch': branch, 'name': name, 'icon': icon if '/' in icon else I(icon), 'pos': list(pos), 'cost': {'gem': gem, 'base': base, 'growth': growth}, 'effects': [{'stat': s, 'mode': m, 'perPoint': v} for s, m, v in eff], 'description': desc}
    if maxp: d['maxPoints'] = maxp
    if req: d['requires'] = req
    put('skilltree', {**d, **k})
NUN = {'classes': ['nun']}
def branch(sid, pre, common, mana_text):
    def n(key, name, icon, pos, gem, eff, desc, req=None, mana=0, **k):
        e = [(f'skill_{sid}_{s}', A, v) for s, v in eff] + ([(f'skill_{sid}_mana', A, mana)] if mana else [])
        node(pre + ('_' + key if key else ''), sid, name, icon, pos, gem, e, desc + (f' Each point: {mana_text.format(f"{mana * 100:g}")}' if mana else ''), [pre + ('_' + r if r else '') for r in req] if req else None, tab='active', **common, **k)
    return n
HASTE = ('haste', 'Haste', 'clock', (1, 1), 'topaz', [('cooldown', -.05)], 'The skill recharges 5% faster per point (shrinks more and more slowly).', [''])
FOCUS = ('focus', 'Focus', 'mana', (1, 2), 'amethyst', [('mana', -.05)], 'The skill costs 5% less mana per point (shrinks more and more slowly).', ['haste'])
n = branch('healing_light', 'act_healing_light', {}, 'the skill costs {0}% more mana.')
n('', 'Healing Light', K('healing_light'), (1, 0), 'amethyst', [], 'Learn Healing Light: a nova of warm light (5.5 m) heals you, your friends and your mercenaries for 10% of their health + 16 (needs a holy weapon).', base=3, maxp=1, unlockActive='healing_light')
n('power', 'Mercy', 'heart', (0, 1), 'amethyst', [('heal', .1)], '+10% healing per point.', [''], .03)
n(*HASTE)
n('3', 'Wide Reach', 'range', (2, 1), 'ruby', [('area', .07)], 'The nova reaches 7% further per point.', [''], maxp=15)
n('linger', 'Lingering Light', 'sun', (0, 2), 'emerald', [('linger', .06)], 'Everyone healed goes on healing for 5 s: 6% of the heal more per point (up to 15 points).', ['power'], .02, maxp=15)
n(*FOCUS)
n('stone', 'Mending Stone', 'tower', (2, 2), 'onyx', [('stone', .012)], 'Towers in the light get 1.2% of their health back per point (up to 15 points).', ['3'], .03, maxp=15)
n('over', 'Overflowing Grace', 'shield_gold', (0, 3), 'diamond', [('over', .08)], 'Healing beyond full health becomes a shield for 8 s: 8% of it per point, up to 30% of your health (up to 12 points).', ['linger'], .02, maxp=12)
n('burn', 'Burning Light', 'spark', (2, 3), 'amethyst', [('burn', 9)], 'The light hurts monsters: 9 arcane damage per point, raised by your spell and arcane bonuses.', ['stone'], .03)
n('master', 'Mastery', 'crown', (1, 4), 'amethyst', [('heal', .06), ('cooldown', -.02)], '+6% healing and 2% faster recharge per point.', ['over', 'focus', 'burn'], base=3)
n = branch('purify', 'act_purify', {}, 'the skill costs {0}% more mana.')
n('', 'Purify', K('purify'), (1, 0), 'sapphire', [], 'Learn Purify: a nova of clear light (6 m) washes every ailment off heroes: burns, poison, chill, shock, weakness and roots. Jammed towers work again (needs a holy weapon).', base=3, maxp=1, unlockActive='purify')
n('grace', 'State of Grace', 'medic', (0, 1), 'sapphire', [('grace', .3)], 'No ailment sticks to the heroes and towers it reached for 0.3 s more per point (up to 20 points).', [''], .03, maxp=20)
n(*HASTE)
n('3', 'Wide Reach', 'range', (2, 1), 'ruby', [('area', .07)], 'The nova reaches 7% further per point.', [''], maxp=15)
n('relief', 'Relief', 'heart_green', (0, 2), 'emerald', [('relief', .01)], 'Every ailment it takes away also gives back 1% of your health per point, for three ailments at most (up to 15 points).', ['grace'], .02, maxp=15)
n(*FOCUS)
n('swift', 'Light Steps', 'boot', (2, 2), 'topaz', [('swift', .02)], 'Everyone it reaches walks 2% faster per point for 4 s (up to 15 points).', ['3'], .02, maxp=15)
n('dispel', 'Rebuke', 'eye', (1, 3), 'emerald', [('dispel', .02)], 'Monsters in the light lose their wards and deal 2% less damage per point for 4 s (up to 15 points).', ['focus'], .03, maxp=15)
n('master', 'Mastery', 'crown', (1, 4), 'sapphire', [('grace', .15), ('cooldown', -.03)], '0.15 s more protection from ailments and 3% faster recharge per point.', ['relief', 'dispel', 'swift'], base=3)
n = branch('white_fire', 'act_white_fire', {}, 'the skill costs {0}% more mana.')
n('', 'White Fire', K('white_fire'), (1, 0), 'ruby', [], 'Learn White Fire: slam the heavy cross into the ground (needs a two-handed holy cross). A ring of white fire bursts out 4.4 m to every side and strikes everything it passes for arcane and fire damage.', base=3, maxp=1, unlockActive='white_fire')
n('power', 'Empower', 'burst', (0, 1), 'amethyst', [('damage', .1)], '+10% skill damage per point.', [''], .03)
n(*HASTE)
n('3', 'Wide Ring', 'range', (2, 1), 'ruby', [('area', .07)], 'The ring runs 7% further per point.', [''], maxp=15)
n('crit', 'Precision', 'target', (0, 2), 'ruby', [('crit', .02)], '+2% critical strike chance for this skill per point (up to 10 points).', ['power'], maxp=10)
n(*FOCUS)
n('ailment', 'Searing Light', 'flame', (2, 2), 'ruby', [('ailment', .1)], 'Critical hits of the ring burn and disrupt 10% harder per point (up to 10 points).', ['3'], maxp=10)
n('critdmg', 'Judgement', 'impact', (0, 3), 'ruby', [('critDamage', .1)], '+10% critical strike damage for this skill per point (up to 10 points).', ['crit'], maxp=10)
n('echo', 'Second Ring', 'wave', (1, 3), 'amethyst', [('echo', .08)], '+8% chance per point that a second ring follows the first, 60% as strong (over 100%: always, and the rest is a chance of a third).', ['focus'], .03, maxp=25)
n('blind', 'Blinding Light', 'stun', (2, 3), 'topaz', [('blind', .04)], '+4% chance per point that the ring stuns what it strikes for 0.8 s (up to 15 points).', ['ailment'], .02, maxp=15)
n('embers', 'Hallowed Embers', 'volcano', (1, 4), 'ruby', [('embers', .04)], 'The ground burns white for 3 s and deals 4% of the ring\'s damage a second as fire damage per point (up to 15 points).', ['echo'], .02, maxp=15)
n('master', 'Mastery', 'crown', (1, 5), 'amethyst', [('damage', .06), ('cooldown', -.02)], '+6% skill damage and 2% faster recharge per point.', ['critdmg', 'embers', 'blind'], base=3)
n = branch('sanctuary', 'mv_sanct', {**NUN, 'movement': True}, 'the Sanctuary costs and drains {0}% more mana.')
n('', 'Sanctuary', K('sanctuary'), (1, 0), 'onyx', [('damage', .1)], 'Your dodge button (always known; needs a two-handed holy cross in your hands or on your back, else a plain sidestep). +10% damage of the pulses per point.', None, .05)
n('heal', 'Loving Hands', 'heart', (0, 1), 'emerald', [('heal', .1)], 'The pulses heal friends and mend towers 10% more per point.', [''], .05)
n('cd', 'Quick Recovery', 'clock', (1, 1), 'topaz', [('cooldown', -.05)], 'Recharges 5% faster per point once the cross is back (shrinks more and more slowly).', [''], .03)
n('area', 'Hallowed Ground', 'range', (2, 1), 'ruby', [('area', .06)], 'The pulses reach 6% further per point.', [''], .05, maxp=15)
n('mend', 'Mason\'s Blessing', 'tower', (0, 2), 'onyx', [('mend', .12)], 'The pulses mend towers 12% more per point.', ['heal'], .04)
n('drain', 'Quiet Prayer', 'meditate', (1, 2), 'amethyst', [('drain', -.05)], 'The cross drains 5% less mana per point (shrinks more and more slowly).', ['cd'])
n('breath', 'Steady Breath', 'wind', (1, 3), 'sapphire', [('breath', .02)], 'While the cross stands, your mana regeneration is slowed by 2% less per point: from 60% down to 30% (up to 15 points).', ['drain'], maxp=15)
n('push', 'Unshaken', 'fist', (2, 2), 'diamond', [('kb', .12)], 'The pulses push monsters back 12% harder per point (up to 15 points).', ['area'], .03, maxp=15)
n('shelter', 'Shelter', 'shield', (0, 3), 'diamond', [('shelter', .015)], 'Heroes beside the cross take 1.5% less damage per point (up to 15 points).', ['mend'], .05, maxp=15)
n('home', 'Homecoming', 'fast', (2, 3), 'amethyst', [('homecoming', .12)], 'The cross strikes 12% harder per point on its way back.', ['push'], .04)
n('daze', 'Blinding Return', 'stun', (2, 4), 'topaz', [('daze', .04), ('wake', .05)], 'On its way back the cross sweeps a path 5% wider per point, and has a 4% chance per point to stun what it strikes for 0.8 s (up to 15 points).', ['home'], .03, maxp=15)
n('master', 'Cathedral', 'crown', (1, 4), 'onyx', [('damage', .06), ('heal', .06), ('cooldown', -.02)], '+6% damage and healing of the pulses and 2% faster recharge per point.', ['shelter', 'drain', 'home'], .05, base=3)
n('fling', 'Wheel of Judgement', 'cycle', (3, 4), 'diamond', [('fling', 1)], 'Opens at 20 points in the Sanctuary tree. When the cross comes back, she does not just catch it: she flings it round in a full circle first, 3.6 m to every side, and turns its weight into a blow of physical and seismic damage. 8% harder for every metre it came (20 m at most), and 10% harder for each point after the first.', ['home'], .04, base=4, gateBranch=20)
n('step', 'Grace Descending', 'sun', (3, 3), 'emerald', [('step', 1)], 'Opens at 20 points in the Sanctuary tree. Press your dodge button again and you go to the cross, instead of the cross to you: you vanish in holy light and come down beside it, however far it is. The landing heals friends within 3.8 m by 8% of their health + 12, and shakes the ground for heavy seismic damage; healing and damage are 10% stronger for each point after the first. You cannot move or fight until you stand again (about a second). When your mana runs out, the cross still flies back to you by itself, with the Wheel of Judgement if you know it.', ['push'], .04, base=4, gateBranch=20)
MC = ('attackManaCost', A, .05); T = ' Each point: your basic attack costs +0.05 mana.'; p = 'atk_nun'
def a(key, name, icon, pos, gem, eff, desc, req=None, mana=False, **k): node(f'{p}_{key}', 'attack', name, icon, pos, gem, eff + ([MC] if mana else []), desc + (T if mana else ''), [f'{p}_{r}' for r in req] if req else None, **NUN, **k)
a('root', 'Holy Smite', K('holy_smite'), (1, 0), 'diamond', [('attackDamage', M, .05)], 'Your basic attack, from your holy cross: a wide, heavy swing. +5% basic attack damage per point.', None, True)
a('speed', 'Practised Hands', 'clock', (0, 1), 'topaz', [('attackSpeed', M, .03)], '+3% basic attack speed per point.', ['root'])
a('reach', 'Long Beam', 'range', (1, 1), 'topaz', [('attackRange', M, .04), ('attackArc', A, 6)], '+4% basic attack range per point and +6° wider swings.', ['root'], maxp=15)
a('keen', 'Righteous Aim', 'target', (2, 1), 'ruby', [('basicCrit', A, .012)], '+1.2% crit chance for your basic attack per point.', ['root'], True, maxp=25)
a('more', 'Twofold Blessing', 'swords', (0, 2), 'diamond', [('extraHits', A, .06)], '+6% chance per point that a blow lands twice (over 100%: always, and the rest is a chance of a third).', ['speed'], True)
a('thrift', 'Economy of Motion', 'mana', (1, 2), 'amethyst', [('manaCost', M, -.03)], 'Your basic attack costs 3% less mana per point (shrinks more and more slowly).', ['reach'])
a('impact', 'Shockwave', 'burst', (2, 2), 'onyx', [('splash', A, .12)], 'Each hit bursts around the monster: +0.12 m per point (half damage).', ['keen'], True, maxp=15)
for k, (f, nm, g, req, d) in enumerate((('censer_swing', 'Censer Swing', 'ruby', 'more', 'A swing wrapped in the fire of a censer. Crits set monsters on fire.'), ('radiant_smite', 'Radiant Smite', 'amethyst', 'thrift', 'All its damage is arcane. Crits disrupt.'), ('bell_toll', 'Bell Toll', 'onyx', 'impact', 'It rings through the ground: all its damage is seismic. Crits quake.'))):
    a('form_' + f, nm, K(f), (k, 3), g, [], f'New form of your basic attack (with a holy cross): {d} Once learned, choose it with "Use this attack".', [req], base=4, maxp=1, unlockAttack=f)
a('master', 'Hand of Heaven', 'crown', (1, 4), 'diamond', [('attackDamage', M, .04), ('attackSpeed', M, .02)], '+4% basic attack damage and +2% basic attack speed per point.', ['form_radiant_smite'], True, base=3)
# ------------------------------------------------------------------ v61: Wheel of Judgement: the cross comes in, goes once round with her, and is held (or put on her back). Times as in "fling": it turns from .148 to .593 of 1.62 s
def anim(id_, name, desc, tracks): json.dump({'id': id_, 'name': name, 'description': 'v61: ' + desc, 'duration': 1.62, 'full': True, 'tracks': {a: [{'t': r[0], 'rot': list(r[1:])} for r in rows] for a, rows in tracks.items()}}, open(os.path.join(D, 'animations', id_ + '.json'), 'w'), indent=1)
Z = lambda *rows: [(t, 0, 0, z) for t, z in rows]; A0, B0 = .148, .593
SPIN = {'root': [(0, 0, 20, 4), (.06, 0, 7, 17), (A0, 0, 0, 21), (B0, 0, 360, 15)], 'armR': [(0, -4, 4, 92), (.05, 0, 2, 90), (A0, 0, 0, 86), (B0, 0, 0, 84)], 'armL': [(0, -26, 0, -26), (.05, 0, -2, 90), (A0, 0, 0, 86), (B0, 0, 0, 84)], 'elbowR': Z((0, 4), (.05, 48), (A0, 20), (.25, 8), (B0, 8)), 'elbowL': Z((0, 18), (.05, 48), (A0, 26), (.25, 14), (B0, 14)),
    'legR': [(0, -14, 0, 18), (.08, 0, 0, -20), (A0, -8, 0, -22), (.26, -10, 0, 24), (.38, -10, 0, -22), (.49, -10, 0, 20), (B0, -8, 0, -20)], 'legL': [(0, 14, 0, -16), (.08, 0, 0, 18), (A0, 8, 0, 20), (.26, 10, 0, -20), (.38, 10, 0, 22), (.49, 10, 0, -20), (B0, 8, 0, 20)],
    'lift': [(0, 0, -.05, 0), (.08, 0, -.12, 0), (A0, 0, -.16, 0), (B0, 0, -.14, 0)], 'head': [(0, 0, -14, 4), (.08, 0, 0, -6), (A0, 0, 24, -4), (.4, 0, 20, -4), (B0, 0, 0, -6)], 'mainHand': Z((0, -96), (.05, -102), (A0, -158), (B0, -163))}
def ending(k): return {a: SPIN[a] + k.get(a, [(1, 0, 0, 0)]) for a in SPIN}
anim('cross_fling', 'Wheel of Judgement', 'the heavy cross comes in and its weight throws her round in a full circle, the cross stretched out before her; then she pulls it in and swings upright.', ending({'root': [(.7, 0, 367, 25), (.84, 0, 358, -6), (1, 0, 360, 0)], 'armR': [(.7, 0, 2, 93), (.84, 0, 1, 68), (1, 0, 0, 40)], 'armL': [(.7, 0, -2, 93), (.84, 0, -1, 68), (1, 0, 0, 40)], 'elbowR': Z((.7, 72), (.84, 64), (1, 45)), 'elbowL': Z((.7, 72), (.84, 64), (1, 45)),
    'legR': [(.72, 0, 0, -27), (.86, 0, 0, -8), (1, 0, 0, 0)], 'legL': [(.72, 0, 0, 24), (.86, 0, 0, 7), (1, 0, 0, 0)], 'lift': [(.72, 0, -.17, 0), (.86, 0, -.03, 0), (1, 0, 0, 0)], 'head': [(.72, 0, 0, -11), (.86, 0, 0, 4), (1, 0, 0, 0)], 'mainHand': Z((.7, -111), (1, -112))}))
anim('cross_fling_back', 'Wheel of Judgement (onto her back)', 'the same turn, and then she heaves the cross over her shoulder onto her back.', ending({'root': [(.7, 0, 364, 4), (.78, 0, 360, 22), (.89, 0, 360, -6), (1, 0, 360, 0)], 'armR': [(.7, -8, 0, 158), (.76, -10, 0, 164), (.88, -16, 0, 30), (1, 0, 0, 0)], 'armL': [(.7, 8, 0, 146), (.76, 10, 0, 150), (.88, 18, 0, 24), (1, 0, 0, 0)], 'elbowR': Z((.7, 96), (.76, 104), (.88, 40), (1, 45)), 'elbowL': Z((.7, 90), (.76, 98), (.88, 40), (1, 45)),
    'legR': [(.78, 0, 0, -24), (.9, 0, 0, -8), (1, 0, 0, 0)], 'legL': [(.78, 0, 0, 22), (.9, 0, 0, 7), (1, 0, 0, 0)], 'lift': [(.78, 0, -.15, 0), (.9, 0, -.03, 0), (1, 0, 0, 0)], 'head': [(.78, 0, 0, -10), (.9, 0, 0, 4), (1, 0, 0, 0)], 'mainHand': Z((.72, -128), (.88, -112), (1, -112))}))
anim('cross_land', 'Grace Descending', 'v78: she comes down out of the light with the cross over her head, lands on one knee and rams it into the ground, and slowly gets up with it. She lands at .17 of it ("step" > "fall" in data/skills/sanctuary.json).', {
    'lift': [(0, 0, 1.7, 0), (.17, 0, -.18, 0), (.27, 0, -.27, 0), (.55, 0, -.24, 0), (.78, 0, -.08, 0), (1, 0, 0, 0)], 'root': Z((0, 14), (.12, 8), (.17, -20), (.27, -24), (.55, -20), (.78, -6), (1, 0)), 'head': Z((0, -6), (.17, 4), (.27, -10), (.55, -8), (.72, 10), (1, 0)),
    'armR': [(0, 0, -6, 162), (.11, 0, -6, 158), (.17, 0, 4, 66), (.27, 0, 4, 58), (.55, 0, 4, 60), (.78, 0, 2, 60), (1, 0, 0, 40)], 'armL': [(0, 0, 6, 162), (.11, 0, 6, 158), (.17, 0, -4, 66), (.27, 0, -4, 58), (.55, 0, -4, 60), (.78, 0, -2, 60), (1, 0, 0, 40)], 'elbowR': Z((0, 54), (.17, 26), (.27, 36), (.55, 34), (.8, 56), (1, 45)), 'elbowL': Z((0, 54), (.17, 26), (.27, 36), (.55, 34), (.8, 56), (1, 45)),
    'legL': Z((0, 34), (.17, 60), (.27, 78), (.55, 74), (.78, 26), (1, 0)), 'legR': Z((0, -16), (.17, -30), (.27, -34), (.55, -32), (.78, -12), (1, 0)), 'kneeL': Z((0, -70), (.17, -58), (.27, -88), (.55, -84), (.78, -40), (1, -6)), 'kneeR': Z((0, -60), (.17, -48), (.27, -72), (.55, -68), (.78, -30), (1, -6)), 'mainHand': Z((0, -124), (.11, -122), (.17, -46), (.27, -40), (.55, -44), (.8, -96), (1, -112))})
print('the Nun, 4 crosses, 9 skills and their trees')
