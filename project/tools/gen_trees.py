# Writes data/towertree/*.json: the tower trees (v5). Every node costs the gem that matches what it does:
# a tower's own damage type for its offence, Onyx for toughness, Emerald for regeneration, Topaz for speed,
# Sapphire for cold effects, Amethyst for thrift, and the gem of the type a 'gain' node adds.
import json, os, glob

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'towertree')
TOWERS = {'rock': 'Seismic Tower', 'arrow': 'Arrow Tower', 'fire': 'Fire Tower', 'ice': 'Ice Tower', 'wall': 'Stone Wall', 'arcane': 'Arcane Tower', 'poison': 'Venom Tower', 'lightning': 'Storm Tower', 'healer': 'Healing Tower'}
TYPE = {'rock': 'seismic', 'arrow': 'physical', 'fire': 'fire', 'ice': 'cold', 'arcane': 'arcane', 'poison': 'poison', 'lightning': 'lightning', 'wall': 'seismic', 'all': 'physical', 'healer': 'poison'}
GEM = {'physical': 'diamond', 'fire': 'ruby', 'cold': 'sapphire', 'poison': 'emerald', 'arcane': 'amethyst', 'lightning': 'topaz', 'seismic': 'onyx'}
TYPES = list(GEM)
CAP = lambda x: x[0].upper() + x[1:]
GAIN = {f'gain{CAP(a)}{CAP(b)}': (a, b) for a in TYPES for b in TYPES if a != b}
SPEED = {'rate', 'range', 'turnSpeed', 'auraRate', 'auraRange'}
TOUGH = {'guard', 'hp', 'resistSeismic', 'resistAll', 'reflect', 'reflectRanged', 'spikes', 'novaChain'}
COLDS = {'slow', 'slowDuration', 'freezeChance', 'freezeDuration', 'chillField', 'critFreeze', 'echo', 'shatter'}
THRIFT = {'buildCost', 'upgradeCost', 'repairCost', 'specialCost', 'bounty', 'sellRefund'}
LIFE = {'regen', 'regenCombat', 'heal'}
RES = {'resistPhysical': 'diamond', 'critResist': 'sapphire', 'resistFire': 'ruby', 'resistCold': 'sapphire', 'resistPoison': 'emerald', 'resistArcane': 'amethyst', 'resistLightning': 'topaz'}

def gem_for(tree, stat):
    own = GEM[TYPE[tree]]
    if stat in GAIN: return GEM[GAIN[stat][1]]
    if stat.endswith('CritPower'): return GEM[stat[:-9]]
    if stat in RES: return RES[stat]
    if stat in TOUGH: return 'onyx'
    if stat in LIFE: return 'emerald'
    if stat in THRIFT: return 'amethyst'
    if stat in COLDS: return 'sapphire'
    if stat in SPEED: return 'topaz' if tree != 'all' else 'topaz'
    if stat == 'auraDamage': return 'ruby'
    if stat == 'auraCrit': return 'diamond'
    if stat in ('stunChance', 'stunDuration'): return 'onyx' if tree in ('rock', 'wall') else 'diamond'
    return own

# how each stat reads in a description: (format for the per-point value, label)
def pct(v): return f"{v * 100:g}%"
STAT = {
    'damage': ('+{p} damage', 'mult'), 'rate': ('+{p} firing rate', 'mult'), 'range': ('+{p} range', 'mult'), 'aoe': ('+{p} area', 'mult'),
    'hp': ('+{p} health', 'mult'), 'groundDps': ('+{p} burning-ground damage', 'mult'),
    'buildCost': ('{p} build cost', 'mult'), 'upgradeCost': ('{p} gold upgrade cost', 'mult'), 'repairCost': ('{p} repair cost', 'mult'), 'specialCost': ('{p} energy stone special cost', 'mult'),
    'critChance': ('+{p} crit chance', 'add'), 'critDamage': ('+{x} crit multiplier', 'add'),
    'critResist': ('+{p} crit resistance', 'add'),
    'resistAll': ('+{p} resistance to all damage', 'add'), 'resistPhysical': ('+{p} physical resistance', 'add'), 'resistFire': ('+{p} fire resistance', 'add'),
    'resistCold': ('+{p} cold resistance', 'add'), 'resistPoison': ('+{p} poison resistance', 'add'), 'resistArcane': ('+{p} arcane resistance', 'add'),
    'regen': ('+{r} health regeneration out of combat', 'add'), 'regenCombat': ('+{r} health regeneration, even in fights', 'add'),
    'execute': ('+{p} damage to monsters under 35% health', 'add'), 'eliteDamage': ('+{p} damage to elites and bosses', 'add'),
    'armourPierce': ('ignores {p} of monster armour', 'add'), 'bounty': ('+{p} gold from monsters it kills', 'add'),
    'sellRefund': ('+{p} gold back when sold', 'add'),
    'extraProjChance': ('+{p} chance of an extra shot', 'add'), 'splitChance': ('+{p} chance to split', 'add'), 'bounceChance': ('+{p} chance to bounce on', 'add'),
    'stunChance': ('+{p} stun chance', 'add'), 'stunDuration': ('+{s} stun duration', 'add'), 'freezeChance': ('+{p} freeze chance', 'add'),
    'freezeDuration': ('+{s} freeze duration', 'add'), 'slow': ('+{p} slow', 'add'), 'slowDuration': ('+{s} slow duration', 'add'),
    'groundDuration': ('+{s} burning time', 'add'), 'shred': ('each hit strips {n} armour', 'add'),
    'markChance': ('+{p} chance to mark', 'add'), 'markAmp': ('+{p} damage taken by marked monsters', 'add'),
    'pierceChance': ('+{p} chance of a piercing ballista bolt', 'add'), 'aftershock': ('aftershock deals +{p} of the hit', 'add'),
    'shards': ('+{n} rock shards per impact', 'add'), 'combust': ('burning monsters that die burst for +{p} of their health', 'add'),
    'shatter': ('frozen monsters take +{p} damage', 'add'), 'chillField': ('+{s} freezing ground', 'add'), 'echo': ('+{p} chance the pulse echoes', 'add'),
    'spikes': ('earthspikes deal +{r} of its health', 'add'), 'reflect': ('+{p} melee damage reflected', 'add'), 'reflectRanged': ('reflects +{p} of shots too', 'add'),
    'resistLightning': ('+{p} lightning resistance', 'add'), 'resistSeismic': ('+{p} seismic resistance', 'add'),
    'critEffect': ('crits count +{p} stronger for their effect', 'add'), 'critDuration': ('+{p} crit effect duration', 'add'),
    'critFreeze': ('+{p} chance that a cold crit freezes instead of chilling', 'add'), 'novaChain': ('seismic novas chain +{n} more times', 'add'),
    'chains': ('+{n} bolt jumps (fractions are chances)', 'add'),
    'flight': ('+{p} time in the air', 'mult'), 'deadZone': ('dead zone round the tower +{n} m', 'add'),
    'turnSpeed': ('+{p} turret turning speed', 'mult'), 'heal': ('+{p} healing', 'mult'), 'guard': ('healed towers take {p} less damage for 3 s', 'add'),
    'auraRate': ('towers in range fire +{p} faster', 'add'), 'auraDamage': ('towers in range deal +{p} damage', 'add'),
    'auraRange': ('towers in range reach +{p} further', 'add'), 'auraCrit': ('towers in range get +{p} crit chance', 'add'), 'markAmp': ('+{p} damage taken by marked monsters', 'add'),
}
EFFECT_WORD = {'physical': 'stun', 'arcane': 'disruption', 'poison': 'weakening', 'fire': 'burning', 'cold': 'chill', 'lightning': 'shock', 'seismic': 'quake (knockback, stun, nova)'}
for _t in TYPES:
    STAT[f'{_t}CritPower'] = (f'+{{p}} {_t} crit power (stronger, longer {EFFECT_WORD[_t]})', 'add')
for _k, (_a, _b) in GAIN.items():
    STAT[_k] = (f'+{{p}} of {_a} hits added as {_b} damage', 'add')

