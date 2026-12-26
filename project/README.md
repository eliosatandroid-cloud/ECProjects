# Heroes, Towers, Monsters (HTM)

Isometric 3D survival tower defense, built on the HeroBuilder engine (same low-poly WebGL renderer, models, classes and animations).
It is an installable, offline web app (PWA) for phones, tablets and computers, played in landscape.

Pick a region, defend the cavern, and survive waves that get stronger forever. The run ends when the cavern **or** the hero falls.

## Play

* **Online / install:** open the Vercel address, then "Install app" (Chrome / Edge / Android) or Share → "Add to Home Screen" (iPhone/iPad). After the first visit it runs with no internet.
* **One offline file:** `dist/TowerDefense-offline.html` is the whole game in a single file. Copy it anywhere and open it in a browser. Progress is saved in that browser.
* **On your computer while editing:** double-click `start.bat` (Windows) or run `./start.sh` (needs Node.js 18+), then open http://localhost:8080.

## Co-op (2–4 players)

Title screen → **👥 Co-op**. There is no game server: the host's device runs the game and the others connect to it directly.

* **Host a game:** you get a 4-letter **room code**. Pick the region and difficulty (your unlocks), wait until everyone is ready, Start.
* **Join with a room code:** type the host's code. Room codes use the free PeerJS matchmaking service only to introduce the devices
  (needs internet); the game itself then runs device to device.
* **Direct connect** (no internet needed, same Wi-Fi; also a fallback when the room code does not work): the host presses
  *Make an invite* (one per player) and shows the QR code / text; the joining player scans it (Chrome on Android can scan in the game;
  any phone camera opens the game with the code filled in) or pastes it, gets a **reply code**, and the host scans or pastes that.
* **Rules:** every player has their **own gold, energy stones and gems** (loot drops for each player separately; you only see your own),
  builds and upgrades **their own towers** (with their own tower trees). Anyone can **repair** any tower. Each extra player brings
  more monsters (+65% per player), a little more monster health (+12%) and a stronger cavern (+25%); each player gets 60% of the gold
  per kill. A fallen hero comes back at the cavern after 10 s (+0.5 s per wave, at most 30 s); the run ends when the cavern falls or
  every hero is down at the same time. A player who leaves keeps the gems they found; their towers stay and anyone may look after them.
* The game does not pause in co-op (the pause menu is just on top). All of it is tunable in `data/game.json → coop`.

## Controls

| | Keyboard / mouse | Touch |
|---|---|---|
| Move | WASD or arrows (keys can be changed in Settings) | left thumb stick (touch the lower-left of the screen) |
| Attack | automatic (nearest enemy in reach) | automatic |
| Dash | Space | ≫ button |
| Class skills | 1, 2 | the two round buttons |
| Rotate the view 90° | Q / E, or the corner arrows | the corner arrows at the top |
| Zoom | mouse wheel, + / - | pinch |
| Build | B, or the 🔨 button on the right, then pick a tower and click tiles | 🔨 button on the right, then tap tiles |
| Upgrade / repair | click a tower; R repairs all | tap a tower; 🛠 repairs all |
| Next wave now (bonus gold) | N, or the button at the top | the button at the top |
| Pause | Esc / P | ❚❚ |

## How a run works

* The **region** decides the map look, where the cavern starts (centre, corner, back of a beach ...), its gates and the **spawn patterns** (one side, pincer, corner rush, high tide, rotating pass, raid ...). Before every wave the gates that will open glow and arrows point at them.
* **Big maps** (about 76–120 m across, 2× v3): room to run around and fight out in the field, not just at the cavern. The map grows a little with difficulty (about 5 tiles of ground a level) and by 10 m for every extra co-op player. Rocks and trees stand in **clumps that give cover**: monster shots and hero shots stop on them (tower shots fly over).
* **Minimap** (top right): the whole field turned like the camera, with towers, monsters (elites orange, bosses big red), heroes, the gates about to open and treasure caches (✦). Tap it to make it bigger. It can be turned off in Settings.
* **Treasure caches:** a chest or two turns up somewhere on the map at the start and in most wave breaks. Walk up to one to open it: gold and often energy stones (in co-op the loot is the opener's).
* The map grows a little with every difficulty. Difficulty *n + 1* opens after reaching wave 10 on difficulty *n*; the next region opens after wave 10 in the previous one (Settings → "Unlock all" for testing, with a password).
* **Waves** come on a timer after a short build break; "Call wave" starts the next one at once for bonus gold. Every wave has more and tougher monsters; every 10th wave brings a boss (slam attack with a red warning circle).
* Monsters drop **gold** (towers, gold upgrades) and **energy stones** (tower specials). Drops fly to the hero when close, or by themselves after a few seconds.
* **Gems** (the permanent trees) only come from **enchanted monsters**: glowing, bigger, tougher monsters of one element (fire, cold, poison,
  arcane, lightning, seismic or physical). Each drops the gem of its element (cold → Sapphire, fire → Ruby, poison → Emerald, arcane → Amethyst,
  lightning → Topaz, seismic → Onyx, physical → Diamond). They resist their own element, take double from its opposite (fire ↔ cold), hit harder
  and now and then charge an elemental burst (a crit that **disrupts** them breaks it off). The chance of one per wave is
  difficulty % + wave % (difficulty 40, wave 70 = 110%: one for sure and a 10% chance of a second). A wave with no enchanted monster gives
  every player one random gem once every monster of that wave is defeated. Which elements show up depends on the region.
* **Towers** (any free tile; monsters walk around them, and break them if walled in):
  * Arrow Tower (physical): fast single shots. Stones: Volley (extra arrows), Splitting Arrows, Ricochet (bouncing).
  * Seismic Tower (seismic, was the Rock Tower): slow, heavy boulders. Stones: Long Reach, Boulders, Aftershocks.
  * Fire Tower (fire): exploding fireballs that leave burning ground. Stones: Twin Flames, Blast Radius, Wildfire.
  * Venom Tower (poison, new): globs of venom that burst into toxic pools. Stones: Toxic Pools, Splash Vat, Virulence.
  * Arcane Tower (arcane, new): homing orbs that ignore armour. Stones: Focus Lens, Twin Orbs, Mana Burn.
  * Storm Tower (lightning, new): bolts that jump from monster to monster. Stones: Forked Bolts, Capacitor, Overcharge.
  * Ice Tower (cold): ring of cold that slows. Stones: Deep Freeze, Frost Reach, Bitter Cold.
  * Gold upgrades (Damage, Range, Rate) can be bought forever, but each one only gets closer and closer to +100%.
* **Hero:** five classes from HeroBuilder (Warrior, Mage, Ranger, Harlequin, Bard) with their plain starting gear. The hero levels up during a run.
* **Mana and attacks (v6):** there are no active skills. Each hero has one attack, given by its weapon (sword → Slash, sword + dagger →
  Twin Slash, bow → Arrow Shot, staff → Magic Bolt, lute → Echo Note), and **mana** (bar under the health bar; Mage and Bard have more).
  Every attack costs a little mana, set so that at level 1 the class's mana regeneration keeps up. With too little mana the hero still
  attacks, but at 40% damage with no crits ("No mana: weak attacks"). Every point in a damage node makes each attack cost +0.05 mana more,
  so the **Mana** branch (pool, regeneration, mana per hit and per kill, cheaper attacks) matters as the hero grows.
* **Attack branch:** each class's own branch upgrades its attack (attack speed, range / wider swings, crit chance, extra hits or extra shots,
  shockwave or piercing, cheaper attacks, Weapon Master) and has three **attack forms** to learn and switch between ("Use this attack"):
  Warrior: Cleave, Thunder Slash, Earthsplitter · Mage: Arcane Ball, Fire Bolt, Frost Shard · Ranger: Fire Arrow, Frost Arrow, Venom Arrow ·
  Harlequin: Double Strike, Venom Blades, Storm Blades · Bard: Thunder Chord, Frost Hymn, Venom Chord.
