# v8: the HeroBuilder items (weapons and their variants, shields, tomes, quivers, rings, charms), converted to Tower Defense stats.
import json, os, glob, shutil
HB = '/home/claude/src_ref/isorpg/data'
TD = '/home/claude/td/data'
MELEE = {'sword', 'dagger', 'mace', 'hammer'}
ATTACK = {'sword': 'slash', 'mace': 'slash', 'hammer': 'slash', 'dagger': 'twin_slash', 'bow': 'arrow_shot', 'staff': 'magic_bolt', 'wand': 'magic_bolt', 'instrument': 'echo_note'}
BASE_DMG = {'sword': 11, 'mace': 11, 'hammer': 11, 'dagger': 9, 'staff': 8, 'wand': 8, 'instrument': 6}
def M(stat, v, mode='mult'): return {'stat': stat, 'mode': mode, 'value': round(v, 4)}
def A(stat, v): return {'stat': stat, 'mode': 'add', 'value': round(v, 4)}
def conv(stat, v, kind):
    t = {
        'armour': lambda: [A('armour', v)], 'attackSpeed': lambda: [M('attackSpeed', v)], 'attackCritChance': lambda: [A('critChance', v)],
        'attackCritDamage': lambda: [A('critDamage', v)], 'attackAreaOfEffect': lambda: [M('attackRange', v * 0.5)] + ([A('attackArc', round(v * 60))] if kind in MELEE and v > 0 else []),
        'areaOfEffect': lambda: [M('attackRange', v * 0.5)], 'bowSkillDamage': lambda: [M('attackDamage', v)], 'bowSkillSpeed': lambda: [M('attackSpeed', v)],
        'spellDamage': lambda: [M('attackDamage', v)], 'spellCastSpeed': lambda: [M('attackSpeed', v)], 'spellCritChance': lambda: [A('critChance', v)],
        'damage': lambda: [M('damage', v)], 'coldDamageFlat': lambda: [A('coldFlat', v)], 'fireDamageFlat': lambda: [A('fireFlat', v)], 'lightningDamageFlat': lambda: [A('lightningFlat', v)],
        'burnDamage': lambda: [A('fireCritPower', v)], 'chillEffect': lambda: [A('coldCritPower', v)], 'goldFind': lambda: [M('goldFind', v)],
        'hpRegen': lambda: [M('hpRegen', max(v, -0.75))], 'maxHp': lambda: [A('maxHp', v)] if v >= 1 else [M('maxHp', v)], 'maxMana': lambda: [A('maxMana', v)],
        'manaRegen': lambda: [A('manaRegen', v)], 'manaCostReduction': lambda: [M('manaCost', -v)], 'moveSpeed': lambda: [M('moveSpeed', v)], 'runSpeed': lambda: [M('moveSpeed', v)],
        'dashCooldown': lambda: [M('cooldown', v * 0.2)], 'extraStrikes': lambda: [A('extraHits', v)], 'projectileAmount': lambda: [A('extraProj', v)], 'projectileNova': lambda: [A('extraProj', v)],
        'barrage': lambda: [A('extraProj', v), A('extraHits', v * 0.5)], 'spellBarrageChance': lambda: [A('extraProj', v)], 'pierceChance': lambda: [A('pierce', v)], 'pierceCount': lambda: [A('pierce', v)],
        'chainChance': lambda: [A('pierce', v)], 'armourPenetration': lambda: [A('armourPierce', v)], 'lifeLeech': lambda: [A('lifeLeech', v)], 'lifeOnKill': lambda: [A('lifeOnKill', v)],
        'critChanceScale': lambda: [A('critChance', -0.05)], 'critMultiplierScale': lambda: [A('critDamage', 1.0)],
        'buffEffect': lambda: [A('skill_song_valor_damage', v)], 'buffDuration': lambda: [A('skill_song_valor_duration', v)], 'songCastSpeed': lambda: [A('skill_song_valor_cooldown', -v)],
        'songAreaOfEffect': lambda: [A('skill_toxic_note_area', v)], 'blockLevel': lambda: [A('armour', v * 3)],
    }.get(stat)
    return t() if t else []  # not in this game (yet): knockbackPower, blockSpeed/Duration, projectileSpeed/Arc, resistances, resistPenetration
items = {}
for f in sorted(glob.glob(f'{HB}/items/*.json')):
    d = json.load(open(f))
    if d.get('grantsSkill'): continue  # the general's banner gives a skill this game does not have
    kind = d['kind']
    o = {'id': d['id'], 'name': d['name'], 'icon': d.get('icon', '◆'), 'kind': kind, 'slot': d['slot'], 'twoHanded': bool(d.get('twoHanded')), 'model': d['model'], 'grip': d.get('grip', {'pos': [0, 0, 0], 'rot': [0, 0, 0]})}
    if kind in MELEE and not o['twoHanded']: o['offHand'] = True  # one-handed melee weapons can go in the off hand (dual wielding)
    if kind in ATTACK: o['attack'] = ATTACK[kind]
    stats = []
    if d.get('weaponDamage') and kind in BASE_DMG:
        r = d['weaponDamage'] / BASE_DMG[kind] - 1
        if abs(r) > 0.005: stats.append(M('attackDamage', r))
    for s in d.get('implicit', []): stats += conv(s['stat'], s['value'], kind)
    cv = d.get('convert') or {}
    for frm, to in cv.items():
        if isinstance(to, str): to, share = to, 1.0
        else: to, share = to['to'], to['share']
        stats.append(A(f'convert{frm.capitalize()}{to.capitalize()}', share))
    # merge same stat+mode
    mg = {}
    for s in stats: k = (s['stat'], s['mode']); mg[k] = round(mg.get(k, 0) + s['value'], 4)
    o['stats'] = [{'stat': k[0], 'mode': k[1], 'value': v} for k, v in mg.items() if v]
    desc = d.get('description', '')
    o['description'] = desc
    o['minDropLevel'] = d.get('minDropLevel', 1)
    items[o['id']] = o
# keep the old harlequin pairing working: the plain dagger is one-handed and fits the off hand
for f in glob.glob(f'{TD}/items/*.json'): os.remove(f)
for o in items.values():
    with open(f"{TD}/items/{o['id']}.json", 'w') as fh: json.dump(o, fh, indent=2, ensure_ascii=False); fh.write('\n')
# models
n = 0
for o in items.values():
    src, dst = f"{HB}/models/{o['model']}.json", f"{TD}/models/{o['model']}.json"
    if not os.path.exists(dst) and os.path.exists(src): shutil.copy(src, dst); n += 1
    if not os.path.exists(dst): print('missing model', o['model'])
print(len(items), 'items;', n, 'models copied')
