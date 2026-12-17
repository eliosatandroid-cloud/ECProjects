# Writes data/skilltree/*.json: the hero tree (v5). Every node costs the gem that matches what it does.
import json, os, glob
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'skilltree')
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
GEM = {'physical': 'diamond', 'fire': 'ruby', 'cold': 'sapphire', 'poison': 'emerald', 'arcane': 'amethyst', 'lightning': 'topaz', 'seismic': 'onyx'}
CAP = lambda x: x[0].upper() + x[1:]
nodes = []
def node(nid, name, icon, pos, gem, effects, desc, req=None, base=1, growth=1.35, maxp=None, extra=None):
    d = {'id': nid, 'name': name, 'icon': icon, 'pos': list(pos), 'cost': {'gem': gem, 'base': base, 'growth': growth},
         'effects': [{'stat': s, 'mode': m, 'perPoint': v} for s, m, v in effects], 'description': desc}
    if maxp: d['maxPoints'] = maxp
    if req: d['requires'] = req
    if extra: d.update(extra)
    nodes.append(d)
M, A = 'mult', 'add'
# ---- survival (col 0): Onyx for toughness, Emerald for life
node('vitality', 'Vitality', '❤', (0, 0), 'onyx', [('maxHp', M, 0.06)], '+6% hero health per point.')
node('regeneration', 'Regeneration', '🌿', (0, 1), 'emerald', [('hpRegen', A, 0.8)], '+0.8 health per second per point.', ['vitality'])
node('iron_skin', 'Iron Skin', '🛡', (0, 2), 'onyx', [('armour', A, 4)], '+4 armour per point.', ['regeneration'])
node('cavern_walls', 'Cavern Walls', '🏰', (0, 3), 'onyx', [('cavernHp', M, 0.1)], '+10% cavern health per point.', ['iron_skin'])
node('mending_stones', 'Mending Stones', '💚', (0, 4), 'emerald', [('cavernRegen', A, 3)], '+3 cavern health per second per point.', ['cavern_walls'], base=2)
# ---- offence (col 2): Diamond (physical: strength and precision)
node('power', 'Power', '💪', (2, 0), 'diamond', [('damage', M, 0.06)], '+6% hero damage (every type) per point.')
node('precision', 'Precision', '🎯', (2, 1), 'diamond', [('critChance', A, 0.02)], '+2% critical strike chance per point.', ['power'])
node('ferocity', 'Ferocity', '💢', (2, 2), 'diamond', [('critDamage', A, 0.1)], '+0.1× critical strike damage per point.', ['precision'])
node('mastery', 'Mastery', '✴', (3, 4), 'diamond', [('skillDamage', M, 0.1)], '+10% damage of your two class skills per point.', ['ferocity'], base=2)
# ---- speed (col 4): Topaz
node('swiftness', 'Swiftness', '💨', (4, 0), 'topaz', [('attackSpeed', M, 0.05)], '+5% attack speed per point.')
node('fleet_foot', 'Fleet Foot', '👟', (4, 1), 'topaz', [('moveSpeed', M, 0.04)], '+4% move speed per point.', ['swiftness'])
node('focus', 'Focus', '⏱', (4, 2), 'topaz', [('cooldown', M, -0.04)], '-4% skill cooldowns per point (shrinks more and more slowly).', ['fleet_foot'])
# ---- fortune (cols 6-7): Amethyst for fortune, Emerald for growth
node('fortune', 'Fortune', '🪙', (6, 0), 'amethyst', [('goldFind', M, 0.05)], '+5% gold from monsters per point.')
node('prospector', 'Prospector', '🔷', (6, 1), 'amethyst', [('stoneFind', M, 0.08)], '+8% energy stone drop chance per point.', ['fortune'], base=2)
node('gem_hunter', 'Gem Hunter', '💎', (6, 2), 'amethyst', [('gemFind', M, 0.08)], '+8% chance per point that an enchanted monster drops one more gem.', ['prospector'], base=2)
node('magnet', 'Magnet', '🧲', (6, 3), 'emerald', [('pickupRadius', M, 0.15)], '+15% pick-up range per point.', ['gem_hunter'])
node('scholar', 'Scholar', '📖', (6, 4), 'emerald', [('xpGain', M, 0.08)], '+8% experience per point.', ['magnet'])
node('war_chest', 'War Chest', '💰', (7, 1), 'amethyst', [('startGold', A, 20)], '+20 starting gold per point.', ['fortune'])
# ---- class skills: each class's own two nodes, paid in the gem of the skill's damage type
for f in sorted(glob.glob(D + '/classes/*.json')):
    c = json.load(open(f))
    for i, sid in enumerate(c['skills'][:2]):
        sk = json.load(open(f'{D}/skills/{sid}.json'))
        ty = sk.get('damageType') or ('arcane' if sk.get('type') == 'buff' else 'physical')
        node(f"technique_{c['id']}_{i + 1}", sk['name'], sk.get('icon', '①'), (2 + 2 * i, 3), GEM[ty], [],
             f"Learn {sk['name']} ({'button ' + str(i + 1)}). {sk.get('description', '')}", ['power'] if i == 0 else [f"technique_{c['id']}_1"],
             base=3 if i == 0 else 5, maxp=1, extra={'unlockSkill': i, 'classes': [c['id']]})