* **Active skills (v7):** Hero → Active skills. Ten skills, each a small tree of its own (learn it, Empower, Haste, a third node that
  fits the skill, Focus, Mastery): Spinning Strike (sword or dagger), Ground Slam (no weapon), Fireball (staff), Frost Nova (no weapon),
  Multishot and Arrow Rain (bow), Blade Flurry and Dive Strike (dagger), Song of Valor and Toxic Note (lute). Skills cost mana and only
  work with the weapon they need. The column on the left is your list: ▲ ▼ or hold-and-drag ☰ to reorder it (saved per hero); the top two
  learned skills you can use go on the skill buttons (keys 1-4 on a computer use the top four). Until you reorder it, the skill with the
  most points is on top.
* **Heroes (v7):** main menu → Heroes. Each hero is its own save (class, gems, trees, inventory, regions); a hero keeps its class, so for
  another class start a new hero. Settings are shared. Saves from v6 become the first hero.
* **Inventory (v7, first framework):** Hero → Inventory: equipment slots (main hand, off hand, back; head, body, hands, feet, ring and amulet
  are placeholders) and a 30-slot bag. Any hero can equip any weapon: the weapon decides the attack and which skills work. For now every
  hero owns its starting gear plus one of every weapon. Drops and rarities come with the item overhaul.
* **Build title and strength (v7):** under your name on the title screen: "<prefix> <gem> <class noun>" from the three gems you spent
  most in the hero trees (e.g. Ironfrost Ruby Sorcerer), your best DPS (attack, one target, level 1) and strength = DPS ÷ (health + regen).
* **Items (v8):** 69 items from HeroBuilder, turned into this game's stats: weapon variants (Short Bow: faster; Warbow: +35% damage, 15%
  slower; Greatsword, Flame Greatsword, Frost Claymore, Sabre, Mace, Morning Star, War Hammer, Thunder Maul, Wands, Crystal / Fire / Frost
  Staff, Mandolin, Guitars, Ember Blade, Venom Dagger ...), shields, tomes, quivers, rings and charms. Some turn part of the damage into
  another type (Ember Blade: 40% of physical becomes fire), some give life leech, armour piercing, extra shots or hits. Effects that this game
  does not have yet (block, knockback, resistances) were left out. Slots: main hand, off hand (one-handed melee weapons can go there too:
  dual wielding), quiver, two rings and three charms. Drag an item onto a slot to equip it (the slots it fits light up), or back into the bag
  to take it off; 🗑 Discard throws away an item that is not worn. **Bosses** can drop an item for each player: 30% + 1% per difficulty above 1
  + 1% per wave (`game.json` → `itemDrops`); items found go into the bag when the run ends.
* **Skill weapons (v8):** Spinning Strike and Dive Strike need any melee weapon, Blade Flurry a one-handed melee weapon, Ground Slam any
  two-handed weapon.
* **Hero tree (v6):** the first node of every branch is in a column on the left (Attack, Power, Speed, Mana, Survival, Fortune and one per
  damage type); tap one to open its branch. Every damage-type branch starts with **flat damage** (+1 of that type per point, raised by the %
  nodes after it). Speed branch: Fleet Foot, Battle Rhythm, Light Step (dodge), Long Stride (dash distance), Second Wind (dash recovery),
  Slipstream. All trees zoom with the − / + buttons, Ctrl + mouse wheel or two fingers. Updating from v5 refunds the hero tree once.
* **Building (v6):** towers can be built within 12 m of your hero (`game.json` → `towers.buildRange`), shown as a faint blue area while the
  build panel is open. On a phone a short tap anywhere in that area builds, also on the left (joystick) side; dragging there still moves.
