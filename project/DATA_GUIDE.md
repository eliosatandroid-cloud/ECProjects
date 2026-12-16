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
* `drops`: `energy_stone` / `gem`: `chance` per normal kill, `elite` chance, `boss` [min, max].
* `hero`: pick-up radius, magnet speed, `autoCollectAfter`, `xp {base, growth}`, `perLevel {damage, maxHp}`, `damageTaken`, `regenOutOfCombat`.
* `cavern`: `hp`, `regenOutOfCombat`. `towers`: `sellRefund`, `regen`, `repairCost`, `evolutionGate` (primary-tree points before a tower's evolution tree opens, 20).
* `coop`: `maxPlayers` (4), `budgetPerPlayer` (+monsters per extra player), `hpPerPlayer`, `cavernPerPlayer`, `goldShare` (each player's share of
  the gold per kill), `respawnTime`, `respawnPerWave`, `respawnMax`, `snapshotRate` (pictures per second the host sends).

## Regions (`data/regions/*.json`)

```json
{
  "id": "woods", "order": 1, "name": "Whispering Woods", "description": "...", "music": "woods_loop.mid",
  "size": { "base": 30, "perDifficulty": 3, "max": 56 },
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
  "gems": { "emerald": 4, "ruby": 2 },  // which gem drops here (weights)
  "props": [
    { "model": "tree_pine", "zone": "inside", "density": 0.05, "blocks": true, "scale": [0.8, 1.3] },  // blocks: takes a tile
    { "model": "tree_pine", "zone": "outside", "count": 160 }                                         // decoration beyond the wall
  ],
  "unlock": { "region": "woods", "wave": 10 },
  "ground": { "color": "...", "color2": "...", "edge": "...", "dirt": "..." }, "sky": "...", "light": { ... }
}
```
Blocking props never cut a gate off from the cavern (the map generator checks).

## Monsters (`data/monsters/*.json`)

`hp, speed, radius, scale, armour, knockbackResist, gold [min, max], xp, cost` (wave budget), `minWave`,
`focus`: `"cavern"` (ignores the hero unless touching), `"hero"` or `"mixed"` (chases the hero inside `aggro` metres),
`attack`: `{ "type": "melee" | "projectile", damage, range, cooldown, windup, arc, sound, color, anim, model, speed, damageType, explode }`.
Bosses: `"tier": "boss"` and an optional `slam` `{ radius, damage (× attack), cooldown, windup, color }`.

## Towers (`data/towers/*.json`)

```json
{
  "id": "rock", "name": "Rock Tower", "icon": "🪨", "model": "tower_rock", "cost": 60, "hp": 420,
  "attack": { "type": "lob" | "projectile" | "nova", "damage": 30, "rate": 0.6, "range": 6.5, "damageType": "physical",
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
goldFind, stoneFind, gemFind, xpGain, startGold, cavernHp, cavernRegen`.
Tower stats: `damage, rate, range, hp, aoe, critChance, critDamage, extraProjChance, splitChance, bounceChance, stunChance,
freezeChance, slow, groundDps, groundDuration, buildCost, upgradeCost, resistPhysical, resistFire, resistCold, resistPoison, resistArcane, resistAll, reflect`.

**Evolution trees:** a tower node with `"evolution": true` belongs to that tower's evolution tree (shown under ⚡ Evolution). It can only be
learned (and only counts) once the tower has `towers.evolutionGate` points in its primary tree; each point also makes the tower look stronger.
Extra stats for them (all `add`): `markChance`, `markAmp`, `markDuration` (Hunter's Mark: marked monsters take +amp damage from everything),
`pierceChance` (a bolt through the whole line, 150% damage), `shred` (armour melted per hit), `aftershock` (second impact, share of damage),
`shards` (shards per impact; over 1 = more), `combust` (monsters dying while burning explode for this share of their max health),
`shatter` (bonus damage to frozen monsters), `chillField` (seconds of slowing field per pulse), `echo` (chance of a second pulse),
`spikes` (wall: damage per second as a share of its max health to monsters against it), `regenCombat` (wall: share of max health
healed per second, even under attack), `reflectRanged` (wall: share of the reflection that also hits shooters).
`mode`: `"add"` or `"mult"`; final = (base + adds) × (1 + mults).

## Classes, skills, items

Classes: `model, basic` (auto attack skill), `skills` [first, second], `items` {slot: item id}, `stats`.
Skills: `type` `melee` (range, arc, pulses, slow, freeze, stun) · `projectile` (amount, spread, speed, pierce, explode, ground, model)
· `rain` · `dash_strike` · `buff` (`buff: { attackSpeed, towerRate }`) · `dash`.
Items are plain: `slot, model, grip, stats` (same stat list as the hero tree). No item drops yet.
