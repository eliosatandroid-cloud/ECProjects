# Writes data/skilltree/*.json: the hero tree (v6). It is split into branches ("branch"): the game shows the first node of each
# branch in a column, and picking one opens that branch. Positions ("pos") are within the branch.
# Every node costs the gem that matches what it does. Damage nodes also make each attack cost a little more mana ("attackManaCost").
import json, os, glob
HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, '..', 'data')
OUT = os.path.join(D, 'skilltree')
G = json.load(open(os.path.join(D, 'game.json')))
MC = (G.get('hero') or {}).get('manaCostPerPoint', 0.05)  # extra mana per attack, per point in a damage node
GEM = {'physical': 'diamond', 'fire': 'ruby', 'cold': 'sapphire', 'poison': 'emerald', 'arcane': 'amethyst', 'lightning': 'topaz', 'seismic': 'onyx'}
nodes = []
M, A = 'mult', 'add'

def node(nid, branch, name, icon, pos, gem, effects, desc, req=None, base=1, growth=1.35, maxp=None, dmg=False, extra=None):
    eff = [{'stat': s, 'mode': m, 'perPoint': v} for s, m, v in effects]
    if dmg:
        eff.append({'stat': 'attackManaCost', 'mode': 'add', 'perPoint': MC})
        desc += f' Each point: attacks cost +{MC:g} mana.'
    d = {'id': nid, 'branch': branch, 'name': name, 'icon': icon, 'pos': list(pos), 'cost': {'gem': gem, 'base': base, 'growth': growth}, 'effects': eff, 'description': desc}
    if maxp: d['maxPoints'] = maxp
    if req: d['requires'] = req
    if extra: d.update(extra)
    nodes.append(d)

# ---- attack: one branch per class (its weapon's attack), upgrades and attack forms to pick from
def rd(p): return json.load(open(os.path.join(D, p)))
classes = [rd(f) for f in sorted(glob.glob(os.path.join(D, 'classes', '*.json')))]
skills = {json.load(open(f))['id']: json.load(open(f)) for f in glob.glob(os.path.join(D, 'skills', '*.json'))}
items = {json.load(open(f))['id']: json.load(open(f)) for f in glob.glob(os.path.join(D, 'items', '*.json'))}
for c in classes:
    cid = c['id'],
    cid = c['id']
    eq = c.get('items', {})
    base = None
    for slot in ('offHand', 'mainHand'):
        it = items.get(eq.get(slot))
        if it and it.get('attack'): base = skills[it['attack']]; break
    base = base or skills[c['basic']]
    ty = base.get('damageType', 'physical'); g = GEM[ty]
    melee = base['type'] == 'melee'
    forms = sorted([s for s in skills.values() if s.get('form') == base['id']], key=lambda s: s['id'])
    X = {'classes': [cid]}
    p = f'atk_{cid}'
    node(f'{p}_root', 'attack', base['name'], base.get('icon', '⚔'), (1, 0), g, [('attackDamage', M, 0.05)],
         f"Your attack, from your {', '.join(items[i]['name'] for i in eq.values() if i in items and items[i].get('attack'))}: {base.get('description', '')} +5% attack damage per point.", dmg=True, extra=X)
    node(f'{p}_speed', 'attack', 'Quick Hands', '⏱', (0, 1), 'topaz', [('attackSpeed', M, 0.03)], '+3% attack speed per point.', [f'{p}_root'], extra=X)
    node(f'{p}_reach', 'attack', 'Long Reach' if not melee else 'Wide Swing', '📏', (1, 1), 'topaz', [('attackRange', M, 0.04)] + ([] if not melee else [('attackArc', A, 6)]),
         '+4% attack range per point' + ('' if not melee else ' and +6° wider swings') + '.', [f'{p}_root'], maxp=15, extra=X)
    node(f'{p}_keen', 'attack', 'Keen Edge' if melee else 'Steady Aim', '🎯', (2, 1), 'diamond', [('basicCrit', A, 0.012)], '+1.2% crit chance for your attack per point.', [f'{p}_root'], maxp=25, dmg=True, extra=X)
    if melee:
        node(f'{p}_more', 'attack', 'Follow-through', '⚔', (0, 2), g, [('extraHits', A, 0.06)], '+6% chance per point that a swing hits twice (over 100%: always, and the rest is a chance of a third).', [f'{p}_speed'], dmg=True, extra=X)
        node(f'{p}_impact', 'attack', 'Shockwave', '💥', (2, 2), 'onyx', [('splash', A, 0.12)], 'Each hit bursts around the monster: +0.12 m per point (half damage).', [f'{p}_keen'], maxp=15, dmg=True, extra=X)
    else:
        node(f'{p}_more', 'attack', 'Volley', '⇶', (0, 2), g, [('extraProj', A, 0.06)], '+6% chance per point of one more shot (over 100%: always, and the rest is a chance of another).', [f'{p}_speed'], dmg=True, extra=X)
        node(f'{p}_impact', 'attack', 'Piercing', '📌', (2, 2), 'diamond', [('pierce', A, 0.1)], '+10% chance per point that a shot goes through a monster to the next (over 100%: more).', [f'{p}_keen'], dmg=True, extra=X)
    node(f'{p}_thrift', 'attack', 'Economy of Motion', '🔷', (1, 2), 'amethyst', [('manaCost', M, -0.03)], 'Attacks cost 3% less mana per point (shrinks more and more slowly).', [f'{p}_reach'], extra=X)
    for k, f in enumerate(forms):
        node(f"{p}_form_{f['id']}", 'attack', f['name'], f.get('icon', '✦'), (k, 3), GEM[f.get('damageType', 'physical')], [],
             f"New attack form: {f['description']} Once learned, choose it with \"Use this attack\". Costs {f.get('mana', 0):g} mana per attack.",
             [f'{p}_more', f'{p}_thrift', f'{p}_impact'][min(k, 2):min(k, 2) + 1], base=4, maxp=1, extra={**X, 'unlockAttack': f['id']})
    node(f'{p}_master', 'attack', 'Weapon Master', '👑', (1, 4), g, [('attackDamage', M, 0.04), ('attackSpeed', M, 0.02)], '+4% attack damage and +2% attack speed per point.',
         [f"{p}_form_{forms[1]['id']}"] if len(forms) > 1 else [f'{p}_thrift'], base=3, dmg=True, extra=X)

