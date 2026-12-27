// Heroes, Towers, Monsters (HTM): boots the game, runs the loop, connects input, simulation, scene and UI.
import { loadData } from './data.js';
import { buildList, itemName, loadProfile, renameItems, saveProfile, regionUnlocked, maxDifficulty, minDifficulty, ensureInventory, addItems, shopNight } from './profile.js';
import { nightOpen } from './night.js';
import { World } from './world.js';
import { Scene } from './render.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { PhotoMode } from './photo.js';
import { gearSig } from './gear.js';
import { Preview, ItemIcons } from './preview.js';
import { MAP, mapRegion } from './worldterrain.js';
import { ItemSpin } from './spin.js';
import { Minimap } from './minimap.js';
import { Gamepads } from './gamepad.js';
import { HostSession, ClientSession } from './coop.js';
import * as Sfx from './sfx.js';
import { AutoSave } from './autosave.js';
import { Pace } from './pace.js';
import * as Music from './music.js';
import { iconText, setIconStyle } from './icon.js';
import { $t, $x, useLang, andList, tips } from './lang.js';
import { growPrestigeTrees } from './prestigetree.js';
import { useStones } from './mapstones.js';

const $ = (id) => document.getElementById(id);
/** v46: the loading bar. Each step of boot() moves it, then lets the browser draw it before the next piece of work. */
const step = (x) => { $('boot-bar').style.transform = `scaleX(${Math.max(x, window.__boot || 0)})`; window.__boot = Math.max(x, window.__boot || 0); return new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); }, 0)); }); };

class Game {
  async boot() {
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
    await step(0.62); this.data = await loadData();
    if (this.data.warnings.length) console.warn('[data]', this.data.warnings.join('\n'));
    this.dataHash = hashData(this.data); // co-op: both devices must have the same game data
    useLang(this.data); // v45: names and descriptions in the player's language (after the hash: co-op players may use different languages)
    growPrestigeTrees(this.data); // v64
    if (!window.__tip) { const T = tips(); if (T.length) $('boot-tip').append(Object.assign(document.createElement('b'), { textContent: $t('Tip') }), T[Math.floor(Math.random() * T.length)]); } // (the website's loader shows it earlier)
    await step(0.7);
    this.mode = 'solo'; this.session = null;
    this.profile = loadProfile();
    if (this.profile.started) ensureInventory(this.data, this.profile);
    renameItems(this.data, this.profile);
    this.pace = new Pace(); this.scene = new Scene($('gl'), $('overlay'), (this.profile.settings.look || 'comic') === 'classic'); // (v77: the comic looks smooth their edges by themselves)
    await step(0.76); this.scene.setData(this.data);
    this.scene.zoom = (this.data.game.camera && this.data.game.camera.zoom) || 9.5;
    this.input = new Input($('gl'), $('stick'));
    this.pads = new Gamepads(this); // controllers (v12)
    this.input.onKey = (k, e) => this.key(k, e);
    this.input.onWheel = (f) => { if (this.state === 'play') this.scene.zoomBy(f); };
    this.input.onTilt = (d) => { if (this.state === 'play' && this.profile.settings.tilt !== false) this.scene.tiltBy(d * 1.9); }; // v57
    this.photo = new PhotoMode(this); this.bag = false; // bag: the inventory is open over a battle (v57)
    this.input.onPinch = (f) => { if (this.state === 'play') this.scene.zoomBy(f); };
    await step(0.8); this.preview = new Preview(this.data);
    this.itemIcons = new ItemIcons(this.data);
    this.itemSpin = new ItemSpin(this.itemIcons); // v65
    this.buildMode = null;
    await step(0.84); this.ui = new UI(this);
    this.minimap = new Minimap($('minimap'), this, $('minimap-tab'));
    this.state = 'menu';
    this.world = null;
    this.applySettings();
    await step(0.9); const firstRegion = Object.values(this.data.regions).sort((a, b) => (a.order || 0) - (b.order || 0))[0];
    this.previewRegion((this.profile.last.region && this.data.regions[this.profile.last.region]) ? this.profile.last.region : firstRegion.id, !!this.profile.last.night && nightOpen(this.data, this.profile, this.data.regions[this.profile.last.region]));
    await step(1);
    this.ui.show('title');
    this.ui.checkInviteLink();
    if (this.profile.refunded) { // v5 reset the skill trees once (new damage types and gems)
      const why = this.profile.refundedWhy || $t('The skill trees were rebuilt'), D = this.data, list = Object.entries(this.profile.refunded).map(([g, n]) => `${n} ${D.materials[g] ? D.materials[g].name : g}`).join(', ');
      setTimeout(() => this.ui.toast(why, $t('Your points were refunded: {0}. Spend them again in the trees.', list), 7), 600);
      this.profile.refunded = null; delete this.profile.refundedWhy; saveProfile(this.profile);
    }
    // full screen on the first tap or key press (browsers only allow it after one); Settings → "Full screen" turns it off
    const goFull = () => this.enterFullscreen();
    window.addEventListener('pointerup', goFull, true); window.addEventListener('keydown', goFull, true);
    window.addEventListener('resize', () => this.scene.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play' && this.mode === 'solo') this.pause(); });
    window.addEventListener('pagehide', () => saveProfile(this.profile));
    this.setupInstall(); this.autosave = new AutoSave(this); // v70
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  sfx(name) { Sfx.play(name); }

  enterFullscreen(force) {
    if (!force && (!this.profile.settings.fullscreen || this.fullTried)) return;
    this.fullTried = true; // once per page: leaving full screen yourself is respected
    const el = document.documentElement, standalone = window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
    if (standalone || document.fullscreenElement || document.webkitFullscreenElement) return;
    try {
      const r = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null;
      if (r && r.catch) r.catch(() => {});
    } catch (e) { /* not allowed here (iPhone Safari has no full screen for pages) */ }
  }

  applySettings() {
    const S = this.profile.settings;
    Sfx.setVolume(S.sound); Sfx.setEnabled(S.sound > 0);
    Music.setVolume(S.music); Music.setEnabled(S.music > 0);
    this.scene.setGfx({ shadows: S.shadows, renderScale: S.renderScale, particles: S.particles, damageNumbers: S.damageNumbers, showGrid: S.showGrid, northArrow: S.northArrow !== false, gateArrows: S.gateArrows !== false, critters: S.critters !== false, healthBars: S.healthBars !== false, skyShadows: S.skyShadows !== false, lamps: S.lamps !== false });
    this.scene.steps = S.steps !== false; // v59
    const got = this.scene.setLook(S.look || 'comic', S.effects === 'full', S.lines, S.brightness); // v21
    if (got !== (S.look || 'comic')) { S.look = got; if (this.ui) this.ui.toast($t('Comic graphics are not available'), $t('This device lacks a feature they need, so Classic is used.'), 4); }
    this.input.keymap = S.keys;
    document.documentElement.dataset.theme = S.theme || 'steel'; setIconStyle(S.theme); this.scene.signs = S.theme === 'steel' ? '"htm-emblems", ' : ''; // v56: themes.css; v57: and its pictures
    document.documentElement.style.setProperty('--hud-scale', S.hudScale || 1); // bigger or smaller battle buttons (v12)
    this.pace.poke(); this.quality = { scale: 1, slow: 0, fast: 0 }; // automatic quality: starts at the chosen settings
  }

  setupInstall() {
    const btn = $('install-btn');
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.installEvt = e; btn.classList.remove('hidden'); });
    btn.addEventListener('click', async () => { if (!this.installEvt) return; this.installEvt.prompt(); try { await this.installEvt.userChoice; } catch (e) { /* ignore */ } this.installEvt = null; btn.classList.add('hidden'); });
    window.addEventListener('appinstalled', () => btn.classList.add('hidden'));
  }

