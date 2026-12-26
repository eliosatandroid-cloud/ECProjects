# Data guide

Everything about the game's content is a JSON file in `data/`. Copy a file, change `"id"` and the numbers, rebuild
(`node tools/build.js`) or test with `?dev`. Mistakes (unknown ids, broken references) are listed as warnings in the
browser console and counted on the title screen instead of crashing the game.

Any entry can use `"extends": "other_id"` (objects merge, everything else replaces, `null` deletes) and `"abstract": true`.
Distances are metres (one tile = `tileSize` = 2 m), times are seconds, colours `"#rrggbb"`.

```
data/game.json     global rules: economy, wave scaling, drops, difficulty, camera
data/regions/      the maps: size, cavern start, gates, spawn patterns, monsters, bosses, gem odds, props
data/monsters/     monsters and bosses
data/towers/       towers: base attack, gold upgrades, energy stone specials
data/towertree/    permanent tower passive tree nodes (gems)
data/skilltree/    permanent hero skill tree nodes (gems)
data/classes/      hero classes
data/skills/       hero attacks and skills
data/items/        plain starting gear (no modifiers, no tiers)
data/materials/    gold, energy stone and the gems
data/models/       low-poly models (same format as HeroBuilder, editable with its model editor)
data/animations/   animations (HeroBuilder format)
data/music/        .mid files
```

## game.json (main knobs)

* `startGold`, `tileSize`.
* `waves`: `firstDelay`, `breakTime` (build break), `spawnDuration`, `callEarlyGoldPerSecond`,
  `budget {base, perWave, growth}` (monster "cost" spent per wave), `hp`, `damage` `{perWave, growth}`
  (multiplier = (1 + perWave·(w−1)) · growth^(w−1): endless growth), `speed {perWave, max}`, `maxAlive`, `bossEvery`,
  `eliteChance {base, perWave, max}`, `elite {hp, damage, scale, gold, xp}`.