# ---- power (Diamond)
node('power', 'power', 'Power', '💪', (1, 0), 'diamond', [('damage', M, 0.06)], '+6% hero damage (every type) per point.', dmg=True)
node('precision', 'power', 'Precision', '🎯', (0, 1), 'diamond', [('critChance', A, 0.02)], '+2% crit chance per point.', ['power'], dmg=True)
node('ferocity', 'power', 'Ferocity', '💢', (2, 1), 'diamond', [('critDamage', A, 0.1)], '+0.1× crit damage per point.', ['power'], dmg=True)
node('crit_study', 'power', 'Critical Study', '🧠', (0, 2), 'diamond', [('critEffect', A, 0.04)], 'Every crit counts as stronger when its effect (stun, burn, chill ...) is worked out: +4% per point.', ['precision'], base=2, maxp=10)
node('lasting', 'power', 'Lasting Effects', '⏳', (2, 2), 'diamond', [('critDuration', A, 0.04)], 'Every crit effect lasts 4% longer per point.', ['ferocity'], base=2, maxp=10)
# area of effect (v9): no limit, 1% per point, cheap to keep raising
node('attack_area', 'power', 'Wide Strikes', '🌀', (0, 3), 'onyx', [('attackArea', A, 0.01)], '+1% area of effect for your attack per point (swing reach, blasts and shockwaves). No limit.', ['crit_study'], base=1, growth=1.03)
node('spell_area', 'spellcasting', 'Wide Spells', '🌌', (1, 2), 'amethyst', [('spellArea', A, 0.02)], '+2% area of effect for your active skills per point (blasts, novas, rain, clouds, reach). No limit.', ['overcharge'], base=1, growth=1.03)
# ---- spellcasting (v9): the active skills as a whole; stronger or faster casting costs more mana
node('spellcraft', 'spellcasting', 'Spellcraft', '📖', (1, 0), 'amethyst', [('spellDamage', A, 0.05), ('spellCost', A, 0.02)], '+5% active skill damage per point. Each point: skills cost 2% more mana.')
node('frugal', 'spellcasting', 'Frugal Casting', '🪙', (0, 1), 'sapphire', [('spellCost', A, -0.04)], 'Active skills cost 4% less mana per point (up to 10 points).', ['spellcraft'], maxp=10)
node('overcharge', 'spellcasting', 'Overcharge', '⚡', (1, 1), 'topaz', [('spellDamage', A, 0.1), ('spellCost', A, 0.06)], '+10% active skill damage per point, but skills cost 6% more mana.', ['spellcraft'], maxp=20)
node('quick_recall', 'spellcasting', 'Quick Recall', '⏱', (2, 1), 'topaz', [('spellCooldown', A, -0.05), ('spellCost', A, 0.04)], 'Active skills recharge 5% faster per point (shrinks more and more slowly), but cost 4% more mana.', ['spellcraft'], maxp=20)
node('reservoir', 'spellcasting', 'Deep Reservoir', '🏺', (0, 2), 'amethyst', [('maxMana', M, 0.06)], '+6% maximum mana per point.', ['frugal'])
node('channeling', 'spellcasting', 'Channeling', '🌊', (2, 2), 'emerald', [('manaRegen', M, 0.06)], '+6% mana regeneration per point.', ['quick_recall'])
node('archmage', 'spellcasting', 'Archmage', '🧙', (1, 3), 'amethyst', [('spellDamage', A, 0.05), ('spellCooldown', A, -0.02)], '+5% active skill damage and 2% faster recharge per point.', ['overcharge', 'reservoir', 'channeling'], base=3)
# ---- potions (v9): two flasks that refill 1 point a second; drink when full (5 s apart)
node('flask_craft', 'potions', 'Flask Craft', '⚗', (1, 0), 'emerald', [('flaskSize', M, 0.1)], 'Both flasks hold 10% more per point.')
node('healing_draught', 'potions', 'Healing Draught', '❤', (0, 1), 'emerald', [('hpFlask', A, 8)], 'The health flask holds 8 more per point.', ['flask_craft'])
node('quick_brew', 'potions', 'Quick Brew', '⏱', (1, 1), 'topaz', [('flaskRefill', M, 0.08)], 'Flasks refill 8% faster per point.', ['flask_craft'])
node('mana_draught', 'potions', 'Mana Draught', '🔷', (2, 1), 'amethyst', [('manaFlask', A, 6)], 'The mana flask holds 6 more per point.', ['flask_craft'])
node('bottomless', 'potions', 'Bottomless', '🍶', (1, 2), 'amethyst', [('flaskSave', A, 0.02)], '+2% chance per point that a drink does not empty the flask (up to 50%).', ['quick_brew'], maxp=25)
node('iron_tonic', 'potions', 'Iron Tonic', '🛡', (0, 2), 'onyx', [('hpPotionShield', A, 0.04)], 'The health potion also gives a shield worth 4% of your health per point, for a few seconds.', ['healing_draught'], maxp=20)
node('stoneflesh', 'potions', 'Stoneflesh', '🗿', (0, 3), 'onyx', [('hpPotionResist', A, 0.03)], 'After a health potion you take 3% less damage per point for a few seconds (up to 50%).', ['iron_tonic'], maxp=15)
node('lasting_tonic', 'potions', 'Lasting Tonic', '⏳', (0, 4), 'emerald', [('hpPotionDuration', A, 0.1)], 'The health potion\'s shield and toughness last 10% longer per point.', ['stoneflesh'], maxp=20)
node('battle_elixir', 'potions', 'Battle Elixir', '✨', (2, 2), 'amethyst', [('manaPotionBuff', A, 0.05)], '+5% chance per point that the mana potion also gives a battle buff: faster attacks, a burst of elemental damage or sharper crits.', ['mana_draught'], maxp=20)
node('potent_elixir', 'potions', 'Potent Elixir', '💥', (2, 3), 'ruby', [('manaPotionPower', A, 0.1)], 'Battle buffs are 10% stronger per point.', ['battle_elixir'], maxp=20)
node('lingering_elixir', 'potions', 'Lingering Elixir', '⌛', (2, 4), 'sapphire', [('manaPotionDuration', A, 0.1)], 'Battle buffs last 10% longer per point.', ['potent_elixir'], maxp=20)
# ---- speed (Topaz): attack speed, then movement
node('swiftness', 'speed', 'Swiftness', '💨', (1, 0), 'topaz', [('attackSpeed', M, 0.05)], '+5% attack speed per point.')
node('fleet_foot', 'speed', 'Fleet Foot', '👟', (0, 1), 'topaz', [('moveSpeed', M, 0.04)], '+4% move speed per point.', ['swiftness'])
node('rhythm', 'speed', 'Battle Rhythm', '🥁', (2, 1), 'topaz', [('attackSpeed', M, 0.02), ('moveSpeed', M, 0.02)], '+2% attack speed and +2% move speed per point.', ['swiftness'])
node('light_step', 'speed', 'Light Step', '🍃', (0, 2), 'topaz', [('dodge', A, 0.015)], '+1.5% chance per point to dodge a blow (up to 50%).', ['fleet_foot'], maxp=20)
node('quick_feet', 'speed', 'Quick Feet', '🏃', (1, 2), 'topaz', [('moveSpeed', M, 0.03)], '+3% move speed per point.', ['fleet_foot', 'rhythm'], maxp=15)
node('tempo', 'speed', 'Tempo', '🎵', (2, 2), 'topaz', [('attackSpeed', M, 0.03)], '+3% attack speed per point.', ['rhythm'])
node('slipstream', 'speed', 'Slipstream', '🌀', (1, 3), 'topaz', [('moveSpeed', M, 0.03), ('dodge', A, 0.01)], '+3% move speed and +1% dodge per point.', ['quick_feet'], base=2, maxp=15)
# ---- mana (Amethyst; regeneration Emerald; thrift Sapphire)
node('mana_pool', 'mana', 'Mana Pool', '🔷', (1, 0), 'amethyst', [('maxMana', M, 0.08)], '+8% maximum mana per point.')
node('meditation', 'mana', 'Meditation', '🧘', (0, 1), 'emerald', [('manaRegen', M, 0.06)], '+6% mana regeneration per point.', ['mana_pool'])
node('siphon', 'mana', 'Siphon', '🩸', (2, 1), 'amethyst', [('manaOnHit', A, 0.12)], '+0.12 mana for every monster an attack hits, per point.', ['mana_pool'], maxp=20)
node('efficiency', 'mana', 'Efficiency', '⚗', (0, 2), 'sapphire', [('manaCost', M, -0.03)], 'Attacks cost 3% less mana per point (shrinks more and more slowly).', ['meditation'], base=2)
node('soul_harvest', 'mana', 'Soul Harvest', '👻', (2, 2), 'amethyst', [('manaOnKill', A, 0.6)], '+0.6 mana for every monster you finish off, per point.', ['siphon'], maxp=20)
node('wellspring', 'mana', 'Wellspring', '⛲', (1, 3), 'emerald', [('maxMana', M, 0.05), ('manaRegen', M, 0.05)], '+5% maximum mana and +5% mana regeneration per point.', ['efficiency', 'soul_harvest'], base=3)
# ---- survival (Onyx; regeneration Emerald)
node('vitality', 'survival', 'Vitality', '❤', (1, 0), 'onyx', [('maxHp', M, 0.06)], '+6% hero health per point.')
node('regeneration', 'survival', 'Regeneration', '🌿', (0, 1), 'emerald', [('hpRegen', A, 0.8)], '+0.8 health per second per point.', ['vitality'])
node('iron_skin', 'survival', 'Iron Skin', '🛡', (2, 1), 'onyx', [('armour', A, 4)], '+4 armour per point.', ['vitality'])
node('cavern_walls', 'survival', 'Cavern Walls', '🏰', (1, 2), 'onyx', [('cavernHp', M, 0.1)], '+10% cavern health per point.', ['regeneration', 'iron_skin'])
node('mending_stones', 'survival', 'Mending Stones', '💚', (1, 3), 'emerald', [('cavernRegen', A, 3)], '+3 cavern health per second per point.', ['cavern_walls'], base=2)
# ---- fortune (Amethyst; growth Emerald)
node('fortune', 'fortune', 'Fortune', '🪙', (1, 0), 'amethyst', [('goldFind', M, 0.05)], '+5% gold from monsters per point.')
node('war_chest', 'fortune', 'War Chest', '💰', (2, 1), 'amethyst', [('startGold', A, 20)], '+20 starting gold per point.', ['fortune'])
node('prospector', 'fortune', 'Prospector', '🔷', (0, 1), 'amethyst', [('stoneFind', M, 0.08)], '+8% energy stone drop chance per point.', ['fortune'], base=2)
node('gem_hunter', 'fortune', 'Gem Hunter', '💎', (0, 2), 'amethyst', [('gemFind', M, 0.05)], '+5% chance per point that an enchanted monster drops one more gem.', ['prospector'], base=2)
node('magnet', 'fortune', 'Magnet', '🧲', (2, 2), 'emerald', [('pickupRadius', M, 0.15)], '+15% pick-up range per point.', ['war_chest'])
node('scholar', 'fortune', 'Scholar', '📖', (1, 3), 'emerald', [('xpGain', M, 0.08)], '+8% experience per point.', ['gem_hunter', 'magnet'])