def describe(effects, who):
    parts = []
    for st, mode, v in effects:
        tpl = STAT[st][0]
        sv = f"{v:+g}"
        txt = tpl.format(p=pct(abs(v)) if not tpl.startswith('{p}') else (('-' if v < 0 else '+') + pct(abs(v))), x=f"{v:g}×", r=f"{v * 100:g}%/s", s=f"{v:g}s", n=f"{v:g}")
        parts.append(txt)
    return (', '.join(parts) + f" ({who}) per point.").replace('  ', ' ')

def node(tree, nid, name, icon, pos, gem, effects, req=None, evo=False, base=None, growth=None, maxp=None, note=None):
    gem = gem_for(tree, effects[0][0])
    row = pos[1]
    b = base if base is not None else ((3 if row < 4 else 4) if evo else (1 if row <= 1 else 2 if row <= 3 else 3))
    cost = {'gem': gem, 'base': b, 'growth': growth or (1.4 if evo else 1.35)}
    who = 'all towers' if tree == 'all' else TOWERS[tree] + 's'
    d = {'tree': tree, 'id': nid}
    if evo: d['evolution'] = True
    d.update({'name': name, 'icon': icon, 'pos': list(pos), 'cost': cost,
              'effects': [{'stat': s, 'mode': m, 'perPoint': v} for s, m, v in effects]})
    if maxp: d['maxPoints'] = maxp
    dd = describe(effects, who); dd = dd[0].upper() + dd[1:]
    d['description'] = (note + ' ' if note else '') + dd
    if req: d['requires'] = req
    return d

M, A = 'mult', 'add'
nodes = []
def add(*a, **k): nodes.append(node(*a, **k))

# ------------------------------------------------------------------ shared defence branch (column 4) for the attack towers
def defence(t, names):
    f, br, li, wa, cr, rg = names
    add(t, f'{t}_frame', f[0], f[1], (4, 0), 'sapphire', [('hp', M, 0.08)])
    add(t, f'{t}_braced', br[0], br[1], (4, 1), 'sapphire', [('resistPhysical', A, 0.04), ('resistSeismic', A, 0.02)], [f'{t}_frame'])
    add(t, f'{t}_lining', li[0], li[1], (4, 2), 'ruby', [('resistFire', A, 0.03), ('resistCold', A, 0.03)], [f'{t}_braced'])
    add(t, f'{t}_warding', wa[0], wa[1], (4, 3), 'amethyst', [('resistArcane', A, 0.03), ('resistLightning', A, 0.03)], [f'{t}_lining'])
    add(t, f'{t}_steady', cr[0], cr[1], (4, 4), 'sapphire', [('critResist', A, 0.05)], [f'{t}_warding'])
    add(t, f'{t}_mend', rg[0], rg[1], (4, 5), 'emerald', [('regen', A, 0.004)], [f'{t}_steady'])

def precision(t, names, top):
    """column 0: crits, then executing, then bounty. top: the id the crit-damage node hangs from"""
    cd, cc, ex, bo = names
    add(t, cd[2], cd[0], cd[1], (0, 1), 'diamond', [('critDamage', A, cd[3])], [top])
    add(t, f'{t}_eye', cc[0], cc[1], (0, 2), 'diamond', [('critChance', A, 0.02)], [cd[2]])
    add(t, f'{t}_execute', ex[0], ex[1], (0, 3), 'ruby', [('execute', A, 0.06)], [f'{t}_eye'])
    add(t, f'{t}_bounty', bo[0], bo[1], (0, 4), 'amethyst', [('bounty', A, 0.05)], [f'{t}_execute'])

def costroot(t, name, icon):
    add(t, f'{t}_cheap', name, icon, (3, 0), 'amethyst', [('buildCost', M, -0.03)], maxp=10)

# ------------------------------------------------------------------ ROCK (the Seismic Tower)
t = 'rock'
add(t, 'rock_heavy', 'Heavy Stones', '🪨', (0, 0), 'ruby', [('damage', M, 0.06)])
add(t, 'rock_reach', 'Counterweights', '📏', (2, 0), 'topaz', [('range', M, 0.03)])
costroot(t, 'Quarrymen', '⛏')
defence(t, [('Iron Frame', '🔩'), ('Braced Arm', '🛡'), ('Fireclay Lining', '🔥'), ('Rune-cut Stone', '✦'), ('Steady Footing', '⚓'), ('Stonemend', '🌿')])
precision(t, [('Crushing Blow', '💢', 'rock_crush', 0.12), ('Spotter', '👁'), ('Finishing Blow', '🔨'), ('Quarry Rights', '💰')], 'rock_heavy')
add(t, 'rock_sling', 'Torsion Sling', '🌀', (1, 1), 'topaz', [('rate', M, 0.04)], ['rock_heavy', 'rock_reach'])
add(t, 'rock_shatter', 'Shatter', '💥', (2, 1), 'emerald', [('aoe', M, 0.06)], ['rock_reach'])
add(t, 'rock_giant', 'Giantbreaker', '🗡', (1, 2), 'ruby', [('eliteDamage', A, 0.06)], ['rock_sling'])
add(t, 'rock_tremor', 'Tremor', '💫', (2, 2), 'sapphire', [('stunChance', A, 0.02)], ['rock_shatter', 'rock_sling'], maxp=12)
add(t, 'rock_pierce', 'Bone Crusher', '🦴', (1, 3), 'ruby', [('armourPierce', A, 0.04)], ['rock_giant'], maxp=15)
add(t, 'rock_concuss', 'Concussion', '😵', (2, 3), 'topaz', [('stunDuration', A, 0.08)], ['rock_tremor'], maxp=10)
add(t, 'rock_avalanche', 'Avalanche', '🏔', (2, 4), 'diamond', [('damage', M, 0.04), ('aoe', M, 0.03)], ['rock_concuss', 'rock_pierce'], note='Capstone.')
# evolution
add(t, 'rock_evo_titan', 'Titan Arm', '💪', (2, 0), 'ruby', [('damage', M, 0.12)], evo=True)
add(t, 'rock_evo_aftershock', 'Aftershock', '〰', (1, 1), 'topaz', [('aftershock', A, 0.15)], ['rock_evo_titan'], evo=True, note='The ground heaves again a moment after each impact.')
add(t, 'rock_evo_higharc', 'High Arc', '🪃', (2, 1), 'onyx', [('range', M, 0.05), ('damage', M, 0.1), ('flight', M, 0.12), ('deadZone', A, 0.45)], ['rock_evo_titan'], evo=True, maxp=10, note='Stones fly higher and come down harder, but it cannot hit what stands right beside it.')
add(t, 'rock_evo_rockfall', 'Rockfall', '☄', (3, 1), 'emerald', [('shards', A, 0.25)], ['rock_evo_titan'], evo=True, note='Shards fly off at nearby monsters.')
add(t, 'rock_evo_quake', 'Quake', '🌋', (2, 2), 'sapphire', [('stunChance', A, 0.04)], ['rock_evo_aftershock', 'rock_evo_rockfall'], evo=True, maxp=8)
add(t, 'rock_evo_colossus', 'Colossus', '🗿', (2, 3), 'diamond', [('range', M, 0.06), ('aoe', M, 0.08)], ['rock_evo_quake'], evo=True)
add(t, 'rock_evo_meteor', 'Meteor Strikes', '🌠', (0, 1), 'diamond', [('critChance', A, 0.03), ('critDamage', A, 0.15)], ['rock_evo_titan'], evo=True)
add(t, 'rock_evo_bedrock', 'Bedrock', '⛰', (4, 1), 'sapphire', [('resistAll', A, 0.03), ('critResist', A, 0.04)], ['rock_evo_titan'], evo=True)
add(t, 'rock_evo_giantfall', 'Giantfall', '🪓', (0, 2), 'ruby', [('eliteDamage', A, 0.1)], ['rock_evo_meteor'], evo=True)
add(t, 'rock_evo_monolith', 'Monolith', '🗽', (4, 2), 'emerald', [('hp', M, 0.12), ('regen', A, 0.003)], ['rock_evo_bedrock'], evo=True)
add(t, 'rock_evo_gravedigger', 'Gravedigger', '⚰', (0, 3), 'amethyst', [('execute', A, 0.12), ('bounty', A, 0.06)], ['rock_evo_giantfall'], evo=True)
add(t, 'rock_evo_seismic', 'Seismic Waves', '📳', (4, 3), 'topaz', [('novaChain', A, 0.5), ('aoe', M, 0.04)], ['rock_evo_monolith'], evo=True, maxp=4, note='Seismic novas reach further through a crowd.')
add(t, 'rock_evo_cataclysm', 'Cataclysm', '🌋', (2, 4), 'diamond', [('damage', M, 0.08), ('armourPierce', A, 0.05)], ['rock_evo_colossus'], evo=True, note='Capstone.')

