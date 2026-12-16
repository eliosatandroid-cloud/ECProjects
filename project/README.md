# Tower Defense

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
* The **map grows** with difficulty. Difficulty *n + 1* opens after reaching wave 10 on difficulty *n*; the next region opens after wave 10 in the previous one (Settings → "Unlock all" for testing).
* **Waves** come on a timer after a short build break; "Call wave" starts the next one at once for bonus gold. Every wave has more and tougher monsters; every 10th wave brings a boss (slam attack with a red warning circle).
* Monsters drop **gold** (towers, gold upgrades), **energy stones** (tower specials) and **gems** (permanent trees). Drops fly to the hero when close, or by themselves after a few seconds.
* **Towers** (any free tile; monsters walk around them, and break them if walled in):
  * Rock Tower: heavy rocks, small impact area. Stones: Long Reach (raises the Range limit), Boulders, Quake (stun).
  * Arrow Tower: fast single shots. Stones: Volley (extra arrows), Splitting Arrows, Ricochet (bouncing).
  * Fire Tower: exploding fireballs that leave burning ground. Stones: Twin Flames, Blast Radius, Wildfire.
  * Ice Tower: ring of cold that slows. Stones: Deep Freeze, Frost Reach, Bitter Cold.
  * Gold upgrades (Damage, Range, Rate) can be bought forever, but each one only gets closer and closer to +100%.
* **Hero:** five classes from HeroBuilder (Warrior, Mage, Ranger, Harlequin, Bard) with their plain starting gear. The hero levels up during a run.
* **Stone Wall:** blocks paths. Monsters work out (about once a second) whether breaking a wall is quicker than walking round it; a walled-in cavern gets attacked at the wall on the shortest path. Ranged monsters shoot over walls when the cavern is in range (the wall in between takes the hits). Gold makes walls thicker; the wall tree adds resistances and damage reflection.
* **Repairs** cost gold (a share of what the tower cost, for the health missing): one tower from its panel, or all at once.
* **No level limits:** tree nodes and energy stone specials can be raised forever (costs keep rising). Chances over 100% keep working: 115% crit = always a crit plus 15% for a double crit; extra/split/bounce chances add more projectiles; stun/freeze last longer. Only slows stop at 85% and resistances at 90%.
* **New players** pick a name and starting class, then spend one free point in the hero tree and one in the tower tree before the first battle.
* **Permanent progress (gems):** the hero **skill tree** (stats, the two class skills, cavern health, drop rates) and the **tower trees** (all towers + one section per tower). Gems are kept even when a run ends early.
* **Evolution trees:** each tower has a second, wilder tree (Towers → pick a tower → ⚡ Evolution). It opens once **20 points** are spent
  in that tower's primary tree, is bought with gems, and every point also makes those towers look stronger (bigger, glowing in their
  colour, a ring at the foot, sparks). Rock: Titan Arm, Aftershock, Rockfall (shards), Quake, Colossus. Arrow: Gale Strings,
  Hunter's Mark (marked monsters take more damage from everything), Ballista Bolt (pierces the whole line), Arrow Storm, Eagle Eye.
  Fire: Inferno, Meltdown (melts armour), Pyre (burning monsters explode), Napalm, Second Sun. Ice: Glacier Heart, Shatter (more damage
  to frozen monsters), Permafrost (slowing field), Echoing Frost (second pulse), Absolute Zero. Stone Wall: Living Stone (heals under
  attack), Earthspikes (hurts monsters against it), Mirror Stone (reflects shots too), Fortress, Titan Wall.

## Everything is JSON

All content lives in `data/` (one file per thing). See **DATA_GUIDE.md**. After editing, run `node tools/build.js`
(or `start.bat`) to refresh `data/bundle.json`, the offline file and the service worker version. While editing, open
`http://localhost:8080/?dev` to load the single JSON files directly (just reload the page, no build needed).

## Files

```
index.html, style.css, manifest.webmanifest, sw.js (generated), icons/
js/main.js      boot, game loop, input → world; solo / co-op host / co-op joined device
js/world.js     the rules: map, waves, monsters, heroes, towers, drops (no content)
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
```