# ---- one branch per damage type: flat damage first (the hero has none of most types to begin with), then %, crit power, more
NAMES = {
    'physical': (('Weighted Blows', '🔨'), ('Weapon Mastery', '⚔'), ('Crushing Crits', '😵'), None, None),
    'fire': (('Ember Touch', '🕯'), ('Fire Affinity', '🔥'), ('Searing Crits', '♨'), ('Flame Edge', '🗡', 'gainPhysicalFire', 0.05, 10, 'Physical hits also deal fire damage.'), None),
    'cold': (('Frost Touch', '🧊'), ('Cold Affinity', '❄'), ('Biting Crits', '🥶'), ('Frost Edge', '🗡', 'gainPhysicalCold', 0.05, 10, 'Physical hits also deal cold damage.'), ('Deep Freeze', '🏔', 'critFreeze', 0.05, 10, 'Cold crits may freeze instead of chilling.')),
    'poison': (('Venom Touch', '🫧'), ('Poison Affinity', '☠'), ('Enfeebling Crits', '🥀'), ('Venom Edge', '🗡', 'gainPhysicalPoison', 0.05, 10, 'Physical hits also poison.'), None),
    'arcane': (('Mana Touch', '✨'), ('Arcane Affinity', '✦'), ('Disrupting Crits', '🧶'), ('Mystic Edge', '🗡', 'gainPhysicalArcane', 0.05, 10, 'Physical hits also deal arcane damage.'), ('Storm Weave', '⚡', 'gainArcaneLightning', 0.06, 10, 'Arcane hits also deal lightning damage.')),
    'lightning': (('Static Touch', '🔌'), ('Lightning Affinity', '⚡'), ('Shocking Crits', '🔋'), ('Static Edge', '🗡', 'gainPhysicalLightning', 0.05, 10, 'Physical hits also deal lightning damage.'), None),
    'seismic': (('Tremor Touch', '🪨'), ('Seismic Affinity', '〰'), ('Quaking Crits', '🌋'), ('Tremor Edge', '🗡', 'gainPhysicalSeismic', 0.05, 10, 'Physical hits also deal seismic damage.'), ('Aftershocks', '📳', 'novaChain', 0.5, 4, 'Seismic novas chain further through a crowd.')),
}
EFFECT = {'physical': 'stun', 'fire': 'burning', 'cold': 'chill', 'poison': 'weakening', 'arcane': 'disruption', 'lightning': 'shock', 'seismic': 'quake (knockback, stun and nova)'}
for ty, (flat, aff, crit, edge, more) in NAMES.items():
    g = GEM[ty]
    node(f'el_{ty}_flat', ty, flat[0], flat[1], (1, 0), g, [(f'{ty}Flat', A, 1)],
         f'Every attack deals +1 {ty} damage per point (raised by your damage bonuses; added to the attack if it is {ty}, otherwise an extra hit of {ty}).', maxp=30, growth=1.25, dmg=True)
    node(f'el_{ty}', ty, aff[0], aff[1], (1, 1), g, [(f'{ty}Damage', M, 0.06)], f'+6% {ty} damage per point.', [f'el_{ty}_flat'], dmg=True)
    node(f'el_{ty}_crit', ty, crit[0], crit[1], (0, 2), g, [(f'{ty}CritPower', A, 0.08)], f'+8% {ty} crit power per point: stronger, longer {EFFECT[ty]}.', [f'el_{ty}'], maxp=15)
    if edge:
        n3, i3, st3, v3, mx3, d3 = edge
        node(f'el_{ty}_3', ty, n3, i3, (2, 2), g, [(st3, A, v3)], f'{d3} +{v3 * 100:g}% per point.', [f'el_{ty}'], base=2, maxp=mx3, dmg=True)
    if more:
        n4, i4, st4, v4, mx4, d4 = more
        txt = f'+{v4:g} chain per point (fractions are chances).' if st4 == 'novaChain' else f'+{v4 * 100:g}% per point.'
        node(f'el_{ty}_4', ty, n4, i4, (1, 3), g, [(st4, A, v4)], f'{d4} {txt}', [f'el_{ty}_crit', f'el_{ty}_3'] if edge else [f'el_{ty}_crit'], base=3, maxp=mx4)