  /** The menus show the chosen region slowly turning in the background. */
  previewRegion(id, night = false) {
    if (this.state !== 'menu') return; if (this.scene.mapCam) { Music.play((this.data.regions[id] || {}).music || null); return; } // (v81: the world map is the picture)
    this.world = new World(this.data, this.profile, { regionId: id, difficulty: 1, classId: this.profile.classId, remote: true, night });
    this.scene.setWorld(this.world);
    this.scene.menu = true;
    this.scene.zoom = 13;
    const r = this.data.regions[id];
    Music.play(r.music || null);
  }

  /** v81: the world map: a terrain of its own, drawn behind the map screen (js/worldterrain.js). act: 1, 2... */
  openMap(act) {
    const D = this.data, sc = this.scene; if (sc.mapCam && sc.world && sc.world.region.worldMap === act) return; const acts = D.game.acts || [], of = (r) => Math.max(0, acts.findIndex((a) => a.id === r.act)) + 1;
    const L = Object.values(D.regions).filter((r) => r.map && !r.village && of(r) === act), spot = (r) => [r.map.x, r.map.y * 0.625], home = act === 1 && D.regions.village; const nodes = L.map(spot), roads = []; if (home && home.map) nodes.push(spot(home));
    for (const r of L) { const id = r.linkFrom || (r.unlock && r.unlock.region), from = id ? D.regions[id] : r.campaign === 1 ? home : null; if (from && from.map) roads.push([...spot(from), ...spot(r)]); }
    const w = new World({ ...D, regions: { ...D.regions, world_map: { ...mapRegion(D, act), nodes, roads } } }, this.profile, { regionId: 'world_map', difficulty: 1, classId: this.profile.classId, remote: true }); w.hero.x = w.hero.z = 9999; this.mapWorld = w; sc.mapCam = MAP.cam({ x: 0, y: 0, w: 60 }, { left: 0, top: 0, width: 600 }, 800, 400); sc.setWorld(w);
  }
  /** Back from the map: the village (or the picture behind the title) again. */
  closeMap(screen) {
    const sc = this.scene; if (!sc.mapCam) return; sc.mapCam = null; this.mapWorld = null;
    if (this.state !== 'menu') { if (this.world) { sc.setWorld(this.world); this.pace.poke(); } } else if (screen) this.previewRegion((this.profile.last || {}).region || Object.keys(this.data.regions)[0], this.ui.nightOn());
  }

  /* ------------------------------------------------------------ the village (v13) */