# ------------------------------------------------------------------ ARROW
t = 'arrow'
add(t, 'arrow_sharp', 'Sharpened Tips', '➳', (0, 0), 'ruby', [('damage', M, 0.06)])
add(t, 'arrow_draw', 'Quick Draw', '⚡', (2, 0), 'topaz', [('rate', M, 0.04)])
costroot(t, 'Cheap Yew', '🪵')
defence(t, [('Oak Frame', '🪵'), ('Shield Rail', '🛡'), ('Wet Hides', '💧'), ('Charm Strings', '✦'), ('Rooted Post', '⚓'), ('Green Wood', '🌿')])
precision(t, [('Barbed Heads', '🪝', 'arrow_barbs', 0.1), ('Hawk Eye', '👁'), ('Mercy Shot', '🎯'), ('Bounty Board', '💰')], 'arrow_sharp')
add(t, 'arrow_volley', 'Volley Drill', '⇶', (1, 1), 'diamond', [('extraProjChance', A, 0.03)], ['arrow_sharp'])
add(t, 'arrow_long', 'Longbows', '🏹', (2, 1), 'topaz', [('range', M, 0.03)], ['arrow_draw'])
add(t, 'arrow_split', 'Fletching', '⑂', (3, 1), 'emerald', [('splitChance', A, 0.03)], ['arrow_draw'])
add(t, 'arrow_giant', 'Heavy Shafts', '🗡', (1, 2), 'ruby', [('eliteDamage', A, 0.06)], ['arrow_volley'])
add(t, 'arrow_bounce', 'Trick Shots', '↯', (2, 2), 'sapphire', [('bounceChance', A, 0.03)], ['arrow_volley', 'arrow_split'])
add(t, 'arrow_bodkin', 'Bodkin Points', '📌', (1, 3), 'ruby', [('armourPierce', A, 0.05)], ['arrow_giant'], maxp=15)
add(t, 'arrow_ricochet', 'Ricochet Master', '🔁', (2, 3), 'emerald', [('bounceChance', A, 0.02), ('splitChance', A, 0.01)], ['arrow_bounce'], maxp=15)
add(t, 'arrow_hail', 'Hail of Arrows', '🌧', (2, 4), 'diamond', [('damage', M, 0.03), ('rate', M, 0.03)], ['arrow_ricochet', 'arrow_bodkin'], note='Capstone.')
add(t, 'arrow_evo_gale', 'Gale Strings', '🌬', (2, 0), 'topaz', [('rate', M, 0.08)], evo=True)
add(t, 'arrow_evo_mark', "Hunter's Mark", '🎯', (1, 1), 'ruby', [('markChance', A, 0.06), ('markAmp', A, 0.02)], ['arrow_evo_gale'], evo=True, note='Marked monsters take more damage from everything.')
add(t, 'arrow_evo_ballista', 'Ballista Bolt', '➹', (3, 1), 'sapphire', [('pierceChance', A, 0.04)], ['arrow_evo_gale'], evo=True, note='Now and then a huge bolt goes through every monster in a line.')
add(t, 'arrow_evo_storm', 'Arrow Storm', '🌧', (2, 2), 'emerald', [('extraProjChance', A, 0.08)], ['arrow_evo_mark', 'arrow_evo_ballista'], evo=True)
add(t, 'arrow_evo_eagle', 'Eagle Eye', '🦅', (2, 3), 'diamond', [('critChance', A, 0.03), ('critDamage', A, 0.1)], ['arrow_evo_storm'], evo=True)
add(t, 'arrow_evo_deadeye', 'Deadeye', '🎯', (0, 1), 'diamond', [('critChance', A, 0.03), ('critDamage', A, 0.12)], ['arrow_evo_gale'], evo=True)
add(t, 'arrow_evo_windwall', 'Wind Wall', '🌪', (4, 1), 'sapphire', [('resistAll', A, 0.03), ('critResist', A, 0.04)], ['arrow_evo_gale'], evo=True)
add(t, 'arrow_evo_hunter', 'Bounty Hunter', '💰', (0, 2), 'amethyst', [('bounty', A, 0.08), ('execute', A, 0.06)], ['arrow_evo_deadeye'], evo=True)
add(t, 'arrow_evo_bodkin', 'Armour Piercer', '📌', (4, 2), 'ruby', [('armourPierce', A, 0.06)], ['arrow_evo_windwall'], evo=True, maxp=10)
add(t, 'arrow_evo_slayer', 'Giant Slayer', '🗡', (0, 3), 'ruby', [('eliteDamage', A, 0.12)], ['arrow_evo_hunter'], evo=True)
add(t, 'arrow_evo_ricochet', 'Wild Ricochets', '🔁', (4, 3), 'emerald', [('bounceChance', A, 0.05), ('splitChance', A, 0.03)], ['arrow_evo_bodkin'], evo=True)
add(t, 'arrow_evo_tempest', 'Tempest', '⛈', (2, 4), 'diamond', [('rate', M, 0.06), ('extraProjChance', A, 0.04)], ['arrow_evo_eagle'], evo=True, note='Capstone.')