* **Stone Wall:** blocks paths. Monsters work out (about once a second) whether breaking a wall is quicker than walking round it; a walled-in cavern gets attacked at the wall on the shortest path. Ranged monsters shoot over walls when the cavern is in range (the wall in between takes the hits). Gold makes walls thicker; the wall tree adds resistances and damage reflection.
* **Repairs** cost gold (a share of what the tower cost, for the health missing): one tower from its panel, or all at once.
* **Few level limits:** most tree nodes and energy stone specials can be raised forever (costs keep rising); nodes that would break the game past a point (stun/freeze length, armour pierce, build-cost cuts, sell refund) show a limit like 0/10. Chances over 100% keep working: 115% crit = always a crit plus 15% for a double crit; extra/split/bounce chances add more projectiles; stun/freeze last longer. Only slows stop at 85% and resistances at 90%.
* **New players** pick a name and starting class, then spend one free point in the hero tree and one in the tower tree before the first battle.
* **Seven damage types** (v5), each with its own critical-hit effect:
  * **Physical**: the basic type the others are added on to. Armoured and ethereal monsters resist it. Crit: **stun**.
  * **Arcane**: ignores armour and the rocky/armoured traits; ethereal monsters resist it. Crit: **disrupt** (no slams or bursts, and one being wound up is broken off).
  * **Poison**: damage over time that ignores armour. Tough and rocky monsters resist it a lot, chilled or frozen ones even more. Towers cannot be poisoned. Crit: **weaken** (the monster deals less damage).
  * **Fire**: weak against cold-enchanted, chilled and frozen monsters. Crit: **burn** (damage over time). A burn melts as many seconds of chill and freeze, and a burning monster resists cold (and the other way round: a cold crit on a burning monster cancels the burn second for second).
  * **Cold**: crit **chills** (slows); with tree points it can **freeze** instead. Chilled monsters resist fire and barely take poison; weak against burning or fire-enchanted monsters.
  * **Lightning**: rocky and ethereal monsters resist it. Crit: **shock** (takes more damage from everything for a while).
  * **Seismic**: big, slow hits, extra strong against armoured and rocky monsters. Crit: **quake**: strong knockback and stun, and the trembling monster sends out a small seismic nova that can chain through a packed crowd.
  * **How strong a crit effect is** depends on the crit's damage against the target's maximum health: nothing below 1%, full effect at 10% (burn up to 4 s, freeze up to 2 s, and so on). Bosses get half. Tree nodes raise **crit effect** (weaker crits count as stronger), **effect duration**, each type's **crit power**, freeze chance and nova chains.
  * Monster **traits** (armoured, rocky, ethereal, tough) and **status rules** (chilled, frozen, burning) are all in `data/game.json` and editable in the data editor.
* **Permanent progress (gems):** the hero **skill tree** (stats, the two class skills, cavern health, drop rates) and the **tower trees** (all towers + one section per tower). Gems are kept even when a run ends early.
* **v5 trees and gems:** every node costs the gem that matches what it does: a tower's offence costs the gem of its damage type (Arrow → Diamond,
  Seismic → Onyx, Fire → Ruby, Venom → Emerald, Arcane → Amethyst, Storm → Topaz, Ice → Sapphire); toughness costs Onyx, regeneration Emerald,
  speed Topaz, thrift Amethyst, cold effects Sapphire, and each resistance the gem of its type. Every attack tower's primary tree has a crit
  column (crit effect → its type's crit power → duration, freeze or nova chains), and every evolution tree can add **two other damage types**
  (e.g. Storm Tower: Plasma Arcs adds fire, Thunderclap adds seismic), each with its own resistances and crit effect, plus crit mastery nodes.
  The hero tree has a column per damage type (more damage of that type, its crit power, an "edge" that adds it to physical hits, and extras:
  crit effect and duration, Deep Freeze, Storm Weave, Aftershocks), and the class skill nodes cost the gem of the skill's damage type.
  **Updating from v4 refunds every point once** (a message says how many gems came back).
* **Tower trees (v4, 180 nodes):** every attack tower's primary tree has an offence side (damage, rate, range, its own specials, crit multiplier → crit chance → **execute** (+damage to monsters under 35% health) → **bounty** (+gold from its kills), **elite/boss damage**, **armour pierce**, a capstone, a build-cost root) and a defence column (health → physical resistance → fire + cold → poison + arcane → **crit resistance** → regeneration). Monsters can now land **critical hits on towers** (more often in later waves, and from elites and bosses); crit resistance makes them rarer and softer. The Stone Wall tree covers every resistance, crit resistance, regeneration, reflection and cheaper building/repairs. The **All towers** tab has smaller versions of all of it for every tower. A **+5** button learns several points at once. The tower panel shows the new numbers (crit chance and multiplier, resistances, crit resist, regen, elite/execute/bounty, armour ignored).
* **Evolution trees:** each tower has a second, wilder tree (Towers → pick a tower → ⚡ Evolution). It opens once **20 points** are spent
  in that tower's primary tree, is bought with gems, and every point also makes those towers look stronger (bigger, glowing in their
  colour, a ring at the foot, sparks). Rock: Titan Arm, Aftershock, Rockfall (shards), Quake, Colossus. Arrow: Gale Strings,
  Hunter's Mark (marked monsters take more damage from everything), Ballista Bolt (pierces the whole line), Arrow Storm, Eagle Eye.
  Fire: Inferno, Meltdown (melts armour), Pyre (burning monsters explode), Napalm, Second Sun. Ice: Glacier Heart, Shatter (more damage
  to frozen monsters), Permafrost (slowing field), Echoing Frost (second pulse), Absolute Zero. Stone Wall: Living Stone (heals under
  attack), Earthspikes (hurts monsters against it), Mirror Stone (reflects shots too), Fortress, Titan Wall. v4 adds seven more per tower
  (wild crits, all-resistance + crit resistance, elite slaying, execute + bounty, armour piercing, toughness and a capstone each).

## New in v38: A Living World