* `difficulty`: `levels`, `unlockWave`, `hp`, `damage`, `rewards` (per level above 1).
* `drops`: `energy_stone`: `chance` per normal kill, `elite` chance, `boss` [min, max]. (Gems no longer drop at random: see `enchanted`.)
* `damageTypes`: one entry per type (`physical, arcane, poison, fire, cold, lightning, seismic`): `name, icon, gem` (the gem its trees and
  enchanted monsters use), `armour` (false = armour does not reduce it: arcane, poison), `crit { effect, max, text, ... }`:
  `stun` (max s) · `disrupt` (max s) · `weaken` (max s, `amount`: damage the monster deals is cut by this) · `burn` (max s, `dps` × the crit's damage per s)
  · `chill` (max s, `slow`, `freezeMax`) · `shock` (max s, `amount`: more damage taken) · `quake` (max s stun, `knockback`, `nova { radius, damage (× the crit), falloff, chain, delay }`).
  Poison also has `dot` (seconds its damage is spread over).
* `critEffects`: `min` (crits under this share of the target's max health do nothing, 0.01), `full` (full effect at this share, 0.10), `bossMult`.
* `traits`: damage taken per type for each monster trait (`armoured, rocky, ethereal, tough`); a monster lists its `traits`.
* `statusRules`: damage taken per type while `chilled`, `frozen` or `burning`.
* `enchanted`: `perDifficulty`, `perWave` (chance per wave = perDifficulty × difficulty + perWave × wave; over 1 = that many for sure plus a chance),
  `hp, damage, gold, xp, scale` (×), `resistOwn` (own element damage taken), `opposite` + `oppositeTakes`, `burst { radius, windup, cooldown, damage }`
  (its elemental slam), `gems` (dropped), `waveReward` (random gems to everyone for every cleared wave). The element is picked by the
  region's `gems` weights (each gem has an `element`).
* `hero`: pick-up radius, magnet speed, `autoCollectAfter`, `xp {base, growth}`, `perLevel {damage, maxHp, maxMana, manaRegen}`, `damageTaken`, `regenOutOfCombat`,
  `weakAttack` (damage share of an attack made without enough mana, 0.4), `manaCostPerPoint` (used by tools/gen_hero_tree.py), `maxDodge`.
* `version`, `patchNotes` [{ version, title, notes [] }]: shown on the title screen. `heroBranches` [{ id, name, icon }]: order and names of the hero tree branches.
* `towers.buildRange`: metres from the hero that towers can be built (12).
* `cavern`: `hp`, `regenOutOfCombat`. `towers`: `sellRefund`, `regen`, `repairCost`, `evolutionGate` (primary-tree points before a tower's evolution tree opens, 20).
* `monsterCrit`: monsters' blows on towers can be critical hits: `chance` + `perWave`·(wave−1) up to `max`, plus `elite` / `boss`,
  `multiplier` (damage ×, before resistances). A monster file can set its own `critChance`. Towers fight it with crit resistance.
* `caches`: treasure chests that appear on the map (a reason to roam): `atStart`, `perBreak` [min, max] each wave break from `fromWave`,
  `max` at once, `minFromCavern` (m), `radius` (walk this close to open), `gold {base, perWave}`, `stones {chance, amount}`, `xp` (× wave).
  The loot goes to whoever opens it. `model` is the chest's model.
* `coop`: `maxPlayers` (4), `budgetPerPlayer` (+monsters per extra player), `hpPerPlayer`, `cavernPerPlayer`, `goldShare` (each player's share of
  the gold per kill), `respawnTime`, `respawnPerWave`, `respawnMax`, `snapshotRate` (pictures per second the host sends).

## Regions (`data/regions/*.json`)

```json
{
  "id": "woods", "order": 1, "name": "Whispering Woods", "description": "...", "music": "woods_loop.mid",
  "size": { "base": 76, "max": 116, "perPlayer": 10 },  // metres at the region's lowest difficulty; "tiles": ground added per level (else game.json difficulty.mapTiles); perPlayer: extra per co-op player beyond the first (may pass max)
  "clearRadius": 3.5,                   // tiles kept free of blocking props around the cavern (room to build)
  "start": [0, 0],                      // cavern position, -1..1 (x: west→east, z: north→south). [-0.7, 0.7] = south-west corner
  "sea": "north",                       // optional: water beyond the north edge (beach)
  "gates": { "n": [0, -1], "e": [1, 0] },  // spawn gates on the edge, same -1..1 coordinates
  "patterns": [                         // each wave picks one pattern (weight, minWave), then one set of gates from it
    { "name": "One side", "weight": 4, "mode": "random", "sets": [["n"], ["e"]] },
    { "name": "Rotating", "weight": 2, "mode": "cycle", "sets": [["n"], ["e"]] },          // cycle: set = wave number
    { "name": "Raid", "weight": 3, "pick": 2, "sets": [["n", "e", "s", "w"]] }              // pick: that many random gates of the set
  ],
  "monsters": [{ "type": "grunt", "weight": 6 }, { "type": "brute", "weight": 1, "minWave": 4 }],
  "bosses": ["huge_golem"],
  "gems": { "emerald": 4, "ruby": 2 },  // which elements enchanted monsters have here (weights by gem; each gem has an "element")
  "props": [
    { "model": "tree_pine", "zone": "inside", "density": 0.06, "blocks": true, "cluster": [1, 4], "scale": [0.8, 1.3] },  // blocks: takes a tile; cluster: clumps of 1-4 (cover)
    { "model": "tree_pine", "zone": "outside", "count": 160 }   // decoration beyond the wall (count is for a 50 m field; bigger fields get more)
  ],
  "unlock": { "region": "woods", "wave": 10 },
  "ground": { "color": "...", "color2": "...", "edge": "...", "dirt": "..." }, "sky": "...", "light": { ... }
}
```
Blocking props never cut a gate off from the cavern (the map generator checks), and they are cover: monster shots and hero shots stop
on them (tower shots fly over). `density` is the share of tiles tried, so clumps do not change how much cover there is.

## Monsters (`data/monsters/*.json`)

`hp, speed, radius, scale, armour, knockbackResist, gold [min, max], xp, cost` (wave budget), `minWave`,
`focus`: `"cavern"` (ignores the hero unless touching), `"hero"` or `"mixed"` (chases the hero inside `aggro` metres),
`attack`: `{ "type": "melee" | "projectile", damage, range, cooldown, windup, arc, sound, color, anim, model, speed, damageType, explode }`.
Bosses: `"tier": "boss"` and an optional `slam` `{ radius, damage (× attack), cooldown, windup, color }`.
`traits`: `["armoured", "rocky", "ethereal", "tough"]` (see `game.json` → `traits`). `fly { height, bob }` for flying monsters.

## Towers (`data/towers/*.json`)

```json
{
  "id": "rock", "name": "Rock Tower", "icon": "🪨", "model": "tower_rock", "cost": 60, "hp": 420,
  "attack": { "type": "lob" | "projectile" | "nova" | "chain", "damage": 30, "rate": 0.6, "range": 6.5, "damageType": "physical",
              "splash": 0.9, "explode": 1.3, "ground": { "radius": 1.1, "duration": 2, "dps": 0.35 },  // dps = × damage
              "slow": { "amount": 0.35, "duration": 2 }, "critChance": 0.05, "critMultiplier": 1.6,
              "projectile": { "model": "proj_rock", "speed": 11, "arc": 3.2, "homing": true } },
  "upgrades": { "damage": { "name": "Damage", "cap": 1.0, "step": 0.07, "cost": { "base": 25, "growth": 1.14 } } },
  "specials": [{ "id": "long_reach", "name": "Long Reach", "max": 4, "cost": { "base": 2, "growth": 1.6 }, "effects": { "rangeCap": 0.25 } }]
}
```
Stone Wall: `"wall": true`, `"attack": null`, gold upgrade `{ "perLevel": 0.25 }` (flat +25% health per level, no limit). `game.json` → `pathing` (how often paths are worked out, the break speed monsters assume) and `towers.repairCost`.
Gold upgrades: bonus at level L = cap × (1 − (1 − step)^L): endless levels that get closer and closer to the cap.
Special effects (per rank): `rangeCap, damageCap, rateCap, aoe, extraProjChance, splitChance, bounceChance, stunChance,
freezeChance, slow, slowDuration, groundDuration, groundDps`; `base` sets fixed values like `stunDuration`, `freezeDuration`.
The model's part with `"socket": "turret"` turns towards the target.
`"type": "chain"` (Storm Tower): an instant bolt that jumps `chains` times (fractions are chances) within `chainRange`, keeping `falloff` of its damage per jump.
Specials can also use the stats `chains`, `<type>CritPower` (e.g. `lightningCritPower`) and `gain<From><To>`.

## Trees (`data/skilltree`, `data/towertree`)

```json
{ "id": "power", "name": "Power", "icon": "💪", "pos": [2, 0], "maxPoints": 10,
  "cost": { "gem": "ruby", "base": 1, "growth": 1.35 }, "requires": ["..."],
  "effects": [{ "stat": "damage", "mode": "mult", "perPoint": 0.06 }], "description": "..." }
```
No `maxPoints` = no limit (the cost still grows by `growth` each point). Negative `mult` effects (cooldown, build cost) shrink more and more slowly: −50% means ÷1.5, never zero.
Tower tree nodes add `"tree": "all" | "rock" | "arrow" | "wall" | ...` (one tab each). Hero nodes may add `"unlockSkill": 0 | 1`
(learns the class's first / second skill) or `"classes": [...]` (only for those classes).
Hero stats: `maxHp, hpRegen, moveSpeed, armour, damage, attackSpeed, critChance, critDamage, cooldown, skillDamage, pickupRadius,
goldFind, stoneFind, gemFind` (chance of one more gem from an enchanted monster: +8% = 8%), `xpGain, startGold, cavernHp, cavernRegen`,
and the damage-type stats below.
Tower stats: `damage, rate, range, hp, aoe, critChance, critDamage, extraProjChance, splitChance, bounceChance, stunChance, stunDuration,
freezeChance, freezeDuration, slow, slowDuration, groundDps, groundDuration, buildCost, upgradeCost, repairCost, specialCost, sellRefund,
resistPhysical, resistFire, resistCold, resistPoison, resistArcane, resistLightning, resistAll, reflect`, and:
`critResist` (monster crits on the tower are that much rarer and softer; 0.9 at most), `regen` (extra share of max health healed per second
out of combat), `execute` (more damage to monsters under 35% health), `eliteDamage` (more damage to elites and bosses), `armourPierce`
(share of monster armour ignored), `bounty` (more gold from monsters this tower finishes off). Resistances stop at 90%.
`critDamage` adds to the crit multiplier (1.6 + 0.12 = 1.72×). Nodes in the `all` tree count for every tower, so keep their numbers smaller.

**Damage-type stats (hero and towers, v5):** `<type>Damage` (hero, mult: more damage of that type), `<type>CritPower` (add: that type's crit
effect is stronger and longer, +0.1 = +10%), `gain<From><To>` (add: each hit of type From also deals that share as type To, with To's
resistances and crit effect, e.g. `gainPhysicalFire: 0.1`), `critEffect` (add: every crit counts as that much stronger when its effect is worked
out), `critDuration` (add: every crit effect lasts longer), `critFreeze` (add: chance that a cold crit freezes instead of chilling),
`novaChain` (add: seismic novas chain further; fractions are chances), `chains` (towers: more lightning jumps), `resistSeismic` (towers).

**Gem rule used by the v5 trees:** offence → the gem of the tower's (or skill's) damage type; toughness (health, all-resistance, reflect) → Onyx;
regeneration → Emerald; speed (rate, range, attack speed, move) → Topaz; thrift (build/upgrade/repair cost, gold, bounty) → Amethyst;
cold effects → Sapphire; physical resistance → Diamond, crit resistance → Sapphire, each other resistance → the gem of its type;
a `gain…` node → the gem of the type it adds.

**Evolution trees:** a tower node with `"evolution": true` belongs to that tower's evolution tree (shown under ⚡ Evolution). It can only be
learned (and only counts) once the tower has `towers.evolutionGate` points in its primary tree; each point also makes the tower look stronger.
Extra stats for them (all `add`): `markChance`, `markAmp`, `markDuration` (Hunter's Mark: marked monsters take +amp damage from everything),
`pierceChance` (a bolt through the whole line, 150% damage), `shred` (armour melted per hit), `aftershock` (second impact, share of damage),
`flight` (mult; lobbing towers: stones stay in the air longer and fly higher), `deadZone` (metres round the tower it cannot aim into, on top of
the 1 m it stands on; a tower file can also set `attack.minRange`),
`shards` (shards per impact; over 1 = more), `combust` (monsters dying while burning explode for this share of their max health),
`shatter` (bonus damage to frozen monsters), `chillField` (seconds of slowing field per pulse), `echo` (chance of a second pulse),
`spikes` (wall: damage per second as a share of its max health to monsters against it), `regenCombat` (wall: share of max health
healed per second, even under attack), `reflectRanged` (wall: share of the reflection that also hits shooters).
`mode`: `"add"` or `"mult"`; final = (base + adds) × (1 + mults).

## Classes, attacks, items (v6)

Classes: `model, stats` (incl. `maxMana`, `manaRegen`), `items` {slot: item id}; `basic` is only a fallback. There are no active skills.
A weapon item with `"attack": "<skill id>"` gives the class its attack (the off-hand's if it has one, else the main hand's).
Attack skills (`data/skills`, `"attack": true`): `type` `melee` (range, arc, pulses, pulseGap, knockback) or `projectile` (speed, radius, size,
model, explode {radius, damage}, pierce), `damage`, `damageType`, `cooldown` (seconds between attacks), `mana` (cost per attack), crit chance and
multiplier, `anim`, `sound`. A form has `"form": "<weapon attack id>"` and is unlocked by a hero node with `"unlockAttack": "<id>"`.
Hero tree nodes have `"branch"` (positions are within the branch); attack-branch nodes have `"classes"`.
New hero stats: `maxMana, manaRegen, manaOnHit, manaOnKill, manaCost` (mult: cheaper attacks), `attackManaCost` (add: extra mana per attack),
`attackDamage, attackRange` (mult), `attackArc` (add degrees), `extraHits, extraProj, pierce` (chances; over 1 = more), `splash` (m),
`dodge` (chance, up to `hero.maxDodge`), `dashDistance` (mult), `cooldown` (dash recovery), `<type>Flat` (flat damage of that type).

## Active skills, titles (v7)

Active skills: a skill file with `"active": true`, `"weapon": [item kinds]` (any one of them must be held; empty = none), `mana`, `cooldown`,
and the usual `type` (melee, projectile, rain, dash_strike, buff). Its tree: hero nodes with `"tab": "active"`, `"branch": "<skill id>"`,
the first one with `"unlockActive": "<skill id>"`. Per-skill stats (all add): `skill_<id>_damage` (also buff strength), `_cooldown`
(negative = faster), `_mana` (negative = cheaper), `_area`, `_count`, `_duration`. `tools/gen_hero_tree.py` makes these branches.
`game.json` → `titles`: `none`, `classNouns`, `singles` (element → word, when only two gems are used), `pairs` ("cold+fire" → "Frostburn":
the elements of the 2nd and 3rd gems, sorted). Items: `kind` (sword, dagger, bow, staff, instrument, shield, quiver) and `slot`.

## Items (v8)

`kind` (sword, dagger, mace, hammer, bow, staff, wand, instrument, shield, tome, quiver, ring, charm), `slot` (mainHand, offHand, quiver,
ring, charm), `twoHanded`, `offHand: true` (one-handed melee weapons that also fit the off hand), `attack` (the attack it gives),
`model`, `stats` [{stat, mode, value}] (hero stats, plus `convert<From><To>` (share of that damage turned into another type), `lifeLeech`,
`lifeOnKill`, `armourPierce`), `minDropLevel`, `dropWeight` (0: never drops). Active skills' `weapon` takes item kinds or `melee`,
`oneHandMelee`, `twoHanded`. `game.json` → `itemDrops { bossBase, perDifficulty, perWave }`.

## Old notes: classes, skills, items

Classes: `model, basic` (auto attack skill), `skills` [first, second], `items` {slot: item id}, `stats`.
Skills: `type` `melee` (range, arc, pulses, slow, freeze, stun) · `projectile` (amount, spread, speed, pierce, explode, ground, model)
· `rain` · `dash_strike` · `buff` (`buff: { attackSpeed, towerRate }`) · `dash`.
Items are plain: `slot, model, grip, stats` (same stat list as the hero tree). No item drops yet.


## v9 additions

- `game.json` **levelUp**: `rows[]` (three rows) of `options[]`. A card has `id, name, icon`, and `stats` (`{stat, mode: add|mult, value}` applied to the hero for the run), or `mods` (monsters: `hp, dmg, speed, count, range` multiply; `projChance, armour` add; `elem: {type: share}` adds elemental damage to their hits) with a `reward` (`gold, xp, loot` multipliers). `weapon: "melee" | "ranged"` limits a card to that kind of attack. `hero: {dmgTaken}` multiplies damage taken. `repeatBoost`/`repeatCap` weight cards picked before.
- `game.json` **potions**: `cooldown, refill, saveMax, resistMax, hpDuration, buffDuration, buffs`. Hero stats `hpFlask, manaFlask, flaskSize, flaskRefill, flaskSave, hpPotion*, manaPotion*`.
- `game.json` **coop**: `budgetPerPlayer, hpPerPlayer, damagePerPlayer, breakPerPlayer`; `caches.gemChance`.
- Towers: `attack.turnSpeed` (degrees per second; the turret fires once aimed). `attack.type: "heal"` with `heal` (share of max HP), `healFlat`, `healHeroes`. Tree stats `turnSpeed, heal, guard, auraRate, auraDamage, auraRange, auraCrit`.
- Tower tree nodes have `branch` (the root they hang from); the game shows the roots in a column like the hero trees. `tools/gen_trees.py` fills it in.


## v10 additions

- Dodge skills: `data/skills/*.json` with `"movement": "<classId>"` (or a list of class ids) and `type` `charge | earthwall | escape | spindance | blast` (see each file's fields). `weaponNot: ["twoHanded"]` forbids a weapon kind. `data/skills/dash.json` is the plain sidestep. Their tree nodes carry `movement: true` and stats `skill_<id>_damage | cooldown | mana | area | distance | kb | duration | power | count | hp | stun | kbChance | heal | manaHeal | guard | dodge | as | crit`.
- Auras: skills with `"type": "aura"`, `radius`, `reserve` (flat mana), `drain` (mana a second) and `effects` (`physicalFlat`, `fireFlat`, ..., `healFlat`, `healPct`, `attackSpeed`, `moveSpeed`, `damage`, `armour`, `towerRate`, `towerDamage`). Nodes: `unlockAura`; stats `skill_<id>_power | area | reserve | drain`.
- `data/towers/earth_wall.json` is a hidden tower (`"hidden": true`): never in the build menu or trees.
- Arrow Rain: `skill_arrow_rain_size`; `maxExtra` (default 20) caps Downpour, +2 for every 3 Wide Volley points.


## v12 additions

- Summons: `data/skills/summon_*.json` with `"type": "summon"` and `minion`: `name, model, scale, hp, damage, damageType, rate (attacks a second), range, speed, r, count (per cast), cap (at once), ranged, proj, projSpeed, fly, taunt (monsters within this radius go for it)`. Tree stats `skill_<id>_damage | hp | rate | speed | range | cap | cooldown | mana`. Nodes with `gateTri: n` need n x k(k+1)/2 summoning points spent for their k-th point.
- Hero stats: `minionDamage, minionLife, minionRate, minionSpeed` (multipliers), `minionLeech`, `minionCap`.
- Items: `"grantSkill": "<skill id>"` gives that skill while equipped (the voodoo doll). `kind: "doll"` counts as the `doll` weapon tag (`weapon: ["doll"]`).
- Skill types `cloud` (a poison ground: `radius, duration, tick`) and `hex` (`radius, duration, amp`: monsters take more damage). Dodge type `decoy` (`distance, decoyHp, life, taunt`).
- `game.json` `refund` (`goldPerGem, depthStep, keepGold`); `titles.towerSuffix` (one per tower tree, `min` points).

## v13 additions

- Regions: `"village": true` makes a peaceful hub (no cavern, gates or waves). `placed` props can carry `"station": "board" | "shop" | "wizard" | "tavern" | "stash"` with `label` and `icon`; walking near shows the prompt.
- `data/modifiers/<id>.json`: `text` ("+{0} flask size"), `prefix` or `suffix` (the name part, e.g. "of Alchemy"), `tags` (any, weapon, melee, ranged, spell, offhand, armour, shield, ring, charm, quiver, head, body, hands, feet), `weight`, `minLevel`, `effects` (`stat, mode, min, max`: rolled between min and max, scaled up by item level).
- Items: armour has `kind` = `head | body | hands | feet` and `armourPiece: true`. Prices come from `game.json items` (rarities with `weight, power, value`; `maxMods`; `levelScaling`) and `items.merchant`.
- `data/mercenaries/<id>.json`: `name, title, icon, color, description, model, weapons (tags it may hold), startItems, stats, perLevel, attack {ranged, damage, damageType, range, rate, proj, projSpeed}, ability ({type: volley | song | heal, ...}), names`. `game.json tavern {hireBase, reviveTime}`.

## v14 additions

- Hero stats (Fury branch, all `add`): `furyBurning` (extra damage to burning monsters), `bloodlust` (most Fury stacks; each kill adds one for 5 s, +2% damage each), `furyDuration` (extra seconds), `critIgnite` (chance a crit sets the monster burning for 25% of the hit a second, 3 s), `furyLowHp` (extra damage under half health), `execute` (extra damage to monsters under 35%), `burnKillHeal` (share of max health healed when a burning monster you hit dies).
- Gem roles: ruby = fire and fury (crits, more hits/projectiles), diamond = physical and weapons, onyx = earth and toughness, emerald = poison and life, sapphire = cold, topaz = lightning and speed, amethyst = arcane, mana and fortune.

## v16 additions (The Village Update)

Regions
- `campaign` (mission number), `map: {x, y}` (world-map position in percent), `unlock: {region, wave}` (the boss of that wave in that region must be beaten), `linkFrom` (road drawn from another node), `soon: true` (on the map, not playable).
- `defend: {model, name, short}`: the thing you guard (model, HUD label, messages). Defaults to the cavern.
- `placed[]` entries may use `rel: true` (x, z as field fractions; 1.0 is the edge, 1.2 just outside), `stationFront` / `stationFrontRadius` (a trigger spot in front of the door).
- `rows[]`: `{model, rel, from, to, step, blocks, radius, atDefendZ, skipNearDefend}` lays a model along a line (the palisade).
- `pools: {count: [min, max], size: [min, max] (m), clear (m kept dry round the defend point)}` and `water` colours. Pools are WATER cells.
- `drop: {side: n|s|e|w, at (field fraction from the middle), wander, wavelength, depth, rock, rock2, valley, mist}`: everything past the wavy edge is a sheer drop (VOID cells).
- `mountains[]: {side, height, depth, color, color2, snow, gap, gapDepth}`: rising rock beyond that side (no low wall there), with a gap at its gates.
- `gateModel` (all gates) and `gateModels: {gateId: model}`; `wind: {dir, speed, rate, color}`.
- `waveTuning: {budget (x monsters), spawn (x spawn time), bossAlone, bossHp, bossDamage}`.
- New props: `village_gate`, `campfire_camp`, `cave_mouth`, `palisade`, `tent`, `glow_mushroom`, `crystal_cluster`, `stalagmite`, `reeds`, `lantern_post`, `log_pile`.

Mercenaries
- `basic: {name, icon, description}`, `pool: [skill keys]`, `randomSkills` (how many are rolled at hire), `skills: {key: {...}}`:
  - cast skills: `base` (a skill in data/skills) plus any fields to override (cooldown, damage, count, amount, spread, explode...);
  - `song: <aura skill>` (the Bard switches between her songs every 12 s), `bless: <aura skill>` with `duration` and `cooldown` (cast when fighting), `heal: true` with `share`, `flat`, `range`, `cooldown`;
  - `empower: {name, description, set: {fields}, stats: {count, area, damage, duration, power}}`: the stronger version.
- `data/merctree/<id>.json`: `merc` ('all' or a type), `branch` ('general', 'basic' or a skill key), `skill` (only shown if the mercenary knows it), `pos`, `cost`, `maxPoints`, `requires`, `effects` (merc stats: maxHp, armour, attackSpeed, damage, cooldown, critChance, moveSpeed, reviveTime, basicDamage, basicRate, attackRange, `skill_m_<type>_<key>_<damage|cooldown|count|area>`, `mskill_<key>_<power|area|cooldown|hold>`), `empower` + `gateBranch` (the capstone).

## v17 additions

- Tower tree stats: `buildCostFlat` (gold, + or -), `buildCostPct` (+0.01 = 1% dearer), `upgradeCostFlat`, `upgradeCostPct`, `upgradeCostCut` (0.03 = 3% off upgrades, capped at 90% in all). Build cost = base x buildCost discount x (1 + buildCostPct) + buildCostFlat, never below 1 gold; upgrades likewise. Nodes marked `"creep": true` had the cost creep added by the v17 script.
- `game.difficulty`: `levels: 0` means no top; `resistPerLevel` (0.01) and `resistCap` (0.99) for the random monster resistances (damage types and "crit").
- `game.tavern`: `faintTime` (10), `faintGemsPerSecond` (100). `game.mercAI`: `keepAway` (4.2 m), `followDistance` (3.2 m).
- Merc tree: branches `el_<type>` are shown only for the two damage types the mercenary was given (`profile.merc.elements`). Merc stats now include `<type>Flat`, `<type>Damage`, `gain<From><To>`, `<type>CritPower`, `critDamage`.

## v18 additions

* **Picture icons.** Every `"icon"` field (skills, skill-tree and tower-tree nodes, towers, items, gems, mercenaries, monsters…) may be
  an emoji as before **or** a picture path ending in `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp` or `.gif`, e.g.
  `"icon": "art/icons/fireball.svg"`. Paths are relative to the game folder. SVG is recommended.
* **Model part textures.** In `data/models/*.json`, any part with a `shape` may add:
  * `"texture"`: picture path (e.g. `"art/textures/bricks.svg"`), SVG recommended;
  * `"texScale"`: how many times it repeats per metre (default `1`);
  * `"texStrength"`: `0`..`1`, how strongly it shows (default `1`).
  The texture multiplies the part's `color`, so a light-grey texture takes the part's colour. It is mapped from three sides, so no UVs
  are needed; baked scenery and tower bases keep their textures.
* **Build step.** `node tools/build.js` replaces every such `icon` / `texture` path by the picture itself (a `data:` URL) inside
  `data/bundle.bin`. The source JSON files keep the paths. A path that does not exist is reported and left as it is.
* **Keys.** `settings.keys.stance` (default `g`): the mercenary Follow / Defend switch.

## v19 additions

* **Skill tags.** `"tags": ["Spell", "Area", "Cold"]` on a skill: shown in the tree (colours for Spell, Attack, elements and Area).
  Informational: the Spellcasting passives ("active skill" damage, area, cost, recharge, crit) still apply to every active skill.
* **New per-skill stats** for tree nodes (`skill_<skillId>_<what>`, mode `add`): `crit` (crit chance, 0.02 = +2%), `critDamage`
  (crit multiplier, 0.1 = +0.1), `chill` (slow duration, 0.1 = +10%), `freezeChance` (0.03 = +3%), `freezeDuration` (0.08 = +8%),
  `stun` (stun duration), `brittle` (more damage to monsters already chilled or frozen). `count` on a melee/nova skill adds extra
  pulses (fractions are a chance).
* **New hero stats**: `spellCrit`, `spellCritDamage` (all active skills), `ailmentDuration` (chill, freeze and stun from active skills).
* **Node caps.** `"maxPoints": n` limits a node (the new crit and ailment nodes use 5–20).
* **Placed objects.** `"footprint": [w, d]` in a region's `placed` list: the object snaps to the tile grid and blocks exactly w × d
  tiles (instead of the round `radius`). Scale the model with `"scale"` to fill them.
* **Items.** A shield (`"kind": "shield"`) also fits the Back slot (`quiver`). `"backGrip": { "pos": [...], "rot": [...] }` places it
  on the back (a default is used otherwise).

## v20 additions

* **Per-skill stats**: `ailment` (the skill's crit effect: +0.1 = 10% stronger and longer), `overwhelm` (crits count that much
  stronger for their effect), `dot` (poison: +0.08 = 8% more damage, dealt 5% faster).
* **Random footprint props** in a region's `props`: `{ "model": "tent", "footprint": [2, 2], "count": [1, 2], "scale": 2.3 }`.
  `count` may be a number or [min, max]; `clearance` sets the clear tiles kept round the defended spot, gates and entrance
  (default 2 for 2 × 2 and bigger, 0 for smaller); `rot` adds a fixed turn.

## v24 additions

* Skill `"school"`: `"attack"` or `"spell"`: which mastery helps it, and whether its hits siphon mana. Without it: attack.
* Stats: see README, *New in v24*. `basicCrit` replaces v23's `attackCrit` for the basic attack alone; `attackCrit` is now Attack Mastery's.
* Level-up card `"school"`: offered only to heroes whose basic attack is of that school.

## v23 additions

* `game.json` `"ambience"`: cloud shadows (`clouds` 0..1, `cloudSize` m, `cloudSpeed` m/s, `cloudDir`) and birds (`birds` true / false, `birdEvery` [from, to] s, `flock` [from, to], `birdSpeed`, `birdSize`). A region's own `"ambience": { ... }` changes them; `"ambience": false` for caves.
* Region `"paths"`: walkpaths: `{ "points": [[x, z], ...], "width": 2 }` or a round place `{ "x", "z", "r" }`. Colours: `ground.path`, `ground.stone`, `ground.stone2`.
* Region `"wall": false`: no low wall round the field (lay fences with `"rows"` instead, `"blocks": false`).
* Hero stat `attackCrit`: crit chance for the attack only (`critChance`: attack and skills; `spellCrit`: skills only).

## v21 additions

* **`data/fx.json`**: the full effects. One block per effect with colours (`#rrggbb`), sizes (metres), times (seconds) and counts:
  `trails` (by projectile model, `default` for the rest), `heal`, `slash`, `fire`, `frost`, `lightning`, `poison`, `dust`, `crit`, `level`, `cracks`, `auras`.
* **A skill's own effect**: melee and burst skills may name one with `"fx"`: `slash`, `frost`, `spark`, `fire`, `poison`, `cracks` or `none`, and
  `"fxColor": "#rrggbb"`. Without it, a burst around the caster follows the skill's `damageType` (cold = frost, fire = fire, poison = poison,
  seismic = cracks, physical = slash, others = spark), and a swing in an arc is a slash.
* **Settings** (`settings.look`: `classic` | `comic` | `light`; `effects`: `basic` | `full`; `lines`: `off` | `soft` | `normal` | `bold`; `brightness`: number).

## Smooth shapes for models (v26)

Parts in `data/models/*.json` can use, besides box, sphere, cylinder and so on:

- `loft`: a rounded body. `rings`: list of `[y, front radius, side radius, x offset, z offset, back radius]` (the last three optional), `detail` (points around), `smooth` (steps between rings), `arc: [from, to]` in degrees for only a part of it (0 = front, 90 = right).
- `ellipsoid`: `radii: [x, y, z]`, `detail`.
- `ribbon`: cloth or hair, seen from both sides. `points`: list of `[x, y, z, width]`, `side`: direction of the width, `bend`: how cupped, `across`, `smooth`.
- `tube`: a cord. `points`: list of `[x, y, z, radius]` (radius optional), `radius`, `detail`, `smooth`.
- `lock` (v27): a chunk of hair. `points`: list of `[x, y, z, width, thickness]`; `out: [x, y, z]`: the point its flat side faces away from (`[x, null, z]`: an upright axis), or `side`: direction of its width.
- `patch` (v27): a flat detail on a rounded face. `points`: `[side, height]` for an outline or `[side, height, width]` for a line; `on: [x, y, z, rx, ry, rz]`: the egg it lies on; `lift`: how far above it (higher ones cover lower ones).
- `"facet": true` (v27): one flat shade per triangle, on any smooth shape.
- `"anim": "sway"` with `"sway": 1`: the part hangs from its place and swings when the character moves (0 = hardly at all). See "v33 additions".
- `"merge": true` at the top of a model: parts that never move against each other are drawn as one. Use it for models with many small parts; parts with textures lose them when merged; see-through parts (`"alpha"` below 1) keep their opacity (v27).

## v29 additions

* `game.json` `"wounded"`: critical hits of `type` wound for `min` to `max` seconds (`max` when the blow took `full` or more of the monster's health); wounded monsters are `crit` more likely to be crit (0.5 = 1.5 times the chance). A skill with `"wound": true` wounds with every hit, crit or not (passive `skill_<id>_wound`: longer).
* Items `"kind": "claw"`; skills name it in `"weapon": ["claw"]`. Stat `clawSkill` (0.5 = +50% damage of those skills; two claws add up).
* Stats `woundDuration`, `woundPower`, `woundDamage`: longer wounds, more crits on wounded monsters, more damage to them.
* Skill `"school": "both"`: an attack and a spell; both masteries help it.
* Skill `"type": "beastrage"` with `"rage"`: `grow`, `area`, `damage`, `slow` (shares), `flat` (added to every hit), `guard` (taken off every hit suffered). Passives: `skill_beast_rage_<name>`.
* Skill `"type": "roar"`: `call` (share of extra damage for every hero within `radius`) or `ward`: `{ "type": "arcane", "share": 0.5, "flat": 3 }`, for `duration` seconds.
* Animation tracks `head` (degrees), `lift` (`[0, metres, 0]`: moves the whole body up or down) and `mouth` (`[0, 0 to 1, 0]`; only for faces with a scream mouth). `"full": true`: always played at its own length.

## v30 additions

* `data/motion.json`: `stand`, `breathe`, `walk` (metres, degrees, seconds) and how items are held: `main` and `off`, by the item's `kind` (with a `2` for two-handed ones, such as `sword2`; `none` = empty hand; `default` = anything else). `arm`: `[away from the body, inwards, forwards]`, `elbow`: bend, `swing`: 0..1 when walking, `level`: 1 keeps the item's angle to the ground, `tilt`, `item`: the item's own rotation, `front`: `"R"` puts the right foot ahead, `free`: what the empty other hand does, `grip2`: where it holds a two-handed weapon.
* Model `"rig": { "knee": 0.42, "elbow": 0.26, "ankle": 0.72, "waist": 1.0, "lower": ["belt"] }`: joints by hand (metres below the hip or shoulder; `waist`: height; `lower`: parts that stay with the hips). `"rig": false`: a stiff model as before. Without it the joints are found automatically.
* Animation tracks, for jointed models:
  * `elbowL` / `elbowR`: `[0, 0, bend]`, 0 = straight. The arm track aims the hand; bending the elbow pulls it closer on the same line.
  * `legL` / `legR`: where the foot goes. It is put on the ground and the knee bends to suit.
  * `root`: turns the upper body from the waist, the feet stay. More than 90 degrees round (a spin) turns everything; more than 30 forward or back (a dive) tilts everything, and then `kneeL` / `kneeR` count.
  * `lift`: above 0 a jump, below 0 a crouch.
  * `grip`: a point on the main item (metres) that the free hand holds, such as a bow's string.

## v31 additions

* Shape `loft`: `"wave": [count, depth]` makes frills, deepest at the lower end (a depth below 0: at the upper end). Give it a `detail` of at least 4 times the count. `"check": [round, rows]` draws only a pattern of diamonds on the shape: put it over the same shape in another colour.
* Model `"quiverSocket"`: also `"scale"` (0.62 = a smaller quiver).

## v32 additions

* Any shape: `"fade": "#c23028"` runs from `color` at its top into this colour at its lower end. `"fadeAt": [0.4, 1]`: where that starts and ends (0 = top, 1 = lower end). `"fadeGlow": 0.4`: how much the end shines by itself.
* Parts of an arm or leg: `"below": true` hangs the part from the lower half (forearm, shin) even if it rises over the elbow or knee.

## v33 additions

Light in dark places:

* Region file: `"dark": { "light": 0.3, "lamps": 1.7, "monsters": 0.16, "hero": {...}, "tower": {...}, "shot": {...} }`. `light`: how much of the normal light is left (1 = all). `lamps`: strength of all lamps. `monsters`: how much monsters shine by themselves, so that they can be seen. `hero`, `tower`, `shot`: the lamp round heroes, round towers without their own, and round spells in flight. Without `"dark"` a region is drawn in its normal light.
* Model file: `"lamp": { "color": "#ffb45e", "r": 10, "power": 1.35, "flicker": 1, "offset": [0.48, 0] }`: this prop or tower gives light in dark regions. `r`: reach in metres. `flicker`: 1 for fire, 0 for a steady light. `offset`: metres forward and to the right. Walls and rocks keep most of the light out.

Hair, cloth, tassels and feathers:

* `"anim": "sway"`: the part hangs from its `pos`; its geometry should start there. `"sway"` 0..1: how far it goes. `"hangMax": 30`: the furthest it may turn, in degrees. `"hangUp": true`: stands up by itself (a plume), gravity does not pull it down.
* `data/motion.json`, `"hang"`, for all of them: `spring` (how fast it swings), `damp` (how soon it rests, 0..1), `tip` (speed of the tips against the root), `gravity`, `left` (left behind when the body moves), `air` (blown back when running), `turn` (left behind in a turn), `flutter`, `breeze` (movement while standing), `max`, `ahead`, `inward` (limits in degrees). The Model editor shows them under Motion, with the pose "Walk" or "Stand".

## v34 additions

* `"shape": "head"`: the head of the heroes. `chin`, `mouth`, `nose`, `eyes`: their heights in metres (0 = near the eyes; chin about -0.1). `size`, `wide`, `jaw`, `sharp` (the nose): factors, 1 = normal.
* `"shape": "sheet"`: thin cloth, seen from both sides. `rows`: at least two rows of points `[x, y, z]` in metres, every row with the same number of points; neighbouring points are joined to a surface. The Model editor shows it and moves, turns and colours it; its points are edited in the file.
* `"texture": "art/faces/warrior.svg", "wrap": "face"` on a head: a painted face, laid on once from the front. The picture is 1024 x 512: left half eyes open, right half eyes closed. Its background must have the skin colour of the head. PNG works too.

## Night and portals (v35)

* `game.json` `"night"`: `from` (boss wave that opens the night), `towerRange` (0.8 = 20% shorter in the dark), `enchanted` (times the usual chance), `monsterHp`, `monsterDamage`, `look` (`sky`, `light`, `dark`, as in a region file).
* A region's `"night"`: `props` and `placed` (added to the region's own), `path` (lights along the ways in: `model`, `from`, `every`, `side`, `keep`, in metres), `look` (changes the night's look here). No `"night"` block: no night on that map.
* Any model may have a `"lamp"`: `color`, `r` (reach in metres), `power`, `flicker`, `offset`. Monsters within 85% of `r` are seen by towers at full range at night.
* `game.json` `"portals"`: `fromWave`, `monster`, `gems` (per portal, for every player), `outro` (seconds). Health of a portal: `hp` in `monsters/portal_heart.json`; it grows with wave and difficulty like a monster's.
* A region's `"gateName"`: `["cave mouth", "cave mouths"]`: what its gates are called in messages.
* `motion.json` `"gaits"`: a named way of standing and walking; a model picks one with `"rig": { "gait": "prowl" }`. `narrow` (0..1): how far the legs come in; `sideways`: how far the feet step out when walking sideways.
* An animation's `"combo"`: list of animations that take turns while the attack goes on. `"sweep"`: 1 right claw, -1 left claw, 2 both (which way the claw marks go).

## Carrying and torches (v36)

* `motion.json` `"carry"`: `at` = where the item's origin is, from the middle of the shoulders (forwards, up, to the right, in metres); `tilt` = degrees to the right, forwards, and turned about its length; `right` / `left` = the points on the item (its own space) where the hands go; `idle` = small movement of the right hand; `elbow` = which way the right elbow points.
* Animation tracks for carried things: `strum` and `fret` (metres, right and left hand along the item), `carry` (metres) and `carryRot` (degrees) move the item itself.
* Stat `lightRadius` (multiplies): how far a hero lights up dark places; towers see monsters inside that circle at full range at night.
* `armourPierce` on items is a share: 0.05 = 5% of the armour ignored.

## Engineer, hammers and tower cards (v37)

- **Level-up cards** (`game.json` `levelUp.rows`): row 1 `hero` (`stats`), row 2 `towers` (`tower`), row 3 `monsters` (`mods`, `reward`). `w` = how common a card is (1 = normal).
  `tower.mult`: `damage, rate, range, hp, aoe, turnSpeed, upgradeCost, repairCost` (0.12 = +12%). `tower.add`: any `add` stat of the tower trees (`critChance, critDamage, resistAll, armourPierce, extraProjChance, execute, eliteDamage, regenCombat, reflect, bounty, critResist` ...). `tower.gain`: `{ "fire": 0.12 }` = 12% of each hit again as fire (a fire tower simply hits 12% harder).
  Cards of a kind add up; the sum multiplies everything else. They count for all towers of the player who took them, also those built later.
- **Default for the grid**: `roguelike: false` in `DEFAULT_SETTINGS` (`js/profile.js`). A player's own tick is remembered.
- **Skill type `overdrive`** (`skills/tower_overdrive.json`): `radius, duration, delay`, `overdrive: { damage, rate, turn, armour, resist, guard, chainMax }`. `guard` = seconds of armour and resistance; `chainMax` = the most seconds kills can add. Tree stats `skill_tower_overdrive_`: `power, duration, area, cooldown, mana, volt, gears, plate, ward, guard, crit, mend, chain, jolt`.
- **Skill type `wave`** (`skills/slam.json`): `range, width, widthEnd, ahead, delay, waveTime, stun, epicentre, faultTime, resoMax`. Tree stats `skill_slam_`: `damage, area, cooldown, mana, crit, critDamage, stun, ailment, echo, fork, epic, reso, fault`.
- **Skill type `quickfix`** (`skills/quick_fix.json`): `distance, duration, fuse, radius, damage, fixRadius, fix, juryTime`. Tree stats: `fix, distance, damage, area, reach, jury, cooldown, mana`.
- **`also`** on any damaging skill: a second damage type, e.g. `{ "type": "seismic", "share": 0.6 }`.
- **Hammers**: item `kind: "hammer"`. The seismic part comes from the stats `gainPhysicalSeismic` (share of physical damage dealt again as seismic) and `seismicDamage`.
- **A model made of another one**: `{ "id": "merc_bard_town", "base": "merc_bard", "hold": [{ "at": "gripR", "model": "item_mace", "pos": [0,0,0], "rot": [0,0,-70] }], "parts": [] }`. `at` = the name of a part; without it the thing hangs on the model itself.
- **Animations**: `hammer_blow`, `slam`, `overdrive`.

## Scenery, scenes and small animals (v38)

- **`props.json`**: `sets`: `{ "forest_trees": [["tree_pine", 5], ["tree_oak", 2, 0.9]] }` = model, how often, own size factor. `scenes`: `size` in tiles, `parts`: a part with `"tiles": [w, d]` stands in the way and `at` is its corner tile; without `tiles` it is only for the eye and `at` is its exact spot (in tiles from the scene's corner). `rot` in degrees (none: random).
- **A region's `props`** are worked through from top to bottom. Each rule has `model`, `set` or `scene` (a name or a list of names), and `density` (share of all tiles) or `count` (a number or `[least, most]`):
  - `"zone": "inside"`, `"outside"` (beyond the edge), `"foot"` (beside things that stand in the way), `"water"`, `"bank"` (dry tiles beside water).
  - `"blocks": true` takes a tile; `"cluster": [1, 3]` makes clumps. `"footprint": [2, 2]` takes whole tiles. Things of 2 x 2 tiles, and scenes, keep 2 clear tiles from the camp, its entrance and the gates.
  - `"blocks": false` is only for the eye; `"patch": [3, 7]` with `"spread": 2` (metres) sows it in patches. A tower built there clears it.
- **Models**: `"soft": true` on a part: grass (lit like the ground, no outline, no shadow). `"open": true` on a cylinder or cone: no end caps. `"live": true` on a model: it is drawn alive, not baked into the map (the mill: a part with `"anim": "mill"` turns).
- **`critters`** in a region: `{ "butterfly": 4, "bird": 3, "rabbit": 1, "dragonfly": 3, "firefly": 5, "bat": 2 }` = the most of each near the camera. `game.json` `critters`: `max` for all together, `every` = seconds between two arrivals of a kind. At night: `night.look.critters`.
- **`pets`** in the village: `model`, `kind` (`cat`, `dog`, `hen`, `duck`), `x`, `z`, `range` (metres from home).

## v39 additions

**Shape of a level** (region file). Without `shape` a level is a square as before.

| Field | Meaning |
|---|---|
| `shape` | `{ points, jag, lobes, stretch, size, turn, outside }`: corners of the outline (18), how far they jump in and out (0 to 0.3), `[[waves round the circle, how deep]]`, `[width, height]` (e.g. `[1, 0.6]` for a valley), times the usual ground, a fixed turn, `"outside": "void"` = an island in the abyss. Every battle draws its own outline from its seed |
| `border` | `{ set, step, off, along, none }`: what stands along the outline (a set of `data/props.json`: `edge_rocks`, `edge_forest`, `edge_mossy`, `edge_field`, `edge_dark`, `edge_palisade`), metres between, metres outside the line; `along` turns the pieces along the line (fences) |
| `defendPoints` | `[{ at: [x, z], name, model, face }]`: several points to defend; losing any one loses the level. `face` in degrees (0 = east, 90 = south). `defendShare`: times the usual health of each, `heroStart`: where heroes begin, `startGold`: times the usual gold |
| `river` | `{ width, wander, bridge: { x, tiles, model } }`: water across the map with one bridge (tiles). `stone_bridge` is made for width 7 and a way of 3 tiles |
| `tomb` | `{ at, items, gems, luck }`: a sealed tomb; it opens with the last portal, and every player gets the items and gems |
| `map.label` | `[x, y]`: where the name stands on the world map, from the node. `onward`: the road into the uncharted lands starts here |

Positions (`start`, `gates`, `at`) stay fractions of the field, -1 to 1. Gates are put on the outline in their direction from the middle.
The drawing under the world map is `js/worldmap.js`.

**Monster skills** (`data/monsters/*.json`): `"skills": [{ type, name, text, cooldown, first, windup, color, ... }]`. While preparing one (`windup` seconds) the monster stands still; a stun, a freeze or an arcane crit breaks it off. `damage` is times the monster's own blow.

| type | Fields |
|---|---|
| `volley` | `range, count, arc, speed, damage, damageType, model` |
| `rain` | `range, radius, hits, damage, damageType, model, prefer` (`hero`, `tower`, `cavern`) |
| `bomb` | `range, radius, damage, damageType, model, scale, speed` (a tower first) |
| `call` | `who` (one id or a list), `count, max` |
| `blink` | `tiles, when` (a tower this near, or below 60% health) |
| `hop` | `near, force` |
| `mend` | `radius, heal` (share of their health), `least` (how many must be hurt) |
| `ward` | `radius, less, time, least` |
| `jam` | `radius` (all towers in it) or `one: true` + `range`; `slow, time, damage` |
| `root` | `range, time, damage` |

`equip`: what a monster built on a hero model holds, e.g. `{ "mainHand": { "item": "war_bow", "model": "item_queen_bow" } }`.

**The stranger of the night**: `night.guestWeight` in `game.json` (1 = like an average monster of the level), `"guest": false` = none; `"nightGuest": false` in a region, `"noNight": true` in a monster file keep it out.

## v40 additions

* **Icons** are SVG files now: `art/icons/skills/<skill>.svg` (a full square) and `art/icons/set/<name>.svg` (loose symbols). Use them in any `"icon"` field by their path; emoji still work.
  Your own: any SVG, PNG, JPG or WebP; see `art/README.txt`. The build puts each picture into the bundle once (`"__pics"`), however many nodes use it.
  `python3 tools/gen_icons.py` draws the shipped ones again (files you replaced are left alone); with `--data` it also turns emoji in the data into pictures.
* **Spirals** (models of gates: `portal`, `gate_temple`, `gate_void`): `"swirl": [{ "pos": [x, y, z], "r": [half height, half width], "colors": [rim, middle, heart], "speed": 1 }]`. Drawn by a small shader (`FS_SWIRL` in `js/gl/renderer.js`), so the Model editor shows the ring without it. A gate model's `emitters` work now too.
* **Towers** and the portal: `python3 tools/gen_towers.py` wrote `tower_*.json`, `portal.json` and `portal_broken.json`; running it again replaces edits made by hand.

## v41 additions

* **Smooth terrain** (`js/terrain.js`): the tiles are still squares for walking and building; only the drawing is cut along smooth lines. Nothing to set: it works from a region's `shape`, `drop`, `pools`, `river` and `mountains`.
  `drop.rock` / `drop.rock2` colour the cliff, `mountains[].color` / `color2` / `snow` the mountains and cave walls (`height`, `depth`, `gap` as before; `step` is no longer used).
* **High Arc** (`data/towertree/rock_evo_higharc.json`): four effects per point, each can be changed: `range`, `damage`, `flight` (time in the air) and `deadZone` (metres).
* **Line of fire**: tiles blocked by scenery stop shots; water, a drop, towers and the camp do not. Hail, bombs and thrown stones come from above and need no clear line.

## v42 additions

* **Items and gems** (`items` in `game.json`; explained in its `_readme`): `maxPerGem`, `drop`, `rarities` (colour by gem levels), `purify`, `merchant`, and `boost`: for every stat an item can have of its own, the gem that raises it and by how much a level.
* **Modifiers** (`data/modifiers/*.json`): `gem` (its group), `effects: [{ stat, mode, perLevel }]` (one or more), `weight`, `minLevel` (from which item level it can be found; the wizard does not mind), `tags` (which items). `min` and `max` are gone.
* An item in a save: `{ uid, base, mods: [{ id, lv }], boost: { stat: lv } }`. Nothing is rolled any more, so changing a number here changes every item in the game.
* `mode`: `add` = on top of the hero's base number (for damage, speed, range ... the base is 1, so 0.05 = 5%); `mult` = joins the percentages of the hero tree. Move speed, health and armour in percent have to be `mult`.
* `convertPhysicalFire` and the like: conversions add up to 1 (all of it); one item alone may go over: 1.2 = all of it, and a fifth more.
* `armourPierceFlat`: armour points ignored (after the share of `armourPierce`).
* `hero.back` in `game.json`: `slow`, `time`, `min` for what is drawn from the back (v67: everything that goes into a hand); `backGrip` in an item file places it there, else `backPlace` in `js/gl/model.js` does.

## v43 additions

* **Blocking** (`js/block.js`; numbers in `game.json` > `hero.block`): `time`, `cooldown` (starts when the block ends), `perfect` (seconds in which nothing gets through), `slow`, `arc` / `maxArc` (degrees), `mana` (per blocked hit) and `less`: the share of a hit stopped by a `shield`, `dual` weapons, a `two`-handed weapon, `one` weapon.
* **Stats for the tree or for items** (`mode: "add"`): `canBlock`, `blockTime`, `blockArc`, `blockFlat`, `blockMana`, `blockStep` (less slowing), `blockPerfect`, `blockStun`, `counterStrike`, `counterArc`; `skill_counter_strike_damage` and `skill_counter_strike_area` as for every skill.
* **The Block branch**: `data/skilltree/block_*.json`, written by `python3 tools/gen_block.py` (running it again replaces edits made by hand). The wave itself: `data/skills/counter_strike.json` (`power` = times the basic attack, `range`, `arc`, `maxArc`, `waveTime`).
* **Guard poses**: `data/animations/guard_shield`, `guard_dual`, `guard_one`, `guard_two` (swords, hammers), `guard_staff` (staffs, bows), `guard_lute`. The pose at the middle of the animation is held.
* **Monster skill `whirl`**: `radius`, `time`, `turns`, `shots`, `speed`, `reach`, `size`, `damage` (times the monster's own), `away` (metres it flies off), `awayTime`, `model`, `color`.
* **`"recolor": { "#old": "#new" }`** in a model with a `"base"` changes the base's colours (see `npc_wizard.json`).

## v44 additions

* **Class bonuses**: `"bonus"` in `data/classes/<class>.json` (code: `js/perks.js`). `name`, `icon` and `text` are what the player reads; the rest does the work and can be mixed freely:
  `stats: [{ stat, mode, value }]` (any hero stat), `noPenalty: ["shield"]` (item kinds whose slower attacks or walking do not count), `overcast: 1` (extra share of the mana for a spell with its whole recharge still to go), `auras: 2`, `leastCrit: 0.2` (no hit has less chance to crit), `minions: 1` (more per cast and at most), `wrath: { name, damage, attackSpeed, time, color }`, `repairMana: 100` (mana for a tower from 0 to 100%).
* **The guard's shield and the wind of the counterstrike** are drawn by one small shader (`FS_VEIL` in `js/gl/renderer.js`; `drawGuards` and `drawWind` in `js/render.js`). The wind takes its tint from `color` in `data/skills/counter_strike.json`.

## v45 additions: languages

Every text of the game is in one file per language, in `data/lang/`:

| File | What it is |
|---|---|
| `data/lang/en.json` | every English text. Change one here, run `node tools/build.js`, and the English game changes |
| `data/lang/yue.json` | the same list in Cantonese |

Each file has three parts:

- `"ui"`: buttons, menus and messages, found by their English phrase: `"Repair all {0}": "全部維修 {0}"`. `{0}`, `{1}` are numbers and names the game puts in; they may stand in another order or be left out.
- `"data"`: names and descriptions, found by where they stand in `data/`: `"skills.fireball.name": "火球"` is the `name` in `data/skills/fireball.json`.
- `"notes"` (optional): patch notes by version.

**A new language** (say, Japanese): copy `en.json` to `ja.json`, change `code` to `"ja"`, `name` to `"日本語"`, `htmlLang` to `"ja"`, `order` to 3 (its place in the list) and keep `"cjk": true` for Chinese, Japanese or Korean fonts. Translate the right-hand sides. Build. It appears in the language list by itself; whatever is missing shows in English.

**Keeping them complete**: every build brings `en.json` up to date with the game and says how many texts each other language misses. `tools/lang_todo.txt` lists them, and also the texts whose English changed after they were translated. A name or description changed in `data/` or with the editors wins over the one in `en.json`; until you build again, players in other languages see the old translation.

**In code**: `$t('Buy for {0}', price)` shows a text; `$n('Head')` marks one that is looked up later with `$t`; `$x('Not enough mana')` is for messages made by the rules in `world.js` and `profile.js`: it stays English inside and `say()` shows it, so co-op players each read their own language. The editors are in English only.

## v46 additions

* **Walk**: `data/motion.json` `"walk"`: `narrow` (0 = the wide stance of the model, 1 = legs straight down; 0.6 now) and `sideways` (how far the feet step out when moving sideways; 0.5 now, 0.8 before) are for every hero and mercenary. `"gaits"` can still give a single model its own: `dancer` (Harlequin), `prowl` (Beastmaster). The Motion panel of the model editor shows it live.
* **Loading tips**: `"tips"` in `data/lang/en.json` and `data/lang/yue.json`, a plain list each. Add, change or remove lines, then build (and pack for the website). They need not match line by line.
* **Loading screen**: `tools/loader.js` (while the files arrive, 0-60 %) and `#boot` in `index.html` (while the game starts, 60-100 %). The steps are the `await step(...)` lines in `Game.boot()`, `js/main.js`.
* **Saved game files**: `js/savefile.js`. Zipped JSON, locked with AES-256-GCM; the key comes from the password (PBKDF2, 150,000 rounds). A forgotten password cannot be recovered, not even by you.

## v47 additions

* **High ground** (`js/heights.js`): a region's `"plateau"`: `height` (metres), `size` (share of half the map), `at` ([x, z] as a share of the half map), `points` / `jag` / `lobes` / `stretch` (the outline, as in `"shape"`), `slopes` (any of `"n"`, `"e"`, `"s"`, `"w"`), `slopeWide` and `slopeLong` (tiles), and colours: `top`, `top2`, `path` (the slopes), `rock`, `rock2`, `bands` (layers of the cliff, top to bottom). `data/regions/mesa.json` is the example. Cliffs are tiles nobody walks on; slopes are tiles where nothing is built. Keep the defended spot (`start`) well outside.
* **A gate inside the field**: `"gates": { "top": { "at": [0, 0] } }`. `"bossGate": "top"`: only bosses come out of it. `"bossStream": { "every": 5, "count": [2, 3] }`: while a boss lives, packs keep coming out of the other gates.
* **Props**: `"zone": "cliff"` (rubble at the foot of the cliffs) and `"zone": "slope"` with `"step"` (stones along both sides of the slopes).
* **Item bonuses**: `"mode": "less"`, `"value": 0.5` = 50% less, multiplied (two of them: a quarter is left). For `critChance` it counts for the whole chance of a hit, whatever it comes from.
* **Animations**: `"full": true` = played to its end at its own length; `"glide": true` = without the leaning pose of a dash (`spin_dance`).
* **Map sizes**: setting `minimapSize` (0 small, 1 big, 2 see-through), key `map` (M).

## v48 additions

* **Lowest difficulty**: a region's `"minDifficulty"`. The mission cannot be played below it, levels above it open one by one (reach wave 10), and the map's size grows from it (`base` is its size on that level). The campaign: 1, 8, 10, 11, 13, 16, 18, 19, 21, 24, 26, 31, 36. New areas: 4 to 8 higher than the one before (the four that are still "soon" have 42, 47, 53 and 59 for now).
* **Height rules**: `"height"` in `data/game.json`. `level`: how many metres up or down blows, novas and blasts reach (2). `straight` (0.04) and `high` (0.08): how much farther a shot carries for every metre its target lies lower, and how much less for every metre it lies higher; `high` is for what is thrown in an arc or rains down (a tower's `"lob"`, skills of the types `rain`, `cloud` and `hex`, a monster's `rain` and `bomb`). `least` / `most`: the limits (0.5 to 1.6 times the range).
* **Slopes** of a `"plateau"`: `slopeWide` is the narrowest width in tiles, `slopeLong` the usual length in tiles, `slopeWander` how much they wind (0 = straight and even, 1 = natural). Every run draws its own; a slope that comes out too narrow for a big boss is drawn again with less of a bend.
* **Class bonus** `"leastCrit": 0.2` (was `dualCrit`): no hit of this class has less chance to crit, whatever its weapons, the monster's resistance or the hero's items.
* **Ribbons**: a part with `"anim": "sway"` and `"hangLoose": true` swings freely all round, comes to rest straight down, and its end slides over the floor. `"hangSpring"`: below 1 = slower. A moving part must not sit inside a group that is turned (`"rot"`): it keeps only its own turn.

## v49 additions

* **Holy crosses**: items of `"kind": "cross"`. A skill's `"weapon"` list may ask for `"holy"` (any cross), `"cross"` or `"twoHandHoly"` (a heavy one). Heavy crosses go into the Back slot too; `"backGrip"` places them there (default in `js/gl/model.js`). Their slowness is a stat with `"mode": "less"`: it multiplies, so other attack speed cannot cancel it out.
* **`critGuard`** (stat): 0.5 = monsters land critical hits on this hero half as often. `monsterCrit.heroes: false` in `data/game.json` switches critical hits on heroes off, `heroMultiplier` is their strength, `heroAilments` what elemental ones leave behind.
* **Class bonus** `"immune": ["poison"]`: damage and ailments of these types do nothing to this class.
* **Sanctuary** (`data/skills/sanctuary.json`, type `sanctuary`): `pulse` seconds between two pulses (no skill changes it), `healShare` + `healFlat`, `mend` (share of a tower's health), `damage` (seismic) and `arcane` (as much again as arcane), `kb`, `drain` (mana a second), `flySpeed` (metres a second), `cooldown` (from the moment the cross is home).
* **Other new skill types**: `healnova` (Healing Light), `cleanse` (Purify), `whitefire` (White Fire). The rules are in `js/holy.js`, the pictures in `js/holyfx.js`.
* **Six skills**: `js/ring.js` is the ring of buttons, `SKILL_SLOTS` in `js/world.js` how many a hero may use. Keys `skill1`-`skill6` in the settings.
* **Models**: `tools/gen_nun.py` (the Nun), `tools/gen_crosses.py` (the crosses); the class, its skills, items and tree: `tools/gen_nun_class.py`.

## v50 additions

* **Sanctuary and mana**: `regenSlow` (0.6) in `data/skills/sanctuary.json` is how much slower mana comes back while the cross stands, `regenSlowLeast` (0.3) the least that Steady Breath (`data/skilltree/mv_sanct_breath.json`) can bring it down to.
* **Moving air** (`js/holyfx.js`): `breathe(x, z, r, color, dur)` sends wisps outwards, `whirl(x, z, r, color, dur)` winds air up round a spot, `gust(kind, x, z, {...})` is one layer of either. The wisps are kind 3 of the "veil" shader in `js/gl/renderer.js`.
* **Holding a heavy cross**: `"cross2"` in `data/motion.json` (`carry`: where it is held at rest and the two points for the hands, `grip2`: the left hand in a blow), `"grip"` in the item's file for the right hand.
* **Models**: a face may have `wing=True` in `tools/paint_faces.py` (a fine line at the nose, a soft wing outside).

## v51 additions

* **Sanctuary's timing** (`data/skills/sanctuary.json`): `cast` (1.05) is how long she stays put, `delay` (0.77) when the cross strikes the ground, `invuln` (0.9) how long nothing can hurt her. The strike in `data/animations/cross_plant.json` lies at .64 of its `duration` (1.2 s): 0.64 x 1.2 = 0.77. Change them together.
* **Catching the cross**: `data/animations/cross_catch.json` (into the hands) and `cross_shoulder.json` (onto the back). Track `root` is the lean: a positive third number leans back; keep it at 30 or less, above that the whole body turns with the hips.
* **The small crosses** round a Sanctuary: model `data/models/holy_ward.json` (`tools/gen_crosses.py`), drawn in `crossActors` of `js/holyfx.js`. Without the model none are shown.

## v52 additions

* **Blows of a heavy weapon**: an item may have `"blows"` (the three heavy crosses do; written by `BLOWS` in `tools/gen_nun_class.py`). Each basic attack picks one of them at random: `anim`, `time` (seconds; shorter when the attack recharges faster), `at` (0..1: when it lands, keep it in step with the animation), and optionally `arc`, `range`, `damage`, `kb` (the last three multiply), `kind` (`chop` or `sweep`: what it looks like when it lands).
* **How slow a heavy cross is**: `attackSpeed` with `"mode": "less"` in the item's `stats` (0.34, 0.36, 0.38).
* **The flying cross** (`data/skills/sanctuary.json`): it deals the damage of one ordinary blow with that cross. `flyWidth` (metres to each side), `flyKb` (push), `dazeTime` (stun of Blinding Return). Skills: `homecoming` (damage), `wake` (width), `daze` (chance to stun).

## v53 additions

* **The village** (`data/regions/village.json`) is written by `tools/gen_village.py`: outline, palisade, roads, houses, people, animals. Places are given as seen on the screen when you come home (u = metres to the right, v = metres up). Run it, then `node tools/build.js`. It says which things stand too close together.
* **An outline of your own**: `"shape": { "half": 34, "line": [[x, z], ...] }` in a region file: the corners in metres (`half`: half the width of the field). `"dirt": true` on a path: no flagstones.
* **Night in the village**: `"night"` in the region file, as for battles. A placed thing may have `"night": "other_model"`: what stands there after dark. `*_lit` and `*_dark` models are the houses with and without light (written by the same tool). `homeNight` in the save remembers how the last battle was.
* **Catching the cross**: `catchTime` (1.5) in `data/skills/sanctuary.json`: seconds in which she can do nothing else; the animations `cross_catch` and `cross_shoulder` are stretched to it. The burst of air is `catchBoom` in `js/holyfx.js`.
* **Notice of wave 10**: setting `portalNotice`.

## v54 additions

* **The shopkeeper** (`items.merchant` in `data/game.json`): he sells every item in `data/items`, plain; `"noShop": true` in an item's file keeps one out. Price: `base` + `perLevel` x (`minDropLevel` ^ `levelPower`), `perGem` more for each gem in it; `sellShare` is what he pays. `secret`: the item of the day: `wave` (which boss a mission must beat for a new day), `tiers` ([how often, times the best difficulty played]: more means more gems), `perGem` (its price for a gem), `vary` (how far the price may be off), `keepShare`, `keepMin` (the fee for keeping it), `keepMax` (how many at once).
* **The shared stash**: `stashPut`, `stashTake` in `js/profile.js`; 120 places (`STASH_SIZE`), kept in the browser beside the saves and written into exported save files.
* **New heroes** get what `items` in `data/classes/*.json` says, and nothing else.
* **The weapon on her back** during Sanctuary: `backArm` in `js/holy.js`, setting `backArm`. Anything that has an attack and may be carried on the back works.
* **The shape of the great crosses**: `CY` (height of the crossing), `arm` (half the span) and `w` (breadth) in `heavy()` of `tools/gen_crosses.py`. Reach and damage are in the items and skills.
* **How mercenaries' skills look**: `js/mercfx.js`; the rules report each use as the event `mercFx`. `SONGS`: colour and sparks of every song, `TRAILS`: what flying things leave behind, by model. The models (ice and venom arrows, hailstone, boulder, holy bolt) are written by `tools/gen_shots.py`; `"low"` in a model file draws it that much lower than it flies. A skill of type `rain` may have a `"model"` for what falls.

## v55 additions

* **The bag with squares** (`items.bag` in `data/game.json`): `columns` x `rows` is the size of the bag and of every stash tab, `stashTabs` how many tabs the stash has, `waiting` how many things may lie beside a full bag (what is found beyond that is sold). `sizes`: [columns, rows] by slot; `twoHanded` goes before `mainHand`. `"size": [2, 4]` in an item's own file goes before both. After a change every bag lays itself out again: things keep their place where they can.
* **Where it is**: `js/bag.js` is only the arithmetic (places, tidying, swapping), `js/profile.js` keeps bag and stash with it, `js/bagui.js` draws them and does the dragging. None of it runs during a battle. In a save an item has `x`, `y` (its top left square), `over` when it waits beside the bag, and `t` (the tab) in the stash.
* **Pictures**: `tall()` in `js/preview.js` draws an item once to fill its squares.

## v56 additions

* **Menu styles** (setting `theme`, `themes.css`): written by `python3 tools/gen_themes.py`, then `node tools/build.js`. `original` is `style.css` alone. In `style.css` a colour that a style may change reads `var(--name, today's colour)`; a style gives `--name` another value, so changing the original means changing the second part.
* **A new style**: another entry in `T` in `tools/gen_themes.py` (colours, tile, frame, line under the title, crest, letters), its name in `THEMES` in `js/ui.js`, and the Cantonese name in `data/lang/yue.json`. To make it the one new players see first: `theme` in `DEFAULT_SETTINGS` in `js/profile.js`.
* **Letters**: Pirata One (`tools/fonts`, SIL Open Font License) is packed into `themes.css`. It has Latin letters only; Chinese keeps its own.

## v57 additions

* **The camera** (`camera` in `data/game.json`): `minZoom` and `maxZoom` (half the height of the picture in metres: smaller is nearer), `minTilt` and `maxTilt` in degrees above the ground (35.26 is the classic view, where it rests). Setting `tilt`, keys `tiltLow`, `tiltHigh`.
* **Photo mode**: `js/photo.js`; its limits are `LIM` and `WIDE` (the picture's longer side in pixels) at the top. The scene draws from `scene.photo` instead of following the hero while it is open.
* **Gear during a battle**: `js/gear.js`. `fitHero` works out everything that hangs on what a hero wears and has learned; `regear` does it again on the way. In co-op a player's new gear goes to everybody (message `gear`). Key `bag`.
* **Pictures of a menu style**: `art/icons/<style>/set/` and `art/icons/<style>/skills/`, with the same names as in `art/icons/set` and `art/icons/skills`. One that is missing shows the original. Those of Cold Steel are drawn by `tools/gen_icons_steel.py` (with `tools/steel_kit.py`); your own files there are left alone.
* **Signs in texts** (the house, the coin, ...): under Cold Steel a small font, `tools/fonts/steel-emblems.woff2`, draws them; the list is `EMO` in `tools/gen_icons_steel.py`. After a change: that tool, then `python3 tools/gen_themes.py`, then `node tools/build.js`. (Needs the Python packages fonttools and brotli.)

## v72 additions

* **A field on the sea** (`data/regions/beach.json`): `shape.form` = corners of your own, clockwise from the right end of the shore to its left end (1 = half the field), `jag` how far they jump; `shape.coast { at, wander, waves }` = the wavy shoreline (needs `"sea": "north"`). `belt.lean` + `border.belts [{ to, set }]` + `"belt": [from, to]` on props of the zone `outside`: scenery in belts from the sea (-1) inland (1). `ground.inland`, `ground.inlandFrom`: sand turns into grass. Paths may use `"rel": true` (fractions of half the field) and the word `"camp"`.
* **Caravan**: model `horse_caravan`, watchtowers `citadel_watchtower` and `watchtower_ruin`: all made by `tools/gen_v72.py`.
* **Watchtowers** (`js/spires.js`): a region's `watchtowers { at, monster, ruin, share, rebuild, shot { range, every, speed, radius, damage, type } }`. `share`: of every wave, for each tower that is down. Bosses and enchanted monsters always come. Health, gold and xp: `data/monsters/citadel_watchtower.json`.
* **Music**: `battlefield_loop.mid` and `seaside_loop.mid`, written by `tools/gen_music_v72.py`.
* **Password of the test setting**: `js/testkey.js` holds only a fingerprint; how to set another one stands at its top. A save file never carries the setting to another device.

## v71 changes

* **Map size**: `fieldSize()` in `js/shape.js`. A region's `size.base` is its width in metres at its own `minDifficulty`; every level above that adds `difficulty.mapTiles` (game.json, 5) tiles of ground, or the region's own `size.tiles`. `size.max` still is the limit. `size.perDifficulty` is gone. The outline grows bit by bit; (Saltwind Shore too, since v72.)
* **Test setting "Unlock all"**: `minDifficulty(region, profile)` is 1 for every region. Bosses beaten below a region's own `minDifficulty` are not written to `cleared`, so tests open nothing.
* **Wheel of Judgement**: `fling.time` in `data/skills/sanctuary.json` = how long she is busy (instead of `catchTime`). `at` 0 and `spin` .7: the turn is the first .53 of `cross_fling` and `cross_fling_back` (played over `time` + .12 s); change them together.

## v70.1 changes

* **Gold after a battle**: a hero takes home only the gold above the starting gold of that battle (`run.gold0` in `js/world.js`: `startGold`, passives such as War Chest, and the region's own `startGold`). Never less than 0. `refund.keepGold` is the share of it.
* **Mercenaries** always cost `tavern.hireBase` (150). `hirePerLevel` is gone.

## v70 additions

* **Acts**: `acts` in `data/game.json` (`id`, `name`): one button each beside "World map". A region belongs to the act in its `"act"`; without one, to the first. The drawing behind the map is `js/worldmap.js`.
* **The rest of the Eastlands**: `desert`, `marsh`, `beach`, `crags`, `frostpeak`, `ruins`, `citadel` in `data/regions/`. `minDifficulty` 36, 41, 46, 52, 57, 62, 68; each opens when wave 10 of the one before is beaten. The models come from `tools/gen_act1.py`.
* **Great moves of bosses**: skill types `burrow`, `sweep`, `broadside`, `cage`, `avalanche`, `puppet`, `board`, and for ordinary monsters `pull`, `charge`, `stone`. All their numbers (time, radius, gaps, damage) stand in the monster's file under `skills`; the list of keys is at the top of `js/bosses.js`. `damage` is a multiple of the monster's own blow. `"rises": { "share", "after" }`: it gets up again once.
* **Traits** `frostborn`, `sodden`, `fiery` in `data/game.json`: how much of each damage type gets through (0.35 = 35%).
* **Walls and gates that move**: a region's `walls` (`from`, `to`, as parts of the half width) and `doors` (`at`, `group` 0 or 1, width). `doorTimes`: `hold` = seconds that one group stands open, `both` = seconds that all stand open in between. `wallModel`, `doorModel`, `gratingModel` change the look. Nothing can be built in a gateway. Code: `js/doors.js`.
* **Outlaw's Stone**: `data/items/stone_outlaws.json`, written by `tools/gen_mapstones.py`. `"bandits": 0.2` = 20% more monsters in every wave, taken from the bandits of `bandit_lair`. A stone with `"weight": 0` is never in the common pool. A region's `"stoneDrop": { "id", "chance" }` is what its boss drops instead.
* **Room for big monsters**: the ways are worked out once for ordinary and once for big monsters. `"pathing": { "tight": 4 }` in `data/game.json` (not there = 4) is how much a big one dislikes a narrow gap; a higher number sends it further round.
* **Saving to Drive by itself**: `js/autosave.js`. Never during a battle; right after one, and otherwise at most once a minute when something has changed. It never writes over a save from another device, nor over one with more heroes, without asking. Google's pass lasts an hour, and only a press can get a new one: then the small cloud button appears.

## v69 additions

* **Saves in Google Drive**: `cloud.google` in `data/game.json` is the Client ID from console.cloud.google.com (it is not secret; the client secret is not needed). Empty: no Drive buttons. Every address the game runs on must be listed there under "Authorized JavaScript origins". The code is `js/cloud.js`; the save is the same text as an exported file without a password, one file in the hidden folder Drive gives the game.
* **`privacy.html`**: the privacy policy that Google asks for. It goes into the website by itself; change it when the game starts to handle data in another way.

## v68 additions

* **Cracks in the ground**: `cracks` in `data/fx.json`. `color`, `edge` (the lighter side of a crack), `alpha`, `life` (seconds), `open` (seconds until the tips are reached), and `styles`: each time one is picked at random. A style has `arms` (how many), `length` (as a part of the reach), `width` (as a part of the reach), `step` (how long a straight piece is, metres), `kink` (how sharply it turns) and `forks` (0..1, how often it splits); two numbers mean "somewhere between". Add or change styles freely. The drawing is `js/cracks.js`: the shape is worked out once, all cracks together are one draw call.
* **Coming back in co-op**: `backSpot` in `js/world.js`: round the cavern, only on ground that the gates of the map lead to (towers in the way do not count).

## v67 additions

* **Gems for waves**: `enchanted.waveReward` in `data/game.json` now counts for every cleared wave, for every player. Each enchanted monster drops its own gem (`enchanted.gems`) besides.
* **The back**: `onTheBack` in `js/profile.js` allows everything whose `slot` is `mainHand` or `offHand`. A skill whose `weapon` list fits what hangs there draws it. `backPlace` (`SLUNG`) in `js/gl/model.js` places it; `"backGrip": { "pos", "rot" }` in an item file overrides that.
* **Mystic stones** are the former map stones. The files and the key `"mapStone"` keep their names, so old saves go on working.

## v66 additions

* **Metal that swings**: a part with `"anim": "sway"` can also have `"hangStiff": true` (it does not bend along its length), `"hangDamp"` (below 0.34 = it swings on for longer), `"hangIn"` (how far it may fall towards the body, in degrees; usually 7) and `"hangThigh"` (how thick the thighs are, in metres: they lift the part as she walks; only for what hangs from the body, not from a leg or an arm). See the plates `strip..Swing` in `merc_battlewitch.json`.
* **High heels**: `tools/heels.py` makes a foot and the shoe on it. `gen_nun.py`, `gen_summoner.py`, `gen_beastmaster2.py` and `gen_battlewitch.py` use it: `foot`, `upper` (the leather), `sole`, `heel`, `strap`, `line`, `patch`. Everything is placed by its section along the foot and its angle round it, so it always lies on the foot.
* **Hair**: `silk_hair` in `tools/anime_kit.py` makes the long smooth hair of the Nun, the Summoner and the Beastmaster.

## v65 additions

* **The mercenary's page** (`#mercs` in `index.html`): three tabs as on the hero's page. `js/mercui.js` has the overview and the gear; the skill tree stays in `js/ui.js` (`renderMercTree`). The bag on both gear pages is the same code (`js/bagui.js`, `wireInventory(inv, 'merc')`). A new kind of bonus for mercenaries needs a line in `mercSkillRows` or `renderMercInfo` to be listed.
* **Turning items**: `js/spin.js` (setting `spinItems`). Every element with `data-b="<item id>"` inside `.squares`, `.wait-row`, `.doll` or an `.inv-pic` turns once `ui.spin(root)` was called for the page. All of them are drawn in one pass on the canvas of the item pictures. Nothing to set for a new item: its size is measured the first time it is seen.
* **Settings, Performance**: the options that cost speed, in `TABS.speed` of `renderSettings`.

## v64 additions

* **Mystic stones**: items `data/items/stone_*.json` with `"mapStone"`, written by `tools/gen_mapstones.py` (names, numbers, texts, models). What they can do: `rest` (time between waves, times this), `heroHp` (more monster health for every hero in play), `boss` (extra bosses: one stone every 5th wave, two every 3rd, three every 2nd, four every wave), `shooters` (only monsters whose attack is a `projectile`), `shy` (monsters ignore heroes and mercenaries; a taunt still works), `gem` (chance of an extra random gem from every monster), `most` (how many can work at once; left out: no limit), `weight` (how often it drops, 1 if left out). The rules are in `js/mapstones.js`. Every boss of a wave drops one for each player. In co-op the host's stones are used, for everybody.
* **Extra bosses** are monsters with `boss` and `extra`: they come out of an area the player has cleared, drop a gem but no items, have a small health bar, and do not count as the wave's boss.
* **Trees of the prestige towers**: `tools/gen_prestige_trees.py` writes them. `data/towertree/<tower>_<n>.json`: what only this tower can learn; effects `p_<name>` and `m_<name>` raise its own numbers (`attack.p`), like its energy stone upgrades do. `data/towertree/pr_*.json` (`"tree": "prestige"`): written once, copied for every prestige tower that can use them (`needs`: `damage`, `power`, `range` or `rate`) by `js/prestigetree.js` when the game starts; the copies are called `<tower>-<name>`.
* **Price of a prestige tower**: both parents' prices as this player pays them, together, times `towers.prestige.price` in `data/game.json` (1). Every point in its own tree makes it dearer: `towers.prestige.creep` (`build` 0.02, `upgrade` 0.01), except nodes with `"thrift": true`. The `cost` in a prestige tower's own file is only shown in the editor.
* `World.armed(P, on, slot)`: a weapon that is out has a slot, `mainHand` or `quiver` (the back). Both can be out at once; `P.out` says which.
* `"awayIcon"` in a skill: the picture on its button while the weapon (or the cross) is out.

## v63 additions

* **Prestige towers**: `data/towers/*.json` with `"prestige": [parent, parent]`. Unlocked by gems spent in both parents' trees: `towers.prestige.gems` in `data/game.json` (50). `towers.prestige.share` (0.5) is how much of each parent's tree counts for it; the All towers tree counts in full.
* All 36 are written by `tools/gen_prestige.py` (names, prices, numbers, upgrades) and `tools/gen_prestige_models.py` (models). Change a number there and run `python3 tools/gen_prestige.py`, then `node tools/build.js`. Or change the files in `data/towers` directly (the Data editor does that): the tool replaces such changes when it runs again.
* `attack.way` is what the tower does (`FIRE` and `TICK` in `js/prestige.js`), `attack.p` its own numbers. Walls have them under `power` instead. `attack.type` tells how it aims: `projectile`, `lob`, `nova` (all round, does not aim), `field` (never shoots). `also`: more damage types in the same blow, `[{ "type", "share" }]`; `single`: extra shots do not count; `pick: "big"`: goes for the biggest monster.
* A special (energy stones) raises a number of its own with `p_<name>` (adds) or `m_<name>` (a share more) in `effects`, for example `"p_vines": 1`. The names it had before (`damageCap`, `aoe`, `extraProjChance`, `resistAll` ...) work too. `upgrades.power` (gold) makes a field stronger.
* `show`: the rows in its panel. `key` is a name from `p`, `unit` one of `s m % +% %/s x °`, `by`: `power` or `aoe` if that changes it.
* `"walkable": true` (Veil Wall): everyone walks through it, monster shots do not pass. `data/towers/ice_block.json`: the block of an Iceberg Thrower (hidden, like `earth_wall`).
* New kinds of ground: `gas`, `steam`, `acid`, `hail` (colours in `GROUNDS`, `js/prestigefx.js`). Pictures: `js/prestigefx.js`.

## v62 additions

* **Eight skills**, written by `tools/gen_spells.py` (skills, trees, movements, models); the rules are in `js/spells.js`, the pictures in `js/spellfx.js`. New skill types:
  * `stormseal` (`duration`, `beat`: seconds between two calls, `count`: bolts each time, `leap`: how far Forked Bolts jump), `firering` (`drain`: mana a second, `beat`, `heatTime`: seconds that count for Rising Heat and Backdraft), `meteor` (`delay`, `crater`: `time`, `dps` as a share of the blow), `infuse` (`share`, `burstRadius`, `burstShare`), `manashield` (`perMana`: damage one mana takes, `novaRadius`), `hurl` (`range`, `speed`, `width`, `landRadius`, `land` and `back`: the landing and the way home as shares of the throw, `pick`: how near you must come, `recall`: the branch and the points it takes to call the weapon back), `wildswing` (`wild`: least and most of the random element).
  * `storm_seal`, `fire_ring` and `hurl_weapon` start to recharge only when they are over: `World.skillOn(hero, skill)` says whether one is at work, `spellPress` what its button does then.
* `"also"` in a skill (a second damage type) may be a list. `"slow"` works for projectiles, too.
* **Which weapons can be thrown**: `weapon` in `data/skills/hurl_weapon.json`. While a weapon is away the hero is treated as with the Nun's planted cross (`armed` in `js/holy.js`).

## v61 additions

* `"gateBranch": 20` works in `data/skilltree` too: the node opens once 20 points are spent in the same branch (its own do not count). A refund that drops the branch below that takes the node along.
* **Wheel of Judgement** (`mv_sanct_fling`): numbers under `"fling"` in `data/skills/sanctuary.json`: `at` and `spin` (seconds: when the turn starts, how long it takes), `radius`, `damage` (times one blow with the cross), `seismic` (share on top), `perPoint`, `perMetre`, `most` (metres that count), `kb`. The movements are `cross_fling` and `cross_fling_back`; change them together with `at` and `spin` (see "v71 changes").
* The building panel as a grid: setting `buildGrid`; `buildGridHtml` in `js/ui.js`, the turning models from `Preview.grid()` in `js/preview.js` (v62), looks under `.bg-` in `style.css`. A new tower in `data/towers` shows up by itself.
* Cold Steel: `mark` in `tools/gen_themes.py` is the outline of the tower that is picked.

## v60 additions

* **A mercenary with a stance** (the BattleWitch): `data/mercenaries/battlewitch.json`. `"always"`: skills everyone of that type knows, next to `"randomSkills"` drawn from `"pool"`. `"weapons"` lists what the main hand may hold ("empty hands" is only shown). `"attack": { "anim": [..] }`: the movement of the basic attack with nothing in the main hand.
* A skill with `"guard": true` is the stance: `duration`, `reduce` (0.6 = blows 60% weaker, up to `maxReduce`), `heal` (health for each blow), `pace` (how fast she steps back), `safe` (how far, metres), `idle` (seconds without a fight until everything is ready), `burst` (the skill of its stronger form). Tree stats: `mskill_<key>_heal`, `_duration`, `_reduce`.
* Her spells are `data/skills/witch_*.json` (`"type": "witch"`, `"witch": "flame" | "ice" | "storm" | "spear" | "ribbon" | "burst"`). `charges`: uses before the stance; `useRange`: how near a monster must be; `busy`: seconds she stands still; `"opener": true`: always first, recharges by itself (`cooldown`). Tree stats: `skill_m_battlewitch_<key>_damage`, `_area`, `_count`, `_uses`, `_duration`, `_wound`.
* Written by `tools/gen_battlewitch_class.py` (numbers, tree, movements, `fx_*` shapes) and `tools/gen_battlewitch.py` (her model). Rules: `js/witch.js`; pictures: `js/witchfx.js`.
* The Monk's guard: `gaits.martial.main` and `.off` in `data/motion.json` (`arm`: out, inwards, forwards; `elbow`).
* `rebody(..., lift=)` in `tools/base_body.py`: thick clothes, what is sewn on them comes out with them.

## v59 additions

* **The heroes stand on the base bodies**: `tools/base_body.py` has both bodies as numbers (`T L A F` the man, `W LW AW FW` and `CUP` the woman) and `rebody()`, which moves a finished hero onto them with everything that lies on the skin. Each hero's generator calls it last. A change to a base body reaches the heroes when their generators run again (`python3 tools/gen_ranger.py` and so on, then `node tools/build.js`). The hired archer, bard and cleric still have the older bodies.
* **Shape `torso`**: an upper body in one piece of skin. `rings` as in a loft; `chestAt` [forward, height, to the side] and `chestSize` [depth, height, width] melt a chest into them; `rise` = how far its slope reaches up to the collar bones, `lean` = how much it leans back on the way; `detail`, `across` = pieces round and up. `bodySkin` of `base_female` is one: every change shows at once in the Model editor.
* **High heels**: `"rig": { "heels": true }` in a model. The numbers are in `data/motion.json` under `heels` (Model editor, tab Motion): `stand` and `walk` change the usual ones, a `gait` of the model goes over them, `feet` over everything (`heel`, `toeUp`, `pushOff`, `kick`).
* **Footsteps**: sounds `step_boots` and `step_heels` (`js/sfx.js`), played when a foot comes down; which one follows from `heels`. Setting `steps` turns them off.
* **Camera**: `resetView()` in `js/render.js`, button `cam-reset`, key `camReset` (H).

## v58 additions

* **The Monk**: class, attacks, skills and trees are written by `tools/gen_monk_class.py`, his model by `tools/gen_monk.py`, his movements by `tools/gen_monk_anims.py`. The rules are in `js/monk.js`, the pictures in `js/monkfx.js`. After a change: the tool, then `node tools/build.js`.
* **Empty hands**: `"weapon": ["unarmed"]` in a skill: nothing in the main hand and the off hand (what hangs on the back does not count). `"unarmed"` in a class's `bonus`: a list of stats it has only then.
* **Qi-Burst** (`data/skills/qi_burst.json`, type `qiburst`): `duration`, `cooldown`, `regen` and `haste` (1 = twice as fast), `longerCooldown` (how much of a longer burst goes into the recharge). Branch stats: `regen`, `haste`, `duration`, `cooldown`, `element`, `as`, `spellCrit`, `attackCrit`, `critDamage`.
* **Unarmed skills**: types `thunderfist` (`range`, `width`, `fist` and `fistBonus`: how near the fist itself strikes, and how much harder), `soulpalm` (`arc`, `sealTime`), `crescent` (`stun`, `knockback`), `taichi` (always a critical hit), `sway` (`window`: seconds, `reach`: how far he lunges). `delay` is when the blow lands, `cast` how long he is busy.
* **Animations**: `"free": true`: the legs go where their tracks say (kicks). **Stances**: a gait in `data/motion.json` may have `main` and `off`: how empty hands are held (`martial`).
* **Menu style**: `theme` in `DEFAULT_SETTINGS` (`js/profile.js`) is `steel` now; `original` is shown as Vibrant.
* **Base bodies**: `data/models/base_male.json`, `base_female.json` (written by `tools/gen_base.py`, which replaces changes made to them). `"editorOnly": true` keeps a model out of the game. v58.1: refitted to the concept picture; the hair is a part of its own (`hair`, and `hairLong` on the woman). v59: the woman's upper body is one part of shape `torso` (`bodySkin`). Her hips have a skin of their own (`hipSkin`), so that they stay under the briefs when the upper body leans. **hide** beside a part in the Model editor puts it out of sight while you work; the file stays as it is.
* **The shape of a head** (Model editor, part `headShape`): the sliders, or "Shape it row by row": `rings` = rows of height, front, back, middle, half width. Without it a head has the shape all heroes share (`HEAD` in `js/gl/geometry.js`; `tools/paint_faces.py` has a copy).
