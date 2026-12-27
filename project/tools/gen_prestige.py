#!/usr/bin/env python3
"""v63: the 36 prestige towers, one for each pair of the nine towers:   python3 tools/gen_prestige.py   (then node tools/build.js)
It writes data/towers/<id>.json (names, prices, numbers) and data/models/tower_<id>.json, the block of ice and what they shoot.
The rules: js/prestige.js, the pictures: js/prestigefx.js. Models: about 600 triangles each; +X is forward, the part with "socket": "turret" turns to the target."""
import json, os, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
I = lambda n: f'art/icons/set/{n}.svg'
C = {'arrow': '#d9c08a', 'rock': '#b8a58a', 'fire': '#ff7a2a', 'poison': '#7dff4d', 'arcane': '#b36bff', 'lightning': '#fff36b', 'ice': '#8fd8ff', 'healer': '#5fe08a', 'wall': '#a89f90'}
BASE = {t: json.load(open(os.path.join(D, 'towers', t + '.json')))['cost'] for t in C}
T = {}; ORDER = ['arrow', 'rock', 'fire', 'poison', 'arcane', 'lightning', 'ice', 'healer', 'wall']
UPN = {'damage': 'Damage', 'range': 'Range', 'rate': 'Firing rate', 'power': 'Power', 'hp': 'Thickness'}
def up(k, cost, name=None):
    if k == 'hp': return {'name': UPN[k], 'perLevel': .25, 'cost': {'base': round(cost / 12), 'growth': 1.12}}
    return {'name': name or UPN[k], 'perLevel': .1, 'cost': {'base': round(cost / 10), 'growth': 1.14}}
def sp(id_, name, icon, desc, cost=3, growth=1.5, **eff): return {'id': id_, 'name': name, 'icon': I(icon), 'description': desc, 'cost': {'base': cost, 'growth': growth}, 'effects': {k: v for k, v in eff.items() if k != 'max'}, **({'max': eff['max']} if 'max' in eff else {})}
def tower(id_, name, pair, cost, hp, icon, color, desc, attack, ups, specials, show=(), power=None, **k):
    a, b = pair; n = sum(9 - i - 1 for i in range(ORDER.index(a))) + ORDER.index(b) - ORDER.index(a)
    price = BASE[a] + BASE[b] # v64: as much as both its parents together (the game works it out from their prices of the moment; here it only shows)
    T[id_] = {'id': id_, 'order': 100 + n, 'prestige': [a, b], 'name': name, 'icon': I(icon), 'color': color, 'model': 'tower_' + id_, 'cost': price, 'hp': hp, **k, 'description': desc, 'attack': attack, **({'power': power} if power else {}),
              'upgrades': {u: up(u, cost) for u in ups}, 'specials': specials, 'show': [dict(zip(('name', 'key', 'unit', 'by', 'most'), s)) for s in show]}
def shoots(type_, way, dt, dmg, rate, rng, color, sound, p, crit=.07, **k): return {'type': type_, 'way': way, 'damage': dmg, 'damageType': dt, 'rate': rate, 'range': rng, 'critChance': crit, 'critMultiplier': 1.6, 'sound': sound, 'hitSound': 'hit', 'color': color, 'p': p, **k}
def field(way, rng, color, p, **k): return {'type': 'field', 'way': way, 'range': rng, 'color': color, 'p': p, **k}
AL = lambda t, s: {'type': t, 'share': s}
DRR = ('damage', 'range', 'rate')

# ------------------------------------------------------------------ Arrow Tower and ...
tower('siege_ballista', 'Siege Ballista', ('arrow', 'rock'), 460, 800, 'spear', '#e8c98a', 'One giant bolt pins the biggest monster in range to the ground, goes on through everything behind it, and shakes the ground where it stops.',
    shoots('projectile', 'siege', 'physical', 240, .3, 10, '#ffe9a8', 'bow', {'hold': 2, 'land': .6, 'r': 2.4}, pick='big', turnSpeed=110), DRR,
    [sp('barbs', 'Barbed Head', 'hook', 'The pinned monster is held 0.3 s longer per rank.', p_hold=.3), sp('groundbreaker', 'Groundbreaker', 'quake', 'The last blow into the ground is 25% stronger and reaches 10% further per rank.', m_land=.25, m_r=.1)],
    [('Holds the biggest', 'hold', 's'), ('Shock at the end', 'land', '%')], kick=.24)