  /** Play: walk around the home village; the mission board, merchant, wizard and tavern are stations you walk up to. */
  enterVillage() {
    const step = this.ui.setupStep();
    if (step) { this.ui.goSetup(step); return; }
    if (!this.data.regions.village) { this.ui.show('regions'); return; }
    this.leaveCoop(false);
    this.mode = 'solo';
    this.beginRun({ players: [{ pid: 'p1', name: this.profile.name, classId: this.profile.classId, profile: this.profile }], regionId: 'village', difficulty: 1, me: 'p1', rogue: false, night: !!this.profile.homeNight }); // (v53: after a battle by night it is night at home, too)
  }
  /** The station the hero stands next to (or null). */
  nearStation() {
    const w = this.world; if (!w || !w.village || !w.hero) return null;
    let best = null, bd = 1e9;
    for (const s of w.stations) {
      // how far inside the trigger the hero is (the circle round the building, or the one at its door)
      let d = Math.hypot(s.x - w.hero.x, s.z - w.hero.z) - s.r;
      if (s.fr) d = Math.min(d, Math.hypot(s.fx - w.hero.x, s.fz - w.hero.z) - s.fr);
      if (d < 0 && d < bd) { bd = d; best = s; }
    }
    return best;
  }
  /** Open a station's screen over the village (the village waits underneath). */
  interact(st = this.nearStation()) {
    if (!st || this.state !== 'play') return;
    const screen = { board: 'regions', shop: 'shop', wizard: 'wizard', tavern: 'tavern', stash: 'stash' }[st.id];
    if (!screen) return;
    this.state = 'vmenu';
    this.input.reset(); this.input.enabled = false;
    this.ui.show(screen);
    this.sfx('click');
  }
  openVillageScreen(screen) {
    if (this.state !== 'play' || !this.world || !this.world.village) return;
    this.state = 'vmenu'; this.input.reset(); this.input.enabled = false;
    this.ui.show(screen);
  }
  /** v57: gear (or the trees) changed while a world stands ready: the hero there wears it at once. */
  syncGear() {
    const w = this.world, P = w && w.P; if (!P || !P.hero || w.over || this.state === 'menu' || !P.sig || P.sig === gearSig(this.data, P.profile, P.classId)) return;
    w.regear(P); this.scene.redress(P); this.ui.hudSkills(w); if (this.session && this.session.inGame) this.session.gear(P);
  }
  /** v57: the inventory during a battle (solo: the battle waits; co-op: it goes on). In the village: the hero's page. */
  openBag() {
    const w = this.world; if (this.bag || !w || w.over || (this.state !== 'play' && this.state !== 'paused') || this.ui.lvOpen || this.ui.popOpen) return;
    $('pause').classList.add('hidden'); this.ui.heroTab = 'inv'; this.ui.invSel = null; if (w.village) { this.state = 'play'; this.openVillageScreen('hero'); return; }
    this.ui.closePanel(); this.bag = true; this.state = 'paused'; this.input.reset(); document.body.classList.add('bag'); this.ui.show('hero'); this.sfx('click');
  }
  closeBag() {
    if (!this.bag) return; this.syncGear(); this.bag = false; document.body.classList.remove('bag'); this.ui.show(null); if (this.world && !this.world.over) { this.state = 'play'; this.input.enabled = true; } this.last = performance.now();
  }
  /** v57: js/photo.js. */
  openPhoto() {
    const w = this.world; if (!w || w.over || this.bag || (this.state !== 'play' && this.state !== 'paused')) return;
    this.ui.closePanel(); if (this.ui.lvOpen) this.ui.closeLevelUp(false); this.state = 'paused'; this.input.reset(); $('pause').classList.add('hidden'); this.photo.open();
  }

  backToVillage() {
    if (this.state !== 'vmenu') return; this.syncGear();
    this.ui.show(null);
    this.ui.hudStart(this.world);
    this.state = 'play'; this.input.enabled = true; this.last = performance.now();
  }

  /** picked: the mystic stones to use (their uids in the bag). */
  startRun(regionId, difficulty, extraEnch, rogue = true, night = false, picked = null) {
    const r = this.data.regions[regionId];
    if (!r || !regionUnlocked(this.data, this.profile, r)) return;
    const step = this.ui.setupStep();
    if (step) { this.ui.goSetup(step); return; }
    difficulty = Math.max(minDifficulty(r, this.profile), Math.min(difficulty, maxDifficulty(this.data, this.profile, r)));
    this.profile.last = { region: regionId, difficulty };
    saveProfile(this.profile);
    this.lastRun = { region: regionId, difficulty, extraEnch, rogue, night };
    const stones = useStones(this.data, this.profile, picked); // v64
    this.mode = 'solo';
    this.beginRun({ players: [{ pid: 'p1', name: this.profile.name, classId: this.profile.classId, profile: this.profile }], regionId, difficulty, me: 'p1', extraEnch: extraEnch || {}, rogue, night, stones });
  }

  /** Start a run: solo, or co-op (host or joined device). */
  beginRun(o) {
    const r = this.data.regions[o.regionId];
    this.lastRun = { region: o.regionId, difficulty: o.difficulty, extraEnch: o.extraEnch, rogue: o.rogue !== false, night: !!o.night };
    this.ui.closePortals(); this.ui.closeLevelUp(true); this.ui.lvKey = ''; this.ui.lvLater = false; $('lv-pill').classList.add('hidden');
    this.world = new World(this.data, o.players, { regionId: o.regionId, difficulty: o.difficulty, seed: o.seed, me: o.me, coop: !!o.coop, remote: !!o.remote, extraEnch: o.extraEnch || {}, rogue: o.rogue !== false, night: !!o.night, stones: o.stones || null });
    this.scene.setWorld(this.world);
    this.scene.menu = false;
    this.scene.zoom = (this.data.game.camera && this.data.game.camera.zoom) || 9.5;
    this.scene.r.yaw = this.scene.yawTarget = Math.PI / 4;
    this.scene.select = null; this.scene.hover = null; this.buildMode = null;
    this.ui.show(null);
    $('over').classList.add('hidden'); $('pause').classList.add('hidden');
    document.body.classList.add('playing');
    this.ui.hudStart(this.world);
    this.input.reset();
    this.input.enabled = true;
    this.state = 'play';
    Music.play(r.music || null);
    document.body.classList.toggle('village', !!r.village); this.ui.updateMercButtons();
    if (r.village) this.ui.toast(this.world.night ? $t('{0}: night', r.name) : r.name, $t('Walk to the 📜 mission board to pick a battle · 💰 shop · 🎒 stash · 🔮 wizard · 🍺 tavern'), 4);
    else this.ui.toast(this.world.night ? $t('{0}: night', r.name) : r.name, `${$t('Difficulty {0} · first wave in {1}s — build towers!{2}', o.difficulty, Math.ceil(this.world.waveState.timer), o.coop ? ` ${$t('· {0} players', o.players.length)}` : '')}`, 4);
    this.goFullscreen();
  }

  /* ------------------------------------------------------------ co-op */

  hostCoop() {
    this.leaveCoop(false);
    this.mode = 'host';
    this.session = new HostSession(this);
    this.session.onChange = () => this.ui.renderLobby();
    this.ui.show('lobby');
    this.session.openRoom();
  }

  joinCoop() {
    this.leaveCoop(false);
    this.mode = 'client';
    this.session = new ClientSession(this);
    this.session.onChange = () => this.ui.renderLobby();
  }

  /** Leave co-op (back to solo). toTitle: show the title screen. */
  leaveCoop(toTitle) {
    if (this.session) { try { this.session.close(); } catch (e) { console.warn(e); } }
    this.session = null;
    this.mode = 'solo';
    if (toTitle && this.state === 'menu') this.ui.show('title');
  }

