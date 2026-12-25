#!/usr/bin/env python3
"""v64: the skill trees of the prestige towers:   python3 tools/gen_prestige_trees.py   (then node tools/build.js)
data/towertree/<tower>_<n>.json  what only this tower can learn (its first branch): it raises the numbers in "attack.p" of its file with p_<name> (adds) or m_<name> (a share more)
data/towertree/pr_*.json         ("tree": "prestige") nodes that every prestige tower gets a copy of when the game starts ("needs": only towers that can use it): js/prestigetree.js
Every point makes the tower dearer (game.json towers.prestige.creep), except in the thrift branch ("thrift": true)."""
import json, os, glob, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_prestige as GP
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'towertree')
I = lambda n: f'art/icons/set/{n}.svg'
GEM = {'arrow': 'diamond', 'rock': 'onyx', 'fire': 'ruby', 'poison': 'emerald', 'arcane': 'amethyst', 'lightning': 'topaz', 'ice': 'sapphire', 'healer': 'emerald', 'wall': 'onyx'}
N = {}
def node(id_, tree, name, icon, pos, gem, base, effects, desc, req=None, growth=1.35, most=0, **k):
    N[id_] = {'id': id_, 'tree': tree, 'name': name, 'icon': I(icon), 'pos': pos, 'cost': {'gem': gem, 'base': base, 'growth': growth}, 'effects': [{'stat': s, 'mode': 'mult' if s in MULT else 'add', 'perPoint': v} for s, v in effects.items()], 'description': desc,
              **({'requires': req} if req else {}), **({'maxPoints': most} if most else {}), 'branch': k.pop('branch', id_), **k}
MULT = {'damage', 'range', 'rate', 'aoe', 'hp', 'heal', 'groundDps', 'buildCost', 'upgradeCost', 'specialCost', 'turnSpeed'}

# ------------------------------------------------------------------ for all of them. "needs": damage, power, range or rate (what its gold upgrades raise)
W, F, T = 'pr_works', 'pr_frame', 'pr_thrift'
node('pr_works', 'prestige', 'Masterwork', 'crown', [5, 0], 'diamond', 2, {'damage': .06}, '+6% damage per point.', needs='damage', ownGem=True)
node('pr_field', 'prestige', 'Masterwork', 'crown', [5, 0], 'diamond', 2, {'heal': .05}, '+5% power per point: everything this tower gives or takes away is that much stronger.', needs='power', branch=W, ownGem=True)
node('pr_swift', 'prestige', 'Oiled Wheels', 'gear', [4, 1], 'topaz', 2, {'rate': .04}, '+4% firing rate per point.', [W, 'pr_field'], needs='rate', branch=W)
node('pr_sight', 'prestige', 'Watchman', 'scope', [5, 1], 'topaz', 2, {'range': .03}, '+3% range per point.', [W, 'pr_field'], needs='range', branch=W)
node('pr_edge', 'prestige', 'Honed Edge', 'needle', [6, 1], 'diamond', 2, {'critChance': .02, 'critDamage': .04}, '+2% crit chance and +0.04× crit multiplier per point.', [W], needs='damage', branch=W, ownGem=True)
node('pr_giant', 'prestige', "Giant's Bane", 'golem', [6, 2], 'diamond', 2, {'eliteDamage': .07}, '+7% damage to elites and bosses per point.', ['pr_edge'], needs='damage', branch=W, ownGem=True)
node('pr_last', 'prestige', 'Last Word', 'tomb', [5, 2], 'diamond', 2, {'execute': .06}, '+6% damage to monsters under 35% health per point.', ['pr_sight', 'pr_edge'], needs='damage', branch=W, ownGem=True)
node('pr_peak', 'prestige', 'Crowning Glory', 'star', [5, 3], 'diamond', 4, {'damage': .05, 'armourPierce': .02}, 'Capstone. +5% damage, and 2% of monster armour is ignored, per point.', ['pr_giant', 'pr_last'], needs='damage', branch=W, most=25, ownGem=True)
node('pr_dome', 'prestige', 'Crowning Glory', 'star', [5, 2], 'diamond', 4, {'heal': .04, 'range': .02}, 'Capstone. +4% power and +2% range per point.', ['pr_sight'], needs='power', branch=W, ownGem=True)
node('pr_frame', 'prestige', 'Deep Foundations', 'column', [8, 0], 'onyx', 1, {'hp': .09}, '+9% health per point.')
node('pr_stone', 'prestige', 'Tempered Stone', 'shield', [8, 1], 'onyx', 2, {'resistAll': .02}, '+2% resistance to every damage type per point (resistances stop at 90%).', [F], most=20, branch=F)
node('pr_mend', 'prestige', 'Self-Mending', 'heart', [8, 2], 'emerald', 2, {'regen': .004}, 'Mends itself by another 0.4% of its health a second out of combat, per point.', ['pr_stone'], branch=F)
node('pr_thrift', 'prestige', 'Fair Price', 'coin', [10, 0], 'amethyst', 2, {'buildCost': -.04}, 'This tower costs 4% less to build per point.', thrift=True, most=20)
node('pr_tools', 'prestige', 'Borrowed Tools', 'wrench', [10, 1], 'amethyst', 1, {'upgradeCostCut': .03}, 'Gold upgrades of this tower cost 3% less per point (up to 90% at 30 points).', [T], thrift=True, most=30, branch=T, growth=1.3)
node('pr_friend', 'prestige', 'Old Friends', 'people', [11, 1], 'amethyst', 1, {'buildCostFlat': -2}, 'This tower costs 2 gold less to build per point (no limit).', [T], thrift=True, branch=T, growth=1.3)
node('pr_stones', 'prestige', 'Cut Stones', 'gem', [10, 2], 'amethyst', 2, {'specialCost': -.04}, 'Energy stone upgrades of this tower cost 4% less per point.', ['pr_tools'], thrift=True, most=20, branch=T)

