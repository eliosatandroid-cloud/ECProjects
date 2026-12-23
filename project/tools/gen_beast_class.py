"""Writes the Beastmaster's own files (v29): claws (items + models), skills, tree nodes.   python3 tools/gen_beast_class.py
It only writes the files named here; running it again replaces edits made to them."""
import json, os, math
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
def put(folder, d): open(os.path.join(D, folder, d['id'] + '.json'), 'w').write(json.dumps(d, indent=1, ensure_ascii=False) + '\n')
ME = ['beastmaster']

# ------------------------------------------------------------------ claws
def claw(cid, name, icon, lvl, stats, desc, **k): put('items', {'id': cid, 'name': name, 'icon': icon, 'kind': 'claw', 'slot': 'mainHand', 'twoHanded': False, 'model': 'item_' + cid, 'grip': {'pos': [0, .015, 0], 'rot': [0, 0, 190]}, 'offHand': True, 'attack': 'claw_swipe', 'stats': [{'stat': 'clawSkill', 'mode': 'add', 'value': .5}] + [{'stat': s, 'mode': m, 'value': v} for s, m, v in stats], 'description': desc, 'minDropLevel': lvl, **k})
claw('iron_claws', 'Iron Claws', '🐾', 1, [], 'Three blades over the knuckles. Quick, short and light: +50% damage for claw skills. One in each hand counts twice.')
claw('tiger_claws', 'Tiger Claws', '🐅', 4, [('attackSpeed', 'mult', .16), ('attackDamage', 'mult', -.07), ('critChance', 'add', .03)], 'Thin striped blades, light as paws: faster cuts and more critical hits, a little less bite. +50% damage for claw skills.')
claw('venom_talons', 'Venom Talons', '🦂', 9, [('convertPhysicalPoison', 'add', .35), ('attackDamage', 'mult', .08), ('manaCost', 'mult', .05)], 'Hollow green talons: 35% of the physical damage becomes poison. +50% damage for claw skills. Attacks cost a little more mana.')
claw('bloodfang_claws', 'Bloodfang Claws', '🩸', 15, [('attackDamage', 'mult', .14), ('critDamage', 'add', .2), ('woundDuration', 'add', .2), ('attackSpeed', 'mult', -.05)], 'Heavy hooked fangs that leave deep cuts: harder hits and crits, and wounds last 20% longer. +50% damage for claw skills.')
def claw_model(mid, blade, edge, metal, wrap, gem, length=.33, hook=.07, wide=.03, spread=.034, note='', studs=False, stripe=None):
    P = [{'name': 'plate', 'shape': 'loft', 'color': metal, 'rings': [[-.035, .03, .05, .012, 0, .012], [.0, .038, .056, .012, 0, .014], [.045, .03, .05, .01, 0, .014], [.062, .016, .042, .006, 0, .012]], 'detail': 12, 'smooth': 2, 'facet': True},
         {'name': 'strap', 'shape': 'loft', 'color': wrap, 'rings': [[-.105, .034, .034], [-.075, .037, .037], [-.05, .034, .04]], 'detail': 12, 'smooth': 1}, {'name': 'grip', 'shape': 'tube', 'color': wrap, 'points': [[-.012, .0, -.045], [-.018, .0, 0], [-.012, .0, .045]], 'radius': .011, 'detail': 6},
         {'name': 'rim', 'shape': 'tube', 'color': gem, 'points': [[.028, .056, -.044], [.034, .06, 0], [.028, .056, .044]], 'radius': .0055, 'detail': 5}, {'name': 'gem', 'shape': 'octa', 'color': gem, 'pos': [.052, .008, 0], 'radius': .016, 'scale': [.6, 1.2, 1]}]
    for i, z in enumerate((-1, 0, 1)):
        L = length * (1 if z == 0 else .92); zz = z * spread
        pts = [[.012, .03, zz, wide, .016], [.004, .03 + L * .34, zz * 1.12, wide * 1.05, .014], [.012, .03 + L * .68, zz * 1.2, wide * .82, .011], [.012 + hook, .03 + L, zz * 1.22, .002, .002]]
        P.append({'name': f'blade{i}', 'shape': 'lock', 'color': blade, 'points': [[round(q, 4) for q in p] for p in pts], 'side': [1, .15, 0], 'detail': 6, 'smooth': 3, 'facet': True})
        P.append({'name': f'edge{i}', 'shape': 'tube', 'color': edge, 'points': [[round(p[0] + p[3] * .5, 4), p[1], p[2], .0032 if j < 3 else .001] for j, p in enumerate([[round(q, 4) for q in p] for p in pts])], 'radius': .003, 'detail': 4, 'glow': .35})
        if studs: P.append({'name': f'stud{i}', 'shape': 'ellipsoid', 'color': gem, 'pos': [.03, .03, round(zz, 4)], 'radii': [.009, .009, .009], 'detail': 7})
        if stripe:
            for k, f in enumerate((.3, .5)): P.append({'name': f'stripe{i}{k}', 'shape': 'box', 'color': stripe, 'pos': [round(.006, 4), round(.03 + L * f, 4), round(zz * 1.14, 4)], 'size': [round(wide * .95, 4), .014, .0155]})
    put('models', {'id': mid, 'note': note + ' Three blades over the knuckles. Origin at the grip, blades along +Y.', 'merge': True, 'parts': P})