  /** An order from a player (the host runs it): returns '' or why it could not be done. */
  runCommand(pid, c, a) {
    const w = this.world;
    if (!w || w.over) return '';
    const t = typeof a[0] === 'number' ? w.towers.get(a[0]) : null;
    switch (c) {
      case 'build': return w.build(String(a[0]), a[1] | 0, a[2] | 0, pid);
      case 'upgrade': return t ? w.upgrade(t, String(a[1]), pid) : $x('That tower is gone');
      case 'special': return t ? w.buySpecial(t, String(a[1]), pid) : $x('That tower is gone');
      case 'repair': return !t ? $x('That tower is gone') : a[1] === 'mana' ? (w.repairWithMana(t, pid) ? '' : $x('Not enough mana')) : w.repair(t, pid) ? '' : $x('Not enough gold');
      case 'repairAll': { const cost = w.repairAllCost(pid); if (!cost) return $x('Nothing to repair'); return w.repairAll(pid) ? '' : $x('Not enough gold to repair'); }
      case 'sell': return t ? (w.sell(t, pid) >= 0 ? '' : $x('Not your tower')) : $x('That tower is gone');
      case 'callEarly': w.callEarly(); return '';
      case 'cart': return w.orderCart(a[0] | 0, a[1] | 0); // v73
      case 'cartFire': return w.lightCart();
      default: return $x('Unknown order');
    }
  }

  /** The local player's order: done here (solo / host) or sent to the host. Returns '' (or the reason it failed here). */
  cmd(c, ...a) {
    if (this.mode === 'client') { if (this.session) this.session.command(c, a); return ''; }
    return this.runCommand(this.world.me, c, a);
  }