tower('artillery', 'Artillery Tower', ('arrow', 'fire'), 500, 700, 'arrows', '#ffa04a', 'Sends volleys of burning arrows high into the air. They rain down over a wide spot in five waves. It cannot hit what stands close to it.',
    shoots('lob', 'artillery', 'fire', 26, .28, 10, '#ff9a3d', 'bow', {'waves': 5, 'r': 2.3}, also=[AL('physical', .35)], minRange=2.6, turnSpeed=140), DRR,
    [sp('salvo', 'Longer Salvo', 'arrows', '+0.5 waves of arrows per rank (half a wave: every other time one more).', p_waves=.5), sp('barrage', 'Wide Barrage', 'area', 'The arrows fall over a 12% wider spot per rank.', m_r=.12)],
    [('Waves', 'waves', ''), ('Area', 'r', 'm', 'aoe')])
tower('snaring', 'Snaring Tower', ('arrow', 'poison'), 480, 700, 'thorn', '#8fd04a', 'Thorny vines run out, latch onto three monsters near it, hold them in place and keep them poisoned. For a moment after, a monster shakes off every hold.',
    shoots('nova', 'snare', 'poison', 20, .3, 5.5, '#8fe04a', 'spit', {'vines': 3, 'hold': 2.6}, single=True), DRR,
    [sp('tendrils', 'More Tendrils', 'sprout', 'The tower holds one more monster at a time per rank.', cost=4, growth=1.7, p_vines=1), sp('deep_thorns', 'Deep Thorns', 'thorn', 'The vines hold 10% longer per rank.', m_hold=.1)],
    [('Monsters held', 'vines', ''), ('Holds for', 'hold', 's')])
tower('ethereal_bolt', 'Ethereal Bolt Tower', ('arrow', 'arcane'), 520, 660, 'ghost', '#c9a2ff', 'Shoots see-through arrows of arcane light. They fly through monsters, rocks and cliffs, and grow 8% stronger with every monster they pass.',
    shoots('projectile', 'ether', 'arcane', 48, .9, 9, '#cfa8ff', 'hit_magic', {'grow': .08}, turnSpeed=300), DRR,
    [sp('hunger', 'Hungry Light', 'spark', 'The arrow grows 3% more with every monster it passes, per rank.', p_grow=.03), sp('pair', 'Second String', 'twin', '+15% chance per rank to shoot a second arrow at another monster.', extraProjChance=.15)],
    [('Grows with each monster', 'grow', '%')])
tower('lightning_rods', 'Lightning Rods', ('arrow', 'lightning'), 540, 660, 'bolt', '#ffe45a', 'Its arrows stay in the ground for 7 s, and lightning runs between those that stand near each other. Whoever is between them is struck twice a second.',
    shoots('projectile', 'rods', 'lightning', 23, .55, 8.5, '#fff08a', 'bow', {'last': 7, 'reach': 5, 'land': 1.4}, turnSpeed=260), DRR,
    [sp('deep_rods', 'Deep Rods', 'clock', 'The rods stand 1 s longer per rank.', p_last=1), sp('long_arcs', 'Long Arcs', 'range', 'Lightning finds rods that stand 0.5 m further apart, per rank.', p_reach=.5)],
    [('Rods stand for', 'last', 's'), ('Lightning reaches', 'reach', 'm')])
tower('shatterfrost', 'Shatterfrost Tower', ('arrow', 'ice'), 420, 640, 'shatter', '#a6e6ff', 'Shoots a big shard of ice. It breaks on its target, and three splinters fly on at the monsters nearby. All of them chill.',
    shoots('projectile', 'shatter', 'cold', 36, .85, 8, '#a6e6ff', 'ice', {'splinters': 3, 'share': .45, 'reach': 5, 'slow': .3}, also=[AL('physical', .5)], turnSpeed=260), DRR,
    [sp('more_splinters', 'More Splinters', 'shatter', '+0.5 splinters per rank (half a splinter: every other time one more).', p_splinters=.5), sp('razor', 'Razor Edges', 'icicle', 'The splinters are 15% stronger per rank.', m_share=.15)],
    [('Splinters', 'splinters', ''), ('Splinter damage', 'share', '%')])