claw_model('item_iron_claws', '#cfd6e2', '#ffffff', '#6d7480', '#4a3226', '#b02c33', note='Iron Claws.')
claw_model('item_tiger_claws', '#e8b765', '#fff2cf', '#5a4632', '#3a2a22', '#d9af60', length=.31, hook=.085, wide=.024, stripe='#33241c', note='Tiger Claws.')
claw_model('item_venom_talons', '#7fbf4a', '#d7ff9a', '#33473a', '#2a3328', '#a6f05a', length=.35, hook=.11, wide=.028, studs=True, note='Venom Talons.')
claw_model('item_bloodfang_claws', '#8f1f2b', '#ff7a6b', '#2b2226', '#221a1c', '#d9af60', length=.38, hook=.12, wide=.036, spread=.037, studs=True, note='Bloodfang Claws.')

# ------------------------------------------------------------------ skills
def skill(**k): put('skills', k)
CL = dict(type='melee', sound='swing', weapon=['claw'], school='attack', fx='claw')
skill(id='claw_swipe', name='Claw Swipe', icon='🐾', type='melee', damage=9, damageType='physical', cooldown=.32, range=1.65, arc=110, knockback=.12, color='#ffe3d0', anim=['claw_dual', 'claw_rake'], sound='swing', critChance=.08, critMultiplier=1.6, description='Quick rakes at arm\'s length: less damage and reach than a sword, but much faster.', mana=.8, attack=True, school='attack', fx='claw')
for sid, name, icon, ty, col, d in (('ember_claws', 'Ember Claws', '🔥', 'fire', '#ff9a3d', 'Glowing claws. Crits set on fire.'), ('storm_claws', 'Storm Claws', '⚡', 'lightning', '#fff36b', 'Claws that spit sparks. Crits shock.'), ('frost_claws', 'Frost Claws', '❄', 'cold', '#8fd8ff', 'Ice-rimmed claws. Crits chill.')):
    skill(id=sid, name=name, icon=icon, type='melee', damage=9, damageType=ty, cooldown=.32, range=1.65, arc=110, knockback=.12, color=col, anim=['claw_dual', 'claw_rake'], sound='swing', critChance=.08, critMultiplier=1.6, description=d, mana=1.0, attack=True, form='claw_swipe', school='attack', fx='claw')
skill(id='poison_claws', name='Poison Claws', icon='🧪', damage=16, damageType='poison', pulses=2, pulseGap=.16, cooldown=4.5, range=2.1, arc=140, knockback=.2, color='#9be564', anim=['claw_dual', 'claw_rake'], critChance=.1, critMultiplier=1.6, description='Two venomous rakes in front of you. The poison works on for a few seconds; crits weaken.', active=True, mana=11, tags=['Attack', 'Melee', 'Claw', 'Poison', 'Multi-hit'], **CL)
skill(id='tearing_claws', name='Tearing Claws', icon='🩸', damage=12, damageType='physical', pulses=3, pulseGap=.13, cooldown=5, range=2.2, arc=110, knockback=.1, color='#ff8f7a', anim=['claw_tear', 'claw_rake'], critChance=.2, critMultiplier=1.7, vsWounded=.3, description='Three tearing cuts with a high chance to crit, and so to wound. +30% damage to wounded monsters.', active=True, mana=12, tags=['Attack', 'Melee', 'Claw', 'Multi-hit', 'Wound'], **CL)
skill(id='beast_rage', name='Beast Rage', icon='🦁', type='beastrage', movement='beastmaster', damageType='physical', color='#ff9a4a', sound='roar', damage=14, magic=14, critChance=.05, radius=3.6, kb=.7, invuln=.5, duration=5, cooldown=12, mana=12, maxGrow=1.9, rage={'grow': .2, 'area': .2, 'damage': .2, 'slow': .15, 'flat': 2, 'guard': 2}, anim=['roar'], roar=True,
      description='Your dodge (Beastmaster). Roar: nothing hurts you for half a second, and a shockwave of physical and arcane damage throws nearby monsters back. For 5 s you grow 20% bigger, with +20% area and +20% damage (attacks and spells), +2 flat damage and 2 less damage from every hit, but you attack and cast 15% slower.', school='both', tags=['Attack', 'Spell', 'Dodge', 'Roar', 'Area', 'Duration'])