# ------------------------------------------------------------------ FIRE
t = 'fire'
add(t, 'fire_heat', 'Searing Heat', '🔥', (0, 0), 'ruby', [('damage', M, 0.06)])
add(t, 'fire_fuel', 'Oil Fuel', '♨', (2, 0), 'emerald', [('groundDps', M, 0.08)])
costroot(t, 'Pitch Barrels', '🛢')
defence(t, [('Brick Kiln', '🧱'), ('Iron Grate', '🛡'), ('Fireproofing', '🔥'), ('Sigil Brass', '✦'), ('Low Chimney', '⚓'), ('Hearth Mend', '🌿')])
precision(t, [('White Heat', '⚪', 'fire_white', 0.1), ('Flashpoint', '👁'), ('Cremate', '⚱'), ('Ember Trade', '💰')], 'fire_heat')
add(t, 'fire_blast', 'Combustion', '💥', (1, 1), 'topaz', [('aoe', M, 0.05)], ['fire_heat'])
add(t, 'fire_fuse', 'Long Fuse', '📏', (2, 1), 'topaz', [('range', M, 0.03)], ['fire_fuel'])
add(t, 'fire_linger', 'Embers', '⏳', (3, 1), 'sapphire', [('groundDuration', A, 0.3)], ['fire_fuel'])
add(t, 'fire_scorch', 'Scorch Giants', '🗡', (1, 2), 'ruby', [('eliteDamage', A, 0.06)], ['fire_blast'])
add(t, 'fire_twin', 'Pyromancy', '☄', (2, 2), 'diamond', [('extraProjChance', A, 0.03)], ['fire_blast', 'fire_linger'])
add(t, 'fire_melt', 'Melt Armour', '🫠', (1, 3), 'ruby', [('armourPierce', A, 0.04)], ['fire_scorch'], maxp=15)
add(t, 'fire_wild', 'Wildfire', '🌋', (2, 3), 'emerald', [('groundDps', M, 0.06), ('groundDuration', A, 0.15)], ['fire_twin'])
add(t, 'fire_storm', 'Firestorm', '🌪', (2, 4), 'diamond', [('damage', M, 0.04), ('aoe', M, 0.03)], ['fire_wild', 'fire_melt'], note='Capstone.')
add(t, 'fire_evo_inferno', 'Inferno', '🔥', (2, 0), 'ruby', [('damage', M, 0.1)], evo=True)
add(t, 'fire_evo_meltdown', 'Meltdown', '🫠', (1, 1), 'topaz', [('shred', A, 3)], ['fire_evo_inferno'], evo=True)
add(t, 'fire_evo_pyre', 'Pyre', '⚱', (3, 1), 'amethyst', [('combust', A, 0.05)], ['fire_evo_inferno'], evo=True)
add(t, 'fire_evo_napalm', 'Napalm', '🛢', (2, 2), 'emerald', [('groundDuration', A, 0.4), ('groundDps', M, 0.1)], ['fire_evo_meltdown', 'fire_evo_pyre'], evo=True)
add(t, 'fire_evo_sun', 'Second Sun', '☀', (2, 3), 'diamond', [('aoe', M, 0.1), ('extraProjChance', A, 0.05)], ['fire_evo_napalm'], evo=True)
add(t, 'fire_evo_hellfire', 'Hellfire', '😈', (0, 1), 'diamond', [('critChance', A, 0.03), ('critDamage', A, 0.15)], ['fire_evo_inferno'], evo=True)
add(t, 'fire_evo_phoenix', 'Phoenix Shell', '🐦', (4, 1), 'emerald', [('regen', A, 0.004), ('critResist', A, 0.04)], ['fire_evo_inferno'], evo=True)
add(t, 'fire_evo_giants', 'Giant Pyre', '🗡', (0, 2), 'ruby', [('eliteDamage', A, 0.12)], ['fire_evo_hellfire'], evo=True)
add(t, 'fire_evo_slag', 'Slag', '🪨', (4, 2), 'ruby', [('armourPierce', A, 0.06)], ['fire_evo_phoenix'], evo=True, maxp=10)
add(t, 'fire_evo_cremation', 'Cremation', '⚰', (0, 3), 'amethyst', [('execute', A, 0.12), ('bounty', A, 0.05)], ['fire_evo_giants'], evo=True)
add(t, 'fire_evo_heatshield', 'Heat Shield', '🛡', (4, 3), 'sapphire', [('resistAll', A, 0.03), ('hp', M, 0.08)], ['fire_evo_slag'], evo=True)
add(t, 'fire_evo_supernova', 'Supernova', '💥', (2, 4), 'diamond', [('aoe', M, 0.08), ('groundDps', M, 0.1)], ['fire_evo_sun'], evo=True, note='Capstone.')

# ------------------------------------------------------------------ ICE
t = 'ice'
add(t, 'ice_bite', 'Frostbite', '❄', (0, 0), 'ruby', [('damage', M, 0.08)])
add(t, 'ice_chill', 'Chill', '🌨', (2, 0), 'sapphire', [('slow', A, 0.02)])
costroot(t, 'Ice House', '🏠')
defence(t, [('Packed Ice', '🧊'), ('Glacier Plate', '🛡'), ('Insulation', '🔥'), ('Hex Frost', '✦'), ('Cold Anchor', '⚓'), ('Refreeze', '🌿')])
precision(t, [('Black Ice', '⚫', 'ice_black', 0.1), ('Ice Shards', '👁'), ('Brittle Bones', '🦴'), ('Cold Storage', '💰')], 'ice_bite')
add(t, 'ice_reach', 'Cold Front', '◎', (1, 1), 'topaz', [('range', M, 0.03)], ['ice_bite'])
add(t, 'ice_linger', 'Lingering Cold', '⏳', (2, 1), 'sapphire', [('slowDuration', A, 0.15)], ['ice_chill'], maxp=15)
add(t, 'ice_pulse', 'Pulse', '⏱', (3, 1), 'emerald', [('rate', M, 0.04)], ['ice_chill'])
add(t, 'ice_weight', 'Glacial Weight', '🗡', (1, 2), 'ruby', [('eliteDamage', A, 0.06)], ['ice_reach'])
add(t, 'ice_freeze', 'Flash Freeze', '🧊', (2, 2), 'diamond', [('freezeChance', A, 0.015)], ['ice_reach', 'ice_pulse'], maxp=15)
add(t, 'ice_crack', 'Frost Crack', '💔', (1, 3), 'ruby', [('armourPierce', A, 0.04)], ['ice_weight'], maxp=15)
add(t, 'ice_deep', 'Deep Freeze', '🥶', (2, 3), 'topaz', [('freezeDuration', A, 0.1)], ['ice_freeze'], maxp=10)
add(t, 'ice_grip', "Winter's Grip", '🫳', (2, 4), 'diamond', [('damage', M, 0.04), ('slow', A, 0.01)], ['ice_deep', 'ice_crack'], note='Capstone.')
add(t, 'ice_evo_glacier', 'Glacier Heart', '🧊', (2, 0), 'sapphire', [('damage', M, 0.1)], evo=True)
add(t, 'ice_evo_shatter', 'Shatter', '💎', (1, 1), 'ruby', [('shatter', A, 0.15)], ['ice_evo_glacier'], evo=True)
add(t, 'ice_evo_permafrost', 'Permafrost', '❄', (3, 1), 'topaz', [('chillField', A, 0.8)], ['ice_evo_glacier'], evo=True, note='Each pulse leaves freezing ground behind.')
add(t, 'ice_evo_echo', 'Echoing Frost', '🔔', (2, 2), 'emerald', [('echo', A, 0.08)], ['ice_evo_shatter', 'ice_evo_permafrost'], evo=True)
add(t, 'ice_evo_zero', 'Absolute Zero', '🥶', (2, 3), 'diamond', [('freezeChance', A, 0.03), ('range', M, 0.04)], ['ice_evo_echo'], evo=True, maxp=10)
add(t, 'ice_evo_icicles', 'Icicle Rain', '🔻', (0, 1), 'diamond', [('critChance', A, 0.03), ('critDamage', A, 0.12)], ['ice_evo_glacier'], evo=True)
add(t, 'ice_evo_rime', 'Rime Armour', '🛡', (4, 1), 'sapphire', [('resistAll', A, 0.03), ('critResist', A, 0.04)], ['ice_evo_glacier'], evo=True)
add(t, 'ice_evo_deepfreeze', 'Frozen Solid', '🧊', (0, 2), 'topaz', [('freezeDuration', A, 0.12)], ['ice_evo_icicles'], evo=True, maxp=10)
add(t, 'ice_evo_hoarfrost', 'Hoarfrost', '🌫', (4, 2), 'emerald', [('slowDuration', A, 0.25), ('slow', A, 0.01)], ['ice_evo_rime'], evo=True, maxp=15)
add(t, 'ice_evo_frostbite', 'Killing Cold', '☠', (0, 3), 'ruby', [('execute', A, 0.12), ('eliteDamage', A, 0.06)], ['ice_evo_deepfreeze'], evo=True)
add(t, 'ice_evo_coldsnap', 'Cold Snap', '💔', (4, 3), 'ruby', [('armourPierce', A, 0.06)], ['ice_evo_hoarfrost'], evo=True, maxp=10)
add(t, 'ice_evo_absolute', 'Ice Age', '🏔', (2, 4), 'diamond', [('damage', M, 0.08), ('aoe', M, 0.05)], ['ice_evo_zero'], evo=True, note='Capstone.')


# ------------------------------------------------------------------ shared builders for the newer towers
def evo_sides(t, n):
    """the standard sides of an evolution tree: crits left, toughness right"""
    root = f'{t}_evo_core'
    add(t, f'{t}_evo_crit', n['crit'][0], n['crit'][1], (0, 1), 'x', [('critChance', A, 0.03), ('critDamage', A, 0.12)], [root], evo=True)
    add(t, f'{t}_evo_guard', n['guard'][0], n['guard'][1], (4, 1), 'x', [('resistAll', A, 0.03), ('critResist', A, 0.04)], [root], evo=True)
    add(t, f'{t}_evo_elite', n['elite'][0], n['elite'][1], (0, 2), 'x', [('eliteDamage', A, 0.12)], [f'{t}_evo_crit'], evo=True)
    add(t, f'{t}_evo_bulk', n['bulk'][0], n['bulk'][1], (4, 2), 'x', [('hp', M, 0.12), ('regen', A, 0.003)], [f'{t}_evo_guard'], evo=True)
    add(t, f'{t}_evo_reap', n['reap'][0], n['reap'][1], (0, 3), 'x', [('execute', A, 0.12), ('bounty', A, 0.05)], [f'{t}_evo_elite'], evo=True)
    add(t, f'{t}_evo_ward', n['ward'][0], n['ward'][1], (4, 3), 'x', [('resistAll', A, 0.03), ('hp', M, 0.08)], [f'{t}_evo_bulk'], evo=True)