tower('falconers_lodge', "Falconer's Lodge", ('arrow', 'healer'), 560, 700, 'bird', '#e8d6a0', 'A falcon hunts for you. It finishes off monsters that are nearly dead, brings your gold and gems (gold is worth 25% more), and carries a small heal to a wounded hero.',
    shoots('field', 'falcon', 'physical', 56, .6, 9, '#fff0c0', 'dash', {'birds': 1, 'kill': 3, 'low': .22, 'more': .25, 'heal': .05}), DRR,
    [sp('second_bird', 'Second Falcon', 'bird', '+20% chance per rank that another falcon flies along (over 100%: always, and the rest is a chance of a third).', p_birds=.2), sp('golden_talons', 'Golden Talons', 'coin', 'Gold that it brings is worth 10% more per rank.', p_more=.1), sp('keen_eye', 'Keen Eye', 'eye', 'It finishes off monsters with 3% more health left, per rank.', p_low=.03, max=10)],
    [('Finishes off below', 'low', '%'), ('Gold it brings', 'more', '+%')])
tower('ramshot', 'Ramshot Tower', ('arrow', 'wall'), 340, 1500, 'fist', '#d8b27a', 'A squat, strong keep that is hard to break. Its thick arrows throw back whoever they hit.',
    shoots('projectile', 'ram', 'physical', 42, .8, 7, '#ffe2b0', 'swing_heavy', {'push': 1.1}, turnSpeed=220), ('damage', 'rate', 'hp'),
    [sp('heavy_shafts', 'Heavy Shafts', 'hammer', 'Monsters are thrown 12% further per rank.', m_push=.12), sp('oak', 'Oak and Iron', 'shield', '+4% resistance to every damage type per rank (resistances stop at 90%).', cost=2, resistAll=.04)], kick=.24)

# ------------------------------------------------------------------ Seismic Tower and ...
tower('cinder_gate', 'Cinder Gate', ('rock', 'fire'), 560, 800, 'volcano', '#ff8a3c', 'The tower opens and lets a ball of fire roll out. It rolls over everyone in its way and leaves a burning trail.',
    shoots('projectile', 'wheel', 'fire', 52, .28, 8, '#ff8a3c', 'fire', {'speed': 7, 'trail': .35}, also=[AL('seismic', .5)], turnSpeed=140), DRR,
    [sp('great_balls', 'Great Balls', 'burst', 'The balls are bigger: 15% more area per rank.', aoe=.15), sp('second_ball', 'Second Ball', 'twin', '+15% chance per rank that another ball rolls at another monster.', extraProjChance=.15), sp('hot_trail', 'Hot Trail', 'flame', 'The trail burns 20% hotter per rank.', m_trail=.2)],
    [('Trail', 'trail', '%/s')])
tower('plague_catapult', 'Plague Catapult', ('rock', 'poison'), 540, 780, 'skull', '#a8c86a', 'Throws the bodies of the monsters that live here. Where one lands the ground shakes, and a puddle of poison is left behind.',
    shoots('lob', 'corpse', 'seismic', 60, .4, 8, '#b8d070', 'thud', {'r': 1.8, 'last': 4, 'pool': .35}, splash=1.9, turnSpeed=140), DRR,
    [sp('ripe', 'Well Hung', 'toxic', 'The puddles are 25% stronger per rank.', m_pool=.25), sp('big_ones', 'The Big Ones', 'skull', 'The blow and the puddle reach 12% further per rank.', aoe=.12)],
    [('Puddle', 'pool', '%/s'), ('Puddle stays', 'last', 's')])
tower('gravity_well', 'Gravity Well', ('rock', 'arcane'), 580, 760, 'orb', '#b08aff', 'Lifts up to four monsters off the ground, draws them together and drops them. The heavier the monster, the harder it falls.',
    shoots('projectile', 'gravity', 'seismic', 68, .26, 7.5, '#c0a0ff', 'summon', {'lift': 4, 'time': 1.3, 'r': 2.6}, also=[AL('arcane', .4)], single=True, turnSpeed=200), DRR,
    [sp('wide_well', 'Wider Well', 'area', 'It lifts one more monster per rank, and from 8% further around.', cost=4, growth=1.65, p_lift=1, m_r=.08), sp('long_fall', 'Long Fall', 'clock', 'Monsters hang in the air 0.15 s longer per rank.', p_time=.15)],
    [('Lifts', 'lift', ''), ('In the air', 'time', 's')])