RO = dict(active=True, sound='roar', roar=True, school='attack')
skill(id='beast_calling', name='Beast Calling', icon='🐺', type='roar', radius=9, duration=8, call=.25, cooldown=20, mana=18, color='#ffc56b', weapon=[], anim=['roar'], description='A roar that calls to the wild: for 8 s you deal 25% more damage of every kind, and so do your minions, your mercenary and every hero who hears it (9 m).', tags=['Roar', 'Buff', 'Duration'], **RO)
skill(id='primal_rage', name='Primal Rage', icon='🐻', type='roar', radius=4, duration=8, ward={'type': 'arcane', 'share': .5, 'flat': 3}, cooldown=18, mana=16, color='#b48cff', weapon=[], anim=['roar'], description='A roar from the gut: for 8 s you take 50% less arcane damage, and every hit of any kind is 3 smaller (a flat cut never takes more than nine tenths of a hit).', tags=['Roar', 'Buff', 'Duration', 'Defence'], **RO)
skill(id='rending_roar', name='Rending Roar', icon='🌪', type='melee', damage=26, damageType='physical', cooldown=12, range=4, arc=360, knockback=.3, stun=1.5, wound=True, hitEffect='ring', color='#ff7a5a', weapon=['claw'], anim=['roar_spin'], critChance=.1, critMultiplier=1.6, fx='claw', description='Roar and whirl round once with your claws out: every monster near you is struck once, stunned for 1.5 s and wounded.', tags=['Attack', 'Melee', 'Claw', 'Roar', 'Area', 'Stun', 'Wound'], mana=18, **RO)

# ------------------------------------------------------------------ tree nodes
def node(nid, branch, name, icon, pos, gem, eff, desc, req=None, base=1, growth=1.35, maxp=None, **k):
    d = {'id': nid, 'branch': branch, 'name': name, 'icon': icon, 'pos': list(pos), 'cost': {'gem': gem, 'base': base, 'growth': growth}, 'effects': [{'stat': s, 'mode': m, 'perPoint': v} for s, m, v in eff], 'description': desc}
    if maxp: d['maxPoints'] = maxp
    if req: d['requires'] = req
    put('skilltree', {**d, **k})
