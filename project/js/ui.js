// Menus (title, regions, hero, towers, settings), the in-game HUD and the build / tower panel.
import { rollMercSkills, rollMercElements, ensureMerc, mercNodes, mercBranchPoints, mercCanLearn, mercLearn, mercTreeSpent, mercSkillList, rarityOf, rollItem, bagAdd, buyPrice, sellPrice, merchantStock, combineProblem, combineCost, combineItems, mercWears, mercTakeOff, mercEquip, mercStats, MERC_SLOTS } from './profile.js';
import { nightOpen } from './night.js';
import { canLearn, learn, nodeCost, refundPlan, doRefund, grantedSkills, summonPoints, heroStats, heroAttack, attackForms, weaponAttack, ensureInventory, heroEquip, equipItem, unequipItem, discardItem, slotsFor, EQUIP_SLOTS, BAG_SIZE, weaponNeed, activeOrder, heroActives, buildTitle, heroPower, saveList, newSave, useSave, deleteSave, peekSave, regionUnlocked, maxDifficulty, saveProfile, newProfile, DEFAULT_SETTINGS, maxOf, factor, KEY_ACTIONS, primaryPoints, evolutionPoints, evolutionGate, shieldOnBack } from './profile.js';
import { capBonus } from './world.js';
import { TYPES, typeName, typeIcon, mastery, schoolOf } from './dmg.js';
import { iconHtml, setIcon } from './icon.js';
import { cleanCode, qrSvg, scanQR } from './net.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;
const fmt = (v) => (v >= 10000 ? `${(v / 1000).toFixed(1)}k` : String(Math.floor(v)));
const sorted = (obj) => Object.values(obj).filter((t) => !t.hidden).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(b.name));
const STAT_NAMES = { maxHp: 'Health', hpRegen: 'Health regen /s', moveSpeed: 'Move speed', armour: 'Armour', damage: 'Damage', attackSpeed: 'Basic attack speed', critChance: 'Crit chance (all)', critDamage: 'Crit damage', maxMana: 'Mana', manaRegen: 'Mana regen /s', manaOnHit: 'Mana per attack hit', manaOnKill: 'Mana per kill', manaCost: 'Basic attack mana cost ×', attackManaCost: 'Extra mana per basic attack', attackDamage: 'Basic attack damage', attackRange: 'Basic attack range', attackPower: 'Damage of attacks', attackCrit: 'Crit chance of attacks', attackCritDamage: 'Crit damage of attacks', attackArea: 'Area of attacks', attackCooldown: 'Recharge time of attacks', attackCost: 'Mana cost of attacks', basicCrit: 'Basic attack crit chance', spellDamage: 'Spell damage', spellCrit: 'Spell crit chance', spellCritDamage: 'Spell crit damage', spellArea: 'Spell area', spellCooldown: 'Spell recharge time', spellCost: 'Spell mana cost', clawSkill: 'Damage of claw skills', woundDuration: 'Wounded duration', woundPower: 'Crit chance against wounded', woundDamage: 'Damage to wounded', dodge: 'Dodge', dashDistance: 'Dash distance', cooldown: 'Dash cooldown', pickupRadius: 'Pick-up radius', goldFind: 'Gold find', stoneFind: 'Stone find', gemFind: 'Gem find', xpGain: 'Experience', startGold: 'Starting gold', cavernHp: 'Cavern health', cavernRegen: 'Cavern regen /s' };

const MASTERY_STAT = /^(basicCrit|clawSkill|wound(Duration|Power|Damage)|attack(Power|Crit|CritDamage|Area|Cooldown|Cost)|spell(Damage|Crit|CritDamage|Area|Cooldown|Cost))$/;