# ---- active skills (a separate tab, "tab": "active"): one branch per skill. The first node learns the skill; the rest improve it.
#      Per-skill stats (all "add"): skill_<id>_damage (+share), _cooldown (negative: shorter), _mana (negative: cheaper; damage
#      points make it a little dearer), _area (+share of range / blast / spread), _count (more shots, arrows or hits), _duration.
for s in sorted([x for x in skills.values() if x.get('active') and x['type'] != 'summon'], key=lambda x: x['id']):
    sid, ty = s['id'], s.get('damageType', 'physical'); g = GEM[ty] if s.get('damage') else 'amethyst'
    X = {'tab': 'active'}
    k = f'skill_{sid}'
    need = ', '.join(s.get('weapon') or []) or 'no weapon'
    node(f'act_{sid}', sid, s['name'], s.get('icon', '✦'), (1, 0), g, [], f"Learn {s['name']}: {s.get('description', '')}", base=3, maxp=1, extra={**X, 'unlockActive': sid})
    dmg_name = 'Empower' if s['type'] != 'buff' else 'Rousing Verse'
    node(f'act_{sid}_power', sid, dmg_name, '💥', (0, 1), g, [(f'{k}_damage', A, 0.1), (f'{k}_mana', A, 0.03)],
         ('+10% skill damage' if s['type'] != 'buff' else '+10% stronger buff') + ' per point. Each point: the skill costs 3% more mana.', [f'act_{sid}'], extra=X)
    node(f'act_{sid}_haste', sid, 'Haste', '⏱', (1, 1), 'topaz', [(f'{k}_cooldown', A, -0.05)], 'The skill recharges 5% faster per point (shrinks more and more slowly).', [f'act_{sid}'], extra=X)
    t = s['type']
    if t == 'projectile' and s.get('amount', 1) > 1: third = ('Spread Fire', '⇶', 'count', 0.5, 'Half an extra shot per point (fractions are chances).')
    elif t == 'rain': third = ('Downpour', '🌧', 'count', 2, '+2 arrows per point (at most 20 extra; Wide Volley raises the limit).')
    elif t == 'buff': third = ('Long Song', '🎶', 'duration', 0.08, 'The song lasts 8% longer per point.')
    elif t == 'dash_strike': third = ('Long Dive', '🏃', 'area', 0.08, '+8% dive distance per point.')
    elif s.get('pulses', 1) > 1: third = ('Flurry', '⚔', 'count', 0.25, '+25% chance per point of one more pulse (over 100%: more).')
    else: third = ('Wide Reach', '📏', 'area', 0.08, '+8% range / blast size per point.')
    node(f'act_{sid}_3', sid, third[0], third[1], (2, 1), 'onyx', [(f'{k}_{third[2]}', A, third[3])], third[4], [f'act_{sid}'], maxp=30 if t == 'rain' else 15, extra=X)
    if t == 'rain':  # v10: a wider landing zone; every 3 points also lets Downpour go 2 arrows higher (the cap), spread thinner
        node(f'act_{sid}_size', sid, 'Wide Volley', '⛶', (2, 2), 'onyx', [(f'{k}_size', A, 0.08), (f'{k}_mana', A, 0.02)],
             'The arrows land over an area 8% wider per point. Every 3 points also raise the most arrows Downpour can add by 2 (the arrows still spread out: each patch of ground gets a little less, never more). Each point: the skill costs 2% more mana.',
             [f'act_{sid}_3'], maxp=30, extra=X)
    node(f'act_{sid}_focus', sid, 'Focus', '🔷', (1, 2), 'amethyst', [(f'{k}_mana', A, -0.05)], 'The skill costs 5% less mana per point (shrinks more and more slowly).', [f'act_{sid}_haste'], extra=X)
    node(f'act_{sid}_master', sid, 'Mastery', '👑', (1, 3), g, [(f'{k}_damage', A, 0.06), (f'{k}_cooldown', A, -0.02)], '+6% skill damage (or buff strength) and 2% faster recharge per point.',
         [f'act_{sid}_power', f'act_{sid}_focus', f'act_{sid}_3'], base=3, extra=X)