  goFullscreen() {
    if (!document.body.classList.contains('touch')) return;
    const el = document.documentElement;
    try {
      if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* ignore */ } }).catch(() => {});
    } catch (e) { /* not supported */ }
  }

  pause() {
    if (this.state !== 'play') return;
    this.state = 'paused';
    this.input.reset();
    const w = this.world;
    $('pause-info').textContent = (w.stones.length ? `🪨 ${this.ui.stoneNames(w.stones)} · ` : '') + $t('{0}{1} · difficulty {2} · wave {3}', w.region.name, w.night ? ` ${$t('at night')}` : '', w.difficulty, w.run.wave) + (this.mode !== 'solo' ? (' ' + $t('· co-op: the game goes on!')) : '');
    $('quit-btn').textContent = w.village ? $t('Leave the village (title screen)') : this.mode === 'host' ? $t('End the game for everyone (keep gems)') : this.mode === 'client' ? $t('Leave the game (keep gems)') : $t('End run (keep gems)');
    $('pause').classList.remove('hidden');
  }

  resume() {
    if (this.state !== 'paused') return;
    $('pause').classList.add('hidden');
    this.ui.show(null);
    this.state = 'play';
    this.last = performance.now();
  }

  quitRun() {
    if (!this.world || this.world.over) return;
    $('pause').classList.add('hidden');
    if (this.world.village) { this.toMenu(false, true); return; } // leaving the village: back to the title
    if (this.mode === 'client') {
      const w = this.world;
      w.over = { reason: 'quit', wave: w.wave, kills: w.kills, gems: { ...w.run.gems }, time: w.t, region: w.region.id, difficulty: w.difficulty, night: w.night, coop: true };
      if (this.session) this.session.leave();
    } else {
      this.world.endRun('quit');
      if (this.mode === 'host' && this.session) this.session.afterUpdate(0, []); // tell the others
    }
    this.finishRun();
  }

  finishRun() {
    const w = this.world, o = w.over, P = this.profile; if (this.bag) this.closeBag(); this.photo.close();
    this.state = 'over';
    this.input.enabled = false; this.input.reset();
    this.ui.closePanel();
    const wasNight = nightOpen(this.data, P, this.data.regions[o.region]);
    const before = Object.values(this.data.regions).map((r) => `${r.id}:${regionUnlocked(this.data, P, r)}:${maxDifficulty(this.data, P, r)}`).join();
    const mine = (o.per && o.per[w.me] && o.per[w.me].gems) || o.gems || {};
    o.gems = mine;
    for (const [g, v] of Object.entries(mine)) P.gems[g] = (P.gems[g] || 0) + v;
    // v12: the gold you did not spend comes home with you. v70.1: only what is above the gold you started with (with its passives); never less than nothing
    { const R = (w.P && w.P.run) || w.run || {}, left = Math.max(0, Math.floor(((R.gold || 0) - (R.gold0 || 0)) * ((this.data.game.refund || {}).keepGold ?? 1))); o.goldKept = left; o.gold0 = R.gold0 || 0; P.gold = (P.gold || 0) + left; }
    const found = (o.per && o.per[w.me] && o.per[w.me].items) || o.items || [];
    o.items = found; o.itemsGot = [];
    if (found.length) { const r = addItems(this.data, P, found, Math.max(1, Math.round((o.wave || 1) / 3 + (o.difficulty || 1) / 20 + 1)), o.difficulty || 1); o.itemsSold = r.sold.length; o.itemsGold = r.gold; o.itemsWait = r.got.filter((x) => x.over).length; o.itemsGot = r.got; } // v13; v42: with gems, by difficulty
    const key = `${o.region}${o.night ? '~night' : ''}:${o.difficulty}`; // v35: nights have their own records
    if (o.reason === 'cleared') (P.conquered || (P.conquered = {}))[key] = (P.conquered[key] || 0) + 1; // every portal destroyed
    const record = o.wave > (P.best[key] || 0);
    if (record) P.best[key] = o.wave;
    if ((o.bossWave || 0) > ((P.cleared || {})[key] || 0) && (o.difficulty || 1) >= minDifficulty(this.data.regions[o.region])) (P.cleared || (P.cleared = {}))[key] = o.bossWave; // v16: beaten boss waves open campaign areas (v71: not a test below the region's own lowest difficulty)
    if (o.region !== 'village') o.newSecret = shopNight(this.data, P, o); // v54: a day passes at home: the shopkeeper finds something new
    P.homeNight = !!o.night; P.totals.runs++; P.totals.kills += o.kills; P.totals.waves += o.wave; P.totals.bestWave = Math.max(P.totals.bestWave, o.wave);
    saveProfile(P); this.autosave.soon();
    let unlocked = '';
    { const R = this.data.regions[o.region]; if (R && !wasNight && nightOpen(this.data, P, R)) unlocked = $t('{0} can now be played at night!', R.name); }
    for (const r of Object.values(this.data.regions)) {
      const now = `${r.id}:${regionUnlocked(this.data, P, r)}:${maxDifficulty(this.data, P, r)}`;
      if (!before.includes(now)) unlocked = regionUnlocked(this.data, P, r) && !before.includes(`${r.id}:true`) ? $t('New region unlocked: {0}!', r.name) : $t('Difficulty {0} unlocked in {1}!{2}', maxDifficulty(this.data, P, r), r.name, wasNight || !unlocked ? '' : (' ' + $t('It can now be played at night, too.')));
    }
    setTimeout(() => this.ui.showOver(o, record && o.wave > 0, unlocked), o.reason === 'quit' ? 0 : 900);
  }

  toMenu(keepSession, toTitle) {
    if (!toTitle && !keepSession && this.mode === 'solo' && this.data.regions.village && this.world && !this.world.village) { $('over').classList.add('hidden'); document.body.classList.remove('playing'); this.enterVillage(); return; } // after a solo battle: home to the village (v13)
    document.body.classList.remove('village');
    this.ui.hudHide();
    document.body.classList.remove('playing');
    this.state = 'menu';
    if (keepSession && this.session && (this.mode === 'host' || (this.session.link && this.session.link.open))) { this.ui.show('lobby'); }
    else { this.leaveCoop(false); this.ui.show('title'); }
    this.previewRegion((this.mode === 'host' && this.ui.coopRegion) || this.profile.last.region || Object.keys(this.data.regions)[0], this.mode === 'host' ? this.ui.coopNightOn() : this.ui.nightOn());
  }

  rotate(d) { this.scene.rotate(d); }

  callEarly() {
    if (this.state !== 'play' && !(this.state === 'paused' && this.mode !== 'solo')) return;
    this.cmd('callEarly');
  }

  /** Take one column of the level-up grid. */
  pickLevel(c) {
    const w = this.world; if (!w || w.over) return;
    this.ui.lvPicked = this.ui.lvKey;
    if (this.mode === 'client') { if (this.session) this.session.pickLevel(c); w.lvMe = null; }
    else w.pickLevel(w.players.get(w.me), c);
    this.ui.closeLevelUp(true);
  }

  key(k, e) {
    if (this.photo.on) return this.photo.key(k);
    if (this.bag) { if (k === 'escape' || k === this.profile.settings.keys.bag) this.closeBag(); return true; }
    if (this.state === 'vmenu' && k === this.profile.settings.keys.bag && this.ui.screen === 'hero') { this.backToVillage(); return true; }
    if (this.state === 'play' && this.world && this.world.village && (k === 'f' || k === 'enter')) { this.interact(); return true; }
    if (this.state === 'play' && this.ui.popOpen && (k === 'escape' || k === 'enter' || k === ' ')) { this.ui.closePortals(); return true; }
    if (this.state === 'play' && this.ui.lvOpen) {
      if (k === '1' || k === '2' || k === '3') { this.pickLevel(+k - 1); return true; }
      if (k === 'escape') { this.ui.closeLevelUp(false); return true; }
    }
    if (this.state === 'play') {
      const K = this.profile.settings.keys;
      if (k === K.rotLeft) this.rotate(-1);
      else if (k === K.rotRight) this.rotate(1);
      else if (k === K.camReset) this.scene.resetView();
      else if (k === K.nextWave) this.callEarly();
      else if (k === K.build) this.toggleBuild();
      else if (k === K.repair) this.repairAll();
      else if (k === (K.map || 'm') || (k === 'tab' && !Object.values(K).includes('tab'))) { this.minimap.cycle(); return true; } // (v53: Tab as well)
      else if (k === K.bag) this.openBag();
      else if (k === K.photo) this.openPhoto();
      else if (k === 'escape' && this.ui.panelSel) this.ui.closePanel();
      else if (k === K.pause || k === 'escape') this.pause();
      else if (k === '+' || k === '=') this.scene.zoomBy(1 / 1.1);
      else if (k === '-') this.scene.zoomBy(1.1);
    } else if (this.state === 'paused' && (k === 'escape' || k === this.profile.settings.keys.pause)) {
      if (this.ui.screen === 'settings') return;
      this.resume();
    }
  }

  /** Slow or hot device: step the resolution, particles and shadows down by itself; step back up when there is room again (js/pace.js). */
  autoQuality(dt, cap) {
    const S = this.profile.settings, q = this.quality; if (!S.autoQuality || dt <= 0 || !this.pace.steer(q, dt, cap)) return;
    this.scene.setGfx({ renderScale: S.renderScale * q.scale, particles: Math.min(S.particles, 0.3 + 0.7 * q.scale), shadows: S.shadows && q.scale > 0.7 });
  }

  /* ------------------------------------------------------------ tiles */

  tileAt(x, y) {
    const w = this.world, g = this.scene.groundAt(x, y);
    const i = w.tileOf(g.x), j = w.tileOf(g.z);
    return w.inGrid(i, j) ? { i, j } : null;
  }

  /** v73: is this spot of the screen on the cart? (Its tiles, or its body above them.) */
  onCart(x, y, tile) { const w = this.world, c = w.cavern; if (tile && w.cellAt(tile.i, tile.j) === 2) return true; const [sx, sy] = this.scene.prj(c.x, 1.1, c.z), k = Math.abs(this.scene.prj(c.x + 2, 1.1, c.z)[0] - sx) + 10; return Math.abs(x - sx) < Math.max(26, k * 1.1) && Math.abs(y - sy) < Math.max(26, k); }

  selFor(i, j) {
    const w = this.world, id = w.towerAt[j * w.N + i];
    const t = id && w.towers.get(id);
    if (t) return { i, j, tower: true, towerId: t.id, mine: w.canModify(t), range: !t.def.attack ? 0 : t.def.attack.type === 'nova' ? t.S.radius : t.S.range, dead: t.S.minRange || 0 };
    return { i, j, ok: !w.canBuildAt(i, j) };
  }

  panelClosed(was) { if (this.scene) this.scene.select = null; if (was && was.build) this.buildMode = null; }

  /** The build button: opens the build panel (pick a tower, then tap tiles), or closes it. */
  toggleBuild() {
    if (this.state !== 'play') return;
    if (this.ui.panelSel && this.ui.panelSel.build) { this.ui.closePanel(); return; }
    const L = buildList(this.data, this.world.P.profile);
    this.buildMode = { type: L.some((t) => t.id === this.lastBuild) ? this.lastBuild : L[0].id };
    this.ui.openPanel({ build: true });
    this.scene.select = null;
  }

  repairAll() {
    if (this.state !== 'play') return;
    const w = this.world, c = w.repairAllCost();
    if (!c) { this.ui.toast($t('Nothing to repair'), '', 1); return; }
    if (this.mode === 'client') { this.cmd('repairAll'); this.ui.panelKey = ''; return; }
    const gold = w.run.gold;
    const err = this.cmd('repairAll');
    const spent = gold - w.run.gold;
    if (err) this.ui.toast(err, '', 1.2); else if (w.repairAllCost() > 0) this.ui.toast(spent ? $t('Repaired what {0} gold could', spent) : $t('Repaired what your mana could'), '', 1.2);
    this.ui.panelKey = '';
  }

  handleTaps() {
    const w = this.world;
    for (const t of this.input.takeTaps()) {
      if (t.button === 2) { this.ui.closePanel(); continue; }
      const tile = this.tileAt(t.x, t.y);
      if (w.cart && !w.cart.gone && this.onCart(t.x, t.y, tile)) { const open = this.ui.panelSel && this.ui.panelSel.cart; this.buildMode = null; if (open) this.ui.closePanel(); else this.ui.openPanel({ cart: true }); this.scene.select = null; continue; } // v73
      const s = tile && this.selFor(tile.i, tile.j);
      // build mode: a tap on a free tile places the chosen tower (the only way to build)
      if (this.buildMode && this.buildMode.type && tile && !s.tower) {
        let err;
        if (this.mode === 'client') { err = w.canBuildAt(tile.i, tile.j) || (!w.inBuildRange(w.P, tile.i, tile.j) ? $t('Too far away: build near your hero') : '') || (w.run.gold < w.buildCost(this.data.towers[this.buildMode.type]) ? $t('Not enough gold') : ''); if (!err) this.cmd('build', this.buildMode.type, tile.i, tile.j); }
        else err = this.cmd('build', this.buildMode.type, tile.i, tile.j);
        if (err) { this.ui.toast(err, '', 1); Sfx.play('warning', { vol: 0.4 }); } else this.lastBuild = this.buildMode.type;
        this.ui.panelKey = '';
        continue;
      }
      // otherwise a tap on a tower opens its panel; anywhere else closes it
      if (!s || !s.tower) { if (!this.buildMode) this.ui.closePanel(); continue; }
      const cur = this.ui.panelSel;
      if (cur && cur.towerId === s.towerId) { this.ui.closePanel(); continue; }
      this.buildMode = null;
      this.ui.openPanel({ i: tile.i, j: tile.j, towerId: s.towerId });
      this.scene.select = s;
    }
    // mouse hover: highlight the tile (with the tower's reach while building)
    const hp = this.input.hoverPos;
    if (hp && !document.body.classList.contains('touch')) {
      const tile = this.tileAt(hp.x, hp.y);
      let hv = tile ? this.selFor(tile.i, tile.j) : null;
      if (hv && this.buildMode && this.buildMode.type && !hv.tower) { const d = this.data.towers[this.buildMode.type]; const A = d.attack; hv = { ...hv, ghost: d.id, range: A ? A.range : 0 }; } if (hv && this.buildMode && this.buildMode.type === 'tesla_fence' && !hv.tower) hv.range = this.data.towers.tesla_fence.power.p.link;
      this.scene.hover = hv && (this.buildMode || hv.tower) ? hv : null;
    } else this.scene.hover = null;
    this.scene.building = !!this.buildMode;
    this.input.buildMode = !!this.buildMode;
    if (this.scene.select) { const s = this.ui.panelSel; if (s && s.towerId) this.scene.select = this.selFor(s.i, s.j); }
  }

  /* ------------------------------------------------------------ loop */

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const map = this.scene.mapCam && this.ui.screen === 'regions', cap = this.pace.limit(this.profile.settings, map ? now - (this.ui.mapMoved || 0) > 500 : this.state === 'menu'); if (!this.pace.due(now, this.last, cap)) return; const t0 = performance.now();
    let dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.pads) try { this.pads.poll(dt); } catch (err) { if (!this.padErr) { this.padErr = 1; console.warn("pad", err); } }
    const sc = this.scene;
    if (map) { this.ui.syncMap(); sc.frame(dt); return; } // v81
    if (this.state === 'menu') {
      sc.r.yaw += dt * 0.05; sc.yawTarget = sc.r.yaw;
      sc.frame(dt);
      return;
    }
    const coopPaused = this.state === 'paused' && this.mode !== 'solo'; // co-op never stops: the menu is just on top
    this.photo.update(dt);
    if (this.state !== 'play' && !coopPaused) { if (sc.photo || !this.pace.still(now, this.state)) { sc.realDt = dt; sc.frame(0); } return; }
    const w = this.world;
    this.pace.state = this.state; this.autoQuality(dt, cap);
    let inp = { mx: 0, mz: 0, dash: false, skill: [false, false, false, false], autoAttack: this.profile.settings.autoAttack };
    if (!coopPaused) {
      this.handleTaps(); { const q = this.input.keys, K = this.profile.settings.keys, d = (q.has(K.tiltHigh) ? 1 : 0) - (q.has(K.tiltLow) ? 1 : 0); if (d) sc.tiltBy(d * dt * 0.9); const m = sc.viewMoved(); if (m !== this.camOn) { this.camOn = m; $('cam-reset').classList.toggle('on', m); } } // v57, v59
      const mv = this.input.moveVector(), ax = sc.axes();
      // screen up = -y
      inp = { mx: ax.right[0] * mv.x - ax.up[0] * mv.y, mz: ax.right[1] * mv.x - ax.up[1] * mv.y, dash: this.input.dashQueued, skill: this.input.skillQueued.slice(), potion: this.input.potionQueued.slice(), aura: this.input.auraQueued, stance: this.input.stanceQueued, block: this.input.blocking(), autoAttack: this.profile.settings.autoAttack };
      this.input.dashQueued = false; const used = this.input.skillQueued.indexOf(true); if (used >= 0) this.ui.ring.show(used); this.input.skillQueued = [false, false, false, false, false, false]; this.input.potionQueued = [false, false]; this.input.auraQueued = false; this.input.stanceQueued = false;
    }
    let ev, gdt = dt;
    if (this.mode === 'client') {
      const S = this.session;
      if (S) { S.sendInput(inp, dt); S.advance(dt, inp); ev = S.takeEvents(); } else ev = [];
      w.events.length = 0; // the host's events come with its pictures
    } else {
      const ts = this.mode === 'solo' && this.ui.panelSel && !this.ui.panelSel.cart && this.profile.settings.slowInMenus ? (this.profile.settings.menuSpeed || 0.25) : 1;
      gdt = dt * ts;
      const steps = gdt > 0.034 ? 2 : 1;
      if (this.mode === 'solo' && this.ui.lvOpen && this.profile.settings.levelUpPause !== false) gdt = 0; // solo: the world waits while you choose (Settings: can be turned off)
      if (this.mode === 'solo' && this.ui.popOpen) gdt = 0; // v35: and while you read the word about the portals
      if (gdt > 0) for (let s = 0; s < steps; s++) { w.update(gdt / steps, s === 0 ? inp : { ...inp, dash: false, skill: [false, false, false, false], potion: [false, false], aura: false }); }
      ev = w.events; w.events = [];
      if (this.mode === 'host' && this.session) this.session.afterUpdate(dt, ev);
    }
    for (const e of ev) {
      if (e.k === 'hurt' && (e.pid || w.me) === w.me && this.pads && this.pads.connected) this.pads.rumble(0.45, 120);
      if (e.k === 'wave') { Sfx.play('wave'); this.ui.toast(e.boss ? $t('Wave {0} — BOSS!', e.wave) : $t('Wave {0}', e.wave), `${e.pattern}: ${e.gates.map((g) => g.toUpperCase()).join(' · ')}${e.extra ? ` · ${$t('and another boss from far away')}` : ''}`); }
      if (e.k === 'break' && e.boss) this.ui.toast($t('A boss is coming next wave'), $t('Get your towers ready'), 3);
      if (e.k === 'portalsOpen') setTimeout(() => { if (this.world === w && !w.over && !w.clearing) this.ui.showPortals(e.n, w); }, 900);
      if (e.k === 'mainFree') this.ui.toast($t('The main gate can be broken now'), $t('Attack it with your hero, then guide the cart inside: tap the cart.'), 4); // v73
      if (e.k === 'gateBroken') this.ui.toast(e.main ? (e.forced ? $t('The king throws the main gate open!') : $t('The main gate is broken!')) : $t('The gate stays open'), e.main ? $t('More portals wake up inside. Tap the cart and guide it to the treasure.') : '', e.main ? 4 : 2);
      if (e.k === 'bossBeaten' && w.cart) { w.bossWave = Math.max(w.bossWave || 0, e.wave || 0); if (!w.cart.gone) this.ui.toast($t('The seal of the king is broken'), $t('Bring the cart to the treasure chest and light the fuse.'), 4); }
      if (e.k === 'cartCalm') this.ui.toast($t('The last portal is gone'), $t('Now bring the cart to the treasure chest and light the fuse.'), 5);
      if (e.k === 'cartFuse') this.ui.toast($t('The fuse burns!'), $t('Get away from the cart!'), 3);
      if (e.k === 'cartLoot' && e.pid === w.me) setTimeout(() => this.ui.toast($t('The treasure of the citadel is yours!'), `${$t('{0} mystic stones', e.n)}${e.items.map((it) => ` · ${itemName(this.data, it)}`).join('')}`, 5), 1300); // (after "the level is cleared")
      if (e.k === 'cannonHint') this.ui.toast(e.shore ? $t('Load the ship cannons') : $t('Repair the cannons'), e.shore ? $t('Walk onto a marked jetty to load the cannon behind it. It bombards everything near the pier until it runs out of ammunition.') : $t('Stand beside a cannon for a while. Every cannon that works means 10% fewer monsters. They will attack it: five blows break it.'), 6); // v74
      if (e.k === 'spireDown') this.ui.toast($t('A watchtower falls!'), $t('Only {0}% of a wave comes until it is built again (in {1} seconds).', e.pct, e.time), 3); // v72
      if (e.k === 'spireUp') this.ui.toast($t('A watchtower stands again'), $t('It calls more monsters. Tear it down!'), 2.4);
      if (e.k === 'portalGem' && e.pid === w.me) { const m = this.data.materials[e.mat] || {}, nm = this.ui.gateName(w, 0); this.ui.toast($t('{0} destroyed: +1 {1}', nm, m.name || e.mat), e.left ? $t('{0} left. Leave one standing if you want to fight on.', e.left) : $t('That was the last one!'), 3); }
      if (e.k === 'nightGuest') { const m = this.data.monsters[e.type]; if (m) setTimeout(() => this.ui.toast($t('🌙 Something is out tonight: {0}', m.name), m.description || '', 4), 2600); } // v39
      if (e.k === 'tombOpen') { Sfx.play('wave'); this.ui.toast($t('The seal is broken: the tomb is open!'), $t('Walk up to it and take what lies inside (green mark on the minimap)'), 5); }
      if (e.k === 'cleared') this.ui.toast($t('The level is cleared!'), $t('The monsters are gone. Well fought!'), 3);
      if (e.k === 'bossBeaten' && this.world) { // v16: name the areas this opens (they open for good when the run ends)
        const R = this.world.region, opens = Object.values(this.data.regions).filter((r) => r.unlock && r.unlock.region === R.id && (r.unlock.wave || 10) <= e.wave && !r.soon && !regionUnlocked(this.data, this.profile, r));
        this.ui.toast($t('Wave {0} boss beaten!', e.wave), opens.length ? $t('New area{0} on the map: {1}. Keep going, or head home.', opens.length > 1 ? 's' : '', andList(opens.map((r) => r.name))) : $t('Well fought!'), 5);
      }
      if (e.k === 'leave') this.ui.toast($t('{0} left the game', e.name), $t('Their towers stay: anyone may now upgrade or sell them'), 3);
      if (e.k === 'cacheSpawn' && e.gem) { const m = this.data.materials[e.gem] || {}; this.cacheToastT = w.t; setTimeout(() => this.ui.toast($t('A shining cache holds a {0}!', m.name || $t('gem')), $t('Monsters are after it too: find the jewel on the minimap and get there first'), 3.2), 2600); }
      else if (e.k === 'cacheSpawn' && this.cacheToastT !== w.t) { this.cacheToastT = w.t; setTimeout(() => this.ui.toast($t('Treasure cache spotted'), $t('Find the ✦ on the minimap and grab it'), 2.4), 2600); }
      if (e.k === 'gemStolen') { const m = this.data.materials[e.mat] || {}; this.ui.toast($t('A monster grabbed the {0}!', m.name || $t('gem')), $t('It is running for a gate (gold dot on the minimap): catch it before it gets away!'), 3); }
      if (e.k === 'gemEscaped') { const m = this.data.materials[e.mat] || {}; this.ui.toast($t('The thief got away with the {0}', m.name || $t('gem')), $t('Faster next time!'), 2.4); }
      if (e.k === 'cacheOpen' && e.gem && e.pid === w.me) { const m = this.data.materials[e.gem] || {}; this.ui.toast($t('+1 {0} from the cache', m.name || $t('gem')), $t('Every player gets one'), 2.2); }
      if (e.k === 'spawn' && e.ench) {
        const D = this.data, T = (D.game.damageTypes || {})[e.ench] || {}, m = D.materials[T.gem], def = D.monsters[e.type];
        this.ui.toast($t('{0} {1}-enchanted {2}!', iconText(T.icon), T.name || e.ench, def ? def.name : $t('monster')), $t('It hits with {0} and resists it. Drops {1}.', (T.name || e.ench).toLowerCase(), m ? m.name : $t('a gem')), 3);
      }
      if (e.k === 'itemDrop' && e.unique && e.pid === w.me) { const it = this.data.items[e.item]; this.ui.toast($t('✨ Unique item: {0}!', it ? it.name : e.item), $t('It goes into your bag when the run ends'), 5); Sfx.play('levelup', { vol: 0.9 }); }
      else if (e.k === 'itemDrop' && e.pid === w.me) { const it = this.data.items[e.item]; this.ui.toast(`${$t('Item found: {0}', it ? `${iconText(it.icon)} ${it.name}` : e.item)}`, $t('It goes into your bag when the run ends'), 3); Sfx.play('levelup', { vol: 0.5 }); }
      if (e.k === 'waveGem' && e.pid === w.me) { const m = this.data.materials[e.mat]; this.ui.toast($t('Wave {0} cleared: +1 {1}', e.wave, m ? m.name : e.mat), $t('You found a precious gem from your enemies!'), 2.8); }
      if (e.k === 'lvPick' && e.pid === w.me) {
        const P = this.profile; P.levelUpPicks = P.levelUpPicks || {};
        for (const id of e.ids) P.levelUpPicks[id] = (P.levelUpPicks[id] || 0) + 1;
        saveProfile(P);
        this.ui.toast($t('Level-up bonuses taken'), e.ids.map((id) => { const o = w.levelCard(id); return o ? `${iconText(o.icon)} ${o.name}` : id; }).join(' · '), 2.4);
      }
      if (e.k === 'heroDie' && e.pid === w.me && w.coop) this.ui.toast($t('You have fallen'), $t('Back at the cavern in {0}s', Math.ceil(e.respawn || 10)), 3);
    }
    sc.handleEvents(ev);
    sc.realDt = dt; sc.frame(gdt);
    this.ui.hudUpdate(w, dt);
    if (w.village) this.ui.villagePrompt(this.nearStation());
    this.ui.levelUpdate(w);
    this.pace.meter(this.profile.settings.showFps, now, performance.now() - t0, (fps, ms) => $t('{0} FPS · {1} ms · {2} monsters · {3}% resolution', fps, ms, w.enemies.size, Math.round(100 * (sc.gfx.renderScale || 1))));
    if (w.over && (this.state === 'play' || this.state === 'paused')) { $('pause').classList.add('hidden'); this.photo.close(); if (this.bag) this.closeBag(); this.ui.show(null); this.finishRun(); }
  }
}

/** A short fingerprint of the game data (devices in one co-op game must have the same). */
function hashData(data) {
  // keys sorted: the same data gives the same text whatever order the files arrived in
  const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v));
  const s = stable([data.game, data.regions, data.monsters, data.towers, data.towertree, data.skilltree, data.classes, data.skills, data.items]);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

const game = new Game();
window.__game = game; // handy in the browser console
game.boot().catch((e) => { console.error(e); $('boot-msg').textContent = ($t('Could not start:') + ' ') + (e && e.message ? e.message : e); });

if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/[?&]dev\b/.test(location.search)) {
  const reg = () => navigator.serviceWorker.register('sw.js').catch((e) => console.warn('service worker:', e.message));
  if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg); // the packed web build writes the page after 'load' may have fired
}