# ------------------------------------------------------------------ ARCANE
t = 'arcane'
add(t, 'arcane_power', 'Attunement', '🔮', (0, 0), 'x', [('damage', M, 0.06)])
add(t, 'arcane_runes', 'Quickened Runes', '⚡', (2, 0), 'x', [('rate', M, 0.04)])
costroot(t, 'Apprentices', '📜')
defence(t, [('Warded Plinth', '🗿'), ('Iron Bands', '🛡'), ('Salamander Ink', '🔥'), ('Null Sigils', '✦'), ('Anchored Spire', '⚓'), ('Ley Mend', '🌿')])
precision(t, [('Sharpened Will', '💢', 'arcane_will', 0.1), ('Third Eye', '👁'), ('Unmaking', '⚱'), ('Tithe', '💰')], 'arcane_power')
add(t, 'arcane_twin', 'Twin Casting', '⚇', (1, 1), 'x', [('extraProjChance', A, 0.03)], ['arcane_power'])
add(t, 'arcane_ley', 'Ley Lines', '📏', (2, 1), 'x', [('range', M, 0.03)], ['arcane_runes'])
add(t, 'arcane_fission', 'Orb Fission', '⑂', (3, 1), 'x', [('splitChance', A, 0.03)], ['arcane_runes'])
add(t, 'arcane_giant', 'Banish Giants', '🗡', (1, 2), 'x', [('eliteDamage', A, 0.06)], ['arcane_twin'])
add(t, 'arcane_rebound', 'Arc Rebound', '↯', (2, 2), 'x', [('bounceChance', A, 0.03)], ['arcane_twin', 'arcane_fission'])
add(t, 'arcane_sigil', 'Sigil of Doom', '🎯', (1, 3), 'x', [('markChance', A, 0.03)], ['arcane_giant'], maxp=10, note='Marked monsters take more damage from everything.')
add(t, 'arcane_resonance', 'Resonance', '〰', (2, 3), 'x', [('damage', M, 0.03), ('bounceChance', A, 0.01)], ['arcane_rebound'])
add(t, 'arcane_spire', 'Archmage Spire', '🗼', (2, 4), 'x', [('damage', M, 0.04), ('rate', M, 0.03)], ['arcane_resonance', 'arcane_sigil'], note='Capstone.')
add(t, 'arcane_evo_core', 'Astral Core', '🌌', (2, 0), 'x', [('damage', M, 0.1)], evo=True)
add(t, 'arcane_evo_seal', 'Seal of Doom', '🎯', (1, 1), 'x', [('markChance', A, 0.06), ('markAmp', A, 0.02)], ['arcane_evo_core'], evo=True)
add(t, 'arcane_evo_storm', 'Orb Storm', '🌀', (3, 1), 'x', [('extraProjChance', A, 0.08)], ['arcane_evo_core'], evo=True)
add(t, 'arcane_evo_unravel', 'Unravel', '🧶', (2, 2), 'x', [('arcaneCritPower', A, 0.12)], ['arcane_evo_seal', 'arcane_evo_storm'], evo=True, note='Disruption lasts longer.')
add(t, 'arcane_evo_starfall', 'Starfall', '🌠', (2, 3), 'x', [('critChance', A, 0.03), ('critDamage', A, 0.1)], ['arcane_evo_unravel'], evo=True)
evo_sides(t, {'crit': ('Mind Spike', '💢'), 'guard': ('Aegis', '🛡'), 'elite': ('Godbane', '🗡'), 'bulk': ('Living Rune', '🌿'), 'reap': ('Oblivion', '⚰'), 'ward': ('Spellward', '✦')})
add(t, 'arcane_evo_ascend', 'Ascension', '✨', (2, 4), 'x', [('damage', M, 0.08), ('extraProjChance', A, 0.04)], ['arcane_evo_starfall'], evo=True, note='Capstone.')

# ------------------------------------------------------------------ POISON (Venom Tower)
t = 'poison'
add(t, 'poison_potent', 'Potent Venom', '🧪', (0, 0), 'x', [('damage', M, 0.06)])
add(t, 'poison_sludge', 'Toxic Sludge', '🫧', (2, 0), 'x', [('groundDps', M, 0.08)])
costroot(t, 'Cheap Brew', '🍺')
defence(t, [('Iron Vat', '🛢'), ('Riveted Hoops', '🛡'), ('Fire Brick', '🔥'), ('Hex Wax', '✦'), ('Heavy Base', '⚓'), ('Mossy Mend', '🌿')])
precision(t, [('Virulent Strain', '💢', 'poison_strain', 0.1), ('Spotter', '👁'), ('Finish Them', '☠'), ('Rendering', '💰')], 'poison_potent')
add(t, 'poison_splash', 'Splash', '💦', (1, 1), 'x', [('aoe', M, 0.05)], ['poison_potent'])
add(t, 'poison_spout', 'Long Spout', '📏', (2, 1), 'x', [('range', M, 0.03)], ['poison_sludge'])
add(t, 'poison_fumes', 'Lingering Fumes', '⏳', (3, 1), 'x', [('groundDuration', A, 0.3)], ['poison_sludge'])
add(t, 'poison_giant', 'Giant Killer', '🗡', (1, 2), 'x', [('eliteDamage', A, 0.06)], ['poison_splash'])
add(t, 'poison_double', 'Double Spit', '⇶', (2, 2), 'x', [('extraProjChance', A, 0.03)], ['poison_splash', 'poison_fumes'])
add(t, 'poison_corrode', 'Corrosion', '🫠', (1, 3), 'x', [('shred', A, 1)], ['poison_giant'], maxp=10)
add(t, 'poison_miasma', 'Miasma', '🌫', (2, 3), 'x', [('groundDps', M, 0.06), ('groundDuration', A, 0.15)], ['poison_double'])
add(t, 'poison_plague', 'Plague', '☣', (2, 4), 'x', [('damage', M, 0.04), ('aoe', M, 0.03)], ['poison_miasma', 'poison_corrode'], note='Capstone.')
add(t, 'poison_evo_core', 'Black Venom', '🖤', (2, 0), 'x', [('damage', M, 0.1)], evo=True)
add(t, 'poison_evo_acid', 'Acid', '🫠', (1, 1), 'x', [('shred', A, 3)], ['poison_evo_core'], evo=True)
add(t, 'poison_evo_swamp', 'Swamp', '🐸', (3, 1), 'x', [('groundDuration', A, 0.4)], ['poison_evo_core'], evo=True)
add(t, 'poison_evo_debilitate', 'Debilitate', '🥀', (2, 2), 'x', [('poisonCritPower', A, 0.12)], ['poison_evo_acid', 'poison_evo_swamp'], evo=True, note='Weakened monsters hit even softer.')
add(t, 'poison_evo_pestilence', 'Pestilence', '🦠', (2, 3), 'x', [('aoe', M, 0.1), ('extraProjChance', A, 0.05)], ['poison_evo_debilitate'], evo=True)
evo_sides(t, {'crit': ('Neurotoxin', '💢'), 'guard': ('Sealed Vats', '🛡'), 'elite': ('Titan Bane', '🗡'), 'bulk': ('Fungal Growth', '🍄'), 'reap': ('Rot', '⚰'), 'ward': ('Antidote Lining', '✦')})
add(t, 'poison_evo_blight', 'Blight', '☠', (2, 4), 'x', [('damage', M, 0.08), ('groundDps', M, 0.1)], ['poison_evo_pestilence'], evo=True, note='Capstone.')