A, M = 'add', 'mult'; MC = ('attackManaCost', A, .05); MCT = ' Each point: your basic attack costs +0.05 mana.'
p = 'atk_beastmaster'; X = {'classes': ME}
node(p + '_root', 'attack', 'Claw Swipe', '🐾', (1, 0), 'diamond', [('attackDamage', M, .05), MC], 'Your basic attack, from your claws: quick rakes at arm\'s length. +5% basic attack damage per point.' + MCT, **X)
node(p + '_speed', 'attack', 'Frenzy', '⏱', (0, 1), 'topaz', [('attackSpeed', M, .03)], '+3% basic attack speed per point.', [p + '_root'], **X)
node(p + '_reach', 'attack', 'Long Limbs', '📏', (1, 1), 'topaz', [('attackRange', M, .04), ('attackArc', A, 6)], '+4% basic attack range per point and +6° wider swings.', [p + '_root'], maxp=15, **X)
node(p + '_keen', 'attack', 'Sharpened Claws', '🎯', (2, 1), 'ruby', [('basicCrit', A, .012), MC], '+1.2% crit chance for your basic attack per point.' + MCT, [p + '_root'], maxp=25, **X)
node(p + '_more', 'attack', 'Both Paws', '⚔', (0, 2), 'diamond', [('extraHits', A, .06), MC], '+6% chance per point that a swipe hits twice (over 100%: always, and the rest is a chance of a third).' + MCT, [p + '_speed'], **X)
node(p + '_thrift', 'attack', 'Economy of Motion', '🔷', (1, 2), 'amethyst', [('manaCost', M, -.03)], 'Your basic attack costs 3% less mana per point (shrinks more and more slowly).', [p + '_reach'], **X)
node(p + '_impact', 'attack', 'Shockwave', '💥', (2, 2), 'onyx', [('splash', A, .12), MC], 'Each hit bursts around the monster: +0.12 m per point (half damage).' + MCT, [p + '_keen'], maxp=15, **X)
for i, (f, nm, ic, gem, par) in enumerate((('ember_claws', 'Ember Claws', '🔥', 'ruby', '_more'), ('storm_claws', 'Storm Claws', '⚡', 'topaz', '_thrift'), ('frost_claws', 'Frost Claws', '❄', 'sapphire', '_impact'))):
    node(f'{p}_form_{f}', 'attack', nm, ic, (i, 3), gem, [], f'New form of your basic attack: {json.load(open(os.path.join(D, "skills", f + ".json")))["description"]} Once learned, choose it with "Use this attack". Costs 1 mana per attack.', [p + par], base=4, maxp=1, classes=ME, unlockAttack=f)
node(p + '_master', 'attack', 'Queen of the Hunt', '👑', (1, 4), 'diamond', [('attackDamage', M, .04), ('attackSpeed', M, .02), MC], '+4% basic attack damage and +2% basic attack speed per point.' + MCT, [p + '_form_storm_claws'], base=3, **X)

# the dodge
B = 'beast_rage'; T = {'tab': 'active', 'classes': ME, 'movement': True}; s = lambda k: f'skill_{B}_{k}'
def mana(v): return (s('mana'), A, v)
node('mv_rage', B, 'Beast Rage', '🦁', (1, 0), 'diamond', [(s('flat'), A, 1), (s('guard'), A, 1), mana(.03)], 'Your dodge button (always known; needs no weapon). Per point, while you are grown: +1 flat damage on every attack and skill, and every hit you take is 1 smaller (no limit). Each point: the dodge costs +3% mana.', **T)
node('mv_rage_last', B, 'Long Rage', '⌛', (0, 1), 'sapphire', [(s('duration'), A, .08), (s('cooldown'), A, .04)], 'You stay grown 8% longer per point, but Beast Rage recharges 4% slower.', ['mv_rage'], **T)
node('mv_rage_cd', B, 'Quick Recovery', '⏱', (1, 1), 'topaz', [(s('cooldown'), A, -.05), mana(.02)], 'Recharges 5% faster per point (shrinks more and more slowly). Each point: the dodge costs +2% mana.', ['mv_rage'], **T)
node('mv_rage_size', B, 'Towering Beast', '🐘', (2, 1), 'onyx', [(s('area'), A, .03), (s('slow'), A, .02)], 'Per point, while you are grown: 3% bigger (you and all you wear) and +3% area for attacks and spells, but you attack and cast 2% slower.', ['mv_rage'], **T)
node('mv_rage_wave', B, 'Thunderous Roar', '📢', (0, 2), 'amethyst', [(s('damage'), A, .12), (s('wave'), A, .04), mana(.02)], 'The shockwave deals 12% more damage (physical and arcane) and reaches 4% further per point. Each point: the dodge costs +2% mana.', ['mv_rage_last'], **T)
node('mv_rage_vital', B, 'Wild Heart', '❤', (1, 2), 'emerald', [(s('hp'), A, 10), (s('manaPool'), A, 4)], '+10 health and +4 mana per point while you are grown: added when you roar, gone when you shrink back.', ['mv_rage_cd'], **T)
node('mv_rage_might', B, 'Savagery', '💪', (2, 2), 'ruby', [(s('might'), A, .02), mana(.02)], '+2% damage of attacks and spells per point while you are grown. Each point: the dodge costs +2% mana.', ['mv_rage_size'], **T)
node('mv_rage_master', B, 'Alpha', '👑', (1, 3), 'diamond', [(s('power'), A, .05), (s('duration'), A, .02), mana(.03)], 'The +20% damage and +20% area of your rage are 5% stronger, and it lasts 2% longer, per point. Each point: the dodge costs +3% mana.', ['mv_rage_wave', 'mv_rage_vital', 'mv_rage_might'], base=3, **T)