* Scenery: `tools/gen_props.py` writes the models (trees, groves, rocks, wrecks, plants, village things, animals). `data/props.json` holds *sets* (variants for one rule) and *scenes* (things that belong together). The rules for placing them are in `js/scenery.js`; which level uses what: `"props"` in `data/regions/*.json`.
* The village (`data/regions/village.json`) is 64 m wide. `"pets"`: its cats, dogs, hens and ducks. Thin things have `"blocks": false`, because anything that blocks takes a whole 2 m tile.
* Small animals: `js/critters.js`, `"critters"` in a region and in `game.json`. Looks only: not part of the rules, not sent to co-op partners.
* Drawing: `proto()` and `bake()` in `js/gl/model.js` leave out faces that never show at the game's fixed camera angle or are buried in another part, and sort what throws a shadow to the front. Grass (`"soft": true`) is lit like the ground, has no ink lines and no shadow.
* Size: `data/bundle.bin` (zipped) takes the place of `data/bundle.json`; the offline file unpacks itself; the website's editors read one file (`data/files.bin`); `tools/compact_models.js` writes big models with one part per line.

## New in v37: Hammer and Gears

* The Engineer: `data/classes/engineer.json`, his attacks, skills, trees and all hammers are written by `tools/gen_engineer_class.py`, his model by `tools/gen_engineer.py`. Rules: `js/engineer.js` (Tower Overdrive, Quick Fix, Slam, tower cards).
* Skill types: `overdrive` (towers around the hero), `wave` (a shockwave along a line), `quickfix` (dodge). `"also": { "type", "share" }` gives a skill a second damage type.
* Hammers (`kind: "hammer"`, one- or two-handed) attack with `hammer_blow`; `"like": "slash"` lets the Warrior's forms of Slash work with them. Maces count as hammers for skills. Models of the one-handed ones: `tools/gen_hammers.py`.
* Level-up grid (`game.json` `levelUp`): rows are now hero, towers, monsters; off by default. Tower cards: `"tower": { "mult", "add", "gain" }`.
* Mercenaries: `tools/gen_mercs.py`. A model can be another one holding things (`"base"`, `"hold"`), and figures with joints that stand in the village breathe and blink.
* Two-handed weapons go over the head properly (`reachFor` in `js/gl/rig.js`).

## New in v36: Arms and Torchlight

* New item models from the concept sheets: `tools/gen_items.py` writes the three shields, the lute, the four long staffs and the torch.
* `"carry"` (`data/motion.json`, `js/gl/rig.js`): two-handed things have their place in front of the body and both hands go to them (greatswords, hammers, instruments). An item can have its own `"carry"`.
* The torch (`data/items/torch.json`): stat `lightRadius`, modifier `radiant`, attack `torch_swing`. A `"lamp"` in a held item's model lights the ground; its `"emitters"` give sparks.
* Shields on the back are drawn for shield skills (`drawShield` in `js/render.js`; looks only, the rules are as before).
* The wizard's combining is gone (code, texts and `items.combine` in `game.json`), to make room for the gem system.

## New in v35: Nightfall

* Night (`js/night.js`): a region with a `"night"` block can also be played after dark once its wave 10 boss has been beaten. Rules and look: `data/game.json` `"night"`. Nights keep their own records (`woods~night:1` in the save).
* Portals (`js/portals.js`): once the wave 10 boss is beaten, a "heart" (`data/monsters/portal_heart.json`) appears in every gate. Heroes, minions and mercenaries can break it, towers cannot. Numbers: `data/game.json` `"portals"`.
* Ways of walking (`data/motion.json` `"gaits"`): the Beastmaster prowls.
* Attacks that follow each other: an animation with `"combo"` plays its list in turn (`claw_dual`: right, left, both).

## New in v34.1: Star of the Circus

* The Harlequin is rebuilt from her new concept sheet (`tools/gen_harlequin.py`), on the body and head the heroines share. She always stands en pointe; her shoes have no heel, only the rounded heel of the foot with its red patch.
* New shape `"sheet"` for thin cloth: skirts, ribbons, bow tails, patches (see DATA_GUIDE.md). In `tools/anime_kit.py`: `sheet()`, `wrap()` (cloth lying on the body), `bell()` and `ringlet()` (corkscrew curls).

## New in v34: Face to Face

* One head for all heroes: the shape `"head"` (`js/gl/geometry.js`) with a brow, nose, lips and chin.
* Painted faces: `art/faces/*.svg`, one picture per hero with two halves (eyes open, eyes closed). `tools/paint_faces.py` draws them; you can also edit them in any drawing program.
* `painted_head()` and `closer()` in `tools/anime_kit.py` put them on the generated heroes. The Model editor packs pictures into `data/bundle.bin` when it saves.

## New in v33: Light and Wind

* Light sources (`js/lights.js`): a region with `"dark"` in its file is lit by lamps. The light is one small picture seen from above, updated about 20 times a second; the shaders look it up once per dot, so the number of lamps hardly matters. Regions without `"dark"` are drawn as before. Setting: Display > Light sources.
* Hair, cloth, tassels and feathers (`js/gl/hang.js`): every part with `"anim": "sway"` hangs on a spring with gravity and air, and curves along its length on the graphics card. For looks only, so nothing about it is sent in co-op.
* `hang()` in `tools/anime_kit.py` hangs any named part of a generated hero. Numbers for both: see DATA_GUIDE.md.

## New in v32.1: Healthy Figures

* The five women have fuller chests and deeper torsos, measured against the concept pictures. `fuller()` in `tools/anime_kit.py` does it for all five and moves everything worn on the body along; the last but one line of each `tools/gen_*.py` sets how much (1 = the Warrior).

## New in v32: The Whole Company

* New anime models for the Warrior, Bard, Mage and Summoner, in the same files as before (`data/models/hero_*.json`).
* `tools/gen_warrior.py`, `gen_bard.py`, `gen_mage.py`, `gen_summoner.py` write them (running one again replaces edits made to its file); shared parts are in `tools/anime_kit.py`.
* Any part can fade into a second colour, and plates can be told to stay with the lower arm or leg. See DATA_GUIDE.md.

## New in v31: Silver and Rose