# ------------------------------------------------------------------ LIGHTNING (Storm Tower)
t = 'lightning'
add(t, 'lightning_volt', 'High Voltage', '⚡', (0, 0), 'x', [('damage', M, 0.06)])
add(t, 'lightning_quick', 'Quick Discharge', '⏱', (2, 0), 'x', [('rate', M, 0.04)])
costroot(t, 'Copper Scrap', '🪙')
defence(t, [('Insulated Mast', '🗼'), ('Guy Wires', '🛡'), ('Ceramic Caps', '🔥'), ('Faraday Cage', '✦'), ('Earthing Spike', '⚓'), ('Self-Repair', '🌿')])
precision(t, [('Arc Flash', '💢', 'lightning_flash', 0.1), ('Storm Eye', '👁'), ('Fry', '🔥'), ('Scrap Bounty', '💰')], 'lightning_volt')
add(t, 'lightning_jumper', 'Arc Jumper', '↯', (1, 1), 'x', [('chains', A, 0.1)], ['lightning_volt'], maxp=15)
add(t, 'lightning_rod', 'Tall Rod', '📏', (2, 1), 'x', [('range', M, 0.03)], ['lightning_quick'])
add(t, 'lightning_twin', 'Twin Bolts', '⚇', (3, 1), 'x', [('extraProjChance', A, 0.03)], ['lightning_quick'])
add(t, 'lightning_giant', 'Giant Fryer', '🗡', (1, 2), 'x', [('eliteDamage', A, 0.06)], ['lightning_jumper'])
add(t, 'lightning_branch', 'Branching', '🌿', (2, 2), 'x', [('chains', A, 0.08)], ['lightning_jumper', 'lightning_twin'], maxp=15)
add(t, 'lightning_pierce', 'Penetrating Arc', '📌', (1, 3), 'x', [('armourPierce', A, 0.04)], ['lightning_giant'], maxp=15)
add(t, 'lightning_conductor', 'Conductor', '🔌', (2, 3), 'x', [('damage', M, 0.03), ('rate', M, 0.02)], ['lightning_branch'])
add(t, 'lightning_thunderhead', 'Thunderhead', '⛈', (2, 4), 'x', [('damage', M, 0.04), ('chains', A, 0.1)], ['lightning_conductor', 'lightning_pierce'], note='Capstone.')
add(t, 'lightning_evo_core', 'Tempest Core', '🌩', (2, 0), 'x', [('damage', M, 0.1)], evo=True)
add(t, 'lightning_evo_rod', 'Lightning Rod', '🎯', (1, 1), 'x', [('markChance', A, 0.06), ('markAmp', A, 0.02)], ['lightning_evo_core'], evo=True, note='Struck monsters are marked: they take more damage from everything.')
add(t, 'lightning_evo_chain', 'Chain Storm', '⛓', (3, 1), 'x', [('chains', A, 0.2)], ['lightning_evo_core'], evo=True)
add(t, 'lightning_evo_overload', 'Overload', '💥', (2, 2), 'x', [('lightningCritPower', A, 0.12)], ['lightning_evo_rod', 'lightning_evo_chain'], evo=True, note='Shocked monsters take even more.')
add(t, 'lightning_evo_ball', 'Ball Lightning', '🔆', (2, 3), 'x', [('critChance', A, 0.03), ('critDamage', A, 0.1)], ['lightning_evo_overload'], evo=True)
evo_sides(t, {'crit': ('Superconductor', '💢'), 'guard': ('Grounded', '🛡'), 'elite': ('Smite', '🗡'), 'bulk': ('Dynamo', '🔋'), 'reap': ('Electrocute', '⚰'), 'ward': ('Static Shield', '✦')})
add(t, 'lightning_evo_sky', 'Skyfather', '🌩', (2, 4), 'x', [('damage', M, 0.08), ('chains', A, 0.2)], ['lightning_evo_ball'], evo=True, note='Capstone.')

# ------------------------------------------------------------------ crit mastery (primary) and other damage types (evolution) for every attacking tower
CRITX = {  # tree: (crits name, mastery name, third node)
    'arrow': (('Crippling Shots', '🦵'), ('Stagger', '😵'), ('Concussive Heads', 'critDuration', 0.05, 10)),
    'rock': (('Rattling Blows', '💢'), ('Earthshaker', '🌋'), ('Fault Lines', 'novaChain', 0.25, 4)),
    'fire': (('Kindling', '🕯'), ('Searing Burns', '🔥'), ('Slow Burn', 'critDuration', 0.05, 10)),
    'ice': (('Cold Snap', '🥶'), ('Biting Chill', '❄'), ('Flash Freeze Crits', 'critFreeze', 0.04, 10)),
    'arcane': (('Mana Rupture', '💢'), ('Spellbreak', '🧶'), ('Long Silence', 'critDuration', 0.05, 10)),
    'poison': (('Toxic Shock', '💢'), ('Enfeeble', '🥀'), ('Chronic', 'critDuration', 0.05, 10)),
    'lightning': (('Static Charge', '⚡'), ('High Amps', '🔋'), ('Residual Charge', 'critDuration', 0.05, 10)),
}
GAINS_BY = {  # tree: two damage types its evolution tree can add, with names
    'arrow': [('fire', 'Flaming Arrows', '🔥'), ('poison', 'Venom Tips', '🧪')],
    'rock': [('physical', 'Jagged Stones', '🪨'), ('fire', 'Magma Stones', '🌋')],
    'fire': [('lightning', 'Plasma', '⚡'), ('seismic', 'Eruption', '🌋')],
    'ice': [('physical', 'Ice Shards', '🔻'), ('arcane', 'Rime Glyphs', '✦')],
    'arcane': [('lightning', 'Storm Glyphs', '⚡'), ('cold', 'Frost Glyphs', '❄')],
    'poison': [('fire', 'Burning Bile', '🔥'), ('arcane', 'Hex Venom', '✦')],
    'lightning': [('fire', 'Plasma Arcs', '🔥'), ('seismic', 'Thunderclap', '〰')],
}
byspot = {}
for n in nodes: byspot[(n['tree'], bool(n.get('evolution')), tuple(n['pos']))] = n['id']
for tr, (c1, c2, c3) in CRITX.items():
    ty = TYPE[tr]
    up = byspot[(tr, False, (2, 1))]
    add(tr, f'{tr}_critfx', c1[0], c1[1], (3, 2), 'x', [('critEffect', A, 0.05)], [up], maxp=10, note=f'Weaker crits already {EFFECT_WORD[ty].split(" (")[0]}.')
    add(tr, f'{tr}_critpow', c2[0], c2[1], (3, 3), 'x', [(f'{ty}CritPower', A, 0.08)], [f'{tr}_critfx'], maxp=15)
    add(tr, f'{tr}_critx', c3[0], '⏳' if c3[1] == 'critDuration' else '❄' if c3[1] == 'critFreeze' else '〰', (3, 4), 'x', [(c3[1], A, c3[2])], [f'{tr}_critpow'], maxp=c3[3])
    l1, r1 = byspot[(tr, True, (1, 1))], byspot[(tr, True, (3, 1))]
    (g1, n1, i1), (g2, n2, i2) = GAINS_BY[tr]
    add(tr, f'{tr}_evo_gain_{g1}', n1, i1, (1, 2), 'x', [(f'gain{CAP(ty)}{CAP(g1)}', A, 0.05)], [l1], evo=True, maxp=10, note=f'Each hit also deals {g1} damage (with its own resistances and crit effect).')
    add(tr, f'{tr}_evo_gain_{g2}', n2, i2, (3, 2), 'x', [(f'gain{CAP(ty)}{CAP(g2)}', A, 0.05)], [r1], evo=True, maxp=10, note=f'Each hit also deals {g2} damage (with its own resistances and crit effect).')
    add(tr, f'{tr}_evo_critfx', 'Overwhelm', '💢', (1, 3), 'x', [('critEffect', A, 0.08)], [f'{tr}_evo_gain_{g1}'], evo=True, maxp=8)
    add(tr, f'{tr}_evo_critpow', f'{EFFECT_WORD[ty].split(" (")[0].capitalize()} Lord', '👑', (3, 3), 'x', [(f'{ty}CritPower', A, 0.12)], [f'{tr}_evo_gain_{g2}'], evo=True, maxp=10)


