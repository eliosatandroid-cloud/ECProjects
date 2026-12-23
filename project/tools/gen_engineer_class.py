"""v37: writes the Engineer (class, skills, trees), the hammer attack with its forms, the hammers and the skill Ground Slam:   python3 tools/gen_engineer_class.py
It replaces edits made to these files by hand. The Engineer's model: tools/gen_engineer.py."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
def put(folder, d): json.dump(d, open(os.path.join(D, folder, d['id'] + '.json'), 'w'), indent=2, ensure_ascii=False)
M, A = 'mult', 'add'
# ------------------------------------------------------------------ class
put('classes', {'id': 'engineer', 'order': 8, 'name': 'Engineer', 'title': 'Hammer and gears', 'model': 'hero_engineer',
    'description': 'A builder with a heavy hammer. Tower Overdrive sends every tower around him beyond its limits, and his dodge patches them up.',
    'basic': 'hammer_blow', 'items': {'mainHand': 'hammer'}, 'stats': {'maxHp': 175, 'hpRegen': 2.2, 'moveSpeed': 5.4, 'armour': 6, 'maxMana': 75, 'manaRegen': 4.2}})
# ------------------------------------------------------------------ attacks
def blow(id_, name, icon, ty, dmg, cd, color, mana, desc, **k):
    put('skills', {'id': id_, 'name': name, 'icon': icon, 'type': 'melee', 'damage': dmg, 'damageType': ty, 'cooldown': cd, 'range': 1.95, 'arc': 110, 'knockback': 0.8, 'color': color, 'anim': ['swing_dual', 'hammer_blow'], 'sound': 'thud',
        'critChance': 0.05, 'critMultiplier': 1.5, 'description': desc, 'mana': mana, 'attack': True, 'school': 'attack', **k})
blow('hammer_blow', 'Hammer Blow', '🔨', 'physical', 21, 0.8, '#e8d2a8', 1.8, 'A heavy blow at arm\'s length: slower and shorter than a sword cut, but harder. Hammers shake the ground for seismic damage as well.', like='slash')
blow('tremor_blow', 'Tremor Blow', '🌋', 'seismic', 25, 0.95, '#d9a35b', 2.6, 'A blow that goes into the ground. All its damage is seismic; crits quake.', form='hammer_blow', arc=130)
blow('forge_blow', 'Forge Blow', '🔥', 'fire', 22, 0.8, '#ff9a4a', 2.4, 'A red-hot hammer head. Crits set monsters on fire.', form='hammer_blow')
blow('arc_hammer', 'Arc Hammer', '⚡', 'lightning', 20, 0.74, '#fff08a', 2.4, 'Coils in the hammer head let sparks fly. Crits shock.', form='hammer_blow')
# ------------------------------------------------------------------ hammers (kind "hammer"; maces count as light hammers)
def item(id_, name, icon, kind, two, attack, stats, desc, lvl, **k):
    put('items', {'id': id_, 'name': name, 'icon': icon, 'kind': kind, 'slot': 'mainHand', 'twoHanded': two, 'model': 'item_' + id_, 'grip': {'pos': [0, 0, 0], 'rot': [0, 0, -90]}, **({} if two else {'offHand': True}), 'attack': attack,
        'stats': [{'stat': s, 'mode': m, 'value': v} for s, m, v in stats], 'description': desc, 'minDropLevel': lvl, **k})
item('hammer', "Smith's Hammer", '🔨', 'hammer', False, 'hammer_blow', [('gainPhysicalSeismic', A, .2), ('seismicDamage', M, .1)], 'A one-handed hammer: slower and shorter than a sword, but it hits harder, and every blow shakes the ground for seismic damage.', 1)
item('quake_hammer', 'Quakestone Hammer', '🪨', 'hammer', False, 'hammer_blow', [('attackDamage', M, .1), ('attackSpeed', M, -.05), ('gainPhysicalSeismic', A, .35), ('seismicDamage', M, .18)], 'A one-handed hammer with a head of living stone. It trembles in the hand; the ground trembles with it.', 9)
item('mace', 'Mace', '🔨', 'mace', False, 'slash', [('armourPierce', A, .15), ('gainPhysicalSeismic', A, .05)], 'A one-handed flanged mace: knocks enemies back and punches through armour. Counts as a hammer for hammer skills.', 3)
item('morning_star', 'Morning Star', '🔨', 'mace', False, 'slash', [('attackDamage', M, .18), ('attackSpeed', M, -.1), ('armourPierce', A, .1), ('gainPhysicalSeismic', A, .08)], 'Half sword, half hammer: the reach of a sword, a little slower, but harder. It also works for hammer skills, with a small seismic bonus.', 6)
item('war_hammer', 'War Hammer', '🔨', 'hammer', True, 'hammer_blow', [('attackDamage', M, .3), ('attackRange', M, .48), ('attackArc', A, 50), ('attackSpeed', M, -.16), ('manaCost', M, .15), ('gainPhysicalSeismic', A, .3), ('seismicDamage', M, .15)], 'A huge two-handed hammer: much more damage, area and knockback than a sword, and a strong seismic shock, but very slow swings and skills cost more mana.', 5)
item('thunder_maul', 'Thunder Maul', '⚡', 'hammer', True, 'hammer_blow', [('attackDamage', M, .27), ('attackRange', M, .42), ('attackArc', A, 44), ('attackSpeed', M, -.16), ('manaCost', M, .2), ('convertPhysicalLightning', A, .5), ('gainPhysicalSeismic', A, .15)], 'A storm-bound hammer: 50% of its physical damage becomes lightning, and the ground shakes too. Huge hits, huge area, very slow, and costly in mana.', 15)
# ------------------------------------------------------------------ skills
put('skills', {'id': 'slam', 'name': 'Ground Slam', 'icon': '⛏', 'type': 'wave', 'damage': 30, 'damageType': 'physical', 'also': {'type': 'seismic', 'share': .6}, 'cooldown': 7, 'mana': 14, 'range': 7, 'width': 1.6, 'widthEnd': 3.2, 'ahead': .8, 'delay': .24, 'waveTime': .42,
    'knockback': 1.2, 'stun': .4, 'epicentre': 2.4, 'faultTime': 3, 'resoMax': 8, 'color': '#e0a860', 'weapon': ['hammer'], 'anim': ['slam'], 'sound': 'thud', 'critChance': .05, 'critMultiplier': 1.6,
    'description': 'Slam your hammer into the ground (needs a hammer, mace or morning star): a shockwave runs 7 m forward and strikes everything on its way for physical and seismic damage, with a short stun.', 'tags': ['Attack', 'Melee', 'Hammer', 'Area', 'Stun'], 'active': True, 'school': 'attack'})
put('skills', {'id': 'tower_overdrive', 'name': 'Tower Overdrive', 'icon': '⚙', 'type': 'overdrive', 'radius': 7, 'duration': 6, 'cooldown': 22, 'mana': 24, 'delay': .38, 'overdrive': {'damage': .2, 'rate': .2, 'turn': .5, 'armour': 20, 'resist': .12, 'guard': 3, 'chainMax': 6},
    'color': '#ffcf5a', 'weapon': [], 'anim': ['overdrive'], 'sound': 'summon', 'active': True, 'school': 'spell', 'tags': ['Spell', 'Buff', 'Towers', 'Area', 'Duration'],
    'description': 'Stand wide, raise your hammer and send out a nova (7 m). For 6 s every tower it reaches deals 20% more damage, fires 20% faster and turns 50% faster; for the first 3 s it also has 20 armour and 12% resistance to everything.'})
put('skills', {'id': 'quick_fix', 'name': 'Quick Fix', 'icon': '🔧', 'type': 'quickfix', 'movement': 'engineer', 'damageType': 'fire', 'color': '#ffb347', 'sound': 'dash', 'damage': 24, 'distance': 4.8, 'duration': .22, 'cooldown': 7, 'mana': 10, 'radius': 2.4, 'fuse': .55, 'kb': 1.3, 'fixRadius': 4, 'fix': .06, 'juryTime': 4,
    'description': 'Your dodge (Engineer). Dash away and leave a scrap charge that blows up behind you; where you stop, every tower within 4 m is repaired by 6% of its health.', 'school': 'both', 'tags': ['Attack', 'Spell', 'Dodge', 'Fire', 'Towers']})
# ------------------------------------------------------------------ trees
for f in os.listdir(os.path.join(D, 'skilltree')):
    if f.startswith(('act_slam', 'act_tower_overdrive', 'mv_fix', 'atk_engineer')): os.remove(os.path.join(D, 'skilltree', f))
def node(id_, branch, name, icon, pos, gem, eff, desc, req=None, maxp=None, base=1, growth=1.35, **k):
    d = {'id': id_, 'branch': branch, 'name': name, 'icon': icon, 'pos': list(pos), 'cost': {'gem': gem, 'base': base, 'growth': growth}, 'effects': [{'stat': s, 'mode': m, 'perPoint': v} for s, m, v in eff], 'description': desc}
    if maxp: d['maxPoints'] = maxp
    if req: d['requires'] = req
    put('skilltree', {**d, **k})
ENG = {'classes': ['engineer']}
def branch(sid, pre, common, mana_text):
    def n(key, name, icon, pos, gem, eff, desc, req=None, mana=0, **k):
        e = [(f'skill_{sid}_{s}', A, v) for s, v in eff] + ([(f'skill_{sid}_mana', A, mana)] if mana else [])
        node(pre + ('_' + key if key else ''), sid, name, icon, pos, gem, e, desc + (f' Each point: {mana_text} {mana * 100:g}% more mana.' if mana else ''), [pre + ('_' + r if r else '') for r in req] if req else None, tab='active', **common, **k)
    return n
n = branch('slam', 'act_slam', {}, 'the skill costs')
n('', 'Ground Slam', '⛏', (1, 0), 'onyx', [], 'Learn Ground Slam: slam your hammer into the ground (needs a hammer, mace or morning star). A shockwave runs 7 m forward and strikes everything on its way for physical and seismic damage, with a short stun.', base=3, maxp=1, unlockActive='slam')
n('power', 'Empower', '💥', (0, 1), 'diamond', [('damage', .1)], '+10% skill damage per point.', [''], .03)
n('haste', 'Haste', '⏱', (1, 1), 'topaz', [('cooldown', -.05)], 'The skill recharges 5% faster per point (shrinks more and more slowly).', [''])
n('3', 'Long Fissure', '📏', (2, 1), 'onyx', [('area', .08)], 'The shockwave runs 8% further and wider per point.', [''], maxp=15)
n('crit', 'Precision', '🎯', (0, 2), 'ruby', [('crit', .02)], '+2% critical strike chance for this skill per point (up to 10 points).', ['power'], maxp=10)
n('focus', 'Focus', '🔷', (1, 2), 'amethyst', [('mana', -.05)], 'The skill costs 5% less mana per point (shrinks more and more slowly).', ['haste'])
n('ailment', 'Staggering Blows', '💫', (2, 2), 'onyx', [('ailment', .1), ('stun', .1)], 'The stun of the wave lasts 10% longer, and critical hits stun and quake 10% harder, per point (up to 10 points).', ['3'], maxp=10)
n('critdmg', 'Brutality', '💢', (0, 3), 'ruby', [('critDamage', .1)], '+10% critical strike damage for this skill per point (up to 10 points).', ['crit'], maxp=10)
n('echo', 'Aftershock', '📳', (1, 3), 'onyx', [('echo', .08)], '+8% chance per point that a second wave follows the first, 60% as strong (over 100%: always, and the rest is a chance of a third).', ['focus'], .03, maxp=25)
n('fork', 'Split Earth', '🔱', (2, 3), 'topaz', [('fork', .1)], '+10% chance per point that the ground splits: two more waves run out to the left and right, 60% as strong (up to 10 points).', ['ailment'], .02, maxp=10)
n('epic', 'Epicentre', '🎇', (0, 4), 'diamond', [('epic', .06)], 'Monsters within 2.4 m of where the hammer lands take up to 6% more damage per point: the closer, the more (up to 20 points).', ['critdmg'], maxp=20)
n('reso', 'Resonance', '🔔', (1, 4), 'amethyst', [('reso', .05)], 'Every monster a Ground Slam strikes shortens its recharge by 0.05 s per point (the first 8 monsters count; up to 10 points).', ['echo'], maxp=10)
n('fault', 'Fault Line', '🌋', (2, 4), 'onyx', [('fault', .04)], 'The ground stays split for 3 s: monsters on it are slowed by 30% and take 4% of the Ground Slam\'s damage a second, as seismic damage, per point (up to 15 points).', ['fork'], .02, maxp=15)
n('master', 'Mastery', '👑', (1, 5), 'diamond', [('damage', .06), ('cooldown', -.02)], '+6% skill damage and 2% faster recharge per point.', ['epic', 'reso', 'fault'], base=3)
n = branch('tower_overdrive', 'act_tower_overdrive', ENG, 'the spell costs')
n('', 'Tower Overdrive', '⚙', (1, 0), 'topaz', [('power', .05), ('duration', .04), ('area', .03), ('cooldown', .02)], 'Stand wide, raise your hammer and send out a nova (7 m): for 6 s every tower it reaches hits 20% harder, fires 20% faster and turns 50% faster, and for the first half of that time has 20 armour and 12% resistance to everything. Every point: all these bonuses 5% stronger, 4% longer and a 3% wider nova, but it recharges 2% slower.', None, .05, base=2, unlockActive='tower_overdrive')
n('volt', 'High Voltage', '💥', (0, 1), 'ruby', [('volt', .03)], 'Overdriven towers deal 3% more damage per point.', [''], .03)
n('caps', 'Rapid Capacitors', '🔋', (1, 1), 'topaz', [('cooldown', -.1)], 'The spell recharges 10% faster per point (shrinks more and more slowly), but it is a hungry upgrade.', [''], .15, maxp=20)
n('plate', 'Hardened Plating', '🛡', (2, 1), 'onyx', [('plate', 4), ('guard', .04)], '+4 armour for overdriven towers per point, and the armour and resistance last 4% longer.', [''], .02)
n('gears', 'Oiled Gears', '⏱', (0, 2), 'topaz', [('gears', .025)], 'Overdriven towers fire 2.5% faster and turn 3.75% faster per point.', ['volt'], .03)
n('jolt', 'Static Discharge', '⚡', (1, 2), 'topaz', [('jolt', 14)], 'The nova also shocks every monster it passes: 14 lightning damage per point (raised by your spell and lightning bonuses).', ['caps'], .03)
n('ward', 'Grounding', '🔰', (2, 2), 'sapphire', [('ward', .015), ('guard', .04)], '+1.5% resistance to every damage type for overdriven towers per point, and the armour and resistance last 4% longer (up to 20 points).', ['plate'], .02, maxp=20)
n('crit', 'Calibrated Sights', '🎯', (0, 3), 'diamond', [('crit', .015)], '+1.5% critical hit chance for overdriven towers per point (up to 20 points).', ['gears'], .02, maxp=20)
n('chain', 'Chain Reaction', '🔗', (1, 3), 'amethyst', [('chain', .15)], 'When an overdriven tower kills a monster, its Overdrive goes on 0.15 s longer per point (at most 6 s more per cast; up to 10 points).', ['jolt'], .03, maxp=10)
n('mend', 'Self-Repair', '💚', (2, 3), 'emerald', [('mend', .004)], 'Overdriven towers mend 0.4% of their health a second per point (up to 15 points).', ['ward'], .02, maxp=15)
n('master', 'Grand Design', '👑', (1, 4), 'topaz', [('power', .06), ('duration', .03)], 'Every bonus of the Overdrive 6% stronger and 3% longer per point.', ['crit', 'chain', 'mend'], .04, base=3)
n = branch('quick_fix', 'mv_fix', {**ENG, 'movement': True}, 'the dodge costs')
n('', 'Quick Fix', '🔧', (1, 0), 'emerald', [('fix', .01)], 'Your dodge button (always known; needs no weapon). +1% of their health repaired on the towers around you per point.', None, .03)
n('cd', 'Quick Recovery', '⏱', (0, 1), 'topaz', [('cooldown', -.05)], 'Recharges 5% faster per point (shrinks more and more slowly).', [''], .02)
n('scrap', 'Scrap Charge', '💣', (1, 1), 'ruby', [('damage', .15)], 'The charge you leave behind deals 15% more damage per point.', [''], .03)
n('reach', 'Long Arms', '⭕', (2, 1), 'onyx', [('reach', .06)], 'You repair towers 6% further away per point.', [''], .02, maxp=15)
n('far', 'Spring Boots', '🏃', (0, 2), 'topaz', [('distance', .06)], '+6% dash distance per point.', ['cd'], .02, maxp=15)
n('blast', 'Bigger Barrel', '💥', (1, 2), 'onyx', [('area', .06)], 'The blast of the charge is 6% wider per point.', ['scrap'], .02, maxp=15)
n('jury', 'Jury-Rigged', '⚙', (2, 2), 'topaz', [('jury', .02)], 'The towers you patch up also fire 2% faster per point for 4 s (up to 15 points).', ['reach'], .03, maxp=15)
n('master', 'Master Mechanic', '👑', (1, 3), 'emerald', [('fix', .01), ('damage', .06), ('cooldown', -.02)], '+1% repair, +6% blast damage and 2% faster recharge per point.', ['far', 'blast', 'jury'], .04, base=3)
MC = ('attackManaCost', A, .05); T = ' Each point: your basic attack costs +0.05 mana.'; p = 'atk_engineer'
def a(key, name, icon, pos, gem, eff, desc, req=None, mana=False, **k): node(f'{p}_{key}', 'attack', name, icon, pos, gem, eff + ([MC] if mana else []), desc + (T if mana else ''), [f'{p}_{r}' for r in req] if req else None, **ENG, **k)
a('root', 'Hammer Blow', '🔨', (1, 0), 'diamond', [('attackDamage', M, .05)], 'Your basic attack, from your hammer: a heavy blow at arm\'s length. +5% basic attack damage per point.', None, True)
a('speed', 'Steady Rhythm', '⏱', (0, 1), 'topaz', [('attackSpeed', M, .03)], '+3% basic attack speed per point.', ['root'])
a('reach', 'Longer Handle', '📏', (1, 1), 'topaz', [('attackRange', M, .04), ('attackArc', A, 6)], '+4% basic attack range per point and +6° wider swings.', ['root'], maxp=15)
a('keen', 'Weak Spots', '🎯', (2, 1), 'ruby', [('basicCrit', A, .012)], '+1.2% crit chance for your basic attack per point.', ['root'], True, maxp=25)
a('more', 'Hammer and Anvil', '⚔', (0, 2), 'diamond', [('extraHits', A, .06)], '+6% chance per point that a blow lands twice (over 100%: always, and the rest is a chance of a third).', ['speed'], True)
a('thrift', 'Economy of Motion', '🔷', (1, 2), 'amethyst', [('manaCost', M, -.03)], 'Your basic attack costs 3% less mana per point (shrinks more and more slowly).', ['reach'])
a('impact', 'Shockwave', '💥', (2, 2), 'onyx', [('splash', A, .12)], 'Each hit bursts around the monster: +0.12 m per point (half damage).', ['keen'], True, maxp=15)
for k, (f, nm, ic, g, req, d) in enumerate((('forge_blow', 'Forge Blow', '🔥', 'ruby', 'more', 'A red-hot hammer head. Crits set monsters on fire.'), ('tremor_blow', 'Tremor Blow', '🌋', 'onyx', 'thrift', 'All its damage is seismic. Crits quake.'), ('arc_hammer', 'Arc Hammer', '⚡', 'topaz', 'impact', 'Sparks fly from the hammer head. Crits shock.'))):
    a('form_' + f, nm, ic, (k, 3), g, [], f'New form of your basic attack (with a hammer): {d} Once learned, choose it with "Use this attack".', [req], base=4, maxp=1, unlockAttack=f)
a('master', 'Master Smith', '👑', (1, 4), 'diamond', [('attackDamage', M, .04), ('attackSpeed', M, .02)], '+4% basic attack damage and +2% basic attack speed per point.', ['form_tremor_blow'], True, base=3)