* New anime models for the Ranger and the Harlequin, in the same files as before: `data/models/hero_ranger.json`, `hero_harlequin.json`.
* `tools/gen_ranger.py`, `tools/gen_harlequin.py` write them (running one again replaces edits made to its file); shared parts are in `tools/anime_kit.py`.
* Loft shapes can have frills and diamond patterns; the Model editor has boxes for both. See DATA_GUIDE.md.

## New in v30: Body and Soul

* `js/gl/rig.js`: joints for every hero and mercenary (models with both hands as sockets). Built when a model is loaded: arms and legs are cut at elbow, knee and ankle, the upper body hangs from a waist. The model files did not change and need not.
* `data/motion.json`: how they stand, breathe and walk, and how each kind of weapon is held. Tune it in the Model editor (pose "Stand" or "Walk", tab Motion).
* Feet are placed on the ground and the knees follow (steps, lunges, crouches), so a motion only says where a leg points.
* Animations (`data/animations`): new tracks `elbowL`, `elbowR`, `kneeL`, `kneeR`, `grip`. All hero motions were reworked; `bow_high` is new (Arrow Rain). The Beastmaster's motions are no longer written by `tools/gen_beast_class.py`.
* Monsters are as before.

## New in v29: Beast Rage

* The Beastmaster is her own class: `data/classes/beastmaster.json`, tree nodes `atk_beastmaster_*`, `mv_rage*`, `act_*` with `"classes": ["beastmaster"]`. She no longer shares the warrior's files.
* `tools/gen_beast_class.py` writes her claws, skills, tree nodes and animations (running it again replaces edits to those files).
* Beast Rage (`data/skills/beast_rage.json`): her dodge. `world.js` `beastRage()` / `endRage()`; the numbers are in the skill file.
* Weapon kind `claw`: `iron_claws`, `tiger_claws`, `venom_talons`, `bloodfang_claws`. Stat `clawSkill`: damage of skills whose `"weapon"` lists `claw`.
* Skill kind `roar`: Beast Calling (damage for everyone near) and Primal Rage (less arcane damage, every hit smaller). Rending Roar is a claw attack with the roar pose.
* Wounded: `data/game.json` `"wounded"`. Stats `woundDuration`, `woundPower`, `woundDamage`; tree nodes `el_physical_wound`, `el_physical_prey`, `el_physical_rend`.
* Animations can move the head, lift the body and open the mouth. See DATA_GUIDE.md.
* Old saves: points a Beastmaster had in the warrior's attack and dodge trees move to her own, one for one, and she gets two Iron Claws (`profile.js` `ownBeast`).

## New in v28.1

* The Beastmaster's heels were rebuilt after the concept picture. The first Beastmaster model and its script were removed; `hero_beastmaster2` is the only one.

## New in v28: Beastmaster, Refined

* `hero_beastmaster2` rebuilt to the proportions of the concept picture (`tools/gen_beastmaster2.py`, `tools/anime_kit.py`).
* Model editor: pointing at (or typing in) a field shows what it changes: `editor/gizmo.js`. A picked part flashes once and then keeps its true colours; pointing at a name in the parts list lights that part up. Tab keeps its place while typing.

## New in v27: Anime Beastmaster

* Model `hero_beastmaster2`, written by `tools/gen_beastmaster2.py` (running it again replaces edits to that file).
* `tools/anime_kit.py`: the anime face, hair locks, tassels, flower knots and scarves, for other heroes too.
* New shapes `lock` and `patch`, `"facet": true`, and see-through parts (`"alpha"`) in merged models. See DATA_GUIDE.md.

## New in v26.1: Editor Fix

* The editor pages work by double-click: `tools/build.js` writes each editor as one plain script into `editor/built/` (browsers block modules on `file://`). From a server the live modules in `editor/` are used. After changing editor code, run the build.
* Model editor: tables for the rings / points of smooth shapes, click a part in the view to select it, move the view sideways, closer zoom, mirror copy of smooth shapes.
* `update-website.bat` / `.sh`: build and pack in one step (needs Node.js).

## New in v26: The Beastmaster

* Class `beastmaster` (`data/classes/beastmaster.json`): a copy of the warrior for testing. Its skills are the warrior's own files: `"classes": ["warrior", "beastmaster"]` on tree nodes, `"movement": ["warrior", "beastmaster"]` on the dodge skill. To give her skills of her own, add new files and take her id out of those lists.
* New smooth shapes for any model: `loft`, `ellipsoid`, `ribbon`, `tube`; anim `sway`; `"merge": true`. See DATA_GUIDE.md.
* Co-op: `js/netpack.js` (small binary movement packets), two lanes in `js/net.js`, `facts()` / `movement()` in `js/coop.js`. `NET_VERSION` changed: both players need v26.
* Gem Hunter: 5% per point.

## New in v25: Shields & Songs