# ------------------------------------------------------------------ HEALER (Healing Tower): mends towers; its evolution is an aura
t = 'healer'
add(t, 'healer_balm', 'Healing Balm', '🌿', (0, 0), 'x', [('heal', M, 0.08)])
add(t, 'healer_reach', 'Wide Blessing', '📏', (2, 0), 'x', [('range', M, 0.04)])
costroot(t, 'Volunteers', '🙋')
defence(t, [('Marble Base', '🗿'), ('Bronze Bands', '🛡'), ('Holy Water', '💧'), ('Sacred Runes', '✦'), ('Rooted', '⚓'), ('Self-Blessing', '🌿')])
add(t, 'healer_pulse', 'Steady Pulse', '💓', (1, 1), 'x', [('rate', M, 0.05)], ['healer_balm', 'healer_reach'])
add(t, 'healer_guard', 'Bulwark Prayer', '🛡', (0, 1), 'x', [('guard', A, 0.02)], ['healer_balm'], maxp=15)
add(t, 'healer_bloom', 'Bloom', '🌸', (0, 2), 'x', [('heal', M, 0.06)], ['healer_guard'])
add(t, 'healer_far', 'Far Light', '🔭', (2, 1), 'x', [('range', M, 0.03)], ['healer_reach'])
add(t, 'healer_grace', 'Grace', '😇', (1, 2), 'x', [('heal', M, 0.04), ('rate', M, 0.03)], ['healer_pulse'])
add(t, 'healer_sanctum', 'Sanctum', '⛪', (1, 3), 'x', [('heal', M, 0.06), ('range', M, 0.03)], ['healer_grace', 'healer_bloom'], note='Capstone.')
add(t, 'healer_evo_core', 'War Shrine', '⛩', (2, 0), 'x', [('auraRate', A, 0.02)], evo=True, maxp=15, note='Towers in its range fire faster.')
add(t, 'healer_evo_fury', 'Battle Hymn', '🥁', (1, 1), 'x', [('auraDamage', A, 0.03)], ['healer_evo_core'], evo=True, maxp=15, note='Towers in its range hit harder.')
add(t, 'healer_evo_sight', 'Watchfire', '🔥', (3, 1), 'x', [('auraRange', A, 0.02)], ['healer_evo_core'], evo=True, maxp=15, note='Towers in its range see further.')
add(t, 'healer_evo_focus', 'Clarity', '💢', (2, 2), 'x', [('auraCrit', A, 0.01)], ['healer_evo_fury', 'healer_evo_sight'], evo=True, maxp=15, note='Towers in its range crit more often.')
add(t, 'healer_evo_mend', 'Miracle', '✨', (0, 2), 'x', [('heal', M, 0.1)], ['healer_evo_fury'], evo=True)
add(t, 'healer_evo_wall', 'Aegis', '🛡', (4, 2), 'x', [('guard', A, 0.03), ('hp', M, 0.08)], ['healer_evo_sight'], evo=True, maxp=10)
add(t, 'healer_evo_crown', 'Crown of Wars', '👑', (2, 3), 'x', [('auraRate', A, 0.02), ('auraDamage', A, 0.02)], ['healer_evo_focus'], evo=True, maxp=10, note='Capstone.')

# ------------------------------------------------------------------ turret turning: a node in every turning tower's primary tree
for tr, (nm, ic) in {'arrow': ('Swivel Mount', '🔄'), 'rock': ('Greased Pivot', '🔄'), 'fire': ('Rotating Brazier', '🔄'), 'arcane': ('Floating Focus', '🔄'), 'poison': ('Swing Nozzle', '🔄'), 'lightning': ('Conductor Arm', '🔄')}.items():
    taken = {tuple(n['pos']) for n in nodes if n['tree'] == tr and not n.get('evolution')}
    spot = next(p for p in [(1, 4), (3, 3), (3, 4), (1, 5), (2, 5), (3, 5), (5, 0), (5, 1)] if p not in taken)
    root = next(n['id'] for n in nodes if n['tree'] == tr and not n.get('evolution') and tuple(n['pos']) == (2, 0))
    add(tr, f'{tr}_turn', nm, ic, spot, 'x', [('turnSpeed', M, 0.1)], [root], maxp=15, note='The turret turns faster, so it opens fire sooner on a new target.')

# ------------------------------------------------------------------ WALL (no attack: toughness, payback, upkeep)
t = 'wall'
add(t, 'wall_granite', 'Granite', '🪨', (0, 0), 'sapphire', [('resistPhysical', A, 0.03), ('resistSeismic', A, 0.02)])
add(t, 'wall_fireclay', 'Fireclay', '🔥', (2, 0), 'ruby', [('resistFire', A, 0.04)])
add(t, 'wall_frost', 'Frostproof', '❄', (4, 0), 'topaz', [('resistCold', A, 0.04)])
add(t, 'wall_seal', 'Lightning Rods', '⚡', (6, 0), 'topaz', [('resistLightning', A, 0.04)])
add(t, 'wall_runes', 'Warding Runes', '✦', (8, 0), 'amethyst', [('resistArcane', A, 0.04)])
add(t, 'wall_steady', 'Steady Courses', '⚓', (0, 1), 'sapphire', [('critResist', A, 0.05)], ['wall_granite'])
add(t, 'wall_bulk', 'Bulwark', '🧱', (2, 1), 'sapphire', [('hp', M, 0.08)], ['wall_granite', 'wall_fireclay'])
add(t, 'wall_thorns', 'Thorns', '✴', (6, 1), 'diamond', [('reflect', A, 0.03)], ['wall_seal'])
add(t, 'wall_quick', 'Quick Mortar', '🪣', (8, 1), 'amethyst', [('repairCost', M, -0.05)], ['wall_runes'])
add(t, 'wall_mortar', 'Mortar Bond', '🌿', (0, 2), 'emerald', [('regen', A, 0.005)], ['wall_steady'])
add(t, 'wall_bastion', 'Bastion', '🏰', (4, 2), 'diamond', [('resistAll', A, 0.02)], ['wall_bulk', 'wall_thorns'])
add(t, 'wall_cheap', 'Cheap Bricks', '🧱', (8, 2), 'amethyst', [('buildCost', M, -0.04)], ['wall_quick'], maxp=10)
add(t, 'wall_unshaken', 'Unshakeable', '🗿', (1, 3), 'sapphire', [('critResist', A, 0.04), ('hp', M, 0.04)], ['wall_mortar', 'wall_bastion'])
add(t, 'wall_barbs', 'Barbed Stone', '🌵', (6, 3), 'ruby', [('reflect', A, 0.02), ('resistPhysical', A, 0.02)], ['wall_bastion'])
add(t, 'wall_keystone', 'Keystone', '🔑', (4, 4), 'diamond', [('hp', M, 0.06), ('resistAll', A, 0.01)], ['wall_unshaken', 'wall_barbs'], note='Capstone.')
add(t, 'wall_guild', "Masons' Guild", '🏛', (8, 3), 'amethyst', [('repairCost', M, -0.03), ('sellRefund', A, 0.02)], ['wall_cheap'], maxp=10)
add(t, 'wall_evo_living', 'Living Stone', '🌿', (2, 0), 'emerald', [('regenCombat', A, 0.004)], evo=True)
add(t, 'wall_evo_spikes', 'Earthspikes', '⛰', (1, 1), 'ruby', [('spikes', A, 0.006)], ['wall_evo_living'], evo=True, note='Spikes burst from the ground at anything that stands against the wall.')
add(t, 'wall_evo_mirror', 'Mirror Stone', '🪞', (3, 1), 'sapphire', [('reflectRanged', A, 0.2), ('reflect', A, 0.03)], ['wall_evo_living'], evo=True)
add(t, 'wall_evo_fortress', 'Fortress', '🏰', (2, 2), 'topaz', [('hp', M, 0.15)], ['wall_evo_spikes', 'wall_evo_mirror'], evo=True)
add(t, 'wall_evo_titan', 'Titan Wall', '🛡', (2, 3), 'diamond', [('resistAll', A, 0.03), ('spikes', A, 0.004)], ['wall_evo_fortress'], evo=True)
add(t, 'wall_evo_bulwark', 'Unbreakable', '⚓', (0, 1), 'sapphire', [('critResist', A, 0.06)], ['wall_evo_living'], evo=True)
add(t, 'wall_evo_runewall', 'Rune Wall', '✦', (4, 1), 'amethyst', [('resistAll', A, 0.03)], ['wall_evo_living'], evo=True)
add(t, 'wall_evo_thornmail', 'Thornmail', '🌵', (0, 2), 'ruby', [('reflect', A, 0.04), ('spikes', A, 0.002)], ['wall_evo_bulwark'], evo=True)
add(t, 'wall_evo_everstone', 'Everstone', '♾', (4, 2), 'emerald', [('regen', A, 0.006)], ['wall_evo_runewall'], evo=True)
add(t, 'wall_evo_sentinel', 'Sentinel', '🗿', (0, 3), 'sapphire', [('hp', M, 0.1), ('critResist', A, 0.03)], ['wall_evo_thornmail'], evo=True)
add(t, 'wall_evo_sanctuary', 'Sanctuary', '⛪', (4, 3), 'amethyst', [('repairCost', M, -0.06)], ['wall_evo_everstone'], evo=True, maxp=10)
add(t, 'wall_evo_worldwall', 'World Wall', '🌍', (2, 4), 'diamond', [('hp', M, 0.1), ('resistAll', A, 0.02)], ['wall_evo_titan'], evo=True, note='Capstone.')