# ---- elements (cols 9-15): one column per damage type
COLS = ['physical', 'fire', 'cold', 'poison', 'arcane', 'lightning', 'seismic']
NAMES = {
    'physical': (('Weapon Mastery', '⚔'), ('Crushing Crits', '😵'), ('Critical Study', '💢', 'critEffect', 0.04, 10, 'Every crit counts as stronger when its effect (stun, burn, chill ...) is worked out.'), ('Lasting Effects', '⏳', 'critDuration', 0.04, 10, 'Every crit effect lasts longer.')),
    'fire': (('Fire Affinity', '🔥'), ('Searing Crits', '♨'), ('Flame Edge', '🗡', 'gainPhysicalFire', 0.05, 10, 'Physical hits also deal fire damage.'), None),
    'cold': (('Cold Affinity', '❄'), ('Biting Crits', '🥶'), ('Frost Edge', '🗡', 'gainPhysicalCold', 0.05, 10, 'Physical hits also deal cold damage.'), ('Deep Freeze', '🧊', 'critFreeze', 0.05, 10, 'Cold crits may freeze instead of chilling.')),
    'poison': (('Poison Affinity', '☠'), ('Enfeebling Crits', '🥀'), ('Venom Edge', '🗡', 'gainPhysicalPoison', 0.05, 10, 'Physical hits also poison.'), None),
    'arcane': (('Arcane Affinity', '✦'), ('Disrupting Crits', '🧶'), ('Mystic Edge', '🗡', 'gainPhysicalArcane', 0.05, 10, 'Physical hits also deal arcane damage.'), ('Storm Weave', '⚡', 'gainArcaneLightning', 0.06, 10, 'Arcane hits also deal lightning damage.')),
    'lightning': (('Lightning Affinity', '⚡'), ('Shocking Crits', '🔋'), ('Static Edge', '🗡', 'gainPhysicalLightning', 0.05, 10, 'Physical hits also deal lightning damage.'), None),
    'seismic': (('Seismic Affinity', '〰'), ('Quaking Crits', '🌋'), ('Tremor Edge', '🗡', 'gainPhysicalSeismic', 0.05, 10, 'Physical hits also deal seismic damage.'), ('Aftershocks', '📳', 'novaChain', 0.5, 4, 'Seismic novas chain further through a crowd.')),
}
EFFECT = {'physical': 'stun', 'fire': 'burning', 'cold': 'chill', 'poison': 'weakening', 'arcane': 'disruption', 'lightning': 'shock', 'seismic': 'quake (knockback, stun and nova)'}
for k, ty in enumerate(COLS):
    x = 9 + k
    (n1, i1), (n2, i2), third, fourth = NAMES[ty][0], NAMES[ty][1], NAMES[ty][2], NAMES[ty][3]
    g = GEM[ty]
    node(f'el_{ty}', n1, i1, (x, 0), g, [(f'{ty}Damage', M, 0.06)], f'+6% {ty} damage per point.')
    node(f'el_{ty}_crit', n2, i2, (x, 1), g, [(f'{ty}CritPower', A, 0.08)], f'+8% {ty} crit power per point: stronger, longer {EFFECT[ty]}.', [f'el_{ty}'], maxp=15)
    n3, i3, st3, v3, mx3, d3 = third
    node(f'el_{ty}_3', n3, i3, (x, 2), g if not st3.startswith('gain') else GEM[ty], [(st3, A, v3)], f'{d3} ' + (f'+{v3:g} chain per point.' if st3 == 'novaChain' else f'+{v3 * 100:g}% per point.'), [f'el_{ty}_crit'], base=2, maxp=mx3)
    if fourth:
        n4, i4, st4, v4, mx4, d4 = fourth
        node(f'el_{ty}_4', n4, i4, (x, 3), g, [(st4, A, v4)], f'{d4} ' + (f'+{v4:g} chain per point (fractions are chances).' if st4 == 'novaChain' else f'+{v4 * 100:g}% per point.'), [f'el_{ty}_3'], base=3, maxp=mx4)
# checks
ids = {n['id']: n for n in nodes}
assert len(ids) == len(nodes)
spots = {}
for n in nodes:
    for r in n.get('requires', []): assert r in ids, (n['id'], r)
    for c in (n.get('classes') or ['*']):
        k = (c, tuple(n['pos']))
        assert k not in spots, (n['id'], spots[k]); spots[k] = n['id']
    if not n.get('classes'):
        for c in ['warrior', 'mage', 'ranger', 'harlequin', 'bard']: assert (c, tuple(n['pos'])) not in spots, n['id']
for f in glob.glob(OUT + '/*.json'): os.remove(f)
for n in nodes: json.dump(n, open(f"{OUT}/{n['id']}.json", 'w'), indent=2, ensure_ascii=False)
print(len(nodes), 'hero nodes')