tower('thunder_drum', 'Thunder Drum', ('rock', 'lightning'), 600, 780, 'drum', '#f0d060', 'Beats a steady rhythm of shock rings that stun some of the monsters. On every fourth beat, lightning strikes everyone who is stunned.',
    shoots('nova', 'drum', 'seismic', 32, .75, 4.4, '#f0c860', 'thud', {'bolt': 3}, single=True, stun=.3, stunDur=1), ('damage', 'range', 'rate'),
    [sp('deep_drum', 'Deep Drum', 'drum', '+7% chance to stun per rank.', stunChance=.07), sp('thunderhead', 'Thunderhead', 'storm', 'The lightning of the fourth beat is 20% stronger per rank.', m_bolt=.2)],
    [('Lightning on beat four', 'bolt', '%')])
tower('iceberg_thrower', 'Iceberg Thrower', ('rock', 'ice'), 480, 780, 'mountain', '#b0e4ff', 'Slowly throws a huge block of ice. It stays stuck in the ground for a while: nobody walks through it and no shot flies through it. The stronger the tower, the tougher the ice. Three blocks at most.',
    shoots('lob', 'iceberg', 'cold', 95, .13, 8, '#b8ecff', 'thud', {'tough': 6, 'last': 14}, also=[AL('seismic', .6)], splash=2, single=True, turnSpeed=100), DRR,
    [sp('old_ice', 'Old Ice', 'ice', 'The blocks are 25% tougher per rank.', m_tough=.25), sp('long_winter', 'Long Winter', 'clock', 'The blocks stay 3 s longer per rank.', p_last=3)],
    [('Ice: health', 'tough', '*'), ('Ice stays', 'last', 's')])
tower('fate_orb', 'Fate Orb Tower', ('rock', 'healer'), 620, 780, 'clover', '#ffd0f0', 'Throws a ball of energy that is another element every time. Any friend it falls on gets a random gift instead: health, a shield, strength, or speed for a tower.',
    shoots('lob', 'fate', 'seismic', 72, .42, 8, '#ffe0f4', 'summon', {'gift': 1}, splash=2.2, turnSpeed=180), DRR,
    [sp('kind_fate', 'Kind Fate', 'clover', 'The gifts are 20% bigger per rank.', m_gift=.2), sp('big_fate', 'Bigger Orbs', 'area', 'The orbs reach 12% further per rank.', aoe=.12)],
    [('Gifts', 'gift', '%')])
tower('rockfall_bastion', 'Rockfall Bastion', ('rock', 'wall'), 340, 1700, 'rock', '#b8a88e', 'A wall with a load of rocks on top. It drops them on whoever stands next to it, then needs a while to load again.',
    None, ('damage', 'hp'),
    [sp('second_load', 'Second Load', 'crate', 'It can keep one more load of rocks ready per rank (three at most).', cost=5, growth=2, max=3, p_loads=1), sp('fast_hands', 'Bigger Rocks', 'rock', 'The rocks strike a 12% wider spot per rank.', m_r=.12), sp('mortar', 'Hard Mortar', 'shield', '+4% resistance to every damage type per rank (resistances stop at 90%).', cost=2, resistAll=.04)],
    [('Damage', '@damage', ''), ('Loads', 'loads', ''), ('Area', 'r', 'm', 'aoe')], power={'way': 'rockfall', 'damage': 130, 'damageType': 'physical', 'also': [AL('seismic', .7)], 'rate': .17, 'color': '#d9b98a', 'p': {'loads': 1, 'r': 1.8}}, wall=True)

# ------------------------------------------------------------------ Fire Tower and ...
tower('gasworks', 'Gasworks', ('fire', 'poison'), 580, 720, 'bubbles', '#c8d84a', 'Fills a wide spot with gas that slowly weakens monsters. Any fire that hits a monster in it, also your own, blows the whole cloud up.',
    shoots('lob', 'gas', 'fire', 150, .14, 8, '#d0e050', 'spit', {'r': 2.6, 'last': 8, 'weak': .07, 'max': .4, 'tick': .07}, turnSpeed=160), DRR,
    [sp('thick_gas', 'Thick Gas', 'shroom', 'The gas weakens 25% faster, and 3% more at most, per rank.', m_weak=.25, p_max=.03), sp('big_tank', 'Bigger Tank', 'area', 'The clouds are 12% wider per rank.', m_r=.12)],
    [('Cloud', 'r', 'm', 'aoe'), ('Weakens up to', 'max', '%')])