T = {'tab': 'active', 'classes': ME}
def melee_branch(b, nm, ic, gem, learn, crit, extra=(), area=True):
    s = lambda k: f'skill_{b}_{k}'; a = 'act_' + b
    node(a, b, nm, ic, (1, 0), gem, [], 'Learn ' + nm + ': ' + learn, base=3, maxp=1, unlockActive=b, **T)
    node(a + '_power', b, 'Empower', '💥', (0, 1), gem, [(s('damage'), A, .1), (s('mana'), A, .03)], '+10% skill damage per point. Each point: the skill costs 3% more mana.', [a], **T)
    node(a + '_haste', b, 'Haste', '⏱', (1, 1), 'topaz', [(s('cooldown'), A, -.05)], 'The skill recharges 5% faster per point (shrinks more and more slowly).', [a], **T)
    node(a + '_3', b, 'Wide Reach', '📏', (2, 1), 'onyx', [(s('area'), A, .08)], '+8% range per point.', [a], maxp=15, **T)
    node(a + '_crit', b, 'Precision', '🎯', (0, 2), 'ruby', [(s('crit'), A, .02)], '+2% critical strike chance for this skill per point (up to 10 points).', [a + '_power'], maxp=10, **T)
    node(a + '_focus', b, 'Focus', '🔷', (1, 2), 'amethyst', [(s('mana'), A, -.05)], 'The skill costs 5% less mana per point (shrinks more and more slowly).', [a + '_haste'], **T)
    node(a + '_ailment', b, crit[0], crit[1], (2, 2), gem, [(s('ailment'), A, .1)], f"This skill's critical hits {crit[2]}: 10% stronger and longer per point (up to 10 points).", [a + '_3'], maxp=10, **T)
    node(a + '_critdmg', b, 'Brutality', '💢', (0, 3), 'ruby', [(s('critDamage'), A, .1)], '+10% critical strike damage for this skill per point (up to 10 points).', [a + '_crit'], maxp=10, **T)
    node(a + '_master', b, 'Mastery', '👑', (1, 3), gem, [(s('damage'), A, .06), (s('cooldown'), A, -.02)], '+6% skill damage and 2% faster recharge per point.', [a + '_power', a + '_focus', a + '_3'], base=3, **T)
    for q in extra: node(a + '_' + q[0], b, q[1], q[2], q[3], q[4], [(s(q[5]), A, q[6])], q[7], [a + '_' + q[8]], maxp=q[9], **T)
melee_branch('poison_claws', 'Poison Claws', '🧪', 'emerald', 'two venomous rakes in front of you (needs a claw weapon). The poison works on for a few seconds; crits weaken.', ('Wasting Venom', '☠', 'weaken'),
    (('overwhelm', 'Overwhelm', '🌀', (2, 3), 'onyx', 'overwhelm', .1, "This skill's critical hits count as 10% stronger per point when their weakening is worked out (up to 10 points).", 'ailment', 10), ('virulence', 'Virulence', '🧪', (2, 4), 'emerald', 'dot', .08, 'The poison from this skill deals 8% more damage per point and works it in 5% faster (up to 10 points).', 'overwhelm', 10), ('flurry', 'Extra Rake', '🐾', (0, 4), 'diamond', 'count', .08, '+8% chance per point of one more rake (over 100%: always, and the rest is a chance of another).', 'critdmg', None)))
melee_branch('tearing_claws', 'Tearing Claws', '🩸', 'diamond', 'three tearing cuts with a high chance to crit, and so to wound (needs a claw weapon). +30% damage to wounded monsters.', ('Staggering Blows', '⚔', 'stun'),
    (('tear', 'Tear Open', '🩸', (2, 3), 'ruby', 'tear', .06, '+6% damage of this skill to wounded monsters per point.', 'ailment', None), ('flurry', 'Extra Cut', '🐾', (0, 4), 'diamond', 'count', .08, '+8% chance per point of one more cut (over 100%: always, and the rest is a chance of another).', 'critdmg', None)))
melee_branch('rending_roar', 'Rending Roar', '🌪', 'diamond', 'roar and whirl round once with your claws out (needs a claw weapon): every monster near you is struck once, stunned for 1.5 s and wounded.', ('Staggering Blows', '⚔', 'stun'),
    (('stun', 'Terrifying Roar', '💫', (2, 3), 'topaz', 'stun', .08, 'The stun lasts 8% longer per point (up to 10 points).', 'ailment', 10), ('deep', 'Deep Wounds', '🩸', (0, 4), 'ruby', 'wound', .08, 'The wounds from this roar last 8% longer per point (up to 15 points).', 'critdmg', 15)))