# ---- summons (v12): minions that fight beside the hero. Legion raises how many can be out at once: no limit, but each point
#      needs ever more points already spent in summoning (this or any other summon branch, and Necromancy): 6, 18, 36, 60 ...
#      ("gateTri": the n-th point needs gateTri x n(n+1)/2). Stronger minions cost more mana to call.
for s in sorted([x for x in skills.values() if x.get('type') == 'summon'], key=lambda x: x['id']):
    sid = s['id']; k = f'skill_{sid}'; X = {'tab': 'active', 'summon': True}; g = GEM[s.get('damageType', 'physical')]; mn = s['minion']
    node(f'act_{sid}', sid, s['name'], s.get('icon', '✦'), (1, 0), g, [], f"Learn {s['name']}: {s.get('description', '')}", base=3, maxp=1, extra={**X, 'unlockActive': sid})
    node(f'act_{sid}_power', sid, 'Dark Strength', '💥', (0, 1), g, [(f'{k}_damage', A, 0.1), (f'{k}_mana', A, 0.03)], f"{mn['name']}s hit 10% harder per point. Each point: the spell costs 3% more mana.", [f'act_{sid}'], extra=X)
    node(f'act_{sid}_haste', sid, 'Quick Rites', '⏱', (1, 1), 'topaz', [(f'{k}_cooldown', A, -0.05)], 'The spell recharges 5% faster per point (shrinks more and more slowly).', [f'act_{sid}'], extra=X)
    node(f'act_{sid}_hp', sid, 'Sturdy Bones' if 'skeleton' in sid else 'Vigor', '❤', (2, 1), 'onyx', [(f'{k}_hp', A, 0.12), (f'{k}_mana', A, 0.02)], f"{mn['name']}s have 12% more health per point. Each point: the spell costs 2% more mana.", [f'act_{sid}'], extra=X)
    node(f'act_{sid}_rate', sid, 'Ferocity', '⚡', (0, 2), 'topaz', [(f'{k}_rate', A, 0.06), (f'{k}_mana', A, 0.02)], f"{mn['name']}s attack 6% faster per point. Each point: the spell costs 2% more mana.", [f'act_{sid}_power'], maxp=20, extra=X)
    node(f'act_{sid}_legion', sid, 'Legion', '👥', (1, 2), 'amethyst', [(f'{k}_cap', A, 1), (f'{k}_mana', A, 0.05)],
         f"+1 {mn['name']} out at once per point (no limit). Each point needs more summoning points already spent: 6 for the first, then 18, 36, 60 ... (this or any summon branch, and Necromancy). Each point: the spell costs 5% more mana.",
         [f'act_{sid}_haste'], base=2, growth=1.6, extra={**X, 'gateTri': 6})
    node(f'act_{sid}_speed', sid, 'Swiftness' if not mn.get('ranged') else 'Long Sight', '👟' if not mn.get('ranged') else '🔭', (2, 2), 'topaz',
         [(f'{k}_speed', A, 0.05)] if not mn.get('ranged') else [(f'{k}_range', A, 0.05)], f"{mn['name']}s move 5% faster per point." if not mn.get('ranged') else f"{mn['name']}s shoot 5% further per point.", [f'act_{sid}_hp'], maxp=15, extra=X)
    node(f'act_{sid}_master', sid, 'Mastery', '👑', (1, 3), g, [(f'{k}_damage', A, 0.06), (f'{k}_hp', A, 0.06), (f'{k}_cooldown', A, -0.02), (f'{k}_mana', A, 0.03)],
         f"+6% {mn['name']} damage and health, 2% faster recharge per point. Each point: the spell costs 3% more mana.", [f'act_{sid}_rate', f'act_{sid}_legion', f'act_{sid}_speed'], base=3, extra=X)

# ---- Necromancy (passive branch, v12): every minion, whatever summoned it
node('necro_pact', 'necromancy', 'Dark Pact', '🩸', (1, 0), 'amethyst', [('minionDamage', M, 0.05)], 'Your minions deal 5% more damage per point.')
node('necro_bone', 'necromancy', 'Bone Armour', '🦴', (0, 1), 'onyx', [('minionLife', M, 0.06)], 'Your minions have 6% more health per point.', ['necro_pact'])
node('necro_command', 'necromancy', 'Dark Command', '📯', (2, 1), 'topaz', [('minionRate', M, 0.04)], 'Your minions attack 4% faster per point.', ['necro_pact'], maxp=20)
node('necro_soul', 'necromancy', 'Soul Siphon', '💚', (0, 2), 'emerald', [('minionLeech', A, 0.01)], 'Your minions heal themselves by 1% of the damage they deal per point.', ['necro_bone'], maxp=20)
node('necro_haste', 'necromancy', 'Restless Dead', '👟', (2, 2), 'topaz', [('minionSpeed', M, 0.04)], 'Your minions move 4% faster per point.', ['necro_command'], maxp=15)
node('necro_horde', 'necromancy', 'Endless Horde', '👥', (1, 3), 'amethyst', [('minionCap', A, 1)],
     '+1 minion of every kind out at once per point (no limit). Each point needs ever more summoning points already spent: 10, 30, 60, 100 ...', ['necro_soul', 'necro_haste'], base=4, growth=1.7, extra={'gateTri': 10})