tower('sunlens', 'Sunlens', ('fire', 'arcane'), 620, 680, 'sun', '#ffd23c', 'A ray of light that grows hotter the longer it stays on one monster: up to five times as strong. The answer to bosses.',
    shoots('projectile', 'lens', 'fire', 6.2, 5, 8, '#ffd860', 'fire', {'max': 5, 'heat': .6}, also=[AL('arcane', .3)], single=True, quiet=True, turnSpeed=260), DRR,
    [sp('focus', 'Finer Lens', 'lens', 'The ray can grow another 50% stronger per rank.', p_max=.5), sp('quick_heat', 'Quick Heat', 'flame', 'It heats up 20% faster per rank.', m_heat=.2)],
    [('Grows up to', 'max', 'x')])
tower('plasma_forge', 'Plasma Forge', ('fire', 'lightning'), 640, 700, 'swirl', '#ff9af0', 'Lets out a slow ball of plasma that drifts towards the monsters and strikes three of those near it, twice a second. Then it bursts.',
    shoots('projectile', 'plasma', 'lightning', 17, .14, 8, '#ff9af0', 'zap', {'arcs': 3, 'r': 3.2, 'life': 7, 'speed': 1.8}, also=[AL('fire', .5)], turnSpeed=160), DRR,
    [sp('more_arcs', 'More Arcs', 'trident', 'The ball strikes one more monster at a time per rank.', cost=4, growth=1.65, p_arcs=1), sp('stable', 'Stable Plasma', 'infinity', 'The ball lives 1 s longer per rank.', p_life=1)],
    [('Strikes at once', 'arcs', ''), ('Ball lives', 'life', 's')])
tower('geyser', 'Geyser', ('fire', 'ice'), 520, 700, 'fountain', '#c8f0ff', 'Fire and frost break out of the ground in turns. A monster that has felt both bursts into steam, and those who stand in the steam miss half of their blows.',
    shoots('lob', 'geyser', 'fire', 38, .55, 7, '#e0f4ff', 'fire', {'r': 1.8, 'burst': 1.2, 'last': 3, 'miss': .5}, turnSpeed=300), DRR,
    [sp('pressure', 'High Pressure', 'burst', 'The bursts of steam are 20% stronger per rank.', m_burst=.2), sp('thick_steam', 'Thick Steam', 'cloud', 'The steam stays 0.5 s longer, and monsters in it miss 3% more often, per rank.', p_last=.5, p_miss=.03)],
    [('Burst of steam', 'burst', '%'), ('Miss in steam', 'miss', '%')])
tower('eternal_hearth', 'Eternal Hearth', ('fire', 'healer'), 660, 760, 'candle', '#ffb060', 'Heroes and mercenaries near it carry fire on their weapons: 25% more damage as fire. It lights a wide area at night, and fallen mercenaries near it get up twice as fast.',
    field('hearth', 6, '#ffb060', {'share': .25, 'wake': 1}), ('power', 'range'),
    [sp('embers', 'White Embers', 'flame', 'The fire on their weapons is 10% stronger per rank.', m_share=.1), sp('wake', 'Warm Bed', 'heart', 'Fallen mercenaries near it get up another 30% faster per rank.', p_wake=.3)],
    [('Fire on weapons', 'share', '%', 'power')])
tower('blazing_palisade', 'Blazing Palisade', ('fire', 'wall'), 320, 1250, 'logs', '#ff9040', 'A wooden wall soaked in oil. When it is attacked it catches fire for 5 s and burns everyone around it. After that it needs 8 s to soak again.',
    None, ('damage', 'hp'),
    [sp('more_oil', 'More Oil', 'flame', 'It burns 1 s longer per rank.', p_burn=1), sp('quick_soak', 'Quick Soak', 'clock', 'It is ready again 8% sooner per rank.', m_wait=-.08, max=8), sp('wide_fire', 'Wide Fire', 'area', 'The fire reaches 0.2 m further per rank.', p_r=.2)],
    [('Damage', '@damage', ''), ('Burns for', 'burn', 's'), ('Ready again after', 'wait', 's')], power={'way': 'pyre', 'damage': 26, 'damageType': 'fire', 'color': '#ff8a3c', 'p': {'burn': 5, 'wait': 8, 'r': 1.1}}, wall=True)