* Animations `shield_swing`, `swing_wide` (`data/animations`); tracks can move `legL` / `legR` too. Skills: `"fxSweep"` (1: the slash runs from the hero's left to right, -1: right to left), `"fxDelay"` (s).
* Level-up chevrons: `CHEV` at the top of `js/render.js` (number, time, rise, width); shown with Basic and Full effects.
* Song notes: `"notes"` in `data/fx.json` (size, perMetre, max, rise, life); how many: `auras.*.rate`.

## New in v24: Blade & Spell

* Every skill file has a `"school"`: `"attack"` or `"spell"` (basic attacks and dodge skills too). `mastery()` in `js/dmg.js` gives what a mastery adds.
* **Attack Mastery** (`attack_mastery`): `attackPower`, `attackCrit`, `attackCritDamage`, `attackArea`, `attackCooldown`, `attackCost`, `attackAilment`. **Spell Mastery** (`spellcasting`): `spellDamage`,
  `spellCrit`, `spellCritDamage`, `spellArea`, `spellCooldown`, `spellCost`, `ailmentDuration`. Each reaches skills and the basic attack of its school (summons: damage).
* **Basic Attack** branch (id `attack`): the basic attack only: `attackDamage`, `attackSpeed`, `basicCrit`, `attackRange`, `pierce`, `splash`, `extraHits`, `extraProj`. For casters it shows as *Magic Bolt*, *Echo Note*, *Hex Bolt*.
* `manaOnHit` (Siphon): hits of attacks and attack skills only. Level-up cards can have a `"school"` too.
* Old saves: `splitMastery` in `js/profile.js` moves points once (profile.mastery = 24).
* Music: `canopy_loop.mid` (woods, western forest), `echoes_loop.mid` (cavern, den), written by `tools/gen_music_v24.py`.

## New in v23: Haven Grows

* **Skill buttons** (`recharge` in `js/ui.js`): icon opacity = part recharged, blue tide, seconds, golden flash when ready.
* **Who a passive helps**: the *Attack* branch: the attack only (`attackCrit`, `attackArea`, `attackDamage`, `manaOnHit` ...). *Spellcasting*: active and
  dodge skills only (`spellDamage`, `spellCrit`, `spellCritDamage`, `spellArea` ...). *Power*, *Fury* and the elements (`damage`, `critChance`, `critDamage`, `fireFlat` ...): both.
* **Spellcasting**: *Wide Spells* moved here (2% area per point); *Spell Precision* has no `maxPoints`.
* **Comic** is the default look (`look` in `js/profile.js`). Saves from before v23 that were on Classic change once.
* **Haven** (`data/regions/village.json`): `"wall": false` (no low wall), `"rows"` of fence models, `"paths"` (walkpaths with flagstones), new models `fence_*`, `town_*`, `house_brick*`, `npc_villager_*`.
* **Sky shadows** (`js/sky.js`, numbers in `data/game.json` "ambience"; a region can have its own, or `"ambience": false`).

## New in v22: The Smooth Update

Drawing only: `js/world.js`, `js/coop.js`, `js/net.js`, saves and all game data (apart from the version and patch notes) are as in v21.
Changed files: `js/render.js`, `js/smoke.js`, `js/gl/model.js`, `js/gl/renderer.js`, `js/gl/comic.js`.

* **Monster bodies**: each monster's model is flattened once (`flatten`, `updateFlat` in `js/gl/model.js`); parts that never turn are not worked out again.
* **Crowds**: with more than `CROWD` (60, top of `js/render.js`) monsters on screen, limbs are posed every second frame, turn and turn about.
  Bosses, wind-ups and special attacks are always posed in full. Set `CROWD` to `Infinity` to switch this off.
* **Comic look**: the painted patterns come from one small picture made when the look is switched on (`noiseTexture`), and the ground is drawn after what hides it.
* With *Classic* and up to 60 monsters on screen the picture is the same as v21, pixel for pixel.

## New in v21: The Comic Update

Everything here is optional (Settings, Display). With *Graphics: Classic* and *Effects: Basic* (the defaults) the picture is the same as v20, pixel for pixel.

* **Graphics**: *Classic*, *Comic*, *Comic light* (drawn at 70% size). Comic: ink outlines in a deep shade of each object's colour, stepped
  light, painted ground, smoke made of solid puffs that holes eat away, and scenery that opens up in front of actors.
  Needs WebGL depth textures and instancing; a device without them stays on Classic and says so.
* **Effects**: *Basic* or *Full*, with any look. All numbers are in `data/fx.json`.
* **Footstep dust**: coloured from the ground under the feet. `dust.perTile` (4) limits the puffs on one tile, `dust.max` (160) in all.
* **Comic outlines** and **Comic brightness**.
* The code is in its own files: `js/gl/comic.js` (look), `js/smoke.js` (smoke, cut-aways), `js/fx.js` (effects), `js/gl/program.js`.

## New in v20: Ailments & Camps

* **Crit ailment nodes** in every damaging active branch: *<Effect>* (e.g. Staggering Blows, Searing Flames, Withering Venom,
  Aftershock: the crit effect of the skill's damage type +10% stronger and longer per point) and *Overwhelm* (crits count 10%
  stronger per point when the effect is worked out). Poison skills add *Virulence* (+8% poison damage, 5% faster per point).
  Plague Cloud's ticks can crit (with the skill's crit chance). Frost Nova keeps its own chill and freeze nodes.
* **Tents fixed**: the roof panels were upside down (tent and campsite models).
* **Random big props**: region `props` entries may have `"footprint": [w, d]`. They are placed at random on whole tiles, turned at
  random; 2 × 2 (and bigger) keep 2 clear tiles from the defended spot, the gates and the entrance (`"clearance"` overrides it);
  1 × 2 may touch the defended spot but never the two rows in front of its entrance. The Dark Woods and the Western Forest have
  1–2 tents and 1–3 log piles this way instead of the fixed ones.

## New in v19: Bodies & Paths

* **Minion paths**: mercenaries and summons walk straight when nothing is in the way, otherwise along a tile path (A*) round the
  campsite, walls, towers and rocks. A minion walking round something no longer gives up on its target as "stuck".
* **Minion bodies**: mercenaries and summons push each other apart and never stand inside a hero. Effigies stand firm. Flying wisps
  still pass over walls (they are spirits) but not through each other.
* **Campsite props**: placed objects can have `"footprint": [w, d]` (tiles). They then sit exactly on those tiles, and the tent (2 × 2)
  and log pile (2 × 1) beside the campsite are drawn to fill them.
* **HUD**: the hero bar (level, health, mana, xp) is in the lower left.
* **Inventory**: a paper doll round the hero preview; the quiver slot is now the **Back** slot. The bag has a scroll bar of its own.
* **Shield on the back**: a shield in the Back slot gives half its stats and modifiers and lets shield skills be used with 50% longer
  recharge and half damage (`SHIELD_BACK` in `js/profile.js`). A shield in the off hand works in full, as before.
* **Skill tags and crit**: skills have `"tags"`; the tree shows them with the skill's crit and ailments. Every damaging active
  branch has crit chance and crit damage nodes; Frost Nova has chill, freeze chance, freeze duration, a second ring and Shatter;
  Ground Slam has a longer stun. Spellcasting has Spell Precision, Ruinous Spells and Lingering Magic.

