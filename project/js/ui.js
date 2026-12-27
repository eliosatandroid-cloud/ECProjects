// Menus (title, regions, hero, towers, settings), the in-game HUD and the build / tower panel.
import { SkillRing } from './ring.js';
import { MAP } from './worldterrain.js';
import { fieldSize, outline } from './shape.js';
import { assignSkill, learnedActives, rollMercSkills, rollMercElements, ensureMerc, mercNodes, mercBranchPoints, mercCanLearn, mercLearn, mercTreeSpent, mercSkillList, rarityOf, rollItem, bagAdd, buyPrice, sellPrice, mercWears, mercEquip, plainStock, uniqueStock, shopToday, keepPrice, keepSecret, buySecret, bagUse, bagNow } from './profile.js';
import { gemKinds, statGem, boostStep, isDrawback, boostable, itemLevels, itemShare, spentGems, mercGems, modPool, modsOf, modEffects, infuseNew, infuseMod, infuseStat, purifyCost, purify, critOf } from './profile.js'; // v42
import { nightOpen } from './night.js';
import { isTestKey, testKey } from './testkey.js';
import { weaponTags, onTheBack, WEAPON_TAGS, canLearn, learn, nodeCost, refundPlan, doRefund, grantedSkills, summonPoints, heroStats, heroAttack, attackForms, weaponAttack, ensureInventory, heroEquip, equipItem, unequipItem, discardItem, slotsFor, EQUIP_SLOTS, weaponNeed, activeOrder, heroActives, buildTitle, heroPower, saveList, heroSaves, newSave, useSave, deleteSave, peekSave, regionUnlocked, maxDifficulty, minDifficulty, saveProfile, newProfile, DEFAULT_SETTINGS, maxOf, factor, KEY_ACTIONS, primaryPoints, evolutionPoints, evolutionGate, fromBack, noPenalty } from './profile.js';
import { TYPES, typeName, typeIcon as typeIconRaw, mastery, schoolOf } from './dmg.js';
import { iconHtml, setIcon, pic } from './icon.js';
import { sizeOf } from './bag.js';
import { bagUiMethods } from './bagui.js';
import { mercUiMethods } from './mercui.js';
const typeIcon = (D, t) => { const i = typeIconRaw(D, t); return i ? iconHtml(i) : ''; };
import { cleanCode, qrSvg, scanQR } from './net.js';
import { $t, $n, say, notesOf, orList, andList, langList, langCode, saveLang } from './lang.js';

const $ = (id) => document.getElementById(id);
import { addSaves, buildList, treeGems, prestigeNeed, prestigeOpen, towerPrice } from './profile.js';
import { towerNumbers } from './world.js';
import { stonesIn, stoneSum } from './mapstones.js';
import { makeSave, openSave, cleanPassword } from './savefile.js'; // v46
import { cloudNote, setCloudNote, cloudBlocked, loadGoogle, signIn, cloudFind, cloudRead, cloudWrite, cloudAuto, setCloudAuto, noteSig } from './cloud.js'; // v69
import { saveSig } from './autosave.js'; // v70
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;
const fmt = (v) => (v >= 10000 ? `${(v / 1000).toFixed(1)}k` : String(Math.floor(v)));
const sorted = (obj) => Object.values(obj).filter((t) => !t.hidden).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(b.name));
/** Single words the game looks up by itself (v45): kinds of damage, effects, gear and the tags of skills. */
export const WORDS = [$n('physical'), $n('fire'), $n('cold'), $n('poison'), $n('arcane'), $n('lightning'), $n('seismic'), $n('Physical'), $n('Fire'), $n('Cold'), $n('Poison'), $n('Arcane'), $n('Lightning'), $n('Seismic'),
  $n('stun'), $n('burn'), $n('chill'), $n('shock'), $n('disrupt'), $n('weaken'), $n('quake'), $n('cavern'), $n('sword'), $n('dagger'), $n('claw'), $n('mace'), $n('hammer'), $n('bow'), $n('staff'), $n('wand'), $n('doll'), $n('torch'), $n('tome'), $n('shield'), $n('instrument'), $n('quiver'),
  $n('Area'), $n('Shield'), $n('Curse'), $n('Song'), $n('Minion'), $n('Projectile'), $n('Nova'), $n('Melee'), $n('Hammer'), $n('Spell'), $n('Freeze'), $n('Defence'), $n('Chill'), $n('Towers'), $n('Multi-hit'), $n('Summon'), $n('Claw'), $n('Wound'), $n('Duration'), $n('Bow'), $n('Buff'), $n('Roar'), $n('Movement'), $n('Dodge'), $n('Stun'), $n('Attack'), $n('Holy'), $n('Heal'), $n('cross')];
/** v56: how the menus look: the name in themes.css (tools/gen_themes.py); 'original' (shown as Vibrant) is style.css alone. */
export const THEMES = [['steel', $n('Cold Steel')], ['original', $n('Vibrant')]];
const STAT_NAMES = { lightRadius: $n('Light radius'), maxHp: $n('Health'), hpRegen: $n('Health regen /s'), moveSpeed: $n('Move speed'), armour: $n('Armour'), critGuard: $n('less chance for monsters to crit you'), damage: $n('Damage'), attackSpeed: $n('Basic attack speed'), critChance: $n('Crit chance (all)'), critDamage: $n('Crit damage'), maxMana: $n('Mana'), manaRegen: $n('Mana regen /s'), manaOnHit: $n('Mana per attack hit'), manaOnKill: $n('Mana per kill'), manaCost: $n('Basic attack mana cost ×'), attackManaCost: $n('Extra mana per basic attack'), attackDamage: $n('Basic attack damage'), attackRange: $n('Basic attack range'), attackPower: $n('Damage of attacks'), attackCrit: $n('Crit chance of attacks'), attackCritDamage: $n('Crit damage of attacks'), attackArea: $n('Area of attacks'), attackCooldown: $n('Recharge time of attacks'), attackCost: $n('Mana cost of attacks'), basicCrit: $n('Basic attack crit chance'), spellDamage: $n('Spell damage'), spellCrit: $n('Spell crit chance'), spellCritDamage: $n('Spell crit damage'), spellArea: $n('Spell area'), spellCooldown: $n('Spell recharge time'), spellCost: $n('Spell mana cost'), clawSkill: $n('Damage of claw skills'), woundDuration: $n('Wounded duration'), woundPower: $n('Crit chance against wounded'), woundDamage: $n('Damage to wounded'), dodge: $n('Dodge'), dashDistance: $n('Dash distance'), cooldown: $n('Dash cooldown'), pickupRadius: $n('Pick-up radius'), goldFind: $n('Gold find'), stoneFind: $n('Stone find'), gemFind: $n('Gem find'), xpGain: $n('Experience'), startGold: $n('Starting gold'), cavernHp: $n('Cavern health'), cavernRegen: $n('Cavern regen /s') };

// v80: the powers of the unique items, each a line of its own ({0}: how much; js/uniques.js)
const UNIQUE_STAT = { hpCast: $n('Skills that still recharge can be used at once, for health on top of their mana: the mana cost × the part of the recharge that is left'), novaSeismic: $n('{0} seismic damage around you when you block a hit'), novaLightning: $n('{0} lightning damage around you when you block a hit'), critBolt: $n('{0} lightning damage: lightning strikes where a basic attack crits (at most every 3 seconds)'), ghostDagger: $n('{0} arcane spell damage: a spectral dagger spirals away with every basic attack'), bowCooldown: $n('{0} shorter recharge of skills that need a bow'), bowMana: $n('{0} higher mana cost of skills that need a bow'), lightningMana: $n('{0} mana for each point of lightning damage you take, instead of losing health (while there is room for it)'), blockBeam: $n('{0} damage a second, half lightning, half arcane: a beam in front of you for as long as you block'), allArcane: $n('{0} of all your damage becomes arcane damage'), bladeBow: $n('{0} more damage with skills that need a melee weapon (they work with this bow)'), manaToHp: $n('{0} health for each point of mana that flows into you while you are hurt'), frostWake: $n('{0} s: how long the frost lies that your dodge leaves behind'), echoCast: $n('{0} chance that a spell goes off a second time, for free'), fifthBlow: $n('{0} seismic damage around the spot with every fifth basic attack'), phoenix: $n('{0} of your health: you rise with it in a burst of fire instead of dying (once every 2 minutes)'), critRain: $n('{0} fire damage from each arrow: burning arrows rain down where you land a critical hit (at most every 5 seconds)'), orbDamage: $n('{0} arcane damage: a glowing orb circles you and hits whatever it touches'), critAnswer: $n('{0} physical damage from each arrow: arrows rain down on whoever lands a critical hit on you (at most every 5 seconds)') };
const UNIQUE_PCT = new Set(['bowCooldown', 'bowMana', 'allArcane', 'bladeBow', 'echoCast', 'phoenix']);

const MASTERY_STAT = /^(basicCrit|clawSkill|wound(Duration|Power|Damage)|attack(Power|Crit|CritDamage|Area|Cooldown|Cost)|spell(Damage|Crit|CritDamage|Area|Cooldown|Cost))$/;