# ------------------------------------------------------------------ Venom Tower and ...
tower('venomlight', 'Venomlight Spire', ('poison', 'arcane'), 600, 700, 'crown', '#b8f06a', 'A field of sick light. In it, all arcane damage of heroes, mercenaries and towers is dealt once more as poison.',
    field('venomlight', 5.5, '#b0f060', {'gain': 1, 'weak': 0}), ('power', 'range'),
    [sp('purer', 'Purer Venom', 'flask', 'Another 10% of the arcane damage is dealt as poison, per rank.', p_gain=.1), sp('reach', 'Longer Light', 'range', 'Every Range upgrade bought with gold counts 25% more per rank.', cost=2, growth=1.6, rangeGold=.25)],
    [('Arcane as poison', 'gain', '%', 'power')])
tower('blightbolt', 'Blightbolt Tower', ('poison', 'lightning'), 620, 700, 'venom_drop', '#8aff70', 'A burst of green lightning strikes everyone in front of it. Whoever is hit is always weakened and hits for less.',
    shoots('projectile', 'blight', 'lightning', 40, .6, 5.8, '#9aff70', 'zap', {'arc': 70, 'weak': .25, 'last': 4}, also=[AL('poison', .7)], single=True, turnSpeed=280), DRR,
    [sp('wide_burst', 'Wide Burst', 'fork', 'The burst is 8 degrees wider per rank.', p_arc=8, max=12), sp('numb', 'Numbness', 'wilt', 'Monsters are weakened by another 3% per rank.', p_weak=.03, max=12)],
    [('Weakens', 'weak', '%'), ('Width', 'arc', '°')])
tower('acid_rain', 'Acid Rain Tower', ('poison', 'ice'), 500, 680, 'rain', '#a8e8a0', 'Sends up a cloud of cold acid rain: poison and cold damage to everyone under it, and it eats their armour.',
    shoots('lob', 'rain', 'poison', 12, .15, 8, '#a0e890', 'spit', {'r': 2.7, 'last': 5, 'shred': 3}, also=[AL('cold', 1)], cloud='acid', turnSpeed=160), DRR,
    [sp('long_rain', 'Steady Rain', 'clock', 'The rain falls 0.7 s longer per rank.', p_last=.7), sp('wide_cloud', 'Wider Cloud', 'cloud', 'The cloud is 12% wider per rank.', m_r=.12)],
    [('Rains for', 'last', 's'), ('Area', 'r', 'm', 'aoe')])
tower('blood_garden', 'Blood Garden', ('poison', 'healer'), 640, 740, 'leaf', '#ff7a8a', 'Part of all poison damage in its range comes back as health for towers, heroes and mercenaries near it.',
    field('garden', 6.5, '#ff8a9a', {'share': .14, 'rot': 0}), ('power', 'range'),
    [sp('rich_soil', 'Rich Soil', 'sprout', '15% more health from the poison per rank.', m_share=.15), sp('reach', 'Long Roots', 'range', 'Every Range upgrade bought with gold counts 25% more per rank.', cost=2, growth=1.6, rangeGold=.25)],
    [('Poison turned to health', 'share', '%', 'power')])
tower('miasma_wall', 'Miasma Wall', ('poison', 'wall'), 320, 1500, 'toxic', '#9ac850', 'A wall full of foul air. When it is hit, a cloud of poison pours out. It needs 7 s to fill up again.',
    None, ('damage', 'hp'),
    [sp('foul', 'Fouler Air', 'toxic', 'The cloud is 10% wider and stays 0.4 s longer per rank.', m_r=.1, p_last=.4), sp('refill', 'Quick Fill', 'clock', 'It is ready again 8% sooner per rank.', m_wait=-.08, max=8), sp('mortar', 'Hard Mortar', 'shield', '+4% resistance to every damage type per rank (resistances stop at 90%).', cost=2, resistAll=.04)],
    [('Poison per second', '@damage', ''), ('Cloud', 'r', 'm', 'aoe'), ('Ready again after', 'wait', 's')], power={'way': 'miasma', 'damage': 38, 'damageType': 'poison', 'color': '#a0e050', 'p': {'r': 2.7, 'last': 4, 'wait': 7}}, wall=True)