# ---- auras (v10): learned in the Active tab, one on at a time. They reserve mana (flat, the pool shrinks while on) and drain
#      mana every second. Every point makes the aura stronger or wider AND reserves / drains more: nothing here makes it cheaper.
for s in sorted([x for x in skills.values() if x.get('aura')], key=lambda x: x['id']):
    sid = s['id']; k = f'skill_{sid}'; X = {'tab': 'active', 'aura': True}
    node(f'act_{sid}', sid, s['name'], s.get('icon', '✦'), (1, 0), 'amethyst', [], f"Learn {s['name']}: {s.get('description', '')}", base=3, maxp=1, extra={**X, 'unlockAura': sid})
    node(f'act_{sid}_power', sid, 'Potency', '💥', (0, 1), 'amethyst', [(f'{k}_power', A, 0.1), (f'{k}_reserve', A, 2), (f'{k}_drain', A, 0.05)],
         '+10% aura strength per point. Each point: +2 mana reserved and +0.05 mana a second.', [f'act_{sid}'], extra=X)
    node(f'act_{sid}_reach', sid, 'Reach', '⭕', (2, 1), 'onyx', [(f'{k}_area', A, 0.08), (f'{k}_reserve', A, 1), (f'{k}_drain', A, 0.04)],
         '+8% aura radius per point. Each point: +1 mana reserved and +0.04 mana a second.', [f'act_{sid}'], maxp=15, extra=X)
    node(f'act_{sid}_master', sid, 'Resonance', '👑', (1, 2), 'amethyst', [(f'{k}_power', A, 0.06), (f'{k}_area', A, 0.03), (f'{k}_reserve', A, 3), (f'{k}_drain', A, 0.08)],
         '+6% strength and +3% radius per point. Each point: +3 mana reserved and +0.08 mana a second.', [f'act_{sid}_power', f'act_{sid}_reach'], base=3, extra=X)

# ---- class dodge skills (v10): the dodge button. Always known (no learning); every point improves it. One branch per class,
#      shown first in the Active tab. Stats: skill_<id>_<key> (add). Points that make it stronger also make it cost more mana.
def mv(sid, cls, nid, name, icon, pos, gem, effs, mana, desc, req=None, maxp=None, base=1, gate=None):
    e = list(effs) + ([(f'skill_{sid}_mana', A, mana)] if mana else [])
    d = desc + (f' Each point: the dodge costs +{mana * 100:g}% mana.' if mana else '')
    node(nid, sid, name, icon, pos, gem, e, d, req, base=base, maxp=maxp, extra={'tab': 'active', 'classes': [cls], 'movement': True, **({'gateBranch': gate} if gate else {})})