/** A readable name for any stat (items and trees). */
function statName(k) {
  if (STAT_NAMES[k]) return STAT_NAMES[k];
  let m;
  if ((m = /^([a-z]+)Flat$/.exec(k))) return `Flat ${m[1]} damage`;
  if ((m = /^([a-z]+)CritPower$/.exec(k))) return `${m[1][0].toUpperCase() + m[1].slice(1)} crit power`;
  if ((m = /^convert([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(k))) return `${m[1]} → ${m[2].toLowerCase()}`;
  if ((m = /^gain([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(k))) return `${m[1]} adds ${m[2].toLowerCase()}`;
  if ((m = /^skill_([a-z_]+)_([a-z]+)$/.exec(k))) return `${m[1].replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())}: ${{ damage: 'power', cooldown: 'recharge', duration: 'duration', area: 'area', mana: 'mana cost', count: 'count' }[m[2]] || m[2]}`;
  return { lifeLeech: 'Life leech', lifeOnKill: 'Life per kill', armourPierce: 'Armour ignored', extraProj: 'Extra shots', extraHits: 'Extra hits', pierce: 'Pierce', attackArc: 'Wider swings (°)', splash: 'Shockwave' }[k] || k;
}

const RES_ICON = { physical: '🛡', fire: '🔥', cold: '❄', poison: '☠', arcane: '✦', lightning: '⚡', seismic: '〰' };

/** "sets on fire, up to 4.0 s (from 10% of the target's health)" plus the tree's bonuses. */
function critEffectText(D, type, ce) {
  const T = (D.game.damageTypes || {})[type];
  if (!T || !T.crit) return '-';
  const C = T.crit, CE = D.game.critEffects || {}, pow = 1 + ((ce && ce.pow && ce.pow[type]) || 0), dur = (C.max || 1) * (1 + ((ce && ce.dur) || 0)) * pow;
  let txt = `${C.text || C.effect}, up to ${dur.toFixed(1)} s`;
  if (type === 'cold' && ce && ce.freeze) txt += ` · ${Math.round(ce.freeze * 100)}% freeze`;
  if (type === 'seismic' && C.nova) txt += ` · nova chains ${(C.nova.chain || 0) + ((ce && ce.chain) || 0)}×`;
  if (ce && ce.eff) txt += ` · crits count +${Math.round(ce.eff * 100)}% stronger`;
  return `${txt} (full at ${Math.round((CE.full || 0.1) * 100)}% of the target's health)`;
}

export class UI {
  constructor(game) {
    this.game = game;
    this.data = game.data; this.profile = game.profile;
    this.screen = 'boot';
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
    $('settings-back').addEventListener('click', () => { if (this.settingsReturn === 'pause') { this.show(null); $('pause').classList.remove('hidden'); } else this.show('title'); });
    $('diff-minus').addEventListener('click', () => { this.diff = Math.max(1, this.diff - 1); this.rememberPick(); this.renderRegionFoot(); });
    $('diff-plus').addEventListener('click', () => { const r = this.data.regions[this.regionSel]; this.diff = Math.min(maxDifficulty(this.data, this.P, r), this.diff + 1); this.rememberPick(); this.renderRegionFoot(); });
    const stepDiff = (k) => { const r = this.data.regions[this.regionSel]; this.diff = Math.max(1, Math.min(maxDifficulty(this.data, this.P, r), k === 'top' ? 1e9 : this.diff + k)); this.rememberPick(); this.renderRegionFoot(); };
    $('diff-minus10').addEventListener('click', () => stepDiff(-10));
    $('diff-plus10').addEventListener('click', () => stepDiff(10));
    $('diff-max').addEventListener('click', () => stepDiff('top'));
    $('start-btn').addEventListener('click', () => this.game.startRun(this.regionSel, this.diff, this.enchFor(this.P.settings.extraEnch, this.diff), this.P.settings.roguelike !== false, this.nightOn()));
    $('night-tog').addEventListener('change', (e) => { this.P.last = { ...(this.P.last || {}), night: e.target.checked }; saveProfile(this.P); this.renderRegions(); this.game.previewRegion(this.regionSel, this.nightOn()); });
    $('portals-ok').addEventListener('click', () => this.closePortals());
    $('rogue-tog').addEventListener('change', (e) => { this.P.settings.roguelike = e.target.checked; saveProfile(this.P); this.renderRegionFoot(); });
    $('hero-tabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (!t) return; this.heroTab = t.dataset.tab; this.renderHero(); });
    $('resume-btn').addEventListener('click', () => this.game.resume());
    $('pause-settings').addEventListener('click', () => { this.settingsReturn = 'pause'; $('pause').classList.add('hidden'); this.show('settings'); });
    $('quit-btn').addEventListener('click', () => this.game.quitRun());
    $('again-btn').addEventListener('click', () => { $('over').classList.add('hidden'); if (this.game.mode !== 'solo') this.game.toMenu(true); else this.game.startRun(this.game.lastRun.region, this.game.lastRun.difficulty, this.game.lastRun.extraEnch, this.game.lastRun.rogue !== false, !!this.game.lastRun.night); });
    $('menu-btn').addEventListener('click', () => { $('over').classList.add('hidden'); this.game.toMenu(false); });
    $('pause-btn').addEventListener('click', () => this.game.pause());
    $('village-btn').addEventListener('click', () => this.game.enterVillage());
    $('v-menu').addEventListener('click', () => this.game.toMenu(false, true));
    $('v-hero').addEventListener('click', () => this.game.openVillageScreen('hero'));
    $('v-towers').addEventListener('click', () => this.game.openVillageScreen('towers'));
    $('v-merc').addEventListener('click', () => this.game.openVillageScreen('mercs'));
    $('vprompt').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.interact(); });
    $('rot-left').addEventListener('click', () => this.game.rotate(-1));
    $('rot-right').addEventListener('click', () => this.game.rotate(1));
    $('next-wave').addEventListener('click', () => this.game.callEarly());
    $('dash-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); this.game.input.dashQueued = true; });
    $('panel').addEventListener('click', (e) => this.panelClick(e));
    $('build-btn').addEventListener('click', () => this.game.toggleBuild());
    $('repair-btn').addEventListener('click', () => this.game.repairAll());
    $('np-go').addEventListener('click', () => this.finishNewPlayer());
    for (const b of [$('skill-1'), $('skill-2'), $('skill-3')]) b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.game.input.skillQueued[+b.dataset.skill] = true; });
    $('lv-pill').addEventListener('click', (e) => { e.stopPropagation(); const w = this.game.world; const ch = w && w.myLevelChoice(); if (ch) this.openLevelUp(w, ch); });
    $('aura-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.input.auraQueued = true; });
    $('stance-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.input.stanceQueued = true; });
    for (const [id, k] of [['pot-hp', 0], ['pot-mana', 1]]) $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.input.potionQueued[k] = true; });
    $('save-new').addEventListener('click', () => { if (!confirm('Start a new hero? Your current hero stays saved under Heroes.')) return; saveProfile(this.P); newSave(); location.reload(); });
    // the phone keyboard's Done/Go key (or Enter) confirms the name too
    $('np-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('np-name').blur(); this.finishNewPlayer(); } });
    // co-op
    $('coop-btn').addEventListener('click', () => { const step = this.setupStep(); if (step) { this.goSetup(step); return; } this.show('coop'); });
    $('coop-host').addEventListener('click', () => this.game.hostCoop());
    $('coop-join').addEventListener('click', () => this.joinByCode());
    $('join-code').addEventListener('input', (e) => { e.target.value = cleanCode(e.target.value); });
    $('join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') this.joinByCode(); });
    $('direct-go').addEventListener('click', () => this.directReply());
    $('direct-paste').addEventListener('click', async () => { try { $('direct-in').value = await navigator.clipboard.readText(); } catch (e) { this.toast('Paste it into the box (long-press, Paste)', '', 2); } });
    $('direct-scan').addEventListener('click', async () => { const t = await this.scan(); if (t) { $('direct-in').value = t; this.directReply(); } });
    $('lobby-leave').addEventListener('click', () => { if (this.game.mode === 'host' && this.game.session && this.game.session.links.size && !confirm('Close the game for everyone?')) return; this.game.leaveCoop(false); this.show('coop'); });
    $('lobby-ready').addEventListener('click', () => { const S = this.game.session; if (S && S.role === 'client') S.setReady(!S.ready); });
    $('lobby-start').addEventListener('click', () => this.startCoop());
    $('invite-btn').addEventListener('click', () => this.makeInvite());
    $('scan-cancel').addEventListener('click', () => { this.scanCancel = true; $('scanner').classList.add('hidden'); });
    // Play: new players first pick a name and class, then spend their two free points
    // (v13) Play enters the village; enterVillage sends a new player through the setup steps first
  }

  show(id) {
    if (id === 'title' && this.game.state === 'vmenu') { this.game.backToVillage(); return; } // a Back button over the village goes back to the village (v13)
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
    document.body.classList.toggle('menu-open', !!id); // a menu over a paused run hides the HUD
    this.screen = id;
    this.updateMercButtons();
    if (id === 'title') this.renderTitle();
    if (id === 'regions') this.renderRegions();
    if (id === 'hero') this.renderHero();
    if (id === 'towers') this.renderTowers();
    if (id === 'settings') this.renderSettings();
    if (id === 'newplayer') this.renderNewPlayer();
    if (id === 'saves') this.renderSaves();
    if (id === 'coop') this.renderCoop();
    if (id === 'lobby') this.renderLobby();
    if (id === 'shop') this.renderShop();
    if (id === 'wizard') this.renderWizard();
    if (id === 'tavern') this.renderTavern();
    if (id === 'mercs') this.renderMercTree();
    if (id === 'title') this.settingsReturn = 'title';
  }

  walletHtml(only) {
    const mats = sorted(this.data.materials).filter((m) => m.kind === 'gem');
    return `<span class="gem gold" title="Gold kept from battles (pays for refunds)">🪙${fmt(Math.floor(this.P.gold || 0))}</span>` + mats.map((m) => `<span class="gem" title="${esc(m.name)}"><span style="color:${m.color}">${iconHtml(m.icon, '♦')}</span>${fmt(this.P.gems[m.id] || 0)}</span>`).join('');
  }

  refreshWallets() { for (const id of ['title-wallet', 'regions-wallet', 'hero-wallet', 'towers-wallet', 'shop-wallet', 'wizard-wallet', 'tavern-wallet', 'mercs-wallet']) if ($(id)) $(id).innerHTML = this.walletHtml(); }

  /* ------------------------------------------------------------ title */

  renderTitle() {
    this.refreshWallets();
    const t = this.P.totals, w = this.data.warnings;
    const step = this.setupStep();
    $('title-hello').textContent = this.P.name ? `Commander ${this.P.name}` : '';
    if (this.P.name) {
      const bt = buildTitle(this.data, this.P), pw = heroPower(this.data, this.P, this.P.classId);
      const dots = bt.gems.map((g) => { const m = this.data.materials[g] || {}; return `<span style="color:${m.color}">${iconHtml(m.icon, '♦')}</span>`; }).join('');
      $('title-build').innerHTML = `${esc(bt.title)} <span class="gems">${dots}</span><small>⚔ ${pw.dps.toFixed(1)} DPS · Strength ${pw.strength.toFixed(3)}</small>`;
    } else $('title-build').innerHTML = '';
    { // version and patch notes (data/game.json "version", "patchNotes")
      const G = this.data.game, notes = G.patchNotes || [];
      $('title-patch').innerHTML = `<div class="ver">Version ${esc(G.version || '')}</div>` + notes.map((n, i) => `<div class="${i ? 'old' : ''}"><h4>${esc(n.version)}<small>${esc(n.title || '')}</small></h4><ul>${(n.notes || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
    }
    let foot = step === 'hero' || step === 'towers' ? `<span class="warn">Spend your free ${step === 'hero' ? 'hero' : 'tower'} tree point before the first battle (press Play).</span><br>` : '';
    foot += t.runs ? `Runs ${t.runs} · Best wave ${t.bestWave} · Monsters slain ${fmt(t.kills)}` : 'Defend the cavern: build towers on the tiles, collect what the monsters drop.';
    if (w.length) foot += `<br><span class="warn">⚠ ${w.length} data warning${w.length > 1 ? 's' : ''} (see the browser console)</span>`;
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
    this.toast(step === 'hero' ? 'Free point: pick any open node in the hero tree' : 'Free point: pick any open node in a tower tree', 'It costs no gems', 3.5);
  }

  renderNewPlayer() {
    const D = this.data;
    $('np-name').value = this.P.name || $('np-name').value || '';
    $('np-classes').innerHTML = sorted(D.classes).map((c) => `<div class="class-card${c.id === this.P.classId ? ' sel' : ''}" data-cls="${c.id}"><h3>${esc(c.name)}</h3><div class="sub">${esc(c.title || '')}</div><p>${esc(c.description || '')}</p></div>`).join('');
    $('np-classes').querySelectorAll('.class-card').forEach((el) => el.addEventListener('click', () => { if (this.P.started) { this.toast('A hero keeps its class', 'Start a new hero under Heroes for another class', 2.5); return; } this.P.classId = el.dataset.cls; this.renderNewPlayer(); }));
    this.game.preview.show($('np-preview'), 'class', this.P.classId);
  }

  finishNewPlayer() {
    const name = $('np-name').value.trim().slice(0, 18);
    if (!name) { this.toast('Enter a name first', '', 1.5); $('np-name').focus(); return; }
    this.P.name = name;
    if (!this.P.started) { this.P.started = true; this.P.free = { hero: 1, towers: 1 }; this.P.inventory = null; ensureInventory(this.data, this.P); }
    saveProfile(this.P);
    this.goSetup(this.setupStep() || 'hero');
  }

  /* ------------------------------------------------------------ regions */

  /** v16: the notice board's world map. Missions are nodes joined by roads; locked ones say what opens them; the
   *  east is uncharted (the old maps wait there as "coming soon"). The card beside the map shows the picked mission. */
  renderRegions() {
    this.refreshWallets();
    const D = this.data, P = this.P;
    const regions = sorted(D.regions).filter((r) => !r.village);
    const playable = regions.filter((r) => !r.soon);
    const L = P.last || {};
    if (this.pickSave !== P) { this.pickSave = P; this.regionSel = null; this.diff = 0; }
    if (!this.regionSel || !D.regions[this.regionSel] || D.regions[this.regionSel].soon) this.regionSel = L.region && D.regions[L.region] && !D.regions[L.region].soon ? L.region : playable[0].id;
    if (!regionUnlocked(D, P, D.regions[this.regionSel])) this.regionSel = playable[0].id;
    this.mapFocus = this.mapFocus && D.regions[this.mapFocus] ? this.mapFocus : this.regionSel;
    const cleared = (r) => Math.max(0, ...Object.entries(P.cleared || {}).filter(([k]) => k.startsWith(r.id + ':')).map(([, v]) => v));
    const best = (r) => Math.max(0, ...Object.entries(P.best || {}).filter(([k]) => k.startsWith(r.id + ':')).map(([, v]) => v));
    const won = (k0) => Object.keys(P.conquered || {}).some((k) => k.startsWith(k0)), nightBest = (r) => Math.max(0, ...Object.entries(P.best || {}).filter(([k]) => k.startsWith(r.id + '~night:')).map(([, v]) => v)); // v35
    const Y = 0.625, pos = (r) => [r.map.x, r.map.y * Y];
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
    // the way on into the uncharted east
    const last = withMap.filter((r) => r.campaign).sort((a, b) => b.campaign - a.campaign)[0];
    if (last) { const [x, y] = pos(last); roads += `<path d="M${x} ${y} Q ${x + 8} ${y - 6} 46 ${30}" class="road soon"/>`; }
    let nodes = '';
    for (const r of withMap) {
      const [x, y] = pos(r), open = regionUnlocked(D, P, r), cl = cleared(r) >= 10, sel = r.id === this.mapFocus;
      const cls = r.soon ? 'soon' : open ? (cl ? 'done' : 'open') : 'locked';
      nodes += `<g class="node ${cls}${sel ? ' picked' : ''}" data-id="${r.id}" transform="translate(${x} ${y})"><circle r="2.6" class="hit"/>${sel ? '<circle r="2.3" class="halo"/>' : ''}<circle r="1.55" class="ring"/><circle r="0.75" class="dot"/>${cl ? '<text class="tick" y="0.55">✓</text>' : ''}${!open && !r.soon ? '<text class="lockic" y="0.5">🔒</text>' : ''}<text class="lbl" y="-2.3">${esc(r.name)}</text></g>`;
    }
    const [hx, hy] = home && home.map ? pos(home) : [6, 4];
    const V = this.mapView || (this.mapView = { x: 0, y: 0, w: 100 });
    const svg = `<svg viewBox="${V.x} ${V.y} ${V.w} ${V.w * 0.625}" preserveAspectRatio="xMidYMid meet" class="wmap">
      <defs>
        <pattern id="wm-hatch" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="1.6" stroke="rgba(60,50,30,.18)" stroke-width=".35"/></pattern>
        <radialGradient id="wm-fog" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#d9cdb0" stop-opacity=".2"/><stop offset="1" stop-color="#bfb193" stop-opacity=".85"/></radialGradient>
      </defs>
      <rect x="0" y="0" width="100" height="62.5" class="paper"/>
      <path class="sea" d="M100 0 L100 62.5 L70 62.5 Q74 56 82 55 Q90 52 88 44 Q86 36 93 31 Q99 26 96 16 Q94 8 100 0 Z"/>
      <path class="land-forest" d="M2 22 Q6 16 14 18 Q24 15 31 21 Q36 28 33 36 Q30 46 22 48 Q12 51 5 47 Q0 40 2 30 Z"/>
      <path class="land-forest" d="M15 6 Q22 4 25 9 Q24 14 18 14 Q13 12 15 6 Z"/>
      <path class="land-rock" d="M2 56 Q8 50 16 52 Q26 49 38 52 Q44 56 42 61 L2 61 Z"/>
      <g class="mtn">${[[21, 13], [25, 11.5], [28.5, 13.2], [32, 11.8], [18, 12.4]].map(([x, y]) => `<path d="M${x - 2.4} ${y + 1.8} L${x} ${y - 2.4} L${x + 2.4} ${y + 1.8} Z"/><path class="snow" d="M${x - 0.8} ${y - 1} L${x} ${y - 2.4} L${x + 0.8} ${y - 1} Z"/>`).join('')}</g>
      <g class="mtn">${[[12, 40], [15, 42], [26, 41], [29.5, 39]].map(([x, y]) => `<path d="M${x - 1.8} ${y + 1.3} L${x} ${y - 1.8} L${x + 1.8} ${y + 1.3} Z"/>`).join('')}</g>
      <path class="river" d="M0 33 Q6 34 9 31 Q13 27 19 29 Q24 31 28 27 Q31 24 36 25"/>
      <g class="trees">${Array.from({ length: 46 }, (_, k) => { const a = k * 2.399, rr = 3 + (k % 9) * 1.45, x = 17 + Math.cos(a) * rr * 1.2, y = 32 + Math.sin(a) * rr * 0.72; return `<path d="M${x.toFixed(2)} ${(y - 1).toFixed(2)} l.7 1.5 h-1.4 Z"/>`; }).join('')}</g>
      <g class="uncharted"><rect x="44" y="10" width="54" height="47" rx="2" class="fogbox"/><rect x="44" y="10" width="54" height="47" rx="2" fill="url(#wm-hatch)"/>
        <path class="land-sand" d="M54 38 Q60 34 68 38 Q72 44 66 48 Q58 50 54 45 Z"/><g class="mtn dim">${[[62, 22], [65.5, 20.5], [69, 22.4], [72, 21]].map(([x, y]) => `<path d="M${x - 2} ${y + 1.6} L${x} ${y - 2} L${x + 2} ${y + 1.6} Z"/>`).join('')}</g>
        <text x="71" y="14" class="unc-title">Uncharted lands</text><text x="71" y="16.6" class="unc-sub">More of the campaign is on its way</text>
        ${[['Frostpeak Pass', 52, 18], ['Sunken Marsh', 56, 53], ['The Black Citadel', 90, 22]].map(([n, x, y]) => `<g transform="translate(${x} ${y})" class="node fake"><circle r="1.2" class="ring"/><text class="lbl" y="-1.9">${n}</text></g>`).join('')}
      </g>
      <path class="sea-edge" d="M100 0 L100 62.5 L70 62.5 Q74 56 82 55 Q90 52 88 44 Q86 36 93 31 Q99 26 96 16 Q94 8 100 0 Z" fill="none"/>
      <g class="roads">${roads}</g>
      <g class="home" transform="translate(${hx} ${hy})" data-home="1"><path d="M-1.6 0.4 L0 -1.3 L1.6 0.4 Z" class="roof"/><rect x="-1.1" y="0.4" width="2.2" height="1.4" class="wall"/><text class="lbl" y="4.1">Haven</text></g>
      <g class="nodes">${nodes}</g>
      <g class="compass" transform="translate(95 57)"><circle r="2.4"/><path d="M0 -2 L0.6 0 L0 2 L-0.6 0 Z"/><text y="-2.8">N</text></g>
    </svg>`;
    $('world-map').innerHTML = svg + `<div class="wm-zoom"><button class="btn round" data-wz="1" title="Zoom in">+</button><button class="btn round" data-wz="-1" title="Zoom out">−</button><button class="btn round" data-wz="0" title="Whole map">⤢</button></div>`;
    this.wireMapZoom();
    for (const g of $('world-map').querySelectorAll('.node[data-id]')) g.addEventListener('click', () => {
      if (this.mapDragged) return; // the end of a drag, not a click
      const r = D.regions[g.dataset.id];
      this.mapFocus = r.id;
      if (regionUnlocked(D, P, r)) { this.regionSel = r.id; this.diff = Math.min(this.diff, maxDifficulty(D, P, r)); this.rememberPick(); this.game.previewRegion(r.id, this.nightOn()); }
      this.renderRegions();
    });
    // the mission card
    const f = D.regions[this.mapFocus], open = regionUnlocked(D, P, f);
    const unlockTxt = f.soon ? 'Coming soon: this part of the campaign is still being made.'
      : !open && f.unlock ? `🔒 Beat the wave ${f.unlock.wave || 10} boss in ${esc((D.regions[f.unlock.region] || {}).name || f.unlock.region)} to open this area.` : '';
    const boss = (f.bosses || []).map((b) => (D.monsters[b] || {}).name || b).join(' or ');
    const card = $('mission-card');
    card.innerHTML = `${f.campaign ? `<div class="mc-num">Mission ${f.campaign}</div>` : ''}<h3>${esc(f.name)}</h3><canvas class="mini" width="320" height="200"></canvas>
      ${this.nightOn(f.id) && f.id === this.regionSel ? `<p class="mc-night">🌙 <b>At night</b>: ${esc(this.nightNote())}. Lamps and fires show the towers what is coming.</p>` : ''}<p>${esc(f.description || '')}</p>
      <div class="mc-meta"><span>${Object.keys(f.gates || {}).length} ${Object.keys(f.gates || {}).length === 1 ? 'way in' : 'ways in'}</span>${boss ? `<span>Boss: ${esc(boss)}</span>` : ''}${best(f) ? `<span>Best wave ${best(f)}</span>` : ''}${cleared(f) >= 10 ? '<span class="ok">✓ Boss beaten</span>' : ''}${won(f.id + ':') ? '<span class="ok">✓ Portals destroyed</span>' : ''}${nightBest(f) ? `<span>🌙 Best wave ${nightBest(f)}</span>` : ''}${won(f.id + '~night:') ? '<span class="ok">✓ Night cleared</span>' : ''}</div>
      ${unlockTxt ? `<div class="mc-lock">${unlockTxt}</div>` : f.id !== this.regionSel ? '' : '<div class="mc-ready">Ready: set the difficulty below and press Start.</div>'}`;
    this.drawMini(card.querySelector('canvas'), f);
    $('start-btn').disabled = !regionUnlocked(D, P, D.regions[this.regionSel]) || this.mapFocus !== this.regionSel;
    this.diff = Math.max(1, Math.min(this.diff || (P.last.difficulty || 1), maxDifficulty(D, P, D.regions[this.regionSel])));
    this.renderRegionFoot();
  }

  /** v17: zoom (wheel, pinch, buttons) and drag on the world map; the view is a viewBox kept between redraws. */
  setMapView(z, fx = 0.5, fy = 0.5) {
    const V = this.mapView, w = Math.max(18, Math.min(100, V.w / z)), h = w * 0.625;
    const cx = V.x + V.w * fx, cy = V.y + V.w * 0.625 * fy;
    V.x = Math.max(0, Math.min(100 - w, cx - w * fx)); V.y = Math.max(0, Math.min(62.5 - h, cy - h * fy)); V.w = w;
    const svg = $('world-map').querySelector('svg.wmap'); if (svg) svg.setAttribute('viewBox', `${V.x} ${V.y} ${V.w} ${h}`);
  }
  wireMapZoom() {
    const host = $('world-map');
    host.querySelectorAll('[data-wz]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const k = +b.dataset.wz; if (!k) { this.mapView = { x: 0, y: 0, w: 100 }; this.setMapView(1); } else this.setMapView(k > 0 ? 1.4 : 1 / 1.4); }));
    if (host.dataset.zoomWired) return;
    host.dataset.zoomWired = '1';
    // where a screen point falls inside the drawn map (0..1 across and down), letterboxing allowed for
    const frac = (cx, cy) => { const svg = host.querySelector('svg.wmap'), r = svg.getBoundingClientRect(), s = Math.min(r.width / 100, r.height / 62.5), w = 100 * s, h = 62.5 * s, ox = r.left + (r.width - w) / 2, oy = r.top + (r.height - h) / 2; return [Math.max(0, Math.min(1, (cx - ox) / w)), Math.max(0, Math.min(1, (cy - oy) / h)), w]; };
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
      V.x = Math.max(0, Math.min(100 - V.w, V.x - dx * k)); V.y = Math.max(0, Math.min(62.5 - V.w * 0.625, V.y - dy * k));
      const svg = host.querySelector('svg.wmap'); if (svg) svg.setAttribute('viewBox', `${V.x} ${V.y} ${V.w} ${V.w * 0.625}`);
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (!pts.size) { last = null; setTimeout(() => { this.mapDragged = false; }, 0); } };
    host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  }

  /** v35: is the picked mission set to night (and open at night)? */
  nightOn(id = this.regionSel || (this.P.last || {}).region) { return !!((this.P.last || {}).night && nightOpen(this.data, this.P, this.data.regions[id])); }
  coopNightOn() { return !!(this.coopNight && nightOpen(this.data, this.P, this.data.regions[this.coopRegion])); }
  nightNote(short) { const N = this.data.game.night || {}; return short ? 'For every player' : `Towers see ${Math.round((1 - (N.towerRange === undefined ? 0.8 : N.towerRange)) * 100)}% less far in the dark · monsters ${Math.round(((N.monsterHp || 1) - 1) * 100)}% tougher · ${N.enchanted || 2}× the enchanted ones`; }

  /** The save keeps the map and difficulty picked last (also before a run is started). */
  rememberPick() { this.P.last = { ...(this.P.last || {}), region: this.regionSel, difficulty: this.diff }; saveProfile(this.P); }

  renderRegionFoot() {
    const r = this.data.regions[this.regionSel], maxD = maxDifficulty(this.data, this.P, r), D = this.data.game.difficulty || {};
    $('diff-val').textContent = this.diff;
    $('diff-minus').disabled = $('diff-minus10').disabled = this.diff <= 1; $('diff-plus').disabled = $('diff-plus10').disabled = $('diff-max').disabled = this.diff >= maxD;
    const size = Math.min(r.size.max || 99, r.size.base + (r.size.perDifficulty || 0) * (this.diff - 1));
    $('diff-note').textContent = `Map ${Math.round(size)} m · Monsters +${Math.round((D.hp || 0) * (this.diff - 1) * 100)}% HP · Drops +${Math.round((D.rewards || 0) * (this.diff - 1) * 100)}%` + (this.diff > 1 ? ` · Each monster: ${this.diff}% resistance spread at random over 8 kinds` : '') + (this.diff >= maxD && (!(D.levels > 0) || maxD < D.levels) ? ` · Reach wave ${D.unlockWave || 10} to unlock ${this.diff + 1}` : '');
    { const on = this.P.settings.roguelike !== false; $('rogue-tog').checked = on; $('rogue-sub').textContent = on ? 'Run-only cards at each level' : 'Levels only raise basic stats'; }
    { const open = nightOpen(this.data, this.P, r), on = this.nightOn(), t = $('night-tog'); t.disabled = !open; t.checked = on; t.closest('label').classList.toggle('off', !open); $('night-sub').textContent = !r.night ? 'No night here' : !open ? `Beat the wave ${(this.data.game.night || {}).from || 10} boss first` : on ? 'Darker and harder' : 'Play it after dark'; }
    this.renderEnchPicker($('ench-pick'), this.diff, this.P.settings.extraEnch || {}, (v) => { this.P.settings.extraEnch = v; saveProfile(this.P); this.renderRegionFoot(); });
    const hp = $('hero-pick');
    hp.innerHTML = `<span class="muted">Hero</span><span class="chip sel">${esc(this.P.name)} · ${esc((this.data.classes[this.P.classId] || {}).name || '')}</span>`;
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
    if (allow < 1) { host.innerHTML = `<span class="muted">Extra enchanted monsters: from difficulty 100 (one per wave per 100 difficulty)</span>`; return; }
    const cur = this.enchFor(sel, diff), used = Object.values(cur).reduce((a, b) => a + b, 0), D = this.data.game.damageTypes || {};
    host.innerHTML = `<span class="muted">Extra enchanted per wave <b>${used} / ${allow}</b></span>` + TYPES.map((t) => {
      const d = D[t] || {}, g = this.data.materials[d.gem] || {};
      return `<span class="chip ench${cur[t] ? ' sel' : ''}" data-et="${t}" title="Tap: one more ${esc(d.name || t)}-enchanted monster each wave (drops ${esc(g.name || '')}). Hold or right-click: one fewer.">${iconHtml(d.icon, '')} ${cur[t] ? '×' + cur[t] : ''}</span>`;
    }).join('') + (used ? '<span class="chip" data-et="clear">Clear</span>' : '');
    host.querySelectorAll('[data-et]').forEach((c) => {
      const t = c.dataset.et;
      const change = (dv) => { const v = { ...cur }; if (t === 'clear') { onChange({}); return; } v[t] = Math.max(0, (v[t] || 0) + dv); if (!v[t]) delete v[t]; if (dv > 0 && used >= allow) { this.toast(`Only ${allow} extra per wave at difficulty ${diff}`, 'Tap Clear, or hold a type to take one away', 1.8); return; } onChange(v); };
      c.addEventListener('click', () => change(1));
      c.addEventListener('contextmenu', (e) => { e.preventDefault(); change(-1); });
      let tm = 0; c.addEventListener('pointerdown', () => { tm = setTimeout(() => { tm = -1; change(-1); }, 500); });
      c.addEventListener('pointerup', (e) => { if (tm === -1) e.stopImmediatePropagation(); clearTimeout(tm); });
    });
  }

  drawMini(cv, r) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, g = r.ground || {};
    ctx.fillStyle = r.sky || '#334'; ctx.fillRect(0, 0, W, H);
    const s = H * 0.78, ox = (W - s) / 2, oy = (H - s) / 2;
    if (r.sea === 'north') { ctx.fillStyle = (r.water && r.water.color) || '#2f7fb5'; ctx.fillRect(0, 0, W, oy + 4); }
    ctx.fillStyle = g.color || '#556'; ctx.fillRect(ox, oy, s, s);
    ctx.strokeStyle = g.edge || '#222'; ctx.lineWidth = 3; ctx.strokeRect(ox, oy, s, s);
    // v16 features: mountain sides, the cliff drop, pools, a palisade
    const band = (side, col, d) => { ctx.fillStyle = col; if (side === 'n') ctx.fillRect(ox, oy, s, d); else if (side === 's') ctx.fillRect(ox, oy + s - d, s, d); else if (side === 'w') ctx.fillRect(ox, oy, d, s); else ctx.fillRect(ox + s - d, oy, d, s); };
    for (const m of r.mountains || []) band(m.side, m.color2 || '#857c70', s * 0.07);
    if (r.drop) { band(r.drop.side, (r.drop.valley || '#4a6a42'), s * (0.5 - (r.drop.at || 0) / 2)); }
    if (r.pools) { ctx.fillStyle = (r.water && r.water.color2) || '#2e6a8c'; for (const [px, py, pr] of [[0.25, 0.3, 0.08], [0.7, 0.25, 0.06], [0.72, 0.68, 0.09], [0.3, 0.75, 0.06]]) { ctx.beginPath(); ctx.ellipse(ox + px * s, oy + py * s, pr * s, pr * s * 0.7, 0, 0, Math.PI * 2); ctx.fill(); } }
    if ((r.rows || []).length) { const zz = oy + (((r.start || [0, 0])[1] + 1) / 2) * s; ctx.strokeStyle = '#5c3e24'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ox, zz); ctx.lineTo(ox + s, zz); ctx.stroke(); }
    // a few props
    let seed = r.id.length * 97;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    const dens = (r.props || []).filter((p) => p.zone === 'inside' && p.blocks).reduce((a, p) => a + (p.density || 0), 0);
    for (let i = 0; i < dens * 900; i++) { ctx.beginPath(); ctx.arc(ox + rand() * s, oy + rand() * s, 3, 0, Math.PI * 2); ctx.fill(); }
    const P = (n) => [ox + ((n[0] + 1) / 2) * s, oy + ((n[1] + 1) / 2) * s];
    const [cx, cy] = P(r.start || [0, 0]);
    // paths from gates
    ctx.strokeStyle = 'rgba(255,120,80,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    for (const gp of Object.values(r.gates || {})) { const [gx, gy] = P(gp); ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(cx, cy); ctx.stroke(); }
    ctx.setLineDash([]);
    for (const gp of Object.values(r.gates || {})) { const [gx, gy] = P(gp); ctx.fillStyle = '#ff5a3a'; ctx.beginPath(); ctx.arc(gx, gy, 6, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#2a0a05'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = '#ffcf5a'; ctx.strokeStyle = '#3a2a05'; ctx.lineWidth = 2;
    ctx.fillRect(cx - 8, cy - 8, 16, 16); ctx.strokeRect(cx - 8, cy - 8, 16, 16);
  }

  /* ------------------------------------------------------------ hero */

  renderHero() {
    this.refreshWallets();
    document.querySelectorAll('#hero-tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === this.heroTab));
    $('hero-class').classList.toggle('hidden', this.heroTab !== 'class');
    $('hero-tree').classList.toggle('hidden', this.heroTab !== 'tree' && this.heroTab !== 'active');
    $('hero-inv').classList.toggle('hidden', this.heroTab !== 'inv');
    if (this.heroTab === 'class') this.renderClasses();
    else if (this.heroTab === 'inv') this.renderInventory();
    else { if (this.lastHeroTreeTab !== this.heroTab) { this.lastHeroTreeTab = this.heroTab; this.selHeroNode = null; this.heroBranch = null; } this.renderTree('hero'); }
  }

  renderClasses() {
    const D = this.data;
    const cards = sorted(D.classes).filter((c) => c.id === this.P.classId).map((c) => {
      const st = heroStats(D, this.P, c.id);
      const basic = D.skills[heroAttack(D, this.P, c.id)];
      const forms = attackForms(D, this.P, c.id).slice(1).map((id) => D.skills[id]).filter(Boolean);
      const skills = forms.length ? forms.map((s) => `${iconHtml(s.icon, '')} ${esc(s.name)}`) : ['<em>New forms in the first branch of the skill tree</em>'];
      const items = Object.values(heroEquip(D, this.P, c.id)).map((id) => D.items[id]).filter(Boolean);
      const bt = buildTitle(D, this.P), pw = heroPower(D, this.P, c.id);
      return `<div class="class-card${c.id === this.P.classId ? ' sel' : ''}" data-cls="${c.id}">
        <h3>${esc(this.P.name || c.name)}</h3><div class="sub">${esc(bt.title)} · ${esc(c.name)}</div><p>${esc(c.description || '')}</p>
        <div class="kv"><span>Best DPS</span><span>${pw.dps.toFixed(1)}</span><span>Strength</span><span>${pw.strength.toFixed(3)} <em class="muted">(DPS ÷ (health + regen))</em></span></div>
        <div class="kv"><span>Health</span><span>${Math.round(st.maxHp)}</span><span>Armour</span><span>${Math.round(st.armour)}</span><span>Speed</span><span>${st.moveSpeed.toFixed(1)}</span><span>Mana</span><span>${Math.round(st.maxMana)} · ${st.manaRegen.toFixed(1)}/s</span><span>Attack</span><span>${basic ? `${iconHtml(basic.icon, '')} ${esc(basic.name)} · 🔷${basic.mana || 0}` : '-'}</span><span>Forms</span><span>${skills.join('<br>')}</span></div>
        <div class="equip">${items.map((it) => `<div><b>${esc(it.name)}</b> <em>${esc((it.stats || []).map((s) => this.fxText(s)).join(', '))}</em></div>`).join('')}</div>
      </div>`;
    });
    const st = heroStats(D, this.P, this.P.classId);
    const summary = Object.entries(STAT_NAMES).map(([k, n]) => {
      let v = st[k]; if (v === undefined || MASTERY_STAT.test(k)) return ''; // (the masteries have their own lines below)
      const isMul = ['damage', 'attackSpeed', 'cooldown', 'attackDamage', 'attackRange', 'dashDistance', 'manaCost', 'goldFind', 'stoneFind', 'gemFind', 'xpGain'].includes(k);
      if (['manaOnHit', 'manaOnKill', 'attackManaCost', 'dodge'].includes(k) && !v) return '';
      v = isMul ? `${Math.round(v * 100)}%` : k === 'critChance' || k === 'dodge' ? `${(v * 100).toFixed(1)}%` : k === 'critDamage' ? `+${Math.round(v * 100)}%` : Number.isInteger(v) ? v : v.toFixed(1);
      return `<span>${n}</span><span>${v}</span>`;
    }).join('') + (() => { // element damage, crit effects and added damage, only where the tree changed them
      let o = '';
      for (const t of TYPES) {
        if (st[t + 'Damage'] && Math.abs(st[t + 'Damage'] - 1) > 1e-6) o += `<span>${typeIcon(D, t)} ${typeName(D, t)} damage</span><span>${Math.round(st[t + 'Damage'] * 100)}%</span>`;
        const cp = st[t + 'CritPower']; if (cp) o += `<span>${typeIcon(D, t)} ${typeName(D, t)} crit power</span><span>+${Math.round(cp * 100)}%</span>`;
        if (st[t + 'Flat']) o += `<span>${typeIcon(D, t)} Flat ${t} damage</span><span>+${st[t + 'Flat']}</span>`;
      }
      // v24: the basic attack's own, then the two masteries
      for (const [k, n] of [['basicCrit', '⚔ Basic attack crit chance'], ['attackPower', '🗡 Attack damage'], ['attackCrit', '🗡 Attack crit chance'], ['attackCritDamage', '🗡 Attack crit damage'], ['attackArea', '🗡 Attack area'], ['attackCooldown', '🗡 Attack recharge time'], ['attackCost', '🗡 Attack mana cost'], ['spellDamage', '📖 Spell damage'], ['spellCrit', '📖 Spell crit chance'], ['spellCritDamage', '📖 Spell crit damage'], ['spellArea', '📖 Spell area'], ['spellCooldown', '📖 Spell recharge time'], ['spellCost', '📖 Spell mana cost']]) if (st[k]) o += `<span>${n}</span><span>${st[k] > 0 ? '+' : '−'}${Math.round(Math.abs(st[k]) * 1000) / 10}%</span>`;
      if (st.critEffect) o += `<span>Crit effect strength</span><span>+${Math.round(st.critEffect * 100)}%</span>`;
      if (st.critDuration) o += `<span>Crit effect duration</span><span>+${Math.round(st.critDuration * 100)}%</span>`;
      if (st.critFreeze) o += `<span>Cold crits freeze</span><span>${Math.round(st.critFreeze * 100)}%</span>`;
      if (st.novaChain) o += `<span>Seismic nova chains</span><span>+${st.novaChain}</span>`;
      if (st.extraHits) o += `<span>Extra hits</span><span>+${Math.round(st.extraHits * 100)}%</span>`;
      if (st.extraProj) o += `<span>Extra shots</span><span>+${Math.round(st.extraProj * 100)}%</span>`;
      if (st.pierce) o += `<span>Pierce</span><span>+${Math.round(st.pierce * 100)}%</span>`;
      if (st.splash) o += `<span>Shockwave</span><span>${st.splash.toFixed(2)} m</span>`;
      if (st.attackArc) o += `<span>Wider swings</span><span>+${st.attackArc}°</span>`;
      // Fury (v14)
      if (st.furyBurning) o += `<span>🔥 vs burning monsters</span><span>+${Math.round(st.furyBurning * 100)}%</span>`;
      if (st.bloodlust) o += `<span>🩸 Bloodlust stacks</span><span>up to ${Math.floor(st.bloodlust)} (+${Math.floor(st.bloodlust) * 2}%), ${5 + (st.furyDuration || 0)} s</span>`;
      if (st.critIgnite) o += `<span>💥 Crits ignite</span><span>${Math.round(st.critIgnite * 100)}%</span>`;
      if (st.furyLowHp) o += `<span>😤 Under half health</span><span>+${Math.round(st.furyLowHp * 100)}%</span>`;
      if (st.execute) o += `<span>🗡 vs monsters under 35%</span><span>+${Math.round(st.execute * 100)}%</span>`;
      if (st.burnKillHeal) o += `<span>❤‍🔥 Heal per burning kill</span><span>${Math.round(st.burnKillHeal * 100)}% health</span>`;
      for (const [k, v] of Object.entries(st)) { const m = /^gain([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(k); if (m && v) o += `<span>${m[1]} → ${m[2].toLowerCase()}</span><span>+${Math.round(v * 100)}%</span>`; }
      return o;
    })();
    $('hero-class').innerHTML = `<div class="class-layout"><div class="preview-box big" id="hero-preview"></div><div class="class-grid">${cards.join('')}</div></div><h3 style="font-family:var(--display);margin:12px 0 6px">${esc(D.classes[this.P.classId].name)} — all bonuses</h3><div class="kv" style="max-width:420px;background:var(--panel);padding:10px;border-radius:10px">${summary}</div><p class="muted">A hero keeps its class: for another class, start a new hero (main menu → Heroes). Change weapons in the Inventory.</p>`;
    this.game.preview.show($('hero-preview'), 'class', this.P.classId, heroEquip(D, this.P, this.P.classId));
  }

  /* ------------------------------------------------------------ inventory (first framework: equipment and a bag) */

  /** One line for a stat effect: "+12% Attack speed", "+5 Armour" (modifier texts when there is one). */
  fxText(e, modId) {
    const D = this.data, PCT = new Set(['critChance', 'clawSkill', 'woundDuration', 'woundPower', 'woundDamage', 'critDamage', 'dodge', 'lifeLeech', 'extraHits', 'extraProj', 'attackArea', 'attackCrit', 'attackPower', 'attackCritDamage', 'attackCooldown', 'attackCost', 'basicCrit', 'spellCost', 'spellCrit', 'spellCritDamage', 'spellArea', 'spellDamage', 'spellCooldown', 'flaskSave']);
    const v = e.value, s = e.mode === 'mult' || PCT.has(e.stat) || /^skill_.+_(damage|cooldown|duration|area|mana)$/.test(e.stat) ? `${Math.round(Math.abs(v) * 1000) / 10}%` : `${Math.round(Math.abs(v) * 10) / 10}`;
    const d = modId && D.modifiers && D.modifiers[modId];
    if (d && d.text && d.effects.length === 1) return d.text.replace('{0}', s);
    return `${v < 0 ? '−' : '+'}${s} ${statName(e.stat)}`;
  }
  /** v19: a skill's tags (Spell, Attack, Area, Cold...) and, for damaging skills, its crit and ailments with the points spent. */
  /** v24: which mastery helps this skill or basic attack, and with how much so far. */
  schoolHtml(sk) {
    if (!sk || !sk.school) return '';
    const both = sk.school === 'both', spell = schoolOf(sk) === 'spell', M = mastery(heroStats(this.data, this.P, this.P.classId), sk), pc = (v) => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 1000) / 10}%`;
    const got = [[M.dmg, 'damage'], [M.crit, 'crit'], [M.critDmg, 'crit damage'], [M.area, 'area'], [M.cd, 'recharge time'], [M.cost, 'mana cost']].filter((x) => x[0]).map((x) => `${pc(x[0])} ${x[1]}`);
    return `<div class="muted">${both ? '🗡📖 An attack and a spell: helped by <b>Attack Mastery</b> and <b>Spell Mastery</b>' : spell ? '📖 A spell: helped by <b>Spell Mastery</b>' : '🗡 An attack: helped by <b>Attack Mastery</b>'}${got.length ? ` (${got.join(', ')})` : ''}</div>`;
  }
  skillTagsHtml(sk) {
    const P = this.P, D = this.data;
    const pts = (k) => { let v = 0; for (const m of Object.values(D.skilltree)) if (m.branch === sk.id) for (const e of m.effects || []) if (e.stat === `skill_${sk.id}_${k}`) v += e.perPoint * (P.hero[m.id] || 0); return v; };
    const st = heroStats(D, P, P.classId), MA = mastery(st, sk), bits = [];
    if (sk.damage) bits.push(`crit ${(((sk.critChance || 0) + (st.critChance || 0) + pts('crit') + MA.crit) * 100).toFixed(1)}% × ${((sk.critMultiplier || 1.5) + (st.critDamage || 0) + pts('critDamage') + MA.critDmg).toFixed(2)}`);
    const ail = 1 + MA.ail;
    if (sk.slow) bits.push(`chills ${Math.round(sk.slow.amount * 100)}% for ${(sk.slow.duration * ail * (1 + pts('chill'))).toFixed(1)}s`);
    if (sk.freeze) bits.push(`${Math.round(Math.min(1, sk.freeze.chance + pts('freezeChance')) * 100)}% to freeze for ${(sk.freeze.duration * ail * (1 + pts('freezeDuration'))).toFixed(1)}s`);
    if (sk.stun) bits.push(`stuns for ${(sk.stun * ail * (1 + pts('stun'))).toFixed(1)}s`);
    { const T = (D.game.damageTypes || {})[sk.damageType || 'physical'], ap = pts('ailment'), ov = pts('overwhelm'), vir = pts('dot'); // v20
      if (sk.damage && T && T.crit && T.crit.effect) bits.push(`crits ${esc(T.crit.effect)}${ap ? ` +${Math.round(ap * 100)}%` : ''}${ov ? ` · overwhelm +${Math.round(ov * 100)}%` : ''}`);
      if (vir) bits.push(`poison +${Math.round(vir * 100)}% damage, ${Math.round(vir * 62.5)}% faster`); }
    const tags = (sk.tags || []).map((t) => `<span class="sk-tag t-${esc(t.toLowerCase().replace(/[^a-z]/g, ''))}">${esc(t)}</span>`).join('');
    return (tags ? `<div class="sk-tags">${tags}</div>` : '') + this.schoolHtml(sk) + (bits.length ? `<div class="muted">${bits.join(' · ')}</div>` : '');
  }

  /** An item's card (inventory, shop, wizard): name in its rarity's colour, level, base stats and modifiers. */
  itemCardHtml(it, extra = '') {
    const D = this.data, b = D.items[it.base] || {}, R = rarityOf(D, it.rarity);
    const pic = this.itemPic(b);
    const slotNames = slotsFor(D, b.id).map((x) => (EQUIP_SLOTS.find((q) => q[0] === x) || [, x])[1]);
    const atk = b.attack && D.skills[b.attack];
    return `<div class="inv-pic">${pic}</div><h3 style="color:${R.color}">${esc(it.name || b.name || it.base)}</h3><div class="muted">${esc(R.label)} · item level ${it.ilvl || 1} · ${esc([...new Set(slotNames)].join(' / '))}${b.twoHanded ? ' · two-handed' : ''}</div><div class="desc">${esc(b.description || '')}</div>` +
      ((b.stats || []).length ? `<div class="mods base">${b.stats.map((x) => `<div>${esc(this.fxText(x))}</div>`).join('')}</div>` : '') +
      ((it.mods || []).length ? `<div class="mods">${it.mods.map((m) => `<div style="color:${rarityOf(D, m.r).color}">${(m.fx || []).map((x) => esc(this.fxText(x, m.id))).join(', ')}</div>`).join('')}</div>` : '') +
      (atk ? `<div class="desc">Attack: <b>${iconHtml(atk.icon, '')} ${esc(atk.name)}</b> (${esc(atk.damageType || 'physical')})</div>` : '') +
      (b.grantSkill && D.skills[b.grantSkill] ? `<div class="desc">Grants: <b>${esc(D.skills[b.grantSkill].name)}</b></div>` : '') +
      (b.kind === 'shield' ? '<div class="muted">Can also be slung on your <b>Back</b>: half its stats and modifiers, and shield skills still work, with 50% longer cooldowns and half damage.</div>' : '') + extra;
  }
  itemPic(b) { const url = this.game.itemIcons && this.game.itemIcons.get(b.id); return url ? `<img src="${url}" alt="" draggable="false">` : `<span class="ic">${iconHtml(b.icon, '◆')}</span>`; }

  /** A preview of its own for the mercenary drawer, so the hero preview beside it keeps showing (v13). */
  mercPreview() { if (!this._mercPrev) this._mercPrev = new this.game.preview.constructor(this.game.data); return this._mercPrev; }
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
    const rc = (it) => rarityOf(D, it.rarity).color;
    let slots = '';
    // v19: a paper doll: head on top, weapons beside the body, the back (quiver or a slung shield) below, rings and charms at the sides
    const AREA = { head: 'head', mainHand: 'main', offHand: 'off', body: 'body', hands: 'hands', feet: 'feet', quiver: 'back', ring1: 'ring1', ring2: 'ring2', charm1: 'ch1', charm2: 'ch2', charm3: 'ch3' };
    const HINT = { head: '⛑', mainHand: '⚔', offHand: '🛡', body: '👕', hands: '🧤', feet: '👢', quiver: '🎒', ring1: '💍', ring2: '💍', charm1: '✦', charm2: '✦', charm3: '✦' };
    for (const [slot, name] of EQUIP_SLOTS) {
      const it = itemOf(eq[slot]), b = it && D.items[it.base];
      slots += `<div style="grid-area:${AREA[slot] || 'auto'}" class="slot${slot === 'quiver' && b && b.kind === 'shield' ? ' slung' : ''}${b ? ' filled' : ''}${sel && sel.slot === slot && !sel.merc ? ' sel' : ''}" data-slot="${slot}"${b ? ` data-uid="${it.uid}" style="border-color:${rc(it)}"` : ''} title="${esc(b ? it.name || b.name : name)}">${b ? this.itemPic(b) : `<span class="ic ghost">${HINT[slot] || '＋'}</span>`}<span class="nm">${b ? esc(b.name) : name}</span></div>`;
    }
    let bag = '';
    for (let i = 0; i < BAG_SIZE; i++) {
      const it = inv.bag[i], b = it && D.items[it.base], on = it && Object.values(eq).includes(it.uid), mw = it && mercWears(P, it.uid);
      bag += it && b ? `<div class="bag-cell${on ? ' eq' : ''}${mw ? ' meq' : ''}${sel && sel.uid === it.uid ? ' sel' : ''}" data-uid="${it.uid}" data-bag="1" title="${esc(it.name || b.name)}" style="border-color:${rc(it)}">${this.itemPic(b)}<small style="color:${rc(it)}">${esc(b.name)}</small></div>` : '<div class="bag-cell empty" data-bag="1"></div>';
    }
    let info = '<div class="muted">Tap an item to see it, or drag it onto a slot (the slots it fits light up). Drag an equipped item back into the bag to take it off. Items have a rarity and random modifiers; the wizard in the village can combine two of a kind. Your mercenary\'s gear is in the pull-out tab on the right.</div>';
    const pick = sel && (sel.uid ? itemOf(sel.uid) : sel.merc ? itemOf(((M || {}).equip || {})[sel.slot]) : itemOf(eq[sel.slot]));
    const pb = pick && D.items[pick.base];
    if (pb) {
      const on = Object.entries(eq).find(([, u]) => u === pick.uid), mw = mercWears(P, pick.uid);
      const tags = new Set([pb.kind]); if (['sword', 'dagger', 'claw', 'mace', 'hammer'].includes(pb.kind)) { tags.add('melee'); if (!pb.twoHanded) tags.add('oneHandMelee'); } if (pb.twoHanded && pb.attack) tags.add('twoHanded');
      const skills = Object.values(D.skills).filter((k) => k.active && (k.weapon || []).some((t) => tags.has(t))).map((k) => k.name);
      info = this.itemCardHtml(pick, (skills.length ? `<div class="muted">Lets you use: ${esc(skills.join(', '))}</div>` : '') + `<div class="muted">Sells for 🪙${sellPrice(D, pick)} at the merchant.</div>` +
        `<div class="learn-row">${on ? `<button class="btn" id="inv-unequip">Take off</button>` : mw ? `<button class="btn" id="inv-munequip">Take it off the mercenary</button>` : `<button class="btn primary" id="inv-equip">Equip</button>${M ? '<button class="btn" id="inv-mequip">Give to mercenary</button>' : ''}<button class="btn danger" id="inv-trash" title="Throw it away">🗑</button>`}</div>`);
    }
    // the mercenary: a drawer that slides out of the right side
    const md = M && D.mercenaries[M.type];
    let merc = '';
    if (md) {
      let ms = '';
      for (const [slot, name] of MERC_SLOTS) { const it = itemOf((M.equip || {})[slot]), b = it && D.items[it.base]; ms += `<div class="slot mslot${b ? ' filled' : ''}${sel && sel.merc && sel.slot === slot ? ' sel' : ''}" data-mslot="${slot}"${b ? ` data-uid="${it.uid}" style="border-color:${rc(it)}"` : ''}>${b ? this.itemPic(b) : '<span class="ic">＋</span>'}<span class="nm">${b ? esc(b.name) : name}</span></div>`; }
      const st = mercStats(D, P, 1) || {};
      merc = `<div class="merc-head"><b>${iconHtml(md.icon, '')} ${esc(M.name)}</b><small>${esc(md.name)} · ${esc(md.title || '')}</small></div><div class="preview-box" id="merc-preview"></div><div class="equip-grid">${ms}</div><div class="muted">Health ${Math.round(st.maxHp || 0)} · armour ${Math.round(st.armour || 0)} (at level 1; grows with your level). Uses: ${esc((md.weapons || []).join(', '))}.</div>`;
    } else merc = '<div class="muted">No mercenary yet. Hire one at the tavern in the village: they fight beside you in every battle and wear gear from your bag.</div>';
    const keepScroll = $('inv-bag') ? $('inv-bag').scrollTop : 0;
    $('hero-inv').innerHTML = `<div class="inv-left"><div class="doll"><div class="preview-box" id="inv-preview" style="grid-area:prev"></div>${slots}</div></div><div class="inv-mid"><div class="muted">Bag ${inv.bag.length} / ${BAG_SIZE}</div><div class="bag-wrap"><div class="bag" id="inv-bag">${bag}</div><div class="vscroll" id="inv-bag-scroll" title="Scroll the bag"><button class="vs-btn up" aria-label="Scroll up">▲</button><div class="vs-track"><i class="vs-thumb"></i></div><button class="vs-btn down" aria-label="Scroll down">▼</button></div></div></div><div class="inv-info">${info}</div>` +
      `<div class="merc-drawer${this.mercOpen ? ' open' : ''}" id="merc-drawer"><button class="merc-tab" id="merc-tab">${iconHtml(md && md.icon, '🗡')}<span>Mercenary</span></button><div class="merc-body">${merc}</div></div>`;
    const done = (err) => { if (err) { this.toast(err, '', 1.8); this.game.sfx('warning'); } else { saveProfile(P); this.game.sfx('click'); } this.renderInventory(); };
    const be = $('inv-equip'); if (be) be.addEventListener('click', () => done(equipItem(D, P, pick.uid)));
    const bu = $('inv-unequip'); if (bu) bu.addEventListener('click', () => { const on = Object.entries(eq).find(([, u]) => u === pick.uid); if (on) unequipItem(D, P, on[0]); done(''); });
    const bm = $('inv-mequip'); if (bm) bm.addEventListener('click', () => { this.mercOpen = true; done(mercEquip(D, P, pick.uid)); });
    const bmu = $('inv-munequip'); if (bmu) bmu.addEventListener('click', () => { mercTakeOff(P, pick.uid); done(''); });
    const bt = $('inv-trash'); if (bt) bt.addEventListener('click', () => { if (!confirm(`Throw away ${pick.name || pb.name} for good?`)) return; this.invSel = null; done(discardItem(D, P, pick.uid)); });
    $('merc-tab').addEventListener('click', () => { this.mercOpen = !this.mercOpen; $('merc-drawer').classList.toggle('open', this.mercOpen); if (this.mercOpen && md) this.mercPreview().show($('merc-preview'), 'model', md.model, this.mercLook()); });
    this.wireInventoryDrag(inv);
    $('inv-bag').scrollTop = keepScroll;
    this.scrollbar($('inv-bag'), $('inv-bag-scroll'));
    this.game.preview.show($('inv-preview'), 'class', P.classId, heroEquip(D, P, P.classId));
    if (this.mercOpen && md) setTimeout(() => { if ($('merc-preview')) this.mercPreview().show($('merc-preview'), 'model', md.model, this.mercLook()); }, 0);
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

  /** Drag and drop: hold an item (bag or slot) and drop it on a slot to equip it (yours or the mercenary's), or on the bag to take it off. A tap selects. */
  wireInventoryDrag(inv) {
    const D = this.data, P = this.P, root = $('hero-inv');
    root.querySelectorAll('[data-uid], .slot').forEach((el) => el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      const uid = el.dataset.uid, fromSlot = el.classList.contains('slot') ? (el.dataset.slot || el.dataset.mslot) : null, fromMerc = !!el.dataset.mslot;
      const x0 = e.clientX, y0 = e.clientY; let ghost = null, over = null;
      const it = uid && inv.bag.find((x) => x.uid === uid), base = it && D.items[it.base];
      const fits = base ? slotsFor(D, base.id) : [];
      const mfits = base ? MERC_SLOTS.filter(([, , t]) => t.includes(base.slot) || (base.offHand && false)).map((s) => s[0]) : [];
      const move = (ev) => {
        if (!ghost) {
          if (!base || Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
          ghost = el.cloneNode(true); ghost.className = 'drag-ghost'; document.body.append(ghost);
          root.querySelectorAll('.slot[data-slot]').forEach((s) => s.classList.toggle('can-drop', fits.includes(s.dataset.slot)));
          root.querySelectorAll('.slot[data-mslot]').forEach((s) => s.classList.toggle('can-drop', mfits.includes(s.dataset.mslot)));
          if (fromSlot) $('inv-bag').classList.add('can-drop');
        }
        ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
        const t = document.elementFromPoint(ev.clientX, ev.clientY);
        over = t && (t.closest('.slot') || t.closest('#inv-bag'));
        root.querySelectorAll('.drop-over').forEach((q) => q.classList.remove('drop-over'));
        if (over) over.classList.add('drop-over');
      };
      const up = () => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        if (!ghost) { this.invSel = fromSlot ? { slot: fromSlot, merc: fromMerc } : uid ? { uid } : null; this.renderInventory(); return; }
        ghost.remove();
        let err = '';
        if (over && over.dataset.mslot) { if (over.dataset.mslot !== fromSlot || !fromMerc) err = mercEquip(D, P, uid, over.dataset.mslot); }
        else if (over && over.classList.contains('slot')) { if (over.dataset.slot !== fromSlot || fromMerc) err = equipItem(D, P, uid, over.dataset.slot); }
        else if (over && over.id === 'inv-bag' && fromSlot) { if (fromMerc) mercTakeOff(P, uid); else unequipItem(D, P, fromSlot); }
        else { this.renderInventory(); return; }
        this.invSel = { uid };
        if (err) { this.toast(err, '', 1.8); this.game.sfx('warning'); } else { saveProfile(P); this.game.sfx('click'); }
        this.renderInventory();
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }));
  }

  /* ------------------------------------------------------------ heroes (save files) */

  renderSaves() {
    const D = this.data, S = saveList();
    $('saves-list').innerHTML = S.list.map((e) => {
      const p = e.id === S.current ? this.P : peekSave(e.id);
      const cls = D.classes[(p && p.classId) || e.classId];
      let title = '', power = '';
      try { if (p && p.hero) { title = buildTitle(D, p).title; const pw = heroPower(D, { ...p, settings: {} }, p.classId); power = `⚔ ${pw.dps.toFixed(1)} DPS · Strength ${pw.strength.toFixed(3)}`; } } catch (err) { /* an old save */ }
      const t = (p && p.totals) || {};
      return `<div class="save-card${e.id === S.current ? ' cur' : ''}"><h3>${esc((p && p.name) || e.name || 'New hero')}</h3><div class="muted">${esc(title || (cls ? cls.name : ''))}${cls ? ` · ${esc(cls.name)}` : ''}</div><div class="muted">${power}</div><div class="muted">Runs ${t.runs || 0} · Best wave ${t.bestWave || 0}</div>
        <div class="row">${e.id === S.current ? '<span class="using-tag">Playing</span>' : `<button class="btn primary tiny" data-load="${e.id}">Play this hero</button>`}<button class="btn danger tiny" data-del="${e.id}">Delete</button></div></div>`;
    }).join('') || '<div class="muted">No heroes yet.</div>';
    $('saves-list').querySelectorAll('[data-load]').forEach((b) => b.addEventListener('click', () => { saveProfile(this.P); useSave(b.dataset.load); location.reload(); }));
    $('saves-list').querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.del, e = S.list.find((x) => x.id === id);
      if (!confirm(`Delete the hero "${(e && e.name) || 'New hero'}" for good? Its gems and trees are lost.`)) return;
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
      tab = document.createElement('button'); tab.className = 'pull-tab'; tab.title = 'Show every skill, grouped';
      tab.addEventListener('click', () => { this.indexOpen[paneId] = !this.indexOpen[paneId]; pane.classList.toggle('index-open', this.indexOpen[paneId]); });
      pane.appendChild(tab);
      box = document.createElement('div'); box.className = 'branch-index'; pane.appendChild(box);
    }
    tab.innerHTML = '<span>›</span><b>All</b>';
    const n = groups.reduce((a, g) => a + g.items.length, 0);
    box.innerHTML = `<div class="bi-head"><b>All skills</b> <small class="muted">${n} · pick one to open its tree</small><button class="btn small bi-close" title="Close">‹ Back</button></div>` + groups.filter((g) => g.items.length).map((g) =>
      `<div class="bi-group"><div class="bi-title">${esc(g.name)} <small>${g.items.length}</small></div><div class="bi-items">${g.items.map((it) =>
        `<button class="bi-item${it.id === current ? ' on' : ''}${it.pts ? ' has' : ''}" data-pick="${esc(it.id)}"><span class="bi-ic">${iconHtml(it.icon || '•')}</span><span class="bi-txt"><b>${esc(it.name)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>${it.pts ? `<span class="bi-pts">${it.pts}</span>` : ''}</button>`).join('')}</div></div>`).join('');
    box.querySelector('.bi-close').addEventListener('click', () => { this.indexOpen[paneId] = false; pane.classList.remove('index-open'); });
    box.querySelectorAll('[data-pick]').forEach((el) => el.addEventListener('click', () => { this.indexOpen[paneId] = false; pane.classList.remove('index-open'); pick(el.dataset.pick); const on = pane.querySelector('.branch-col .branch.on'); if (on) on.scrollIntoView({ block: 'center', behavior: 'smooth' }); }));
    pane.classList.toggle('index-open', !!this.indexOpen[paneId]);
  }

  renderTowers() {
    this.refreshWallets();
    const tabs = [{ id: 'all', name: 'All towers' }, ...sorted(this.data.towers).map((t) => ({ id: t.id, name: t.name.replace(' Tower', ''), icon: t.icon }))];
    $('tower-tabs').innerHTML = tabs.map((t) => `<button class="tab${t.id === this.towerTab ? ' active' : ''}" data-tab="${t.id}">${t.icon ? iconHtml(t.icon, '') + ' ' : ''}${esc(t.name)}</button>`).join('');
    $('tower-tabs').querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { this.towerTab = b.dataset.tab; this.selTowerNode = null; if (b.dataset.tab === 'all') this.towerEvo = false; this.renderTowers(); }));
    this.renderTree('towers');
  }

  /** Over a tower's tree: switch between its primary tree and its evolution tree. */
  evoSwitchHtml() {
    const D = this.data, id = this.towerTab;
    if (id === 'all' || !Object.values(D.towertree).some((n) => n.tree === id && n.evolution)) return '';
    const need = evolutionGate(D), have = primaryPoints(D, this.P, id), open = have >= need, evo = evolutionPoints(D, this.P, id);
    return `<div class="tree-switch"><button class="tab${this.towerEvo ? '' : ' active'}" data-evo="0">Primary <small>${have} pts</small></button><button class="tab evo${this.towerEvo ? ' active' : ''}${open ? '' : ' shut'}" data-evo="1">⚡ Evolution <small>${open ? `${evo} pts` : `🔒 ${have}/${need}`}</small></button></div>` +
      (this.towerEvo && !open ? `<div class="evo-gate">🔒 The ${esc(D.towers[id].name)} evolution tree opens at <b>${need}</b> points in its primary tree (you have ${have}). Its upgrades are wilder, and every point makes these towers look stronger.</div>` : '');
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
      const all = Object.values(table).filter((n) => n.tree === this.towerTab && !!n.evolution === !!this.towerEvo);
      const ids = [...new Set(all.map((n) => n.branch || n.id))];
      branches = ids.map((id) => {
        const bn = all.filter((n) => (n.branch || n.id) === id), root = table[id] && bn.includes(table[id]) ? table[id] : bn[0];
        return { id, name: root.name, icon: root.icon, root, nodes: bn, spent: bn.reduce((a, n) => a + (P.towers[n.id] || 0), 0) };
      }).sort((a, b) => (a.root.pos[1] - b.root.pos[1]) || (a.root.pos[0] - b.root.pos[0]));
      const bk = `${this.towerTab}:${this.towerEvo}`;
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
      const shut = this.towerEvo && this.towerTab !== 'all' && this.evoSwitchHtml().includes('evo-gate');
      col.innerHTML = shut ? '' : branches.map((b) => {
        const n = b.root, rk = P.towers[n.id] || 0, c = canLearn(D, P, 'towers', n), gem = D.materials[n.cost.gem] || {};
        const cls = ['node', 'root', rk >= maxOf(n) ? 'max' : rk > 0 ? 'has' : '', c.ok ? 'can' : 'avail'].join(' ');
        return `<div class="branch${b.id === this.towerBranch ? ' on' : ''}" data-branch="${b.id}"><div class="${cls}">${iconHtml(n.icon, '•')}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${rk}${maxOf(n) < Infinity ? '/' + n.maxPoints : ''}</span></div><div class="bname">${esc(b.name)}<small>${b.spent ? `${b.spent} pt${b.spent > 1 ? 's' : ''}` : `${b.nodes.length} skills`}</small></div></div>`;
      }).join('');
      col.querySelectorAll('[data-branch]').forEach((el) => el.addEventListener('click', () => {
        const b = branches.find((x) => x.id === el.dataset.branch);
        this.towerBranch = b.id; this.selTowerNode = b.root.id; this.renderTree('towers');
      }));
      { // v18: grouped by the gem the branch is paid in
        const byGem = new Map();
        for (const b of shut ? [] : branches) { const g = b.root.cost.gem, m = D.materials[g] || {}; if (!byGem.has(g)) byGem.set(g, { name: `${iconHtml(m.icon, '')} ${m.name || g} skills`.trim(), items: [] }); byGem.get(g).items.push({ id: b.id, icon: b.root.icon, name: b.root.name, sub: b.nodes.length > 1 ? `${b.nodes.length} skills` : '', pts: b.spent }); }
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
        const extra = active && b.kind === 'move' ? `<div class="slotno">Dodge button</div>${need ? `<div class="need">🔒 ${esc(need.replace('Needs a ', ''))}</div>` : ''}` : active && b.kind === 'aura' ? `${P.aura === b.id ? '<div class="slotno">Aura ✓</div>' : '<div class="slotno muted">Aura</div>'}${need ? `<div class="need">🔒 ${esc(need.replace('Needs a ', ''))}</div>` : ''}<div class="order-btns"><button data-mv="-1" title="Move up">▲</button><span class="drag" title="Hold and drag to reorder">☰</span><button data-mv="1" title="Move down">▼</button></div>` : active ? `${slot >= 0 ? `<div class="slotno">${slot < 3 ? `Button ${slot + 1}` : `Key ${slot + 1}`}</div>` : ''}${need ? `<div class="need">🔒 ${esc(need.replace('Needs a ', ''))}</div>` : ''}<div class="order-btns"><button data-mv="-1" title="Move up">▲</button><span class="drag" title="Hold and drag to reorder">☰</span><button data-mv="1" title="Move down">▼</button></div>` : '';
        return `<div class="branch${b.id === this.heroBranch ? ' on' : ''}" data-branch="${b.id}"><div class="${cls}">${iconHtml(n.icon || b.icon)}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${rk}${maxOf(n) < Infinity ? '/' + n.maxPoints : ''}</span></div><div class="bname">${esc(b.name)}<small>${b.spent ? `${b.spent} pt${b.spent > 1 ? 's' : ''}` : ''}</small></div>${extra}</div>`;
      }).join('');
      col.querySelectorAll('[data-branch]').forEach((el) => el.addEventListener('click', (e) => {
        if (e.target.closest('.order-btns') || performance.now() - (this.dragJustEnded || 0) < 300) return;
        const b = branches.find((x) => x.id === el.dataset.branch);
        this.heroBranch = b.id; this.selHeroNode = b.root.id; this.renderTree('hero');
      }));
      if (active) this.wireSkillOrder(col, branches.filter((b) => b.kind === 'skill' || b.kind === 'aura').map((b) => b.id));
      { // v18: every branch, grouped (actives: dodge, auras, summons, then by damage type)
        const groups = new Map(), add = (k, name, it) => { if (!groups.has(k)) groups.set(k, { name, items: [] }); groups.get(k).items.push(it); };
        const order = ['move', 'aura', 'summon', ...TYPES, 'support', 'tree'];
        for (const b of branches) {
          const sk = D.skills[b.id] || {}, it = { id: b.id, icon: b.root.icon || b.icon, name: b.name, sub: b.nodes.length > 1 ? `${b.nodes.length} skills` : '', pts: b.spent };
          if (!active) add('tree', 'Passive trees', it);
          else if (b.kind === 'move') add('move', 'Dodge', it);
          else if (b.kind === 'aura') add('aura', 'Auras', it);
          else if (/^summon_|^effigy/.test(b.id) || sk.summon) add('summon', 'Summons', it);
          else if (sk.damageType) add(sk.damageType, `${typeIcon(D, sk.damageType) || ''} ${typeName(D, sk.damageType)} skills`.trim(), it);
          else add('support', 'Songs & support', it);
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
      html += `<div class="${cls}" data-node="${n.id}" style="left:${px(n) * GX + 35}px;top:${py(n) * GY + 35}px" title="${esc(n.name)}">${iconHtml(n.icon, '•')}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${using ? 'in use' : `${rk}${maxOf(n) < Infinity ? '/' + n.maxPoints : ''}`}</span></div>`;
    }
    html += '</div></div>';
    const vkey = treeKey === 'hero' ? `${this.heroTab}:${this.heroBranch}` : `${this.towerTab}:${this.towerEvo}:${this.towerBranch || ''}`;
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
          const need = (sk.weapon || []).map((k) => (Object.values(D.items).filter((i) => i.kind === k).sort((a, b) => (a.minDropLevel || 1) - (b.minDropLevel || 1))[0] || { name: k }).name);
          const why = weaponNeed(D, P, P.classId, sk);
          const slot = heroActives(D, P, P.classId).indexOf(sk.id);
          if (n.movement || n.aura) { // v10: the class dodge skill and the auras
            const pts = (k) => { let v = 0; for (const m of Object.values(D.skilltree)) if (m.branch === sk.id) for (const e of m.effects || []) if (e.stat === `skill_${sk.id}_${k}`) v += e.perPoint * (P.hero[m.id] || 0); return v; };
            const notNeed = sk.weaponNot ? `Not with a ${sk.weaponNot.map((k) => k === 'twoHanded' ? 'two-handed weapon' : k).join(' or ')}` : '';
            const needTxt = need.length ? `Needs: ${esc(need.join(' or '))}${why ? ' (not held: change it in the Inventory)' : ' ✔'}` : notNeed ? `${notNeed}${why ? ' (change it in the Inventory)' : ' ✔'}` : 'Needs no weapon';
            if (n.movement) {
              const cost = (sk.mana || 0) * factor(pts('mana') + mastery(heroStats(D, P, P.classId), sk).cost), cd = sk.cooldown * factor(pts('cooldown'));
              extra = `<div class="form-card"><b>${iconHtml(sk.icon, '')} ${esc(sk.name)}</b> <span class="muted">${cd.toFixed(1)}s recharge · 🔷${cost.toFixed(1)} mana</span><div class="weapon-need${why ? '' : ' ok'}">${needTxt}</div><div class="using-tag">On the dodge button${why ? ' (a plain sidestep until then)' : ''}</div><div class="muted">${esc(sk.description || '')}</div>${sk.damage ? this.schoolHtml(sk) : ''}</div>`;
            } else {
              const learned = (P.hero['act_' + sk.id] || 0) > 0, on = P.aura === sk.id;
              const res = (sk.reserve || 0) + pts('reserve'), dr = (sk.drain || 0) + pts('drain');
              extra = `<div class="form-card"><b>${iconHtml(sk.icon, '')} ${esc(sk.name)}</b> <span class="muted">reserves 🔷${res.toFixed(0)} · drains 🔷${dr.toFixed(2)}/s · radius ${((sk.radius || 9) * (1 + pts('area'))).toFixed(1)} m</span><div class="weapon-need${why ? '' : ' ok'}">${needTxt}</div>` +
                (learned ? `<button class="btn${on ? ' primary' : ''}" id="aura-toggle">${on ? '✔ This is your aura (tap to turn it off)' : 'Use this aura'}</button><div class="muted">One aura at a time. In battle the aura button (key ${esc((P.settings.keys.aura || 'v').toUpperCase())}) turns it on and off.</div>` : '<div class="muted">Learn it to use it.</div>') + '</div>';
            }
          } else
          extra = `<div class="form-card"><b>${iconHtml(sk.icon, '')} ${esc(sk.name)}</b> <span class="muted">${sk.damage ? `${esc(sk.damageType || 'physical')} · ${sk.damage} dmg · ` : ''}${sk.cooldown}s recharge · 🔷${sk.mana || 0} mana</span>` + this.skillTagsHtml(sk) +
            ((sk.weapon || []).includes('shield') && shieldOnBack(D, P, P.classId) ? '<div class="muted">Using the shield on your back: 50% longer recharge and half damage. Hold it in the off hand for the full skill.</div>' : '') +
            `<div class="weapon-need${why ? '' : ' ok'}">${need.length ? `Needs: ${esc(need.join(' or '))}${why ? ' (not held: change it in the Inventory)' : ' ✔'}` : 'Needs no weapon'}</div>` +
            (grantedSkills(D, P).includes(sk.id) && !P.hero['act_' + sk.id] ? `<div class="using-tag">Granted by your ${esc((Object.values(D.items).find((it) => it.grantSkill === sk.id) || {}).name || 'item')}: no need to learn it (learn it to upgrade it)</div>` : '') +
            (n.gateTri ? `<div class="muted">Summoning points spent: ${summonPoints(D, P, n.id)} · next point needs ${n.gateTri * ((P.hero[n.id] || 0) + 1) * ((P.hero[n.id] || 0) + 2) / 2}</div>` : '') +
            (slot >= 0 ? `<div class="using-tag">${slot < 3 ? `On button ${slot + 1}` : `On key ${slot + 1}`}</div>` : (P.hero['act_' + sk.id] ? `<div class="muted">${why ? 'Skipped for the buttons until you hold the weapon.' : 'Move it up the list to put it on a button.'}</div>` : '')) + '</div>';
        }
      }
      if (formId && D.skills[formId]) {
        const f = D.skills[formId], has = attackForms(D, P, P.classId).includes(formId), using = heroAttack(D, P, P.classId) === formId;
        extra = `<div class="form-card"><b>${iconHtml(f.icon, '')} ${esc(f.name)}</b> <span class="muted">${esc(f.damageType || 'physical')} · ${f.damage} dmg · ${(1 / f.cooldown).toFixed(1)}/s · 🔷${f.mana || 0} mana</span>` + this.schoolHtml(f) +
          (using ? '<div class="using-tag">✔ Your attack now</div>' : has ? '<button class="btn" id="use-attack">Use this attack</button>' : '<div class="muted">Learn it to use it.</div>') + '</div>';
      }
      const evoNote = n.evolution ? `<div class="desc evo-note">⚡ Evolution: every point here also makes your ${esc((D.towers[n.tree] || {}).name || n.tree)}s look a little stronger.</div>` : '';
      ih = `<h3>${iconHtml(n.icon, '')} ${esc(n.name)}</h3><div class="desc">${esc(n.description || '')}</div>${evoNote}${extra}<div class="muted">Points ${rk}${maxOf(n) < Infinity ? ' / ' + n.maxPoints : ' (no limit)'}</div>` +
        (rk < maxOf(n) ? (c.free ? `<div class="cost" style="color:var(--gold)">Free starting point: costs no gems</div>` : `<div class="cost">Next point: <span style="color:${gem.color}">${iconHtml(gem.icon, '♦')} ${c.cost} ${esc(gem.name || n.cost.gem)}</span> <span class="muted">(you have ${P.gems[n.cost.gem] || 0})</span></div>`) : '') +
        (c.ok ? `<div class="learn-row"><button class="btn primary" id="learn-btn">Learn</button>${this.learnMany(treeKey, n, 5) > 1 ? `<button class="btn" id="learn5-btn">+${this.learnMany(treeKey, n, 5)}</button>` : ''}</div>` : `<div class="why">${esc(c.reason)}</div>`) +
        ((n.requires || []).length ? `<div class="muted">Requires: ${n.requires.map((r) => esc((table[r] || {}).name || r)).join(', ')}</div>` : '');
    } else ih = `<div class="muted">Tap a node to see what it does. Gems come from enchanted monsters (glowing, tougher, more common on higher difficulty and later waves): each drops the gem of its element. A wave with no enchanted monster gives everyone one random gem instead. Gems are kept forever.</div>`;
    if (treeKey === 'towers' && this.towerTab !== 'all') ih += this.towerInfoHtml(D.towers[this.towerTab]);
    // v12: refund only this node (and what hangs on it), for gold
    let rPlans = null;
    if (n && (ranks[n.id] || 0) > 0) {
      const all = refundPlan(D, P, treeKey, n, false), one = refundPlan(D, P, treeKey, n, true);
      rPlans = { all, one };
      const gemTxt = (pl) => Object.entries(pl.gems).map(([g, v]) => `${iconHtml((D.materials[g] || {}).icon, '♦')}${v}`).join(' ');
      const extra = all.points.length > 1 ? `<div class="muted">Also refunds ${all.points.length - 1} skill${all.points.length > 2 ? 's' : ''} that need${all.points.length > 2 ? '' : 's'} it: ${all.points.slice(1).map(([id]) => esc((table[id] || {}).name || id)).join(', ')}.</div>` : '';
      const have = Math.floor(P.gold || 0);
      ih += `<div class="refund-box"><b>Refund</b> <span class="muted">(you have 🪙${have}; gold comes from what is left at the end of a battle)</span>${extra}<div class="refund-btns">` +
        (ranks[n.id] > 1 ? `<button class="btn ghost tiny" id="refund-one"${have < one.gold ? ' disabled' : ''}>1 point: back ${gemTxt(one)} for 🪙${one.gold}</button>` : '') +
        `<button class="btn ghost tiny" id="refund-all"${have < all.gold ? ' disabled' : ''}>${ranks[n.id] > 1 ? `All ${ranks[n.id]} points` : 'This skill'}: back ${gemTxt(all)} for 🪙${all.gold}</button></div></div>`;
    }
    info.innerHTML = ih;
    const at = info.querySelector('#aura-toggle');
    if (at && n) at.addEventListener('click', () => { const id = n.branch; P.aura = P.aura === id ? null : id; P.auraOn = !!P.aura; saveProfile(P); this.toast(P.aura ? `${D.skills[id].name} is your aura` : 'No aura', P.aura ? 'It starts on in battle; the aura button turns it off and on' : '', 1.8); this.renderTree(treeKey); });
    const ua = info.querySelector('#use-attack');
    if (ua) ua.addEventListener('click', () => {
      const id = n.unlockAttack || weaponAttack(D, P.classId, P);
      P.attackForm = { ...(P.attackForm || {}), [P.classId]: id }; saveProfile(P);
      this.toast(`${D.skills[id].name} is your attack now`, '', 1.6); this.renderTree(treeKey);
    });
    const lb = info.querySelector('#learn-btn');
    if (lb) lb.addEventListener('click', () => {
      const before = this.setupStep();
      if (!learn(D, P, treeKey, n)) return;
      this.refreshWallets(); this.renderTree(treeKey); this.game.sfx('levelup');
      const after = this.setupStep();
      if (before !== after) { if (after) setTimeout(() => this.goSetup(after), 500); else { this.toast('All set!', 'Press Play to start your first battle', 3); setTimeout(() => this.show('title'), 900); } }
    });
    const l5 = info.querySelector('#learn5-btn');
    if (l5) l5.addEventListener('click', () => { let k = 0; while (k < 5 && canLearn(D, P, treeKey, n).ok && !canLearn(D, P, treeKey, n).free && learn(D, P, treeKey, n)) k++; this.refreshWallets(); this.renderTree(treeKey); this.game.sfx('levelup'); });
    if (treeKey === 'towers' && this.towerTab !== 'all') this.game.preview.show($('tw-preview'), 'tower', this.towerTab);
    for (const [bid, key] of [['refund-one', 'one'], ['refund-all', 'all']]) {
      const b = info.querySelector('#' + bid); if (!b || !rPlans) continue;
      b.addEventListener('click', () => {
        const pl = rPlans[key];
        const names = pl.points.map(([id, f, t]) => `${(table[id] || {}).name || id} (${f} → ${t})`).join(', ');
        if (!confirm(`Refund ${names} for ${pl.gold} gold?`)) return;
        if (!doRefund(D, P, treeKey, pl)) { this.toast('Not enough gold', 'Gold left at the end of a battle is kept for this', 1.8); return; }
        this.refreshWallets(); this.renderTree(treeKey); this.toast('Refunded', `−🪙${pl.gold}`, 1.4);
      });
    }
  }

  /** Active skills: the player's own order (▲ ▼ or hold-and-drag ☰), saved per class. The top learned ones go on the buttons. */
  saveSkillOrder(list) { const P = this.P; P.skillOrder = { ...(P.skillOrder || {}), [P.classId]: list }; saveProfile(P); this.renderTree('hero'); }
  wireSkillOrder(col, list) {
    col.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = b.closest('[data-branch]').dataset.branch, i = list.indexOf(id), j = i + +b.dataset.mv;
      if (i < 0 || j < 0 || j >= list.length) return;
      const L = list.slice(); [L[i], L[j]] = [L[j], L[i]]; this.saveSkillOrder(L);
    }));
    // drag to reorder (v12): grab the ☰ handle, or hold any row for a moment (phones), then slide it up or down
    if (!col.dataset.noScrollHook) { col.dataset.noScrollHook = '1'; col.addEventListener('touchmove', (e) => { if (this.dragOrder) e.preventDefault(); }, { passive: false }); }
    const rows = () => [...col.querySelectorAll('[data-branch]')].filter((x) => list.includes(x.dataset.branch));
    const start = (item, pid, src) => {
      const id = item.dataset.branch; let target = list.indexOf(id);
      this.dragOrder = true; item.classList.add('dragging'); navigator.vibrate && navigator.vibrate(15);
      try { src.setPointerCapture(pid); } catch (err) { /* ignore */ }
      const move = (ev) => {
        const items = rows(); target = items.length;
        for (let k = 0; k < items.length; k++) { const r = items[k].getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { target = k; break; } }
        items.forEach((x, k) => { x.style.borderTop = k === target && x !== item ? '2px solid var(--gold)' : ''; x.style.borderBottom = target === items.length && k === items.length - 1 && x !== item ? '2px solid var(--gold)' : ''; });
        const r0 = col.getBoundingClientRect();
        if (ev.clientY < r0.top + 30) col.scrollTop -= 8; else if (ev.clientY > r0.bottom - 30) col.scrollTop += 8;
      };
      const up = (ev) => {
        src.removeEventListener('pointermove', move); src.removeEventListener('pointerup', up); src.removeEventListener('pointercancel', up);
        this.dragOrder = false; this.dragJustEnded = performance.now();
        if (ev.type === 'pointercancel') { this.renderTree('hero'); return; }
        const from = list.indexOf(id), L = list.filter((x) => x !== id);
        L.splice(target > from ? target - 1 : target, 0, id);
        this.saveSkillOrder(L);
      };
      src.addEventListener('pointermove', move); src.addEventListener('pointerup', up); src.addEventListener('pointercancel', up);
    };
    col.querySelectorAll('.drag').forEach((h) => h.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); start(h.closest('[data-branch]'), e.pointerId, h); }));
    for (const item of rows()) {
      item.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.order-btns, .drag') || e.button > 0) return;
        const x0 = e.clientX, y0 = e.clientY;
        const cancel = () => { clearTimeout(tm); item.removeEventListener('pointermove', mv); item.removeEventListener('pointerup', cancel); item.removeEventListener('pointercancel', cancel); };
        const mv = (ev) => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) cancel(); };
        const tm = setTimeout(() => { cancel(); start(item, e.pointerId, item); }, 420);
        item.addEventListener('pointermove', mv); item.addEventListener('pointerup', cancel); item.addEventListener('pointercancel', cancel);
      });
    }
  }


  treeZoom() { return Math.min(1.6, Math.max(0.4, +(this.P.settings.treeZoom || 1))); }
  zoomHtml() { return `<div class="tree-zoom-pin"><div class="tree-zoom"><button class="btn tiny" data-zoom="-1" title="Zoom out">−</button><span>${Math.round(this.treeZoom() * 100)}%</span><button class="btn tiny" data-zoom="1" title="Zoom in">+</button></div></div>`; }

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
    const stats = A && A.type === 'heal' ? `Heals ${Math.round(A.heal * 100)}% + ${A.healFlat} · Range ${A.range} m · ${A.rate}/s` : A ? `Damage ${A.damage} · Range ${A.range} m · ${A.rate}/s` : `Health ${t.hp}, +${Math.round(((t.upgrades.hp || {}).perLevel || 0) * 100)}% per gold level`;
    return `<div class="preview-box" id="tw-preview"></div><div class="tower-base"><b>${iconHtml(t.icon, '')} ${esc(t.name)}</b> — ${esc(t.description)}<br>Cost ${t.cost} gold · ${stats}<br><b>Energy stone upgrades (during a run):</b><ul>${(t.specials || []).map((s) => `<li>${iconHtml(s.icon, '')} ${esc(s.name)}: ${esc(s.description)}</li>`).join('')}</ul></div>`;
  }

  /* ------------------------------------------------------------ settings */

  renderSettings() {
    const S = this.P.settings;
    // v12: settings in tabs
    const TABS = {
      gameplay: ['Gameplay', [
        ['autoAttack', 'Auto attack', 'check', '', 'The hero attacks the nearest enemy in reach by itself.'],
        ['slowInMenus', 'Slow time in the tower panel', 'check', '', 'Solo: the game slows down while the build / upgrade panel is open.'],
        ['menuSpeed', 'Game speed in the tower panel', 'select', [[0.1, 'Almost stopped'], [0.25, 'Quarter'], [0.5, 'Half']]],
        ['levelUpPause', 'Pause for level-up choices', 'check', '', 'Solo: the game waits while the roguelike level-up grid is open.'],
        ['northArrow', 'North marker on the field', 'check', '', 'A small N at the edge of the screen pointing north, like the wave markers.'],
        ['gateArrows', 'Next-wave gate markers', 'check', '', 'Arrows at the edge of the screen towards the gates the next wave comes from.'],
        ['damageNumbers', 'Damage numbers', 'check'],
        ['healthBars', 'Monster health bars', 'check', '', 'Bars over hurt monsters.'],
      ]],
      display: ['Display', [
        ['look', 'Graphics', 'select', [['comic', 'Comic'], ['light', 'Comic light (faster)'], ['classic', 'Classic (fastest)']], 'Comic: ink outlines, painted ground, drawn smoke, and trees that open up in front of your hero.'],
        ['effects', 'Effects', 'select', [['basic', 'Basic'], ['full', 'Full']], 'Full: air lines behind arrows, healing sparkles, slashes, ice, embers, footstep dust and more. Works with every look.'],
        ['lines', 'Comic outlines', 'select', [['off', 'Off'], ['soft', 'Soft'], ['normal', 'Normal'], ['bold', 'Bold']]],
        ['brightness', 'Comic brightness', 'select', [[0.84, 'Low'], [1, 'Normal'], [1.18, 'High'], [1.38, 'Very high']]],
        ['minimap', 'Minimap', 'check', '', 'The whole map in the corner. Tap it to make it bigger.'],
        ['minimapNorth', 'North on the minimap', 'check', '', 'An N on the minimap\'s edge (the map turns with the camera).'],
        ['showGrid', 'Show the tile grid under the mouse', 'check'],
        ['hudScale', 'Battle button size', 'select', [[0.85, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Extra large']]],
        ['fullscreen', 'Full screen', 'check', '', 'Go full screen at the first tap (not on iPhone, where pages cannot; add the game to the home screen instead).'],
        ['shadows', 'Shadows', 'check', '', 'Turn off for more speed on old phones.'],
        ['skyShadows', 'Cloud and bird shadows', 'check', '', 'Cloud shadows drift slowly over the land, and now and then a few birds fly over. (Birds need Shadows on.)'],
        ['lamps', 'Light sources', 'check', '', 'Dark caves lit by camp fires, lanterns, towers and spells. Off: the caves are bright everywhere, as before.'],
        ['autoQuality', 'Automatic quality', 'check', '', 'Lowers resolution and effects by itself when the game runs slowly.'],
        ['renderScale', 'Resolution', 'select', [[0.5, 'Low (fastest)'], [0.75, 'Medium'], [1, 'Full']]],
        ['particles', 'Particles', 'select', [[0.35, 'Few'], [0.7, 'Some'], [1, 'All']]],
      ]],
      audio: ['Audio', [
        ['sound', 'Sound volume', 'range', 0, 1, 0.05],
        ['music', 'Music volume', 'range', 0, 1, 0.05],
      ]],
      controls: ['Controls', [
        ['gamepad', 'Controller', 'check', '', 'Use a connected game controller (Xbox, PlayStation, Switch Pro and most others).'],
        ['padRumble', 'Controller vibration', 'check', '', 'A short rumble when your hero is hit (where the browser supports it).'],
        ['padDeadzone', 'Stick dead zone', 'select', [[0.1, 'Small'], [0.2, 'Normal'], [0.3, 'Large']]],
      ]],
      other: ['Other', [
        ['unlockAll', 'Unlock all regions and difficulties', 'check', '', 'For testing: every region and difficulty can be picked.'],
      ]],
    };
    const tab = TABS[this.setTab] ? this.setTab : 'gameplay';
    let html = `<div class="tabs set-tabs">${Object.entries(TABS).map(([k, [n]]) => `<button class="tab${k === tab ? ' active' : ''}" data-stab="${k}">${n}</button>`).join('')}</div><div class="set-list">`;
    for (const [k, label, type, a, b, c] of TABS[tab][1]) {
      let ctl = '';
      const v = S[k] === undefined ? DEFAULT_SETTINGS[k] : S[k];
      if (type === 'range') ctl = `<input type="range" data-k="${k}" min="${a}" max="${b}" step="${c}" value="${v}">`;
      else if (type === 'check') ctl = `<input type="checkbox" data-k="${k}" ${v !== false && v ? 'checked' : ''}>`;
      else ctl = `<select data-k="${k}">${a.map(([o, n]) => `<option value="${o}" ${(typeof o === 'string' ? v : Number(v)) === o ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
      const note = type === 'check' ? b : '';
      html += `<div class="set-row"><label>${label}${note ? `<small>${note}</small>` : ''}</label>${ctl}</div>`;
    }
    const keyName = (k) => (k === ' ' ? 'Space' : k === 'escape' ? 'Esc' : !k ? '—' : k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1));
    if (tab === 'controls') {
      html += `<div class="set-row keys"><label>Keyboard<small>Click a key, then press the new one. Arrow keys always move too. Touch: thumb stick on the left, buttons on the right.</small></label><div class="keygrid">${KEY_ACTIONS.map(([k, n]) => `<span>${n}</span><button class="btn keybtn" data-key="${k}">${keyName(S.keys[k])}</button>`).join('')}</div></div>`;
      const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
      html += `<div class="set-row keys"><label>Controller buttons<small>${pads.length ? `Connected: ${esc(pads[0].id.replace(/\(.*\)/, '').trim())}` : 'No controller found yet: connect one and press any button.'}</small></label><div class="keygrid pad-map">${[
        ['Left stick', 'Move'], ['A / Cross', 'Dodge'], ['X / Square', 'Skill 1'], ['Y / Triangle', 'Skill 2'], ['B / Circle', 'Skill 3'], ['RB / R1', 'Skill 4'], ['LB / L1', 'Aura on / off'],
        ['LT / L2', 'Health potion'], ['RT / R2', 'Mana potion'], ['D-pad ← →', 'Turn the view'], ['D-pad ↑', 'Next wave'], ['D-pad ↓', 'Repair all'], ['Back / Select', 'Build mode (A builds in front of you, LB / RB pick the tower, B leaves)'],
        ['Start / Options', 'Pause'], ['In menus', 'Stick or D-pad moves, A presses, B goes back']].map(([b, a]) => `<span>${a}</span><b class="padkey">${b}</b>`).join('')}</div></div>`;
    }
    if (tab === 'other') html += `<div class="set-row"><label>Reset all progress<small>Deletes every gem, tree point and record of this hero in this browser.</small></label><button class="btn danger" id="reset-btn">Reset</button></div>`;
    html += '</div>';
    $('settings-body').innerHTML = html;
    $('settings-body').querySelectorAll('[data-stab]').forEach((b) => b.addEventListener('click', () => { this.setTab = b.dataset.stab; this.renderSettings(); }));
    $('settings-body').querySelectorAll('[data-k]').forEach((el) => el.addEventListener('input', () => {
      const k = el.dataset.k;
      S[k] = el.type === 'checkbox' ? el.checked : el.tagName === 'SELECT' && Number.isNaN(Number(el.value)) ? el.value : Number(el.value);
      saveProfile(this.P);
      this.game.applySettings();
    }));
    $('settings-body').querySelectorAll('.keybtn').forEach((b) => b.addEventListener('click', () => {
      b.textContent = 'press a key…'; b.classList.add('warn');
      this.game.input.capture = (k) => {
        if (k !== 'escape' || b.dataset.key === 'pause') { for (const [a, v] of Object.entries(S.keys)) if (v === k && a !== b.dataset.key) S.keys[a] = ''; S.keys[b.dataset.key] = k; } // a key does one thing
        saveProfile(this.P); this.game.applySettings(); this.renderSettings();
      };
    }));
    const rb = $('reset-btn');
    if (rb) rb.addEventListener('click', () => {
      if (!confirm('Delete all progress (gems, trees, records)?')) return;
      const fresh = newProfile();
      for (const k of Object.keys(this.P)) delete this.P[k];
      Object.assign(this.P, fresh, { settings: { ...DEFAULT_SETTINGS } });
      saveProfile(this.P);
      this.game.applySettings();
      this.renderSettings();
    });
  }

  /* ------------------------------------------------------------ the village (v13): merchant, wizard, tavern */

  /** A grid of items for the village screens. sel: uid; price(it) -> text; dim(it) -> true for greyed out. */
  tradeGrid(items, sel, price, dim) {
    const D = this.data;
    return items.map((it) => { const b = D.items[it.base] || {}, R = rarityOf(D, it.rarity); return `<div class="trade-item${sel === it.uid ? ' sel' : ''}${dim && dim(it) ? ' eq' : ''}" data-tuid="${it.uid}" style="border-color:${R.color}" title="${esc(it.name || b.name)}">${this.itemPic(b)}<small style="color:${R.color}">${esc(b.name || it.base)}</small>${price ? `<span class="price">${price(it)}</span>` : ''}</div>`; }).join('') || '<div class="muted">Nothing here.</div>';
  }
  wornBy(uid) { const P = this.P, inv = ensureInventory(this.data, P); return Object.values(inv.equip).includes(uid) ? 'you' : mercWears(P, uid) ? 'merc' : ''; }

  renderShop() {
    const D = this.data, P = this.P, inv = ensureInventory(D, P), stock = merchantStock(D, P), S = (D.game.items || {}).merchant || {};
    this.refreshWallets();
    const sel = this.shopSel || null;
    const pick = sel && (sel.side === 'buy' ? stock.find((x) => x.uid === sel.uid) : inv.bag.find((x) => x.uid === sel.uid));
    let info = '<div class="muted">Tap an item to see it. The merchant sells new things after every battle, and buys anything you are not wearing. Gold comes from what you have left at the end of a battle.</div>';
    if (pick) {
      if (sel.side === 'buy') { const pr = buyPrice(D, pick), can = (P.gold || 0) >= pr; info = this.itemCardHtml(pick, `<div class="learn-row"><button class="btn primary" id="shop-buy"${can ? '' : ' disabled'}>Buy for 🪙${pr}</button></div>${can ? '' : '<div class="muted">Not enough gold.</div>'}`); }
      else { const worn = this.wornBy(pick.uid); info = this.itemCardHtml(pick, worn ? `<div class="muted">Worn by ${worn === 'you' ? 'you' : 'your mercenary'}: take it off first to sell it.</div>` : `<div class="learn-row"><button class="btn" id="shop-sell">Sell for 🪙${sellPrice(D, pick)}</button></div>`); }
    }
    $('shop-body').innerHTML = `<div class="trade-col"><h3>For sale</h3><div class="trade-grid" id="shop-buy-grid">${this.tradeGrid(stock, sel && sel.side === 'buy' ? sel.uid : null, (it) => '🪙' + buyPrice(D, it))}</div><button class="btn ghost tiny" id="shop-refresh">New stock now: 🪙${S.refreshCost || 25}</button>` +
      `<h3>Your bag (${inv.bag.length} / ${BAG_SIZE})</h3><div class="trade-grid" id="shop-sell-grid">${this.tradeGrid(inv.bag, sel && sel.side === 'sell' ? sel.uid : null, (it) => (this.wornBy(it.uid) ? 'worn' : '🪙' + sellPrice(D, it)), (it) => !!this.wornBy(it.uid))}</div></div><div class="trade-info">${info}</div>`;
    $('shop-buy-grid').querySelectorAll('[data-tuid]').forEach((el) => el.addEventListener('click', () => { this.shopSel = { side: 'buy', uid: el.dataset.tuid }; this.renderShop(); }));
    $('shop-sell-grid').querySelectorAll('[data-tuid]').forEach((el) => el.addEventListener('click', () => { this.shopSel = { side: 'sell', uid: el.dataset.tuid }; this.renderShop(); }));
    const bb = $('shop-buy'); if (bb) bb.addEventListener('click', () => {
      const pr = buyPrice(D, pick); if ((P.gold || 0) < pr) return;
      const it = JSON.parse(JSON.stringify(pick));
      if (!bagAdd(D, P, it)) { this.toast('Your bag is full', 'Sell or throw something away first', 1.8); return; }
      P.gold -= pr; P.shop.items = P.shop.items.filter((x) => x.uid !== pick.uid);
      saveProfile(P); this.shopSel = { side: 'sell', uid: it.uid }; this.game.sfx('coin'); this.toast(`Bought ${it.name}`, `−🪙${pr}`, 1.4); this.renderShop();
    });
    const bs = $('shop-sell'); if (bs) bs.addEventListener('click', () => {
      const pr = sellPrice(D, pick);
      inv.bag = inv.bag.filter((x) => x.uid !== pick.uid); P.gold = (P.gold || 0) + pr;
      saveProfile(P); this.shopSel = null; this.game.sfx('coin'); this.toast(`Sold ${pick.name || pick.base}`, `+🪙${pr}`, 1.4); this.renderShop();
    });
    $('shop-refresh').addEventListener('click', () => {
      const c = S.refreshCost || 25; if ((P.gold || 0) < c) { this.toast('Not enough gold', '', 1.4); return; }
      P.gold -= c; merchantStock(D, P, true); saveProfile(P); this.shopSel = null; this.renderShop();
    });
  }

  renderWizard() {
    const D = this.data, P = this.P, inv = ensureInventory(D, P);
    this.refreshWallets();
    const W = this.wiz || (this.wiz = { a: null, b: null });
    const A = inv.bag.find((x) => x.uid === W.a), B = inv.bag.find((x) => x.uid === W.b);
    if (!A) W.a = null; if (!B) W.b = null;
    const slot = (it, k) => { if (!it) return `<div class="wiz-slot" data-wk="${k}">${k === 'a' ? 'First item<br><small>(keeps its kind)</small>' : 'Second item'}</div>`; const b = D.items[it.base]; return `<div class="wiz-slot on" data-wk="${k}" style="border-color:${rarityOf(D, it.rarity).color}">${this.itemPic(b)}<small>${esc(it.name || b.name)}</small></div>`; };
    const prob = A && B ? combineProblem(D, A, B) : '', cost = A && B && !prob ? combineCost(D, A, B) : 0;
    let info = '<div class="muted">"Give me two things of the same kind and I shall make one better thing." Tap two items from your bag (two swords, two rings, two helmets…). The new item keeps the first one\'s kind; the best modifier of each item goes into it for sure, and the others may follow. Both items are used up. Items you are wearing must be taken off first.</div>';
    if (A && B) info += prob ? `<div class="warn">${esc(prob)}</div>` : `<div class="desc">Fee: <b>🪙${cost}</b> (you have 🪙${Math.floor(P.gold || 0)})</div><button class="btn primary" id="wiz-go"${(P.gold || 0) < cost ? ' disabled' : ''}>🔮 Combine</button>`;
    if (this.wizLast) info += `<h3 style="margin-top:10px">Last result</h3>${this.itemCardHtml(this.wizLast)}`;
    $('wizard-body').innerHTML = `<div class="trade-col"><div class="wiz-slots">${slot(A, 'a')}<span style="font-size:26px">＋</span>${slot(B, 'b')}</div><h3>Your bag</h3><div class="trade-grid" id="wiz-grid">${this.tradeGrid(inv.bag, null, null, (it) => !!this.wornBy(it.uid) || it.uid === W.a || it.uid === W.b)}</div></div><div class="trade-info">${info}</div>`;
    $('wizard-body').querySelectorAll('[data-wk]').forEach((el) => el.addEventListener('click', () => { W[el.dataset.wk] = null; this.renderWizard(); }));
    $('wiz-grid').querySelectorAll('[data-tuid]').forEach((el) => el.addEventListener('click', () => {
      const uid = el.dataset.tuid;
      if (this.wornBy(uid)) { this.toast('Take it off first', '', 1.4); return; }
      if (uid === W.a || uid === W.b) return;
      if (!W.a) W.a = uid; else W.b = uid;
      this.renderWizard();
    }));
    const go = $('wiz-go'); if (go) go.addEventListener('click', () => {
      if ((P.gold || 0) < cost) return;
      const out = combineItems(D, A, B);
      inv.bag = inv.bag.filter((x) => x.uid !== A.uid && x.uid !== B.uid);
      bagAdd(D, P, out); P.gold -= cost; saveProfile(P);
      this.wizLast = out; this.wiz = { a: null, b: null };
      this.game.sfx('levelup'); this.toast(`The wizard made ${out.name}!`, `−🪙${cost}`, 2.2); this.renderWizard();
    });
  }

  renderTavern() {
    const D = this.data, P = this.P, T = D.game.tavern || {};
    this.refreshWallets();
    const types = Object.values(D.mercenaries || {}).sort((a, b) => (a.order || 0) - (b.order || 0));
    const price = Math.round((T.hireBase || 150) + (T.hirePerLevel || 25) * Math.max(0, Math.floor(((P.totals || {}).bestWave || 0) / 3)));
    const sel = this.tavSel && D.mercenaries[this.tavSel] ? this.tavSel : (P.merc ? P.merc.type : types[0] && types[0].id);
    const M = P.merc, md = M && D.mercenaries[M.type];
    const mine = md ? `<div class="merc-card mine"><b>${iconHtml(md.icon, '')} ${esc(M.name)}</b><small class="muted">Your ${esc(md.name.toLowerCase())}</small><div class="merc-skills">${[`<span class="msk">${esc(md.basic ? md.basic.icon + ' ' + md.basic.name : '')}</span>`, ...mercSkillList(D, P).map((k) => `<span class="msk${k.empowered ? ' emp' : ''}">${iconHtml(k.icon, '')} ${esc(k.name)}${k.empowered ? ' 🌟' : ''}</span>`)].join('')}</div><div class="muted">Fights beside you in every battle and walks with you in the village. Gear: the Mercenary tab of your inventory.</div><div class="learn-row"><button class="btn" id="tav-gear">🎒 Gear</button><button class="btn" id="tav-tree">🌟 Skills</button><button class="btn danger" id="tav-dismiss">Dismiss</button></div></div>` : '<div class="muted">No mercenary yet.</div>';
    const cards = types.map((t) => `<div class="merc-card${t.id === sel ? ' mine' : ''}" data-mt="${t.id}"><b>${iconHtml(t.icon, '')} ${esc(t.name)} <small class="muted">${esc(t.title || '')}</small></b>${t.id === sel ? '<div class="preview-box" id="tav-preview"></div>' : ''}<div class="desc">${esc(t.description || '')}</div><div class="muted">Uses: ${esc((t.weapons || []).join(', '))} · starts with ${esc((t.startItems || []).map((x) => (D.items[x] || {}).name || x).join(', '))}</div>${t.id === sel ? `<button class="btn primary" id="tav-hire"${(P.gold || 0) < price ? ' disabled' : ''}>Hire for 🪙${price}</button>` : ''}</div>`).join('');
    $('tavern-body').innerHTML = `<div class="trade-col"><h3>Your mercenary</h3>${mine}<h3>For hire</h3><div class="merc-cards">${cards}</div></div>`;
    $('tavern-body').querySelectorAll('[data-mt]').forEach((el) => el.addEventListener('click', (e) => { if (e.target.closest('button')) return; this.tavSel = el.dataset.mt; this.renderTavern(); }));
    const td = D.mercenaries[sel]; if (td && $('tav-preview')) this.game.preview.show($('tav-preview'), 'model', td.model);
    const hb = $('tav-hire'); if (hb) hb.addEventListener('click', () => {
      if ((P.gold || 0) < price) return;
      if (P.merc && !confirm(`Send ${P.merc.name} away and hire a new ${td.name.toLowerCase()}? Their gear goes back to your bag, but every gem spent on their skill tree is lost.`)) return;
      P.gold -= price;
      const names = td.names || [td.name];
      P.merc = { type: td.id, name: names[Math.floor(Math.random() * names.length)], equip: {}, skills: rollMercSkills(td), elements: rollMercElements(td), tree: {} }; // two skills and two damage types at random
      for (const b of td.startItems || []) { const it = rollItem(D, 1, { base: b, mods: 0 }); if (it && bagAdd(D, P, it)) mercEquip(D, P, it.uid); }
      saveProfile(P); this.game.sfx('levelup'); this.toast(`${P.merc.name} the ${td.name} joins you!`, `Knows ${mercSkillList(D, P).map((k) => k.name).join(' and ')}. Train them under 🛡 Mercenary.`, 3.2); this.renderTavern(); this.updateMercButtons();
    });
    const dg = $('tav-gear'); if (dg) dg.addEventListener('click', () => { this.heroTab = 'inv'; this.mercOpen = true; this.show('hero'); });
    const dt = $('tav-tree'); if (dt) dt.addEventListener('click', () => this.show('mercs'));
    const dd = $('tav-dismiss'); if (dd) dd.addEventListener('click', () => {
      const lost = Object.entries(mercTreeSpent(D, P)).map(([g, v]) => `${v} ${(D.materials[g] || {}).name || g}`).join(', ');
      if (!confirm(`Dismiss ${M.name}? Their gear goes back to your bag.${lost ? ` The gems spent on their skill tree are lost: ${lost}.` : ''}`)) return;
      P.merc = null; saveProfile(P); this.renderTavern(); this.updateMercButtons();
    });
  }

  /** The Mercenary button (village bar and main menu) shows only when one is hired (v16). */
  updateMercButtons() {
    const has = !!(this.P && this.P.merc && this.data.mercenaries[this.P.merc.type]);
    for (const id of ['v-merc', 'merc-btn']) if ($(id)) $(id).classList.toggle('hidden', !has);
  }

  /** v16: the mercenary's skill tree. Branches: general passives, the basic attack, then one per skill it knows; a
   *  branch's 🌟 capstone turns the skill into a stronger version. Paid in gems; lost if the mercenary is dismissed. */
  renderMercTree() {
    const D = this.data, P = this.P;
    this.refreshWallets();
    const M = ensureMerc(D, P), def = M && D.mercenaries[M.type];
    const view = $('merc-tree-view'), col = $('merc-branches'), info = $('merc-node-info');
    if (!def) { col.innerHTML = ''; view.innerHTML = ''; info.innerHTML = '<div class="muted">No mercenary yet. Hire one at the 🍺 Tavern in Haven.</div>'; return; }
    const nodes = mercNodes(D, P), skills = mercSkillList(D, P);
    const branches = [{ id: 'general', name: 'General', icon: '⭐', sub: 'Health, armour, speed' }, { id: 'basic', name: def.basic.name, icon: def.basic.icon, sub: 'Basic attack' },
      ...skills.map((k) => ({ id: k.key, name: k.name, icon: k.icon, sub: k.kind === 'song' ? 'Song' : k.kind === 'bless' ? 'Blessing' : k.kind === 'heal' ? 'Heal' : 'Skill', emp: k.empowered })),
      ...M.elements.map((el) => ({ id: 'el_' + el, name: typeName(D, el), icon: typeIcon(D, el) || '✦', sub: 'Damage type' }))];
    if (!branches.some((b) => b.id === this.mercBranch)) this.mercBranch = 'general';
    const pts = (b) => mercBranchPoints(D, M, b);
    col.innerHTML = `<div class="merc-head"><b>${iconHtml(def.icon, '')} ${esc(M.name)}</b><small class="muted">${esc(def.name)}</small></div>` + branches.map((b) => `<div class="branch${b.id === this.mercBranch ? ' on' : ''}" data-branch="${b.id}"><div class="node root${pts(b.id) ? ' has' : ''}">${iconHtml(b.icon)}<span class="pts">${pts(b.id)}</span></div><div class="bname"><b>${esc(b.name)}${b.emp ? ' 🌟' : ''}</b><small class="muted">${esc(b.sub)}</small></div></div>`).join('');
    col.querySelectorAll('[data-branch]').forEach((el) => el.addEventListener('click', () => { this.mercBranch = el.dataset.branch; this.selMercNode = null; this.renderMercTree(); }));
    { // v18: the pull-out list of every branch
      const it = (b) => ({ id: b.id, icon: b.icon, name: b.name, sub: b.sub, pts: pts(b.id) });
      this.branchIndex('mercs-tree', [{ name: 'General & basic attack', items: branches.filter((b) => b.id === 'general' || b.id === 'basic').map(it) }, { name: 'Skills, songs & blessings', items: branches.filter((b) => skills.some((k) => k.key === b.id)).map(it) }, { name: 'Damage types', items: branches.filter((b) => b.id.startsWith('el_')).map(it) }],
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
      ih += `<div class="form-card"><b>${iconHtml(k.icon, '')} ${esc(k.name)}</b>${k.empowered ? ' <span class="using-tag">🌟 Empowered</span>' : ''}<div class="desc">${esc(k.description || '')}</div>` +
        (!k.empowered && emp.name ? `<div class="muted">🌟 With 12 points in this branch: becomes <b>${esc(emp.name)}</b>: ${esc(emp.description || '')}</div>` : '') +
        (k.sk ? `<div class="muted">${esc(k.sk.damageType || 'physical')} · ${k.sk.damage || 0} base damage · ${k.sk.cooldown}s recharge</div>` + this.skillTagsHtml(k.sk) : '') + '</div>';
    } else if (this.mercBranch === 'basic') ih += `<div class="form-card"><b>${iconHtml(def.basic.icon, '')} ${esc(def.basic.name)}</b><div class="desc">${esc(def.basic.description || '')}</div></div>`;
    else if (this.mercBranch.startsWith('el_')) { const el = this.mercBranch.slice(3); ih += `<div class="form-card"><b>${esc(typeIcon(D, el) || '')} ${esc(typeName(D, el))} damage</b><div class="desc">${esc(M.name)} has a gift for ${esc(typeName(D, el).toLowerCase())}: points here add ${esc(typeName(D, el).toLowerCase())} damage to the basic attack and to every skill, like your own element branches.</div></div>`; }
    else ih += `<div class="form-card"><b>${esc(M.name)} knows</b><div class="merc-skills">${[`<span class="msk">${iconHtml(def.basic.icon, '')} ${esc(def.basic.name)}</span>`, ...skills.map((x) => `<span class="msk${x.empowered ? ' emp' : ''}">${iconHtml(x.icon, '')} ${esc(x.name)}${x.empowered ? ' 🌟' : ''}</span>`)].join('')}</div><div class="muted">Gifts: ${M.elements.map((el) => `${typeIcon(D, el) || ''} ${esc(typeName(D, el))}`).join(', ')}</div><div class="muted">The two skills and the two damage gifts are rolled when you hire. Gems spent here are lost if you dismiss this mercenary.</div></div>`;
    const n = this.selMercNode && D.merctree[this.selMercNode];
    if (n) {
      const rk = M.tree[n.id] || 0, c = mercCanLearn(D, P, n), gem = D.materials[n.cost.gem] || {};
      ih += `<h3>${iconHtml(n.icon, '')} ${esc(n.name)}</h3><div class="desc">${esc(n.description || '')}</div><div class="muted">Points ${rk}${maxOf(n) < Infinity ? ' / ' + maxOf(n) : ' (no limit)'}</div>` +
        (rk < maxOf(n) ? `<div class="cost">Next point: <span style="color:${gem.color}">${iconHtml(gem.icon, '♦')} ${c.cost} ${esc(gem.name || n.cost.gem)}</span></div>` : '') +
        (c.ok ? `<div class="learn-row"><button class="btn primary" id="mlearn-btn">Learn</button>${maxOf(n) > 1 ? '<button class="btn" id="mlearn5-btn">+5</button>' : ''}</div>` : `<div class="why">${esc(c.reason)}</div>`);
    }
    info.innerHTML = ih;
    const go = (times) => { let got = 0; while (got < times && mercLearn(D, P, n)) got++; if (got) { this.game.sfx('levelup'); if (n.empower) this.toast(`${M.name} learned ${n.name}!`, 'The stronger skill is used from the next battle', 2.6); } this.renderMercTree(); };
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

  hudStart(w) {
    $('hud').classList.remove('hidden');
    const D = this.data;
    for (let i = 0; i < 3; i++) {
      const b = $(`skill-${i + 1}`), s = D.skills[(w.P.actives || [])[i]];
      b.classList.toggle('locked', !s);
      setIcon(b.querySelector('.ic'), s ? s.icon || '★' : '🔒');
      b.title = s ? `${s.name}: ${s.description}` : 'Learn active skills in Hero → Active skills';
    }
    const atk = D.skills[w.P.attack];
    setIcon($('attack-ind').querySelector('.ic'), atk ? atk.icon || '⚔' : '⚔');
    $('attack-ind').title = atk ? `${atk.name} (automatic): ${atk.description}` : '';
    this.closePanel();
    $('build-hint').style.opacity = 1;
    $('hud-name').textContent = this.P.name || '';
    $('hud-team').classList.toggle('hidden', !w.coop);
    this.teamHtml = '';
    const K = this.P.settings.keys, kn = (k) => (k === ' ' ? 'Space' : (k || '').toUpperCase());
    $('build-key').textContent = kn(K.build); $('repair-key').textContent = kn(K.repair);
    $('rot-left').querySelector('.key').textContent = kn(K.rotLeft); $('rot-right').querySelector('.key').textContent = kn(K.rotRight);
    $('dash-btn').querySelector('.key').textContent = kn(K.dash);
    $('pot-hp').querySelector('.key').textContent = kn(K.potionHp); $('pot-mana').querySelector('.key').textContent = kn(K.potionMana); $('aura-btn').querySelector('.key').textContent = kn(K.aura || 'v'); $('stance-btn').querySelector('.key').textContent = kn(K.stance || 'g');
        $('skill-1').querySelector('.key').textContent = kn(K.skill1); $('skill-2').querySelector('.key').textContent = kn(K.skill2); $('skill-3').querySelector('.key').textContent = kn(K.skill3);
    this.hintTimer = 12;
    this.hudT = 0;
  }

  hudHide() { $('hud').classList.add('hidden'); this.closePanel(); }

  toast(text, sub, time = 2.6) {
    const t = $('toast');
    t.innerHTML = `${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ''}`;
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

  cardText(o) {
    if (o.text && !o.mods) return esc(o.text);
    const L = { attackSpeed: 'attack speed', maxHp: 'max health', damage: 'damage', moveSpeed: 'move speed', critChance: 'crit chance', critDamage: 'crit damage', hpRegen: 'health regen /s', maxMana: 'max mana', manaRegen: 'mana regen', armour: 'armour', lifeLeech: 'life leech', flaskRefill: 'flask refill speed', flaskSize: 'flask size', pickupRadius: 'pickup radius', xpGain: 'experience', extraProj: 'extra projectile chance', pierce: 'pierce', attackRange: 'attack range', extraHits: 'extra strike chance', attackArc: '° swing arc', attackArea: 'attack area', attackPower: 'attack damage (basic and skills)', attackCooldown: 'attack and attack skill', splash: 'm shockwave', fireFlat: 'fire damage per hit', coldFlat: 'cold damage per hit', lightningFlat: 'lightning damage per hit', poisonFlat: 'poison damage per hit', arcaneFlat: 'arcane damage per hit', spellDamage: 'spell damage (basic and skills)', spellCooldown: 'spell', spellArea: 'spell area', manaOnHit: 'mana per attack hit', armourPierce: 'armour pierce' };
    const pct = new Set(['critChance', 'lifeLeech', 'extraProj', 'extraHits', 'attackArea', 'attackPower', 'attackCooldown', 'spellDamage', 'spellArea', 'spellCooldown']);
    const f = (e) => { const v = e.value, neg = v < 0; const a = Math.abs(v); const n = e.mode === 'mult' || pct.has(e.stat) ? `${Math.round(a * 100)}%` : `${a}`; return `${/Cooldown$/.test(e.stat) ? '+' : neg ? '−' : '+'}${n} ${L[e.stat] || e.stat}${/Cooldown$/.test(e.stat) ? ' speed' : ''}`; };
    if (o.stats) return (o.text ? esc(o.text) : o.stats.map(f).join(', '));
    const MN = { hp: 'health', dmg: 'damage', speed: 'speed', count: 'numbers', range: 'shooting range' };
    const bad = [], good = [];
    for (const [k, v] of Object.entries(o.mods || {})) {
      if (k === 'elem') for (const [t, x] of Object.entries(v)) bad.push(`hits add ${Math.round(x * 100)}% ${t}`);
      else if (k === 'projChance') bad.push(`shooters fire +${Math.round(v * 100)}% projectiles`);
      else if (k === 'armour') bad.push(`+${v} armour`);
      else bad.push(`${v >= 1 ? '+' : '−'}${Math.round(Math.abs(v - 1) * 100)}% ${MN[k] || k}`);
    }
    const RN = { gold: 'gold', xp: 'experience', loot: 'item drop chance' };
    for (const [k, v] of Object.entries(o.reward || {})) good.push(`+${Math.round((v - 1) * 100)}% ${RN[k] || k}`);
    return `<span class="bad">Monsters: ${bad.join(', ')}</span><br><span class="good">You: ${good.join(', ')}</span>`;
  }

  openLevelUp(w, ch) {
    const picks = this.P.levelUpPicks || {};
    $('lv-grid').innerHTML = ch.map((col, c) => `<div class="lv-col" data-col="${c}" tabindex="0">${col.map((id, r) => { const o = w.levelCard(id); if (!o) return ''; return `<div class="lv-card r${r}">${picks[id] ? `<span class="seen">★${picks[id]}</span>` : ''}<div class="t"><i>${iconHtml(o.icon, '•')}</i>${esc(o.name)}</div><div class="d">${this.cardText(o)}</div></div>`; }).join('')}<div class="key">${matchMedia('(pointer: coarse)').matches ? 'Tap to take' : `Key ${c + 1}`}</div></div>`).join('');
    const taken = w.myLevelTaken ? w.myLevelTaken() : [];
    $('lv-taken').textContent = taken.length ? `This run: ${taken.length} cards taken` : 'Cards picked before come up more often (★).';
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
    for (let i = 0; i < 3; i++) { // active skills: recharge, mana, weapon
      const id = (w.P.actives || [])[i], s = id && D.skills[id], b = $(`skill-${i + 1}`);
      if (!s) continue;
      const f = this.recharge(b, id, h.cd[id] || 0);
      b.classList.toggle('ready', f === 0 && h.mana >= w.skillCost(w.P, s));
      b.classList.toggle('nomana', h.mana < w.skillCost(w.P, s));
      if (this.hudT <= 0) b.classList.toggle('noweapon', !!weaponNeed(D, w.P.profile, w.P.classId, s));
    }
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
      if (this.lastAtkCost !== cost) { this.lastAtkCost = cost; $('attack-cost').textContent = `🔷${cost.toFixed(1)}`; }
      if (this.lastAtk !== w.P.attack) { this.lastAtk = w.P.attack; setIcon(b.querySelector('.ic'), atk ? atk.icon || '⚔' : '⚔'); }
      $('hud-mp').style.width = `${h.maxMana ? (h.mana / h.maxMana) * 100 : 0}%`;
      $('hud-mp-res').style.width = `${h.maxMana ? Math.min(100, ((h.reserve || 0) / h.maxMana) * 100) : 0}%`;
      { // the aura button: lit while on; the number is the mana it holds back
        const b = $('aura-btn'), sk = D.skills[h.auraId || w.P.auraId];
        b.classList.toggle('none', !sk); b.classList.toggle('on', !!h.auraOn); b.classList.toggle('off', !h.auraOn);
        if (sk && this.lastAura !== sk.id) { this.lastAura = sk.id; setIcon(b.querySelector('.ic'), sk.icon || '♪'); b.style.setProperty('--aura', sk.color || '#ffd56a'); b.title = `${sk.name}: on / off`; }
        b.querySelector('.amt').textContent = h.auraOn ? `−${Math.round(h.reserve || 0)}` : '';
      }
      { // v18: the mercenary's stance (follow you / defend the base)
        const b = $('stance-btn'), has = !!(w.P.profile && w.P.profile.merc) && !w.village, st = w.P.mercStance === 'defend' ? 'defend' : 'follow';
        b.classList.toggle('hidden', !has);
        if (has && this.lastStance !== st) { this.lastStance = st; b.classList.toggle('on', st === 'defend'); b.querySelector('.ic').textContent = st === 'defend' ? '🛡' : '👣'; b.querySelector('.amt').textContent = st === 'defend' ? 'Defend' : 'Follow'; b.title = st === 'defend' ? 'Mercenary is defending the base (click: follow me)' : 'Mercenary is following you (click: defend the base)'; }
      }
      $('hud-mp-txt').textContent = `${Math.floor(h.mana)} / ${Math.round(h.maxMana || 0)}`;
      $('hud-mp').parentNode.classList.toggle('low', weak);
    }
    { // the dodge button: the class's dodge skill (its icon), shaded while it recharges
      this.recharge($('dash-btn'), 'dash', h.cd.dash || 0);
      const ms = D.skills[w.P.moveSkill] || Object.values(D.skills).find((x) => [].concat(x.movement || []).includes(w.P.classId));
      if (ms && this.lastMove !== ms.id) { this.lastMove = ms.id; setIcon($('dash-btn').querySelector('.ic'), ms.icon || '≫'); $('dash-btn').title = ms.name; }
    }
    $('hud-hp').style.width = `${(h.hp / h.maxHp) * 100}%`;
    $('hud-hp-txt').textContent = h.dead && w.coop ? `Back in ${Math.ceil(h.respawn || 0)}s` : `${Math.ceil(Math.min(h.hp, h.maxHp))} / ${Math.ceil(h.maxHp)}${h.shield > 0 ? ` +${Math.ceil(h.shield)}🛡` : ''}`;
    $('hud-xp').style.width = `${Math.min(100, (h.xp / w.xpNeeded()) * 100)}%`;
    $('hud-level').textContent = h.level;
    if (this.hudT <= 0) { const rc = w.repairAllCost(); $('repair-cost').textContent = rc ? `🪙 ${fmt(rc)}` : 'Repair'; $('repair-btn').classList.toggle('need', rc > 0); }
    $('hud-cavern').style.width = `${(w.cavern.hp / w.cavern.maxHp) * 100}%`;
    { const lab = (w.region.defend && w.region.defend.name) || 'Cavern', el = document.querySelector('.cav-label'); if (el && el.textContent !== lab) el.textContent = lab; }
    if (this.game.minimap) this.game.minimap.update(w, dt);
    const ws = w.waveState; let foes = 0; for (const e of w.enemies.values()) if (!e.def.portal) foes++; // (portals are not counted)
    if (ws.phase === 'break') {
      $('hud-wave').textContent = !w.run.wave ? 'Get ready' : foes ? `Wave ${w.run.wave} · ${foes} left` : `Wave ${w.run.wave} cleared`;
      $('hud-pattern').textContent = ws.next ? `Next: ${ws.next.pattern}${ws.next.boss ? ' · BOSS' : ''}` : '';
      $('hud-timer').textContent = `${Math.ceil(ws.timer)}s`;
      $('next-wave').classList.remove('hidden');
      const W = D.game.waves || {};
      $('next-wave').textContent = `Call wave ${w.run.wave + 1} ▶ +${Math.round(ws.timer * (W.callEarlyGoldPerSecond || 1) * (1 + 0.1 * w.run.wave))}g${w.coop ? ' each' : ''}`;
    } else {
      $('hud-wave').textContent = `Wave ${w.run.wave}`;
      $('hud-pattern').textContent = ws.cur ? ws.cur.pattern : '';
      $('hud-timer').textContent = `${foes + ws.queue.length} left to come`;
      $('next-wave').classList.add('hidden');
    }
    { let n = 0, d = 0; for (const g of w.gates) if (g.dead) d++; for (const e of w.enemies.values()) if (e.def.portal) n++; const s = n ? `◈ ${n}${d ? ` / ${n + d}` : ''} ${n + d === 1 ? this.gateName(w, 0).toLowerCase() : this.gateName(w, 1)} standing` : ''; if (this.portS !== s) { this.portS = s; const el = $('hud-portals'); el.textContent = s; el.classList.toggle('hidden', !s); } } // v35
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
        const team = [...w.players.values()].filter((P) => P.pid !== w.me).map((P) => { const q = P.hero; return `<div class="mate${q.dead ? ' dead' : ''}"><span class="nm">${esc(P.name)}</span><span class="cl">${esc(P.cls.name)} ${q.level}</span>${q.dead ? `<span class="rs">💀 ${Math.ceil(q.respawn || 0)}s</span>` : `<span class="hb"><i style="width:${Math.round((q.hp / q.maxHp) * 100)}%"></i></span>`}</div>`; }).join('') || '<div class="mate muted">Playing alone now</div>';
        if (team !== this.teamHtml) { $('hud-team').innerHTML = team; this.teamHtml = team; }
      }
      if (this.panelSel) this.renderPanel();
    }
  }

  /* ------------------------------------------------------------ build / tower panel */

  openPanel(sel) { this.panelSel = sel; this.panelKey = ''; this.renderPanel(); $('panel').classList.remove('hidden'); $('build-hint').style.opacity = 0; $('build-btn').classList.toggle('on', !!sel.build); document.body.classList.add('panel-open'); }
  closePanel() { const was = this.panelSel; this.panelSel = null; this.panelKey = ''; $('panel').classList.add('hidden'); $('build-btn').classList.remove('on'); document.body.classList.remove('panel-open'); this.game.panelClosed(was); }

  renderPanel() {
    const w = this.game.world, s = this.panelSel;
    if (!w || !s) return;
    const D = this.data, gold = w.run.gold, stones = w.run.stones;
    let html = '';
    if (s.build) {
      const sel = this.game.buildMode && this.game.buildMode.type;
      html += `<h3>🔨 Build<button class="btn round x" data-act="close">✕</button></h3>`;
      html += `<div class="preview-box" id="build-preview"></div>`;
      for (const t of sorted(D.towers)) {
        const cost = w.buildCost(t);
        html += `<button class="tower-opt${t.id === sel ? ' sel' : ''}" data-act="pick" data-k="${t.id}"${gold < cost ? ' data-poor="1"' : ''}><span class="ti">${iconHtml(t.icon, '▲')}</span><span><div class="tn">${esc(t.name)}</div><div class="td">${esc(t.description)}</div></span><span class="tc${gold < cost ? ' poor' : ''}">🪙 ${cost}</span></button>`;
      }
      html += `<div class="muted">${sel ? `Tap free tiles to place ${esc(D.towers[sel].name)}s. Tap 🔨 Build again (or ✕) to stop.` : 'Pick a tower, then tap free tiles to place it.'}</div>`;
    } else if (s.towerId) {
      const t = w.towers.get(s.towerId);
      if (!t) { this.closePanel(); return; }
      const S = t.S, def = t.def, A = def.attack || {}, U = def.upgrades || {};
      const caps = {};
      for (const sp of def.specials || []) { const rk = t.specials[sp.id] || 0; for (const [k, v] of Object.entries(sp.effects || {})) caps[k] = (caps[k] || 0) + v * rk; }
      const mine = w.canModify(t);
      html += `<h3>${iconHtml(def.icon, '')} ${esc(def.name)}<button class="btn round x" data-act="close">✕</button></h3>`;
      if (w.coop) html += `<div class="owner${t.owner === w.me ? ' me' : ''}">${t.owner === w.me ? 'Your tower' : `${esc(t.ownerName || 'A player')}'s tower`}${t.evo ? ` · ⚡ ${t.evo}` : ''}${!mine ? ' · you can repair it' : !w.players.has(t.owner) ? ' · left behind: yours to look after' : ''}</div>`;
      else if (t.evo) html += `<div class="owner">⚡ Evolution ${t.evo}</div>`;
      html += `<div class="hpbar"><i id="p-hp"></i></div>`;
      const rows = [];
      if (def.attack && A.type === 'heal') {
        rows.push(['Heals', `${Math.round(S.heal * 100)}% + ${Math.round(S.healFlat)} every ${(1 / S.rate).toFixed(1)} s`], ['Heroes', `${Math.round(S.healHero * 100)}% health`], ['Range', `${S.range.toFixed(1)} m`]);
        if (S.guard) rows.push(['Bulwark', `-${Math.round(S.guard * 100)}% damage taken`]);
        const au = S.aura || {};
        if (au.rate) rows.push(['Aura: rate', `+${Math.round(au.rate * 100)}%`]);
        if (au.damage) rows.push(['Aura: damage', `+${Math.round(au.damage * 100)}%`]);
        if (au.range) rows.push(['Aura: range', `+${Math.round(au.range * 100)}%`]);
        if (au.crit) rows.push(['Aura: crit', `+${Math.round(au.crit * 100)}%`]);
      } else if (def.attack) {
        const dt0 = A.damageType || 'physical';
        rows.push(['Damage', `${S.damage.toFixed(1)} ${typeIcon(D, dt0)} ${typeName(D, dt0)}`], ['Rate', `${S.rate.toFixed(2)}/s`]);
        if ((S.extra || []).length) rows.push(['Also deals', S.extra.map((g) => `${typeIcon(D, g.type)} +${Math.round(g.share * 100)}% ${typeName(D, g.type)}`).join(' · ')]);
        if (A.type === 'nova') rows.push(['Ring', `${S.radius.toFixed(1)} m`]); else rows.push(['Range', `${S.range.toFixed(1)} m`]);
        if (w.night) rows.push(['🌙 In the dark', `${((A.type === 'nova' ? S.radius : S.range) * w.nightRange).toFixed(1)} m`]); // v35
      }
      if (S.splash) rows.push(['Impact area', `${S.splash.toFixed(1)} m`]);
      if (S.explode) rows.push(['Explosion', `${S.explode.toFixed(1)} m`]);
      if (S.ground) rows.push(['Burning', `${S.ground.duration.toFixed(1)} s`]);
      if (S.slow) rows.push(['Slow', `${Math.round(S.slow * 100)}% ${S.slowDur.toFixed(1)}s`]);
      for (const [k, n] of [['extraShots', 'Extra shot'], ['split', 'Split'], ['bounce', 'Bounce'], ['freeze', 'Freeze'], ['stun', 'Stun']]) if (S[k]) rows.push([n, `${Math.round(S[k] * 100)}%`]);
      if (S.chains) rows.push(['Bolt jumps', S.chains % 1 ? `${Math.floor(S.chains)} + ${Math.round((S.chains % 1) * 100)}%` : `${S.chains}`]);
      if (def.attack && S.crit) rows.push(['Crit', `${Math.round(S.crit * 100)}% · ×${S.critMul.toFixed(2)}`]);
      if (def.attack && A.type !== 'heal' && A.type !== 'nova') rows.push(['Turret turn', `${Math.round(S.turn)}°/s`]);
      if (t.aura) rows.push(['Shrine aura', [t.aura.rate && `+${Math.round(t.aura.rate * 100)}% rate`, t.aura.damage && `+${Math.round(t.aura.damage * 100)}% dmg`, t.aura.range && `+${Math.round(t.aura.range * 100)}% range`].filter(Boolean).join(' · ') || '-']);
      if (def.attack && A.type !== 'heal') rows.push(['Crit effect', critEffectText(D, A.damageType || 'physical', S.ce)]);
      for (const [k, n] of [['elite', 'Vs elites/bosses'], ['execute', 'Vs weakened (<35%)'], ['bounty', 'Gold from kills']]) if (S[k]) rows.push([n, `+${Math.round(S[k] * 100)}%`]);
      if (S.armourPierce) rows.push(['Ignores armour', `${Math.round(S.armourPierce * 100)}%`]);
      if (S.reflect) rows.push(['Reflect', `${Math.round(S.reflect * 100)}%`]);
      const res = Object.entries(S.resist || {}).filter(([, v]) => v > 0);
      if (res.length) rows.push(['Resist', res.map(([k, v]) => `${RES_ICON[k] || k.slice(0, 4)} ${Math.round(v * 100)}%`).join(' ')]);
      if (S.critResist) rows.push(['Crit resist', `${Math.round(S.critResist * 100)}%`]);
      if (S.regen || S.regenCombat) rows.push(['Regen', `${((S.regen || 0) * 100).toFixed(1)}%/s${S.regenCombat ? ` · ${(S.regenCombat * 100).toFixed(1)}%/s in fights` : ''}`]);
      html += `<div class="tstats">${rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}<span>Health</span><span id="p-hptxt"></span></div>`;
      const rc = w.repairCost(t);
      html += `<div class="row2"><button class="btn gold" data-act="repair" ${!rc || gold < 1 ? 'disabled' : ''}>🛠 Repair ${rc ? `🪙 ${fmt(rc)}` : '(full)'}</button><button class="btn" data-act="repairAll" ${w.repairAllCost() === 0 || gold < 1 ? 'disabled' : ''}>Repair all 🪙 ${fmt(w.repairAllCost())}</button></div>`;
      if (mine) html += `<div class="sec">Gold upgrades</div>`;
      for (const [k, u] of Object.entries(mine ? U : {})) {
        const lv = t.levels[k] || 0, cost = w.upgradeCost(t, k);
        let vl;
        if (u.perLevel) vl = `${pct(u.perLevel * lv)} → <b>${pct(u.perLevel * (lv + 1))}</b> <span class="muted">(no limit)</span>`;
        else { const cap = (u.cap || 1) + (caps[`${k}Cap`] || 0); vl = `${pct(capBonus(lv, u.step, cap))} → <b>${pct(capBonus(lv + 1, u.step, cap))}</b> <span class="muted">(limit ${pct(cap)})</span>`; }
        html += `<div class="up-row"><div><div class="nm">${esc(u.name)} <span class="muted">Lv ${lv}</span></div><div class="vl">${vl}</div></div><button class="btn gold" data-act="up" data-k="${k}" ${gold < cost ? 'disabled' : ''}>🪙 ${fmt(cost)}</button></div>`;
      }
      if (mine && (def.specials || []).length) html += `<div class="sec">Energy stone specials</div>`;
      for (const sp of mine ? def.specials || [] : []) {
        const rk = t.specials[sp.id] || 0, cost = w.specialCost(t, sp), maxed = sp.max && rk >= sp.max;
        html += `<div class="up-row"><div><div class="nm">${iconHtml(sp.icon, '')} ${esc(sp.name)} <span class="rk">${rk}${sp.max ? '/' + sp.max : ''}</span></div><div class="vl">${esc(sp.description)}</div></div>${maxed ? '<span class="muted">Max</span>' : `<button class="btn stone" data-act="sp" data-k="${sp.id}" ${stones < cost ? 'disabled' : ''}>🔷 ${cost}</button>`}</div>`;
      }
      if (mine) html += `<button class="btn danger" data-act="sell" style="margin-top:6px">Sell for 🪙 ${w.sellValue(t)}</button>`;
      else html += `<div class="muted">Only ${esc(t.ownerName || 'its owner')} can upgrade or sell it.</div>`;
    }
    if (html !== this.panelKey) {
      $('panel').innerHTML = html; this.panelKey = html;
      if (s.build) { const sel = this.game.buildMode && this.game.buildMode.type; this.game.preview.show($('build-preview'), 'tower', sel || sorted(D.towers)[0].id); }
    }
    const t = s.towerId && w.towers.get(s.towerId);
    if (t) { const a = $('p-hp'), b = $('p-hptxt'); if (a) a.style.width = `${(t.hp / t.maxHp) * 100}%`; if (b) b.textContent = `${Math.ceil(Math.min(t.hp, t.maxHp))}/${Math.ceil(t.maxHp)}`; }
  }

  panelClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const w = this.game.world, s = this.panelSel, act = b.dataset.act;
    if (!w || !s) return;
    let err = '';
    const G = this.game;
    if (act === 'close') { this.closePanel(); return; }
    if (act === 'pick') { G.buildMode = { type: b.dataset.k }; if (b.dataset.poor) err = 'Not enough gold yet'; }
    else if (act === 'repairAll') err = G.cmd('repairAll');
    else {
      const t = w.towers.get(s.towerId);
      if (!t) return;
      if (act === 'up') err = G.cmd('upgrade', t.id, b.dataset.k);
      if (act === 'sp') err = G.cmd('special', t.id, b.dataset.k);
      if (act === 'repair') err = G.cmd('repair', t.id);
      if (act === 'sell') { G.cmd('sell', t.id); this.closePanel(); return; }
    }
    if (err) this.toast(err, '', 1.2);
    this.panelKey = '';
    this.renderPanel();
  }

  /* ------------------------------------------------------------ portals (v35) */

  /** What the monsters come out of here: 0 = "Portal", 1 = "portals". */
  gateName(w, many) { const n = w.region.gateName || ['portal', 'portals'], s = n[many ? 1 : 0]; return many ? s : s[0].toUpperCase() + s.slice(1); }

  /** The wave 10 boss is beaten: tell the player that the portals can be destroyed. Alone, the game waits for them to read it. */
  showPortals(n, w) {
    const one = n === 1, nm = one ? this.gateName(w, 0).toLowerCase() : this.gateName(w, 1);
    $('portals-title').textContent = one ? `The ${nm} is weakened!` : `The ${nm} are weakened!`;
    $('portals-text').innerHTML = `<p>With their champion gone, the ${nm} the monsters come from can be <b>destroyed</b>.</p><ul><li>Walk up to ${one ? 'it' : 'one'} and attack its glowing heart (violet dots on the minimap). Towers cannot hurt it.</li><li>${one ? 'It gives' : 'Each one gives'} every player <b>1 random gem</b>.</li><li>Destroy ${one ? 'it' : `all <b>${n}</b>`} and the level is <b>cleared</b>.</li><li>Not done yet? Leave ${one ? 'it' : 'one'} standing and fight wave after wave, for as long as you can.</li></ul>`;
    $('portals').classList.remove('hidden'); this.popOpen = true;
    clearTimeout(this.popT); if (this.game.mode !== 'solo') this.popT = setTimeout(() => this.closePortals(), 14000);
  }
  closePortals() { clearTimeout(this.popT); this.popOpen = false; $('portals').classList.add('hidden'); }

  /* ------------------------------------------------------------ end of run */

  showOver(over, record, unlocked) {
    const D = this.data;
    $('over-title').textContent = { hero: 'Your hero has fallen', heroes: 'Every hero has fallen', cleared: 'Level cleared!', quit: 'Run ended', host: 'The game ended' }[over.reason] || 'The cavern has fallen';
    $('again-btn').textContent = this.game.mode === 'host' ? 'Back to the lobby' : this.game.mode === 'client' ? (this.game.session && this.game.session.link ? 'Back to the lobby' : 'Co-op menu') : 'Play again';
    const m = Math.floor(over.time / 60), s = Math.floor(over.time % 60);
    $('over-stats').innerHTML = (over.why ? `<span>Note</span><span>${esc(over.why)}</span>` : '') + `<span>Region</span><span>${esc(D.regions[over.region].name)}${over.night ? ' at night' : ''} · difficulty ${over.difficulty}</span><span>Wave reached</span><span>${over.wave}${record ? ' <span class="record">New record!</span>' : ''}</span><span>Monsters slain</span><span>${over.kills}</span><span>Time</span><span>${m}:${String(s).padStart(2, '0')}</span>` +
      (over.per && Object.keys(over.per).length > 1 ? `<span>Team</span><span>${Object.values(over.per).map((q) => `${esc(q.name)} (level ${q.level})`).join(', ')}</span>` : '');
    const gems = Object.entries(over.gems).filter(([, v]) => v > 0);
    $('over-gems').innerHTML = (over.goldKept > 0 ? `<span class="gem gold">🪙 +${fmt(over.goldKept)} gold kept</span>` : '') + (gems.length ? gems.map(([k, v]) => { const mm = D.materials[k] || {}; return `<span class="gem"><span style="color:${mm.color}">${iconHtml(mm.icon, '♦')}</span> +${v} ${esc(mm.name || k)}</span>`; }).join('') : '<span class="muted">No gems this time. Enchanted monsters drop them, and a cleared wave without one gives one.</span>') + ((over.items || []).length ? `<div style="width:100%;text-align:center">${(over.itemsGot && over.itemsGot.length ? over.itemsGot : over.items.map((id) => ({ base: id }))).map((x) => { const it = D.items[x.base] || {}; return `<span class="gem" style="color:${rarityOf(D, x.rarity).color}">${iconHtml(it.icon, '◆')} ${esc(x.name || it.name || x.base)}</span>`; }).join(' ')}${(over.itemsLost || []).length ? ' <span class="warn">(bag full: some were lost)</span>' : ''}</div>` : '') + (unlocked ? `<div class="record" style="width:100%;text-align:center">${esc(unlocked)}</div>` : '');
    $('menu-btn').textContent = this.game.mode === 'solo' && D.regions.village ? '🏠 Back to the village' : 'Main menu';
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
    if (this.setupStep()) { this.toast('Set up your hero first, then scan the invite again', '', 4); return; }
    this.show('coop');
    $('direct-in').value = decodeURIComponent(m[1]);
    this.directReply();
  }

  async joinByCode() {
    const code = cleanCode($('join-code').value);
    if (code.length !== 4) { $('join-status').textContent = 'The room code has 4 letters.'; return; }
    this.game.joinCoop();
    const S = this.game.session;
    $('join-status').textContent = 'Connecting…'; $('coop-join').disabled = true;
    try { await S.joinByCode(code); this.show('lobby'); }
    catch (e) { $('join-status').textContent = e.message; this.game.leaveCoop(false); }
    $('coop-join').disabled = false;
  }

  async directReply() {
    const code = $('direct-in').value.trim();
    if (!code) { this.toast('Paste or scan the invite code first', '', 2); return; }
    this.game.joinCoop();
    const S = this.game.session, out = $('direct-out');
    out.innerHTML = '<div class="status">Making your reply code…</div>'; $('direct-go').disabled = true;
    try {
      const reply = await S.replyTo(code);
      out.innerHTML = `<div class="status">Show this reply code to the host (they scan it or paste it under “Enter the reply”):</div>${await this.codeBlock(reply, false)}<div class="status" id="direct-wait">Waiting for the host…</div>`;
      this.wireCodeBlock(out);
      S.onChange = () => { if (S.link) { S.onChange = () => this.renderLobby(); this.show('lobby'); } else { const st = $('direct-wait'); if (st) st.textContent = S.status; } };
    } catch (e) { out.innerHTML = `<div class="status warn">${esc(e.message)}</div>`; this.game.leaveCoop(false); }
    $('direct-go').disabled = false;
  }

  /** A connection code: QR (with a link that opens the game, for invites) + the text + copy. */
  async codeBlock(code, invite) {
    const url = invite && /^https?:$/.test(location.protocol) ? `${location.origin}${location.pathname}#td-invite=${code}` : code;
    const svg = await qrSvg(url);
    return `<div class="code-block">${svg ? `<div class="qr">${svg}</div>` : ''}<div class="code-side"><textarea class="code-box" readonly>${esc(code)}</textarea><div class="row2"><button class="btn tiny" data-copy="${esc(code)}">📋 Copy</button>${navigator.share ? `<button class="btn tiny" data-share="${esc(url)}">↗ Share</button>` : ''}</div></div></div>`;
  }

  wireCodeBlock(el) {
    el.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); this.toast('Copied', '', 1); } catch (e) { const ta = b.closest('.code-block').querySelector('textarea'); ta.select(); document.execCommand && document.execCommand('copy'); this.toast('Copied', '', 1); } }));
    el.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', () => navigator.share({ title: 'Heroes, Towers, Monsters co-op', text: b.dataset.share }).catch(() => {})));
  }

  async scan() {
    if (!('BarcodeDetector' in window)) { this.toast('This browser cannot scan QR codes', 'Paste the code instead', 2.5); return ''; }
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
    box.innerHTML = '<div class="status">Making an invite…</div>';
    try {
      const inv = await S.newInvite();
      box.innerHTML = `<div class="status">1. The joining player scans or pastes this invite:</div>${await this.codeBlock(inv.code, true)}<div class="status">2. Enter the reply code they show you:</div><textarea class="code-box" id="reply-in" placeholder="Reply code" spellcheck="false"></textarea><div class="row2">${'BarcodeDetector' in window ? '<button class="btn" id="reply-scan">📷 Scan</button>' : ''}<button class="btn" id="reply-paste">📋 Paste</button><button class="btn primary" id="reply-go">Connect</button></div><div class="status" id="reply-status"></div>`;
      this.wireCodeBlock(box);
      const go = async () => {
        const st = $('reply-status'); st.textContent = 'Connecting…';
        try { await S.acceptReply(inv, $('reply-in').value); box.innerHTML = '<div class="status ok">Connected!</div>'; setTimeout(() => { if (box.textContent === 'Connected!') box.innerHTML = ''; }, 3000); }
        catch (e) { st.textContent = e.message; }
      };
      $('reply-go').addEventListener('click', go);
      $('reply-paste').addEventListener('click', async () => { try { $('reply-in').value = await navigator.clipboard.readText(); go(); } catch (e) { this.toast('Paste it into the box (long-press, Paste)', '', 2); } });
      const sc = $('reply-scan'); if (sc) sc.addEventListener('click', async () => { const t = await this.scan(); if (t) { $('reply-in').value = t; go(); } });
    } catch (e) { box.innerHTML = `<div class="status warn">${esc(e.message)}</div>`; }
  }

  renderLobby() {
    if (this.screen !== 'lobby') return;
    const G = this.game, S = G.session, D = this.data;
    if (!S) { this.show('coop'); return; }
    const host = S.role === 'host';
    const lob = host ? S.lobbyState() : S.lobby;
    $('lobby-title').textContent = host ? 'Your co-op game' : 'Co-op game';
    $('lobby-code').innerHTML = host ? (S.code ? `Room code <b>${S.code}</b>` : '') : lob && lob.code ? `Room <b>${lob.code}</b>` : '';
    $('lobby-status').textContent = S.status || (host ? (S.code ? `Friends join with the room code ${S.code} (Co-op → Join), or by direct connect.` : '') : lob ? 'The host picks the region and starts the game.' : 'Waiting for the host…');
    $('lobby-direct').classList.toggle('hidden', !host);
    // players
    const players = (lob && lob.players) || [];
    $('lobby-players').innerHTML = players.map((p) => `<div class="lp${p.pid === (host ? 'p1' : S.pid) ? ' me' : ''}"><span class="nm">${p.host ? '👑 ' : ''}${esc(p.name)}</span><span class="cl">${esc((D.classes[p.classId] || {}).name || p.classId)}</span><span class="rd ${p.ready ? 'ok' : ''}">${p.host ? 'Host' : p.ready ? '✔ Ready' : 'Not ready'}</span>${host && !p.host ? `<button class="btn tiny danger" data-kick="${p.pid}">✕</button>` : ''}</div>`).join('') +
      `<div class="muted">${players.length} / ${(lob && lob.max) || 4} players. Each extra player brings more monsters; every player has their own gold, towers and loot.</div>`;
    $('lobby-players').querySelectorAll('[data-kick]').forEach((b) => b.addEventListener('click', () => S.kick(b.dataset.kick)));
    // region and difficulty (the host's choice)
    const regions = sorted(D.regions).filter((r) => !r.village);
    if (host) {
      if (!this.coopRegion || !regionUnlocked(D, this.P, D.regions[this.coopRegion])) this.coopRegion = (this.P.last.region && D.regions[this.P.last.region]) ? this.P.last.region : regions[0].id;
      const r = D.regions[this.coopRegion], maxD = maxDifficulty(D, this.P, r);
      this.coopDiff = Math.max(1, Math.min(this.coopDiff || 1, maxD));
      $('lobby-settings').innerHTML = `<label>Region <select id="lobby-region">${regions.filter((q) => regionUnlocked(D, this.P, q)).map((q) => `<option value="${q.id}"${q.id === this.coopRegion ? ' selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label><div class="diff"><span>Difficulty</span><button class="btn round wide" id="lobby-dm10">−10</button><button class="btn round" id="lobby-dm">−</button><b>${this.coopDiff}</b><button class="btn round" id="lobby-dp">+</button><button class="btn round wide" id="lobby-dp10">+10</button></div><div class="ench-pick" id="lobby-ench"></div><label class="rogue-tog"><input type="checkbox" id="lobby-rogue"${this.coopRogue !== false ? ' checked' : ''}><span>Roguelike level ups</span><small>${this.coopRogue !== false ? 'For every player' : 'Off: levels only raise basic stats'}</small></label><label class="rogue-tog${nightOpen(D, this.P, r) ? '' : ' off'}"><input type="checkbox" id="lobby-night"${this.coopNightOn() ? ' checked' : ''}${nightOpen(D, this.P, r) ? '' : ' disabled'}><span>🌙 Night</span><small>${nightOpen(D, this.P, r) ? this.nightNote() : `Beat the wave ${(D.game.night || {}).from || 10} boss here first`}</small></label>`;
      $('lobby-night').addEventListener('change', (e) => { this.coopNight = e.target.checked; G.previewRegion(this.coopRegion, this.coopNightOn()); S.broadcastLobby(); this.renderLobby(); });
      $('lobby-rogue').addEventListener('change', (e) => { this.coopRogue = e.target.checked; S.broadcastLobby(); this.renderLobby(); });
      this.renderEnchPicker($('lobby-ench'), this.coopDiff, this.coopEnch || {}, (v) => { this.coopEnch = v; S.broadcastLobby(); this.renderLobby(); });
      $('lobby-region').addEventListener('change', (e) => { this.coopRegion = e.target.value; G.previewRegion(this.coopRegion, this.coopNightOn()); S.broadcastLobby(); });
      $('lobby-dm').addEventListener('click', () => { this.coopDiff = Math.max(1, this.coopDiff - 1); S.broadcastLobby(); });
      $('lobby-dp').addEventListener('click', () => { this.coopDiff = Math.min(maxD, this.coopDiff + 1); S.broadcastLobby(); });
      $('lobby-dm10').addEventListener('click', () => { this.coopDiff = Math.max(1, this.coopDiff - 10); S.broadcastLobby(); });
      $('lobby-dp10').addEventListener('click', () => { this.coopDiff = Math.min(maxD, this.coopDiff + 10); S.broadcastLobby(); });
    } else {
      const r = lob && D.regions[lob.region];
      $('lobby-settings').innerHTML = r ? `<div><b>${esc(r.name)}</b>${lob.night ? ' at night 🌙' : ''} · difficulty ${lob.difficulty} · roguelike level ups ${lob.rogue === false ? 'off' : 'on'}</div>` : '';
      { const k = r && r.id + (lob.night ? '~' : ''); if (r && this.shownRegion !== k && G.state === 'menu') { this.shownRegion = k; G.previewRegion(r.id, !!lob.night); } }
    }
    // my hero
    const cp = $('lobby-class');
    cp.innerHTML = `<span class="muted">Your hero</span><span class="chip sel">${esc(this.P.name)} · ${esc((D.classes[this.P.classId] || {}).name || '')}</span>`;
    // ready / start
    const rb = $('lobby-ready'), sb = $('lobby-start');
    rb.classList.toggle('hidden', host); sb.classList.toggle('hidden', !host);
    if (!host) { rb.textContent = S.ready ? '✔ Ready (tap to wait)' : "I'm ready"; rb.classList.toggle('primary', !S.ready); rb.disabled = !lob; }
    else { const ok = S.allReady(); sb.disabled = !ok; sb.textContent = S.links.size ? (ok ? `Start with ${S.links.size + 1} players ▶` : 'Waiting for everyone to be ready…') : 'Start alone ▶'; }
  }

  startCoop() {
    const S = this.game.session;
    if (!S || S.role !== 'host' || !S.allReady()) return;
    S.start(this.coopRegion, this.coopDiff, this.enchFor(this.coopEnch, this.coopDiff), this.coopRogue !== false, this.coopNightOn());
  }
}