# ------------------------------------------------------------------ Arcane Tower and ...
tower('overload_spire', 'Overload Spire', ('arcane', 'lightning'), 660, 680, 'chain', '#d0a0ff', 'A weak bolt links one monster after another for 2 s. Then all of them blow up: the more are linked, the stronger the blast.',
    shoots('projectile', 'overload', 'arcane', 64, .22, 7.5, '#d8b0ff', 'zap', {'time': 2, 'reach': 4, 'links': 7, 'per': .2, 'r': 1.7, 'weak': .1}, single=True, turnSpeed=260), DRR,
    [sp('more_links', 'More Links', 'chain', 'One more monster can be linked per rank.', p_links=1), sp('critical', 'Critical Mass', 'burst', 'Every linked monster makes the blast another 4% stronger, per rank.', p_per=.04)],
    [('Links', 'links', ''), ('Blast per link', 'per', '+%')])
tower('hourglass_spire', 'Hourglass Spire', ('arcane', 'ice'), 540, 680, 'hourglass', '#a8c8ff', 'A dome in which time runs slowly for monsters and their shots, but not for you.',
    field('hourglass', 4.6, '#a8c8ff', {'slow': .4}), ('power', 'range'),
    [sp('fine_sand', 'Fine Sand', 'hourglass', 'Time runs another 3% slower per rank (75% at most).', p_slow=.03), sp('reach', 'Larger Dome', 'range', 'Every Range upgrade bought with gold counts 25% more per rank.', cost=2, growth=1.6, rangeGold=.25)],
    [('Time runs slower by', 'slow', '%', 'power')])
tower('aegis_shrine', 'Aegis Shrine', ('arcane', 'healer'), 680, 740, 'shield_gold', '#c8b0ff', 'Every few seconds a pulse shields heroes, mercenaries and towers near it: 8% of their health, for 8 s.',
    field('aegis', 6.5, '#c8b0ff', {'shield': .08, 'last': 8}, rate=.16), ('power', 'range', 'rate'),
    [sp('thick_aegis', 'Thick Aegis', 'shield_gold', 'The shields are 12% stronger per rank.', m_shield=.12), sp('lasting', 'Lasting Aegis', 'clock', 'The shields stay 1 s longer per rank.', p_last=1)],
    [('Shield', 'shield', '%', 'power'), ('Stays for', 'last', 's')])
tower('veil_wall', 'Veil Wall', ('arcane', 'wall'), 300, 1300, 'mirror', '#c0a8ff', 'A wall of light that anyone can walk through, but monster shots cannot. It wears down with every shot it stops.',
    None, ('hp',),
    [sp('mirror', 'Mirror Veil', 'mirror', '10% of the damage of a stopped shot goes back to whoever shot it, per rank.', p_mirror=.1), sp('thick_veil', 'Thick Veil', 'shield', '+4% resistance to every damage type per rank (resistances stop at 90%).', cost=2, resistAll=.04)],
    [('Sends back', 'mirror', '%')], power={'way': 'veil', 'damage': 1, 'damageType': 'arcane', 'color': '#c8b0ff', 'p': {'mirror': 0}}, walkable=True)

# ------------------------------------------------------------------ Storm Tower and ...
tower('hailstorm', 'Hailstorm Tower', ('lightning', 'ice'), 560, 680, 'hail', '#b8e0ff', 'Calls a hailstorm down on a spot. Everyone under it is badly chilled.',
    shoots('lob', 'rain', 'cold', 16, .15, 8, '#c8ecff', 'ice', {'r': 2.8, 'last': 4.5, 'slow': .5}, also=[AL('lightning', .35)], cloud='hail', turnSpeed=160), DRR,
    [sp('long_storm', 'Long Storm', 'clock', 'The storm lasts 0.6 s longer per rank.', p_last=.6), sp('wide_storm', 'Wide Storm', 'area', 'The storm is 12% wider per rank.', m_r=.12), sp('bitter', 'Bitter Hail', 'flake', 'It slows another 3% per rank.', p_slow=.03, max=8)],
    [('Storm lasts', 'last', 's'), ('Area', 'r', 'm', 'aoe')])
tower('dynamo_shrine', 'Dynamo Shrine', ('lightning', 'healer'), 700, 740, 'battery', '#e8ff9a', 'Again and again it charges a random tower near it: for 7 s that tower hits 35% harder and shoots 35% faster.',
    field('dynamo', 6.5, '#f0ff90', {'boost': .35, 'last': 7, 'count': 1}, rate=.16), ('power', 'range', 'rate'),
    [sp('second_spark', 'Second Spark', 'plug', '+25% chance per rank to charge another tower at the same time.', p_count=.25), sp('long_charge', 'Long Charge', 'battery', 'The charge lasts 0.7 s longer per rank.', p_last=.7)],
    [('Charged tower', 'boost', '+%', 'power'), ('Charge lasts', 'last', 's')])
