"""v62: writes six spells (Ice Lance, Storm Seal, Ring of Fire, Meteor, Arcane Infusion, Mana Shield), three attacks (Hurl Weapon, Shield Throw, Wild Swing), their
trees, movements and models:   python3 tools/gen_spells.py
It replaces edits made to these files by hand. The rules: js/spells.js, the pictures: js/spellfx.js."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
def put(folder, d): json.dump(d, open(os.path.join(D, folder, d['id'] + '.json'), 'w'), indent=1, ensure_ascii=False)
A = 'add'
I, K = lambda n: f'art/icons/set/{n}.svg', lambda n: f'art/icons/skills/{n}.svg'
CRITS = {'critChance': .05, 'critMultiplier': 1.6}
def skill(id_, name, type_, color, anim, sound, desc, **k): put('skills', {'id': id_, 'name': name, 'icon': K(id_), 'type': type_, 'active': True, 'color': color, 'anim': anim, 'sound': sound, 'description': desc, **k})
# ------------------------------------------------------------------ spells
skill('ice_lance', 'Ice Lance', 'projectile', '#a6e6ff', ['cast_thrust'], 'ice', 'A long lance of ice flies 14 m straight ahead and goes through every monster in its way, for cold and physical damage. Whatever it touches is chilled.',
    damage=28, damageType='cold', also={'type': 'physical', 'share': .6}, cooldown=3.2, mana=12, range=14, speed=21, radius=.5, size=.3, model='proj_ice_lance', pierce=99, knockback=.35, slow={'amount': .35, 'duration': 2}, weapon=['staff', 'wand'], school='spell', **CRITS, tags=['Spell', 'Projectile', 'Cold', 'Physical', 'Chill'])
skill('storm_seal', 'Storm Seal', 'stormseal', '#ffee7a', ['seal_press'], 'summon', 'Press a seal of lightning into the ground under your feet. For 6 s it calls two bolts every 0.7 s down on monsters within 5.5 m. It only starts to recharge when the seal has gone out.',
    damage=20, damageType='lightning', cooldown=6, mana=20, radius=5.5, duration=6, beat=.7, count=2, leap=3.5, delay=.42, cast=.7, knockback=.1, weapon=[], school='spell', **CRITS, tags=['Spell', 'Area', 'Duration', 'Lightning'])
skill('fire_ring', 'Ring of Fire', 'firering', '#ff8a3c', ['arms_open'], 'fire', 'A ring of fire goes with you and burns every monster within 3.4 m, twice a second. It drains 9 mana a second until you use the skill again, or until your mana runs out.',
    damage=9, damageType='fire', cooldown=1.5, mana=8, drain=9, radius=3.4, beat=.5, heatTime=10, knockback=0, weapon=[], school='spell', **CRITS, tags=['Spell', 'Area', 'Fire'])
skill('meteor', 'Meteor', 'meteor', '#ff7a30', ['cast_summon'], 'summon', 'Call a burning rock from the sky. About a second later it strikes where you aimed: fire, seismic and physical damage to everything within 2.8 m, a short stun, and the crater burns for 3 s.',
    damage=58, damageType='fire', also=[{'type': 'seismic', 'share': .6}, {'type': 'physical', 'share': .5}], cooldown=11, mana=30, range=12, radius=2.8, delay=1.15, stun=.5, knockback=.9, crater={'time': 3, 'dps': .18}, weapon=['staff', 'wand', 'holy'], school='spell', **CRITS, tags=['Spell', 'Area', 'Fire', 'Seismic', 'Physical', 'Stun'])
skill('arcane_infusion', 'Arcane Infusion', 'infuse', '#c79bff', ['infuse'], 'cast', 'Fill your weapon with arcane magic for 12 s: your basic attack and your attack skills deal 25% more damage as arcane damage. Used again while it lasts, it starts anew.',
    cooldown=22, mana=20, duration=12, share=.25, burstRadius=1.7, burstShare=.5, weaponNot=['unarmed'], weapon=[], school='spell', tags=['Spell', 'Buff', 'Duration', 'Arcane'])
skill('mana_shield', 'Mana Shield', 'manashield', '#7fb0ff', ['arms_open'], 'summon', 'For 10 s your mana takes the damage instead of your health: 1 mana for every 1.5 damage. Your mana does not come back by itself meanwhile. Use it again to end it early; it breaks when your mana runs out.',
    cooldown=18, mana=8, duration=10, perMana=1.5, novaRadius=4, weapon=[], school='spell', tags=['Spell', 'Buff', 'Duration', 'Arcane'])
# ------------------------------------------------------------------ attacks
skill('hurl_weapon', 'Hurl Weapon', 'hurl', '#ffd9a0', ['hurl'], 'swing_heavy', 'Throw your weapon 7 m (not a bow). It strikes everything on its way for heavy physical damage and shakes the ground where it lands (seismic, 2.4 m). It stays there until you walk to it; meanwhile you fight with what is left. With 20 points in Spell Mastery, use the skill again to call it back: it strikes on its way home, too.',
    damage=36, damageType='physical', cooldown=2.5, mana=10, range=7, speed=19, width=1, landRadius=2.4, land=1, back=.8, pick=1.4, recall={'branch': 'spellcasting', 'points': 20}, awayIcon='art/icons/set/cycle.svg', delay=.26, cast=.55, knockback=.6, weapon=['melee', 'staff', 'wand', 'instrument'], school='attack', **CRITS, tags=['Attack', 'Projectile', 'Physical', 'Seismic', 'Area'])
skill('shield_throw', 'Shield Throw', 'hurl', '#cfe4ff', ['shield_throw'], 'swing_heavy', 'Throw your shield 8 m, flat and spinning. It strikes everything on its way for physical damage, pushes hard, and has a 25% chance to stun for 0.7 s. At the end of its way it glances off to the nearest monster within 6 m, 80% as hard, before it comes down. It lies there until you walk to it; meanwhile you have no shield. With 20 points in Spell Mastery, use the skill again to call it back: it strikes on its way home, too.',
    what='shield', damage=30, damageType='physical', cooldown=3, mana=10, range=8, speed=20, width=.9, landRadius=1.6, land=.5, back=.8, pick=1.4, ring=.25, hops=1, hopRange=6, hopShare=.8, recall={'branch': 'spellcasting', 'points': 20}, awayIcon='art/icons/set/cycle.svg', delay=.24, cast=.5, knockback=.9, weapon=['shield'], school='attack', **CRITS, tags=['Attack', 'Projectile', 'Shield', 'Physical', 'Area'])
skill('wild_swing', 'Wild Swing', 'wildswing', '#ffcf8a', ['wild_swing'], 'swing_heavy', 'Raise the weapon high behind you, then bring it straight down, 2.8 m before you: heavy physical damage, and 40% to 100% of it once more as a random element, another one with every swing.',
    damage=38, damageType='physical', cooldown=4.5, mana=11, range=2.8, arc=85, wild=[.4, 1], delay=.46, cast=.82, knockback=.8, weapon=['melee', 'staff'], school='attack', **CRITS, tags=['Attack', 'Melee', 'Area', 'Physical'])
# ------------------------------------------------------------------ trees
IDS = ['ice_lance', 'storm_seal', 'fire_ring', 'meteor', 'arcane_infusion', 'mana_shield', 'hurl_weapon', 'wild_swing', 'shield_throw']
for f in os.listdir(os.path.join(D, 'skilltree')):
    if f.startswith(tuple('act_' + i for i in IDS)): os.remove(os.path.join(D, 'skilltree', f))
def branch(sid):
    pre = 'act_' + sid
    def n(key, name, icon, pos, gem, eff, desc, req=None, mana=0, maxp=None, base=1, growth=1.35, **k):
        e = [(f'skill_{sid}_{s}', v) for s, v in eff] + ([(f'skill_{sid}_mana', mana)] if mana else [])
        d = {'id': pre + ('_' + key if key else ''), 'branch': sid, 'name': name, 'icon': icon if '/' in icon else I(icon), 'pos': list(pos), 'cost': {'gem': gem, 'base': base, 'growth': growth},
             'effects': [{'stat': s, 'mode': A, 'perPoint': v} for s, v in e], 'description': desc + (f' Each point: the skill costs {mana * 100:g}% more mana.' if mana else '')}
        if maxp: d['maxPoints'] = maxp
        if req: d['requires'] = [pre + ('_' + r if r else '') for r in req]
        put('skilltree', {**d, 'tab': 'active', **k})
    return n
def start(sid, name, gem, desc):
    n = branch(sid); n('', name, K(sid), (1, 0), gem, [], f'Learn {name}: {desc}', base=3, maxp=1, unlockActive=sid); return n
def power(n, gem): n('power', 'Empower', 'burst', (0, 1), gem, [('damage', .1)], '+10% skill damage per point.', [''], .03)
def haste(n): n('haste', 'Haste', 'clock', (1, 1), 'topaz', [('cooldown', -.05)], 'The skill recharges 5% faster per point (shrinks more and more slowly).', [''])
def focus(n, after='haste', pos=(1, 2)): n('focus', 'Focus', 'mana', pos, 'amethyst', [('mana', -.05)], 'The skill costs 5% less mana per point (shrinks more and more slowly).', [after])
def crits(n, gem): # precision, then judgement
    n('crit', 'Precision', 'target', (0, 2), gem, [('crit', .02)], '+2% critical strike chance for this skill per point (up to 10 points).', ['power'], maxp=10)
    n('critdmg', 'Judgement', 'impact', (0, 3), gem, [('critDamage', .1)], '+10% critical strike damage for this skill per point (up to 10 points).', ['crit'], maxp=10)
def master(n, gem, req, y=4): n('master', 'Mastery', 'crown', (1, y), gem, [('damage', .06), ('cooldown', -.02)], '+6% skill damage and 2% faster recharge per point.', req, base=3)

n = start('ice_lance', 'Ice Lance', 'sapphire', 'a long lance of ice that goes through every monster in a line, for cold and physical damage.')
power(n, 'sapphire'); haste(n); crits(n, 'sapphire'); focus(n)
n('3', 'Long Lance', 'range', (2, 1), 'sapphire', [('reach', .06)], 'The lance flies 6% further and grows 6% wider per point (up to 15 points).', [''], maxp=15)
n('ailment', 'Biting Cold', 'flake', (2, 2), 'sapphire', [('ailment', .1), ('chill', .06)], 'Critical hits of the lance chill 10% harder per point, and every chill lasts 6% longer (up to 10 points).', ['3'], maxp=10)
n('arm', 'Armour Piercer', 'spear', (2, 3), 'diamond', [('pierceArm', .04)], 'The lance ignores 4% of a monster\'s armour per point (up to 15 points).', ['ailment'], maxp=15)
n('splinter', 'Splinters', 'shatter', (1, 3), 'sapphire', [('splinter', .08)], '+8% chance per point that a struck monster sends an ice splinter off to the side, 35% as strong (over 100%: always, and the rest is a chance of another; up to 25 points).', ['focus'], .02, maxp=25)
master(n, 'sapphire', ['critdmg', 'splinter', 'arm'])

n = start('storm_seal', 'Storm Seal', 'topaz', 'a seal under your feet that calls lightning down on the monsters near it for 6 s.')
power(n, 'topaz'); haste(n); crits(n, 'topaz'); focus(n)
n('3', 'Wide Seal', 'range', (2, 1), 'topaz', [('area', .06)], 'The seal reaches 6% further per point (up to 15 points).', [''], maxp=15)
n('duration', 'Lasting Seal', 'hourglass', (2, 2), 'topaz', [('duration', .06)], 'The seal burns 6% longer per point.', ['3'], .02)
n('count', 'Crowded Sky', 'storm', (1, 3), 'topaz', [('count', .1)], '+10% chance per point of one more bolt at every beat (over 100%: always, and the rest is a chance of another).', ['focus'], .03)
n('leap', 'Forked Bolts', 'fork', (2, 3), 'topaz', [('leap', .08)], '+8% chance per point that a bolt jumps on to another monster within 3.5 m, half as strong (over 100%: more jumps; up to 25 points).', ['duration'], .02, maxp=25)
n('ailment', 'Shocking Bolts', 'bolt', (0, 4), 'topaz', [('ailment', .1)], 'Critical hits of the bolts shock 10% harder per point (up to 10 points).', ['critdmg'], maxp=10)
master(n, 'topaz', ['critdmg', 'count', 'leap'])

n = start('fire_ring', 'Ring of Fire', 'ruby', 'a ring of fire that goes with you, burns every monster near you and drains your mana until you put it out.')
n('power', 'Empower', 'burst', (0, 1), 'ruby', [('damage', .1)], '+10% skill damage per point. Each point: the ring costs and drains 4% more mana.', ['']); 
n('focus', 'Slow Burn', 'mana', (1, 1), 'amethyst', [('mana', -.05)], 'The ring costs and drains 5% less mana per point (shrinks more and more slowly).', [''])
n('3', 'Wide Ring', 'range', (2, 1), 'ruby', [('area', .06)], 'The ring reaches 6% further per point (up to 15 points).', [''], maxp=15)
crits(n, 'ruby')
n('heat', 'Rising Heat', 'candle', (1, 2), 'ruby', [('heat', .01)], 'Every second it burns makes the ring 1% hotter per point, for 10 seconds at most.', ['focus'])
n('ailment', 'Searing Flames', 'flame', (2, 2), 'ruby', [('ailment', .1)], 'Critical hits of the ring burn 10% harder per point (up to 10 points).', ['3'], maxp=10)
n('burst', 'Backdraft', 'volcano', (1, 3), 'ruby', [('burst', .5)], 'When the ring goes out it bursts and strikes every monster in it once more: half a beat of its fire per point, and up to three times as much the longer it has burnt (10 s for the most).', ['heat'])
n('push', 'Wall of Heat', 'wind', (2, 3), 'onyx', [('slow', .025)], 'Monsters in the ring walk 2.5% slower per point (up to 15 points).', ['ailment'], maxp=15)
n('master', 'Mastery', 'crown', (1, 4), 'ruby', [('damage', .06), ('area', .01)], '+6% skill damage and 1% more reach per point.', ['critdmg', 'burst', 'push'], base=3)

n = start('meteor', 'Meteor', 'ruby', 'a burning rock from the sky that strikes for fire, seismic and physical damage.')
power(n, 'ruby'); haste(n); crits(n, 'ruby'); focus(n)
n('3', 'Bigger Rock', 'range', (2, 1), 'onyx', [('area', .06)], 'The blow reaches 6% further per point (up to 15 points).', [''], maxp=15)
n('stun', 'Stunning Impact', 'stun', (2, 2), 'onyx', [('stun', .12)], 'The impact stuns 12% longer per point (up to 15 points).', ['3'], maxp=15)
n('crater', 'Burning Crater', 'volcano', (2, 3), 'ruby', [('crater', .12)], 'The crater burns 12% hotter per point and 4% longer.', ['stun'], .02)
n('shower', 'Meteor Shower', 'meteor', (1, 3), 'ruby', [('shower', .08)], '+8% chance per point that a smaller rock follows and lands close by, half as strong (over 100%: always, and the rest is a chance of another; up to 30 points).', ['focus'], .03, maxp=30)
n('ailment', 'Molten Core', 'flame', (0, 4), 'ruby', [('ailment', .1)], 'Critical hits of the rock burn 10% harder per point (up to 10 points).', ['critdmg'], maxp=10)
master(n, 'ruby', ['critdmg', 'shower', 'crater'])

n = start('arcane_infusion', 'Arcane Infusion', 'amethyst', 'fill your weapon with arcane magic for 12 s: your basic attack and attack skills deal 25% more damage as arcane damage.')
n('power', 'Deep Infusion', 'burst', (0, 1), 'amethyst', [('share', .025)], 'Infused blows deal 2.5% more of their damage as arcane damage per point.', [''], .03)
haste(n); focus(n)
n('duration', 'Lasting Infusion', 'hourglass', (2, 1), 'amethyst', [('duration', .07)], 'The infusion lasts 7% longer per point. Once it lasts longer than the skill needs to recharge, you can keep it up for ever.', [''], .02)
n('crit', 'Keen Magic', 'target', (0, 2), 'ruby', [('crit', .01)], '+1% critical strike chance for infused blows per point (up to 15 points).', ['power'], maxp=15)
n('burst', 'Arcane Overflow', 'spark', (0, 3), 'amethyst', [('burst', .03)], '+3% chance per point that an infused blow bursts 1.7 m wide and deals half its damage as arcane damage to every other monster there (up to 20 points).', ['crit'], .02, maxp=20)
n('sip', 'Drinking Blade', 'fountain', (2, 2), 'emerald', [('sip', .15)], 'Every monster struck by an infused blow gives you 0.15 mana per point (up to 15 points).', ['duration'], maxp=15)
n('swift', 'Weightless', 'fast', (2, 3), 'topaz', [('as', .01)], 'Your basic attack is 1% faster per point while your weapon is infused (up to 15 points).', ['sip'], maxp=15)
n('master', 'Mastery', 'crown', (1, 4), 'amethyst', [('share', .015), ('duration', .03)], 'Infused blows deal 1.5% more of their damage as arcane damage, and the infusion lasts 3% longer per point.', ['burst', 'focus', 'swift'], base=3)

n = start('mana_shield', 'Mana Shield', 'amethyst', 'for 10 s your mana takes the damage instead of your health, but it does not come back by itself meanwhile.')
n('power', 'Dense Shield', 'shield', (0, 1), 'amethyst', [('per', .1)], 'Every mana takes 0.1 more damage per point.', [''])
haste(n)
n('duration', 'Lasting Shield', 'hourglass', (2, 1), 'sapphire', [('duration', .06)], 'The shield lasts 6% longer per point.', [''])
n('dmg', 'Sheltered Mind', 'brain', (0, 2), 'amethyst', [('dmg', .03)], 'Skills you use behind the shield deal 3% more damage per point.', ['power'])
n('cost', 'Clear Thought', 'mana', (1, 2), 'amethyst', [('cost', .03)], 'Skills you use behind the shield cost 3% less mana per point (shrinks more and more slowly; up to 20 points).', ['haste'], maxp=20)
n('quick', 'Quick Mind', 'fast', (2, 2), 'topaz', [('quick', .03)], 'Skills you use behind the shield recharge 3% faster per point (shrinks more and more slowly; up to 20 points).', ['duration'], maxp=20)
n('crit', 'Cold Eye', 'eye', (0, 3), 'ruby', [('sharp', .01)], '+1% critical strike chance per point for skills you use behind the shield (up to 15 points).', ['dmg'], maxp=15)
n('nova', 'Shattering', 'shatter', (1, 3), 'amethyst', [('nova', .15)], 'When the shield ends or breaks, it bursts 4 m wide: 15% per point of the damage it took, as arcane damage (raised by your spell damage).', ['cost'])
n('calm', 'Afterglow', 'meditate', (2, 3), 'emerald', [('calm', .04)], 'When the shield runs out by itself, 4% of your missing mana comes back per point (up to 15 points).', ['quick'], maxp=15)
n('master', 'Mastery', 'crown', (1, 4), 'amethyst', [('per', .05), ('dmg', .02)], 'Every mana takes 0.05 more damage, and skills used behind the shield deal 2% more damage per point.', ['crit', 'nova', 'calm'], base=3)

n = start('hurl_weapon', 'Hurl Weapon', 'diamond', 'throw your weapon through everything in a line; the ground shakes where it lands. Walk to it to pick it up.')
power(n, 'diamond'); haste(n); crits(n, 'diamond'); focus(n)
n('3', 'Long Throw', 'range', (2, 1), 'diamond', [('reach', .07)], 'The weapon flies 7% further per point (up to 20 points).', [''], maxp=20)
n('land', 'Heavy Landing', 'quake', (2, 2), 'onyx', [('land', .12), ('area', .04)], 'The landing hits 12% harder and reaches 4% further per point.', ['3'], .02)
n('stun', 'Aftershock', 'stun', (2, 3), 'onyx', [('stun', .05)], '+5% chance per point that the landing stuns what it strikes for 0.8 s (up to 15 points).', ['land'], maxp=15)
n('bare', 'Unburdened', 'boot', (1, 3), 'topaz', [('bare', .02)], 'You walk 2% faster per point while your weapon lies somewhere (up to 20 points).', ['focus'], maxp=20)
n('back', 'Homeward Edge', 'cycle', (0, 4), 'amethyst', [('back', .1)], 'Called back, the weapon strikes 10% harder per point on its way home (calling it back needs 20 points in Spell Mastery).', ['critdmg'], .02)
master(n, 'diamond', ['critdmg', 'bare', 'stun'])

n = start('shield_throw', 'Shield Throw', 'diamond', 'your shield flies through everything in a line and glances off to another monster. Walk to it to pick it up.') # v78
power(n, 'diamond'); haste(n); crits(n, 'diamond'); focus(n)
n('3', 'Long Throw', 'range', (2, 1), 'diamond', [('reach', .06)], 'The shield flies 6% further per point (up to 20 points).', [''], maxp=20)
n('hops', 'Ricochet', 'chain', (2, 2), 'topaz', [('hops', .1)], '+10% chance per point that the shield glances off to one more monster (over 100%: always, and the rest is a chance of yet another).', ['3'], .02)
n('stun', 'Ringing Blow', 'stun', (2, 3), 'onyx', [('stun', .03)], '+3% chance per point that the shield stuns what it strikes for 0.7 s (up to 20 points).', ['hops'], maxp=20)
n('bare', 'Unburdened', 'boot', (1, 3), 'topaz', [('bare', .02)], 'You walk 2% faster per point while your shield lies somewhere (up to 20 points).', ['focus'], maxp=20)
n('back', 'Homeward Edge', 'cycle', (0, 4), 'amethyst', [('back', .1)], 'Called back, the shield strikes 10% harder per point on its way home (calling it back needs 20 points in Spell Mastery).', ['critdmg'], .02)
master(n, 'diamond', ['critdmg', 'bare', 'stun'])

n = start('wild_swing', 'Wild Swing', 'diamond', 'raise the weapon high behind you and bring it straight down: heavy physical damage, and a random element on top.')
power(n, 'diamond'); haste(n); crits(n, 'diamond'); focus(n)
n('3', 'Wide Reach', 'range', (2, 1), 'diamond', [('area', .06)], 'The swing reaches 6% further per point (up to 15 points).', [''], maxp=15)
n('wild', 'Untamed', 'rage', (2, 2), 'amethyst', [('wild', .06)], 'The random element deals 6% of the blow more per point.', ['3'], .02)
n('two', 'Twofold Chaos', 'twin', (2, 3), 'amethyst', [('two', .05)], '+5% chance per point that a second element joins in (over 100%: always, and the rest is a chance of a third; up to 30 points).', ['wild'], .03, maxp=30)
n('surge', 'Wild Luck', 'clover', (1, 3), 'emerald', [('surge', .03)], '+3% chance per point that the random elements of a swing count double (up to 20 points).', ['focus'], maxp=20)
n('ailment', 'Raw Force', 'impact', (0, 4), 'ruby', [('ailment', .1), ('overwhelm', .05)], 'What the critical hits of the swing leave behind is stronger: 10% for the blow itself and 5% for every element per point (up to 10 points).', ['critdmg'], maxp=10)
master(n, 'diamond', ['critdmg', 'surge', 'two'])
# (the ring's Empower also makes it dearer: written by hand above, so that the text says "drains")
p = os.path.join(D, 'skilltree', 'act_fire_ring_power.json'); d = json.load(open(p)); d['effects'].append({'stat': 'skill_fire_ring_mana', 'mode': A, 'perPoint': .04}); json.dump(d, open(p, 'w'), indent=1, ensure_ascii=False)
# ------------------------------------------------------------------ movements. Rows of (time 0..1, x, y, z) in degrees: arms: z = forwards and up; root: z = lean back, y = turn
def anim(id_, name, dur, desc, tracks, **k): json.dump({'id': id_, 'name': name, 'description': 'v62: ' + desc, 'duration': dur, 'full': True, 'blow': True, **k, 'tracks': {a: [{'t': r[0], 'rot': list(r[1:])} for r in rows] for a, rows in tracks.items()}}, open(os.path.join(D, 'animations', id_ + '.json'), 'w'), indent=1)
Z = lambda *rows: [(t, 0, 0, z) for t, z in rows]
anim('seal_press', 'Storm Seal', .8, 'the right hand goes up, then the caster drops to one knee and presses the seal into the ground.', {
    'armR': [(0, 0, 0, 0), (.26, 0, 8, 168), (.36, 0, 8, 172), (.54, 0, 10, 52), (.8, 0, 10, 50), (1, 0, 0, 0)], 'elbowR': Z((0, 45), (.26, 26), (.36, 20), (.54, 6), (.8, 8), (1, 45)), 'armL': [(0, 0, 0, 0), (.26, 10, 0, 40), (.54, 30, 0, -34), (.8, 28, 0, -30), (1, 0, 0, 0)], 'elbowL': Z((0, 45), (.54, 60), (1, 45)),
    'root': Z((0, 0), (.3, 11), (.54, -34), (.8, -33), (1, 0)), 'legL': Z((0, 0), (.3, 10), (.54, 78), (.8, 77), (1, 0)), 'kneeL': Z((0, -6), (.54, -96), (.8, -95), (1, -6)), 'legR': Z((0, 0), (.3, -8), (.54, -26), (.8, -25), (1, 0)), 'kneeR': Z((0, -6), (.54, -84), (.8, -83), (1, -6)),
    'lift': [(0, 0, 0, 0), (.3, 0, .03, 0), (.54, 0, -.42, 0), (.8, 0, -.41, 0), (1, 0, 0, 0)], 'head': Z((0, 0), (.3, 10), (.54, 14), (.8, 16), (1, 0)), 'mainHand': Z((0, -90), (.3, -96), (.54, -58), (.8, -56), (1, -90))})
anim('arms_open', 'Arms flung open', .66, 'both arms cross before the chest, then fly open to the sides.', {
    'armR': [(0, 0, 0, 0), (.3, 0, 34, 84), (.4, 0, 36, 86), (.56, -78, 0, 34), (.8, -72, 0, 28), (1, 0, 0, 0)], 'armL': [(0, 0, 0, 0), (.3, 0, -34, 78), (.4, 0, -36, 80), (.56, 78, 0, 34), (.8, 72, 0, 28), (1, 0, 0, 0)], 'elbowR': Z((0, 45), (.3, 106), (.4, 108), (.56, 10), (.8, 14), (1, 45)), 'elbowL': Z((0, 45), (.3, 106), (.4, 108), (.56, 10), (.8, 14), (1, 45)),
    'root': Z((0, 0), (.36, -13), (.56, 11), (.8, 9), (1, 0)), 'head': Z((0, 0), (.36, -14), (.56, 14), (.8, 12), (1, 0)), 'lift': [(0, 0, 0, 0), (.36, 0, -.1, 0), (.56, 0, .02, 0), (1, 0, 0, 0)], 'legL': Z((0, 0), (.36, 10), (.56, 12), (1, 0)), 'legR': Z((0, 0), (.36, -10), (.56, -14), (1, 0))})
anim('infuse', 'Arcane Infusion', .78, 'the weapon is held upright before the face, the left hand runs up along it, and it is raised high.', {
    'armR': [(0, 0, 0, 0), (.24, 0, 22, 76), (.55, 0, 22, 80), (.7, 0, 4, 166), (.86, 0, 4, 164), (1, 0, 0, 0)], 'elbowR': Z((0, 45), (.24, 78), (.55, 74), (.7, 12), (.86, 14), (1, 45)), 'armL': [(0, 0, 0, 0), (.24, 0, -26, 70), (.55, 0, -24, 122), (.7, 18, 0, 40), (1, 0, 0, 0)], 'elbowL': Z((0, 45), (.24, 70), (.55, 58), (.7, 50), (1, 45)),
    'root': Z((0, 0), (.24, -5), (.55, -3), (.7, 9), (.86, 8), (1, 0)), 'head': Z((0, 0), (.24, -8), (.55, 6), (.7, 16), (1, 0)), 'mainHand': Z((0, -90), (.24, -64), (.55, -64), (.7, -96), (.86, -96), (1, -90)), 'lift': [(0, 0, 0, 0), (.24, 0, -.05, 0), (.7, 0, .04, 0), (1, 0, 0, 0)], 'legL': Z((0, 0), (.5, 8), (1, 0)), 'legR': Z((0, 0), (.5, -8), (1, 0))})
anim('hurl', 'Hurl Weapon', .62, 'the whole body winds back, then the arm comes over and lets the weapon go at .42 of it.', {
    'armR': [(0, 0, 0, 0), (.2, -34, 0, 150), (.31, -30, 0, 166), (.42, 0, 12, 92), (.6, 0, 26, 40), (.78, 0, 24, 36), (1, 0, 0, 0)], 'elbowR': Z((0, 45), (.2, 84), (.31, 88), (.42, 4), (.6, 14), (1, 45)), 'armL': [(0, 0, 0, 0), (.2, 0, -8, 86), (.31, 0, -6, 84), (.42, 20, 0, 0), (.6, 26, 0, -36), (1, 0, 0, 0)], 'elbowL': Z((0, 45), (.2, 12), (.42, 50), (1, 45)),
    'root': [(0, 0, 0, 0), (.2, 0, -44, 15), (.31, 0, -48, 17), (.42, 0, 26, -20), (.6, 0, 40, -25), (.78, 0, 34, -20), (1, 0, 0, 0)], 'legL': Z((0, 0), (.2, 26), (.31, 30), (.42, 42), (.7, 40), (1, 0)), 'legR': Z((0, 0), (.31, -20), (.42, -34), (.7, -32), (1, 0)), 'lift': [(0, 0, 0, 0), (.31, 0, -.04, 0), (.45, 0, -.14, 0), (.7, 0, -.12, 0), (1, 0, 0, 0)], 'head': [(0, 0, 0, 0), (.31, 0, 34, -6), (.42, 0, -14, 10), (.7, 0, -20, 12), (1, 0, 0, 0)], 'mainHand': Z((0, -90), (.31, -112), (.42, -128), (1, -90))})
anim('shield_throw', 'Shield Throw', .55, 'v78: the shield arm crosses the body and the whole body turns away with it, then it whips open and lets the shield go at .44 of it.', {
    'armL': [(0, 0, 0, 0), (.2, 0, -62, 84), (.32, 0, -70, 82), (.44, 0, 24, 92), (.6, 0, 66, 78), (.78, 0, 60, 60), (1, 0, 0, 0)], 'elbowL': Z((0, 45), (.2, 96), (.32, 104), (.44, 4), (.6, 8), (1, 45)), 'armR': [(0, 0, 0, 0), (.32, -20, 0, -34), (.44, -30, 0, -58), (.7, -26, 0, -50), (1, 0, 0, 0)],
    'root': [(0, 0, 0, 0), (.2, 0, -40, 4), (.32, 0, -52, 6), (.44, 0, 20, -14), (.6, 0, 38, -16), (.78, 0, 30, -10), (1, 0, 0, 0)], 'legL': Z((0, 0), (.32, 22), (.44, 40), (.7, 38), (1, 0)), 'legR': Z((0, 0), (.32, -14), (.44, -26), (.7, -24), (1, 0)), 'lift': [(0, 0, 0, 0), (.32, 0, -.08, 0), (.5, 0, -.12, 0), (.75, 0, -.09, 0), (1, 0, 0, 0)],
    'head': [(0, 0, 0, 0), (.32, 0, 42, 0), (.44, 0, -10, 6), (.7, 0, -22, 6), (1, 0, 0, 0)], 'offHand': [(0, 0, 90, 0), (.2, 26, 0, -88), (.32, 26, 0, -88), (.44, 30, 0, -86), (.7, 30, 0, -86), (1, 0, 90, 0)]})
anim('wild_swing', 'Wild Swing', .9, 'the weapon goes up and far back behind the head and is held there for a blink, then it comes straight down. It lands at .51 of it.', {
    'armR': [(0, 0, 0, 0), (.14, -10, 0, 70), (.3, -8, 2, 176), (.42, -8, 2, 188), (.51, 0, 10, 62), (.58, 0, 10, 50), (.8, 0, 10, 48), (1, 0, 0, 0)], 'elbowR': Z((0, 45), (.14, 80), (.3, 82), (.42, 92), (.51, 6), (.8, 10), (1, 45)), 'armL': [(0, 0, 0, 0), (.14, 0, 0, 74), (.3, 8, -2, 172), (.42, 8, -2, 184), (.51, 0, -12, 64), (.58, 0, -12, 52), (.8, 0, -12, 50), (1, 0, 0, 0)], 'elbowL': Z((0, 45), (.14, 78), (.3, 84), (.42, 94), (.51, 10), (.8, 14), (1, 45)),
    'root': Z((0, 0), (.14, -5), (.3, 14), (.42, 23), (.51, -26), (.58, -34), (.8, -31), (1, 0)), 'legL': Z((0, 0), (.14, 12), (.42, 22), (.51, 52), (.8, 50), (1, 0)), 'legR': Z((0, 0), (.42, -12), (.51, -24), (.8, -23), (1, 0)), 'lift': [(0, 0, 0, 0), (.14, 0, -.06, 0), (.42, 0, .05, 0), (.51, 0, -.16, 0), (.8, 0, -.15, 0), (1, 0, 0, 0)], 'head': Z((0, 0), (.42, 12), (.51, 6), (.8, 14), (1, 0)), 'mainHand': Z((0, -90), (.3, -82), (.42, -74), (.51, -128), (.58, -134), (.8, -132), (1, -90))})
# ------------------------------------------------------------------ models (+X: the way it flies)
from anime_kit import part, save
O = lambda n, c, at, L, w, rot=(0, 0, 0), **k: part(n, 'octa', c, at, radius=1, scale=[L, w, w], rot=list(rot), **k)
save({'id': 'proj_ice_lance', 'note': 'Ice Lance (v62): a long, faceted lance of ice with a crown of shards behind the point.', 'parts': [O('body', '#8fd6fb', (0, 0, 0), 1.25, .17, glow=.35), O('core', '#ffffff', (.24, 0, 0), 1.1, .1, glow=.9), O('head', '#d6f4ff', (.8, 0, 0), .56, .25, glow=.5),
    *[O(f'crown{i}', '#7fd2ff' if i % 2 else '#c9f1ff', (.24, .2 * a, .2 * b), .42, .075, (0, -28 * b, 28 * a), glow=.5) for i, (a, b) in enumerate(((1, 0), (0, 1), (-1, 0), (0, -1)))], *[O(f'tail{i}', '#8fd9ff', (-.62, .11 * a, .11 * b), .36, .06, (0, -18 * b, 18 * a), glow=.5) for i, (a, b) in enumerate(((.7, .7), (-.7, .7), (-.7, -.7), (.7, -.7)))]]})
R = lambda n, c, at, r, **k: part(n, 'ico', c, at, radius=r, detail=0, **k)
save({'id': 'proj_meteor', 'note': 'Meteor (v62): a black rock with glowing cracks and a burning face.', 'parts': [part('rock', 'ico', '#3a2a26', (0, 0, 0), radius=.62, detail=1, scale=[1, .92, 1.06]), part('heart', 'ico', '#ff8a2a', (.07, -.05, .03), radius=.6, detail=0, glow=1), R('lump1', '#4c3730', (.3, .24, .22), .3), R('lump2', '#2e211f', (-.32, .2, -.28), .34), R('lump3', '#57402f', (.12, -.36, -.26), .3), R('lump4', '#2e211f', (-.24, -.26, .34), .3), R('lump5', '#463029', (-.1, .42, .1), .28), R('hot1', '#ffd257', (.46, -.1, -.12), .2, glow=1), R('hot2', '#ffb03a', (.3, -.34, .24), .18, glow=1), R('hot3', '#ff6a1e', (-.02, -.02, -.52), .2, glow=1)]})
print('9 skills, their trees, 6 movements, 2 models')