def K(sid, key): return f'skill_{sid}_{key}'
S = 'shield_charge'
mv(S, 'warrior', 'mv_charge', 'Shield Charge', '🛡', (1, 0), 'diamond', [(K(S, 'damage'), A, 0.08)], 0.03, 'Your dodge button (always known; needs a shield, else a plain sidestep). +8% charge and shockwave damage per point.')
mv(S, 'warrior', 'mv_charge_cd', 'Quick Recovery', '⏱', (0, 1), 'topaz', [(K(S, 'cooldown'), A, -0.05)], 0.02, 'Recharges 5% faster per point (shrinks more and more slowly).', ['mv_charge'])
mv(S, 'warrior', 'mv_charge_slam', 'Heavy Slam', '💥', (1, 1), 'diamond', [(K(S, 'damage'), A, 0.12)], 0.04, '+12% damage per point.', ['mv_charge'])
mv(S, 'warrior', 'mv_charge_wide', 'Wide Shockwave', '⭕', (2, 1), 'onyx', [(K(S, 'area'), A, 0.08)], 0.03, '+8% shockwave size and charge width per point.', ['mv_charge'], maxp=15)
mv(S, 'warrior', 'mv_charge_far', 'Long Charge', '🏃', (0, 2), 'topaz', [(K(S, 'distance'), A, 0.06)], 0.02, '+6% charge distance per point.', ['mv_charge_cd'], maxp=15)
mv(S, 'warrior', 'mv_charge_kb', 'Bulldoze', '🐂', (2, 2), 'onyx', [(K(S, 'kb'), A, 0.1)], 0.02, 'Monsters are thrown 10% further per point.', ['mv_charge_wide'], maxp=15)
mv(S, 'warrior', 'mv_charge_master', 'Juggernaut', '👑', (1, 3), 'diamond', [(K(S, 'damage'), A, 0.05), (K(S, 'area'), A, 0.02), (K(S, 'cooldown'), A, -0.02)], 0.04, '+5% damage, +2% size and 2% faster recharge per point.', ['mv_charge_slam', 'mv_charge_far', 'mv_charge_kb'], base=3)
mv(S, 'warrior', 'mv_charge_quake', 'Rolling Thunder', 'art/icons/set/quake.svg', (2, 3), 'onyx', [(K(S, 'quake'), A, 1), (K(S, 'mana'), A, 0.03)], 0, 'Opens at 10 points in the Shield Charge tree. Every monster you shove aside in the charge sets off a small shock: seismic damage to everything within 1.8 m, half as hard as the charge itself and 12% harder for each point after the first. Each point: the dodge costs +3% mana.', ['mv_charge_kb'], base=2, gate=10) # v80
mv(S, 'warrior', 'mv_charge_ward', 'Rampart', 'art/icons/set/shield.svg', (1, 4), 'diamond', [(K(S, 'ward'), A, 1), (K(S, 'mana'), A, 0.05)], 0, 'Opens at 20 points in the Shield Charge tree. After the charge white shields turn round you for 5 seconds: every hit does 6 less damage (never more than nine tenths of it). Each further point: 2 less damage and 0.25 seconds longer. Each point: the dodge costs +5% mana.', ['mv_charge_master'], base=4, gate=20) # v80
mv(S, 'warrior', 'mv_charge_lure', 'Come and Get Me', 'art/icons/set/target.svg', (2, 4), 'ruby', [(K(S, 'lure'), A, 1)], 0, 'Opens at 40 points in the Shield Charge tree. For as long as the white shields of Rampart turn round you, every monster in the battle goes for you and nobody else.', ['mv_charge_ward'], base=10, gate=40, maxp=1) # v80
S = 'earth_wall'
mv(S, 'mage', 'mv_earth', 'Power of Earth', '⛰', (1, 0), 'onyx', [(K(S, 'damage'), A, 0.08)], 0.03, 'Your dodge button (always known; needs a staff, else a plain sidestep). +8% damage per point.')
mv(S, 'mage', 'mv_earth_hp', 'Sturdy Stone', '🪨', (0, 1), 'onyx', [(K(S, 'hp'), A, 0.15)], 0.03, 'Walls have 15% more health per point.', ['mv_earth'])
mv(S, 'mage', 'mv_earth_crush', 'Crushing Earth', '💥', (1, 1), 'onyx', [(K(S, 'damage'), A, 0.15)], 0.05, '+15% damage per point.', ['mv_earth'])
mv(S, 'mage', 'mv_earth_last', 'Lasting Stone', '⌛', (2, 1), 'sapphire', [(K(S, 'duration'), A, 0.2)], 0.03, 'Walls stand 20% longer per point (3 s to start).', ['mv_earth'], maxp=25)
mv(S, 'mage', 'mv_earth_long', 'Long Wall', '🧱', (0, 2), 'onyx', [(K(S, 'count'), A, 0.1)], 0.04, '+10% chance per point of one more wall tile (over 100%: always one more, and the rest a chance of another).', ['mv_earth_hp'], maxp=30)
mv(S, 'mage', 'mv_earth_quake', 'Upheaval', '〰', (1, 2), 'onyx', [(K(S, 'area'), A, 0.08), (K(S, 'kb'), A, 0.08)], 0.03, '+8% blast size and knockback per point.', ['mv_earth_crush'], maxp=15)
mv(S, 'mage', 'mv_earth_cd', 'Quick Recovery', '⏱', (2, 2), 'topaz', [(K(S, 'cooldown'), A, -0.05)], 0.02, 'Recharges 5% faster per point (shrinks more and more slowly).', ['mv_earth_last'])
mv(S, 'mage', 'mv_earth_master', 'Mountain Heart', '👑', (1, 3), 'onyx', [(K(S, 'damage'), A, 0.06), (K(S, 'hp'), A, 0.06)], 0.04, '+6% damage and wall health per point.', ['mv_earth_long', 'mv_earth_quake', 'mv_earth_cd'], base=3)
S = 'escape'
mv(S, 'ranger', 'mv_escape', 'Escape', '🏃', (1, 0), 'topaz', [(K(S, 'distance'), A, 0.04)], 0.01, 'Your dodge button (always known). +4% distance per point.')
mv(S, 'ranger', 'mv_escape_far', 'Long Legs', '👟', (0, 1), 'topaz', [(K(S, 'distance'), A, 0.06)], 0.01, '+6% distance per point.', ['mv_escape'], maxp=15)
mv(S, 'ranger', 'mv_escape_cd', 'Quick Recovery', '⏱', (1, 1), 'topaz', [(K(S, 'cooldown'), A, -0.05)], 0.02, 'Recharges 5% faster per point (shrinks more and more slowly).', ['mv_escape'])
mv(S, 'ranger', 'mv_escape_guard', 'Guarded Retreat', '🛡', (2, 1), 'onyx', [(K(S, 'guard'), A, 1)], 0.03, 'After escaping, every hit on you is 1 smaller per point.', ['mv_escape'], maxp=20)
mv(S, 'ranger', 'mv_escape_dodge', 'Evasion', '💨', (0, 2), 'topaz', [(K(S, 'dodge'), A, 0.03)], 0.03, 'After escaping, +3% dodge chance per point (all dodge together up to 60%).', ['mv_escape_far'], maxp=15)
mv(S, 'ranger', 'mv_escape_last', 'Lingering', '⌛', (1, 2), 'sapphire', [(K(S, 'duration'), A, 0.1)], 0.02, 'The after-escape effects last 10% longer per point.', ['mv_escape_cd'])
mv(S, 'ranger', 'mv_escape_heal', 'Second Wind', '🌿', (2, 2), 'emerald', [(K(S, 'heal'), A, 0.01)], 0.03, 'Escaping heals 1% of your health per point.', ['mv_escape_guard'], maxp=20)
mv(S, 'ranger', 'mv_escape_master', "Hunter's Instinct", '👑', (1, 3), 'topaz', [(K(S, 'power'), A, 0.08)], 0.04, 'The after-escape effects are 8% stronger per point.', ['mv_escape_dodge', 'mv_escape_last', 'mv_escape_heal'], base=3)
S = 'spin_dance'
mv(S, 'harlequin', 'mv_spin', 'Spinning Dance', '🌀', (1, 0), 'diamond', [(K(S, 'damage'), A, 0.1)], 0.03, 'Your dodge button (always known; not with a two-handed weapon, else a plain sidestep). +10% spin damage per point.')
mv(S, 'harlequin', 'mv_spin_far', 'Long Twirl', '👟', (0, 1), 'topaz', [(K(S, 'distance'), A, 0.06)], 0.01, '+6% distance per point.', ['mv_spin'], maxp=15)
mv(S, 'harlequin', 'mv_spin_cd', 'Quick Recovery', '⏱', (1, 1), 'topaz', [(K(S, 'cooldown'), A, -0.05)], 0.02, 'Recharges 5% faster per point (shrinks more and more slowly).', ['mv_spin'])
mv(S, 'harlequin', 'mv_spin_tempo', 'Tempo', '⚡', (2, 1), 'topaz', [(K(S, 'as'), A, 0.03)], 0.03, 'After the dance, +3% attack speed per point.', ['mv_spin'], maxp=20)
mv(S, 'harlequin', 'mv_spin_crit', 'Precision', '🎯', (0, 2), 'diamond', [(K(S, 'crit'), A, 0.01)], 0.03, 'After the dance, +1% crit chance per point.', ['mv_spin_far'], maxp=20)
mv(S, 'harlequin', 'mv_spin_last', 'Lingering', '⌛', (1, 2), 'sapphire', [(K(S, 'duration'), A, 0.1)], 0.02, 'The after-dance effects last 10% longer per point.', ['mv_spin_cd'])
mv(S, 'harlequin', 'mv_spin_storm', 'Blade Storm', '🗡', (2, 2), 'diamond', [(K(S, 'damage'), A, 0.12), (K(S, 'area'), A, 0.05)], 0.04, '+12% spin damage and +5% width per point.', ['mv_spin_tempo'])
mv(S, 'harlequin', 'mv_spin_master', 'Crescendo', '👑', (1, 3), 'topaz', [(K(S, 'power'), A, 0.08)], 0.04, 'The after-dance effects are 8% stronger per point.', ['mv_spin_crit', 'mv_spin_last', 'mv_spin_storm'], base=3)
S = 'blast'
mv(S, 'bard', 'mv_blast', 'Blast', '📯', (1, 0), 'amethyst', [(K(S, 'damage'), A, 0.08)], 0.03, 'Your dodge button (always known). +8% damage per point.')
mv(S, 'bard', 'mv_blast_stun', 'Concussion', '💫', (0, 1), 'sapphire', [(K(S, 'stun'), A, 0.08)], 0.03, 'Stuns last 8% longer per point.', ['mv_blast'], maxp=20)
mv(S, 'bard', 'mv_blast_cd', 'Quick Recovery', '⏱', (1, 1), 'topaz', [(K(S, 'cooldown'), A, -0.05)], 0.02, 'Recharges 5% faster per point (shrinks more and more slowly).', ['mv_blast'])
mv(S, 'bard', 'mv_blast_area', 'Resonance', '⭕', (2, 1), 'amethyst', [(K(S, 'area'), A, 0.08)], 0.03, '+8% blast size per point.', ['mv_blast'], maxp=15)
mv(S, 'bard', 'mv_blast_shove', 'Shove', '👐', (0, 2), 'onyx', [(K(S, 'kbChance'), A, 0.08)], 0.02, '+8% chance per point to knock each stunned monster back.', ['mv_blast_stun'], maxp=13)
mv(S, 'bard', 'mv_blast_loud', 'Crescendo', '💥', (2, 2), 'amethyst', [(K(S, 'damage'), A, 0.12)], 0.04, '+12% damage per point.', ['mv_blast_area'])
mv(S, 'bard', 'mv_blast_far', 'Thunderous', '🌪', (0, 3), 'onyx', [(K(S, 'kb'), A, 0.1)], 0.02, 'Knocked-back monsters fly 10% further per point.', ['mv_blast_shove'], maxp=15)
mv(S, 'bard', 'mv_blast_heal', 'Soothing Chord', '💚', (1, 3), 'emerald', [(K(S, 'heal'), A, 0.02)], 0.04, 'The blast heals you and every hero in it by 2% of their health per point.', ['mv_blast_cd', 'mv_blast_loud'], maxp=20)
mv(S, 'bard', 'mv_blast_mana', 'Inspiring Chord', '🔷', (1, 4), 'amethyst', [(K(S, 'manaHeal'), A, 0.02)], 0.04, 'The blast restores 2% of mana to you and every hero in it, per point.', ['mv_blast_heal'], maxp=20)