## New in v18: Pictures & Stances

* **Healing Towers** heal mercenaries and summons in range. **Auras and songs** (yours and your mercenary's) now reach mercenaries
  and summons too: healing, attack and move speed, extra damage, armour, and the elemental damage of the songs.
* **Mercenary stance**: a battle button (key `G`, changeable in Settings) switches between *Follow* (with you, as before) and
  *Defend* (holds the ground just outside the cavern, on the side of the nearest monster). Works in co-op.
* **Skill tree pull tab**: the branch column of every tree has a tab that opens a grouped list of all branches; picking one opens it.
* **Picture icons**: any `"icon"` may be a picture file (`art/icons/x.svg`, `.png`, `.jpg`, `.webp`) instead of an emoji.
  **SVG is the better choice**: a few hundred bytes, sharp at every size and on every screen, transparent, and recolourable by editing.
  JPG has no transparency (a square box round every icon) and blurs when scaled; PNG is fine but larger and fixed in resolution.
* **Model textures**: a model part may have `"texture": "art/textures/x.svg"` (also `texScale` = repeats per metre, `texStrength` 0..1).
  The texture is projected from three sides (triplanar), so the low-poly shapes need no UV maps, and it is multiplied by the part's
  colour (draw textures in light greys). **SVG textures work**: they are drawn to a 256 × 256 canvas once and then used like any image.
* **Icons & textures editor** (`editor/svg-editor.html`): see Editors below. Starter textures are in `art/textures/`
  (bricks, planks, stone, scales) and a sample icon in `art/icons/`.
* `node tools/build.js` packs every picture used in the data into `data/bundle.bin`, so the offline file and the Vercel build need
  no extra files. Pictures that are not used anywhere are not packed.

## New in v17: The Village Update, part 2

- Mercenaries: `elements` (2 damage gifts rolled at hire; `data/merctree/m_el_*`), unlimited power nodes, crit nodes, fainting (`game.tavern.faintTime` 10 s, `faintGemsPerSecond` 100, Second Wind shortens it; `m.down`), prototype-style movement for ranged minions (`game.mercAI.keepAway`, `followDistance`).
- Ranged monsters back off / sidestep between shots when a hero or minion is their target.
- Tower costs: `buildCostFlat`, `buildCostPct`, `upgradeCostFlat`, `upgradeCostPct`, `upgradeCostCut` (max 90%); power nodes carry `"creep": true` cost effects.
- Difficulty: `game.difficulty.levels` 0 = no top; `resistPerLevel`, `resistCap`: random per-monster resistances (`e.dres`, `e.critRes`).
- World map zoom/pan; caches use `World.heroReach()`; the village palisade seals the tiles beside the gate.

## New in v16: The Village Update

- **Campaign and world map**: regions have `campaign` (mission number), `map: {x, y}` (percent of the world map), `unlock: {region, wave}` (opens when that wave's boss is beaten: `profile.cleared`), optional `linkFrom` (which node the road is drawn from) and `soon: true` (shown, not playable).
- **Map features** (`js/world.js` terrainFeatures, `js/render.js` buildGround): `defend: {model, name, short}` (what you guard), `rows` and `rel` placed props (palisades, field-relative positions), `pools` (WATER cells: no walking or building, shots fly over), `drop` (VOID cells: a sheer drop), `mountains` (rock sides with cave-mouth gaps), `gateModel` / `gateModels`, `wind`, `waveTuning: {budget, spawn, bossAlone, bossHp, bossDamage}`.
- **Mercenary skills and tree**: `data/mercenaries/*.json` have `basic`, `pool`, `randomSkills` and `skills` (cast skills name a `base` hero skill plus overrides; `song`, `bless`, `heal` kinds; `empower` = the capstone's stronger version). `data/merctree/*.json` holds the tree nodes. Cast skills run through `World.heroUse` with the mercenary as the caster (`mercProxy`).
- The tavern is used from its door (`stationFront` on placed stations).

## New in v15

- **Instanced rendering** (`js/gl/renderer.js`: `InstanceBatch`, `flushMain`, `flushShadow`; needs the WebGL 1 `ANGLE_instanced_arrays` extension, with automatic fallback to one draw per mesh). Opaque meshes in the solid pass and all shadows are queued per geometry and drawn with one call each. Transparent things (ghosts, effects) are still drawn one by one.
- Co-op guests resend their hero when they press Ready; the cavern bar is hidden in the village; dead code removed.

## New in v14

- **Gem rebalance**: Ruby = fire and fury (crits, the "more of it" node of every non-earth active skill, the new **Fury** branch). Diamond = physical and weapon skill. Vitality is Emerald.
- **Fury** passives (hero stats `furyBurning, bloodlust, furyDuration, critIgnite, furyLowHp, execute, burnKillHeal`).
- **Performance**: area damage uses the monster grid (`World.enemiesNear`), tower auras are cached (recomputed 4×/s or when towers change), extra-shot targeting keeps the K nearest without sorting, fewer per-frame allocations in the renderer.

## New in v13

- **Haven (the village)**: ▶ Play enters `data/regions/village.json` (`"village": true`), a walkable map with no waves. Walk up to a station and press F / Enter / tap the prompt / controller A: 📜 mission board (battle list), 💰 merchant, 🔮 wizard, 🍺 tavern, 🎒 chest (your gear). Solo battles return to the village; co-op still uses the lobby.
- **Items** are now instances with a rarity (Common / Magic / Rare / Epic) and random **modifiers** (`data/modifiers/`). Merchant (buy / sell / new stock), Wizard (combine two items of the same kind for gold).
- **Mercenaries** (`data/mercenaries/`): Archer, Bard, Cleric, hired at the tavern. They wear their own gear (pull-out tab in the Inventory) and revive 25 s after falling.
- **Armour**: 15 head / body / hands / feet pieces.

## New in v12

- **Summoner** class: voodoo doll in the off hand (grants Summon Skeleton), Hex Bolt with an empty main hand, Effigy dodge.
- **Minions**: summon skills (`type: "summon"`, a `minion` block) call minions that follow you, fight, and draw monsters; Legion / Endless Horde raise the cap (gated by summoning points spent). Poison spells: Venom Bolt, Plague Cloud, Hex of Rot.
- **Gold** above your starting amount goes home after a battle (title wallet). **Refunds** are per skill and cost gold (game.json `refund`).
- **Controller** support (js/gamepad.js), **settings tabs**, **north markers**, three skill buttons, aura button next to the attack icon, title suffix from your top tower tree.

## New in v11

- **Roguelike level ups** can be switched off on the mission screen (host decides in co-op): levels then only raise basic stats. Rewards don't change.
- The Towers screen shows your gems on the title row.

## New in v10

- **Dodge button = your class skill** (Active tab, first branch): Shield Charge (Warrior), Power of Earth (Mage), Escape (Ranger), Spinning Dance (Harlequin), Blast (Bard). Points that make it stronger also make it cost more mana. Without the gear it needs, or without the mana, the button does a plain sidestep.
- **Auras** (Active tab, last branches): pick one with "Use this aura" in its description. In battle the round aura button under the flasks (key V) turns it on and off. While on it reserves mana (the striped part of the mana bar) and drains mana each second; its points only ever raise both.
- **Shield Swing** and **Wide Swing** active skills; **Wide Volley** for Arrow Rain; flasks drink at any fill; gem thieves flee to a gate; each save remembers its map and difficulty.

## New in v9

- **Level ups** deal a 3x3 grid of run-only cards: row 1 body stats, row 2 technique and elements (fitting your weapon), row 3 a monster curse that pays out gold, experience or item drops. Take a whole column (click it, or keys 1-3). Solo waits while you choose; in co-op the game goes on (press "Later" and use the gold pill to come back). Cards you picked before come up more often (★).
- **Healing Tower** mends towers and heroes in range; its evolution (War Shrine) speeds up, strengthens, extends and sharpens the towers around it.
- **Flasks**: health (Z) and mana (X) buttons on the left. Each refills 1 point a second and drinks only when full; 5 s cooldown. The Potions branch of the hero tree improves them.
- **Spellcasting** branch, area masteries (Power), turret turning speed, tower trees in a column of branches, co-op scaling, extra enchanted monsters on the mission screen, gem caches that monsters try to rob.

## Editors

Open `http://localhost:8080/editor/` (after `start.sh` / `start.bat`) or `/editor/` on your deployed site:

* **Skill trees** (`editor/tree-editor.html`): the hero tree and every tower's primary and evolution tree. Drag nodes, Shift+click to link,
  double-click an empty cell to add; edit gem, cost curve (with the price of every point and the total), effects, limits, classes. Checks
  for loops, shared cells, unknown gems and stats.
* **Data** (`editor/data-editor.html`): towers, monsters, hero skills, classes, regions, gems, items, and a **Damage & rules** page for the damage
  types, traits, status rules, crit-effect strength and enchanted monsters. Shows a 3D preview and, for monsters, the damage taken per type.
* **Models** (`editor/model-editor.html`): the model editor, now running on the game's own renderer.
  v18: each part has *Texture*, *Repeats / m* and *Strength* fields, and *Use on every part of this model*.
* **Icons & textures** (`editor/svg-editor.html`, v18): draw small vector pictures: boxes, circles, stars and polygons, free shapes
  (click points, Enter to finish, drag the yellow points to reshape), lines and text or emoji; fill, two-colour blend, outline,
  see-through, turn; layers with show/hide and order; undo/redo; starters. *Icon* mode previews it at the game's sizes, *Texture* mode
  shows a 3 × 3 tiling so seams show. Save writes `art/icons/<name>.svg` or `art/textures/<name>.svg` into the game folder (Chrome / Edge),
  otherwise it downloads the file. Files made here re-open with all their layers; other SVGs open as one picture layer.

No data is packed into the editors: they read the live `data/` folder. In **Chrome or Edge** press *Open game folder…*: saving writes
into `data/` and also rewrites `data/index.json`, `data/bundle.bin` and `sw.js`'s version, so a reload of the game shows the change.
Opened from a server without a folder, they are read-only and Save downloads the files. The editors need to be opened through a server
(not by double-clicking the file). `node tools/build.js` is still needed for the single offline HTML file.

## Everything is JSON

All content lives in `data/` (one file per thing). See **DATA_GUIDE.md**. After editing, run `node tools/build.js`
(or `start.bat`) to refresh `data/bundle.bin`, the offline file and the service worker version. While editing, open
`http://localhost:8080/?dev` to load the single JSON files directly (just reload the page, no build needed).

## Files

```
index.html, style.css, manifest.webmanifest, sw.js (generated), icons/
js/main.js      boot, game loop, input → world; solo / co-op host / co-op joined device
js/world.js     the rules: map, waves, monsters, heroes, towers, drops, damage types and crit effects (no content)
js/dmg.js       the seven damage types and their stat names
js/legacy.js    v4 tree prices (for the one-time refund)
js/coop.js      co-op sessions: lobby, what the host sends ~15 times a second, smoothing on joined devices
js/net.js       connections: room codes (PeerJS) and direct connect (WebRTC codes / QR codes)
vendor/         peerjs.min.js (MIT), qrcode.js (MIT); the web build fetches them from npm on Vercel
js/render.js    3D scene and overlay
js/ui.js        menus, trees, HUD, tower panel
js/profile.js   saved progress and stat maths
js/data.js      loads data/ (bundle or single files), "extends", warnings
js/gl/          the HeroBuilder WebGL renderer (camera yaw added for the 90° rotation)
data/           all content (JSON)
tools/build.js  bundle + offline file + service worker     tools/serve.js  local server
tools/gen_trees.py, tools/gen_hero_tree.py   the generators the v5 trees were made with (optional)
editor/         skill tree, data and model editors (read and write data/)
```