/** A readable name for any stat (items and trees). */
let skillNames = {}; // set by the UI: the skills of data/
const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
function statName(k) {
  if (STAT_NAMES[k]) return $t(STAT_NAMES[k]);
  let m;
  if ((m = /^([a-z]+)Flat$/.exec(k))) return $t('Flat {0} damage', $t(m[1]));
  if ((m = /^(physical|fire|cold|poison|arcane|lightning|seismic)Damage$/.exec(k))) return $t('{0} damage', $t(cap1(m[1]))); // (v37)
  if ((m = /^([a-z]+)CritPower$/.exec(k))) return $t('{0} crit power', $t(cap1(m[1])));
  if ((m = /^convert([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(k))) return `${$t(m[1])} → ${$t(m[2].toLowerCase())}`;
  if ((m = /^gain([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(k))) return $t('{0} adds {1}', $t(m[1]), $t(m[2].toLowerCase()));
  if ((m = /^skill_([a-z_]+)_([a-z]+)$/.exec(k))) return `${(skillNames[m[1]] || {}).name || cap1(m[1].replace(/_/g, ' '))}: ${{ damage: $t('power'), cooldown: $t('recharge'), duration: $t('duration'), area: $t('area'), mana: $t('mana cost'), count: $t('count') }[m[2]] || m[2]}`;
  return { minionDamage: $t('Minion damage'), minionLife: $t('Minion health'), minionRate: $t('Minion attack speed'), minionSpeed: $t('Minion speed'), lifeLeech: $t('Life leech'), lifeOnKill: $t('Life per kill'), armourPierce: $t('Armour ignored'), armourPierceFlat: $t('Armour ignored (flat)'), extraProj: $t('Extra shots'), extraHits: $t('Extra hits'), pierce: $t('Pierce'), attackArc: $t('Wider swings (°)'), splash: $t('Shockwave') }[k] || k;
}


/** "Needs a sword" -> "sword" */
const needShort = (n) => say(n).replace($t('Needs a {0}', ''), '');
/** "sets on fire, up to 4.0 s (from 10% of the target's health)" plus the tree's bonuses. */
function critEffectText(D, type, ce) {
  const T = (D.game.damageTypes || {})[type];
  if (!T || !T.crit) return '-';
  const C = T.crit, CE = D.game.critEffects || {}, pow = 1 + ((ce && ce.pow && ce.pow[type]) || 0), dur = (C.max || 1) * (1 + ((ce && ce.dur) || 0)) * pow;
  let txt = $t('{0}, up to {1} s', C.text || C.effect, dur.toFixed(1));
  if (type === 'cold' && ce && ce.freeze) txt += ` ${$t('· {0}% freeze', Math.round(ce.freeze * 100))}`;
  if (type === 'seismic' && C.nova) txt += ` ${$t('· nova chains {0}×', (C.nova.chain || 0) + ((ce && ce.chain) || 0))}`;
  if (ce && ce.eff) txt += ` ${$t('· crits count +{0}% stronger', Math.round(ce.eff * 100))}`;
  return $t('{0} (full at {1}% of the target\'s health)', txt, Math.round((CE.full || 0.1) * 100));
}

const VIEW = { x: -7, y: -5.6, w: 107, h: 70.3 }; // the world map: 100 x 62.5 units and a little round it (js/worldterrain.js)

export class UI {
  constructor(game) {
    skillNames = game.data.skills;
    this.game = game;
    this.data = game.data; this.profile = game.profile;
    this.screen = 'boot';
    for (const e of document.querySelectorAll('[data-pic]')) setIcon(e, pic(e.dataset.pic)); // v40: drawn icons on the battle buttons
    this.regionSel = null; this.diff = 1;
    this.heroTab = 'class'; this.towerTab = 'all'; this.towerEvo = false;
    this.coopRegion = null; this.coopDiff = 1;
    this.selHeroNode = null; this.selTowerNode = null;
    this.panelSel = null; this.panelKey = '';
    this.settingsReturn = 'title';
    this.bind();
  }

  get P() { return this.profile; }

  bind() {
    document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => this.show(b.dataset.go)));
    document.querySelectorAll('.lang-pick').forEach((el) => { el.innerHTML = `<span>🌐</span>${this.langSelect()}`; this.wireLang(el); });
    document.querySelectorAll('[data-saves]').forEach((b) => b.addEventListener('click', () => { this.setTab = 'saves'; this.show('settings'); }));
    $('settings-back').addEventListener('click', () => { if (this.settingsReturn === 'pause') { this.show(null); $('pause').classList.remove('hidden'); } else this.show('title'); });
    $('diff-minus').addEventListener('click', () => { this.diff = Math.max(minDifficulty(this.data.regions[this.regionSel], this.P), this.diff - 1); this.rememberPick(); this.renderRegionFoot(); });
    $('diff-plus').addEventListener('click', () => { const r = this.data.regions[this.regionSel]; this.diff = Math.min(maxDifficulty(this.data, this.P, r), this.diff + 1); this.rememberPick(); this.renderRegionFoot(); });
    document.querySelector('.cav').addEventListener('click', () => { const w = this.game.world; if (!w || !w.cart || w.cart.gone || this.game.state !== 'play') return; this.game.buildMode = null; if (this.panelSel && this.panelSel.cart) this.closePanel(); else this.openPanel({ cart: true }); }); // v73
    const stepDiff = (k) => { const r = this.data.regions[this.regionSel]; this.diff = Math.max(minDifficulty(r, this.P), Math.min(maxDifficulty(this.data, this.P, r), k === 'top' ? 1e9 : this.diff + k)); this.rememberPick(); this.renderRegionFoot(); };
    $('diff-minus10').addEventListener('click', () => stepDiff(-10));
    $('diff-plus10').addEventListener('click', () => stepDiff(10));
    $('diff-max').addEventListener('click', () => stepDiff('top'));
    $('start-btn').addEventListener('click', () => this.askStones((L) => this.game.startRun(this.regionSel, this.diff, this.enchFor(this.P.settings.extraEnch, this.diff), this.P.settings.roguelike === true, this.nightOn(), L)));
    $('night-tog').addEventListener('change', (e) => { this.P.last = { ...(this.P.last || {}), night: e.target.checked }; saveProfile(this.P); this.renderRegions(); this.game.previewRegion(this.regionSel, this.nightOn()); });
    $('portals-ok').addEventListener('click', () => this.closePortals());
    $('rogue-tog').addEventListener('change', (e) => { this.P.settings.roguelike = e.target.checked; saveProfile(this.P); this.renderRegionFoot(); });
    $('hero-tabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (!t) return; this.heroTab = t.dataset.tab; this.renderHero(); });
    $('resume-btn').addEventListener('click', () => this.game.resume());
    $('pause-settings').addEventListener('click', () => { this.settingsReturn = 'pause'; $('pause').classList.add('hidden'); this.show('settings'); });
    $('pause-bag').addEventListener('click', () => this.game.openBag()); $('pause-photo').addEventListener('click', () => this.game.openPhoto()); // v57
    $('bag-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); }); $('bag-btn').addEventListener('click', () => this.game.openBag());
    $('quit-btn').addEventListener('click', () => this.game.quitRun());
    $('again-btn').addEventListener('click', () => { const R = this.game.lastRun; if (this.game.mode !== 'solo') { $('over').classList.add('hidden'); this.game.toMenu(true); } else this.askStones((L) => { $('over').classList.add('hidden'); this.game.startRun(R.region, R.difficulty, R.extraEnch, R.rogue !== false, !!R.night, L); }); });
    $('menu-btn').addEventListener('click', () => { $('over').classList.add('hidden'); this.game.toMenu(false); });
    $('pause-btn').addEventListener('click', () => this.game.pause());
    $('village-btn').addEventListener('click', () => this.game.enterVillage());
    $('v-menu').addEventListener('click', () => this.game.toMenu(false, true));
    $('v-hero').addEventListener('click', () => this.game.openVillageScreen('hero'));
    $('v-towers').addEventListener('click', () => this.game.openVillageScreen('towers'));
    $('v-merc').addEventListener('click', () => { this.mercTab = 'info'; this.game.openVillageScreen('mercs'); });
    $('shop-tabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (!t || t.dataset.side === this.shopSide) return; this.shopSide = t.dataset.side; this.shopSel = null; this.game.sfx('click'); this.renderShop(); });
    $('merc-btn').addEventListener('click', () => { this.mercTab = 'info'; this.renderMercs(); });
    $('merc-tabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (!t) return; this.mercTab = t.dataset.tab; this.invSel = null; this.renderMercs(); });
    for (const [id, to] of [['bag-merc', 'mercs'], ['bag-hero', 'hero']]) $(id).addEventListener('click', () => { this.invSel = null; this.show(to); }); // v65: in a battle: your gear, or the mercenary's
    // v62: it opens when the finger goes up, not down: else the end of the same tap lands on whatever button of the new screen is there (the tavern's "Skills"). A second finger makes no click of its own.
    $('vprompt').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); }); $('vprompt').addEventListener('click', () => this.game.interact()); $('vprompt').addEventListener('pointerup', (e) => { if (!e.isPrimary) this.game.interact(); });
    $('rot-left').addEventListener('click', () => this.game.rotate(-1));
    $('rot-right').addEventListener('click', () => this.game.rotate(1)); $('cam-reset').addEventListener('click', () => this.game.scene.resetView());
    $('next-wave').addEventListener('click', () => this.game.callEarly());
    $('dash-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); this.game.input.dashQueued = true; });
    { const b = $('attack-ind'), off = () => { this.game.input.blockBtn = false; }; // v43: held to block
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!b.classList.contains('can-block')) return; this.game.input.blockBtn = true; try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } });
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, off); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
    $('panel').addEventListener('click', (e) => this.panelClick(e));
    $('build-btn').addEventListener('click', () => this.game.toggleBuild());
    $('repair-btn').addEventListener('click', () => this.game.repairAll());
    $('np-go').addEventListener('click', () => this.finishNewPlayer());
    this.ring = new SkillRing(document.querySelector('.actions'), (i) => { this.game.input.skillQueued[i] = true; }, () => { const w = this.game.world; return !!w && ((w.P && w.P.actives) || []).length > 3; }); // v49
    $('lv-pill').addEventListener('click', (e) => { e.stopPropagation(); const w = this.game.world; const ch = w && w.myLevelChoice(); if (ch) this.openLevelUp(w, ch); });
    $('aura-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.input.auraQueued = true; });
    $('stance-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.input.stanceQueued = true; });
    for (const [id, k] of [['pot-hp', 0], ['pot-mana', 1]]) $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.input.potionQueued[k] = true; });
    $('save-new').addEventListener('click', () => { if (!confirm($t('Start a new hero? Your current hero stays saved under Heroes.'))) return; saveProfile(this.P); newSave(); location.reload(); });
    // the phone keyboard's Done/Go key (or Enter) confirms the name too
    $('np-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('np-name').blur(); this.finishNewPlayer(); } });
    // co-op
    $('coop-btn').addEventListener('click', () => { const step = this.setupStep(); if (step) { this.goSetup(step); return; } this.show('coop'); });
    $('coop-host').addEventListener('click', () => this.game.hostCoop());
    $('coop-join').addEventListener('click', () => this.joinByCode());
    $('join-code').addEventListener('input', (e) => { e.target.value = cleanCode(e.target.value); });
    $('join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') this.joinByCode(); });
    $('direct-go').addEventListener('click', () => this.directReply());
    $('direct-paste').addEventListener('click', async () => { try { $('direct-in').value = await navigator.clipboard.readText(); } catch (e) { this.toast($t('Paste it into the box (long-press, Paste)'), '', 2); } });
    $('direct-scan').addEventListener('click', async () => { const t = await this.scan(); if (t) { $('direct-in').value = t; this.directReply(); } });
    $('lobby-leave').addEventListener('click', () => { if (this.game.mode === 'host' && this.game.session && this.game.session.links.size && !confirm($t('Close the game for everyone?'))) return; this.game.leaveCoop(false); this.show('coop'); });
    $('lobby-ready').addEventListener('click', () => { const S = this.game.session; if (S && S.role === 'client') S.setReady(!S.ready); });
    $('lobby-start').addEventListener('click', () => this.startCoop());
    $('invite-btn').addEventListener('click', () => this.makeInvite());
    $('scan-cancel').addEventListener('click', () => { this.scanCancel = true; $('scanner').classList.add('hidden'); });
    // Play: new players first pick a name and class, then spend their two free points
    // (v13) Play enters the village; enterVillage sends a new player through the setup steps first
  }

  show(id) {
    if (id === 'title' && this.game.bag) { this.game.closeBag(); return; } // (v57)
    if (id === 'title' && this.game.state === 'vmenu') { this.game.backToVillage(); return; } // a Back button over the village goes back to the village (v13)
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
    document.body.classList.toggle('menu-open', !!id); // a menu over a paused run hides the HUD
    document.body.classList.toggle('on-map', id === 'regions'); const was = this.screen; this.screen = id; if (was === 'regions' && id !== 'regions') this.game.closeMap(id); // v81
    this.updateMercButtons();
    if (id === 'title') this.renderTitle();
    if (id === 'regions') { this.mapView = null; this.renderRegions(); }
    if (id === 'hero') this.renderHero();
    if (id === 'towers') this.renderTowers();
    if (id === 'settings') this.renderSettings();
    if (id === 'newplayer') this.renderNewPlayer();
    if (id === 'saves') this.renderSaves();
    if (id === 'coop') this.renderCoop();
    if (id === 'lobby') this.renderLobby();
    if (id === 'shop') { this.shopSel = null; this.shopSide = 'buy'; this.renderShop(); }
    if (id === 'stash') { this.stashSel = null; this.renderStash(); }
    if (id === 'wizard') this.renderWizard();
    if (id === 'tavern') this.renderTavern();
    if (id === 'mercs') this.renderMercs();
    if (id === 'title') this.settingsReturn = 'title';
  }

  walletHtml(only) {
    const mats = sorted(this.data.materials).filter((m) => m.kind === 'gem');
    return `<span class="gem gold" title="${$t('Gold kept from battles (pays for refunds)')}">🪙${fmt(Math.floor(this.P.gold || 0))}</span>` + mats.map((m) => `<span class="gem" title="${esc(m.name)}"><span style="color:${m.color}">${iconHtml(m.icon, '♦')}</span>${fmt(this.P.gems[m.id] || 0)}</span>`).join('');
  }

  refreshWallets() { for (const id of ['title-wallet', 'regions-wallet', 'hero-wallet', 'towers-wallet', 'shop-wallet', 'wizard-wallet', 'tavern-wallet', 'mercs-wallet']) if ($(id)) $(id).innerHTML = this.walletHtml(); }

  /* ------------------------------------------------------------ title */

  renderTitle() {
    this.refreshWallets();
    const t = this.P.totals, w = this.data.warnings;
    const step = this.setupStep();
    $('title-hello').textContent = this.P.name ? $t('Commander {0}', this.P.name) : '';
    if (this.P.name) {
      const bt = buildTitle(this.data, this.P), pw = heroPower(this.data, this.P, this.P.classId);
      const dots = bt.gems.map((g) => { const m = this.data.materials[g] || {}; return `<span style="color:${m.color}">${iconHtml(m.icon, '♦')}</span>`; }).join('');
      $('title-build').innerHTML = `${esc(bt.title)} <span class="gems">${dots}</span><small>${$t('⚔ {0} DPS · Strength {1}', pw.dps.toFixed(1), pw.strength.toFixed(3))}</small>`;
    } else $('title-build').innerHTML = '';
    { // version and patch notes (data/game.json "version", "patchNotes")
      const G = this.data.game, notes = G.patchNotes || [];
      $('title-patch').innerHTML = `<div class="ver">${$t('Version {0}', esc(G.version || ''))}</div>` + notes.map(notesOf).map((n, i) => `<div class="${i ? 'old' : ''}"><h4>${esc(n.version)}<small>${esc(n.title || '')}</small></h4><ul>${(n.notes || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
    }
    let foot = step === 'hero' || step === 'towers' ? `<span class="warn">${$t('Spend your free {0} tree point before the first battle (press Play).', step === 'hero' ? $t('hero') : $t('tower'))}</span><br>` : '';
    foot += t.runs ? $t('Runs {0} · Best wave {1} · Monsters slain {2}', t.runs, t.bestWave, fmt(t.kills)) : $t('Defend the cavern: build towers on the tiles, collect what the monsters drop.');
    if (w.length) foot += `<br><span class="warn">${$t('⚠ {0} data warning{1} (see the browser console)', w.length, w.length > 1 ? 's' : '')}</span>`;
    $('title-foot').innerHTML = foot;
  }

  /* ------------------------------------------------------------ new player */

  /** What a new player still has to do before the first battle: 'name' | 'hero' | 'towers' | ''. */
  setupStep() {
    if (!this.P.name) return 'name';
    if (this.P.free && this.P.free.hero > 0) return 'hero';
    if (this.P.free && this.P.free.towers > 0) return 'towers';
    return '';
  }

  goSetup(step) {
    if (step === 'name') { this.show('newplayer'); return; }
    if (step === 'hero') { this.heroTab = 'tree'; this.show('hero'); }
    else { this.towerTab = 'all'; this.show('towers'); }
    this.toast(step === 'hero' ? $t('Free point: pick any open node in the hero tree') : $t('Free point: pick any open node in a tower tree'), $t('It costs no gems'), 3.5);
  }

  /** v45: pick a language; the game loads again with it. */
  langSelect(off) { return `<select class="lang-sel" aria-label="Language"${off ? ' disabled' : ''}>${langList().map(([id, n]) => `<option value="${id}"${id === langCode() ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`; }
  wireLang(root) { root.querySelectorAll('.lang-sel').forEach((el) => el.addEventListener('change', () => { saveLang(el.value); saveProfile(this.P); location.reload(); })); }

  renderNewPlayer() {
    const D = this.data;
    $('np-name').value = this.P.name || $('np-name').value || '';
    $('np-classes').innerHTML = sorted(D.classes).map((c) => `<div class="class-card${c.id === this.P.classId ? ' sel' : ''}" data-cls="${c.id}"><h3>${esc(c.name)}</h3><div class="sub">${esc(c.title || '')}</div><p>${esc(c.description || '')}</p>${this.perkHtml(c)}</div>`).join('');
    $('np-classes').querySelectorAll('.class-card').forEach((el) => el.addEventListener('click', () => { if (this.P.started) { this.toast($t('A hero keeps its class'), $t('Start a new hero under Heroes for another class'), 2.5); return; } this.P.classId = el.dataset.cls; this.renderNewPlayer(); }));
    this.game.preview.show($('np-preview'), 'class', this.P.classId);
  }

  finishNewPlayer() {
    const name = $('np-name').value.trim().slice(0, 18);
    if (!name) { this.toast($t('Enter a name first'), '', 1.5); $('np-name').focus(); return; }
    this.P.name = name;
    if (!this.P.started) { this.P.started = true; this.P.free = { hero: 1, towers: 1 }; this.P.inventory = null; ensureInventory(this.data, this.P); }
    saveProfile(this.P);
    this.goSetup(this.setupStep() || 'hero');
  }

  /* ------------------------------------------------------------ regions */

  /** v16: the notice board's world map. Missions are nodes joined by roads; locked ones say what opens them; the
   *  tabs beside the title choose the act (data/game.json "acts"; a region's "act"). The card beside the map shows the picked mission. */
  renderRegions() {
    this.refreshWallets();
    const D = this.data, P = this.P;
    const acts = D.game.acts || [], act0 = (acts[0] || {}).id, actOf = (r) => r.act || act0; // v70: one map for each act
    const actOpen = (a) => !a.unlock || Object.values(D.regions).some((r) => actOf(r) === a.id && regionUnlocked(D, P, r)); // v74: a later act opens with its first mission
    if (this.pickSave !== P) this.act = actOf(D.regions[(P.last || {}).region] || {}); if (!acts.some((a) => a.id === this.act && actOpen(a))) this.act = act0; const actNow = acts.find((a) => a.id === this.act) || {};
    $('acts').innerHTML = acts.map((a, i) => `<button class="tab${a.id === this.act ? ' active' : ''}${actOpen(a) ? '' : ' shut'}" data-act="${a.id}" title="${$t('Act {0}', i + 1)}">${actOpen(a) ? '' : '🔒 '}${esc(a.name)}</button>`).join('');
    $('acts').querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => { const a = acts.find((q) => q.id === b.dataset.act); if (a && !actOpen(a)) { this.toast($t('{0} is still closed', a.name), $t('Beat the wave {0} boss in {1} to open it.', a.unlock.wave || 10, (D.regions[a.unlock.region] || {}).name || ''), 3); return; } if (b.dataset.act !== this.act) { this.act = b.dataset.act; this.mapFocus = this.regionSel = null; } this.mapView = null; this.renderRegions(); }));
    const regions = sorted(D.regions).filter((r) => !r.village && actOf(r) === this.act);
    const playable = regions.filter((r) => !r.soon);
    const L = P.last || {};
    if (this.pickSave !== P) { this.pickSave = P; this.regionSel = null; this.diff = 0; }
    if (!this.regionSel || !D.regions[this.regionSel] || D.regions[this.regionSel].soon || actOf(D.regions[this.regionSel]) !== this.act) this.regionSel = L.region && D.regions[L.region] && !D.regions[L.region].soon && !D.regions[L.region].village && actOf(D.regions[L.region]) === this.act ? L.region : playable[0].id;
    if (!regionUnlocked(D, P, D.regions[this.regionSel])) this.regionSel = playable[0].id;
    this.mapFocus = this.mapFocus && D.regions[this.mapFocus] ? this.mapFocus : this.regionSel;
    const cleared = (r) => Math.max(0, ...Object.entries(P.cleared || {}).filter(([k]) => k.startsWith(r.id + ':')).map(([, v]) => v));
    const best = (r) => Math.max(0, ...Object.entries(P.best || {}).filter(([k]) => k.startsWith(r.id + ':')).map(([, v]) => v));
    const won = (k0) => Object.keys(P.conquered || {}).some((k) => k.startsWith(k0)), nightBest = (r) => Math.max(0, ...Object.entries(P.best || {}).filter(([k]) => k.startsWith(r.id + '~night:')).map(([, v]) => v)); // v35
    const Y = 0.625, actNo = Math.max(1, acts.indexOf(actNow) + 1); this.game.openMap(actNo); const up = (x, y) => (this.game.scene.mapH ? MAP.lift(Math.min(0, this.game.scene.mapH(x, y)[0])) : 0), pos = (r) => { const y = r.map.y * Y; return [r.map.x, y - (r.map.sea ? 0 : up(r.map.x, y))]; }; // (v81: what lies in a valley is drawn a little lower)
    const withMap = regions.filter((r) => r.map);
    // roads: from the area that opens a mission (or the one it is drawn from)
    let roads = '';
    const home = D.regions.village;
    for (const r of withMap) {
      const fromId = r.linkFrom || (r.unlock && r.unlock.region), from = fromId ? D.regions[fromId] : (r.campaign === 1 ? home : null);
      if (!from || !from.map) continue;
      const [x0, y0] = pos(from), [x1, y1] = pos(r), open = regionUnlocked(D, P, r);
      roads += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" class="road${open ? ' open' : ''}${r.soon ? ' soon' : ''}"/>`;
    }
    let nodes = '';
    for (const r of withMap) {
      const [x, y] = pos(r), open = regionUnlocked(D, P, r), cl = cleared(r) >= 10, sel = r.id === this.mapFocus;
      const cls = r.soon ? 'soon' : open ? (cl ? 'done' : 'open') : 'locked';
      nodes += `<g class="node ${cls}${sel ? ' picked' : ''}" data-id="${r.id}" transform="translate(${x} ${y})"><circle r="2.6" class="hit"/><g transform="scale(.62)">${sel ? '<circle r="2.5" class="halo"/>' : ''}<circle r="1.55" class="ring"/><circle r="0.75" class="dot"/>${cl ? '<text class="tick" y="0.55">✓</text>' : ''}${!open && !r.soon ? '<text class="lockic" y="0.5">🔒</text>' : ''}</g><text class="lbl" y="2.75">${esc(r.name)}</text></g>`;
    }
    const [hx, hy] = home && home.map ? pos(home) : [6, 4];
    if (!this.mapView) { const [fx, fy] = pos(D.regions[this.mapFocus]), W = $('world-map').clientWidth || 900; this.mapView = { x: 0, y: 0, w: Math.max(44, Math.min(66, W / 11)) }; const V = this.mapView; this.clampMap(fx - V.w / 2, fy - V.w * this.mapRatio() / 2, V.w); } // v40: opens close to the mission you are at
    const V = this.mapView, vh = V.w * this.mapRatio();
    const svg = `<svg viewBox="${V.x} ${V.y} ${V.w} ${vh}" preserveAspectRatio="xMidYMid meet" class="wmap">
      ${actNo === 2 ? this.mapNames() : ''}<g class="roads">${roads}</g>
      ${actNow.home === false ? '' : `<g class="home" transform="translate(${hx} ${hy})" data-home="1"><text class="lbl" y="4.4">${$t('Haven')}</text></g>`}
      <g class="nodes">${nodes}</g>
      <g class="compass" transform="translate(95 57)"><circle r="2.4"/><path d="M0 -2 L0.6 0 L0 2 L-0.6 0 Z"/><text y="-2.8">N</text></g>
    </svg>`;
    $('world-map').innerHTML = svg + `<div class="wm-zoom"><button class="btn round" data-wz="1" title="${$t('Zoom in')}">+</button><button class="btn round" data-wz="-1" title="${$t('Zoom out')}">−</button><button class="btn round" data-wz="0" title="${$t('Whole map')}">⤢</button></div>`;
    this.wireMapZoom();
    for (const g of $('world-map').querySelectorAll('.node[data-id]')) g.addEventListener('click', () => {
      if (this.mapDragged) return; // the end of a drag, not a click
      const r = D.regions[g.dataset.id];
      this.mapFocus = r.id;
      if (regionUnlocked(D, P, r)) { this.regionSel = r.id; this.diff = Math.max(minDifficulty(r, this.P), Math.min(this.diff, maxDifficulty(D, P, r))); this.rememberPick(); this.game.previewRegion(r.id, this.nightOn()); }
      this.renderRegions();
    });
    // the mission card
    const f = D.regions[this.mapFocus], open = regionUnlocked(D, P, f);
    const unlockTxt = f.soon ? $t('Coming soon: this part of the campaign is still being made.')
      : !open && f.unlock ? `${$t('🔒 Beat the wave {0} boss in {1} to open this area.', f.unlock.wave || 10, esc((D.regions[f.unlock.region] || {}).name || f.unlock.region))}` : '';
    const boss = (f.bosses || []).map((b) => (D.monsters[b] || {}).name || b).join(' or ');
    const card = $('mission-card');
    card.innerHTML = `${f.campaign ? `<div class="mc-num">${$t('Mission {0}', f.campaign)}</div>` : ''}<h3>${esc(f.name)}</h3><canvas class="mini" width="320" height="200"></canvas>
      ${this.nightOn(f.id) && f.id === this.regionSel ? `<p class="mc-night">🌙 <b>${$t('At night')}</b>${$t(': {0}. Lamps and fires show the towers what is coming.', esc(this.nightNote()))}</p>` : ''}<p>${esc(f.description || '')}</p>${actNow.story && f.unlock && actNow.unlock && f.unlock.region === actNow.unlock.region ? `<p class="mc-story">${esc(actNow.story)}</p>` : ''}
      <div class="mc-meta">${f.campaign ? `<span>${$t('Difficulty {0} and up', minDifficulty(f, this.P))}</span>` : ''}<span>${Object.keys(f.gates || {}).length === 1 ? $t('1 way in') : $t('{0} ways in', Object.keys(f.gates || {}).length)}</span>${f.defendPoints ? `<span class="warn">${$t('Defend {0} points: lose one and it is over', f.defendPoints.length)}</span>` : ''}${f.doors ? `<span class="warn">${$t('Gates that open and shut')}</span>` : ''}${f.tomb ? `<span>${$t('Tomb with treasure')}</span>` : ''}${f.cannons ? `<span>${$t('Ship cannons to repair')}</span>` : ''}${boss ? `<span>${$t('Boss: {0}', esc(boss))}</span>` : ''}${best(f) ? `<span>${$t('Best wave {0}', best(f))}</span>` : ''}${cleared(f) >= 10 ? `<span class="ok">${$t('✓ Boss beaten')}</span>` : ''}${won(f.id + ':') ? `<span class="ok">${$t('✓ Portals destroyed')}</span>` : ''}${nightBest(f) ? `<span>${$t('🌙 Best wave {0}', nightBest(f))}</span>` : ''}${won(f.id + '~night:') ? `<span class="ok">${$t('✓ Night cleared')}</span>` : ''}</div>
      ${unlockTxt ? `<div class="mc-lock">${unlockTxt}</div>` : f.id !== this.regionSel ? '' : `<div class="mc-ready">${$t('Ready: set the difficulty below and press Start.')}</div>`}`;
    this.drawMini(card.querySelector('canvas'), f);
    $('start-btn').disabled = !regionUnlocked(D, P, D.regions[this.regionSel]) || this.mapFocus !== this.regionSel;
    this.diff = Math.max(minDifficulty(D.regions[this.regionSel], this.P), Math.min(this.diff || (P.last.difficulty || 1), maxDifficulty(D, P, D.regions[this.regionSel])));
    this.renderRegionFoot();
  }

  /** v17: zoom (wheel, pinch, buttons) and drag on the world map; the view is a viewBox kept between redraws. */
  setMapView(z, fx = 0.5, fy = 0.5) {
    const V = this.mapView, q = this.mapRatio(), w = Math.max(18, Math.min(Math.max(VIEW.w, VIEW.h / q), V.w / z));
    this.clampMap(V.x + V.w * fx - w * fx, V.y + V.w * q * fy - w * q * fy, w); V.w = w;
    this.mapMoved = performance.now();
  }
  /** v81: puts the names and roads exactly over the terrain; called for every picture of the map. */
  syncMap() {
    const e = $('world-map'), V = this.mapView, svg = e && e.querySelector('svg.wmap'); if (!svg || !V) return; const b = e.getBoundingClientRect(), box = `${V.x} ${V.y} ${V.w} ${V.w * (b.height / Math.max(1, b.width))}`; if (this._mapBox !== box || !svg.dataset.set) { this._mapBox = box; svg.dataset.set = 1; svg.setAttribute('viewBox', box); }
    this.game.scene.mapCam = MAP.cam(V, b, window.innerWidth, window.innerHeight);
  }
  /** What the lands of Act 2 are called. */
  mapNames() {
    return `<g class="k2-name">${[[17, 57, $t('Kingdom of Embers')], [50, 58.6, $t('Kingdom of Frost')], [83, 56, $t('Kingdom of Storms')], [40, 10.6, $t('The Black Sea')]].map(([x, y, s], i) => `<text class="${i === 3 ? 'sea' : ''}" x="${x}" y="${y}">${s}</text>`).join('')}${[[17, 59], [50, 60.6], [83, 58]].map(([x, y]) => `<text class="sub" x="${x}" y="${y}">${$t('overrun')}</text>`).join('')}</g><g class="k2-east" transform="translate(-8 0)"><path d="M91.6 3.4 h4.6 v-1.1 l2.4 1.9 l-2.4 1.9 v-1.1 h-4.6 Z"/><text x="94.6" y="8">${$t('Eastlands')}</text></g>`;
  }
  /** Height of the map's frame for a width of 1 (v40: the map fills all of it). */
  mapRatio() { const e = $('world-map'); return e && e.clientWidth > 40 ? Math.max(0.25, Math.min(1.6, e.clientHeight / e.clientWidth)) : 0.625; }
  clampMap(x, y, w) { const V = this.mapView, h = w * this.mapRatio(), c = (v, a, b) => (b < a ? (a + b) / 2 : Math.max(a, Math.min(b, v))); V.x = c(x, VIEW.x, VIEW.x + VIEW.w - w); V.y = c(y, VIEW.y, VIEW.y + VIEW.h - h); }
  wireMapZoom() {
    const host = $('world-map');
    host.querySelectorAll('[data-wz]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const k = +b.dataset.wz; if (!k) this.setMapView(0.01); else this.setMapView(k > 0 ? 1.4 : 1 / 1.4); }));
    if (host.dataset.zoomWired) return;
    host.dataset.zoomWired = '1';
    // where a screen point falls inside the drawn map (0..1 across and down), letterboxing allowed for
    const frac = (cx, cy) => { const r = host.querySelector('svg.wmap').getBoundingClientRect(); return [Math.max(0, Math.min(1, (cx - r.left) / r.width)), Math.max(0, Math.min(1, (cy - r.top) / r.height)), r.width]; };
    host.addEventListener('wheel', (e) => { e.preventDefault(); const [fx, fy] = frac(e.clientX, e.clientY); this.setMapView(e.deltaY < 0 ? 1.15 : 1 / 1.15, fx, fy); }, { passive: false });
    const pts = new Map(); let pinch = 0, last = null, moved = 0;
    host.addEventListener('pointerdown', (e) => { if (e.target.closest('.wm-zoom')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; moved = 0; this.mapDragged = false; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    host.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && pinch > 0) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 1) return;
        const [fx, fy] = frac((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); this.setMapView(d / pinch, fx, fy); pinch = d; this.mapDragged = true; return;
      }
      if (pts.size !== 1 || !last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 6) return;
      this.mapDragged = true;
      const [, , wpx] = frac(e.clientX, e.clientY), V = this.mapView, k = V.w / wpx;
      this.clampMap(V.x - dx * k, V.y - dy * k, V.w); this.mapMoved = performance.now();
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (!pts.size) { last = null; setTimeout(() => { this.mapDragged = false; }, 0); } };
    host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  }

  /** v35: is the picked mission set to night (and open at night)? */
  nightOn(id = this.regionSel || (this.P.last || {}).region) { return !!((this.P.last || {}).night && nightOpen(this.data, this.P, this.data.regions[id])); }
  coopNightOn() { return !!(this.coopNight && nightOpen(this.data, this.P, this.data.regions[this.coopRegion])); }
  nightNote(short) { const N = this.data.game.night || {}; return short ? $t('For every player') : $t('Towers see {0}% less far in the dark · one more kind of monster joins in · monsters {1}% tougher · {2}× the enchanted ones', Math.round((1 - (N.towerRange === undefined ? 0.8 : N.towerRange)) * 100), Math.round(((N.monsterHp || 1) - 1) * 100), N.enchanted || 2); }

  /** The save keeps the map and difficulty picked last (also before a run is started). */
  rememberPick() { this.P.last = { ...(this.P.last || {}), region: this.regionSel, difficulty: this.diff }; saveProfile(this.P); }

  renderRegionFoot() {
    const r = this.data.regions[this.regionSel], maxD = maxDifficulty(this.data, this.P, r), D = this.data.game.difficulty || {};
    $('diff-val').textContent = this.diff;
    $('diff-minus').disabled = $('diff-minus10').disabled = this.diff <= minDifficulty(r, this.P); $('diff-plus').disabled = $('diff-plus10').disabled = $('diff-max').disabled = this.diff >= maxD;
    const field = fieldSize(r, this.diff, this.data.game);
    $('diff-note').textContent = $t('Map {0} tiles · Monsters +{1}% HP · Drops +{2}%', fmt(field.ground), Math.round((D.hp || 0) * (this.diff - 1) * 100), Math.round((D.rewards || 0) * (this.diff - 1) * 100)) + (this.diff > 1 ? ` ${$t('· Each monster: {0}% resistance spread at random over 8 kinds', this.diff)}` : '') + (this.diff >= maxD && (!(D.levels > 0) || maxD < D.levels) ? ` ${$t('· Reach wave {0} to unlock {1}', D.unlockWave || 10, this.diff + 1)}` : '');
    { const on = this.P.settings.roguelike === true; $('rogue-tog').checked = on; $('rogue-sub').textContent = on ? $t('Run-only cards at each level') : $t('Levels only raise basic stats'); }
    { const open = nightOpen(this.data, this.P, r), on = this.nightOn(), t = $('night-tog'); t.disabled = !open; t.checked = on; t.closest('label').classList.toggle('off', !open); $('night-sub').textContent = !r.night ? $t('No night here') : !open ? `${$t('Beat the wave {0} boss first', (this.data.game.night || {}).from || 10)}` : on ? $t('Darker and harder') : $t('Play it after dark'); }
    this.renderEnchPicker($('ench-pick'), this.diff, this.P.settings.extraEnch || {}, (v) => { this.P.settings.extraEnch = v; saveProfile(this.P); this.renderRegionFoot(); });
    const hp = $('hero-pick');
    hp.innerHTML = `<span class="muted">${$t('Hero')}</span><span class="chip sel">${esc(this.P.name)} · ${esc((this.data.classes[this.P.classId] || {}).name || '')}</span>`;
  }

  /** Extra enchanted monsters per wave (mission screen and co-op lobby): difficulty / 100 of them in all, the types are the player's pick. */
  enchFor(sel, diff) {
    const allow = Math.floor(diff / 100), out = {}; let used = 0;
    for (const [t, c] of Object.entries(sel || {})) { const k = Math.max(0, Math.min(c | 0, allow - used)); if (k) { out[t] = k; used += k; } }
    return out;
  }
  renderEnchPicker(host, diff, sel, onChange) {
    const allow = Math.floor(diff / 100);
    if (!host) return;
    if (allow < 1) { host.innerHTML = `<span class="muted">${$t('Extra enchanted monsters: from difficulty 100 (one per wave per 100 difficulty)')}</span>`; return; }
    const cur = this.enchFor(sel, diff), used = Object.values(cur).reduce((a, b) => a + b, 0), D = this.data.game.damageTypes || {};
    host.innerHTML = `<span class="muted">${$t('Extra enchanted per wave')} <b>${used} / ${allow}</b></span>` + TYPES.map((t) => {
      const d = D[t] || {}, g = this.data.materials[d.gem] || {};
      return `<span class="chip ench${cur[t] ? ' sel' : ''}" data-et="${t}" title="${$t('Tap: one more {0}-enchanted monster each wave (drops {1}). Hold or right-click: one fewer.', esc(d.name || t), esc(g.name || ''))}">${iconHtml(d.icon, '')} ${cur[t] ? '×' + cur[t] : ''}</span>`;
    }).join('') + (used ? `<span class="chip" data-et="clear">${$t('Clear')}</span>` : '');
    host.querySelectorAll('[data-et]').forEach((c) => {
      const t = c.dataset.et;
      const change = (dv) => { const v = { ...cur }; if (t === 'clear') { onChange({}); return; } v[t] = Math.max(0, (v[t] || 0) + dv); if (!v[t]) delete v[t]; if (dv > 0 && used >= allow) { this.toast($t('Only {0} extra per wave at difficulty {1}', allow, diff), $t('Tap Clear, or hold a type to take one away'), 1.8); return; } onChange(v); };
      c.addEventListener('click', () => change(1));
      c.addEventListener('contextmenu', (e) => { e.preventDefault(); change(-1); });
      let tm = 0; c.addEventListener('pointerdown', () => { tm = setTimeout(() => { tm = -1; change(-1); }, 500); });
      c.addEventListener('pointerup', (e) => { if (tm === -1) e.stopImmediatePropagation(); clearTimeout(tm); });
    });
  }

  drawMini(cv, r) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, g = r.ground || {}, isle = r.shape && r.shape.outside === 'void', ship = r.shape && r.shape.outside === 'sea';
    ctx.fillStyle = ship ? (r.water || {}).color || '#1c3a4c' : r.shape && !isle ? g.edge || '#334' : r.sky || '#334'; ctx.fillRect(0, 0, W, H);
    const s = H * 0.84, ox = (W - s) / 2, oy = (H - s) / 2, h = s / 2, mx = ox + h, my = oy + h;
    if (isle) { ctx.fillStyle = '#c8b0ff'; for (let i = 0; i < 60; i++) ctx.fillRect((i * 97.3) % W, (i * 53.7) % H, 1.6, 1.6); }
    if (r.sea === 'north' && !r.shape) { ctx.fillStyle = (r.water && r.water.color) || '#2f7fb5'; ctx.fillRect(0, 0, W, oy + 4); }
    // v39: the outline as the levels have it (an example: every battle makes its own)
    let seed = r.id.length * 97 + r.id.charCodeAt(0); const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const OL = r.shape && outline(r.shape, rand); if (OL && OL.coast) { ctx.fillStyle = (r.water && r.water.color) || '#2f7fb5'; ctx.beginPath(); ctx.moveTo(0, 0); for (let x = 0; x <= W; x += 6) ctx.lineTo(x, my + OL.coast((x - mx) / h) * h); ctx.lineTo(W, 0); ctx.fill(); } // v72
    const O = OL ? OL.P : [[-1, -1], [1, -1], [1, 1], [-1, 1]], edge = () => { ctx.beginPath(); O.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](mx + x * h, my + y * h)); ctx.closePath(); };
    const hit = (p) => { if (!r.shape || Math.hypot(p[0], p[1]) < 0.8) return [mx + p[0] * h, my + p[1] * h]; const a = Math.atan2(p[1], p[0]); let b = 1; for (let i = 0; i < O.length; i++) { const A = O[i], B = O[(i + 1) % O.length], dx = B[0] - A[0], dy = B[1] - A[1], den = Math.cos(a) * dy - Math.sin(a) * dx; if (Math.abs(den) < 1e-6) continue; const t = (A[0] * dy - A[1] * dx) / den, u = (A[0] * Math.sin(a) - A[1] * Math.cos(a)) / den; if (t > 0 && u >= 0 && u <= 1) b = t; } return [mx + Math.cos(a) * b * h, my + Math.sin(a) * b * h]; };
    for (const m of r.mountains || []) { const a = { n: [ox - 40, 0, s + 80, my - h * 0.5], s: [ox - 40, my + h * 0.5, s + 80, H], w: [0, 0, mx - h * 0.5, H], e: [mx + h * 0.5, 0, W, H] }[m.side]; if (a) { ctx.fillStyle = m.color2 || '#857c70'; ctx.fillRect(...a); } }
    ctx.save(); edge(); ctx.fillStyle = g.color || '#556'; ctx.fill(); ctx.clip();
    if (r.drop) { const d = s * (0.5 - (r.drop.at || 0) / 2), a = { n: [ox, oy, s, d], s: [ox, oy + s - d, s, d], w: [ox, oy, d, s], e: [ox + s - d, oy, d, s] }[r.drop.side]; ctx.fillStyle = r.drop.valley || '#4a6a42'; ctx.fillRect(...a); }
    const wc = (r.water && r.water.color2) || '#2e6a8c';
    if (r.plateau) { // v47: high ground, its cliffs and slopes
      const C = r.plateau, R0 = (C.size || 0.44) * h, Q = outline({ points: 13, jag: 0.12, ...C }, rand).P, cx = mx + (C.at || [0, 0])[0] * h, cy = my + (C.at || [0, 0])[1] * h, ring = (d) => { ctx.beginPath(); Q.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](cx + x * R0, cy + y * R0 + d)); ctx.closePath(); };
      ring(6); ctx.fillStyle = C.rock2 || '#8a4630'; ctx.fill(); ring(0); ctx.fillStyle = C.top || '#cf9a5e'; ctx.fill(); ctx.strokeStyle = C.rock || '#b5673f'; ctx.lineWidth = 3; ctx.stroke();
      for (const q of C.slopes || ['n', 'e', 'w']) { const [a, b] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[q], u = R0 * 0.72, v = R0 * 1.38, wd = R0 * 0.15; ctx.fillStyle = C.path || '#c79a68'; ctx.fillRect(Math.min(cx + a * u, cx + a * v) - (b ? wd : 0), Math.min(cy + b * u, cy + b * v) - (a ? wd : 0), a ? v - u : wd * 2, b ? v - u : wd * 2); }
    }
    if (r.pools) { ctx.fillStyle = wc; for (const [px, py, pr] of [[0.3, 0.32, 0.08], [0.7, 0.3, 0.06], [0.7, 0.68, 0.09], [0.32, 0.72, 0.06]]) { ctx.beginPath(); ctx.ellipse(ox + px * s, oy + py * s, pr * s, pr * s * 0.7, 0, 0, Math.PI * 2); ctx.fill(); } }
    if (r.river) { ctx.fillStyle = wc; ctx.fillRect(ox, my - s * 0.075, s, s * 0.15); ctx.fillStyle = '#c4beb0'; ctx.fillRect(mx - s * 0.035, my - s * 0.09, s * 0.07, s * 0.18); }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; const dens = (r.props || []).filter((p) => p.zone === 'inside' && p.blocks).reduce((a, p) => a + (p.density || 0), 0);
    for (let i = 0; i < dens * 900; i++) { ctx.beginPath(); ctx.arc(ox + rand() * s, oy + rand() * s, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore(); edge(); ctx.strokeStyle = isle ? '#8a6ae0' : 'rgba(0,0,0,.55)'; ctx.lineWidth = 3; ctx.stroke();
    if ((r.rows || []).length) { const zz = my + (r.start || [0, 0])[1] * h; ctx.strokeStyle = '#5c3e24'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ox, zz); ctx.lineTo(ox + s, zz); ctx.stroke(); }
    if (r.walls) { ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = '#17151c'; for (const w of r.walls) { ctx.beginPath(); ctx.moveTo(mx + w.from[0] * h * 0.94, my + w.from[1] * h); ctx.lineTo(mx + w.to[0] * h * 0.94, my + w.to[1] * h); ctx.stroke(); } for (const d of r.doors || []) { ctx.strokeStyle = d.group ? '#c0483a' : '#e0a24a'; ctx.beginPath(); ctx.moveTo(mx + d.at[0] * h - 8, my + d.at[1] * h); ctx.lineTo(mx + d.at[0] * h + 8, my + d.at[1] * h); ctx.stroke(); } ctx.restore(); } // v70
    // where they come from, what you defend
    const pts = (r.defendPoints ? r.defendPoints.map((q) => q.at) : [r.start || [0, 0]]).map((p) => [mx + p[0] * h, my + p[1] * h]), G = Object.values(r.gates || {}).map((q) => (Array.isArray(q) ? hit(q) : hit(q.at)));
    ctx.strokeStyle = 'rgba(255,120,80,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    for (const [gx, gy] of G) { const [cx, cy] = pts.slice().sort((a, b) => Math.hypot(a[0] - gx, a[1] - gy) - Math.hypot(b[0] - gx, b[1] - gy))[0]; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(cx, cy); ctx.stroke(); }
    ctx.setLineDash([]);
    for (const [gx, gy] of G) { ctx.fillStyle = '#ff5a3a'; ctx.beginPath(); ctx.arc(gx, gy, 6, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#2a0a05'; ctx.lineWidth = 2; ctx.stroke(); }
    if (r.tomb) { const [x, y] = [mx + r.tomb.at[0] * h, my + r.tomb.at[1] * h]; ctx.fillStyle = '#8affc8'; ctx.strokeStyle = '#0a3a28'; ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 8, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#ffcf5a'; ctx.strokeStyle = '#3a2a05'; ctx.lineWidth = 2; for (const [cx, cy] of pts) { ctx.fillRect(cx - 7, cy - 7, 14, 14); ctx.strokeRect(cx - 7, cy - 7, 14, 14); }
  }

  /* ------------------------------------------------------------ hero */

  renderHero() {
    this.refreshWallets(); $('hero').querySelector('h2').textContent = !this.game.bag ? $t('Hero') : this.game.mode === 'solo' ? $t('Inventory') : `${$t('Inventory')} · ${$t('Co-op: the game goes on!')}`;
    document.querySelectorAll('#hero-tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === this.heroTab));
    $('hero-class').classList.toggle('hidden', this.heroTab !== 'class');
    $('hero-tree').classList.toggle('hidden', this.heroTab !== 'tree' && this.heroTab !== 'active');
    $('hero-inv').classList.toggle('hidden', this.heroTab !== 'inv'); this.game.syncGear();
    if (this.heroTab === 'class') this.renderClasses();
    else if (this.heroTab === 'inv') this.renderInventory();
    else { if (this.lastHeroTreeTab !== this.heroTab) { this.lastHeroTreeTab = this.heroTab; this.selHeroNode = null; this.heroBranch = null; } this.renderTree('hero'); }
  }

  /** v44: what only this class can do. */
  /** The auras picked in the tree (a Bard may have two). */
  auraMax() { return ((this.data.classes[this.P.classId] || {}).bonus || {}).auras || 1; }
  auraOnes() { const P = this.P, L = [...new Set([P.aura, P.aura2].filter((x) => x && this.data.skills[x]))]; return this.auraMax() > 1 ? L : L.filter((x) => x === P.aura); }
  perkHtml(c) { const b = c && c.bonus; return b ? `<div class="perk">${iconHtml(b.icon, '★')} <span><b>${esc(b.name)}</b> ${esc(b.text)}</span></div>` : ''; }

  /** Element damage, crit effects and added damage, only where something changed them (v65: the mercenary's page shows them too). */
  elementRows(st) {
    const D = this.data; let o = '';
    for (const t of TYPES) {
      if (st[t + 'Damage'] && Math.abs(st[t + 'Damage'] - 1) > 1e-6) o += `<span>${$t('{0} {1} damage', typeIcon(D, t), typeName(D, t))}</span><span>${Math.round(st[t + 'Damage'] * 100)}%</span>`;
      const cp = st[t + 'CritPower']; if (cp) o += `<span>${$t('{0} {1} crit power', typeIcon(D, t), typeName(D, t))}</span><span>+${Math.round(cp * 100)}%</span>`;
      if (st[t + 'Flat']) o += `<span>${$t('{0} Flat {1} damage', typeIcon(D, t), $t(t))}</span><span>+${st[t + 'Flat']}</span>`;
    }
    // v24: the basic attack's own, then the two masteries
    for (const [k, n] of [['basicCrit', $t('⚔ Basic attack crit chance')], ['attackPower', $t('🗡 Attack damage')], ['attackCrit', $t('🗡 Attack crit chance')], ['attackCritDamage', $t('🗡 Attack crit damage')], ['attackArea', $t('🗡 Attack area')], ['attackCooldown', $t('🗡 Attack recharge time')], ['attackCost', $t('🗡 Attack mana cost')], ['spellDamage', $t('📖 Spell damage')], ['spellCrit', $t('📖 Spell crit chance')], ['spellCritDamage', $t('📖 Spell crit damage')], ['spellArea', $t('📖 Spell area')], ['spellCooldown', $t('📖 Spell recharge time')], ['spellCost', $t('📖 Spell mana cost')]]) if (st[k]) o += `<span>${n}</span><span>${st[k] > 0 ? '+' : '−'}${Math.round(Math.abs(st[k]) * 1000) / 10}%</span>`;
    if (st.critEffect) o += `<span>${$t('Crit effect strength')}</span><span>+${Math.round(st.critEffect * 100)}%</span>`;
    if (st.critDuration) o += `<span>${$t('Crit effect duration')}</span><span>+${Math.round(st.critDuration * 100)}%</span>`;
    if (st.critFreeze) o += `<span>${$t('Cold crits freeze')}</span><span>${Math.round(st.critFreeze * 100)}%</span>`;
    if (st.novaChain) o += `<span>${$t('Seismic nova chains')}</span><span>+${st.novaChain}</span>`;
    if (st.extraHits) o += `<span>${$t('Extra hits')}</span><span>+${Math.round(st.extraHits * 100)}%</span>`;
    if (st.extraProj) o += `<span>${$t('Extra shots')}</span><span>+${Math.round(st.extraProj * 100)}%</span>`;
    if (st.pierce) o += `<span>${$t('Pierce')}</span><span>+${Math.round(st.pierce * 100)}%</span>`;
    if (st.splash) o += `<span>${$t('Shockwave')}</span><span>${st.splash.toFixed(2)} m</span>`;
    if (st.attackArc) o += `<span>${$t('Wider swings')}</span><span>+${st.attackArc}°</span>`;
    // Fury (v14)
    if (st.furyBurning) o += `<span>${$t('🔥 vs burning monsters')}</span><span>+${Math.round(st.furyBurning * 100)}%</span>`;
    if (st.bloodlust) o += `<span>${$t('🩸 Bloodlust stacks')}</span><span>${$t('up to {0} (+{1}%), {2} s', Math.floor(st.bloodlust), Math.floor(st.bloodlust) * 2, 5 + (st.furyDuration || 0))}</span>`;
    if (st.critIgnite) o += `<span>${$t('💥 Crits ignite')}</span><span>${Math.round(st.critIgnite * 100)}%</span>`;
    if (st.furyLowHp) o += `<span>${$t('😤 Under half health')}</span><span>+${Math.round(st.furyLowHp * 100)}%</span>`;
    if (st.execute) o += `<span>${$t('🗡 vs monsters under 35%')}</span><span>+${Math.round(st.execute * 100)}%</span>`;
    if (st.burnKillHeal) o += `<span>${$t('❤‍🔥 Heal per burning kill')}</span><span>${$t('{0}% health', Math.round(st.burnKillHeal * 100))}</span>`;
    for (const [k, v] of Object.entries(st)) { const m = /^gain([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(k); if (m && v) o += `<span>${$t(m[1])} → ${$t(m[2].toLowerCase())}</span><span>+${Math.round(v * 100)}%</span>`; }
    return o;
  }

  renderClasses() {
    const D = this.data;
    const cards = sorted(D.classes).filter((c) => c.id === this.P.classId).map((c) => {
      const st = heroStats(D, this.P, c.id);
      const basic = D.skills[heroAttack(D, this.P, c.id)];
      const forms = attackForms(D, this.P, c.id).slice(1).map((id) => D.skills[id]).filter(Boolean);
      const skills = forms.length ? forms.map((s) => `${iconHtml(s.icon, '')} ${esc(s.name)}`) : [`<em>${$t('New forms in the first branch of the skill tree')}</em>`];
      const items = Object.values(heroEquip(D, this.P, c.id)).map((id) => D.items[id]).filter(Boolean);
      const bt = buildTitle(D, this.P), pw = heroPower(D, this.P, c.id);
      return `<div class="class-card${c.id === this.P.classId ? ' sel' : ''}" data-cls="${c.id}">
        <h3>${esc(this.P.name || c.name)}</h3><div class="sub">${esc(bt.title)} · ${esc(c.name)}</div><p>${esc(c.description || '')}</p>${this.perkHtml(c)}
        <div class="kv"><span>${$t('Best DPS')}</span><span>${pw.dps.toFixed(1)}</span><span>${$t('Strength')}</span><span>${pw.strength.toFixed(3)} <em class="muted">${$t('(DPS ÷ (health + regen))')}</em></span></div>
        <div class="kv"><span>${$t('Health')}</span><span>${Math.round(st.maxHp)}</span><span>${$t('Armour')}</span><span>${Math.round(st.armour)}</span><span>${$t('Speed')}</span><span>${st.moveSpeed.toFixed(1)}</span><span>${$t('Mana')}</span><span>${Math.round(st.maxMana)} · ${st.manaRegen.toFixed(1)}/s</span><span>${$t('Attack')}</span><span>${basic ? `${iconHtml(basic.icon, '')} ${esc(basic.name)} · 🔷${basic.mana || 0}` : '-'}</span><span>${$t('Forms')}</span><span>${skills.join('<br>')}</span></div>
        <div class="equip">${items.map((it) => `<div><b>${esc(it.name)}</b> <em>${esc((it.stats || []).map((s) => this.fxText(s)).join(', '))}</em></div>`).join('')}</div>
      </div>`;
    });
    const st = heroStats(D, this.P, this.P.classId);
    const summary = Object.entries(STAT_NAMES).map(([k, n0]) => { const n = $t(n0);
      let v = st[k]; if (v === undefined || MASTERY_STAT.test(k)) return ''; // (the masteries have their own lines below)
      const isMul = ['damage', 'attackSpeed', 'cooldown', 'attackDamage', 'attackRange', 'dashDistance', 'manaCost', 'goldFind', 'stoneFind', 'gemFind', 'xpGain'].includes(k);
      if (['manaOnHit', 'manaOnKill', 'attackManaCost', 'dodge', 'critGuard'].includes(k) && !v) return '';
      v = isMul ? `${Math.round(v * 100)}%` : k === 'critChance' ? `${(this.critShown(st, v) * 100).toFixed(1)}%` : k === 'dodge' || k === 'critGuard' ? `${(v * 100).toFixed(1)}%` : k === 'critDamage' ? `+${Math.round(v * 100)}%` : Number.isInteger(v) ? v : v.toFixed(1);
      return `<span>${n}</span><span>${v}</span>`;
    }).join('') + this.elementRows(st);
    $('hero-class').innerHTML = `<div class="class-layout"><div class="preview-box big" id="hero-preview"></div><div class="class-grid">${cards.join('')}</div></div><h3 style="font-family:var(--display);margin:12px 0 6px">${$t('{0} — all bonuses', esc(D.classes[this.P.classId].name))}</h3><div class="kv" style="max-width:420px;background:var(--panel);padding:10px;border-radius:10px">${summary}</div><p class="muted">${$t('A hero keeps its class: for another class, start a new hero (main menu → Heroes). Change weapons in the Inventory.')}</p>`;
    this.game.preview.show($('hero-preview'), 'class', this.P.classId, heroEquip(D, this.P, this.P.classId));
  }

  /* ------------------------------------------------------------ inventory (first framework: equipment and a bag) */

  /** One line for a stat effect: "+12% Attack speed", "+5 Armour" (modifier texts when there is one). */
  fxText(e, modId) {
    const D = this.data, PCT = new Set(['critGuard', 'critChance', 'clawSkill', 'woundDuration', 'woundPower', 'woundDamage', 'critDamage', 'dodge', 'lifeLeech', 'extraHits', 'extraProj', 'attackArea', 'attackCrit', 'attackPower', 'attackCritDamage', 'attackCooldown', 'attackCost', 'basicCrit', 'spellCost', 'spellCrit', 'spellCritDamage', 'spellArea', 'spellDamage', 'spellCooldown', 'flaskSave', 'damage', 'attackDamage', 'attackSpeed', 'attackRange', 'lightRadius', 'flaskSize', 'minionDamage', 'minionLife', ...TYPES.map((t) => t + 'Damage')]);
    if (UNIQUE_STAT[e.stat]) { const u = Math.abs(e.value), few = (x) => +x.toFixed(2); return $t(UNIQUE_STAT[e.stat], UNIQUE_PCT.has(e.stat) ? `${few(u * 100)}%` : few(u)); } // v80
    const v = e.value, s = e.mode === 'mult' || PCT.has(e.stat) || /^skill_.+_(damage|cooldown|duration|area|mana)$|^(convert|gain)[A-Z]|CritPower$|^(armourPierce|pierce)$/.test(e.stat) ? `${Math.round(Math.abs(v) * 1000) / 10}%` : `${Math.round(Math.abs(v) * 10) / 10}`;
    const d = modId && D.modifiers && D.modifiers[modId];
    if (d && d.text && d.effects.length === 1) return d.text.replace('{0}', s);
    if (e.mode === 'less') return $t('{0} less {1}', `${Math.round(v * 1000) / 10}%`, statName(e.stat).replace(/ ×$/, '')); // v47
    return `${v < 0 ? '−' : '+'}${s} ${statName(e.stat).replace(/ ×$/, '')}`;
  }
  /** v19: a skill's tags (Spell, Attack, Area, Cold...) and, for damaging skills, its crit and ailments with the points spent. */
  /** A crit chance as it works out for my class (the Harlequin never has less than her own least). */
  critShown(st, c) { return Math.max(critOf(st, c), (((this.data.classes[this.P.classId] || {}).bonus) || {}).leastCrit || 0); }
  /** v24: which mastery helps this skill or basic attack, and with how much so far. */
  schoolHtml(sk) {
    if (!sk || !sk.school) return '';
    const both = sk.school === 'both', spell = schoolOf(sk) === 'spell', M = mastery(heroStats(this.data, this.P, this.P.classId), sk), pc = (v) => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 1000) / 10}%`;
    const got = [[M.dmg, $t('damage')], [M.crit, $t('crit')], [M.critDmg, $t('crit damage')], [M.area, $t('area')], [M.cd, $t('recharge time')], [M.cost, $t('mana cost')]].filter((x) => x[0]).map((x) => `${pc(x[0])} ${x[1]}`);
    return `<div class="muted">${both ? `${$t('🗡📖 An attack and a spell: helped by')} <b>${$t('Attack Mastery')}</b> ${$t('and')} <b>${$t('Spell Mastery')}</b>` : spell ? `${$t('📖 A spell: helped by')} <b>${$t('Spell Mastery')}</b>` : `${$t('🗡 An attack: helped by')} <b>${$t('Attack Mastery')}</b>`}${got.length ? ` (${got.join(', ')})` : ''}</div>`;
  }
  skillTagsHtml(sk) {
    const P = this.P, D = this.data;
    const pts = (k) => { let v = 0; for (const m of Object.values(D.skilltree)) if (m.branch === sk.id) for (const e of m.effects || []) if (e.stat === `skill_${sk.id}_${k}`) v += e.perPoint * (P.hero[m.id] || 0); return v; };
    const st = heroStats(D, P, P.classId), MA = mastery(st, sk), bits = [];
    if (sk.damage) bits.push($t('crit {0}% × {1}', (this.critShown(st, (sk.critChance || 0) + (st.critChance || 0) + pts('crit') + MA.crit) * 100).toFixed(1), ((sk.critMultiplier || 1.5) + (st.critDamage || 0) + pts('critDamage') + MA.critDmg).toFixed(2)));
    const ail = 1 + MA.ail;
    if (sk.slow) bits.push($t('chills {0}% for {1}s', Math.round(sk.slow.amount * 100), (sk.slow.duration * ail * (1 + pts('chill'))).toFixed(1)));
    if (sk.freeze) bits.push($t('{0}% to freeze for {1}s', Math.round(Math.min(1, sk.freeze.chance + pts('freezeChance')) * 100), (sk.freeze.duration * ail * (1 + pts('freezeDuration'))).toFixed(1)));
    if (sk.stun) bits.push($t('stuns for {0}s', (sk.stun * ail * (1 + pts('stun'))).toFixed(1)));
    { const T = (D.game.damageTypes || {})[sk.damageType || 'physical'], ap = pts('ailment'), ov = pts('overwhelm'), vir = pts('dot'); // v20
      if (sk.damage && T && T.crit && T.crit.effect) bits.push(`${$t('crits {0}', $t(T.crit.effect))}${ap ? ` +${Math.round(ap * 100)}%` : ''}${ov ? ` ${$t('· overwhelm +{0}%', Math.round(ov * 100))}` : ''}`);
      if (vir) bits.push($t('poison +{0}% damage, {1}% faster', Math.round(vir * 100), Math.round(vir * 62.5))); }
    const tags = (sk.tags || []).map((t) => `<span class="sk-tag t-${esc(t.toLowerCase().replace(/[^a-z]/g, ''))}">${esc($t(t))}</span>`).join('');
    return (tags ? `<div class="sk-tags">${tags}</div>` : '') + this.schoolHtml(sk) + (bits.length ? `<div class="muted">${bits.join(' · ')}</div>` : '');
  }

  /** A gem's sign in its colour. */
  gemIcon(g) { const m = this.data.materials[g] || {}; return `<span class="gm" style="color:${m.color || '#fff'}">${iconHtml(m.icon, '♦')}</span>`; }
  gemName(g) { return (this.data.materials[g] || {}).name || g; }
  /** The gems of whoever wears an item (the mercenary's own tree counts too), so that a card shows what it really gives. */
  gemsFor(it) { const P = this.P; return it.uid && mercWears(P, it.uid) ? mercGems(this.data, P) : spentGems(this.data, P); }

  /** An item's card (inventory, shop, wizard): name in its colour, its own bonuses (with boosts) and its modifiers. v42 */
  itemCardHtml(it, extra = '') {
    const D = this.data, b = D.items[it.base] || {}, R = rarityOf(D, it.rarity), spent = this.gemsFor(it), F = itemShare(D, it, spent), L = itemLevels(D, it);
    const big = this.game.itemIcons && b.id && this.game.itemIcons.tall(b.id, ...sizeOf(D, b.id)), pic = big ? `<img src="${big}" alt="" draggable="false">` : this.itemPic(b), atk = b.attack && D.skills[b.attack];
    const slotNames = slotsFor(D, b.id).map((x) => $t((EQUIP_SLOTS.find((q) => q[0] === x) || [, x])[1]));
    const part = (g) => (F[g] < 1 ? ` <span class="low">${$t('works at {0}%', Math.round(F[g] * 100))}</span>` : '');
    const own = (b.stats || []).map((x) => { const lv = isDrawback(x) ? 0 : (it.boost || {})[x.stat] || 0, g = lv ? statGem(D, x.stat) : null; const free = noPenalty(D.classes[this.P.classId], b, x) && !(it.uid && mercWears(this.P, it.uid)); return `<div${free ? ' class="freed"' : isDrawback(x) ? ' class="bad"' : ''}>${esc(this.fxText(g ? { ...x, value: x.value + boostStep(D, x.stat) * lv } : x))}${g ? ` <small>${$t('{0} boost {1}{2}', this.gemIcon(g), lv, part(g))}</small>` : ''}${free ? ` <small>${$t('not for a {0}', esc((D.classes[this.P.classId] || {}).name))}</small>` : ''}</div>`; }).join('');
    const mods = (it.mods || []).map((m) => { const g = (D.modifiers[m.id] || {}).gem; return `<div>${this.gemIcon(g)} ${this.modText(m)} <small>${$t('lv {0}{1}', m.lv, part(g))}</small></div>`; }).join('');
    const need = Object.entries(L).map(([g, n]) => `<span class="nd${F[g] < 1 ? ' low' : ''}" title="${esc($t('{0} {1} levels in this item, {2} {3} gems spent', n, this.gemName(g), spent[g] || 0, this.gemName(g)))}">${this.gemIcon(g)}${n}${F[g] < 1 ? ` <small>(${spent[g] || 0}: ${Math.round(F[g] * 100)}%)</small>` : ''}</span>`).join('');
    const low = Object.keys(L).filter((g) => F[g] < 1);
    return `<div class="inv-pic" data-b="${b.id || ''}">${pic}</div><h3 style="color:${R.color}">${esc(it.name || b.name || it.base)}</h3><div class="muted">${b.mapStone ? $t('Mystic stone') : `${esc(R.label)} · ${esc([...new Set(slotNames)].join(' / '))}`}${b.twoHanded ? (' ' + $t('· two-handed')) : ''} · ▦ ${sizeOf(D, it.base).join('×')}</div><div class="desc">${esc(b.description || '')}</div>` +
      (own ? `<div class="mods base">${own}</div>` : '') + (mods ? `<div class="mods gemmed">${mods}</div>` : '') +
      (need ? `<div class="needs"><b>${$t('Needs')}</b> ${need}</div>${low.length ? `<div class="muted low">${$t('Spend more {0} in your hero tree: until then those gem levels work only in part.', esc(low.map((g) => this.gemName(g)).join(', ')))}</div>` : ''}` : '') +
      (atk ? `<div class="desc">${$t('Attack:')} <b>${iconHtml(atk.icon, '')} ${esc(atk.name)}</b> (${esc($t(atk.damageType || 'physical'))})</div>` : '') +
      (b.grantSkill && D.skills[b.grantSkill] ? `<div class="desc">${$t('Grants:')} <b>${esc(D.skills[b.grantSkill].name)}</b></div>` : '') +
      (onTheBack(b) ? `<div class="muted">${$t('Can be carried on your')} <b>${$t('Back')}</b>${b.grantSkill || Object.values(D.skills).some((k) => k.active && (k.weapon || []).some((t) => weaponTags(b).has(t))) ? $t(': no bonuses from there, but {0} skills work at full strength. You draw it for them and walk slower until it is put away.', $t(WEAPON_TAGS[b.kind] || b.kind)) : $t(': no bonuses from there.')}</div>` : '') + extra;
  }
  /** What a modifier gives, in words. */
  modText(m) { return modEffects(this.data, m).map((x) => esc(this.fxText(x, m.id))).join(', '); }
  rarityColor(it) { return rarityOf(this.data, it.rarity).color; }
  itemPic(b) { const url = this.game.itemIcons && this.game.itemIcons.get(b.id); return url ? `<img src="${url}" alt="" draggable="false">` : `<span class="ic">${iconHtml(b.icon, '◆')}</span>`; }

  /** The mercenary's hand items (bases), as the battle view draws them. */
  mercLook() {
    const P = this.game.profile, M = P && P.merc, inv = P && P.inventory, out = {};
    if (!M || !inv) return out;
    for (const slot of ['mainHand', 'offHand']) { const uid = (M.equip || {})[slot], it = uid && inv.bag.find((x) => x.uid === uid); if (it) out[slot] = it.base; }
    return out;
  }

  renderInventory() {
    const D = this.data, P = this.P, inv = ensureInventory(D, P), eq = inv.equip, M = P.merc;
    const itemOf = (uid) => inv.bag.find((x) => x.uid === uid);
    const sel = this.invSel || null;
    let slots = '';
    // v19: a paper doll: head on top, weapons beside the body, the back (quiver or a slung shield) below, rings and charms at the sides
    const AREA = { head: 'head', mainHand: 'main', offHand: 'off', body: 'body', hands: 'hands', feet: 'feet', quiver: 'back', ring1: 'ring1', ring2: 'ring2', charm1: 'ch1', charm2: 'ch2', charm3: 'ch3' };
    const HINT = { head: '⛑', mainHand: '⚔', offHand: '🛡', body: '👕', hands: '🧤', feet: '👢', quiver: '🎒', ring1: '💍', ring2: '💍', charm1: '✦', charm2: '✦', charm3: '✦' };
    for (const [slot, name0] of EQUIP_SLOTS) { const name = $t(name0);
      const it = itemOf(eq[slot]), b = it && D.items[it.base];
      slots += this.slotHtml('slot', slot, name, it, !!(sel && sel.slot === slot && !sel.merc), AREA[slot], HINT[slot], slot === 'quiver' && b && b.kind !== 'quiver' ? ' slung' : '');
    }
    const B = bagNow(D, P), selUid = sel && sel.uid && B.items.some((x) => x.uid === sel.uid) ? sel.uid : null;
    let info = `<div class="muted">${$t('Tap an item to see it, or drag it onto a slot (the slots it fits light up). Two taps put it on or take it off. Items take up room in the bag; what you wear does not. Items are found with gems in them; the wizard can set more.')}</div>`;
    const pick = sel && (sel.uid ? itemOf(sel.uid) : sel.merc ? null : itemOf(eq[sel.slot]));
    const pb = pick && D.items[pick.base];
    if (pb) {
      const on = Object.entries(eq).find(([, u]) => u === pick.uid);
      const tags = pb.attack ? weaponTags(pb) : new Set([pb.kind]);
      const skills = Object.values(D.skills).filter((k) => k.active && (k.weapon || []).some((t) => tags.has(t))).map((k) => k.name);
      info = this.itemCardHtml(pick, (skills.length ? `<div class="muted">${$t('Lets you use: {0}', esc(skills.join(', ')))}</div>` : '') + `<div class="muted">${$t('Sells for 🪙{0} at the shop.', sellPrice(D, pick))}</div>` +
        `<div class="learn-row">${on ? `<button class="btn" id="inv-unequip">${$t('Take off')}</button>` : pb.mapStone ? `<span class="muted">${$t('It is full of mystic power that alters reality. You are asked for it when you start a battle: it changes that battle, then it is gone.')}</span><button class="btn danger" id="inv-trash" title="${$t('Throw it away')}">🗑</button>` : `<button class="btn primary" id="inv-equip">${$t('Equip')}</button>${onTheBack(pb) ? `<button class="btn" id="inv-back">${$t('On the back')}</button>` : ''}${M ? `<button class="btn" id="inv-mequip">${$t('Give to {0}', esc(M.name))}</button>` : ''}<button class="btn danger" id="inv-trash" title="${$t('Throw it away')}">🗑</button>`}</div>`);
    }
    const keepScroll = $('inv-bag') ? $('inv-bag').scrollTop : 0; $('mercs-inv').innerHTML = '';
    $('hero-inv').innerHTML = `<div class="inv-left"><div class="doll"><div class="preview-box" id="inv-preview" style="grid-area:prev"></div>${slots}</div></div><div class="inv-mid">${this.bagHead('inv-sort')}${this.gridHtml('inv-bag', 'bag', B.items, selUid, this.waitHtml(B.left, selUid))}</div><div class="inv-info">${info}</div>`;
    const done = (err) => { if (err) { this.toast(err, '', 1.8); this.game.sfx('warning'); } else { saveProfile(P); this.game.sfx('click'); } this.renderInventory(); };
    const be = $('inv-equip'); if (be) be.addEventListener('click', () => done(equipItem(D, P, pick.uid)));
    const bb = $('inv-back'); if (bb) bb.addEventListener('click', () => done(equipItem(D, P, pick.uid, 'quiver')));
    const bu = $('inv-unequip'); if (bu) bu.addEventListener('click', () => { const on = Object.entries(eq).find(([, u]) => u === pick.uid); done(on ? unequipItem(D, P, on[0]) : ''); });
    const bm = $('inv-mequip'); if (bm) bm.addEventListener('click', () => { const why = mercEquip(D, P, pick.uid); if (!why) { this.invSel = null; this.toast($t('{0} wears it now', M.name), pick.name || pb.name, 1.6); } done(why); });
    const bt = $('inv-trash'); if (bt) bt.addEventListener('click', () => { if (!confirm($t('Throw away {0} for good?', pick.name || pb.name))) return; this.invSel = null; done(discardItem(D, P, pick.uid)); });
    this.fitGrid('inv-bag', keepScroll); this.wireInventory(inv);
    this.game.preview.show($('inv-preview'), 'class', P.classId, heroEquip(D, P, P.classId));
    this.game.syncGear(); // v57: the hero in the village or on the battlefield wears it at once
    this.spin($('hero-inv'));
  }

  /** v19: a scroll bar of its own for a list whose items catch touches (the bag: its cells are for dragging).
   *  Drag the thumb, tap the track to jump, or use the arrows; it follows the mouse wheel too. */
  scrollbar(box, bar) {
    if (!box || !bar) return;
    const track = bar.querySelector('.vs-track'), thumb = bar.querySelector('.vs-thumb');
    const sync = () => {
      const H = box.scrollHeight, h = box.clientHeight, th = track.clientHeight;
      bar.classList.toggle('idle', H <= h + 2);
      const size = Math.max(28, th * Math.min(1, h / Math.max(1, H)));
      thumb.style.height = size + 'px';
      thumb.style.transform = `translateY(${H > h ? ((box.scrollTop / (H - h)) * (th - size)) : 0}px)`;
    };
    box.addEventListener('scroll', sync, { passive: true });
    const toY = (clientY, grab) => { const r = track.getBoundingClientRect(), size = thumb.offsetHeight, f = Math.min(1, Math.max(0, (clientY - r.top - grab) / Math.max(1, r.height - size))); box.scrollTop = f * (box.scrollHeight - box.clientHeight); };
    track.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const tr = thumb.getBoundingClientRect(), grab = e.target === thumb ? e.clientY - tr.top : thumb.offsetHeight / 2;
      toY(e.clientY, grab);
      track.setPointerCapture(e.pointerId);
      const mv = (ev) => toY(ev.clientY, grab), up = () => { track.removeEventListener('pointermove', mv); track.removeEventListener('pointerup', up); track.removeEventListener('pointercancel', up); };
      track.addEventListener('pointermove', mv); track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
    });
    const step = (d) => box.scrollBy({ top: d * box.clientHeight * 0.6, behavior: 'smooth' });
    bar.querySelector('.vs-btn.up').addEventListener('click', () => step(-1));
    bar.querySelector('.vs-btn.down').addEventListener('click', () => step(1));
    if (window.ResizeObserver) { const ro = new ResizeObserver(sync); ro.observe(box); } // a new view: the old observer goes with the old box
    requestAnimationFrame(sync); sync();
  }

  /* ------------------------------------------------------------ heroes (save files) */

  renderSaves() {
    const D = this.data, S = saveList();
    $('saves-list').innerHTML = S.list.map((e) => {
      const p = e.id === S.current ? this.P : peekSave(e.id);
      const cls = D.classes[(p && p.classId) || e.classId];
      let title = '', power = '';
      try { if (p && p.hero) { title = buildTitle(D, p).title; const pw = heroPower(D, { ...p, settings: {} }, p.classId); power = $t('⚔ {0} DPS · Strength {1}', pw.dps.toFixed(1), pw.strength.toFixed(3)); } } catch (err) { /* an old save */ }
      const t = (p && p.totals) || {};
      return `<div class="save-card${e.id === S.current ? ' cur' : ''}"><h3>${esc((p && p.name) || e.name || $t('New hero'))}</h3><div class="muted">${esc(title || (cls ? cls.name : ''))}${cls ? ` · ${esc(cls.name)}` : ''}</div><div class="muted">${power}</div><div class="muted">${$t('Runs {0} · Best wave {1}', t.runs || 0, t.bestWave || 0)}</div>
        <div class="row">${e.id === S.current ? `<span class="using-tag">${$t('Playing')}</span>` : `<button class="btn primary tiny" data-load="${e.id}">${$t('Play this hero')}</button>`}<button class="btn danger tiny" data-del="${e.id}">${$t('Delete')}</button></div></div>`;
    }).join('') || `<div class="muted">${$t('No heroes yet.')}</div>`;
    $('saves-list').querySelectorAll('[data-load]').forEach((b) => b.addEventListener('click', () => { saveProfile(this.P); useSave(b.dataset.load); location.reload(); }));
    $('saves-list').querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.del, e = S.list.find((x) => x.id === id);
      if (!confirm($t('Delete the hero "{0}" for good? Its gems and trees are lost.', (e && e.name) || $t('New hero')))) return;
      const cur = id === S.current;
      deleteSave(id);
      if (cur) location.reload(); else this.renderSaves();
    }));
  }

  /* ------------------------------------------------------------ trees */

  /** v18: a pull tab on a tree's branch column. Pulled, the column opens over the tree as a list of every branch,
   *  grouped; picking one closes it again and opens that branch. groups: [{ name, items: [{ id, icon, name, sub, pts }] }] */
  branchIndex(paneId, groups, current, pick) {
    const pane = $(paneId); if (!pane) return;
    this.indexOpen = this.indexOpen || {};
    let tab = pane.querySelector(':scope > .pull-tab'), box = pane.querySelector(':scope > .branch-index');
    if (!tab) {
      tab = document.createElement('button'); tab.className = 'pull-tab'; tab.title = $t('Show every skill, grouped');
      tab.addEventListener('click', () => { this.indexOpen[paneId] = !this.indexOpen[paneId]; pane.classList.toggle('index-open', this.indexOpen[paneId]); });
      pane.appendChild(tab);
      box = document.createElement('div'); box.className = 'branch-index'; pane.appendChild(box);
    }
    tab.innerHTML = `<span>›</span><b>${$t('All')}</b>`;
    const n = groups.reduce((a, g) => a + g.items.length, 0);
    box.innerHTML = `<div class="bi-head"><b>${$t('All skills')}</b> <small class="muted">${$t('{0} · pick one to open its tree', n)}</small><button class="btn small bi-close" title="${$t('Close')}">${$t('‹ Back')}</button></div>` + groups.filter((g) => g.items.length).map((g) =>
      `<div class="bi-group"><div class="bi-title">${g.icon ? `${g.icon} ` : ''}${esc(g.name)} <small>${g.items.length}</small></div><div class="bi-items">${g.items.map((it) =>
        `<button class="bi-item${it.id === current ? ' on' : ''}${it.pts ? ' has' : ''}" data-pick="${esc(it.id)}"><span class="bi-ic">${iconHtml(it.icon || '•')}</span><span class="bi-txt"><b>${esc(it.name)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>${it.pts ? `<span class="bi-pts">${it.pts}</span>` : ''}</button>`).join('')}</div></div>`).join('');
    box.querySelector('.bi-close').addEventListener('click', () => { this.indexOpen[paneId] = false; pane.classList.remove('index-open'); });
    box.querySelectorAll('[data-pick]').forEach((el) => el.addEventListener('click', () => { this.indexOpen[paneId] = false; pane.classList.remove('index-open'); pick(el.dataset.pick); const on = pane.querySelector('.branch-col .branch.on'); if (on) on.scrollIntoView({ block: 'center', behavior: 'smooth' }); }));
    pane.classList.toggle('index-open', !!this.indexOpen[paneId]);
  }

/* ---- v64: mystic stones */

  /** Before a battle: with mystic stones in the bag, ask. go(picked) starts it; picked: the stones to use (their uids), or null. */
  askStones(go) {
    const D = this.data, L = stonesIn(D, this.P); if (!L.length) { go(null); return; }
    const box = $('stones'), pick = new Set(), done = (L2) => { box.classList.add('hidden'); go(L2); }, close = () => box.classList.add('hidden'), most = (b) => b.mapStone.most || Infinity, on = (id) => [...pick].filter((u) => L.find((q) => q.it.uid === u).base.id === id).length;
    const ask = () => {
      $('stones-body').innerHTML = `<h2>${$t('Mystic stones')}</h2><div class="stones-ask"><div class="stones-fan">${[...new Set(L.map((q) => q.base.id))].map((id) => `<img src="${this.game.itemIcons.tall(id, 1, 1) || ''}" alt="">`).join('')}</div><p>${$t('You carry {0} mystic stones. Do you want to put some into this battle?', L.length)}</p></div><div class="stones-btns"><button class="btn big" id="st-pick">${$t('Add mystic stones')}</button><button class="btn big primary" id="st-go">${$t('Go to battle ▶')}</button></div><button class="btn ghost small" id="st-no">${$t('‹ Back')}</button>`;
      $('st-pick').onclick = () => { this.game.sfx('click'); list(); }; $('st-go').onclick = () => done(null); $('st-no').onclick = close;
    };
    const list = () => {
      const old = $('stones-list'), top = old ? old.scrollTop : 0, kinds = [...new Set(L.map((q) => q.base.id))].map((id) => L.filter((q) => q.base.id === id)).sort((a, b) => a[0].base.name.localeCompare(b[0].base.name));
      $('stones-body').innerHTML = `<h2>${$t('Mystic stones')}</h2><div class="stones-row"><div class="bag-wrap"><div class="stones-list" id="stones-list">${kinds.map((K) => { const b = K[0].base, n = on(b.id), full = n >= most(b); return `<div class="st-kind" style="--sc:${b.mapStone.color || '#fff'}"><div class="st-text"><b>${esc(b.name)}</b> <small>${n}/${Math.min(K.length, most(b))}</small><div>${esc(b.description)}</div></div><div class="st-set">${K.map((q) => `<button class="st-one${pick.has(q.it.uid) ? ' on' : ''}"${full && !pick.has(q.it.uid) ? ' disabled' : ''} data-u="${q.it.uid}" aria-label="${esc(b.name)}"><img src="${this.game.itemIcons.tall(b.id, 1, 1) || ''}" alt="" draggable="false"></button>`).join('')}</div></div>`; }).join('')}</div><div class="vscroll" id="stones-list-scroll"><button class="vs-btn up" aria-label="${$t('Scroll up')}">▲</button><div class="vs-track"><i class="vs-thumb"></i></div><button class="vs-btn down" aria-label="${$t('Scroll down')}">▼</button></div></div><div class="stones-sum"><b>${$t('In this battle')}</b>${this.stoneLines([...pick].map((u) => L.find((q) => q.it.uid === u).base.id)).map((x) => `<div>${esc(x)}</div>`).join('') || `<div class="muted">${$t('Tap a stone to put it in, tap it again to take it back. They are used up when the battle starts.')}</div>`}</div></div><div class="stones-btns"><button class="btn" id="st-back">${$t('‹ Back')}</button><button class="btn big primary" id="st-go">${$t('Go to battle ▶')}</button></div>`;
      $('stones-list').scrollTop = top; this.scrollbar($('stones-list'), $('stones-list-scroll')); $('stones-list').querySelectorAll('.st-one').forEach((b) => { b.onclick = () => { const u = b.dataset.u; if (pick.has(u)) pick.delete(u); else pick.add(u); this.game.sfx(pick.has(u) ? 'build' : 'click'); list(); }; });
      $('st-back').onclick = ask; $('st-go').onclick = () => done(pick.size ? [...pick] : null);
    };
    ask(); box.classList.remove('hidden');
  }
  /** What a set of stones does together, line by line. */
  stoneLines(ids) {
    const S = stoneSum(this.data, ids), L = []; if (S.rest < 1) L.push($t('{0}% less time between waves', Math.round((1 - S.rest) * 100))); if (S.heroHp) L.push($t('Monsters have {0}% more health for every hero', Math.round(S.heroHp * 100)));
    if (S.every) L.push(S.every > 1 ? $t('An extra boss every {0} waves', S.every) : $t('An extra boss in every wave')); if (S.shooters) L.push($t('Only monsters that shoot')); if (S.shy) L.push($t('Monsters ignore heroes')); if (S.noTowers) L.push($t('No towers can be built')); if (S.few < 1) L.push($t('{0}% of the monsters, each with {1}% more health', Math.round(S.few * 100), Math.round(S.foeHp * 100))); if (S.storm) L.push($t('Lightning strikes; monsters resist {0}% of lightning damage', Math.round(S.lightning * 100))); if (S.bandits) L.push($t('{0}% more monsters, all of them bandits', Math.round(S.bandits * 100))); if (S.gem) L.push($t('{0}% chance of an extra gem from every monster', +(S.gem * 100).toFixed(1))); return L;
  }
  stoneNames(ids) { const n = {}; for (const id of ids) n[id] = (n[id] || 0) + 1; return Object.entries(n).map(([id, k]) => `${(this.data.items[id] || {}).name}${k > 1 ? ` ×${k}` : ''}`).join(', '); }

    renderTowers() {
    this.refreshWallets();
    const tabs = [{ id: 'all', name: $t('All towers') }, ...sorted(this.data.towers).filter((t) => !t.prestige).map((t) => ({ id: t.id, name: t.name.replace(' Tower', '').replace(/(.)塔$/, '$1'), icon: t.icon })), { id: 'prestige', name: $t('Prestige'), icon: 'art/icons/set/crown.svg' }];
    $('tower-tabs').innerHTML = tabs.map((t) => `<button class="tab${t.id === this.towerTab ? ' active' : ''}" data-tab="${t.id}">${t.icon ? iconHtml(t.icon, '') + ' ' : ''}${esc(t.name)}</button>`).join('');
    $('tower-tabs').querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { this.towerTab = b.dataset.tab; this.selTowerNode = null; if (b.dataset.tab === 'all') this.towerEvo = false; this.renderTowers(); }));
    { const row = $('tower-tabs'), on = row.querySelector('.active'); if (on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2; } // v64: the row can be pushed sideways
    const pr = this.towerTab === 'prestige'; $('prestige-box').classList.toggle('hidden', !pr); $('towers-tree').classList.toggle('prestige', pr); if (pr) { this.renderPrestige(); return; } $('towers-tree').classList.remove('tree-open');
    this.renderTree('towers');
  }

  /* ---- v63: prestige towers */

  /** A number of a prestige tower's "show" list as text. S: its worked-out numbers (none: as in its file). */
  prestigeValue(def, q, S) {
    const A = def.attack || def.power || {}, dmg = S ? S.damage : A.damage || 0, v = Math.min(q.most || Infinity, (q.key === '@damage' ? dmg : S ? S.p[q.key] : (A.p || {})[q.key]) * (S && q.by === 'power' ? S.power : S && q.by === 'aoe' ? S.aoe : 1)), n = (x, k = 1) => String(Number(x.toFixed(k)));
    switch (q.unit) { case '%': return `${n(v * 100, 0)}%`; case '%.': return `${n(v * 100, 1)}%`; case '+%': return `+${n(v * 100, 0)}%`; case '%/s': return `${n(v * dmg)}/s`; case '*': return n(v * dmg, 0); case 'x': return `×${n(v)}`; case '°': return `${n(v, 0)}°`; case 's': case 'm': return `${n(v)} ${q.unit}`; default: return n(v); }
  }
  /** Its rows for a table: what everybody has, then its own. */
  prestigeRows(def, S) {
    const A = def.attack || {}, D = this.data, rows = [], W = A.damage ? A : null; if (W) { const ty = W.damageType || 'physical'; rows.push([$t('Damage'), `${(S ? S.damage : W.damage).toFixed(1)} ${typeIcon(D, ty)} ${typeName(D, ty)}`]); }
    const also = (A.also || (def.power || {}).also || []); if (also.length) rows.push([$t('Also deals'), also.map((g) => `${typeIcon(D, g.type)} +${Math.round(g.share * 100)}% ${typeName(D, g.type)}`).join(' · ')]);
    const rate = S ? S.rate : A.rate || (def.power || {}).rate; if (rate) rows.push([$t('Rate'), rate < 0.5 ? $t('every {0} s', (1 / rate).toFixed(1)) : `${rate.toFixed(2)}/s`]);
    const range = S ? (A.type === 'nova' ? S.radius : S.range) : A.range; if (range) rows.push([$t('Range'), `${range.toFixed(1)} m`]);
    for (const q of def.show || []) rows.push([esc(q.name), this.prestigeValue(def, q, S)]); return rows;
  }
  /** The 36 of them side by side, the open ones bright. A tap opens the tower's own tree over them (v64); the tab at its side puts it away and brings it back. */
  renderPrestige() {
    const D = this.data, P = this.P, L = sorted(D.towers).filter((t) => t.prestige), need = prestigeNeed(D), have = {}, box = $('prestige-box'); for (const t of sorted(D.towers)) if (!t.prestige) have[t.id] = treeGems(D, P, t.id); this.prGems = have;
    const cur = D.towers[this.prestigeSel] || L.find((t) => prestigeOpen(D, P, t)) || L[0], bar = (id) => `<i style="width:${Math.min(100, (have[id] / need) * 100)}%;background:${D.towers[id].color}"></i>`; this.prestigeSel = cur.id;
    const top = box.scrollTop; box.innerHTML = L.map((t) => `<button class="bg-cell${t.id === cur.id ? ' sel' : ''}${prestigeOpen(D, P, t) ? '' : ' poor'}" data-k="${t.id}" aria-label="${esc(t.name)}"><canvas></canvas><span class="pr-pts"></span><span class="pr-bars">${t.prestige.map(bar).join('')}</span><span class="pr-name">${prestigeOpen(D, P, t) ? '' : '🔒 '}${esc(t.name)}</span></button>`).join(''); box.scrollTop = top;
    box.querySelectorAll('.bg-cell').forEach((b) => b.addEventListener('click', () => { if (this.prestigeSel !== b.dataset.k) this.selTowerNode = null; this.prestigeSel = b.dataset.k; box.querySelectorAll('.bg-cell').forEach((q) => q.classList.toggle('sel', q === b)); this.game.sfx('click'); this.prestigeTree(true); }));
    $('pr-pull').onclick = () => { this.game.sfx('click'); this.prestigeTree(!this.prOpen); }; this.prestigeTree(!!this.prOpen);
  }
  /** Slides the picked tower's tree in, or back to the side. */
  prestigeTree(open) {
    this.prOpen = open; $('towers-tree').classList.toggle('tree-open', open); $('pr-pull').innerHTML = `<span>›</span><b>${open ? $t('Close') : $t('Skill tree')}</b>`;
    if (open) { this.renderTree('towers'); return; }
    const info = $('tower-node-info'); info.innerHTML = this.prestigeHtml(this.data.towers[this.prestigeSel]); this.wirePrestige(info);
    const cells = [...$('prestige-box').querySelectorAll('.bg-cell')]; for (const c of cells) c.querySelector('.pr-pts').textContent = primaryPoints(this.data, this.P, c.dataset.k) || ''; this.game.preview.grid(cells.map((c) => [c.firstElementChild, c.dataset.k]));
  }
  wirePrestige(info) { info.querySelectorAll('.pr-parent').forEach((b) => b.addEventListener('click', () => { this.towerTab = b.dataset.tab; this.selTowerNode = null; this.towerEvo = false; this.renderTowers(); })); }
  /** What a prestige tower does and costs for this player now, and what it still asks for. short: beside a node of its tree. */
  prestigeHtml(t, short) {
    const D = this.data, P = this.P, need = prestigeNeed(D), have = this.prGems, open = prestigeOpen(D, P, t), w = towerNumbers(D, P, t.id), price = towerPrice(D, P, t), of = t.prestige.map((id) => towerPrice(D, P, D.towers[id])), more = Math.round((price / Math.max(1, of[0] + of[1]) - 1) * 100);
    return `<h3>${iconHtml(t.icon, '')} ${esc(t.name)}</h3>${short ? '' : `<div class="desc">${esc(t.description)}</div>`}${short && open ? '' : `<div class="pr-need"><b>${open ? $t('✓ Unlocked: it stands in the building panel, after the other towers.') : $t('🔒 Spend {0} gems in each of these two tower trees:', need)}</b>${t.prestige.map((id) => `<button class="pr-parent" data-tab="${id}"><span>${iconHtml(D.towers[id].icon, '')} ${esc(D.towers[id].name)}</span><span class="pr-track"><i style="width:${Math.min(100, (have[id] / need) * 100)}%;background:${D.towers[id].color}"></i></span><span>${Math.min(have[id], 9999)}/${need}</span></button>`).join('')}</div>`}` +
      `<div class="tstats">${[[$t('Price'), `🪙 ${price} <small>(${of.join(' + ')}${more ? ` ${more > 0 ? '+' : '−'}${Math.abs(more)}%` : ''})</small>`], [$t('Health'), String(Math.round(w.maxHp))], ...this.prestigeRows(t, w.S)].map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div><div class="muted">${$t('It costs as much as both its parents together, and every point in its own tree makes it dearer.')}</div>` +
      (short ? `<div class="desc">${esc(t.description)}</div>` : '') + `<div class="muted">${$t('It learns from both trees: half of the points you have in each count for it, and all of the points in “All towers”.')}</div><div class="tower-base"><b>${$t('Energy stone upgrades (during a run):')}</b><ul>${(t.specials || []).map((s) => `<li>${iconHtml(s.icon, '')} ${esc(s.name)}: ${esc(s.description)}</li>`).join('')}</ul></div>`;
  }
  /** Whose tree the towers page shows: the tab, or the picked prestige tower. */
  get treeOf() { return this.towerTab === 'prestige' ? this.prestigeSel : this.towerTab; }

  /** v67: is an evolution tree being shown? Only the normal towers have one: “All towers” and the prestige towers do not. */
  get evoOn() { return !!this.towerEvo && this.towerTab !== 'prestige' && this.towerTab !== 'all'; }

  /** Over a tower's tree: switch between its primary tree and its evolution tree. */
  evoSwitchHtml() {
    const D = this.data, id = this.treeOf, pt = this.towerTab === 'prestige' && D.towers[id]; if (pt) return `<div class="tree-switch pr-title">${iconHtml(pt.icon, '')} <b>${esc(pt.name)}</b> <small>🪙 ${towerPrice(D, this.P, pt)}</small></div>`;
    if (id === 'all' || !Object.values(D.towertree).some((n) => n.tree === id && n.evolution)) return '';
    const need = evolutionGate(D), have = primaryPoints(D, this.P, id), open = have >= need, evo = evolutionPoints(D, this.P, id);
    return `<div class="tree-switch"><button class="tab${this.towerEvo ? '' : ' active'}" data-evo="0">${$t('Primary')} <small>${$t('{0} pts', have)}</small></button><button class="tab evo${this.towerEvo ? ' active' : ''}${open ? '' : ' shut'}" data-evo="1">${$t('⚡ Evolution')} <small>${open ? $t('{0} pts', evo) : `🔒 ${have}/${need}`}</small></button></div>` +
      (this.towerEvo && !open ? `<div class="evo-gate">${$t('🔒 The {0} evolution tree opens at', esc(D.towers[id].name))} <b>${need}</b> ${$t('points in its primary tree (you have {0}). Its upgrades are wilder, and every point makes these towers look stronger.', have)}</div>` : '');
  }

  /** The hero tree's branches for the current class: [{ id, name, icon, root, nodes, spent }] (game.json "heroBranches" gives the order). */
  heroBranches() {
    const D = this.data, P = this.P;
    const active = this.heroTab === 'active';
    const all = Object.values(D.skilltree).filter((n) => (!n.classes || n.classes.includes(P.classId)) && (n.tab === 'active') === active);
    const order = active ? activeOrder(D, P, P.classId) : (D.game.heroBranches || []).map((b) => b.id);
    const kindOf = (id) => { const n = all.find((x) => x.branch === id) || {}; return n.movement ? 'move' : n.aura ? 'aura' : 'skill'; };
    const rankOf = (id) => (kindOf(id) === 'move' ? -1 : ((order.indexOf(id) + 1) || 99)); // the dodge first, then the player's own order (auras too, v12)
    const ids = [...new Set(all.map((n) => n.branch || 'other'))].sort((a, b) => rankOf(a) - rankOf(b));
    return ids.map((id) => {
      const nodes = all.filter((n) => (n.branch || 'other') === id);
      const meta = active ? { name: (D.skills[id] || {}).name || id, icon: (D.skills[id] || {}).icon || '✦' } : (D.game.heroBranches || []).find((b) => b.id === id) || { name: id, icon: '•' };
      const root = nodes.find((n) => !(n.requires || []).length) || nodes[0];
      if (id === 'attack' && !active) { const b = D.skills[weaponAttack(D, P.classId, P)]; if (b && schoolOf(b) === 'spell') return { id, name: b.name, icon: b.icon || meta.icon, root, nodes, kind: 'tree', spent: nodes.reduce((a, n) => a + (P.hero[n.id] || 0), 0) }; } // v24: a caster's basic attack is a spell: the branch carries its name
      return { id, name: meta.name, icon: meta.icon, root, nodes, kind: active ? kindOf(id) : 'tree', spent: nodes.reduce((a, n) => a + (P.hero[n.id] || 0), 0) };
    });
  }

  renderTree(treeKey) {
    const D = this.data, P = this.P;
    const table = treeKey === 'hero' ? D.skilltree : D.towertree;
    let nodes, branches = null;
    if (treeKey === 'hero') {
      branches = this.heroBranches();
      if (!branches.some((b) => b.id === this.heroBranch)) this.heroBranch = branches[0] && branches[0].id;
      const br = branches.find((b) => b.id === this.heroBranch);
      nodes = br ? br.nodes : [];
    } else {
      // towers (v9): like the hero trees, each root heads a branch; the roots sit in a column and picking one opens its branch
      const all = Object.values(table).filter((n) => n.tree === this.treeOf && !!n.evolution === this.evoOn);
      const ids = [...new Set(all.map((n) => n.branch || n.id))];
      branches = ids.map((id) => {
        const bn = all.filter((n) => (n.branch || n.id) === id), root = table[id] && bn.includes(table[id]) ? table[id] : bn[0];
        return { id, name: root.name, icon: root.icon, root, nodes: bn, spent: bn.reduce((a, n) => a + (P.towers[n.id] || 0), 0) };
      }).sort((a, b) => (a.root.pos[1] - b.root.pos[1]) || (a.root.pos[0] - b.root.pos[0]));
      const bk = `${this.treeOf}:${this.evoOn}`;
      if (this.towerBranchKey !== bk || !branches.some((b) => b.id === this.towerBranch)) { this.towerBranchKey = bk; this.towerBranch = branches[0] && branches[0].id; }
      const br = branches.find((b) => b.id === this.towerBranch);
      nodes = br ? br.nodes : [];
    }
    const view = $(treeKey === 'hero' ? 'hero-tree-view' : 'tower-tree-view');
    const info = $(treeKey === 'hero' ? 'hero-node-info' : 'tower-node-info');
    const selKey = treeKey === 'hero' ? 'selHeroNode' : 'selTowerNode';
    // hero: the first node of every branch in a column; picking one opens its branch
    if (treeKey === 'towers') {
      const col = $('tower-branches');
      const shut = this.evoOn && this.evoSwitchHtml().includes('evo-gate');
      col.innerHTML = shut ? '' : branches.map((b) => {
        const n = b.root, rk = P.towers[n.id] || 0, c = canLearn(D, P, 'towers', n), gem = D.materials[n.cost.gem] || {};
        const cls = ['node', 'root', rk >= maxOf(n) ? 'max' : rk > 0 ? 'has' : '', c.ok ? 'can' : 'avail'].join(' ');
        return `<div class="branch${b.id === this.towerBranch ? ' on' : ''}" data-branch="${b.id}"><div class="${cls}">${iconHtml(n.icon, '•')}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${rk}${maxOf(n) < Infinity ? '/' + n.maxPoints : ''}</span></div><div class="bname">${esc(b.name)}<small>${b.spent ? `${b.spent} pt${b.spent > 1 ? 's' : ''}` : $t('{0} skills', b.nodes.length)}</small></div></div>`;
      }).join('');
      col.querySelectorAll('[data-branch]').forEach((el) => el.addEventListener('click', () => {
        const b = branches.find((x) => x.id === el.dataset.branch);
        this.towerBranch = b.id; this.selTowerNode = b.root.id; this.renderTree('towers');
      }));
      { // v18: grouped by the gem the branch is paid in
        const byGem = new Map();
        for (const b of shut ? [] : branches) { const g = b.root.cost.gem, m = D.materials[g] || {}; if (!byGem.has(g)) byGem.set(g, { icon: iconHtml(m.icon, ''), name: $t('{0} skills', m.name || g), items: [] }); byGem.get(g).items.push({ id: b.id, icon: b.root.icon, name: b.root.name, sub: b.nodes.length > 1 ? $t('{0} skills', b.nodes.length) : '', pts: b.spent }); }
        this.branchIndex('towers-tree', [...byGem.values()], this.towerBranch, (id) => { const b = branches.find((x) => x.id === id); if (!b) return; this.towerBranch = b.id; this.selTowerNode = b.root.id; this.renderTree('towers'); });
      }
    }
    if (treeKey === 'hero') {
      const col = $('hero-branches');
      const active = this.heroTab === 'active', slots = active ? heroActives(D, P, P.classId) : [];
      col.innerHTML = branches.map((b) => {
        const n = b.root, rk = P.hero[n.id] || 0, c = canLearn(D, P, 'hero', n), gem = D.materials[n.cost.gem] || {};
        const cls = ['node', 'root', rk >= maxOf(n) ? 'max' : rk > 0 ? 'has' : '', c.ok ? 'can' : 'avail'].join(' ');
        const slot = slots.indexOf(b.id), need = active ? weaponNeed(D, P, P.classId, D.skills[b.id]) : '';
        const extra = active && b.kind === 'move' ? `<div class="slotno">${$t('Dodge button')}</div>${need ? `<div class="need">🔒 ${esc(needShort(need))}</div>` : ''}` : active && b.kind === 'aura' ? `${this.auraOnes().includes(b.id) ? `<div class="slotno">${$t('Aura ✓')}</div>` : `<div class="slotno muted">${$t('Aura')}</div>`}${need ? `<div class="need">🔒 ${esc(needShort(need))}</div>` : ''}<div class="order-btns"><button data-mv="-1" title="${$t('Move up')}">▲</button><button data-mv="1" title="${$t('Move down')}">▼</button></div>` : active ? `${slot >= 0 ? `<div class="slotno">${$t('Button {0}', slot + 1)}</div>` : ''}${need ? `<div class="need">🔒 ${esc(needShort(need))}</div>` : ''}<div class="order-btns"><button data-mv="-1" title="${$t('Move up')}">▲</button><button data-mv="1" title="${$t('Move down')}">▼</button></div>` : '';
        return `<div class="branch${b.id === this.heroBranch ? ' on' : ''}" data-branch="${b.id}"><div class="${cls}">${iconHtml(n.icon || b.icon)}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${rk}${maxOf(n) < Infinity ? '/' + n.maxPoints : ''}</span></div><div class="bname">${esc(b.name)}<small>${b.spent ? `${b.spent} pt${b.spent > 1 ? 's' : ''}` : ''}</small></div>${extra}</div>`;
      }).join('');
      col.querySelectorAll('[data-branch]').forEach((el) => el.addEventListener('click', (e) => {
        if (e.target.closest('.order-btns')) return;
        const b = branches.find((x) => x.id === el.dataset.branch);
        this.heroBranch = b.id; this.selHeroNode = b.root.id; this.renderTree('hero');
      }));
      if (active) this.wireSkillOrder(col, branches.filter((b) => b.kind === 'skill' || b.kind === 'aura').map((b) => b.id));
      { // v18: every branch, grouped (actives: dodge, auras, summons, then by damage type)
        const groups = new Map(), add = (k, name, it, icon) => { if (!groups.has(k)) groups.set(k, { name, icon, items: [] }); groups.get(k).items.push(it); };
        const order = ['move', 'aura', 'summon', ...TYPES, 'support', 'tree'];
        for (const b of branches) {
          const sk = D.skills[b.id] || {}, it = { id: b.id, icon: b.root.icon || b.icon, name: b.name, sub: b.nodes.length > 1 ? $t('{0} skills', b.nodes.length) : '', pts: b.spent };
          if (!active) add('tree', $t('Passive trees'), it);
          else if (b.kind === 'move') add('move', $t('Dodge'), it);
          else if (b.kind === 'aura') add('aura', $t('Auras'), it);
          else if (/^summon_|^effigy/.test(b.id) || sk.summon) add('summon', $t('Summons'), it);
          else if (sk.damageType) add(sk.damageType, $t('{0} skills', typeName(D, sk.damageType)), it, typeIcon(D, sk.damageType));
          else add('support', $t('Songs & support'), it);
        }
        const list = [...groups.entries()].sort((a, b) => ((order.indexOf(a[0]) + 1) || 50) - ((order.indexOf(b[0]) + 1) || 50)).map((e) => e[1]);
        this.branchIndex('hero-tree', list, this.heroBranch, (id) => { const b = branches.find((x) => x.id === id); if (!b) return; this.heroBranch = b.id; this.selHeroNode = b.root.id; this.renderTree('hero'); });
      }
    }
    const minX = Math.min(...nodes.map((n) => n.pos[0])), minY = Math.min(...nodes.map((n) => n.pos[1]));
    const ox = nodes.length ? minX : 0, oy = nodes.length ? minY : 0;
    const px = (n) => n.pos[0] - ox, py = (n) => n.pos[1] - oy;
    const maxX = Math.max(0, ...nodes.map(px)), maxY = Math.max(0, ...nodes.map(py));
    const small = window.innerHeight < 520 || window.innerWidth < 700, GX = small ? 78 : 92, GY = small ? 80 : 92; // closer together on phones: bigger trees fit better
    const W = maxX * GX + 70, H = maxY * GY + 70;
    const ranks = P[treeKey];
    const inView = new Set(nodes.map((n) => n.id));
    let lines = '';
    for (const n of nodes) for (const r of n.requires || []) {
      const m = table[r]; if (!m || !inView.has(r)) continue;
      const on = (ranks[r] || 0) > 0;
      lines += `<line x1="${px(m) * GX + 35}" y1="${py(m) * GY + 35}" x2="${px(n) * GX + 35}" y2="${py(n) * GY + 35}" stroke="${on ? '#d9a640' : '#3a4152'}" stroke-width="${on ? 4 : 3}" />`;
    }
    const z = this.treeZoom();
    const inUse = treeKey === 'hero' ? heroAttack(D, P, P.classId) : null;
    let html = (treeKey === 'towers' ? this.evoSwitchHtml() : '') + this.zoomHtml() + `<div class="tree-sizer" style="width:${(W + 40) * z}px;height:${(H + 40) * z}px"><div class="tree-inner${treeKey === 'towers' && this.towerEvo ? ' evo' : ''}" style="width:${W}px;height:${H}px;transform:scale(${z})"><svg width="${W}" height="${H}">${lines}</svg>`;
    for (const n of nodes) {
      const rk = ranks[n.id] || 0, c = canLearn(D, P, treeKey, n), gem = D.materials[n.cost.gem] || {};
      const reqOk = (n.requires || []).every((r) => (ranks[r] || 0) > 0);
      const using = n.unlockAttack && n.unlockAttack === inUse;
      const cls = ['node', rk >= maxOf(n) ? 'max' : rk > 0 ? 'has' : '', c.ok ? 'can' : reqOk ? 'avail' : 'locked', this[selKey] === n.id ? 'sel' : '', n.unlockAttack ? 'form' : '', using ? 'using' : ''].join(' ');
      html += `<div class="${cls}" data-node="${n.id}" style="left:${px(n) * GX + 35}px;top:${py(n) * GY + 35}px" title="${esc(n.name)}">${iconHtml(n.icon, '•')}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${using ? $t('in use') : `${rk}${maxOf(n) < Infinity ? '/' + n.maxPoints : ''}`}</span></div>`;
    }
    html += '</div></div>';
    const vkey = treeKey === 'hero' ? `${this.heroTab}:${this.heroBranch}` : `${this.treeOf}:${this.towerEvo}:${this.towerBranch || ''}`;
    view.innerHTML = html;
    if (view.dataset.vkey !== vkey) { view.dataset.vkey = vkey; view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); setTimeout(() => view.classList.remove('enter'), 300); }
    view.querySelectorAll('.node').forEach((el) => el.addEventListener('click', () => { this[selKey] = el.dataset.node; this.renderTree(treeKey); }));
    this.wireZoom(view, treeKey);
    view.querySelectorAll('[data-evo]').forEach((b) => b.addEventListener('click', () => { this.towerEvo = b.dataset.evo === '1'; this.selTowerNode = null; this.renderTree(treeKey); }));
    if (!this[selKey] || !table[this[selKey]] || !nodes.includes(table[this[selKey]])) this[selKey] = nodes.length ? (nodes.find((n) => !(n.requires || []).length) || nodes[0]).id : null;
    const n = this[selKey] && table[this[selKey]];
    let ih = '';
    if (n) {
      const rk = ranks[n.id] || 0, c = canLearn(D, P, treeKey, n), gem = D.materials[n.cost.gem] || {};
      // attack forms: pick which one the hero uses (the branch's first node is the weapon's own attack)
      const formId = treeKey === 'hero' ? (n.unlockAttack || (n.branch === 'attack' && !(n.requires || []).length ? weaponAttack(D, P.classId, P) : null)) : null;
      let extra = '';
      if (treeKey === 'hero' && n.tab === 'active') {
        const sk = D.skills[n.branch];
        if (sk) {
          const need = (sk.weapon || []).map((k) => (Object.values(D.items).filter((i) => i.kind === k).sort((a, b) => (a.minDropLevel || 1) - (b.minDropLevel || 1))[0] || { name: $t(WEAPON_TAGS[k] || k) }).name);
          const why = weaponNeed(D, P, P.classId, sk);
          const slot = heroActives(D, P, P.classId).indexOf(sk.id);
          if (n.movement || n.aura) { // v10: the class dodge skill and the auras
            const pts = (k) => { let v = 0; for (const m of Object.values(D.skilltree)) if (m.branch === sk.id) for (const e of m.effects || []) if (e.stat === `skill_${sk.id}_${k}`) v += e.perPoint * (P.hero[m.id] || 0); return v; };
            const notNeed = sk.weaponNot ? $t('Not with a {0}', orList(sk.weaponNot.map((k) => $t(WEAPON_TAGS[k] || k)))) : '';
            const needTxt = need.length ? $t('Needs: {0}{1}', esc(orList(need)), why ? (' ' + $t('(not held: change it in the Inventory)')) : ' ✔') : notNeed ? `${notNeed}${why ? (' ' + $t('(change it in the Inventory)')) : ' ✔'}` : $t('Needs no weapon');
            if (n.movement) {
              const cost = (sk.mana || 0) * factor(pts('mana') + mastery(heroStats(D, P, P.classId), sk).cost), cd = sk.cooldown * factor(pts('cooldown'));
              extra = `<div class="form-card"><b>${iconHtml(sk.icon, '')} ${esc(sk.name)}</b> <span class="muted">${$t('{0}s recharge · 🔷{1} mana', cd.toFixed(1), cost.toFixed(1))}</span><div class="weapon-need${why ? '' : ' ok'}">${needTxt}</div><div class="using-tag">${$t('On the dodge button{0}', why ? (' ' + $t('(a plain sidestep until then)')) : '')}</div><div class="muted">${esc(sk.description || '')}</div>${sk.damage ? this.schoolHtml(sk) : ''}</div>`;
            } else {
              const learned = (P.hero['act_' + sk.id] || 0) > 0, on = this.auraOnes().includes(sk.id), two = this.auraMax() > 1;
              const res = (sk.reserve || 0) + pts('reserve'), dr = (sk.drain || 0) + pts('drain');
              extra = `<div class="form-card"><b>${iconHtml(sk.icon, '')} ${esc(sk.name)}</b> <span class="muted">${$t('reserves 🔷{0} · drains 🔷{1}/s · radius {2} m', res.toFixed(0), dr.toFixed(2), ((sk.radius || 9) * (1 + pts('area'))).toFixed(1))}</span><div class="weapon-need${why ? '' : ' ok'}">${needTxt}</div>` +
                (learned ? `<button class="btn${on ? ' primary' : ''}" id="aura-toggle">${on ? two ? $t('✔ One of your two songs (tap to drop it)') : $t('✔ This is your aura (tap to turn it off)') : two ? $t('Sing this one') : $t('Use this aura')}</button><div class="muted">${$t('{0} In battle the aura button (key {1}) turns it on and off.', two ? $t('You can have two songs at once; a third takes the place of the first.') : $t('One aura at a time.'), esc((P.settings.keys.aura || 'v').toUpperCase()))}</div>` : `<div class="muted">${$t('Learn it to use it.')}</div>`) + '</div>';
            }
          } else
          extra = `<div class="form-card"><b>${iconHtml(sk.icon, '')} ${esc(sk.name)}</b> <span class="muted">${$t('{0}{1}s recharge · 🔷{2} mana', sk.damage ? `${$t('{0} · {1} dmg ·', esc($t(sk.damageType || 'physical')), sk.damage)} ` : '', sk.cooldown, sk.mana || 0)}</span>` + this.skillTagsHtml(sk) +
            (fromBack(D, P, P.classId, sk) ? `<div class="muted">${$t('Drawn from your back: full strength, but you walk slower until it is put away.')}</div>` : '') +
            `<div class="weapon-need${why ? '' : ' ok'}">${need.length ? $t('Needs: {0}{1}', esc(orList(need)), why ? (' ' + $t('(not held: change it in the Inventory)')) : ' ✔') : $t('Needs no weapon')}</div>` +
            (grantedSkills(D, P).includes(sk.id) && !P.hero['act_' + sk.id] ? `<div class="using-tag">${$t('Granted by your {0}: no need to learn it (learn it to upgrade it)', esc((Object.values(D.items).find((it) => it.grantSkill === sk.id) || {}).name || $t('item')))}</div>` : '') +
            (n.gateTri ? `<div class="muted">${$t('Summoning points spent: {0} · next point needs {1}', summonPoints(D, P, n.id), n.gateTri * ((P.hero[n.id] || 0) + 1) * ((P.hero[n.id] || 0) + 2) / 2)}</div>` : '') +
            (slot >= 0 ? `<div class="using-tag">${$t('On button {0}', slot + 1)}</div>` : '') + this.assignHtml(sk, why) + '</div>';
        }
      }
      if (formId && D.skills[formId]) {
        const f = D.skills[formId], has = attackForms(D, P, P.classId).includes(formId), using = heroAttack(D, P, P.classId) === formId;
        extra = `<div class="form-card"><b>${iconHtml(f.icon, '')} ${esc(f.name)}</b> <span class="muted">${$t('{0} · {1} dmg · {2}/s · 🔷{3} mana', esc($t(f.damageType || 'physical')), f.damage, (1 / f.cooldown).toFixed(1), f.mana || 0)}</span>` + this.schoolHtml(f) +
          (using ? `<div class="using-tag">${$t('✔ Your attack now')}</div>` : has ? `<button class="btn" id="use-attack">${$t('Use this attack')}</button>` : `<div class="muted">${$t('Learn it to use it.')}</div>`) + '</div>';
      }
      let first = ''; if (n.id === 'mv_sanct_step' && rk > 0) first = `<div class="form-card">${P.noStep ? `<div class="muted">${$t('Off: when you press the dodge button again, the cross comes back to you, as before.')}</div><button class="btn" id="use-step">${$t('Use Grace Descending')}</button>` : `<div class="using-tag">${$t('✔ On: press the dodge button again and you go to the cross')}</div><button class="btn ghost" id="use-step">${$t('Do not use it')}</button>`}</div>`; // v80
      const evoNote = n.evolution ? `<div class="desc evo-note">${$t('⚡ Evolution: every point here also makes your {0}s look a little stronger.', esc((D.towers[n.tree] || {}).name || n.tree))}</div>` : '';
      ih = `<h3>${iconHtml(n.icon, '')} ${esc(n.name)}</h3>${first}<div class="desc">${esc(n.description || '')}</div>${evoNote}${extra}<div class="muted">${$t('Points {0}{1}', rk, maxOf(n) < Infinity ? ' / ' + n.maxPoints : (' ' + $t('(no limit)')))}</div>` +
        (rk < maxOf(n) ? (c.free ? `<div class="cost" style="color:var(--gold)">${$t('Free starting point: costs no gems')}</div>` : `<div class="cost">${$t('Next point:')} <span style="color:${gem.color}">${iconHtml(gem.icon, '♦')} ${c.cost} ${esc(gem.name || n.cost.gem)}</span> <span class="muted">${$t('(you have {0})', P.gems[n.cost.gem] || 0)}</span></div>`) : '') +
        (c.ok ? `<div class="learn-row"><button class="btn primary" id="learn-btn">${$t('Learn')}</button>${this.learnMany(treeKey, n, 5) > 1 ? `<button class="btn" id="learn5-btn">+${this.learnMany(treeKey, n, 5)}</button>` : ''}</div>` : `<div class="why">${esc(say(c.reason))}</div>`) +
        ((n.requires || []).length ? `<div class="muted">${$t('Requires: {0}', n.requires.map((r) => esc((table[r] || {}).name || r)).join(', '))}</div>` : '');
    } else ih = `<div class="muted">${$t('Tap a node to see what it does. Every wave you clear gives everyone one random gem. Enchanted monsters (glowing, tougher, more common on higher difficulty and later waves) each drop one more: the gem of their element. Gems are kept forever.')}</div>`;
    const pt = treeKey === 'towers' && this.towerTab === 'prestige' ? D.towers[this.treeOf] : null; // v64
    if (pt) { const e = (k) => ((n && n.effects) || []).find((x) => x.stat === k), a = e('buildCostPct'), b = e('upgradeCostPct'); if (a) ih += `<div class="muted">${$t('Each point also makes this tower {0}% dearer to build and {1}% dearer to upgrade.', +(a.perPoint * 100).toFixed(1), +(((b || {}).perPoint || 0) * 100).toFixed(1))}</div>`; }
    else if (treeKey === 'towers' && this.towerTab !== 'all') ih += this.towerInfoHtml(D.towers[this.towerTab]);
    // v12: refund only this node (and what hangs on it), for gold
    let rPlans = null;
    if (n && (ranks[n.id] || 0) > 0) {
      const all = refundPlan(D, P, treeKey, n, false), one = refundPlan(D, P, treeKey, n, true);
      rPlans = { all, one };
      const gemTxt = (pl) => Object.entries(pl.gems).map(([g, v]) => `${iconHtml((D.materials[g] || {}).icon, '♦')}${v}`).join(' ');
      const extra = all.points.length > 1 ? `<div class="muted">${$t('Also refunds {0} skill{1} that need{2} it: {3}.', all.points.length - 1, all.points.length > 2 ? 's' : '', all.points.length > 2 ? '' : 's', all.points.slice(1).map(([id]) => esc((table[id] || {}).name || id)).join(', '))}</div>` : '';
      const have = Math.floor(P.gold || 0);
      ih += `<div class="refund-box"><b>${$t('Refund')}</b> <span class="muted">${$t('(you have 🪙{0}; after a battle, gold above your starting amount goes home with you)', have)}</span>${extra}<div class="refund-btns">` +
        (ranks[n.id] > 1 ? `<button class="btn ghost tiny" id="refund-one"${have < one.gold ? ' disabled' : ''}>${$t('1 point: back {0} for 🪙{1}', gemTxt(one), one.gold)}</button>` : '') +
        `<button class="btn ghost tiny" id="refund-all"${have < all.gold ? ' disabled' : ''}>${$t('{0}: back {1} for 🪙{2}', ranks[n.id] > 1 ? $t('All {0} points', ranks[n.id]) : $t('This skill'), gemTxt(all), all.gold)}</button></div></div>`;
    }
    info.innerHTML = pt ? (prestigeOpen(D, P, pt) ? ih + '<hr>' + this.prestigeHtml(pt, true) : this.prestigeHtml(pt, true) + '<hr>' + ih) : ih; if (pt) this.wirePrestige(info);
    const at = info.querySelector('#aura-toggle');
    if (at && n) at.addEventListener('click', () => { const id = n.branch; let L = this.auraOnes(), had = L.includes(id); L = had ? L.filter((x) => x !== id) : [...L, id].slice(-this.auraMax()); P.aura = L[0] || null; P.aura2 = L[1] || null; P.auraOn = !!P.aura; saveProfile(P); this.toast(L.length > 1 ? andList(L.map((x) => D.skills[x].name)) : P.aura ? $t('{0} is your aura', D.skills[P.aura].name) : $t('No aura'), P.aura ? $t('It starts on in battle; the aura button turns it off and on') : '', 1.8); this.renderTree(treeKey); });
    info.querySelectorAll('[data-assign]').forEach((b) => b.addEventListener('click', () => {
      const id = n.branch, k = +b.dataset.assign, L = assignSkill(D, P, P.classId, id, k); if (!L) return;
      this.saveSkillOrder(L); this.toast(`${D.skills[id].name}: ${$t('Button {0}', k + 1)}`, '', 1.4); this.game.sfx('click');
    }));
    const us = info.querySelector('#use-step'); if (us) us.addEventListener('click', () => { P.noStep = !P.noStep; saveProfile(P); this.game.sfx('click'); this.renderTree(treeKey); });
    const ua = info.querySelector('#use-attack');
    if (ua) ua.addEventListener('click', () => {
      const id = n.unlockAttack || weaponAttack(D, P.classId, P);
      P.attackForm = { ...(P.attackForm || {}), [P.classId]: id }; saveProfile(P);
      this.toast($t('{0} is your attack now', D.skills[id].name), '', 1.6); this.renderTree(treeKey);
    });
    const lb = info.querySelector('#learn-btn');
    if (lb) lb.addEventListener('click', () => {
      const before = this.setupStep();
      if (!learn(D, P, treeKey, n)) return;
      this.refreshWallets(); this.renderTree(treeKey); this.game.sfx('levelup');
      const after = this.setupStep();
      if (before !== after) { if (after) setTimeout(() => this.goSetup(after), 500); else { this.toast($t('All set!'), $t('Press Play to start your first battle'), 3); setTimeout(() => this.show('title'), 900); } }
    });
    const l5 = info.querySelector('#learn5-btn');
    if (l5) l5.addEventListener('click', () => { let k = 0; while (k < 5 && canLearn(D, P, treeKey, n).ok && !canLearn(D, P, treeKey, n).free && learn(D, P, treeKey, n)) k++; this.refreshWallets(); this.renderTree(treeKey); this.game.sfx('levelup'); });
    if (treeKey === 'towers' && !pt && this.towerTab !== 'all') this.game.preview.show($('tw-preview'), 'tower', this.towerTab);
    for (const [bid, key] of [['refund-one', 'one'], ['refund-all', 'all']]) {
      const b = info.querySelector('#' + bid); if (!b || !rPlans) continue;
      b.addEventListener('click', () => {
        const pl = rPlans[key];
        const names = pl.points.map(([id, f, t]) => `${(table[id] || {}).name || id} (${f} → ${t})`).join(', ');
        if (!confirm($t('Refund {0} for {1} gold?', names, pl.gold))) return;
        if (!doRefund(D, P, treeKey, pl)) { this.toast($t('Not enough gold'), $t('After a battle, gold above your starting amount goes home with you'), 1.8); return; }
        this.refreshWallets(); this.renderTree(treeKey); this.toast($t('Refunded'), `−🪙${pl.gold}`, 1.4);
      });
    }
  }

  /** v40: "put this skill on button 1-6": each button shows what it holds now; the two skills change places. */
  assignHtml(sk, why) {
    const D = this.data, P = this.P; if (!learnedActives(D, P).includes(sk.id)) return `<div class="muted">${$t('Learn it to put it on a button.')}</div>`;
    if (why) return `<div class="muted">${$t('You can put it on a button once you hold the weapon.')}</div>`;
    const A = heroActives(D, P, P.classId);
    return `<div class="assign"><b>${$t('Put it on')}</b><div class="assign-row">${[0, 1, 2, 3, 4, 5].map((k) => { const at = D.skills[A[k]], me = A[k] === sk.id; return `<button class="assign-btn${me ? ' on' : ''}" data-assign="${k}"${me || k >= A.length ? ' disabled' : ''} title="${at ? esc(at.name) : $t('Learn more skills first')}"><span class="a-ic">${at ? iconHtml(at.icon, '★') : ''}</span><small>${me ? '✔ ' : ''}${$t('Button {0}', k + 1)}</small></button>`; }).join('')}</div>${A.length > 1 ? `<div class="muted">${$t('The skill that is there now takes its place.')}</div>` : ''}</div>`;
  }

  /** Active skills: the player's own order (the buttons in a skill's description, or ▲ ▼), saved per class. The top learned ones go on the buttons. */
  saveSkillOrder(list) { const P = this.P; P.skillOrder = { ...(P.skillOrder || {}), [P.classId]: list }; saveProfile(P); this.renderTree('hero'); }
  wireSkillOrder(col, list) {
    col.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = b.closest('[data-branch]').dataset.branch, i = list.indexOf(id), j = i + +b.dataset.mv;
      if (i < 0 || j < 0 || j >= list.length) return;
      const L = list.slice(); [L[i], L[j]] = [L[j], L[i]]; this.saveSkillOrder(L);
    }));
  }

  treeZoom() { return Math.min(1.6, Math.max(0.4, +(this.P.settings.treeZoom || 1))); }
  zoomHtml() { return `<div class="tree-zoom-pin"><div class="tree-zoom"><button class="btn tiny" data-zoom="-1" title="${$t('Zoom out')}">−</button><span>${Math.round(this.treeZoom() * 100)}%</span><button class="btn tiny" data-zoom="1" title="${$t('Zoom in')}">+</button></div></div>`; }

  /** Zoom a tree: the − / + buttons, Ctrl + mouse wheel, or two fingers. Keeps the point under the fingers / mouse in place. */
  setTreeZoom(view, z, cx, cy) {
    const old = this.treeZoom();
    z = Math.min(1.6, Math.max(0.4, z));
    if (Math.abs(z - old) < 0.001) return;
    const r = view.getBoundingClientRect();
    const fx = cx === undefined ? r.width / 2 : cx - r.left, fy = cy === undefined ? r.height / 2 : cy - r.top;
    const sx = (view.scrollLeft + fx) / old, sy = (view.scrollTop + fy) / old;
    this.P.settings.treeZoom = Math.round(z * 100) / 100;
    const inner = view.querySelector('.tree-inner'), sizer = view.querySelector('.tree-sizer');
    if (inner && sizer) {
      const W = parseFloat(inner.style.width), H = parseFloat(inner.style.height);
      inner.style.transform = `scale(${z})`; sizer.style.width = `${(W + 40) * z}px`; sizer.style.height = `${(H + 40) * z}px`;
    }
    const lab = view.querySelector('.tree-zoom span'); if (lab) lab.textContent = `${Math.round(z * 100)}%`;
    view.scrollLeft = sx * z - fx; view.scrollTop = sy * z - fy;
    clearTimeout(this.zoomSaveT); this.zoomSaveT = setTimeout(() => saveProfile(this.P), 600);
  }

  wireZoom(view) {
    view.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => this.setTreeZoom(view, this.treeZoom() * (+b.dataset.zoom > 0 ? 1.2 : 1 / 1.2))));
    if (view.dataset.zoomWired) return;
    view.dataset.zoomWired = '1';
    view.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); this.setTreeZoom(view, this.treeZoom() * (e.deltaY > 0 ? 1 / 1.1 : 1.1), e.clientX, e.clientY); }, { passive: false });
    const pts = new Map(); let pinch = 0;
    view.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    view.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && pinch > 0) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d > 0) { this.setTreeZoom(view, this.treeZoom() * (d / pinch), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; }
      }
    });
    const end = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; };
    view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  }

  /** How many points (up to `most`) the gems on hand would buy for a node right now (free starting points are learned one at a time). */
  learnMany(treeKey, n, most) {
    const D = this.data, P = this.P, c0 = canLearn(D, P, treeKey, n);
    if (!c0.ok || c0.free) return 0;
    const ranks = P[treeKey], have = P.gems[n.cost.gem] || 0, rk = ranks[n.id] || 0;
    let k = 0, spent = 0;
    while (k < most && rk + k < maxOf(n)) { const c = nodeCost(n, rk + k); if (spent + c > have) break; spent += c; k++; }
    return k;
  }

  towerInfoHtml(t) {
    if (!t) return '';
    const A = t.attack;
    const stats = A && A.type === 'heal' ? $t('Heals {0}% + {1} · Range {2} m · {3}/s', Math.round(A.heal * 100), A.healFlat, A.range, A.rate) : A ? $t('Damage {0} · Range {1} m · {2}/s', A.damage, A.range, A.rate) : `${$t('Health {0}, +{1}% per gold level', t.hp, Math.round(((t.upgrades.hp || {}).perLevel || 0) * 100))}`;
    return `<div class="preview-box" id="tw-preview"></div><div class="tower-base"><b>${iconHtml(t.icon, '')} ${esc(t.name)}</b> — ${esc(t.description)}<br>${$t('Cost {0} gold · {1}', t.cost, stats)}<br><b>${$t('Energy stone upgrades (during a run):')}</b><ul>${(t.specials || []).map((s) => `<li>${iconHtml(s.icon, '')} ${esc(s.name)}: ${esc(s.description)}</li>`).join('')}</ul></div>`;
  }

  /* ------------------------------------------------------------ settings */

  renderSettings() {
    const S = this.P.settings;
    // v12: settings in tabs
    const TABS = {
      gameplay: [$t('Gameplay'), [
        ['_lang', `🌐 ${$t('Language')}`, 'lang'],
        ['autoAttack', $t('Auto attack'), 'check', '', $t('The hero attacks the nearest enemy in reach by itself.')],
        ['backArm', $t('Nun: fight with the weapon on her back'), 'check', '', $t('While her great cross stands in the ground, she takes the bow (or another weapon) from her back for her attacks. Off: bare hands.')],
        ['slowInMenus', $t('Slow time in the tower panel'), 'check', '', $t('Solo: the game slows down while the build / upgrade panel is open.')],
        ['buildGrid', $t('Building panel as a grid'), 'check', '', $t('Shows only the models of the towers, side by side, with the name and the price of the one you picked on top. Off: a list with descriptions.')],
        ['menuSpeed', $t('Game speed in the tower panel'), 'select', [[0.1, $t('Almost stopped')], [0.25, $t('Quarter')], [0.5, $t('Half')]]],
        ['levelUpPause', $t('Pause for level-up choices'), 'check', '', $t('Solo: the game waits while the roguelike level-up grid is open.')],
        ['northArrow', $t('North marker on the field'), 'check', '', $t('A small N at the edge of the screen pointing north, like the wave markers.')],
        ['gateArrows', $t('Next-wave gate markers'), 'check', '', $t('Arrows at the edge of the screen towards the gates the next wave comes from.')],
        ['damageNumbers', $t('Damage numbers'), 'check'],
        ['healthBars', $t('Monster health bars'), 'check', '', $t('Bars over hurt monsters.')],
      ]],
      display: [$t('Display'), [
        ['theme', `🎨 ${$t('Menu style')}`, 'select', THEMES.map(([k, n]) => [k, $t(n)])],
        ['lines', $t('Comic outlines'), 'select', [['off', $t('Off')], ['soft', $t('Soft')], ['normal', $t('Normal')], ['bold', $t('Bold')]]],
        ['brightness', $t('Comic brightness'), 'select', [[0.84, $t('Low')], [1, $t('Normal')], [1.18, $t('High')], [1.38, $t('Very high')]]],
        ['minimap', $t('Minimap'), 'check', '', $t('The whole map in the corner. Tap it: bigger, then a see-through map over the screen, then small again. On a keyboard: Tab.')],
        ['minimapNorth', $t('North on the minimap'), 'check', '', $t('An N on the minimap\'s edge (the map turns with the camera).')],
        ['showGrid', $t('Show the tile grid under the mouse'), 'check'],
        ['portalNotice', $t('Notice after the wave 10 boss'), 'check', '', $t('Explains that the ways in can be destroyed. Off: only a short line at the top.')],
        ['hudScale', $t('Battle button size'), 'select', [[0.85, $t('Small')], [1, $t('Normal')], [1.15, $t('Large')], [1.3, $t('Extra large')]]],
        ['fullscreen', $t('Full screen'), 'check', '', $t('Go full screen at the first tap (not on iPhone, where pages cannot; add the game to the home screen instead).')],
      ]],
      speed: [$t('Performance'), [
        ['fpsLimit', $t('FPS limit'), 'select', [['auto', $t('Automatic (60 on phones)')], [30, $t('30 FPS (coolest)')], [60, $t('60 FPS')], [0, $t('No limit')]]],
        ['autoQuality', $t('Automatic quality'), 'check', '', $t('Lowers resolution and effects by itself when the game runs slowly or the phone gets too hot to keep up.')],
        ['showFps', $t('Show FPS'), 'check', '', $t('A small line at the bottom: FPS, milliseconds of work, monsters, resolution.')],
        ['look', $t('Graphics'), 'select', [['comic', $t('Comic')], ['light', $t('Comic light (faster)')], ['classic', $t('Classic (fastest)')]], $t('Comic: ink outlines, painted ground, drawn smoke, and trees that open up in front of your hero.')],
        ['effects', $t('Effects'), 'select', [['basic', $t('Basic')], ['full', $t('Full')]], $t('Full: air lines behind arrows, healing sparkles, slashes, ice, embers, footstep dust and more. Works with every look.')],
        ['renderScale', $t('Resolution'), 'select', [[0.5, $t('Low (fastest)')], [0.75, $t('Medium')], [1, $t('Full')]]],
        ['particles', $t('Particles'), 'select', [[0.35, $t('Few')], [0.7, $t('Some')], [1, $t('All')]]],
        ['shadows', $t('Shadows'), 'check', '', $t('Turn off for more speed on old phones.')],
        ['skyShadows', $t('Cloud and bird shadows'), 'check', '', $t('Cloud shadows drift slowly over the land, and now and then a few birds fly over. (Birds need Shadows on.)')],
        ['critters', $t('Small animals'), 'check', '', $t('Butterflies, birds, rabbits, fireflies and bats turn up now and then; cats and dogs live in the village. Only for looks.')],
        ['lamps', $t('Light sources'), 'check', '', $t('Dark caves lit by camp fires, lanterns, towers and spells. Off: the caves are bright everywhere, as before.')],
        ['spinItems', $t('Turning items'), 'check', '', $t('Items turn slowly in the bag, on the body and in their card. Off: still pictures.')],
      ]],
      audio: [$t('Audio'), [
        ['sound', $t('Sound volume'), 'range', 0, 1, 0.05],
        ['music', $t('Music volume'), 'range', 0, 1, 0.05],
        ['steps', $t('Footsteps'), 'check', '', $t('You hear the heroes walk: boots thump, high heels click.')],
      ]],
      controls: [$t('Controls'), [
        ['gamepad', $t('Controller'), 'check', '', $t('Use a connected game controller (Xbox, PlayStation, Switch Pro and most others).')],
        ['padRumble', $t('Controller vibration'), 'check', '', $t('A short rumble when your hero is hit (where the browser supports it).')],
        ['tilt', $t('Tilt the camera'), 'check', '', $t('Two fingers up or down (apart or together: zoom). Mouse: hold the wheel and move, or Shift and the wheel. Keys: see below.')],
        ['padDeadzone', $t('Stick dead zone'), 'select', [[0.1, $t('Small')], [0.2, $t('Normal')], [0.3, $t('Large')]]],
      ]],
      saves: [`💾 ${$t('Saved game')}`, []],
      other: [$t('Other'), [
        ['unlockAll', $t('Unlock all regions and difficulties'), 'check', '', $t('For testing: every region can be played, at any difficulty from 1, and every prestige tower can be built. It needs a password.')],
      ]],
    };
    const tab = TABS[this.setTab] ? this.setTab : 'gameplay';
    let html = `<div class="tabs set-tabs">${Object.entries(TABS).map(([k, [n]]) => `<button class="tab${k === tab ? ' active' : ''}" data-stab="${k}">${n}</button>`).join('')}</div><div class="set-list">`;
    for (const [k, label, type, a, b, c] of TABS[tab][1]) {
      let ctl = '';
      const v = S[k] === undefined ? DEFAULT_SETTINGS[k] : S[k];
      if (type === 'lang') ctl = this.langSelect(this.settingsReturn === 'pause');
      else if (type === 'range') ctl = `<input type="range" data-k="${k}" min="${a}" max="${b}" step="${c}" value="${v}">`;
      else if (type === 'check') ctl = `<input type="checkbox" data-k="${k}" ${v !== false && v ? 'checked' : ''}>`;
      else ctl = `<select data-k="${k}">${a.map(([o, n]) => `<option value="${o}" ${(typeof o === 'string' ? v : Number(v)) === o ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
      const note = type === 'check' ? b : type === 'lang' ? (this.settingsReturn === 'pause' ? $t('Not during a battle: change it from the title screen.') : $t('The game starts again in the new language. Nothing is lost.')) : '';
      html += `<div class="set-row"><label>${label}${note ? `<small>${note}</small>` : ''}</label>${ctl}</div>`;
    }
    const keyName = (k) => (k === ' ' ? $t('Space') : k === 'escape' ? 'Esc' : !k ? '—' : k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1));
    if (tab === 'controls') {
      html += `<div class="set-row keys"><label>${$t('Keyboard')}<small>${$t('Click a key, then press the new one. Arrow keys always move too. Touch: thumb stick on the left, buttons on the right.')}</small></label><div class="keygrid">${KEY_ACTIONS.map(([k, n]) => `<span>${$t(n)}</span><button class="btn keybtn" data-key="${k}">${keyName(S.keys[k])}</button>`).join('')}</div></div>`;
      const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
      html += `<div class="set-row keys"><label>${$t('Controller buttons')}<small>${pads.length ? $t('Connected: {0}', esc(pads[0].id.replace(/\(.*\)/, '').trim())) : $t('No controller found yet: connect one and press any button.')}</small></label><div class="keygrid pad-map">${[
        [$t('Left stick'), $t('Move')], [$t('A / Cross'), $t('Dodge')], [$t('X / Square'), $t('Skill 1')], [$t('Y / Triangle'), $t('Skill 2')], [$t('B / Circle'), $t('Skill 3')], [$t('RB / R1'), $t('Turn the skill ring')], [$t('LB / L1'), $t('Aura on / off')],
        [$t('LT / L2'), $t('Health potion')], [$t('RT / R2'), $t('Mana potion')], [$t('D-pad ← →'), $t('Turn the view')], [$t('D-pad ↑'), $t('Next wave')], [$t('D-pad ↓'), $t('Repair all')], [$t('Back / Select'), $t('Build mode (A builds in front of you, LB / RB pick the tower, B leaves)')],
        [$t('Start / Options'), $t('Pause')], [$t('In menus'), $t('Stick or D-pad moves, A presses, B goes back')]].map(([b, a]) => `<span>${a}</span><b class="padkey">${b}</b>`).join('')}</div></div>`;
    }
    if (tab === 'saves') html += this.savesHtml();
    if (tab === 'other') html += `<div class="set-row"><label>${$t('Reset all progress')}<small>${$t('Deletes every gem, tree point and record of this hero in this browser.')}</small></label><button class="btn danger" id="reset-btn">${$t('Reset')}</button></div>`;
    html += '</div>';
    $('settings-body').innerHTML = html;
    $('settings-body').querySelectorAll('[data-stab]').forEach((b) => b.addEventListener('click', () => { this.setTab = b.dataset.stab; this.renderSettings(); }));
    this.wireLang($('settings-body')); if (tab === 'saves') this.wireSaves();
    $('settings-body').querySelectorAll('[data-k]').forEach((el) => el.addEventListener('input', () => {
      const k = el.dataset.k;
      if (k === 'unlockAll') { if (el.checked) { el.checked = false; this.askTestKey(el); return; } delete S.unlockKey; const box = $('test-key'); if (box) box.remove(); } // v72
      S[k] = el.type === 'checkbox' ? el.checked : el.tagName === 'SELECT' && Number.isNaN(Number(el.value)) ? el.value : Number(el.value);
      saveProfile(this.P);
      this.game.applySettings();
    }));
    $('settings-body').querySelectorAll('.keybtn').forEach((b) => b.addEventListener('click', () => {
      b.textContent = $t('press a key…'); b.classList.add('warn');
      this.game.input.capture = (k) => {
        if (k !== 'escape' || b.dataset.key === 'pause') { for (const [a, v] of Object.entries(S.keys)) if (v === k && a !== b.dataset.key) S.keys[a] = ''; S.keys[b.dataset.key] = k; } // a key does one thing
        saveProfile(this.P); this.game.applySettings(); this.renderSettings();
      };
    }));
    const rb = $('reset-btn');
    if (rb) rb.addEventListener('click', () => {
      if (!confirm($t('Delete all progress (gems, trees, records)?'))) return;
      const fresh = newProfile();
      for (const k of Object.keys(this.P)) delete this.P[k];
      Object.assign(this.P, fresh, { settings: { ...DEFAULT_SETTINGS } });
      saveProfile(this.P);
      this.game.applySettings();
      this.renderSettings();
    });
  }

  /** v72: the test setting only goes on with its password (js/testkey.js). */
  askTestKey(el) {
    let box = $('test-key'); if (box) { $('test-pw').focus(); return; }
    box = document.createElement('div'); box.id = 'test-key'; box.className = 'set-row sv'; box.innerHTML = `<label>${$t('Password for the test setting')}<small id="test-msg"></small></label><div class="sv-line"><span class="sv-pw"><input id="test-pw" type="password" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${$t('Password')}"></span><button class="btn primary" id="test-ok">${$t('Turn on')}</button></div>`;
    el.closest('.set-row').after(box); const S = this.P.settings, go = () => { const key = testKey($('test-pw').value); if (!isTestKey(key)) { $('test-msg').textContent = $t('That is not the password.'); $('test-pw').select(); return; } S.unlockKey = key; S.unlockAll = true; saveProfile(this.P); this.game.applySettings(); this.renderSettings(); };
    $('test-ok').addEventListener('click', go); $('test-pw').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); }); $('test-pw').focus();
  }

  /* ------------------------------------------------------------ v46: saved game to a file and back */

  savesHtml() {
    const busy = this.settingsReturn === 'pause', n = saveList().list.filter((e) => e.name || (e.id === this.P.saveId && this.P.name)).length;
    const pw = (id) => `<span class="sv-pw"><input id="${id}" type="text" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${$t('Password (up to 20 characters)')}"><button class="btn tiny" data-eye="${id}" title="${$t('Show or hide the password')}">👁</button></span>`;
    return `${this.driveHtml(busy)}<div class="set-row sv"><label>${$t('Export saved game')}<small>${$t('All your heroes ({0}) with their gems, trees, items and opened maps, and your settings, in one file. Keep it safe, or take it to another device. Any password works; empty means no password. A forgotten password cannot be recovered.', n)}</small></label>
      <div class="sv-line">${pw('sv-pw1')}<button class="btn primary" id="sv-file">${$t('⬇ Save file')}</button><button class="btn" id="sv-copy">${$t('📋 Copy as text')}</button></div><div id="sv-lock" class="sv-lock"></div></div>
      <div class="set-row sv"><label>${$t('Import saved game')}<small>${busy ? $t('Not during a battle: do it from the title screen.') : $t('Pick a save file (or paste its text), type its password and press Open. You then choose what happens to the heroes on this device.')}</small></label>
      ${busy ? '' : `<div class="sv-line"><button class="btn" id="sv-pick">${$t('📂 Choose file')}</button><button class="btn" id="sv-paste">${$t('📋 Paste text')}</button>${pw('sv-pw2')}<button class="btn primary" id="sv-open">${$t('Open')}</button><input id="sv-in" type="file" class="hidden"></div>
      <textarea id="sv-text" class="hidden" rows="2" spellcheck="false" placeholder="${$t('Paste the text of the save here')}"></textarea><div id="sv-msg" class="sv-msg"></div>`}</div>`;
  }

  /** From the small cloud button: to the page of the saved game. */
  openSaves() { this.setTab = 'saves'; if (this.game.state === 'play') this.game.openVillageScreen('settings'); else this.show('settings'); }

  /** v69: the same save in the player's own Google Drive. */
  driveHtml(busy) {
    if (!(this.data.game.cloud || {}).google) return '';
    const no = cloudBlocked(), at = cloudNote().at;
    return `<div class="set-row sv"><label>☁ Google Drive<small>${no === 'offline-file' ? $t('Only on the website: Google does not allow signing in from the offline file. Use export and import below.') : no ? $t('Google does not allow signing in inside this app. Open the game in Chrome or Safari, or use export and import below.') : $t('Keeps all your heroes, items and settings in your own Google Drive, to go on playing on another device. The game sees nothing else in your Drive.')}${!no && busy ? ' ' + $t('Loading is not possible during a battle.') : ''}</small></label>
      ${no ? '' : `<div class="sv-line"><button class="btn primary" id="gd-save">${$t('Save to Drive')}</button>${busy ? '' : `<button class="btn" id="gd-load">${$t('Load from Drive')}</button>`}<button class="btn tiny" id="gd-other">${$t('Other account')}</button></div><div class="sv-lock${at ? '' : ' warn'}">${at ? $t('Last saved or loaded on this device: {0}', new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })) : $t('Not used on this device yet.')}</div><label class="gd-auto"><input type="checkbox" id="gd-auto"${cloudAuto() ? ' checked' : ''}><span>${$t('Save automatically')}<small>${$t('After every battle, and in the village about once a minute when something has changed. Google wants a fresh sign-in now and then: a small ☁ button appears when it is time. This is set for each device on its own.')}</small></span></label><div id="gd-msg" class="sv-msg"></div>`}</div>`;
  }

  wireDrive() {
    if (!$('gd-save')) return;
    const id = this.data.game.cloud.google, box = $('gd-msg'), btns = ['gd-save', 'gd-load', 'gd-other'].map($).filter(Boolean), clear = () => { if ($('sv-msg')) $('sv-msg').innerHTML = ''; };
    const msg = (s, bad) => { box.innerHTML = s; box.classList.toggle('warn', !!bad); box.scrollIntoView({ block: 'nearest' }); };
    const WHY = { offline: $t('No connection to Google. Check the internet and try again.'), popup: $t('The browser held back the sign-in window. Press the button once more, or allow pop-ups for this site.'), closed: $t('The sign-in window was closed. Nothing was changed.'), denied: $t('Google was not allowed to keep the save. Try again and tick the box for the game\'s own data.'), again: $t('The sign-in has run out. Press the button once more.'), full: $t('Your Google Drive is full.'), 'api-off': $t('The Google Drive API is not switched on for this game.'), newer: $t('This save is from a newer version of the game: update the game first.'), file: $t('The save in Drive cannot be read.'), password: $t('The save in Drive cannot be read.') };
    const run = (job, other) => async () => {
      clear(); msg($t('Connecting to Google…')); btns.forEach((b) => { b.disabled = true; });
      const auto = this.game.autosave; for (let i = 0; auto && auto.busy && i < 100; i++) await new Promise((r) => setTimeout(r, 200)); if (auto) auto.busy = true; // (never two saves at the same time)
      try { await signIn(id, other); await job(); } catch (e) { console.warn('Google Drive:', e); if (box.isConnected) msg(WHY[e.message] || $t('Google Drive did not answer as expected ({0}).', esc(e.message)), true); }
      if (auto) auto.busy = false; btns.forEach((b) => { b.disabled = false; });
    };
    const put = async (f) => {
      msg($t('Saving…')); const q = saveSig(this.P), text = await makeSave(this.P, this.data.game.version || '', ''); await cloudWrite(f, text, JSON.parse(text).made); noteSig(q.sig, q.n);
      if (box.isConnected) this.renderSettings(); this.toast($t('Saved to Google Drive'), $t('On another device: Settings, Saved game, Load from Drive.'), 4);
    };
    const save = async () => {
      if (!heroSaves(this.P).heroes.length) { msg($t('There is no hero to save yet.'), true); return; }
      const f = await cloudFind(); if (!f || f.made === cloudNote().made) { await put(f); return; }
      // the save there comes from somewhere else: never write over it unasked
      let g = null; try { g = await openSave(await cloudRead(f), ''); } catch (e) { if (!['file', 'newer', 'password'].includes(e.message)) throw e; }
      msg(`<p>${$t('There is already another save in your Drive.')}</p>${g ? this.saveListHtml(g) : `<p>${$t('It cannot be read by this version of the game.')}</p>`}<div class="sv-line"><button class="btn danger" id="gd-over">${$t('Replace it with this device')}</button>${g && $('gd-load') ? `<button class="btn primary" id="gd-take">${$t('Load it here instead')}</button>` : ''}<button class="btn" id="gd-no">${$t('Cancel')}</button></div>`);
      $('gd-over').addEventListener('click', run(() => put(f))); $('gd-no').addEventListener('click', () => msg('')); if ($('gd-take')) $('gd-take').addEventListener('click', () => this.saveChoice(g, msg, () => setCloudNote(f.made)));
    };
    const load = async () => {
      const f = await cloudFind(); if (!f) { msg($t('There is no saved game in this Google Drive yet. Press "Save to Drive" on the device you played on, with the same Google account.'), true); return; }
      msg($t('Opening…')); const g = await openSave(await cloudRead(f), ''); this.saveChoice(g, msg, () => setCloudNote(f.made));
    };
    $('gd-save').addEventListener('click', run(save)); if ($('gd-load')) $('gd-load').addEventListener('click', run(load));
    $('gd-other').addEventListener('click', run(async () => msg($t('Signed in. Now press save or load.')), true));
    $('gd-auto').addEventListener('change', (e) => { setCloudAuto(e.target.checked); if (e.target.checked) run(save)(); });
    if (cloudNote().at) loadGoogle().catch(() => { /* it is tried again when a button is pressed */ });
  }

  wireSaves() {
    this.wireDrive();
    const root = $('settings-body'), ver = this.data.game.version || '', msg = (s, bad) => { if ($('gd-msg')) $('gd-msg').innerHTML = ''; $('sv-msg').innerHTML = s; $('sv-msg').classList.toggle('warn', !!bad); $('sv-msg').scrollIntoView({ block: 'nearest' }); };
    root.querySelectorAll('.sv-pw input').forEach((el) => el.addEventListener('input', (e) => { if (!e.isComposing && el.value !== cleanPassword(el.value)) el.value = cleanPassword(el.value); })); // (counted in characters, not in bytes)
    const lock = () => { const on = $('sv-pw1').value.length > 0; $('sv-lock').classList.toggle('warn', !on); $('sv-lock').textContent = on ? $t('🔒 Encrypted with this password: without it, neither the file nor the copied text can be read or imported.') : $t('⚠ No password: anyone who has the file or the copied text can import it.'); }; // v47
    lock(); $('sv-pw1').addEventListener('input', () => setTimeout(lock));
    root.querySelectorAll('[data-eye]').forEach((b) => b.addEventListener('click', () => { const el = $(b.dataset.eye); el.type = el.type === 'text' ? 'password' : 'text'; }));
    const make = async (b) => { b.disabled = true; try { return await makeSave(this.P, ver, $('sv-pw1').value); } catch (e) { console.warn('save file:', e); this.toast($t('The save could not be made'), e.message, 4); return ''; } finally { b.disabled = false; } };
    $('sv-file').addEventListener('click', async (e) => {
      const text = await make(e.currentTarget); if (!text) return;
      const d = new Date(), two = (x) => String(x).padStart(2, '0'), name = `HTM-save-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.txt`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      this.toast($t('Saved game exported'), $t('{0} is in your downloads. If no file appears, use "Copy as text".', name), 5);
    });
    $('sv-copy').addEventListener('click', async (e) => {
      const text = await make(e.currentTarget); if (!text) return; let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch (err) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { ok = document.execCommand('copy'); } catch (e2) { /* old browser */ } t.remove(); }
      this.toast(ok ? $t('Copied') : $t('The browser does not allow copying'), ok ? $t('Paste it into a note or a message to yourself.') : $t('Use "Save file".'), 4);
    });
    if (!$('sv-pick')) return;
    let text = '';
    const open = async () => {
      if (!$('sv-text').classList.contains('hidden')) text = $('sv-text').value;
      if (!text.trim()) { msg($t('Choose a file or paste the text first.'), true); return; }
      msg($t('Opening…')); let g; const pass = $('sv-pw2').value;
      try { g = await openSave(text, pass); } catch (e) {
        msg(e.message === 'password' ? (pass ? $t('Wrong password, or the file is damaged.') : $t('This save has a password: type it and press Open.')) : e.message === 'newer' ? $t('This save is from a newer version of the game: update the game first.') : $t('This is not a saved game of Heroes, Towers, Monsters.'), true); return;
      }
      this.saveChoice(g, msg);
    };
    $('sv-open').addEventListener('click', open); $('sv-pw2').addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
    $('sv-pick').addEventListener('click', () => $('sv-in').click());
    $('sv-in').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('sv-text').classList.add('hidden'); text = f.size > 2e7 ? '-' : await f.text(); open(); });
    $('sv-paste').addEventListener('click', async () => { const t = $('sv-text'); t.classList.remove('hidden'); try { t.value = await navigator.clipboard.readText(); open(); } catch (e) { t.focus(); this.toast($t('Paste it into the box (long-press, Paste)'), '', 2); } });
  }

  saveListHtml(g) { const D = this.data, d = new Date(g.made), when = isNaN(d) ? '?' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); return `<b>${$t('Saved on {0}, game version {1}:', esc(when), esc(g.version || '?'))}</b><ul>${g.heroes.map((h) => `<li>${esc(h.data.name || '?')} · ${esc((D.classes[h.data.classId] || {}).name || '?')} · ${$t('best wave {0}', Number((h.data.totals || {}).bestWave) || 0)}</li>`).join('')}</ul>`; }

  /** What is in the opened save, and what to do with it. done: called when it has been taken in. */
  saveChoice(g, msg, done) {
    const here = saveList().list.filter((e) => e.name || (e.id === this.P.saveId && this.P.name)).length;
    msg(`${this.saveListHtml(g)}
      <div class="sv-line"><button class="btn primary" id="sv-add">${here ? $t('Add to my heroes') : $t('Load')}</button>${here ? `<button class="btn danger" id="sv-over">${$t('Replace everything here')}</button>` : ''}</div>${here ? `<small>${$t('Add: the heroes here stay as they are. Replace: all heroes on this device ({0}) and the settings are deleted first.', here)}</small>` : ''}`);
    const go = (replace) => {
      const r = addSaves(g, replace, this.P);
      if (!r) { msg($t('There is no room for it in this browser. Nothing was changed.'), true); return; }
      if (done) done(); if (r.reload) { location.reload(); return; }
      this.show('saves'); this.toast($t('Heroes added: {0}', r.added), r.same ? $t('{0} were here already, exactly the same.', r.same) : r.stash ? $t('Items for the stash: {0}', r.stash) : '', 4);
    };
    $('sv-add').addEventListener('click', () => go(!here));
    if ($('sv-over')) $('sv-over').addEventListener('click', () => { if (confirm($t('Delete all heroes on this device ({0}) and load those of the save ({1}) instead? This cannot be undone.', here, g.heroes.length))) go(true); });
  }

  /* ------------------------------------------------------------ the village (v13): merchant, wizard, tavern */

  /** A grid of items for the village screens. sel: uid; price(it) -> text; dim(it) -> true for greyed out. */
  tradeGrid(items, sel, price, dim) {
    const D = this.data;
    return items.map((it) => { const b = D.items[it.base] || {}, R = rarityOf(D, it.rarity); return `<div class="trade-item${sel === it.uid ? ' sel' : ''}${dim && dim(it) ? ' eq' : ''}" data-tuid="${it.uid}" style="border-color:${R.color}" title="${esc(it.name || b.name)}">${this.itemPic(b)}<small style="color:${R.color}">${esc(b.name || it.base)}</small>${price ? `<span class="price">${price(it)}</span>` : ''}</div>`; }).join('') || `<div class="muted">${$t('Nothing here.')}</div>`;
  }
  wornBy(uid) { const P = this.P, inv = ensureInventory(this.data, P); return Object.values(inv.equip).includes(uid) ? 'you' : mercWears(P, uid) ? 'merc' : ''; }

  /** v54: small buttons that show only one sort of gear. key: where the choice is kept (this[key]). */
  sortTabs(key, stones) { return `<div class="trade-tabs" data-sorts="${key}">${[['', $t('All')], ['weapon', $t('Weapons')], ['off', $t('Off hand, back')], ['armour', $t('Armour')], ['jewel', $t('Rings, charms')], ...(stones ? [['stone', $t('Mystic stones')]] : [])].map(([k, n]) => `<button class="btn tiny${(this[key] || '') === k ? ' on' : ''}" data-sort="${k}">${n}</button>`).join('')}</div>`; }
  sorted(items, key) { const k = this[key], D = this.data; return !k ? items : items.filter((it) => { const b = D.items[it.base] || {}, s = b.slot; return (b.mapStone ? 'stone' : s === 'mainHand' ? 'weapon' : s === 'offHand' || s === 'quiver' ? 'off' : s === 'ring' || s === 'charm' ? 'jewel' : 'armour') === k; }); }
  wireSorts(root, again) { root.querySelectorAll('[data-sort]').forEach((el) => el.addEventListener('click', () => { this[el.parentElement.dataset.sorts] = el.dataset.sort; again(); })); }

  /** v54: the shopkeeper: every piece of gear, plain, and one secret item a day that he keeps for a small fee. */
  renderShop() {
    const test = !!(this.P.settings || {}).unlockAll, tab3 = document.querySelector('#shop-tabs [data-side="unique"]'); tab3.classList.toggle('hidden', !test); // v80: every unique item for 1 gold, only with the test setting on
    const side = this.shopSide = this.shopSide === 'sell' ? 'sell' : this.shopSide === 'unique' && test ? 'unique' : 'buy'; document.querySelectorAll('#shop-tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.side === side)); // v65: buying and selling, each on its own
    const D = this.data, P = this.P, inv = ensureInventory(D, P), T = shopToday(D, P), stock = side === 'unique' ? uniqueStock(D) : plainStock(D), gold = P.gold || 0;
    this.refreshWallets(); const top = document.querySelector('#shop-body .trade-col'), keep = top && top.dataset.side === side ? top.scrollTop : 0;
    const sel = this.shopSel || null, secrets = [T.secret && { ...T.secret, today: true }, ...T.kept].filter(Boolean), dear = $t('Not enough gold.');
    const pick = sel && (sel.side === 'buy' ? stock.find((x) => x.uid === sel.uid) : sel.side === 'sell' || sel.side === 'got' ? inv.bag.find((x) => x.uid === sel.uid) : null), sec = sel && sel.side === 'secret' && secrets.find((x) => x.item.uid === sel.uid);
    const priceOf = (it) => (side === 'unique' ? 1 : buyPrice(D, it));
    let info = `<div class="muted">${side === 'unique' ? $t('For testing: every unique item, plain, for 1 gold. This page is only here while the test setting is on.') : side === 'buy' ? $t('Tap an item to see it. The shopkeeper sells every piece of gear, completely plain. After every mission that gets past wave 10 he has a new secret item: he does not say what it is, but the better it is, the more it costs.') : $t('Tap an item to see what he pays for it. What you or your mercenary wear is not shown: take it off first to sell it.')}</div>`;
    if (sec) {
      const p = sec.price, fee = keepPrice(D, p), say1 = p < 160 ? $t('"Nothing grand. But useful, I would say."') : p < 340 ? $t('"A decent piece, this one. You will not be sorry."') : p < 700 ? $t('"I had to look twice when they brought it to me."') : $t('"Not so loud! I have never had anything like it in this shop."');
      info = `<div class="secret-card"><div class="big">🎁</div><h3>${sec.today ? $t('Today\'s secret item') : $t('Put aside for you')}</h3><p>${say1}</p><div class="learn-row"><button class="btn primary" id="shop-secret"${gold >= p ? '' : ' disabled'}>${$t('Buy for 🪙{0}', p)}</button>${sec.today ? `<button class="btn" id="shop-keep"${gold >= fee ? '' : ' disabled'}>${$t('Keep it for me: 🪙{0}', fee)}</button>` : ''}</div>${gold >= p ? '' : `<div class="muted">${dear}</div>`}<div class="muted">${sec.today ? $t('It is gone after your next mission past wave 10. For the small fee he puts it under the counter until you buy it, at the same price.') : $t('It stays here until you buy it, however long it takes.')}</div></div>`;
    } else if (pick) {
      if (sel.side === 'buy') { const pr = priceOf(pick); info = this.itemCardHtml(pick, `<div class="learn-row"><button class="btn primary" id="shop-buy"${gold >= pr ? '' : ' disabled'}>${$t('Buy for 🪙{0}', pr)}</button></div>${gold >= pr ? '' : `<div class="muted">${dear}</div>`}`); }
      else { info = this.itemCardHtml(pick, `${sel.side === 'got' ? `<div class="muted">${$t('It is in your bag now.')}</div>` : ''}<div class="learn-row"><button class="btn" id="shop-sell">${$t('Sell for 🪙{0}', sellPrice(D, pick))}</button></div>`); }
    }
    const goods = side === 'unique' ? `<h3>${$t('Unique items (testing)')}</h3>${this.sortTabs('shopSort')}<div class="trade-grid" id="shop-buy-grid">${this.tradeGrid(this.sorted(stock, 'shopSort'), sel && sel.side === 'buy' ? sel.uid : null, () => '🪙1')}</div>` : side === 'buy' ? `<h3>${$t('Secret item of the day')}</h3><div class="trade-grid" id="shop-secrets">${secrets.map((x) => `<div class="trade-item secret${x.today ? '' : ' kept'}${sec && sec.item.uid === x.item.uid ? ' sel' : ''}" data-tuid="${x.item.uid}"><span class="ic">🎁</span><small>${x.today ? $t('Secret item') : $t('Kept for you')}</small><span class="price">🪙${x.price}</span></div>`).join('')}</div>${T.secret ? '' : `<div class="muted">${$t('Today\'s item is taken. He finds a new one after your next mission past wave 10.')}</div>`}<h3>${$t('Plain gear')}</h3>${this.sortTabs('shopSort')}<div class="trade-grid" id="shop-buy-grid">${this.tradeGrid(this.sorted(stock, 'shopSort'), sel && sel.side === 'buy' ? sel.uid : null, (it) => '🪙' + buyPrice(D, it))}</div>` : (() => {
      const L = bagNow(D, P).items.slice().sort((x, y) => sellPrice(D, y) - sellPrice(D, x));
      return `<h3>${$t('Your bag: {0} of {1} squares', ...bagUse(D, P))}</h3>${this.sortTabs('shopSort2', L.some((x) => (D.items[x.base] || {}).mapStone))}<div class="trade-grid" id="shop-sell-grid">${this.tradeGrid(this.sorted(L, 'shopSort2'), sel && sel.side === 'sell' ? sel.uid : null, (it) => '🪙' + sellPrice(D, it))}</div>`;
    })();
    $('shop-body').innerHTML = `<div class="trade-col" data-side="${side}">${goods}</div><div class="trade-info">${info}</div>`;
    const again = () => this.renderShop(), full = () => this.toast($t('Your bag is full'), $t('Sell something, or put it in the stash'), 1.8); document.querySelector('#shop-body .trade-col').scrollTop = keep;
    for (const [id, side] of [['shop-secrets', 'secret'], ['shop-buy-grid', 'buy'], ['shop-sell-grid', 'sell']]) if ($(id)) $(id).querySelectorAll('[data-tuid]').forEach((el) => el.addEventListener('click', () => { this.shopSel = { side, uid: el.dataset.tuid }; again(); }));
    this.wireSorts($('shop-body'), again); this.spin($('shop-body'));
    const on = (id, fn) => { if ($(id)) $(id).addEventListener('click', fn); };
    on('shop-buy', () => {
      const pr = priceOf(pick), it = rollItem(D, 1, { base: pick.base, plain: true }); if ((P.gold || 0) < pr) return; if (!bagAdd(D, P, it)) { full(); return; }
      P.gold -= pr; saveProfile(P); this.game.sfx('coin'); this.toast($t('Bought {0}', it.name), `−🪙${pr}`, 1.4); again();
    });
    on('shop-secret', () => { const p = sec.price, r = buySecret(D, P, sec.item.uid); if (!r.item) { this.toast(r.why, '', 1.8); return; } this.shopSel = { side: 'got', uid: r.item.uid }; this.game.sfx('levelup'); this.toast($t('It is: {0}!', r.item.name), `${rarityOf(D, r.item.rarity).label} · −🪙${p}`, 3.2); again(); });
    on('shop-keep', () => { const why = keepSecret(D, P); if (why) { this.toast(why, '', 1.8); return; } this.game.sfx('coin'); this.toast($t('Put aside for you'), '', 1.6); again(); });
    on('shop-sell', () => {
      const pr = sellPrice(D, pick);
      inv.bag = inv.bag.filter((x) => x.uid !== pick.uid); P.gold = (P.gold || 0) + pr;
      saveProfile(P); this.shopSel = null; this.game.sfx('coin'); this.toast($t('Sold {0}', pick.name || pick.base), `+🪙${pr}`, 1.4); again();
    });
  }

  /** v42: the wizard sets gems into items: new modifiers, more levels for them and for the item's own bonuses; and takes them off again. */
  renderWizard() {
    const D = this.data, P = this.P, inv = ensureInventory(D, P), kinds = gemKinds(D); this.refreshWallets();
    const rank = (it) => ({ you: 0, merc: 1 })[this.wornBy(it.uid)] ?? 2, items = inv.bag.filter((x) => !(D.items[x.base] || {}).mapStone).sort((a, b) => rank(a) - rank(b)); // (nothing can be set in a mystic stone)
    const it = items.find((x) => x.uid === this.wizSel) || items[0], keep = $('wiz-grid') ? $('wiz-grid').scrollTop : 0, keep2 = $('wiz-gem') ? $('wiz-gem').scrollTop : 0;
    if (!it) { $('wizard-body').innerHTML = `<div class="wiz-note"><div class="big">🔮</div><p>${$t('"Bring me something to work on, my friend."')}</p></div>`; return; }
    this.wizSel = it.uid; const L = itemLevels(D, it), spent = this.gemsFor(it), has = (g) => (P.gems || {})[g] || 0;
    const use = (g) => boostable(D, it, g).length || modsOf(D, it, g).length || modPool(D, it, g).length;
    if (!kinds.includes(this.wizGem) || !use(this.wizGem)) this.wizGem = kinds.find((g) => L[g]) || kinds.find(use) || kinds[0];
    const g = this.wizGem, gi = this.gemIcon(g), name = this.gemName(g), max = (D.game.items || {}).maxPerGem || 2;
    const btn = (act, arg, n, text) => `<button class="btn tiny${has(g) >= n ? ' primary' : ''}" data-wz="${act}" data-arg="${esc(arg)}"${has(g) >= n ? '' : ' disabled'}>${text} ${gi}${n}</button>`;
    const own = boostable(D, it, g).map((s) => `<div class="wz-row"><div><b>${esc(this.fxText({ ...s, value: s.value + s.step * s.lv }))}</b><small>${$t('boost {0} · each level {1}', s.lv, esc(this.fxText({ stat: s.stat, mode: s.mode, value: s.step }).split(' ')[0].replace(/^(?=\d)/, '+')))}</small></div>${btn('stat', s.stat, s.lv + 1, $t('Boost'))}</div>`).join('');
    const mods = modsOf(D, it, g), pool = modPool(D, it, g);
    const list = mods.map((m) => `<div class="wz-row"><div><b>${this.modText(m)}</b><small>${$t('level {0} · next: {1}', m.lv, this.modText({ ...m, lv: m.lv + 1 }))}</small></div>${btn('mod', m.id, m.lv + 1, $t('Raise'))}</div>`).join('');
    const fresh = mods.length >= max ? `<div class="muted">${$t('Two {0} modifiers: that is all an item can take. Raise them, or purify to start again.', esc(name))}</div>` : pool.length ? `<div class="wz-row"><div><b>${$t('New modifier')}</b><small>${$t('at random: {0}', pool.map((m) => this.modText({ id: m.id, lv: 1 })).join(' · '))}</small></div>${btn('new', '', 1, $t('Infuse'))}</div>` : `<div class="muted">${$t('No {0} modifier fits this item.', esc(name))}</div>`;
    const pur = ['mods', 'boost'].map((w) => { const c = purifyCost(D, it, g, w); if (!c.levels) return ''; const ok = (P.gold || 0) >= c.gold && Object.entries(c.gems).every(([q, n]) => has(q) >= n);
      return `<div class="wz-row"><div><b>${w === 'mods' ? $t('Remove all {0} modifiers', esc(name)) : $t('Undo the {0} boosts', esc(name))}</b><small>${$t('{0} level{1} · costs {2}', c.levels, c.levels > 1 ? 's' : '', Object.entries(c.gems).map(([q, n]) => `<span class="${has(q) < n ? 'low' : ''}">${this.gemIcon(q)}${n}</span>`).join(' '))} <span class="${(P.gold || 0) < c.gold ? 'low' : ''}">🪙${c.gold}</span></small></div><button class="btn tiny danger" data-wz="purify" data-arg="${w}"${ok ? '' : ' disabled'}>${$t('Purify')}</button></div>`; }).join('');
    $('wizard-body').innerHTML = `<div class="trade-col wz-items"><div class="trade-grid" id="wiz-grid">${this.tradeGrid(items, it.uid, (x) => ({ you: $t('worn'), merc: $t('mercenary') })[this.wornBy(x.uid)] || '')}</div></div><div class="trade-info wz-card">${this.itemCardHtml(it)}</div>` +
      `<div class="trade-info wz-gem" id="wiz-gem"><div class="wz-tabs">${kinds.map((q) => `<button class="wz-tab${q === g ? ' on' : ''}${use(q) ? '' : ' no'}" data-gem="${q}" title="${esc(this.gemName(q))}">${this.gemIcon(q)}<b>${has(q)}</b>${L[q] ? `<i>${L[q]}</i>` : ''}</button>`).join('')}</div>` +
      `<h3>${gi} ${esc(name)}</h3><div class="muted">${$t('{0} level{1} in this item · {2} spent in {3}{4}', L[g] || 0, L[g] === 1 ? '' : 's', spent[g] || 0, this.wornBy(it.uid) === 'merc' ? $t('the trees') : $t('your hero tree'), (L[g] || 0) > (spent[g] || 0) ? ` <span class="low">${$t('(not enough: it works only in part)')}</span>` : '')}</div>` +
      `${own ? `<h4>${$t('Its own bonuses')}</h4>${own}` : ''}<h4>${$t('Modifiers {0} / {1}', mods.length, max)}</h4>${list}${fresh}${pur ? `<h4>${$t('Purify')}</h4>${pur}` : ''}<div class="muted">${$t('A level costs as many gems as its number: 1, then 2 more, then 3 more.')}</div></div>`;
    $('wiz-grid').scrollTop = keep; $('wiz-gem').scrollTop = keep2;
    $('wiz-grid').querySelectorAll('[data-tuid]').forEach((el) => el.addEventListener('click', () => { this.wizSel = el.dataset.tuid; this.renderWizard(); }));
    $('wizard-body').querySelectorAll('[data-gem]').forEach((el) => el.addEventListener('click', () => { this.wizGem = el.dataset.gem; this.renderWizard(); }));
    $('wizard-body').querySelectorAll('[data-wz]').forEach((el) => el.addEventListener('click', () => {
      const w = el.dataset.wz, a = el.dataset.arg; let ok = false, text = '';
      if (w === 'new') { const m = infuseNew(D, P, it, g); ok = !!m; if (m) text = (D.modifiers[m.id].prefix || D.modifiers[m.id].suffix || '') + ': ' + modEffects(D, m).map((x) => this.fxText(x, m.id)).join(', '); }
      else if (w === 'mod') { ok = infuseMod(D, P, it, a); if (ok) { const m = it.mods.find((x) => x.id === a); text = modEffects(D, m).map((x) => this.fxText(x, m.id)).join(', '); } }
      else if (w === 'stat') { ok = infuseStat(D, P, it, a); const s = boostable(D, it).find((x) => x.stat === a); if (ok) text = this.fxText({ ...s, value: s.value + s.step * s.lv }); }
      else if (w === 'purify') { if (!confirm($t('{0} {1}? The gems in them are lost.', a === 'mods' ? $t('Remove all {0} modifiers from', name) : $t('Undo the {0} boosts of', name), it.name))) return; ok = purify(D, P, it, g, a); text = $t('Clean as new'); }
      this.game.sfx(ok ? 'levelup' : 'warning'); if (ok) this.toast(it.name, text, 1.8); this.renderWizard();
    }));
  }

  renderTavern() {
    const D = this.data, P = this.P, T = D.game.tavern || {};
    this.refreshWallets();
    const types = Object.values(D.mercenaries || {}).sort((a, b) => (a.order || 0) - (b.order || 0));
    const price = Math.round(T.hireBase || 150); // v70.1: always the same: a new mercenary is a blank page
    const sel = this.tavSel && D.mercenaries[this.tavSel] ? this.tavSel : (P.merc ? P.merc.type : types[0] && types[0].id);
    const M = P.merc, md = M && D.mercenaries[M.type];
    const mine = md ? `<div class="merc-card mine"><b>${iconHtml(md.icon, '')} ${esc(M.name)}</b><small class="muted">${$t('Your {0}', esc(md.name.toLowerCase()))}</small><div class="merc-skills">${[`<span class="msk">${md.basic ? `${iconHtml(md.basic.icon, '')} ${esc(md.basic.name)}` : ''}</span>`, ...mercSkillList(D, P).map((k) => `<span class="msk${k.empowered ? ' emp' : ''}">${iconHtml(k.icon, '')} ${esc(k.name)}${k.empowered ? ' 🌟' : ''}</span>`)].join('')}</div><div class="muted">${$t('Fights beside you in every battle and walks with you in the village. Gear and skills: 🛡 Mercenary.')}</div><div class="learn-row"><button class="btn" id="tav-gear">${$t('🎒 Gear')}</button><button class="btn" id="tav-tree">${$t('🌟 Skills')}</button><button class="btn danger" id="tav-dismiss">${$t('Dismiss')}</button></div></div>` : `<div class="muted">${$t('No mercenary yet.')}</div>`;
    const cards = types.map((t) => `<div class="merc-card${t.id === sel ? ' mine' : ''}" data-mt="${t.id}"><b>${iconHtml(t.icon, '')} ${esc(t.name)} <small class="muted">${esc(t.title || '')}</small></b>${t.id === sel ? '<div class="preview-box" id="tav-preview"></div>' : ''}<div class="desc">${esc(t.description || '')}</div><div class="muted">${$t('Uses: {0} · starts with {1}', esc((t.weapons || []).map((k) => $t(k)).join(', ')), esc((t.startItems || []).map((x) => (D.items[x] || {}).name || x).join(', ')))}</div>${t.id === sel ? `<button class="btn primary" id="tav-hire"${(P.gold || 0) < price ? ' disabled' : ''}>${$t('Hire for 🪙{0}', price)}</button>` : ''}</div>`).join('');
    $('tavern-body').innerHTML = `<div class="trade-col"><h3>${$t('Your mercenary')}</h3>${mine}<h3>${$t('For hire')}</h3><div class="merc-cards">${cards}</div></div>`;
    $('tavern-body').querySelectorAll('[data-mt]').forEach((el) => el.addEventListener('click', (e) => { if (e.target.closest('button')) return; this.tavSel = el.dataset.mt; this.renderTavern(); }));
    const td = D.mercenaries[sel]; if (td && $('tav-preview')) this.game.preview.show($('tav-preview'), 'model', td.model, Object.fromEntries((td.startItems || []).map((x) => [(D.items[x] || {}).slot, x]).filter(([k]) => k === 'mainHand' || k === 'offHand')));
    const hb = $('tav-hire'); if (hb) hb.addEventListener('click', () => {
      if ((P.gold || 0) < price) return;
      if (P.merc && !confirm($t('Send {0} away and hire a new {1}? Their gear goes back to your bag, but every gem spent on their skill tree is lost.', P.merc.name, td.name.toLowerCase()))) return;
      P.gold -= price;
      const names = td.names || [td.name];
      P.merc = { type: td.id, name: names[Math.floor(Math.random() * names.length)], equip: {}, skills: rollMercSkills(td), elements: rollMercElements(td), tree: {} }; // two skills and two damage types at random
      for (const b of td.startItems || []) { const it = rollItem(D, 1, { base: b, plain: true }); if (it && bagAdd(D, P, it, true)) mercEquip(D, P, it.uid); }
      saveProfile(P); this.game.sfx('levelup'); this.toast($t('{0} the {1} joins you!', P.merc.name, td.name), $t('Knows {0}. Train them under 🛡 Mercenary.', andList(mercSkillList(D, P).map((k) => k.name))), 3.2); this.renderTavern(); this.updateMercButtons();
    });
    const dg = $('tav-gear'); if (dg) dg.addEventListener('click', () => { this.mercTab = 'inv'; this.invSel = null; this.show('mercs'); });
    const dt = $('tav-tree'); if (dt) dt.addEventListener('click', () => { this.mercTab = 'tree'; this.show('mercs'); });
    const dd = $('tav-dismiss'); if (dd) dd.addEventListener('click', () => {
      const lost = Object.entries(mercTreeSpent(D, P)).map(([g, v]) => `${v} ${(D.materials[g] || {}).name || g}`).join(', ');
      if (!confirm(`${$t('Dismiss {0}? Their gear goes back to your bag.{1}', M.name, lost ? ` ${$t('The gems spent on their skill tree are lost: {0}.', lost)}` : '')}`)) return;
      P.merc = null; saveProfile(P); this.renderTavern(); this.updateMercButtons();
    });
  }

  /** The Mercenary button (village bar and main menu) shows only when one is hired (v16). */
  updateMercButtons() {
    const has = !!(this.P && this.P.merc && this.data.mercenaries[this.P.merc.type]);
    for (const id of ['v-merc', 'merc-btn', 'bag-merc']) if ($(id)) $(id).classList.toggle('hidden', !has);
  }

  /** v16: the mercenary's skill tree. Branches: general passives, the basic attack, then one per skill it knows; a
   *  branch's 🌟 capstone turns the skill into a stronger version. Paid in gems; lost if the mercenary is dismissed. */
  renderMercTree() {
    const D = this.data, P = this.P;
    this.refreshWallets();
    const M = ensureMerc(D, P), def = M && D.mercenaries[M.type];
    const view = $('merc-tree-view'), col = $('merc-branches'), info = $('merc-node-info');
    if (!def) { col.innerHTML = ''; view.innerHTML = ''; info.innerHTML = `<div class="muted">${$t('No mercenary yet. Hire one at the 🍺 Tavern in Haven.')}</div>`; return; }
    const nodes = mercNodes(D, P), skills = mercSkillList(D, P);
    const branches = [{ id: 'general', name: $t('General'), icon: pic('star'), sub: $t('Health, armour, speed') }, { id: 'basic', name: def.basic.name, icon: def.basic.icon, sub: $t('Basic attack') },
      ...skills.map((k) => ({ id: k.key, name: k.name, icon: k.icon, sub: k.kind === 'song' ? $t('Song') : k.kind === 'bless' ? $t('Blessing') : k.kind === 'heal' ? $t('Heal') : k.kind === 'guard' ? $t('Stance') : $t('Skill'), emp: k.empowered })),
      ...M.elements.map((el) => ({ id: 'el_' + el, name: typeName(D, el), icon: typeIconRaw(D, el) || '✦', sub: $t('Damage type') }))];
    if (!branches.some((b) => b.id === this.mercBranch)) this.mercBranch = 'general';
    const pts = (b) => mercBranchPoints(D, M, b);
    col.innerHTML = `<div class="merc-head"><b>${iconHtml(def.icon, '')} ${esc(M.name)}</b><small class="muted">${esc(def.name)}</small></div>` + branches.map((b) => `<div class="branch${b.id === this.mercBranch ? ' on' : ''}" data-branch="${b.id}"><div class="node root${pts(b.id) ? ' has' : ''}">${iconHtml(b.icon)}<span class="pts">${pts(b.id)}</span></div><div class="bname"><b>${esc(b.name)}${b.emp ? ' 🌟' : ''}</b><small class="muted">${esc(b.sub)}</small></div></div>`).join('');
    col.querySelectorAll('[data-branch]').forEach((el) => el.addEventListener('click', () => { this.mercBranch = el.dataset.branch; this.selMercNode = null; this.renderMercTree(); }));
    { // v18: the pull-out list of every branch
      const it = (b) => ({ id: b.id, icon: b.icon, name: b.name, sub: b.sub, pts: pts(b.id) });
      this.branchIndex('mercs-tree', [{ name: $t('General & basic attack'), items: branches.filter((b) => b.id === 'general' || b.id === 'basic').map(it) }, { name: $t('Skills, songs & blessings'), items: branches.filter((b) => skills.some((k) => k.key === b.id)).map(it) }, { name: $t('Damage types'), items: branches.filter((b) => b.id.startsWith('el_')).map(it) }],
        this.mercBranch, (id) => { this.mercBranch = id; this.selMercNode = null; this.renderMercTree(); });
    }
    const list = nodes.filter((n) => n.branch === this.mercBranch);
    const GX = 92, GY = 92, W = Math.max(...list.map((n) => n.pos[0])) * GX + 70, H = Math.max(...list.map((n) => n.pos[1])) * GY + 70;
    let lines = '';
    for (const n of list) for (const r of n.requires || []) { const m = D.merctree[r]; if (!m || m.branch !== n.branch) continue; const on = (M.tree[r] || 0) > 0; lines += `<line x1="${m.pos[0] * GX + 35}" y1="${m.pos[1] * GY + 35}" x2="${n.pos[0] * GX + 35}" y2="${n.pos[1] * GY + 35}" stroke="${on ? '#d9a640' : '#3a4152'}" stroke-width="${on ? 4 : 3}" />`; }
    if (!this.selMercNode || !list.some((n) => n.id === this.selMercNode)) this.selMercNode = (list.find((n) => !(n.requires || []).length) || list[0] || {}).id;
    const z = this.treeZoom();
    let html = this.zoomHtml() + `<div class="tree-sizer" style="width:${(W + 40) * z}px;height:${(H + 40) * z}px"><div class="tree-inner" style="width:${W}px;height:${H}px;transform:scale(${z})"><svg width="${W}" height="${H}">${lines}</svg>`;
    for (const n of list) {
      const rk = M.tree[n.id] || 0, c = mercCanLearn(D, P, n), gem = D.materials[n.cost.gem] || {}, reqOk = (n.requires || []).every((r) => (M.tree[r] || 0) > 0);
      const cls = ['node', rk >= maxOf(n) ? 'max' : rk > 0 ? 'has' : '', c.ok ? 'can' : reqOk ? 'avail' : 'locked', this.selMercNode === n.id ? 'sel' : '', n.empower ? 'form' : ''].join(' ');
      html += `<div class="${cls}" data-node="${n.id}" style="left:${n.pos[0] * GX + 35}px;top:${n.pos[1] * GY + 35}px" title="${esc(n.name)}">${iconHtml(n.icon, '•')}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${rk}${maxOf(n) < Infinity ? '/' + maxOf(n) : ''}</span></div>`;
    }
    view.innerHTML = html + '</div></div>';
    view.querySelectorAll('.node[data-node]').forEach((el) => el.addEventListener('click', () => { this.selMercNode = el.dataset.node; this.renderMercTree(); }));
    this.wireZoom(view);
    // the info panel: the skill this branch is about, then the picked node
    const k = skills.find((x) => x.key === this.mercBranch);
    let ih = '';
    if (k) {
      const emp = (k.spec.empower || {});
      ih += `<div class="form-card"><b>${iconHtml(k.icon, '')} ${esc(k.name)}</b>${k.empowered ? ` <span class="using-tag">${$t('🌟 Empowered')}</span>` : ''}<div class="desc">${esc(k.description || '')}</div>` +
        (!k.empowered && emp.name ? `<div class="muted">${$t('🌟 With 12 points in this branch: becomes')} <b>${esc(emp.name)}</b>: ${esc(emp.description || '')}</div>` : '') +
        (k.sk ? `<div class="muted">${k.sk.charges ? $t('{0} · {1} base damage · {2} uses, back after her stance', esc($t(k.sk.damageType || 'physical')), k.sk.damage || 0, k.sk.charges) : $t('{0} · {1} base damage · {2}s recharge', esc($t(k.sk.damageType || 'physical')), k.sk.damage || 0, k.sk.cooldown)}</div>` + this.skillTagsHtml(k.sk) : '') + '</div>';
    } else if (this.mercBranch === 'basic') ih += `<div class="form-card"><b>${iconHtml(def.basic.icon, '')} ${esc(def.basic.name)}</b><div class="desc">${esc(def.basic.description || '')}</div></div>`;
    else if (this.mercBranch.startsWith('el_')) { const el = this.mercBranch.slice(3); ih += `<div class="form-card"><b>${$t('{0} {1} damage', typeIcon(D, el), esc(typeName(D, el)))}</b><div class="desc">${$t('{0} has a gift for {1}: points here add {2} damage to the basic attack and to every skill, like your own element branches.', esc(M.name), esc(typeName(D, el).toLowerCase()), esc(typeName(D, el).toLowerCase()))}</div></div>`; }
    else ih += `<div class="form-card"><b>${$t('{0} knows', esc(M.name))}</b><div class="merc-skills">${[`<span class="msk">${iconHtml(def.basic.icon, '')} ${esc(def.basic.name)}</span>`, ...skills.map((x) => `<span class="msk${x.empowered ? ' emp' : ''}">${iconHtml(x.icon, '')} ${esc(x.name)}${x.empowered ? ' 🌟' : ''}</span>`)].join('')}</div><div class="muted">${$t('Gifts: {0}', M.elements.map((el) => `${typeIcon(D, el) || ''} ${esc(typeName(D, el))}`).join(', '))}</div><div class="muted">${$t('The skills and the two damage gifts are rolled when you hire. Gems spent here are lost if you dismiss this mercenary.')}</div></div>`;
    const n = this.selMercNode && D.merctree[this.selMercNode];
    if (n) {
      const rk = M.tree[n.id] || 0, c = mercCanLearn(D, P, n), gem = D.materials[n.cost.gem] || {};
      ih += `<h3>${iconHtml(n.icon, '')} ${esc(n.name)}</h3><div class="desc">${esc(n.description || '')}</div><div class="muted">${$t('Points {0}{1}', rk, maxOf(n) < Infinity ? ' / ' + maxOf(n) : (' ' + $t('(no limit)')))}</div>` +
        (rk < maxOf(n) ? `<div class="cost">${$t('Next point:')} <span style="color:${gem.color}">${iconHtml(gem.icon, '♦')} ${c.cost} ${esc(gem.name || n.cost.gem)}</span></div>` : '') +
        (c.ok ? `<div class="learn-row"><button class="btn primary" id="mlearn-btn">${$t('Learn')}</button>${maxOf(n) > 1 ? '<button class="btn" id="mlearn5-btn">+5</button>' : ''}</div>` : `<div class="why">${esc(say(c.reason))}</div>`);
    }
    info.innerHTML = ih;
    const go = (times) => { let got = 0; while (got < times && mercLearn(D, P, n)) got++; if (got) { this.game.sfx('levelup'); if (n.empower) this.toast($t('{0} learned {1}!', M.name, n.name), $t('The stronger skill is used from the next battle'), 2.6); } this.renderMercTree(); };
    const lb = $('mlearn-btn'); if (lb) lb.addEventListener('click', () => go(1));
    const l5 = $('mlearn5-btn'); if (l5) l5.addEventListener('click', () => go(5));
  }

  /** The village: a big button for the station you stand next to. */
  villagePrompt(st) {
    const b = $('vprompt'), key = st ? st.id : '';
    if (key === this.vpKey) return;
    this.vpKey = key;
    b.classList.toggle('hidden', !st);
    if (st) b.innerHTML = `<span class="ic">${iconHtml(st.icon, '❗')}</span><b>${esc(st.name)}</b><small>${document.body.classList.contains('touch') ? 'tap' : 'F'}</small>`;
  }

  /* ------------------------------------------------------------ HUD */

  /** The skill buttons and the attack: when a battle starts, and when other gear is put on (v57). */
  hudSkills(w) {
    const D = this.data; document.querySelector('.ring-dots').classList.toggle('hidden', (w.P.actives || []).length <= 3); this.lastAura = null; this.lastMove = null; this.hudT = 0;
    for (let i = 0; i < 6; i++) {
      const b = $(`skill-${i + 1}`), s = D.skills[(w.P.actives || [])[i]];
      b.classList.toggle('locked', !s);
      setIcon(b.querySelector('.ic'), s ? s.icon || '★' : pic('lock'));
      b.title = s ? `${s.name}: ${s.description}` : $t('Learn active skills in Hero → Active skills');
    }
    const atk = D.skills[w.P.attack];
    const can = this.canBlock = w.P.stats && w.P.stats.canBlock > 0; $('attack-ind').classList.toggle('can-block', !!can); this.lastAtk = null; this.lastAtkCost = null; // v43: with Block learned the button is for blocking
    $('attack-ind').title = can ? $t('Block: hold it') : atk ? $t('{0} (automatic): {1}', atk.name, atk.description) : '';
  }

  hudStart(w) {
    $('hud').classList.remove('hidden');
    this.ring.reset(); const known = (w.P.actives || []).length; document.querySelector('.ring-dots').classList.toggle('hidden', known <= 3);
    if (known > 3 && !this.P.settings.ringTold && !w.village) { this.P.settings.ringTold = true; saveProfile(this.P); setTimeout(() => this.toast($t('Six skills'), document.body.classList.contains('touch') ? $t('Swipe the skill buttons: they turn like a ring and show the next three.') : $t('Keys 1-6, or roll the mouse wheel over the skill buttons to turn the ring.'), 5), 3500); }
    this.hudSkills(w);
    this.closePanel();
    $('build-hint').style.opacity = 1;
    $('hud-name').textContent = this.P.name || '';
    $('hud-team').classList.toggle('hidden', !w.coop);
    this.teamHtml = '';
    const K = this.P.settings.keys, kn = (k) => (k === ' ' ? $t('Space') : (k || '').toUpperCase());
    $('build-key').textContent = kn(K.build); $('repair-key').textContent = kn(K.repair);
    $('rot-left').querySelector('.key').textContent = kn(K.rotLeft); $('rot-right').querySelector('.key').textContent = kn(K.rotRight); $('cam-reset').querySelector('.key').textContent = kn(K.camReset || '');
    $('dash-btn').querySelector('.key').textContent = kn(K.dash);
    $('bag-btn').querySelector('.key').textContent = kn(K.bag); $('pot-hp').querySelector('.key').textContent = kn(K.potionHp); $('pot-mana').querySelector('.key').textContent = kn(K.potionMana); $('aura-btn').querySelector('.key').textContent = kn(K.aura || 'v'); $('stance-btn').querySelector('.key').textContent = kn(K.stance || 'g');
        for (let i = 1; i <= 6; i++) { const b = $('skill-' + i); b.querySelector('.key').textContent = kn(K['skill' + i]); b.dataset.over = ''; delete b.dataset.keyTxt; }
    this.hintTimer = 12;
    this.hudT = 0;
  }

  hudHide() { $('hud').classList.add('hidden'); this.closePanel(); }

  toast(text, sub, time = 2.6) {
    const t = $('toast');
    t.innerHTML = `${esc(say(text))}${sub ? `<small>${esc(say(sub))}</small>` : ''}`;
    t.classList.add('show');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => t.classList.remove('show'), time * 1000);
  }

  /* ---------------------------------------------------------------- level-up grid (v9) */

  /** Shows the grid when a new one is dealt; the pill brings back one put off with "Later". */
  levelUpdate(w) {
    const ch = w.myLevelChoice && w.myLevelChoice();
    const key = ch ? ch.map((c) => c.join(',')).join('|') : '';
    if (ch && key === this.lvPicked) return; // co-op: the host has not seen our pick yet
    if (w.over) { if (this.lvOpen) this.closeLevelUp(true); $('lv-pill').classList.add('hidden'); return; }
    if (!ch) { if (this.lvOpen) this.closeLevelUp(true); $('lv-pill').classList.add('hidden'); this.lvKey = ''; return; }
    if (key !== this.lvKey) { this.lvKey = key; this.lvLater = false; this.openLevelUp(w, ch); }
    $('lv-pill').classList.toggle('hidden', this.lvOpen || !this.lvLater);
  }

  /** v37: what a tower card gives, in words. */
  towerCardText(o) {
    const N = { damage: $t('tower damage'), rate: $t('fire rate'), range: $t('range'), hp: $t('tower health'), aoe: $t('blast size'), turnSpeed: $t('turning speed'), upgradeCost: $t('upgrade cost'), repairCost: $t('repair cost'), resistAll: $t('resistance to all damage'), critChance: $t('tower crit chance'), critDamage: $t('tower crit damage'), armourPierce: $t('monster armour ignored'), extraProjChance: $t('chance of an extra shot'), execute: $t('damage to weak monsters'), eliteDamage: $t('tower damage to elites and bosses'), regenCombat: $t('health a second'), reflect: $t('melee damage thrown back'), bounty: $t('gold from tower kills'), critResist: $t('resistance to monster crits') };
    const T = o.tower, p = (v) => `${v < 0 ? '−' : '+'}${Math.round(Math.abs(v) * 1000) / 10}%`, out = [];
    for (const k of ['mult', 'add']) for (const [s, v] of Object.entries(T[k] || {})) out.push(`${p(v)} ${N[s] || s}`);
    for (const [t, v] of Object.entries(T.gain || {})) out.push($t('tower hits deal {0} as {1} damage', p(v), $t(t)));
    return esc(o.text || out.join(', '));
  }

  cardText(o) {
    if (o.tower) return this.towerCardText(o);
    if (o.text && !o.mods) return esc(o.text);
    const L = { attackSpeed: $t('attack speed'), maxHp: $t('max health'), damage: $t('damage'), moveSpeed: $t('move speed'), critChance: $t('crit chance'), critDamage: $t('crit damage'), hpRegen: $t('health regen /s'), maxMana: $t('max mana'), manaRegen: $t('mana regen'), armour: $t('armour'), lifeLeech: $t('life leech'), flaskRefill: $t('flask refill speed'), flaskSize: $t('flask size'), pickupRadius: $t('pickup radius'), xpGain: $t('experience'), extraProj: $t('extra projectile chance'), pierce: $t('pierce'), attackRange: $t('attack range'), extraHits: $t('extra strike chance'), attackArc: $t('° swing arc'), attackArea: $t('attack area'), attackPower: $t('attack damage (basic and skills)'), attackCooldown: $t('attack and attack skill'), splash: $t('m shockwave'), fireFlat: $t('fire damage per hit'), coldFlat: $t('cold damage per hit'), lightningFlat: $t('lightning damage per hit'), poisonFlat: $t('poison damage per hit'), seismicFlat: $t('seismic damage per hit'), arcaneFlat: $t('arcane damage per hit'), spellDamage: $t('spell damage (basic and skills)'), spellCooldown: $t('spell'), spellArea: $t('spell area'), manaOnHit: $t('mana per attack hit'), armourPierce: $t('armour pierce') };
    const pct = new Set(['critChance', 'lifeLeech', 'extraProj', 'extraHits', 'attackArea', 'attackPower', 'attackCooldown', 'spellDamage', 'spellArea', 'spellCooldown']);
    const f = (e) => { const v = e.value, neg = v < 0; const a = Math.abs(v); const n = e.mode === 'mult' || pct.has(e.stat) ? `${Math.round(a * 100)}%` : `${a}`; return `${/Cooldown$/.test(e.stat) ? '+' : neg ? '−' : '+'}${n} ${L[e.stat] || e.stat}${/Cooldown$/.test(e.stat) ? ` ${$t('speed')}` : ''}`; };
    if (o.stats) return (o.text ? esc(o.text) : o.stats.map(f).join(', '));
    const MN = { hp: $t('health'), dmg: $t('damage'), speed: $t('speed'), count: $t('numbers'), range: $t('shooting range') };
    const bad = [], good = [];
    for (const [k, v] of Object.entries(o.mods || {})) {
      if (k === 'elem') for (const [t, x] of Object.entries(v)) bad.push($t('hits add {0}% {1}', Math.round(x * 100), $t(t)));
      else if (k === 'projChance') bad.push($t('shooters fire +{0}% projectiles', Math.round(v * 100)));
      else if (k === 'armour') bad.push($t('+{0} armour', v));
      else bad.push(`${v >= 1 ? '+' : '−'}${Math.round(Math.abs(v - 1) * 100)}% ${MN[k] || k}`);
    }
    const RN = { gold: $t('gold'), xp: $t('experience'), loot: $t('item drop chance') };
    for (const [k, v] of Object.entries(o.reward || {})) good.push(`+${Math.round((v - 1) * 100)}% ${RN[k] || k}`);
    return `<span class="bad">${$t('Monsters: {0}', bad.join(', '))}</span><br><span class="good">${$t('You: {0}', good.join(', '))}</span>`;
  }

  openLevelUp(w, ch) {
    const picks = this.P.levelUpPicks || {};
    $('lv-grid').innerHTML = ch.map((col, c) => `<div class="lv-col" data-col="${c}" tabindex="0">${col.map((id, r) => { const o = w.levelCard(id); if (!o) return ''; return `<div class="lv-card r${r}"><span class="who">${[$t('You'), $t('Your towers'), $t('Monsters')][r]}</span>${picks[id] ? `<span class="seen">★${picks[id]}</span>` : ''}<div class="t"><i>${iconHtml(o.icon, '•')}</i>${esc(o.name)}</div><div class="d">${this.cardText(o)}</div></div>`; }).join('')}<div class="key">${matchMedia('(pointer: coarse)').matches ? $t('Tap to take') : $t('Key {0}', c + 1)}</div></div>`).join('');
    const taken = w.myLevelTaken ? w.myLevelTaken() : [];
    $('lv-taken').textContent = taken.length ? $t('This run: {0} cards taken', taken.length) : $t('Cards picked before come up more often (★).');
    $('lv-grid').querySelectorAll('[data-col]').forEach((el) => el.addEventListener('click', () => this.game.pickLevel(+el.dataset.col)));
    $('lv-later').onclick = () => this.closeLevelUp(false);
    $('lvup').classList.remove('hidden'); this.lvOpen = true;
    this.game.input.reset && this.game.input.reset();
    this.game.sfx && this.game.sfx('levelup');
  }

  closeLevelUp(done) {
    $('lvup').classList.add('hidden'); this.lvOpen = false;
    if (!done) this.lvLater = true;
  }

  /** v23: a skill button while it recharges: the icon vanishes when the skill is used and comes back bit by bit, a bright blue
   *  tide rises behind it, and a number counts the seconds. Returns the part still to go (1 just used .. 0 ready). */
  recharge(b, id, left) {
    const R = this.cdFull || (this.cdFull = {}), k = b.id;
    if (!R[k] || R[k].id !== id) R[k] = { id, full: 0 };
    const q = R[k]; q.full = left > 0 ? Math.max(q.full, left) : 0; // the longest wait seen since it was used: always the true full time
    const f = left > 0 ? Math.min(1, left / q.full) : 0, on = f > 0;
    if (!on && !q.on) return 0;
    if (!q.n) { q.n = b.querySelector('.cdn'); if (!q.n) { q.n = document.createElement('b'); q.n.className = 'cdn'; b.appendChild(q.n); } }
    b.querySelector('.ic').style.opacity = on ? (1 - f).toFixed(3) : '';
    b.querySelector('.cd').style.height = on ? `${(1 - f) * 100}%` : '0';
    const txt = on ? (left >= 1 ? String(Math.ceil(left)) : left.toFixed(1)) : ''; if (q.txt !== txt) { q.txt = txt; q.n.textContent = txt; }
    if (on !== !!q.on) { b.classList.toggle('cooling', on); if (!on) { b.classList.remove('recharged'); void b.offsetWidth; b.classList.add('recharged'); } else b.classList.remove('recharged'); q.on = on; }
    return f;
  }

  hudUpdate(w, dt) {
    this.hudT -= dt;
    if (this.hintTimer > 0) { this.hintTimer -= dt; if (this.hintTimer <= 0) $('build-hint').style.opacity = 0; }
    const h = w.hero, D = this.data;
    // cooldowns every frame
    this.ring.frame(dt); const go = [false, false];
    for (let i = 0; i < 6; i++) { // active skills: recharge, mana, weapon
      const id = (w.P.actives || [])[i], s = id && D.skills[id], b = $(`skill-${i + 1}`);
      if (!s) continue; const on = w.skillOn(h, s); // v62: it is at work (a seal, a ring, a shield; the weapon is out)
      if (b.on !== !!on || b.of !== id) { b.on = !!on; b.of = id; b.classList.toggle('working', b.on); if (on) b.style.setProperty('--work', s.color || '#ffd56a'); if (s.awayIcon) setIcon(b.querySelector('.ic'), on ? s.awayIcon : s.icon); } if (s.type === 'hurl' && this.hudT <= 0) b.classList.toggle('call', !!on && on.mode === 'down' && w.recallPoints(w.P, s) >= s.recall.points);
      const f = this.recharge(b, id, h.cd[id] || 0);
      const cost = w.castCost(w.P, s), need = cost === null ? w.skillCost(w.P, s) : cost, early = f > 0 && cost !== null, blood = early ? w.castHp(w.P, s) : 0; // (v44: a Mage may cast it early, for more mana)
      if (f === 0 && h.mana >= need) go[(i / 3) | 0] = true; b.classList.toggle('ready', f === 0 && h.mana >= need && !on); b.classList.toggle('early', early && h.mana >= need && (!blood || h.hp > blood + 1));
      b.classList.toggle('nomana', h.mana < need);
      { const k = b.querySelector('.key'), t = early ? (blood ? `❤${Math.ceil(blood)}` : `🔷${Math.ceil(cost)}`) : null; if (k && b.dataset.over !== (t || '')) { if (b.dataset.keyTxt === undefined || !b.dataset.over) b.dataset.keyTxt = k.textContent; k.textContent = t || b.dataset.keyTxt; b.dataset.over = t || ''; } }
      if (this.hudT <= 0) b.classList.toggle('noweapon', !on && !!weaponNeed(D, w.gearOf(w.P), w.P.classId, s));
    }
    [...document.querySelector('.ring-dots').children].forEach((d, k) => { if (d.go !== go[k]) { d.go = go[k]; d.classList.toggle('go', go[k]); } }); // (something is ready on the other side)
    { // potions: the flask fills as it refills; the shade from the top is the 5 s between drinks
      const P = w.P, cdMax = ((D.game.potions || {}).cooldown) || 5;
      for (const [id, kind] of [['pot-hp', 'hp'], ['pot-mana', 'mana']]) {
        const b = $(id), cap = w.flaskCap ? w.flaskCap(P, kind) : 1, f = (h.flask && h.flask[kind]) || 0;
        b.querySelector('.fill').style.height = `${Math.min(100, (f / Math.max(1, cap)) * 100)}%`;
        b.querySelector('.cd').style.height = `${Math.min(100, ((h.potCd || 0) / cdMax) * 100)}%`;
        b.querySelector('.amt').textContent = `${Math.floor(f)}/${cap}`;
        b.classList.toggle('full', f >= cap - 1e-6 && !(h.potCd > 0));
        b.classList.toggle('ready', f >= 1 && !(h.potCd > 0));
      }
    }
    { // the attack: its mana cost, greyed out when there is not enough mana (the weak free attack)
      const atk = D.skills[w.P.attack], cost = atk ? w.attackCost(w.P, atk) : 0, weak = h.mana < cost;
      const b = $('attack-ind');
      b.classList.toggle('weak', weak);
      if (this.lastAtkCost !== cost) { this.lastAtkCost = cost; $('attack-cost').textContent = this.canBlock ? (this.P.settings.keys.block || 'f').toUpperCase() : `🔷${cost.toFixed(1)}`; }
      if (this.lastAtk !== w.P.attack) { this.lastAtk = w.P.attack; setIcon(b.querySelector('.ic'), this.canBlock ? pic('shield') : atk ? atk.icon || '⚔' : '⚔'); }
      if (this.canBlock) { const q = h.block; this.recharge(b, 'block', h.cd.block || 0); b.classList.toggle('ready', !(h.cd.block > 0) && !q); b.classList.toggle('blocking', !!q); b.classList.toggle('answer', !!(q && q.won && q.kind === 'dual' && w.P.stats.counterStrike > 0)); b.querySelector('.hold').style.height = q ? `${Math.max(0, Math.min(1, (q.until - w.t) / Math.max(0.1, q.until - q.at))) * 100}%` : '0'; }
      $('hud-mp').style.width = `${h.maxMana ? (h.mana / h.maxMana) * 100 : 0}%`;
      $('hud-mp-res').style.width = `${h.maxMana ? Math.min(100, ((h.reserve || 0) / h.maxMana) * 100) : 0}%`;
      { // the aura button: lit while on; the number is the mana it holds back
        const b = $('aura-btn'), sk = D.skills[h.auraId || w.P.auraId];
        b.classList.toggle('none', !sk); b.classList.toggle('on', !!h.auraOn); b.classList.toggle('off', !h.auraOn);
        if (sk && this.lastAura !== sk.id) { this.lastAura = sk.id; setIcon(b.querySelector('.ic'), sk.icon || '♪'); b.style.setProperty('--aura', sk.color || '#ffd56a'); b.title = $t('{0}: on / off', sk.name); }
        { const s2 = D.skills[h.auraId2 || w.P.auraId2], id2 = s2 ? s2.id : ''; if (b.dataset.two !== id2) { b.dataset.two = id2; let e = b.querySelector('.ic2'); if (s2 && !e) { e = document.createElement('span'); e.className = 'ic ic2'; b.appendChild(e); } if (e) { e.style.display = s2 ? '' : 'none'; if (s2) { setIcon(e, s2.icon || '♪'); b.title = $t('{0} and {1}: on / off', sk.name, s2.name); } } b.classList.toggle('two', !!s2); } }
        b.querySelector('.amt').textContent = h.auraOn ? `−${Math.round(h.reserve || 0)}` : '';
      }
      { // v18: the mercenary's stance (follow you / defend the base)
        const b = $('stance-btn'), has = !!(w.P.profile && w.P.profile.merc) && !w.village, st = w.P.mercStance === 'defend' ? 'defend' : 'follow';
        b.classList.toggle('hidden', !has);
        if (has && this.lastStance !== st) { this.lastStance = st; b.classList.toggle('on', st === 'defend'); setIcon(b.querySelector('.ic'), pic(st === 'defend' ? 'shield' : 'boot')); b.querySelector('.amt').textContent = st === 'defend' ? $t('Defend') : $t('Follow'); b.title = st === 'defend' ? $t('Mercenary is defending the base (click: follow me)') : $t('Mercenary is following you (click: defend the base)'); }
      }
      $('hud-mp-txt').textContent = `${Math.floor(h.mana)} / ${Math.round(h.maxMana || 0)}`;
      $('hud-mp').parentNode.classList.toggle('low', weak);
    }
    { // the dodge button: the class's dodge skill (its icon), shaded while it recharges
      this.recharge($('dash-btn'), 'dash', h.cd.dash || 0);
      const ms = D.skills[w.P.moveSkill] || Object.values(D.skills).find((x) => [].concat(x.movement || []).includes(w.P.classId));
      if (ms && this.lastMove !== ms.id) { this.lastMove = ms.id; setIcon($('dash-btn').querySelector('.ic'), ms.icon || '≫'); $('dash-btn').title = ms.name; }
      const away = !!(h.cross && h.cross.mode !== 'fly'); if (this.crossAway !== away) { this.crossAway = away; $('dash-btn').classList.toggle('away', away); if (ms) setIcon($('dash-btn').querySelector('.ic'), away ? ms.awayIcon || ms.icon : ms.icon); } // v49: the cross is out: press again to call it back
    }
    $('hud-hp').style.width = `${(h.hp / h.maxHp) * 100}%`;
    $('hud-hp-txt').textContent = h.dead && w.coop ? $t('Back in {0}s', Math.ceil(h.respawn || 0)) : `${Math.ceil(Math.min(h.hp, h.maxHp))} / ${Math.ceil(h.maxHp)}${h.shield > 0 ? ` +${Math.ceil(h.shield)}🛡` : ''}`;
    $('hud-xp').style.width = `${Math.min(100, (h.xp / w.xpNeeded()) * 100)}%`;
    $('hud-level').textContent = h.level;
    if (this.hudT <= 0) { const rc = w.repairAllCost(), pl = rc ? w.repairPlan() : null; $('repair-cost').textContent = rc ? `${pl.mana ? `🔷${fmt(pl.mana)}` : ''}${pl.mana && pl.gold ? ' ' : ''}${pl.gold || !pl.mana ? `🪙${pl.mana ? '' : ' '}${fmt(pl.gold)}` : ''}` : $t('Repair'); $('repair-btn').classList.toggle('need', rc > 0); }
    { // v39: one bar for every defended point
      const box = document.querySelector('.cav'), key = w.caverns.map((c) => c.name).join('|'); if (this.cavKey !== key) { this.cavKey = key; box.innerHTML = w.caverns.map((c) => `<div class="cav-label">${esc(c.name)}</div><div class="cav-bar"><i></i></div>`).join(''); box.classList.toggle('two', w.caverns.length > 1); this.cavBars = [...box.querySelectorAll('i')]; }
      box.classList.toggle('tap', !!w.cart && !w.cart.gone);
      w.caverns.forEach((c, i) => { this.cavBars[i].style.width = `${(c.hp / c.maxHp) * 100}%`; this.cavBars[i].classList.toggle('low', c.hp < c.maxHp * 0.35); });
    }
    if (this.game.minimap) this.game.minimap.update(w, dt);
    const ws = w.waveState; let foes = 0; for (const e of w.enemies.values()) if (!e.def.portal && !e.def.part) foes++; // (portals are not counted)
    if (ws.phase === 'break') {
      $('hud-wave').textContent = !w.run.wave ? $t('Get ready') : foes ? $t('Wave {0} · {1} left', w.run.wave, foes) : $t('Wave {0} cleared', w.run.wave);
      $('hud-pattern').textContent = ws.next ? $t('Next: {0}{1}', ws.next.pattern, ws.next.boss ? (' ' + $t('· BOSS')) : '') : '';
      $('hud-timer').textContent = `${Math.ceil(ws.timer)}s`;
      $('next-wave').classList.remove('hidden');
      const W = D.game.waves || {};
      $('next-wave').textContent = $t('Call wave {0} ▶ +{1}g{2}', w.run.wave + 1, Math.round(ws.timer * (W.callEarlyGoldPerSecond || 1) * (1 + 0.1 * w.run.wave)), w.coop ? ` ${$t('each')}` : '');
    } else {
      $('hud-wave').textContent = $t('Wave {0}', w.run.wave);
      $('hud-pattern').textContent = ws.cur ? ws.cur.pattern : '';
      $('hud-timer').textContent = $t('{0} left to come', foes + ws.queue.length);
      $('next-wave').classList.add('hidden');
    }
    { let n = 0, d = 0; for (const g of w.gates) if (g.dead) d++; for (const e of w.enemies.values()) if (e.def.portal && !e.def.fixture) n++; const s = !n ? w.spireLine($t) || w.cannonLine($t) : n ? `${$t('◈ {0}{1} {2} standing', n, d ? ` / ${n + d}` : '', n + d === 1 ? this.gateName(w, 0).toLowerCase() : this.gateName(w, 1))}` : ''; if (this.portS !== s) { this.portS = s; const el = $('hud-portals'); el.textContent = s; el.classList.toggle('hidden', !s); } } // v35
    const bf = $('hud-buff');
    { const mine = this.game.scene && this.game.scene.myBuffs, L = w.buff ? [`${w.buff.name} ${Math.ceil(w.buff.until - w.t)}s`] : []; if (mine) for (const [k, b] of mine) if (b.until > w.t && b.until < w.t + 600 && !w.hero.dead) L.push(`${k} ${Math.ceil(b.until - w.t)}s`); else mine.delete(k); // v29: your own roars, dodge effects and potions too
      bf.classList.toggle('hidden', !L.length); const s = L.join(' · '); if (this.lastBuffs !== s) { this.lastBuffs = s; bf.textContent = s; } }
    // resources (cheap to rebuild 4x a second)
    if (this.hudT <= 0) {
      this.hudT = 0.25;
      const gems = Object.entries(w.run.gems).filter(([, v]) => v > 0).map(([k, v]) => { const m = D.materials[k] || {}; return `<span class="r gem" title="${esc(m.name || k)}"><span style="color:${m.color}">${iconHtml(m.icon, '♦')}</span>${v}</span>`; }).join('');
      const html = `<span class="r gold">🪙 ${fmt(w.run.gold)}</span><span class="r stone">🔷 ${w.run.stones}</span>${gems}`;
      if (html !== this.resHtml) { $('hud-res').innerHTML = html; this.resHtml = html; }
      if (w.coop) {
        const team = [...w.players.values()].filter((P) => P.pid !== w.me).map((P) => { const q = P.hero; return `<div class="mate${q.dead ? ' dead' : ''}"><span class="nm">${esc(P.name)}</span><span class="cl">${esc(P.cls.name)} ${q.level}</span>${q.dead ? `<span class="rs">💀 ${Math.ceil(q.respawn || 0)}s</span>` : `<span class="hb"><i style="width:${Math.round((q.hp / q.maxHp) * 100)}%"></i></span>`}</div>`; }).join('') || `<div class="mate muted">${$t('Playing alone now')}</div>`;
        if (team !== this.teamHtml) { $('hud-team').innerHTML = team; this.teamHtml = team; }
      }
      if (this.panelSel) this.renderPanel();
    }
  }

  /* ------------------------------------------------------------ build / tower panel */

  openPanel(sel) { this.panelSel = sel; this.panelKey = ''; $('panel').classList.remove('hidden'); this.renderPanel(); $('build-hint').style.opacity = 0; $('build-btn').classList.toggle('on', !!sel.build); document.body.classList.add('panel-open'); }
  closePanel() { const was = this.panelSel; this.panelSel = null; this.panelKey = ''; $('panel').classList.add('hidden'); $('build-btn').classList.remove('on'); document.body.classList.remove('panel-open', 'panel-cart'); this.game.panelClosed(was); }

  renderPanel() {
    const w = this.game.world, s = this.panelSel;
    if (!w || !s) return;
    const D = this.data, gold = w.run.gold, stones = w.run.stones;
    let html = '';
    if (s.build) {
      const sel = this.game.buildMode && this.game.buildMode.type;
      if (this.P.settings.buildGrid) html = this.buildGridHtml(w, sel);
      else {
        html += `<h3>${$t('🔨 Build')}<button class="btn round x" data-act="close">✕</button></h3>`;
        html += `<div class="preview-box" id="build-preview"></div>`;
        for (const t of buildList(D, w.P.profile)) {
          const cost = w.buildCost(t);
          html += `<button class="tower-opt${t.id === sel ? ' sel' : ''}${t.prestige ? ' prest' : ''}" data-act="pick" data-k="${t.id}"${gold < cost ? ' data-poor="1"' : ''}><span class="ti">${iconHtml(t.icon, '▲')}</span><span><div class="tn">${esc(t.name)}</div><div class="td">${esc(t.description)}</div></span><span class="tc${gold < cost ? ' poor' : ''}">🪙 ${cost}</span></button>`;
        }
        html += `<div class="muted">${sel ? $t('Tap free tiles to place {0}s. Tap 🔨 Build again (or ✕) to stop.', esc(D.towers[sel].name)) : $t('Pick a tower, then tap free tiles to place it.')}</div>`;
      }
    } else if (s.cart) { if (!w.cart || w.cart.gone) { this.closePanel(); return; } html = this.cartHtml(w);
    } else if (s.towerId) {
      const t = w.towers.get(s.towerId);
      if (!t) { this.closePanel(); return; }
      const S = t.S, def = t.def, A = def.attack || {}, U = def.upgrades || {};
      const caps = {};
      for (const sp of def.specials || []) { const rk = t.specials[sp.id] || 0; for (const [k, v] of Object.entries(sp.effects || {})) caps[k] = (caps[k] || 0) + v * rk; }
      const mine = w.canModify(t);
      html += `<h3>${iconHtml(def.icon, '')} ${esc(def.name)}<button class="btn round x" data-act="close">✕</button></h3>`;
      if (w.coop) html += `<div class="owner${t.owner === w.me ? ' me' : ''}">${t.owner === w.me ? $t('Your tower') : $t('{0}\'s tower', esc(t.ownerName || $t('A player')))}${t.evo ? ` · ⚡ ${t.evo}` : ''}${!mine ? (def.hidden ? '' : ' ' + $t('· you can repair it')) : !w.players.has(t.owner) ? (' ' + $t('· left behind: yours to look after')) : ''}</div>`;
      else if (t.evo) html += `<div class="owner">${$t('⚡ Evolution {0}', t.evo)}</div>`;
      html += `<div class="hpbar"><i id="p-hp"></i></div>`;
      if (def.hidden) { // v74: a block of ice, a wall of earth
        html += `<p class="muted">${esc(def.description)}</p><div class="tstats"><span>${$t('Health')}</span><span id="p-hptxt"></span></div>`;
        html += w.isOwn(t) ? `<button class="btn danger" data-act="sell" style="margin-top:6px">${$t('Sell for 🪙 {0}', 0)}</button>` : `<div class="muted">${$t('Only {0} can upgrade or sell it.', esc(t.ownerName || $t('its owner')))}</div>`;
      } else {
      const rows = [];
      if (def.prestige) rows.push(...this.prestigeRows(def, S)); // v63
      else if (def.attack && A.type === 'heal') {
        rows.push([$t('Heals'), $t('{0}% + {1} every {2} s', Math.round(S.heal * 100), Math.round(S.healFlat), (1 / S.rate).toFixed(1))], [$t('Heroes'), $t('{0}% health', Math.round(S.healHero * 100))], [$t('Range'), `${S.range.toFixed(1)} m`]);
        if (S.guard) rows.push([$t('Bulwark'), $t('-{0}% damage taken', Math.round(S.guard * 100))]);
        const au = S.aura || {};
        if (au.rate) rows.push([$t('Aura: rate'), `+${Math.round(au.rate * 100)}%`]);
        if (au.damage) rows.push([$t('Aura: damage'), `+${Math.round(au.damage * 100)}%`]);
        if (au.range) rows.push([$t('Aura: range'), `+${Math.round(au.range * 100)}%`]);
        if (au.crit) rows.push([$t('Aura: crit'), `+${Math.round(au.crit * 100)}%`]);
      } else if (def.attack) {
        const dt0 = A.damageType || 'physical';
        rows.push([$t('Damage'), `${S.damage.toFixed(1)} ${typeIcon(D, dt0)} ${typeName(D, dt0)}`], [$t('Rate'), `${S.rate.toFixed(2)}/s`]);
        if ((S.extra || []).length) rows.push([$t('Also deals'), S.extra.map((g) => `${typeIcon(D, g.type)} +${Math.round(g.share * 100)}% ${typeName(D, g.type)}`).join(' · ')]);
        if (A.type === 'nova') rows.push([$t('Ring size'), `${S.radius.toFixed(1)} m`]); else rows.push([$t('Range'), `${S.range.toFixed(1)} m`]);
        if (S.minRange) rows.push([$t('Dead zone'), $t('closer than {0} m', S.minRange.toFixed(1))]); // v41
        if (S.flight > 1.01) rows.push([$t('Time in the air'), `+${Math.round((S.flight - 1) * 100)}%`]);
        if (w.night) rows.push([$t('🌙 In the dark'), `${((A.type === 'nova' ? S.radius : S.range) * w.nightRange).toFixed(1)} m`]); // v35
      }
      if (def.prestige && S.minRange) rows.push([$t('Dead zone'), $t('closer than {0} m', S.minRange.toFixed(1))]);
      if (S.splash) rows.push([$t('Impact area'), `${S.splash.toFixed(1)} m`]);
      if (S.explode) rows.push([$t('Explosion'), `${S.explode.toFixed(1)} m`]);
      if (S.ground) rows.push([$t('Burning'), `${S.ground.duration.toFixed(1)} s`]);
      if (S.slow) rows.push([$t('Slow'), `${Math.round(S.slow * 100)}% ${S.slowDur.toFixed(1)}s`]);
      for (const [k, n] of [['extraShots', $t('Extra shot')], ['split', $t('Split')], ['bounce', $t('Bounce')], ['freeze', $t('Freeze')], ['stun', $t('Stun')]]) if (S[k] && (!def.prestige || k === 'extraShots' ? !A.single : k === 'stun')) rows.push([n, `${Math.round(S[k] * 100)}%`]);
      if (S.chains && !def.prestige) rows.push([$t('Bolt jumps'), S.chains % 1 ? `${Math.floor(S.chains)} + ${Math.round((S.chains % 1) * 100)}%` : `${S.chains}`]);
      if (def.attack && A.type !== 'field' && S.crit) rows.push([$t('Crit'), `${Math.round(S.crit * 100)}% · ×${S.critMul.toFixed(2)}`]);
      if (def.attack && A.type !== 'heal' && A.type !== 'nova' && A.type !== 'field') rows.push([$t('Turret turn'), `${Math.round(S.turn)}°/s`]);
      if (t.aura) rows.push([$t('Shrine aura'), [t.aura.rate && $t('+{0}% rate', Math.round(t.aura.rate * 100)), t.aura.damage && $t('+{0}% dmg', Math.round(t.aura.damage * 100)), t.aura.range && $t('+{0}% range', Math.round(t.aura.range * 100))].filter(Boolean).join(' · ') || '-']);
      if (def.attack && A.type !== 'heal' && A.type !== 'field') rows.push([$t('Crit effect'), critEffectText(D, A.damageType || 'physical', S.ce)]);
      for (const [k, n] of [['elite', $t('Vs elites/bosses')], ['execute', $t('Vs weakened (<35%)')], ['bounty', $t('Gold from kills')]]) if (S[k]) rows.push([n, `+${Math.round(S[k] * 100)}%`]);
      if (S.armourPierce) rows.push([$t('Ignores armour'), `${Math.round(S.armourPierce * 100)}%`]);
      if (S.reflect) rows.push([$t('Reflect'), `${Math.round(S.reflect * 100)}%`]);
      const res = Object.entries(S.resist || {}).filter(([, v]) => v > 0);
      if (res.length) rows.push([$t('Resist'), res.map(([k, v]) => `${typeIcon(D, k) || k.slice(0, 4)} ${Math.round(v * 100)}%`).join(' ')]);
      if (S.critResist) rows.push([$t('Crit resist'), `${Math.round(S.critResist * 100)}%`]);
      if (S.regen || S.regenCombat) rows.push([$t('Regen'), `${((S.regen || 0) * 100).toFixed(1)}%/s${S.regenCombat ? ` ${$t('· {0}%/s in fights', (S.regenCombat * 100).toFixed(1))}` : ''}`]);
      html += `<div class="tstats">${rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}<span>${$t('Health')}</span><span id="p-hptxt"></span></div>`;
      const rc = w.repairCost(t);
      html += `<div class="row2"><button class="btn gold" data-act="repair" ${!rc || gold < 1 ? 'disabled' : ''}>${$t('🛠 Repair {0}', rc ? `🪙 ${fmt(rc)}` : $t('(full)'))}</button><button class="btn" data-act="repairAll" ${w.repairAllCost() === 0 || (gold < 1 && !w.repairPlan().mana) ? 'disabled' : ''}>${$t('Repair all {0}', w.bonusOf(w.P).repairMana ? $t('🔷 then 🪙') : `🪙 ${fmt(w.repairAllCost())}`)}</button></div>`; // (an Engineer's exact split is on the Repair button: here it would redraw the panel all the time)
      if (w.bonusOf(w.P).repairMana) html += `<div class="row2"><button class="btn mana" data-act="repairMana" ${!rc || w.hero.mana < 1 ? 'disabled' : ''}>${$t('🛠 Repair with mana {0}', rc ? `🔷 ${Math.ceil(w.manaRepairCost(t) * w.bonusOf(w.P).repairMana)}` : $t('(full)'))}</button></div>`; // v44: Engineer
      if (mine) html += `<div class="sec">${$t('Gold upgrades')}</div>`;
      for (const [k, u] of Object.entries(mine ? U : {})) {
        const lv = t.levels[k] || 0, cost = w.upgradeCost(t, k);
        const step = (u.perLevel || 0.1) * (1 + (caps[`${k}Gold`] || 0)), vl = `+${pct(step * lv)} → <b>+${pct(step * (lv + 1))}</b>`; // (v78: always the same step, no limit)
        html += `<div class="up-row"><div><div class="nm">${esc(u.name)} <span class="muted">${$t('Lv {0}', lv)}</span></div><div class="vl">${vl}</div></div><button class="btn gold" data-act="up" data-k="${k}" ${gold < cost ? 'disabled' : ''}>🪙 ${fmt(cost)}</button></div>`;
      }
      if (mine && (def.specials || []).length) html += `<div class="sec">${$t('Energy stone specials')}</div>`;
      for (const sp of mine ? def.specials || [] : []) {
        const rk = t.specials[sp.id] || 0, cost = w.specialCost(t, sp), maxed = sp.max && rk >= sp.max;
        html += `<div class="up-row"><div><div class="nm">${iconHtml(sp.icon, '')} ${esc(sp.name)} <span class="rk">${rk}${sp.max ? '/' + sp.max : ''}</span></div><div class="vl">${esc(sp.description)}</div></div>${maxed ? `<span class="muted">${$t('Max')}</span>` : `<button class="btn stone" data-act="sp" data-k="${sp.id}" ${stones < cost ? 'disabled' : ''}>🔷 ${cost}</button>`}</div>`;
      }
      if (mine) html += `<button class="btn danger" data-act="sell" style="margin-top:6px">${$t('Sell for 🪙 {0}', w.sellValue(t))}</button>`;
      else html += `<div class="muted">${$t('Only {0} can upgrade or sell it.', esc(t.ownerName || $t('its owner')))}</div>`;
      }
    }
    if (html !== this.panelKey) {
      const top = $('bg-box') ? $('bg-box').scrollTop : 0, grid = !!s.build && !!this.P.settings.buildGrid; $('panel').classList.toggle('grid', grid); $('panel').classList.toggle('cartp', !!s.cart); document.body.classList.toggle('panel-cart', !!s.cart);
      $('panel').innerHTML = html; this.panelKey = html;
      if (grid) { const box = $('bg-box'); this.scrollbar(box, $('bg-bar')); box.scrollTop = top; const on = box.querySelector('.sel'); if (on && this.gridAt !== on.dataset.k) { this.gridAt = on.dataset.k; on.scrollIntoView({ block: 'nearest' }); } this.game.preview.grid([...box.querySelectorAll('.bg-cell')].map((c) => [c.firstElementChild, c.dataset.k])); }
      else if (s.build) { const sel = this.game.buildMode && this.game.buildMode.type; this.game.preview.show($('build-preview'), 'tower', sel || sorted(D.towers)[0].id); }
    }
    if (s.cart && $('p-hp')) $('p-hp').style.width = `${(w.cavern.hp / w.cavern.maxHp) * 100}%`;
    const t = s.towerId && w.towers.get(s.towerId);
    if (t) { const a = $('p-hp'), b = $('p-hptxt'); if (a) a.style.width = `${(t.hp / t.maxHp) * 100}%`; if (b) b.textContent = `${Math.ceil(Math.min(t.hp, t.maxHp))}/${Math.ceil(t.maxHp)}`; }
  }

  /** v73: the orders for the cart: four ways (as they lie on the screen now), stop, and the fuse. */
  cartHtml(w) {
    const q = w.cart, c = w.cavern, ax = this.game.scene.axes(), o = q.order, main = w.mainGate(), L = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([di, dj]) => { const x = di * ax.right[0] + dj * ax.right[1], y = di * ax.up[0] + dj * ax.up[1]; return { di, dj, x, y }; });
    const spot = (l) => (l.x > 0 ? (l.y > 0 ? 3 : 9) : l.y > 0 ? 1 : 7), cells = {}; for (const l of L) cells[spot(l)] = l;
    const btn = (n) => { const l = cells[n]; return l ? `<button class="btn cart-go${o && o[0] === l.di && o[1] === l.dj ? ' on' : ''}" data-act="cart" data-k="${l.di},${l.dj}" aria-label="${$t('Go this way')}"><svg viewBox="0 0 24 24" style="transform:rotate(${l.x > 0 ? (l.y > 0 ? 58 : 122) : l.y > 0 ? -58 : -122}deg)"><path d="M12 2.5 L20.5 12.5 H15.4 V21.5 H8.6 V12.5 H3.5 Z"/></svg></button>` : '<i></i>'; };
    const near = w.chestNear(), sealed = w.chestSealed(), next = main && !main.broken ? (w.mainSealed() ? $t('Hold out until the main gate can be broken (after wave {0}).', (w.region.cart || {}).mainFrom ?? 5) : $t('Break the main gate with your hero.')) : sealed ? $t('Guide the cart to the treasure chest (yellow on the map) and beat the king.') : near ? $t('Light the fuse!') : $t('Guide the cart to the treasure chest (yellow on the map).');
    return `<h3>💣 ${esc(c.name)}<button class="btn round x" data-act="close">✕</button></h3><div class="hpbar"><i id="p-hp"></i></div><div class="muted">${next}</div><div class="cart-pad">${btn(1)}<i></i>${btn(3)}<i></i><button class="btn cart-go stop${o ? '' : ' on'}" data-act="cart" data-k="0,0" aria-label="${$t('Stop')}">■</button><i></i>${btn(7)}<i></i>${btn(9)}</div><div class="muted">${q.fuse ? $t('The fuse is burning!') : o ? (q.step ? $t('The cart is moving.') : $t('Waiting for the gate')) : $t('The cart stands still.')}</div><button class="btn primary big-fire" data-act="fire"${near && !sealed && !q.fuse ? '' : ' data-poor="1"'}>🔥 ${$t('Light the fuse')}</button>${near && !sealed ? '' : `<div class="muted">${near ? $t('The seal of the king holds the chest. Beat him first!') : $t('Only beside the treasure chest.')}</div>`}`;
  }

  /** v61: the building panel as a grid (Settings > Gameplay): only the towers' models; the bar on top names the one that is picked and what it costs. */
  buildGridHtml(w, sel) {
    const D = this.data, gold = w.run.gold, L = buildList(D, w.P.profile), cur = D.towers[sel] || L[0], c0 = w.buildCost(cur);
    const cell = (t) => { const poor = gold < w.buildCost(t); return `<button class="bg-cell${t.id === sel ? ' sel' : ''}${poor ? ' poor' : ''}${t.prestige ? ' prest' : ''}" data-act="pick" data-k="${t.id}"${poor ? ' data-poor="1"' : ''} title="${esc(t.name)}" aria-label="${esc(t.name)}, ${w.buildCost(t)}"><canvas></canvas></button>`; };
    return `<div class="bg-top"><span class="bg-name">${esc(cur.name)}</span><span class="tc${gold < c0 ? ' poor' : ''}">🪙 ${c0}</span><button class="btn round x" data-act="close" aria-label="${$t('Close')}">✕</button></div>`
      + `<div class="bg-wrap"><div class="bg-box" id="bg-box">${L.map(cell).join('')}</div><div class="vscroll" id="bg-bar"><button class="vs-btn up" tabindex="-1">▲</button><div class="vs-track"><div class="vs-thumb"></div></div><button class="vs-btn down" tabindex="-1">▼</button></div></div>`;
  }

  panelClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const w = this.game.world, s = this.panelSel, act = b.dataset.act;
    if (!w || !s) return;
    let err = '';
    const G = this.game;
    if (act === 'close') { this.closePanel(); return; }
    if (act === 'pick') { G.buildMode = { type: b.dataset.k }; if (b.dataset.poor) err = $t('Not enough gold yet'); }
    else if (act === 'repairAll') err = G.cmd('repairAll');
    else if (act === 'cart') { const [a, b2] = b.dataset.k.split(',').map(Number); err = G.cmd('cart', a, b2); } // v73
    else if (act === 'fire') { err = G.mode === 'client' ? (!w.chestNear() ? $t('Bring the cart to the treasure chest first') : '') || G.cmd('cartFire') : G.cmd('cartFire'); if (!err) { this.closePanel(); return; } }
    else {
      const t = w.towers.get(s.towerId);
      if (!t) return;
      if (act === 'up') err = G.cmd('upgrade', t.id, b.dataset.k);
      if (act === 'sp') err = G.cmd('special', t.id, b.dataset.k);
      if (act === 'repair') err = G.cmd('repair', t.id);
      if (act === 'repairMana') err = G.cmd('repair', t.id, 'mana');
      if (act === 'sell') { G.cmd('sell', t.id); this.closePanel(); return; }
    }
    if (err) this.toast(err, '', 1.2);
    this.panelKey = '';
    this.renderPanel();
  }

  /* ------------------------------------------------------------ portals (v35) */

  /** What the monsters come out of here: 0 = "Portal", 1 = "portals". */
  gateName(w, many) { const n = w.region.gateName || [$n('portal'), $n('portals')], s = $t(n[many ? 1 : 0]); return many ? s : s[0].toUpperCase() + s.slice(1); }

  /** The wave 10 boss is beaten: tell the player that the portals can be destroyed. Alone, the game waits for them to read it. */
  showPortals(n, w) {
    const one = n === 1, nm = one ? this.gateName(w, 0).toLowerCase() : this.gateName(w, 1);
    if (this.P.settings.portalNotice === false) { this.toast(one ? $t('The {0} is weakened!', nm) : $t('The {0} are weakened!', nm), $t('They can be destroyed now (violet dots on the minimap).'), 4); return; } // v53: only a short word for those who know
    $('portals-never').checked = false;
    $('portals-title').textContent = one ? $t('The {0} is weakened!', nm) : $t('The {0} are weakened!', nm);
    const B = (x) => `<b>${x}</b>`, last = n > 1 ? $t('Destroy all {0}', B(n)) : $t('Destroy it');
    $('portals-text').innerHTML = `<p>${$t('With their champion gone, the {0} the monsters come from can be {1}.', nm, B($t('destroyed')))}</p><ul><li>${$t('Walk up to {0} and attack its glowing heart (violet dots on the minimap). Towers cannot hurt it.', one ? $t('it') : $t('one'))}</li><li>${one ? $t('It gives every player {0}.', B($t('1 random gem'))) : $t('Each one gives every player {0}.', B($t('1 random gem')))}</li><li>${w.tomb ? $t('{0} and the {1}: walk up to it and take what lies inside. Then the level is {2}.', last, B($t('tomb opens')), B($t('cleared'))) : $t('{0} and the level is {1}.', last, B($t('cleared')))}</li><li>${$t('Not done yet? Leave {0} standing and fight wave after wave, for as long as you can.', one ? $t('it') : $t('one'))}</li></ul>`;
    $('portals').classList.remove('hidden'); this.popOpen = true;
    clearTimeout(this.popT); if (this.game.mode !== 'solo') this.popT = setTimeout(() => this.closePortals(), 14000);
  }
  closePortals() {
    clearTimeout(this.popT); if (this.popOpen && $('portals-never').checked) { this.P.settings.portalNotice = false; saveProfile(this.P); }
    this.popOpen = false; $('portals-never').blur(); $('portals').classList.add('hidden');
  }

  /* ------------------------------------------------------------ end of run */

  showOver(over, record, unlocked) {
    const D = this.data;
    $('over-title').textContent = { hero: $t('Your hero has fallen'), heroes: $t('Every hero has fallen'), cleared: $t('Level cleared!'), quit: $t('Run ended'), host: $t('The game ended') }[over.reason] || $t('{0} has fallen', say(over.what) || $t('The cavern'));
    $('again-btn').textContent = this.game.mode === 'host' ? $t('Back to the lobby') : this.game.mode === 'client' ? (this.game.session && this.game.session.link ? $t('Back to the lobby') : $t('Co-op menu')) : $t('Play again');
    const m = Math.floor(over.time / 60), s = Math.floor(over.time % 60);
    $('over-stats').innerHTML = (over.why ? `<span>${$t('Note')}</span><span>${esc(say(over.why))}</span>` : '') + `<span>${$t('Region')}</span><span>${$t('{0}{1} · difficulty {2}', esc(D.regions[over.region].name), over.night ? ` ${$t('at night')}` : '', over.difficulty)}</span><span>${$t('Wave reached')}</span><span>${over.wave}${record ? ` <span class="record">${$t('New record!')}</span>` : ''}</span><span>${$t('Monsters slain')}</span><span>${over.kills}</span><span>${$t('Time')}</span><span>${m}:${String(s).padStart(2, '0')}</span>` +
      (over.per && Object.keys(over.per).length > 1 ? `<span>${$t('Team')}</span><span>${Object.values(over.per).map((q) => $t('{0} (level {1})', esc(q.name), q.level)).join(', ')}</span>` : '');
    const gems = Object.entries(over.gems).filter(([, v]) => v > 0);
    $('over-gems').innerHTML = (over.goldKept > 0 ? `<span class="gem gold">${$t('🪙 +{0} gold kept', fmt(over.goldKept))}</span>` : over.gold0 ? `<span class="gem gold">${$t('🪙 +0 gold: only what is above your starting gold ({0}) goes home', fmt(over.gold0))}</span>` : '') + (gems.length ? gems.map(([k, v]) => { const mm = D.materials[k] || {}; return `<span class="gem"><span style="color:${mm.color}">${iconHtml(mm.icon, '♦')}</span> +${v} ${esc(mm.name || k)}</span>`; }).join('') : `<span class="muted">${$t('No gems this time. Enchanted monsters drop them, and a cleared wave without one gives one.')}</span>`) + ((over.items || []).length ? `<div style="width:100%;text-align:center">${[...(over.itemsGot && over.itemsGot.length ? over.itemsGot : over.items.map((x) => (typeof x === 'string' ? { base: x } : x))).reduce((m, x) => { const k = (D.items[x.base] || {}).mapStone ? x.base : m.size; const q = m.get(k); if (q) q.n++; else m.set(k, { x, n: 1 }); return m; }, new Map()).values()].map(({ x, n }) => { const it = D.items[x.base] || {}; return `<span class="gem" style="color:${rarityOf(D, x.rarity).color}">${iconHtml(it.icon, '◆')} ${esc(x.name || it.name || x.base)}${n > 1 ? ` ×${n}` : ''}</span>`; }).join(' ')}${over.itemsWait ? ` <span class="warn">${$t('(no room in the bag: {0} waiting beside it)', over.itemsWait)}</span>` : ''}${over.itemsSold ? ` <span class="warn">${$t('({0} sold for 🪙{1}: too many are waiting already)', over.itemsSold, over.itemsGold)}</span>` : ''}</div>` : '') + (unlocked ? `<div class="record" style="width:100%;text-align:center">${esc(unlocked)}</div>` : '');
    if (over.newSecret && D.regions.village) $('over-gems').innerHTML += `<span class="gem">🎁 ${$t('The shopkeeper has a new secret item')}</span>`;
    $('menu-btn').textContent = this.game.mode === 'solo' && D.regions.village ? $t('🏠 Back to the village') : $t('Main menu');
    $('over').classList.remove('hidden');
  }

  /* ------------------------------------------------------------ co-op */

  renderCoop() {
    $('join-status').textContent = '';
    $('direct-out').innerHTML = '';
    $('coop-join').disabled = false; $('direct-go').disabled = false;
    $('direct-scan').classList.toggle('hidden', !('BarcodeDetector' in window));
  }

  /** A link like …/#td-invite=CODE (from a scanned QR code) opens the direct-connect join with the code filled in. */
  checkInviteLink() {
    const m = /#td-invite=([^&]+)/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (this.setupStep()) { this.toast($t('Set up your hero first, then scan the invite again'), '', 4); return; }
    this.show('coop');
    $('direct-in').value = decodeURIComponent(m[1]);
    this.directReply();
  }

  async joinByCode() {
    const code = cleanCode($('join-code').value);
    if (code.length !== 4) { $('join-status').textContent = $t('The room code has 4 letters.'); return; }
    this.game.joinCoop();
    const S = this.game.session;
    $('join-status').textContent = $t('Connecting…'); $('coop-join').disabled = true;
    try { await S.joinByCode(code); this.show('lobby'); }
    catch (e) { $('join-status').textContent = e.message; this.game.leaveCoop(false); }
    $('coop-join').disabled = false;
  }

  async directReply() {
    const code = $('direct-in').value.trim();
    if (!code) { this.toast($t('Paste or scan the invite code first'), '', 2); return; }
    this.game.joinCoop();
    const S = this.game.session, out = $('direct-out');
    out.innerHTML = `<div class="status">${$t('Making your reply code…')}</div>`; $('direct-go').disabled = true;
    try {
      const reply = await S.replyTo(code);
      out.innerHTML = `<div class="status">${$t('Show this reply code to the host (they scan it or paste it under “Enter the reply”):')}</div>${await this.codeBlock(reply, false)}<div class="status" id="direct-wait">${$t('Waiting for the host…')}</div>`;
      this.wireCodeBlock(out);
      S.onChange = () => { if (S.link) { S.onChange = () => this.renderLobby(); this.show('lobby'); } else { const st = $('direct-wait'); if (st) st.textContent = S.status; } };
    } catch (e) { out.innerHTML = `<div class="status warn">${esc(e.message)}</div>`; this.game.leaveCoop(false); }
    $('direct-go').disabled = false;
  }

  /** A connection code: QR (with a link that opens the game, for invites) + the text + copy. */
  async codeBlock(code, invite) {
    const url = invite && /^https?:$/.test(location.protocol) ? `${location.origin}${location.pathname}#td-invite=${code}` : code;
    const svg = await qrSvg(url);
    return `<div class="code-block">${svg ? `<div class="qr">${svg}</div>` : ''}<div class="code-side"><textarea class="code-box" readonly>${esc(code)}</textarea><div class="row2"><button class="btn tiny" data-copy="${esc(code)}">${$t('📋 Copy')}</button>${navigator.share ? `<button class="btn tiny" data-share="${esc(url)}">${$t('↗ Share')}</button>` : ''}</div></div></div>`;
  }

  wireCodeBlock(el) {
    el.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); this.toast($t('Copied'), '', 1); } catch (e) { const ta = b.closest('.code-block').querySelector('textarea'); ta.select(); document.execCommand && document.execCommand('copy'); this.toast($t('Copied'), '', 1); } }));
    el.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', () => navigator.share({ title: $t('Heroes, Towers, Monsters co-op'), text: b.dataset.share }).catch(() => {})));
  }

  async scan() {
    if (!('BarcodeDetector' in window)) { this.toast($t('This browser cannot scan QR codes'), $t('Paste the code instead'), 2.5); return ''; }
    $('scanner').classList.remove('hidden'); this.scanCancel = false;
    try { const t = await scanQR($('scan-video')); return this.scanCancel ? '' : t; }
    catch (e) { if (!this.scanCancel) this.toast(e.message, '', 2.5); return ''; }
    finally { $('scanner').classList.add('hidden'); }
  }

  /** Host: an invite for direct connect (one per joining player). */
  async makeInvite() {
    const S = this.game.session;
    if (!S || S.role !== 'host') return;
    const box = $('invite-box');
    box.innerHTML = `<div class="status">${$t('Making an invite…')}</div>`;
    try {
      const inv = await S.newInvite();
      box.innerHTML = `<div class="status">${$t('1. The joining player scans or pastes this invite:')}</div>${await this.codeBlock(inv.code, true)}<div class="status">${$t('2. Enter the reply code they show you:')}</div><textarea class="code-box" id="reply-in" placeholder="${$t('Reply code')}" spellcheck="false"></textarea><div class="row2">${'BarcodeDetector' in window ? `<button class="btn" id="reply-scan">${$t('📷 Scan')}</button>` : ''}<button class="btn" id="reply-paste">${$t('📋 Paste')}</button><button class="btn primary" id="reply-go">${$t('Connect')}</button></div><div class="status" id="reply-status"></div>`;
      this.wireCodeBlock(box);
      const go = async () => {
        const st = $('reply-status'); st.textContent = $t('Connecting…');
        try { await S.acceptReply(inv, $('reply-in').value); box.innerHTML = `<div class="status ok">${$t('Connected!')}</div>`; setTimeout(() => { if (box.textContent === 'Connected!') box.innerHTML = ''; }, 3000); }
        catch (e) { st.textContent = e.message; }
      };
      $('reply-go').addEventListener('click', go);
      $('reply-paste').addEventListener('click', async () => { try { $('reply-in').value = await navigator.clipboard.readText(); go(); } catch (e) { this.toast($t('Paste it into the box (long-press, Paste)'), '', 2); } });
      const sc = $('reply-scan'); if (sc) sc.addEventListener('click', async () => { const t = await this.scan(); if (t) { $('reply-in').value = t; go(); } });
    } catch (e) { box.innerHTML = `<div class="status warn">${esc(e.message)}</div>`; }
  }

  renderLobby() {
    if (this.screen !== 'lobby') return;
    const G = this.game, S = G.session, D = this.data;
    if (!S) { this.show('coop'); return; }
    const host = S.role === 'host';
    const lob = host ? S.lobbyState() : S.lobby;
    $('lobby-title').textContent = host ? $t('Your co-op game') : $t('Co-op game');
    $('lobby-code').innerHTML = host ? (S.code ? `${$t('Room code')} <b>${S.code}</b>` : '') : lob && lob.code ? `${$t('Room')} <b>${lob.code}</b>` : '';
    $('lobby-status').textContent = S.status || (host ? (S.code ? $t('Friends join with the room code {0} (Co-op → Join), or by direct connect.', S.code) : '') : lob ? $t('The host picks the region and starts the game.') : $t('Waiting for the host…'));
    $('lobby-direct').classList.toggle('hidden', !host);
    // players
    const players = (lob && lob.players) || [];
    $('lobby-players').innerHTML = players.map((p) => `<div class="lp${p.pid === (host ? 'p1' : S.pid) ? ' me' : ''}"><span class="nm">${p.host ? '👑 ' : ''}${esc(p.name)}</span><span class="cl">${esc((D.classes[p.classId] || {}).name || p.classId)}</span><span class="rd ${p.ready ? 'ok' : ''}">${p.host ? $t('Host') : p.ready ? $t('✔ Ready') : $t('Not ready')}</span>${host && !p.host ? `<button class="btn tiny danger" data-kick="${p.pid}">✕</button>` : ''}</div>`).join('') +
      `<div class="muted">${$t('{0} / {1} players. Each extra player brings more monsters; every player has their own gold, towers and loot.', players.length, (lob && lob.max) || 4)}</div>`;
    $('lobby-players').querySelectorAll('[data-kick]').forEach((b) => b.addEventListener('click', () => S.kick(b.dataset.kick)));
    // region and difficulty (the host's choice)
    const regions = sorted(D.regions).filter((r) => !r.village);
    if (host) {
      if (!this.coopRegion || !regionUnlocked(D, this.P, D.regions[this.coopRegion])) this.coopRegion = (this.P.last.region && D.regions[this.P.last.region]) ? this.P.last.region : regions[0].id;
      const r = D.regions[this.coopRegion], maxD = maxDifficulty(D, this.P, r);
      const minD = minDifficulty(r, this.P); this.coopDiff = Math.max(minD, Math.min(this.coopDiff || 1, maxD));
      $('lobby-settings').innerHTML = `<label>${$t('Region')} <select id="lobby-region">${regions.filter((q) => regionUnlocked(D, this.P, q)).map((q) => `<option value="${q.id}"${q.id === this.coopRegion ? ' selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label><div class="diff"><span>${$t('Difficulty')}</span><button class="btn round wide" id="lobby-dm10">−10</button><button class="btn round" id="lobby-dm">−</button><b>${this.coopDiff}</b><button class="btn round" id="lobby-dp">+</button><button class="btn round wide" id="lobby-dp10">+10</button></div><div class="ench-pick" id="lobby-ench"></div><label class="rogue-tog"><input type="checkbox" id="lobby-rogue"${this.coopRogue === true ? ' checked' : ''}><span>${$t('Roguelike level ups')}</span><small>${this.coopRogue === true ? $t('For every player') : $t('Off: levels only raise basic stats')}</small></label><label class="rogue-tog${nightOpen(D, this.P, r) ? '' : ' off'}"><input type="checkbox" id="lobby-night"${this.coopNightOn() ? ' checked' : ''}${nightOpen(D, this.P, r) ? '' : ' disabled'}><span>${$t('🌙 Night')}</span><small>${nightOpen(D, this.P, r) ? this.nightNote() : `${$t('Beat the wave {0} boss here first', (D.game.night || {}).from || 10)}`}</small></label>`;
      $('lobby-night').addEventListener('change', (e) => { this.coopNight = e.target.checked; G.previewRegion(this.coopRegion, this.coopNightOn()); S.broadcastLobby(); this.renderLobby(); });
      $('lobby-rogue').addEventListener('change', (e) => { this.coopRogue = e.target.checked; S.broadcastLobby(); this.renderLobby(); });
      this.renderEnchPicker($('lobby-ench'), this.coopDiff, this.coopEnch || {}, (v) => { this.coopEnch = v; S.broadcastLobby(); this.renderLobby(); });
      $('lobby-region').addEventListener('change', (e) => { this.coopRegion = e.target.value; { const q = D.regions[this.coopRegion]; this.coopDiff = Math.max(minDifficulty(q, this.P), Math.min(this.coopDiff, maxDifficulty(D, this.P, q))); } G.previewRegion(this.coopRegion, this.coopNightOn()); S.broadcastLobby(); });
      $('lobby-dm').addEventListener('click', () => { this.coopDiff = Math.max(minD, this.coopDiff - 1); S.broadcastLobby(); });
      $('lobby-dp').addEventListener('click', () => { this.coopDiff = Math.min(maxD, this.coopDiff + 1); S.broadcastLobby(); });
      $('lobby-dm10').addEventListener('click', () => { this.coopDiff = Math.max(minD, this.coopDiff - 10); S.broadcastLobby(); });
      $('lobby-dp10').addEventListener('click', () => { this.coopDiff = Math.min(maxD, this.coopDiff + 10); S.broadcastLobby(); });
    } else {
      const r = lob && D.regions[lob.region];
      $('lobby-settings').innerHTML = r ? `<div><b>${esc(r.name)}</b>${$t('{0} · difficulty {1} · roguelike level ups {2}', lob.night ? (' ' + $t('at night 🌙')) : '', lob.difficulty, lob.rogue === false ? 'off' : 'on')}</div>` : '';
      { const k = r && r.id + (lob.night ? '~' : ''); if (r && this.shownRegion !== k && G.state === 'menu') { this.shownRegion = k; G.previewRegion(r.id, !!lob.night); } }
    }
    // my hero
    const cp = $('lobby-class');
    cp.innerHTML = `<span class="muted">${$t('Your hero')}</span><span class="chip sel">${esc(this.P.name)} · ${esc((D.classes[this.P.classId] || {}).name || '')}</span>`;
    // ready / start
    const rb = $('lobby-ready'), sb = $('lobby-start');
    rb.classList.toggle('hidden', host); sb.classList.toggle('hidden', !host);
    if (!host) { rb.textContent = S.ready ? $t('✔ Ready (tap to wait)') : $t('I\'m ready'); rb.classList.toggle('primary', !S.ready); rb.disabled = !lob; }
    else { const ok = S.allReady(); sb.disabled = !ok; sb.textContent = S.links.size ? (ok ? $t('Start with {0} players ▶', S.links.size + 1) : $t('Waiting for everyone to be ready…')) : $t('Start alone ▶'); }
  }

  startCoop() {
    const S = this.game.session;
    if (!S || S.role !== 'host' || !S.allReady()) return;
    this.askStones((L) => { if (this.game.session === S) S.start(this.coopRegion, this.coopDiff, this.enchFor(this.coopEnch, this.coopDiff), this.coopRogue === true, this.coopNightOn(), L); });
  }
}

Object.assign(UI.prototype, bagUiMethods, mercUiMethods); // v55: js/bagui.js, v65: js/mercui.js