# ------------------------------------------------------------------ ALL TOWERS (smaller numbers, every tower gets them)
t = 'all'
add(t, 'masonry', 'Masonry', '🧱', (0, 0), 'sapphire', [('hp', M, 0.1)])
add(t, 'engineering', 'Engineering', '📐', (2, 0), 'amethyst', [('buildCost', M, -0.04)])
add(t, 'gunnery', 'Gunnery', '🎯', (4, 0), 'ruby', [('damage', M, 0.04)])
add(t, 'all_absorb', 'Shock Absorbers', '⚓', (0, 1), 'sapphire', [('critResist', A, 0.03)], ['masonry'])
add(t, 'overclock', 'Overclock', '⚙', (1, 1), 'topaz', [('rate', M, 0.03)], ['masonry'])
add(t, 'all_repairs', 'Field Repairs', '🛠', (2, 1), 'amethyst', [('repairCost', M, -0.04)], ['engineering'])
add(t, 'thrift', 'Thrift', '🪙', (3, 1), 'amethyst', [('upgradeCost', M, -0.04)], ['engineering'])
add(t, 'all_sharp', 'Sharpshooting', '🎯', (4, 1), 'diamond', [('critDamage', A, 0.05)], ['gunnery'])
add(t, 'keen_eyes', 'Keen Eyes', '👁', (5, 1), 'diamond', [('critChance', A, 0.015)], ['gunnery'])
add(t, 'all_footing', 'Foundations', '🪨', (0, 2), 'sapphire', [('resistPhysical', A, 0.02)], ['all_absorb'])
add(t, 'all_mending', 'Self-Mending', '🌿', (1, 2), 'emerald', [('regen', A, 0.002)], ['overclock'])
add(t, 'all_salvage', 'Salvage Rights', '♻', (2, 2), 'amethyst', [('sellRefund', A, 0.02)], ['all_repairs'], maxp=10)
add(t, 'all_stones', 'Stone Economy', '🔷', (3, 2), 'amethyst', [('specialCost', M, -0.03)], ['thrift'])
add(t, 'all_giant', 'Giant Slayer', '🗡', (4, 2), 'ruby', [('eliteDamage', A, 0.04)], ['all_sharp'])
add(t, 'all_sight', 'Long Sight', '🔭', (5, 2), 'topaz', [('range', M, 0.02)], ['keen_eyes'])
add(t, 'all_coating', 'Elemental Coating', '🔥', (0, 3), 'ruby', [('resistFire', A, 0.02), ('resistCold', A, 0.02)], ['all_footing'])
add(t, 'all_spoils', 'Spoils of War', '💰', (2, 3), 'amethyst', [('bounty', A, 0.03)], ['all_salvage', 'all_stones'])
add(t, 'all_execute', 'Executioner', '🪓', (4, 3), 'ruby', [('execute', A, 0.04)], ['all_giant'])
add(t, 'all_breaker', 'Armour Breaker', '💔', (5, 3), 'ruby', [('armourPierce', A, 0.03)], ['all_sight'], maxp=15)
add(t, 'all_wards', 'Wardstones', '✦', (0, 4), 'amethyst', [('resistArcane', A, 0.02), ('resistLightning', A, 0.02)], ['all_coating'])
add(t, 'all_crits', 'Critical Study', '💢', (5, 4), 'diamond', [('critEffect', A, 0.03)], ['all_breaker'], maxp=10, note='Crit effects (stun, burn, chill, shock ...) start from weaker crits.')
add(t, 'all_lasting', 'Lasting Effects', '⏳', (1, 3), 'diamond', [('critDuration', A, 0.03)], ['all_mending'], maxp=10)
add(t, 'all_grounding', 'Grounding', '🪨', (1, 4), 'onyx', [('resistSeismic', A, 0.02), ('resistPhysical', A, 0.01)], ['all_wards'])
add(t, 'all_warmachine', 'War Machine', '🏭', (4, 4), 'diamond', [('damage', M, 0.02), ('rate', M, 0.02)], ['all_execute', 'all_breaker'], note='Capstone.')

# masteries: no limits, small steps, cheap to keep raising (v9)
add(t, 'mastery_damage', 'Gun Mastery', '🎖', (6, 0), 'ruby', [('damage', M, 0.01)], growth=1.04, base=1, note='Mastery: no limit.')
add(t, 'mastery_rate', 'Drill Mastery', '⏱', (6, 1), 'topaz', [('rate', M, 0.01)], ['mastery_damage'], growth=1.04, base=1, note='Mastery: no limit.')
add(t, 'mastery_range', 'Sight Mastery', '🔭', (7, 1), 'topaz', [('range', M, 0.01)], ['mastery_damage'], growth=1.04, base=1, note='Mastery: no limit.')
add(t, 'mastery_turn', 'Turret Mastery', '🔄', (6, 2), 'topaz', [('turnSpeed', M, 0.04)], ['mastery_rate'], growth=1.04, base=1, note='Mastery: no limit.')
add(t, 'mastery_hp', 'Stone Mastery', '🧱', (7, 2), 'onyx', [('hp', M, 0.02)], ['mastery_range'], growth=1.04, base=1, note='Mastery: no limit.')

# sanity: ids unique, requires exist and are in the same tree/section, no two nodes on one spot
ids = {n['id']: n for n in nodes}
assert len(ids) == len(nodes), 'duplicate ids'
spots = {}
for n in nodes:
    k = (n['tree'], bool(n.get('evolution')), tuple(n['pos']))
    assert k not in spots, f"{n['id']} on top of {spots[k]}"
    spots[k] = n['id']
    for r in n.get('requires', []):
        assert r in ids, f"{n['id']} needs missing {r}"
        assert ids[r]['tree'] == n['tree'] and bool(ids[r].get('evolution')) == bool(n.get('evolution')), f"{n['id']} -> {r} crosses sections"
def branch_of(n, seen=()):
    if not n.get('requires'): return n['id']
    if n['id'] in seen: return n['id']
    return branch_of(ids[n['requires'][0]], seen + (n['id'],))
for n in nodes: n['branch'] = branch_of(n)
for f in glob.glob(OUT + '/*.json'): os.remove(f)
for n in nodes:
    json.dump(n, open(f"{OUT}/{n['id']}.json", 'w'), indent=2, ensure_ascii=False)
from collections import Counter
c = Counter((n['tree'], 'evo' if n.get('evolution') else 'primary') for n in nodes)
print(len(nodes), 'nodes'); print(sorted(c.items()))