S = 'effigy'
mv(S, 'summoner', 'mv_effigy', 'Effigy', '🎎', (1, 0), 'amethyst', [(K(S, 'hp'), A, 0.08)], 0.02, 'Your dodge button (always known). The effigy has 8% more health per point.')
mv(S, 'summoner', 'mv_effigy_last', 'Lasting Straw', '⌛', (0, 1), 'sapphire', [(K(S, 'duration'), A, 0.1)], 0.02, 'The effigy stands 10% longer per point (4 s to start).', ['mv_effigy'], maxp=25)
mv(S, 'summoner', 'mv_effigy_cd', 'Quick Recovery', '⏱', (1, 1), 'topaz', [(K(S, 'cooldown'), A, -0.05)], 0.02, 'Recharges 5% faster per point (shrinks more and more slowly).', ['mv_effigy'])
mv(S, 'summoner', 'mv_effigy_lure', 'Irresistible', '🧲', (2, 1), 'onyx', [(K(S, 'area'), A, 0.08)], 0.03, 'Monsters 8% further away go for the effigy, per point.', ['mv_effigy'], maxp=15)
mv(S, 'summoner', 'mv_effigy_far', 'Long Hop', '👟', (0, 2), 'topaz', [(K(S, 'distance'), A, 0.08)], 0.01, 'You hop 8% further back per point.', ['mv_effigy_last'], maxp=15)
mv(S, 'summoner', 'mv_effigy_burst', 'Rotten Stuffing', '☠', (2, 2), 'emerald', [(K(S, 'damage'), A, 0.15)], 0.04, 'When the effigy falls apart or is broken it bursts in a cloud of poison; +15% burst damage per point.', ['mv_effigy_lure'])
mv(S, 'summoner', 'mv_effigy_master', 'Puppet Master', '👑', (1, 3), 'amethyst', [(K(S, 'hp'), A, 0.05), (K(S, 'duration'), A, 0.04), (K(S, 'damage'), A, 0.06)], 0.03, '+5% effigy health, +4% time and +6% burst damage per point.', ['mv_effigy_far', 'mv_effigy_cd', 'mv_effigy_burst'], base=3)

# ---- checks and write
ids = {n['id']: n for n in nodes}
assert len(ids) == len(nodes)
spots = {}
for n in nodes:
    for r in n.get('requires', []): assert r in ids and ids[r]['branch'] == n['branch'], (n['id'], r)
    for c in (n.get('classes') or ['*']):
        k = (n['branch'], c, tuple(n['pos']))
        assert k not in spots, (n['id'], spots[k]); spots[k] = n['id']
for f in glob.glob(OUT + '/*.json'): os.remove(f)
for n in nodes:
    with open(f"{OUT}/{n['id']}.json", 'w') as fh: json.dump(n, fh, indent=2, ensure_ascii=False); fh.write('\n')
print(len(nodes), 'hero nodes in', len({n['branch'] for n in nodes}), 'branches')