def roar_branch(b, nm, ic, gem, learn, power, extra=None):
    s = lambda k: f'skill_{b}_{k}'; a = 'act_' + b
    node(a, b, nm, ic, (1, 0), gem, [], 'Learn ' + nm + ': ' + learn, base=3, maxp=1, unlockActive=b, **T)
    node(a + '_power', b, *power, [a], **T)
    node(a + '_haste', b, 'Haste', '⏱', (1, 1), 'topaz', [(s('cooldown'), A, -.05)], 'The roar recharges 5% faster per point (shrinks more and more slowly).', [a], **T)
    node(a + '_3', b, 'Lasting Echo', '⌛', (2, 1), 'sapphire', [(s('duration'), A, .06)], 'The effect lasts 6% longer per point.', [a], **T)
    node(a + '_focus', b, 'Focus', '🔷', (1, 2), 'amethyst', [(s('mana'), A, -.05)], 'The roar costs 5% less mana per point (shrinks more and more slowly).', [a + '_haste'], **T)
    if extra: node(a + '_' + extra[0], b, *extra[1:7], [a + '_3'], **T)
roar_branch('beast_calling', 'Beast Calling', '🐺', 'ruby', 'for 8 s you deal 25% more damage of every kind, and so do your minions, your mercenary and every hero within 9 m.', ('Wilder Call', '💥', (0, 1), 'ruby', [('skill_beast_calling_damage', A, .1), ('skill_beast_calling_mana', A, .03)], 'The damage bonus is 10% stronger per point (25% → 27.5% → 30% ...). Each point: the roar costs 3% more mana.'),
    ('reach', 'Far Cry', '📢', (2, 2), 'onyx', [('skill_beast_calling_area', A, .1)], 'Heroes hear it 10% further away per point.'))
node('act_beast_calling_master', 'beast_calling', 'Mastery', '👑', (1, 3), 'ruby', [('skill_beast_calling_damage', A, .06), ('skill_beast_calling_cooldown', A, -.02)], 'The damage bonus is 6% stronger and the roar recharges 2% faster per point.', ['act_beast_calling_power', 'act_beast_calling_focus', 'act_beast_calling_3'], base=3, **T)
roar_branch('primal_rage', 'Primal Rage', '🐻', 'amethyst', 'for 8 s you take 50% less arcane damage, and every hit of any kind is 3 smaller.', ('Thick Hide', '🛡', (0, 1), 'diamond', [('skill_primal_rage_guard', A, 1), ('skill_primal_rage_mana', A, .02)], 'Every hit you take while it lasts is 1 smaller per point (no limit). Each point: the roar costs 2% more mana.'))
node('act_primal_rage_master', 'primal_rage', 'Mastery', '👑', (1, 3), 'amethyst', [('skill_primal_rage_guard', A, 1), ('skill_primal_rage_duration', A, .03)], 'Hits are 1 smaller and the roar lasts 3% longer per point.', ['act_primal_rage_power', 'act_primal_rage_focus', 'act_primal_rage_3'], base=3, **T)

# Physical branch: Wounded
node('el_physical_wound', 'physical', 'Open Wounds', '🩸', (1, 2), 'ruby', [('woundDuration', A, .08)], 'Physical critical hits wound (1 to 3 s): wounded monsters are 50% more likely to be crit, by anything. +8% longer per point.', ['el_physical'], maxp=20)
node('el_physical_prey', 'physical', 'Scent of Blood', '🐺', (2, 2), 'ruby', [('woundPower', A, .04)], 'Monsters you wound are another 4% more likely to be crit per point (50% → 54% → 58% ...).', ['el_physical'], maxp=15)
node('el_physical_rend', 'physical', 'Finish the Prey', '🗡', (1, 3), 'diamond', [('woundDamage', A, .03)], '+3% damage of your attacks and skills to wounded monsters per point.', ['el_physical_wound', 'el_physical_prey'], base=2)

# (v30: her motions - claw_rake, claw_dual, claw_tear, roar, roar_spin - are kept by hand in data/animations; they have elbows now)
print('beastmaster files written')