# ------------------------------------------------------------------ what only one of them can learn. The first is the root, the others hang on it; the fourth needs the second and the third
U = {
 'siege_ballista': [('Iron Barbs', 'hook', 'The pinned monster is held 0.1 s longer per point.', {'p_hold': .1}, 20), ('Ground Breaker', 'quake', 'The shock at the end of the bolt is 10% stronger per point.', {'m_land': .1}), ('Wide Crater', 'area', 'The shock at the end reaches 4% further per point.', {'m_r': .04})],
 'artillery': [('Full Quivers', 'arrows', '+0.2 waves of arrows per point (a fraction is a chance of one more).', {'p_waves': .2}), ('Carpet of Fire', 'flame', 'The arrows fall over a 4% wider spot per point.', {'m_r': .04}), ('Short Fuse', 'target', 'It can hit what is 0.1 m closer to it, per point.', {'deadZone': -.1}, 15)],
 'snaring': [('Many Tendrils', 'sprout', 'It holds another 0.15 monsters at a time per point (a fraction is a chance of one more).', {'p_vines': .15}), ('Old Roots', 'thorn', 'The vines hold 3% longer per point.', {'m_hold': .03}, 25), ('Thorn Whips', 'web', '5% of its poison damage is dealt once more as physical damage, per point.', {'gainPoisonPhysical': .05})],
 'ethereal_bolt': [('Hungry Light', 'spark', 'The arrow grows another 1% with every monster it passes, per point.', {'p_grow': .01}, 20), ('Out of Nowhere', 'ghost', '3% of monster armour is ignored per point.', {'armourPierce': .03}, 20), ('Echo of the Bow', 'twin', '+3% chance per point to shoot a second arrow at another monster.', {'extraProjChance': .03})],
 'lightning_rods': [('Rooted Rods', 'clock', 'The rods stand 0.4 s longer per point.', {'p_last': .4}, 20), ('Long Sparks', 'range', 'Lightning finds rods that stand 0.15 m further apart, per point.', {'p_reach': .15}, 20), ('Double Nock', 'twin', '+3% chance per point to shoot another rod at another monster.', {'extraProjChance': .03})],
 'shatterfrost': [('Brittle Core', 'shatter', '+0.2 splinters per point (a fraction is a chance of one more).', {'p_splinters': .2}, 25), ('Sharp Splinters', 'icicle', 'The splinters are 6% stronger per point.', {'m_share': .06}), ('Biting Cold', 'flake', 'It slows another 1% per point.', {'p_slow': .01}, 25)],
 'falconers_lodge': [('Young Falcons', 'bird', '+6% chance per point that another falcon flies along.', {'p_birds': .06}), ('Treasure Hunter', 'coin', 'Gold that it brings is worth 4% more per point.', {'p_more': .04}), ("Hunter's Eye", 'eye', 'It finishes off monsters with 1% more health left, per point.', {'p_low': .01}, 20), ('Herbs in the Beak', 'heart_green', 'The heal it carries is 0.5% of health bigger per point.', {'p_heal': .005}, 20)],
 'ramshot': [('Heavy Heads', 'hammer', 'Monsters are thrown 4% further per point.', {'m_push': .04}, 25), ('Spiked Gate', 'thorn', '4% of the damage of melee blows goes back to whoever struck it, per point.', {'reflect': .04}), ('Oak Beams', 'logs', '+8% health per point.', {'hp': .08})],
 'cinder_gate': [('Molten Trail', 'flame', 'The trail burns 8% hotter per point.', {'m_trail': .08}), ('Big Embers', 'burst', 'The balls are bigger: 4% more area per point.', {'aoe': .04}), ('Twin Gates', 'twin', '+3% chance per point that another ball rolls at another monster.', {'extraProjChance': .03}), ('Long Burn', 'clock', 'The trail burns 0.2 s longer per point.', {'groundDuration': .2})],
 'plague_catapult': [('Rotten Load', 'toxic', 'The puddles are 8% stronger per point.', {'m_pool': .08}), ('Heavy Bodies', 'skull', 'The blow and the puddle reach 4% further per point.', {'aoe': .04}), ('Lingering Stench', 'cloud', 'The puddles stay 0.3 s longer per point.', {'p_last': .3})],
 'gravity_well': [('Stronger Pull', 'orb', 'It lifts another 0.2 monsters per point (a fraction is a chance of one more).', {'p_lift': .2}), ('Weightless', 'clock', 'Monsters hang in the air 0.05 s longer per point.', {'p_time': .05}, 20), ('Wide Pull', 'area', 'It lifts monsters from 4% further around per point.', {'m_r': .04})],
 'thunder_drum': [('Heavy Beat', 'drum', '+2% chance to stun per point.', {'stunChance': .02}, 25), ('Rolling Thunder', 'storm', 'The lightning of the fourth beat is 7% stronger per point.', {'m_bolt': .07}), ('Ringing Ears', 'stun', 'It stuns 0.05 s longer per point.', {'stunDuration': .05}, 20)],
 'iceberg_thrower': [('Blue Ice', 'ice', 'The blocks are 10% tougher per point.', {'m_tough': .1}), ('Slow Thaw', 'clock', 'The blocks stay 0.8 s longer per point.', {'p_last': .8}), ('Bigger Bergs', 'mountain', 'Where a block lands it strikes a 4% wider spot per point.', {'aoe': .04})],
 'fate_orb': [('Generous Fate', 'clover', 'The gifts are 7% bigger per point.', {'m_gift': .07}), ('Wide Fate', 'area', 'The orbs reach 4% further per point.', {'aoe': .04}), ('Two Coins', 'twin', '+3% chance per point to throw a second orb at another monster.', {'extraProjChance': .03})],
 'rockfall_bastion': [('Quick Loaders', 'crate', 'It loads its rocks 5% faster per point.', {'rate': .05}), ('Wide Fall', 'rock', 'The rocks strike a 4% wider spot per point.', {'m_r': .04}), ('Spiked Wall', 'thorn', '4% of the damage of melee blows goes back to whoever struck it, per point.', {'reflect': .04})],
 'gasworks': [('Bitter Gas', 'shroom', 'The gas weakens 8% faster, and 0.5% more at most, per point.', {'m_weak': .08, 'p_max': .005}, 30), ('Wide Clouds', 'area', 'The clouds are 4% wider per point.', {'m_r': .04}), ('Heavy Gas', 'clock', 'The clouds stay 0.4 s longer per point.', {'p_last': .4})],
 'sunlens': [('Flawless Glass', 'lens', 'The ray can grow another 20% stronger per point.', {'p_max': .2}), ('High Noon', 'sun', 'It heats up 6% faster per point.', {'m_heat': .06}), ('White Light', 'spark', '4% of its fire damage is dealt once more as arcane damage, per point.', {'gainFireArcane': .04})],
 'plasma_forge': [('Many Tongues', 'trident', 'The ball strikes another 0.15 monsters at a time per point (a fraction is a chance of one more).', {'p_arcs': .15}), ('Calm Core', 'infinity', 'The ball lives 0.3 s longer per point.', {'p_life': .3}, 25), ('Long Tongues', 'range', 'The ball strikes 4% further per point.', {'m_r': .04})],
 'geyser': [('Boiling Point', 'burst', 'The bursts of steam are 7% stronger per point.', {'m_burst': .07}), ('Dense Steam', 'cloud', 'The steam stays 0.2 s longer, and monsters in it miss 1% more often, per point.', {'p_last': .2, 'p_miss': .01}, 25), ('Wide Vents', 'area', 'Fire and frost break out over a 4% wider spot per point.', {'m_r': .04})],
 'eternal_hearth': [('Blessed Embers', 'flame', 'The fire on weapons is 4% stronger per point.', {'m_share': .04}), ('Warm Blankets', 'sleep', 'Fallen mercenaries near it get up another 10% faster per point.', {'p_wake': .1}), ('Watch Fire', 'candle', 'Towers in its range deal 1.5% more damage per point.', {'auraDamage': .015}, 20)],
 'blazing_palisade': [('Thick Tar', 'flame', 'It burns 0.3 s longer per point.', {'p_burn': .3}), ('Oil Pipes', 'clock', 'It is ready again 3% sooner per point.', {'m_wait': -.03}, 15), ('Leaping Flames', 'area', 'The fire reaches 0.05 m further per point.', {'p_r': .05}, 25)],
 'venomlight': [('Sickly Glow', 'flask', 'Another 4% of the arcane damage is dealt as poison, per point.', {'p_gain': .04}), ('Wasting Light', 'wilt', 'Monsters in the light hit for 1% less per point.', {'p_weak': .01}, 25), ('Long Shine', 'range', '+3% range per point.', {'range': .03})],
 'blightbolt': [('Open Jaws', 'fork', 'The burst is 3 degrees wider per point.', {'p_arc': 3}, 25), ('Numbing Venom', 'wilt', 'Monsters are weakened by another 1% per point.', {'p_weak': .01}, 25), ('Slow Healing', 'clock', 'Monsters stay weakened 0.2 s longer per point.', {'p_last': .2})],
 'acid_rain': [('Endless Rain', 'rain', 'The rain falls 0.25 s longer per point.', {'p_last': .25}, 25), ('Biting Acid', 'broken', 'The rain eats armour 8% faster per point.', {'m_shred': .08}), ('Low Clouds', 'cloud', 'The cloud is 4% wider per point.', {'m_r': .04})],
 'blood_garden': [('Red Roses', 'leaf', '5% more health from the poison per point.', {'m_share': .05}), ('Poisoned Thorns', 'thorn', 'Poison damage of any kind is 2% stronger in its range per point.', {'p_rot': .02}, 25), ('Creeping Vines', 'range', '+3% range per point.', {'range': .03})],
 'miasma_wall': [('Old Cellar', 'toxic', 'The cloud is 4% wider per point.', {'m_r': .04}), ('Heavy Air', 'clock', 'The cloud stays 0.2 s longer per point.', {'p_last': .2}), ('Bellows', 'wind', 'It is ready again 3% sooner per point.', {'m_wait': -.03}, 15)],
 'overload_spire': [('Longer Chain', 'chain', 'Another 0.25 monsters can be linked per point (a fraction is a chance of one more).', {'p_links': .25}), ('Rising Charge', 'burst', 'Every linked monster makes the blast another 1.5% stronger, per point.', {'p_per': .015}), ('Loose Links', 'range', 'The link jumps 0.12 m further per point.', {'p_reach': .12}, 25)],
 'hourglass_spire': [('Slow Sand', 'hourglass', 'Time runs another 1% slower per point (75% at most).', {'p_slow': .01}, 30), ('Borrowed Time', 'clock', 'Towers in the dome fire 1.5% faster per point.', {'auraRate': .015}, 20), ('Great Dome', 'range', '+3% range per point.', {'range': .03})],
 'aegis_shrine': [('Strong Prayer', 'shield_gold', 'The shields are 5% stronger per point.', {'m_shield': .05}), ('Long Prayer', 'clock', 'The shields stay 0.3 s longer per point.', {'p_last': .3}), ('Quick Prayer', 'fast', 'It sends out its shields 4% more often per point.', {'rate': .04})],
 'veil_wall': [('Bright Mirror', 'mirror', '4% of the damage of a stopped shot goes back to whoever shot it, per point.', {'p_mirror': .04}), ('Woven Light', 'web', '+8% health per point.', {'hp': .08}), ('Living Light', 'spark', 'It mends itself by 0.3% of its health a second, also in battle, per point.', {'regenCombat': .003}, 20)],
 'hailstorm': [('Dark Clouds', 'hail', 'The storm lasts 0.2 s longer per point.', {'p_last': .2}, 25), ('Frozen Fingers', 'flake', 'It slows another 1% per point.', {'p_slow': .01}, 25), ('Wide Front', 'area', 'The storm is 4% wider per point.', {'m_r': .04})],
 'dynamo_shrine': [('High Voltage', 'bolt', 'The charge is 4% stronger per point.', {'m_boost': .04}), ('Side Spark', 'plug', '+7% chance per point to charge another tower at the same time.', {'p_count': .07}), ('Deep Cells', 'battery', 'The charge lasts 0.25 s longer per point.', {'p_last': .25})],
 'tesla_fence': [('Copper Wire', 'ribbon', 'It joins posts that stand 0.2 m further apart, per point.', {'p_link': .2}, 25), ('Hard Shock', 'stun', 'The first shock stuns 0.03 s longer per point.', {'p_stun': .03}, 25), ('Live Posts', 'bolt', '4% of the damage of melee blows goes back to whoever struck it, per point.', {'reflect': .04})],
 'frost_sanctum': [('Gentle Thaw', 'heart', 'Saved towers come back with 2% more health per point (90% at most).', {'p_back': .02}, 20), ('Early Winter', 'clock', 'A tower can be saved again 3% sooner per point.', {'m_again': -.03}, 18), ('Thick Ice', 'frozen', 'The ice protects 0.1 s longer per point.', {'p_ice': .1}, 20)],
 'glacier_wall': [('Bitter End', 'frozen', 'It freezes 0.08 s longer per point.', {'p_freeze': .08}, 25), ('Snowmelt', 'sprout', 'It grows back 3% sooner per point.', {'m_regrow': -.03}, 15), ('Old Glacier', 'mountain', 'It grows back with 2% more health per point.', {'p_back': .02}, 25), ('Cold Breath', 'area', 'It freezes 4% further around per point.', {'m_r': .04})],
 'citadel': [("Mason's Guild", 'wrench', 'The walls mend 6% faster per point.', {'m_mend': .06}), ('Great Keep', 'tower', '+10% health per point.', {'hp': .1}), ('Holy Ground', 'sun', '3% of the damage of melee blows goes back to whoever struck it, per point.', {'reflect': .03})],
}
POS = [[1, 0], [0, 1], [2, 1], [1, 2]]
for t, L in U.items():
    a, b = GP.T[t]['prestige']; root = f'{t}_1'
    for i, u in enumerate(L):
        name, icon, desc, eff = u[:4]; most = u[4] if len(u) > 4 else 0
        node(f'{t}_{i + 1}', t, name, icon, POS[i], GEM[a if i % 2 == 0 else b], 2 if i < 3 else 3, eff, desc, None if i == 0 else [root] if i < 3 else [f'{t}_2', f'{t}_3'], 1.4, most, branch=root)

if __name__ == '__main__':
    want = {t['id'] for t in GP.T.values() if 'prestige' in t}; assert set(U) == want, want ^ set(U)
    have = {f[:-4] for f in os.listdir(os.path.join(OUT, '..', '..', 'art', 'icons', 'set'))}; bad = {n['icon'].split('/')[-1][:-4] for n in N.values()} - have; assert not bad, bad
    P = {k: set(((t.get('attack') or t.get('power') or {}).get('p')) or {}) for k, t in GP.T.items()}
    for n in N.values():
        for e in n['effects']:
            if e['stat'][:2] in ('p_', 'm_'): assert e['stat'][2:] in P[n['tree']], (n['id'], e)
    for f in glob.glob(os.path.join(OUT, '*.json')):
        k = os.path.basename(f)[:-5]
        if k.startswith('pr_') or any(k.startswith(t + '_') and k[len(t) + 1:].isdigit() for t in U): os.remove(f)
    for n in N.values(): json.dump(n, open(os.path.join(OUT, n['id'] + '.json'), 'w'), indent=1, ensure_ascii=False)
    print(len(N), 'nodes,', len(U), 'towers')