tower('tesla_fence', 'Tesla Fence', ('lightning', 'wall'), 340, 1300, 'plug', '#fff080', 'Two of these posts near each other are joined by an arc of lightning. Whoever crosses it is struck and stunned for a moment. Build at least two, at most 6 m apart.',
    None, ('damage', 'hp'),
    [sp('long_line', 'Longer Line', 'ribbon', 'It joins posts that stand 1 m further apart, per rank.', p_link=1), sp('jolt', 'Hard Jolt', 'stun', 'The first shock stuns 0.1 s longer per rank.', p_stun=.1, max=12)],
    [('Damage', '@damage', ''), ('Joins posts up to', 'link', 'm')], power={'way': 'tesla', 'damage': 26, 'damageType': 'lightning', 'color': '#fff080', 'p': {'link': 6, 'stun': .4}}, wall=True)

# ------------------------------------------------------------------ Ice Tower, Healing Tower, Stone Wall
tower('frost_sanctum', 'Frost Sanctum', ('ice', 'healer'), 580, 740, 'frozen', '#c0f0ff', 'When a tower in its range would fall, ice closes round it instead: nothing can hurt it for 3 s, and it comes back at half health. The same tower can be saved again after 75 s. It cannot save itself.',
    field('sanctum', 6, '#c0f0ff', {'back': .5, 'ice': 3, 'again': 75}), ('range',),
    [sp('kind_ice', 'Kind Ice', 'heart', 'Saved towers come back with 5% more health per rank (90% at most).', p_back=.05, max=8), sp('second_winter', 'Second Winter', 'clock', 'A tower can be saved again 8% sooner per rank.', m_again=-.08, max=9)],
    [('Comes back with', 'back', '%', 'power', .9), ('Again after', 'again', 's')])
tower('glacier_wall', 'Glacier Wall', ('ice', 'wall'), 300, 1400, 'ice', '#a8e4ff', 'When this wall breaks, it freezes everything around it. After 12 s it grows back at half health, if its place is free.',
    None, ('damage', 'hp'),
    [sp('deep_cold', 'Deep Cold', 'frozen', 'It freezes 0.25 s longer per rank.', p_freeze=.25), sp('spring', 'Living Ice', 'sprout', 'It grows back 8% sooner and with 4% more health per rank.', m_regrow=-.08, p_back=.04, max=9)],
    [('Cold damage', '@damage', ''), ('Freezes for', 'freeze', 's'), ('Grows back after', 'regrow', 's')], power={'way': 'glacier', 'damage': 70, 'damageType': 'cold', 'color': '#b0e8ff', 'p': {'r': 3, 'freeze': 2, 'regrow': 12, 'back': .5}}, wall=True)
tower('citadel', 'Citadel', ('healer', 'wall'), 440, 2200, 'tower', '#d8f0c0', 'All walls joined to it, side by side or corner to corner, share one pool of health and mend each other, also in battle. They only fall together.',
    None, ('hp', 'power'),
    [sp('masons', 'Masons', 'wrench', 'The walls mend 15% faster per rank.', m_mend=.15), sp('mortar', 'Hard Mortar', 'shield', '+4% resistance to every damage type per rank, for the Citadel itself (resistances stop at 90%).', cost=2, resistAll=.04)],
    [('Mends per second', 'mend', '%.', 'power')], power={'way': 'citadel', 'color': '#c0f0b0', 'p': {'mend': .006}}, wall=True)
T['ice_block'] = {'id': 'ice_block', 'hidden': True, 'order': 99, 'name': 'Block of Ice', 'icon': I('ice'), 'color': '#a8e4ff', 'model': 'ice_block', 'cost': 0, 'hp': 400, 'wall': True, 'description': 'Thrown by an Iceberg Thrower. Blocks the way until it melts or is broken. Cannot be built, upgraded or sold.', 'attack': None, 'upgrades': {}, 'specials': []}

if __name__ == '__main__':
    assert len(T) == 37, len(T); assert len({tuple(t['prestige']) for t in T.values() if 'prestige' in t}) == 36
    for t in T.values(): json.dump(t, open(os.path.join(D, 'towers', t['id'] + '.json'), 'w'), indent=1, ensure_ascii=False)
    print(len(T), 'towers')
    if '--data' not in sys.argv:
        import gen_prestige_models as GM; GM.write()
