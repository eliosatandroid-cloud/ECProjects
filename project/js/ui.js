// Menus (title, regions, hero, towers, settings), the in-game HUD and the build / tower panel.
import { canLearn, learn, nodeCost, refundTree, heroStats, heroSkills, heroAttack, attackForms, weaponAttack, ensureInventory, heroEquip, equipItem, unequipItem, discardItem, slotsFor, weaponNeedText, EQUIP_SLOTS, BAG_SIZE, weaponNeed, activeOrder, activePoints, heroActives, buildTitle, heroPower, saveList, newSave, useSave, deleteSave, peekSave, regionUnlocked, maxDifficulty, saveProfile, newProfile, DEFAULT_SETTINGS, maxOf, factor, KEY_ACTIONS, primaryPoints, evolutionPoints, evolutionGate } from './profile.js';
import { capBonus } from './world.js';
import { TYPES, typeName, typeIcon } from './dmg.js';
import { cleanCode, qrSvg, scanQR } from './net.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;
const fmt = (v) => (v >= 10000 ? `${(v / 1000).toFixed(1)}k` : String(Math.floor(v)));
const sorted = (obj) => Object.values(obj).filter((t) => !t.hidden).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(b.name));
const STAT_NAMES = { maxHp: 'Health', hpRegen: 'Health regen /s', moveSpeed: 'Move speed', armour: 'Armour', damage: 'Damage', attackSpeed: 'Attack speed', critChance: 'Crit chance', critDamage: 'Crit damage', maxMana: 'Mana', manaRegen: 'Mana regen /s', manaOnHit: 'Mana per hit', manaOnKill: 'Mana per kill', manaCost: 'Attack mana cost ×', attackManaCost: 'Extra mana per attack', attackDamage: 'Attack damage', attackRange: 'Attack range', dodge: 'Dodge', dashDistance: 'Dash distance', cooldown: 'Dash cooldown', pickupRadius: 'Pick-up radius', goldFind: 'Gold find', stoneFind: 'Stone find', gemFind: 'Gem find', xpGain: 'Experience', startGold: 'Starting gold', cavernHp: 'Cavern health', cavernRegen: 'Cavern regen /s' };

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
    $('start-btn').addEventListener('click', () => this.game.startRun(this.regionSel, this.diff, this.enchFor(this.P.settings.extraEnch, this.diff), this.P.settings.roguelike !== false));
    $('rogue-tog').addEventListener('change', (e) => { this.P.settings.roguelike = e.target.checked; saveProfile(this.P); this.renderRegionFoot(); });
    $('hero-tabs').addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (!t) return; this.heroTab = t.dataset.tab; this.renderHero(); });
    $('resume-btn').addEventListener('click', () => this.game.resume());
    $('pause-settings').addEventListener('click', () => { this.settingsReturn = 'pause'; $('pause').classList.add('hidden'); this.show('settings'); });
    $('quit-btn').addEventListener('click', () => this.game.quitRun());
    $('again-btn').addEventListener('click', () => { $('over').classList.add('hidden'); if (this.game.mode !== 'solo') this.game.toMenu(true); else this.game.startRun(this.game.lastRun.region, this.game.lastRun.difficulty, this.game.lastRun.extraEnch, this.game.lastRun.rogue !== false); });
    $('menu-btn').addEventListener('click', () => { $('over').classList.add('hidden'); this.game.toMenu(false); });
    $('pause-btn').addEventListener('click', () => this.game.pause());
    $('rot-left').addEventListener('click', () => this.game.rotate(-1));
    $('rot-right').addEventListener('click', () => this.game.rotate(1));
    $('next-wave').addEventListener('click', () => this.game.callEarly());
    $('dash-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); this.game.input.dashQueued = true; });
    $('panel').addEventListener('click', (e) => this.panelClick(e));
    $('build-btn').addEventListener('click', () => this.game.toggleBuild());
    $('repair-btn').addEventListener('click', () => this.game.repairAll());
    $('np-go').addEventListener('click', () => this.finishNewPlayer());
    for (const b of [$('skill-1'), $('skill-2')]) b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.game.input.skillQueued[+b.dataset.skill] = true; });
    $('lv-pill').addEventListener('click', (e) => { e.stopPropagation(); const w = this.game.world; const ch = w && w.myLevelChoice(); if (ch) this.openLevelUp(w, ch); });
    $('aura-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.input.auraQueued = true; });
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
    document.querySelector('#title [data-go="regions"]').addEventListener('click', (e) => { const step = this.setupStep(); if (step) { e.stopImmediatePropagation(); this.goSetup(step); } }, true);
  }

  show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
    document.body.classList.toggle('menu-open', !!id); // a menu over a paused run hides the HUD
    this.screen = id;
    if (id === 'title') this.renderTitle();
    if (id === 'regions') this.renderRegions();
    if (id === 'hero') this.renderHero();
    if (id === 'towers') this.renderTowers();
    if (id === 'settings') this.renderSettings();
    if (id === 'newplayer') this.renderNewPlayer();
    if (id === 'saves') this.renderSaves();
    if (id === 'coop') this.renderCoop();
    if (id === 'lobby') this.renderLobby();
    if (id === 'title') this.settingsReturn = 'title';
  }

  walletHtml(only) {
    const mats = sorted(this.data.materials).filter((m) => m.kind === 'gem');
    return mats.map((m) => `<span class="gem" title="${esc(m.name)}"><span style="color:${m.color}">${m.icon || '♦'}</span>${fmt(this.P.gems[m.id] || 0)}</span>`).join('');
  }

  refreshWallets() { for (const id of ['title-wallet', 'regions-wallet', 'hero-wallet', 'towers-wallet']) $(id).innerHTML = this.walletHtml(); }

  /* ------------------------------------------------------------ title */

  renderTitle() {
    this.refreshWallets();
    const t = this.P.totals, w = this.data.warnings;
    const step = this.setupStep();
    $('title-hello').textContent = this.P.name ? `Commander ${this.P.name}` : '';
    if (this.P.name) {
      const bt = buildTitle(this.data, this.P), pw = heroPower(this.data, this.P, this.P.classId);
      const dots = bt.gems.map((g) => { const m = this.data.materials[g] || {}; return `<span style="color:${m.color}">${m.icon || '♦'}</span>`; }).join('');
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

  renderRegions() {
    this.refreshWallets();
    const list = $('region-list');
    const regions = sorted(this.data.regions);
    // each save remembers its own map and difficulty (v10)
    const L = this.P.last || {};
    if (this.pickSave !== this.P) { this.pickSave = this.P; this.regionSel = null; this.diff = 0; }
    if (!this.regionSel || !this.data.regions[this.regionSel]) this.regionSel = L.region && this.data.regions[L.region] ? L.region : regions[0].id;
    list.innerHTML = '';
    for (const r of regions) {
      const open = regionUnlocked(this.data, this.P, r);
      const best = Math.max(0, ...Object.entries(this.P.best).filter(([k]) => k.startsWith(r.id + ':')).map(([, v]) => v));
      const el = document.createElement('div');
      el.className = `region${r.id === this.regionSel ? ' sel' : ''}${open ? '' : ' locked'}`;
      el.innerHTML = `<canvas class="mini" width="320" height="200"></canvas><h3>${esc(r.name)}</h3><p>${esc(r.description || '')}</p><div class="meta"><span>${Object.keys(r.gates || {}).length} gates</span><span>${best ? `Best wave ${best}` : 'Not played yet'}</span></div>` +
        (open ? '' : `<div class="lock">🔒 Reach wave ${r.unlock.wave} in ${esc((this.data.regions[r.unlock.region] || {}).name || r.unlock.region)}</div>`);
      this.drawMini(el.querySelector('canvas'), r);
      if (open) el.addEventListener('click', () => { this.regionSel = r.id; this.diff = Math.min(this.diff, maxDifficulty(this.data, this.P, r)); this.rememberPick(); this.renderRegions(); this.game.previewRegion(r.id); });
      list.appendChild(el);
    }
    const sel = this.data.regions[this.regionSel];
    if (!regionUnlocked(this.data, this.P, sel)) this.regionSel = regions[0].id;
    this.diff = Math.max(1, Math.min(this.diff || (this.P.last.difficulty || 1), maxDifficulty(this.data, this.P, this.data.regions[this.regionSel])));
    this.renderRegionFoot();
  }

  /** The save keeps the map and difficulty picked last (also before a run is started). */
  rememberPick() { this.P.last = { ...(this.P.last || {}), region: this.regionSel, difficulty: this.diff }; saveProfile(this.P); }

  renderRegionFoot() {
    const r = this.data.regions[this.regionSel], maxD = maxDifficulty(this.data, this.P, r), D = this.data.game.difficulty || {};
    $('diff-val').textContent = this.diff;
    $('diff-minus').disabled = this.diff <= 1; $('diff-plus').disabled = this.diff >= maxD;
    const size = Math.min(r.size.max || 99, r.size.base + (r.size.perDifficulty || 0) * (this.diff - 1));
    $('diff-note').textContent = `Map ${Math.round(size)} m · Monsters +${Math.round((D.hp || 0) * (this.diff - 1) * 100)}% HP · Drops +${Math.round((D.rewards || 0) * (this.diff - 1) * 100)}%` + (this.diff >= maxD && maxD < (D.levels || 10) ? ` · Reach wave ${D.unlockWave || 10} to unlock ${this.diff + 1}` : '');
    { const on = this.P.settings.roguelike !== false; $('rogue-tog').checked = on; $('rogue-sub').textContent = on ? 'Pick a column of run-only cards at each level' : 'Levels only raise your basic stats'; }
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
      return `<span class="chip ench${cur[t] ? ' sel' : ''}" data-et="${t}" title="Tap: one more ${esc(d.name || t)}-enchanted monster each wave (drops ${esc(g.name || '')}). Hold or right-click: one fewer.">${d.icon || ''} ${cur[t] ? '×' + cur[t] : ''}</span>`;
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
      const skills = forms.length ? forms.map((s) => `${s.icon || ''} ${esc(s.name)}`) : ['<em>New forms in the Attack branch</em>'];
      const items = Object.values(heroEquip(D, this.P, c.id)).map((id) => D.items[id]).filter(Boolean);
      const bt = buildTitle(D, this.P), pw = heroPower(D, this.P, c.id);
      return `<div class="class-card${c.id === this.P.classId ? ' sel' : ''}" data-cls="${c.id}">
        <h3>${esc(this.P.name || c.name)}</h3><div class="sub">${esc(bt.title)} · ${esc(c.name)}</div><p>${esc(c.description || '')}</p>
        <div class="kv"><span>Best DPS</span><span>${pw.dps.toFixed(1)}</span><span>Strength</span><span>${pw.strength.toFixed(3)} <em class="muted">(DPS ÷ (health + regen))</em></span></div>
        <div class="kv"><span>Health</span><span>${Math.round(st.maxHp)}</span><span>Armour</span><span>${Math.round(st.armour)}</span><span>Speed</span><span>${st.moveSpeed.toFixed(1)}</span><span>Mana</span><span>${Math.round(st.maxMana)} · ${st.manaRegen.toFixed(1)}/s</span><span>Attack</span><span>${basic ? `${basic.icon || ''} ${esc(basic.name)} · 🔷${basic.mana || 0}` : '-'}</span><span>Forms</span><span>${skills.join('<br>')}</span></div>
        <div class="equip">${items.map((it) => `<div><b>${esc(it.name)}</b> <em>${esc((it.stats || []).map((s) => `${STAT_NAMES[s.stat] || s.stat} ${s.mode === 'mult' ? pct(s.value) : (s.value > 0 ? '+' : '') + s.value}`).join(', '))}</em></div>`).join('')}</div>
      </div>`;
    });
    const st = heroStats(D, this.P, this.P.classId);
    const summary = Object.entries(STAT_NAMES).map(([k, n]) => {
      let v = st[k]; if (v === undefined) return '';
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
      if (st.critEffect) o += `<span>Crit effect strength</span><span>+${Math.round(st.critEffect * 100)}%</span>`;
      if (st.critDuration) o += `<span>Crit effect duration</span><span>+${Math.round(st.critDuration * 100)}%</span>`;
      if (st.critFreeze) o += `<span>Cold crits freeze</span><span>${Math.round(st.critFreeze * 100)}%</span>`;
      if (st.novaChain) o += `<span>Seismic nova chains</span><span>+${st.novaChain}</span>`;
      if (st.extraHits) o += `<span>Extra hits</span><span>+${Math.round(st.extraHits * 100)}%</span>`;
      if (st.extraProj) o += `<span>Extra shots</span><span>+${Math.round(st.extraProj * 100)}%</span>`;
      if (st.pierce) o += `<span>Pierce</span><span>+${Math.round(st.pierce * 100)}%</span>`;
      if (st.splash) o += `<span>Shockwave</span><span>${st.splash.toFixed(2)} m</span>`;
      if (st.attackArc) o += `<span>Wider swings</span><span>+${st.attackArc}°</span>`;
      for (const [k, v] of Object.entries(st)) { const m = /^gain([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(k); if (m && v) o += `<span>${m[1]} → ${m[2].toLowerCase()}</span><span>+${Math.round(v * 100)}%</span>`; }
      return o;
    })();
    $('hero-class').innerHTML = `<div class="class-layout"><div class="preview-box big" id="hero-preview"></div><div class="class-grid">${cards.join('')}</div></div><h3 style="font-family:var(--display);margin:12px 0 6px">${esc(D.classes[this.P.classId].name)} — all bonuses</h3><div class="kv" style="max-width:420px;background:var(--panel);padding:10px;border-radius:10px">${summary}</div><p class="muted">A hero keeps its class: for another class, start a new hero (main menu → Heroes). Change weapons in the Inventory.</p>`;
    this.game.preview.show($('hero-preview'), 'class', this.P.classId, heroEquip(D, this.P, this.P.classId));
  }

  /* ------------------------------------------------------------ inventory (first framework: equipment and a bag) */

  renderInventory() {
    const D = this.data, P = this.P, inv = ensureInventory(D, P), eq = inv.equip;
    const itemOf = (uid) => inv.bag.find((x) => x.uid === uid);
    const sel = this.invSel || null;
    const pic = (base) => { const url = this.game.itemIcons && this.game.itemIcons.get(base.id); return url ? `<img src="${url}" alt="" draggable="false">` : `<span class="ic">${base.icon || '◆'}</span>`; };
    let slots = '';
    for (const [slot, name] of EQUIP_SLOTS) {
      const it = itemOf(eq[slot]), b = it && D.items[it.base];
      slots += `<div class="slot${b ? ' filled' : ''}${sel && sel.slot === slot ? ' sel' : ''}" data-slot="${slot}"${b ? ` data-uid="${it.uid}"` : ''} title="${esc(b ? b.name : name)}">${b ? pic(b) : '<span class="ic">＋</span>'}<span class="nm">${b ? esc(b.name) : name}</span></div>`;
    }
    let bag = '';
    for (let i = 0; i < BAG_SIZE; i++) {
      const it = inv.bag[i], b = it && D.items[it.base], on = it && Object.values(eq).includes(it.uid);
      bag += it && b ? `<div class="bag-cell${on ? ' eq' : ''}${sel && sel.uid === it.uid ? ' sel' : ''}" data-uid="${it.uid}" data-bag="1" title="${esc(b.name)}">${pic(b)}<small>${esc(b.name)}</small></div>` : '<div class="bag-cell empty" data-bag="1"></div>';
    }
    let info = '<div class="muted">Tap an item to see it, or drag it onto a slot (the slots it fits light up). Drag an equipped item back into the bag to take it off. Your main weapon (or a dagger in the off hand) decides your attack; some active skills need a certain kind of weapon. Bosses can drop items.</div>';
    const pick = sel && (sel.uid ? itemOf(sel.uid) : itemOf(eq[sel.slot]));
    const pb = pick && D.items[pick.base];
    if (pb) {
      const on = Object.entries(eq).find(([, u]) => u === pick.uid);
      const atk = pb.attack && D.skills[pb.attack];
      const tags = new Set([pb.kind]); if (['sword', 'dagger', 'mace', 'hammer'].includes(pb.kind)) { tags.add('melee'); if (!pb.twoHanded) tags.add('oneHandMelee'); } if (pb.twoHanded && pb.attack) tags.add('twoHanded');
      const skills = Object.values(D.skills).filter((k) => k.active && (k.weapon || []).some((t) => tags.has(t))).map((k) => k.name);
      const slotNames = slotsFor(D, pb.id).map((x) => (EQUIP_SLOTS.find((q) => q[0] === x) || [, x])[1]);
      info = `<div class="inv-pic">${pic(pb)}</div><h3>${esc(pb.name)}</h3><div class="muted">${esc([...new Set(slotNames)].join(' / '))}${pb.twoHanded ? ' · two-handed' : ''}${pb.offHand ? ' · can go in the off hand' : ''}</div><div class="desc">${esc(pb.description || '')}</div>` +
        ((pb.stats || []).length ? `<div class="kv">${pb.stats.map((x) => `<span>${esc(statName(x.stat))}</span><span>${x.mode === 'mult' ? pct(x.value) : (x.value > 0 ? '+' : '') + (Math.abs(x.value) < 1 ? Math.round(x.value * 100) + '%' : x.value)}</span>`).join('')}</div>` : '') +
        (atk ? `<div class="desc">Attack: <b>${atk.icon || ''} ${esc(atk.name)}</b> (${esc(atk.damageType || 'physical')})</div>` : '') +
        (skills.length ? `<div class="muted">Lets you use: ${esc(skills.join(', '))}</div>` : '') +
        `<div class="learn-row">${on ? `<button class="btn" id="inv-unequip">Take off</button>` : `<button class="btn primary" id="inv-equip">Equip</button><button class="btn danger" id="inv-trash" title="Throw it away">🗑 Discard</button>`}</div>`;
    }
    $('hero-inv').innerHTML = `<div class="inv-left"><div class="preview-box" id="inv-preview"></div><div class="equip-grid">${slots}</div></div><div class="inv-mid"><div class="muted">Bag ${inv.bag.length} / ${BAG_SIZE}</div><div class="bag" id="inv-bag">${bag}</div></div><div class="inv-info">${info}</div>`;
    const done = (err) => { if (err) { this.toast(err, '', 1.8); this.game.sfx('warning'); } else { saveProfile(P); this.game.sfx('click'); } this.renderInventory(); };
    const be = $('inv-equip'); if (be) be.addEventListener('click', () => done(equipItem(D, P, pick.uid)));
    const bu = $('inv-unequip'); if (bu) bu.addEventListener('click', () => { const on = Object.entries(eq).find(([, u]) => u === pick.uid); if (on) unequipItem(D, P, on[0]); done(''); });
    const bt = $('inv-trash'); if (bt) bt.addEventListener('click', () => { if (!confirm(`Throw away ${pb.name} for good?`)) return; this.invSel = null; done(discardItem(D, P, pick.uid)); });
    this.wireInventoryDrag(inv);
    this.game.preview.show($('inv-preview'), 'class', P.classId, heroEquip(D, P, P.classId));
  }

  /** Drag and drop: hold an item (bag or slot) and drop it on a slot to equip it, or on the bag to take it off. A tap selects. */
  wireInventoryDrag(inv) {
    const D = this.data, P = this.P, root = $('hero-inv');
    root.querySelectorAll('[data-uid], .slot').forEach((el) => el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      const uid = el.dataset.uid, fromSlot = el.classList.contains('slot') ? el.dataset.slot : null;
      const x0 = e.clientX, y0 = e.clientY; let ghost = null, over = null;
      const it = uid && inv.bag.find((x) => x.uid === uid), base = it && D.items[it.base];
      const fits = base ? slotsFor(D, base.id) : [];
      const move = (ev) => {
        if (!ghost) {
          if (!base || Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
          ghost = el.cloneNode(true); ghost.className = 'drag-ghost'; document.body.append(ghost);
          root.querySelectorAll('.slot').forEach((s) => s.classList.toggle('can-drop', fits.includes(s.dataset.slot)));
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
        if (!ghost) { this.invSel = fromSlot ? { slot: fromSlot } : uid ? { uid } : null; this.renderInventory(); return; }
        ghost.remove();
        let err = '';
        if (over && over.classList.contains('slot')) { if (over.dataset.slot !== fromSlot) err = equipItem(D, P, uid, over.dataset.slot); }
        else if (over && over.id === 'inv-bag' && fromSlot) unequipItem(D, P, fromSlot);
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

  renderTowers() {
    this.refreshWallets();
    const tabs = [{ id: 'all', name: 'All towers' }, ...sorted(this.data.towers).map((t) => ({ id: t.id, name: `${t.icon || ''} ${t.name.replace(' Tower', '')}` }))];
    $('tower-tabs').innerHTML = tabs.map((t) => `<button class="tab${t.id === this.towerTab ? ' active' : ''}" data-tab="${t.id}">${esc(t.name)}</button>`).join('');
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
    const rankOf = (id) => { const k = kindOf(id); return k === 'move' ? -1 : k === 'aura' ? 500 + id.charCodeAt(5) : ((order.indexOf(id) + 1) || 99); }; // the dodge first, auras last
    const ids = [...new Set(all.map((n) => n.branch || 'other'))].sort((a, b) => rankOf(a) - rankOf(b));
    return ids.map((id) => {
      const nodes = all.filter((n) => (n.branch || 'other') === id);
      const meta = active ? { name: (D.skills[id] || {}).name || id, icon: (D.skills[id] || {}).icon || '✦' } : (D.game.heroBranches || []).find((b) => b.id === id) || { name: id, icon: '•' };
      const root = nodes.find((n) => !(n.requires || []).length) || nodes[0];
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
        return `<div class="branch${b.id === this.towerBranch ? ' on' : ''}" data-branch="${b.id}"><div class="${cls}">${n.icon || '•'}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${rk}${maxOf(n) < Infinity ? '/' + n.maxPoints : ''}</span></div><div class="bname">${esc(b.name)}<small>${b.spent ? `${b.spent} pt${b.spent > 1 ? 's' : ''}` : `${b.nodes.length} skills`}</small></div></div>`;
      }).join('');
      col.querySelectorAll('[data-branch]').forEach((el) => el.addEventListener('click', () => {
        const b = branches.find((x) => x.id === el.dataset.branch);
        this.towerBranch = b.id; this.selTowerNode = b.root.id; this.renderTree('towers');
      }));
    }
    if (treeKey === 'hero') {
      const col = $('hero-branches');
      const active = this.heroTab === 'active', slots = active ? heroActives(D, P, P.classId) : [];
      col.innerHTML = branches.map((b) => {
        const n = b.root, rk = P.hero[n.id] || 0, c = canLearn(D, P, 'hero', n), gem = D.materials[n.cost.gem] || {};
        const cls = ['node', 'root', rk >= maxOf(n) ? 'max' : rk > 0 ? 'has' : '', c.ok ? 'can' : 'avail'].join(' ');
        const slot = slots.indexOf(b.id), need = active ? weaponNeed(D, P, P.classId, D.skills[b.id]) : '';
        const extra = active && b.kind === 'move' ? `<div class="slotno">Dodge button</div>${need ? `<div class="need">🔒 ${esc(need.replace('Needs a ', ''))}</div>` : ''}` : active && b.kind === 'aura' ? `${P.aura === b.id ? '<div class="slotno">Aura ✓</div>' : ''}${need ? `<div class="need">🔒 ${esc(need.replace('Needs a ', ''))}</div>` : ''}` : active ? `${slot >= 0 ? `<div class="slotno">${slot < 2 ? `Button ${slot + 1}` : `Key ${slot + 1}`}</div>` : ''}${need ? `<div class="need">🔒 ${esc(need.replace('Needs a ', ''))}</div>` : ''}<div class="order-btns"><button data-mv="-1" title="Move up">▲</button><span class="drag" title="Hold and drag to reorder">☰</span><button data-mv="1" title="Move down">▼</button></div>` : '';
        return `<div class="branch${b.id === this.heroBranch ? ' on' : ''}" data-branch="${b.id}"><div class="${cls}">${n.icon || b.icon}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${rk}${maxOf(n) < Infinity ? '/' + n.maxPoints : ''}</span></div><div class="bname">${esc(b.name)}<small>${b.spent ? `${b.spent} pt${b.spent > 1 ? 's' : ''}` : ''}</small></div>${extra}</div>`;
      }).join('');
      col.querySelectorAll('[data-branch]').forEach((el) => el.addEventListener('click', (e) => {
        if (e.target.closest('.order-btns')) return;
        const b = branches.find((x) => x.id === el.dataset.branch);
        this.heroBranch = b.id; this.selHeroNode = b.root.id; this.renderTree('hero');
      }));
      if (active) this.wireSkillOrder(col, branches.filter((b) => b.kind === 'skill').map((b) => b.id));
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
      html += `<div class="${cls}" data-node="${n.id}" style="left:${px(n) * GX + 35}px;top:${py(n) * GY + 35}px" title="${esc(n.name)}">${n.icon || '•'}<span class="gemdot" style="background:${gem.color || '#fff'}"></span><span class="pts">${using ? 'in use' : `${rk}${maxOf(n) < Infinity ? '/' + n.maxPoints : ''}`}</span></div>`;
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
          const need = (sk.weapon || []).map((k) => (Object.values(D.items).find((i) => i.kind === k) || { name: k }).name);
          const why = weaponNeed(D, P, P.classId, sk);
          const slot = heroActives(D, P, P.classId).indexOf(sk.id);
          if (n.movement || n.aura) { // v10: the class dodge skill and the auras
            const pts = (k) => { let v = 0; for (const m of Object.values(D.skilltree)) if (m.branch === sk.id) for (const e of m.effects || []) if (e.stat === `skill_${sk.id}_${k}`) v += e.perPoint * (P.hero[m.id] || 0); return v; };
            const notNeed = sk.weaponNot ? `Not with a ${sk.weaponNot.map((k) => k === 'twoHanded' ? 'two-handed weapon' : k).join(' or ')}` : '';
            const needTxt = need.length ? `Needs: ${esc(need.join(' or '))}${why ? ' (not held: change it in the Inventory)' : ' ✔'}` : notNeed ? `${notNeed}${why ? ' (change it in the Inventory)' : ' ✔'}` : 'Needs no weapon';
            if (n.movement) {
              const cost = (sk.mana || 0) * factor(pts('mana')), cd = sk.cooldown * factor(pts('cooldown'));
              extra = `<div class="form-card"><b>${sk.icon || ''} ${esc(sk.name)}</b> <span class="muted">${cd.toFixed(1)}s recharge · 🔷${cost.toFixed(1)} mana</span><div class="weapon-need${why ? '' : ' ok'}">${needTxt}</div><div class="using-tag">On the dodge button${why ? ' (a plain sidestep until then)' : ''}</div><div class="muted">${esc(sk.description || '')}</div></div>`;
            } else {
              const learned = (P.hero['act_' + sk.id] || 0) > 0, on = P.aura === sk.id;
              const res = (sk.reserve || 0) + pts('reserve'), dr = (sk.drain || 0) + pts('drain');
              extra = `<div class="form-card"><b>${sk.icon || ''} ${esc(sk.name)}</b> <span class="muted">reserves 🔷${res.toFixed(0)} · drains 🔷${dr.toFixed(2)}/s · radius ${((sk.radius || 9) * (1 + pts('area'))).toFixed(1)} m</span><div class="weapon-need${why ? '' : ' ok'}">${needTxt}</div>` +
                (learned ? `<button class="btn${on ? ' primary' : ''}" id="aura-toggle">${on ? '✔ This is your aura (tap to turn it off)' : 'Use this aura'}</button><div class="muted">One aura at a time. In battle the aura button (key ${esc((P.settings.keys.aura || 'v').toUpperCase())}) turns it on and off.</div>` : '<div class="muted">Learn it to use it.</div>') + '</div>';
            }
          } else
          extra = `<div class="form-card"><b>${sk.icon || ''} ${esc(sk.name)}</b> <span class="muted">${sk.damage ? `${esc(sk.damageType || 'physical')} · ${sk.damage} dmg · ` : ''}${sk.cooldown}s recharge · 🔷${sk.mana || 0} mana</span>` +
            `<div class="weapon-need${why ? '' : ' ok'}">${need.length ? `Needs: ${esc(need.join(' or '))}${why ? ' (not held: change it in the Inventory)' : ' ✔'}` : 'Needs no weapon'}</div>` +
            (slot >= 0 ? `<div class="using-tag">${slot < 2 ? `On button ${slot + 1}` : `On key ${slot + 1}`}</div>` : (P.hero['act_' + sk.id] ? `<div class="muted">${why ? 'Skipped for the buttons until you hold the weapon.' : 'Move it up the list to put it on a button.'}</div>` : '')) + '</div>';
        }
      }
      if (formId && D.skills[formId]) {
        const f = D.skills[formId], has = attackForms(D, P, P.classId).includes(formId), using = heroAttack(D, P, P.classId) === formId;
        extra = `<div class="form-card"><b>${f.icon || ''} ${esc(f.name)}</b> <span class="muted">${esc(f.damageType || 'physical')} · ${f.damage} dmg · ${(1 / f.cooldown).toFixed(1)}/s · 🔷${f.mana || 0} mana</span>` +
          (using ? '<div class="using-tag">✔ Your attack now</div>' : has ? '<button class="btn" id="use-attack">Use this attack</button>' : '<div class="muted">Learn it to use it.</div>') + '</div>';
      }
      const evoNote = n.evolution ? `<div class="desc evo-note">⚡ Evolution: every point here also makes your ${esc((D.towers[n.tree] || {}).name || n.tree)}s look a little stronger.</div>` : '';
      ih = `<h3>${n.icon || ''} ${esc(n.name)}</h3><div class="desc">${esc(n.description || '')}</div>${evoNote}${extra}<div class="muted">Points ${rk}${maxOf(n) < Infinity ? ' / ' + n.maxPoints : ' (no limit)'}</div>` +
        (rk < maxOf(n) ? (c.free ? `<div class="cost" style="color:var(--gold)">Free starting point: costs no gems</div>` : `<div class="cost">Next point: <span style="color:${gem.color}">${gem.icon || '♦'} ${c.cost} ${esc(gem.name || n.cost.gem)}</span> <span class="muted">(you have ${P.gems[n.cost.gem] || 0})</span></div>`) : '') +
        (c.ok ? `<div class="learn-row"><button class="btn primary" id="learn-btn">Learn</button>${this.learnMany(treeKey, n, 5) > 1 ? `<button class="btn" id="learn5-btn">+${this.learnMany(treeKey, n, 5)}</button>` : ''}</div>` : `<div class="why">${esc(c.reason)}</div>`) +
        ((n.requires || []).length ? `<div class="muted">Requires: ${n.requires.map((r) => esc((table[r] || {}).name || r)).join(', ')}</div>` : '');
    } else ih = `<div class="muted">Tap a node to see what it does. Gems come from enchanted monsters (glowing, tougher, more common on higher difficulty and later waves): each drops the gem of its element. A wave with no enchanted monster gives everyone one random gem instead. Gems are kept forever.</div>`;
    if (treeKey === 'towers' && this.towerTab !== 'all') ih += this.towerInfoHtml(D.towers[this.towerTab]);
    const spent = Object.values(ranks).reduce((a, b) => a + b, 0);
    if (spent) ih += `<button class="btn ghost tiny" id="refund-btn" style="margin-top:auto">Refund all points in this ${treeKey === 'hero' ? 'tree' : 'section'}</button>`;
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
    const rb = info.querySelector('#refund-btn');
    if (rb) rb.addEventListener('click', () => { if (confirm('Give back every gem spent here?')) { refundTree(D, P, treeKey); this.refreshWallets(); this.renderTree(treeKey); } });
  }

  /** Active skills: the player's own order (▲ ▼ or hold-and-drag ☰), saved per class. The top learned ones go on the buttons. */
  saveSkillOrder(list) { const P = this.P; P.skillOrder = { ...(P.skillOrder || {}), [P.classId]: list }; saveProfile(P); this.renderTree('hero'); }
  wireSkillOrder(col, list) {
    col.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = b.closest('[data-branch]').dataset.branch, i = list.indexOf(id), j = i + +b.dataset.mv;
      if (j < 0 || j >= list.length) return;
      const L = list.slice(); [L[i], L[j]] = [L[j], L[i]]; this.saveSkillOrder(L);
    }));
    col.querySelectorAll('.drag').forEach((h) => h.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const item = h.closest('[data-branch]'), id = item.dataset.branch;
      item.classList.add('dragging');
      try { h.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      let target = list.indexOf(id);
      const move = (ev) => {
        const items = [...col.querySelectorAll('[data-branch]')];
        target = items.length - 1;
        for (let k = 0; k < items.length; k++) { const r = items[k].getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { target = k; break; } }
        items.forEach((x, k) => { x.style.borderTop = k === target && x !== item ? '2px solid var(--gold)' : ''; });
        const r0 = col.getBoundingClientRect(); // scroll the column while dragging near its ends
        if (ev.clientY < r0.top + 30) col.scrollTop -= 8; else if (ev.clientY > r0.bottom - 30) col.scrollTop += 8;
      };
      const up = () => {
        h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
        const L = list.filter((x) => x !== id); const from = list.indexOf(id);
        L.splice(target > from ? target - 1 : target, 0, id);
        this.saveSkillOrder(L);
      };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    }));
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
    return `<div class="preview-box" id="tw-preview"></div><div class="tower-base"><b>${t.icon || ''} ${esc(t.name)}</b> — ${esc(t.description)}<br>Cost ${t.cost} gold · ${stats}<br><b>Energy stone upgrades (during a run):</b><ul>${(t.specials || []).map((s) => `<li>${s.icon || ''} ${esc(s.name)}: ${esc(s.description)}</li>`).join('')}</ul></div>`;
  }

  /* ------------------------------------------------------------ settings */

  renderSettings() {
    const S = this.P.settings;
    const rows = [
      ['sound', 'Sound volume', 'range', 0, 1, 0.05],
      ['music', 'Music volume', 'range', 0, 1, 0.05],
      ['autoAttack', 'Auto attack', 'check', '', 'The hero attacks the nearest enemy in reach by itself.'],
      ['slowInMenus', 'Slow time in the tower panel', 'check', '', 'The game runs at quarter speed while the build / upgrade panel is open.'],
      ['damageNumbers', 'Damage numbers', 'check'],
      ['showGrid', 'Show the tile grid under the mouse', 'check'],
      ['minimap', 'Minimap', 'check', '', 'The whole map in the corner. Tap it to make it bigger.'],
      ['fullscreen', 'Full screen', 'check', '', 'Go full screen at the first tap (not on iPhone, where pages cannot; add the game to the home screen instead).'],
      ['shadows', 'Shadows', 'check', '', 'Turn off for more speed on old phones.'],
      ['autoQuality', 'Automatic quality', 'check', '', 'Lowers resolution and effects by itself when the game runs slowly.'],
      ['renderScale', 'Resolution', 'select', [[0.5, 'Low (fastest)'], [0.75, 'Medium'], [1, 'Full']]],
      ['particles', 'Particles', 'select', [[0.35, 'Few'], [0.7, 'Some'], [1, 'All']]],
      ['unlockAll', 'Unlock all regions and difficulties', 'check', '', 'For testing: every region and difficulty can be picked.'],
    ];
    let html = '';
    for (const [k, label, type, a, b, c] of rows) {
      let ctl = '';
      if (type === 'range') ctl = `<input type="range" data-k="${k}" min="${a}" max="${b}" step="${c}" value="${S[k]}">`;
      else if (type === 'check') ctl = `<input type="checkbox" data-k="${k}" ${S[k] ? 'checked' : ''}>`;
      else ctl = `<select data-k="${k}">${a.map(([v, n]) => `<option value="${v}" ${Number(S[k]) === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
      const note = type === 'check' ? b : '';
      html += `<div class="set-row"><label>${label}${note ? `<small>${note}</small>` : ''}</label>${ctl}</div>`;
    }
    const keyName = (k) => (k === ' ' ? 'Space' : k === 'escape' ? 'Esc' : k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1));
    html += `<div class="set-row keys"><label>Keyboard<small>Click a key, then press the new one. Arrow keys always move too. Touch: thumb stick on the left, buttons on the right.</small></label><div class="keygrid">${KEY_ACTIONS.map(([a, n]) => `<span>${n}</span><button class="btn tiny keybtn" data-key="${a}">${keyName(S.keys[a] || '')}</button>`).join('')}</div></div>`;
    html += `<div class="set-row"><label>Reset all progress<small>Deletes every gem, tree point and record in this browser.</small></label><button class="btn danger" id="reset-btn">Reset</button></div>`;
    $('settings-body').innerHTML = html;
    $('settings-body').querySelectorAll('[data-k]').forEach((el) => el.addEventListener('input', () => {
      const k = el.dataset.k;
      S[k] = el.type === 'checkbox' ? el.checked : Number(el.value);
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
    $('reset-btn').addEventListener('click', () => {
      if (!confirm('Delete all progress (gems, trees, records)?')) return;
      const fresh = newProfile();
      for (const k of Object.keys(this.P)) delete this.P[k];
      Object.assign(this.P, fresh, { settings: { ...DEFAULT_SETTINGS } });
      saveProfile(this.P);
      this.game.applySettings();
      this.renderSettings();
    });
  }

  /* ------------------------------------------------------------ HUD */

  hudStart(w) {
    $('hud').classList.remove('hidden');
    const D = this.data;
    for (let i = 0; i < 2; i++) {
      const b = $(`skill-${i + 1}`), s = D.skills[(w.P.actives || [])[i]];
      b.classList.toggle('locked', !s);
      b.querySelector('.ic').textContent = s ? s.icon || '★' : '🔒';
      b.title = s ? `${s.name}: ${s.description}` : 'Learn active skills in Hero → Active skills';
    }
    const atk = D.skills[w.P.attack];
    $('attack-ind').querySelector('.ic').textContent = atk ? atk.icon || '⚔' : '⚔';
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
    $('pot-hp').querySelector('.key').textContent = kn(K.potionHp); $('pot-mana').querySelector('.key').textContent = kn(K.potionMana); $('aura-btn').querySelector('.key').textContent = kn(K.aura || 'v');
        $('skill-1').querySelector('.key').textContent = kn(K.skill1); $('skill-2').querySelector('.key').textContent = kn(K.skill2);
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
    const L = { attackSpeed: 'attack speed', maxHp: 'max health', damage: 'damage', moveSpeed: 'move speed', critChance: 'crit chance', critDamage: 'crit damage', hpRegen: 'health regen /s', maxMana: 'max mana', manaRegen: 'mana regen', armour: 'armour', lifeLeech: 'life leech', flaskRefill: 'flask refill speed', flaskSize: 'flask size', pickupRadius: 'pickup radius', xpGain: 'experience', extraProj: 'extra projectile chance', pierce: 'pierce', attackRange: 'attack range', extraHits: 'extra strike chance', attackArc: '° swing arc', attackArea: 'attack area', splash: 'm shockwave', fireFlat: 'fire damage per hit', coldFlat: 'cold damage per hit', lightningFlat: 'lightning damage per hit', poisonFlat: 'poison damage per hit', arcaneFlat: 'arcane damage per hit', spellDamage: 'spell damage', spellCooldown: 'spell recharge', spellArea: 'spell area', manaOnHit: 'mana per hit', armourPierce: 'armour pierce' };
    const pct = new Set(['critChance', 'lifeLeech', 'extraProj', 'extraHits', 'attackArea', 'spellDamage', 'spellArea', 'spellCooldown']);
    const f = (e) => { const v = e.value, neg = v < 0; const a = Math.abs(v); const n = e.mode === 'mult' || pct.has(e.stat) ? `${Math.round(a * 100)}%` : `${a}`; return `${e.stat === 'spellCooldown' ? '+' : neg ? '−' : '+'}${n} ${L[e.stat] || e.stat}${e.stat === 'spellCooldown' ? ' speed' : ''}`; };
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
    $('lv-grid').innerHTML = ch.map((col, c) => `<div class="lv-col" data-col="${c}" tabindex="0">${col.map((id, r) => { const o = w.levelCard(id); if (!o) return ''; return `<div class="lv-card r${r}">${picks[id] ? `<span class="seen">★${picks[id]}</span>` : ''}<div class="t"><i>${o.icon || '•'}</i>${esc(o.name)}</div><div class="d">${this.cardText(o)}</div></div>`; }).join('')}<div class="key">${matchMedia('(pointer: coarse)').matches ? 'Tap to take' : `Key ${c + 1}`}</div></div>`).join('');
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

  hudUpdate(w, dt) {
    this.hudT -= dt;
    if (this.hintTimer > 0) { this.hintTimer -= dt; if (this.hintTimer <= 0) $('build-hint').style.opacity = 0; }
    const h = w.hero, D = this.data;
    // cooldowns every frame
    const cdFrac = (id, full) => (id && w.hero.cd[id] > 0 ? Math.min(1, w.hero.cd[id] / full) : 0);
    for (let i = 0; i < 2; i++) { // active skills: recharge, mana, weapon
      const id = (w.P.actives || [])[i], s = id && D.skills[id], b = $(`skill-${i + 1}`);
      if (!s) continue;
      const full = s.cooldown * (w.stats.cooldown || 1) * factor(w.skillMod(w.P, s, 'cooldown'));
      const f = cdFrac(id, full);
      b.querySelector('.cd').style.height = `${f * 100}%`;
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
      if (this.lastAtk !== w.P.attack) { this.lastAtk = w.P.attack; b.querySelector('.ic').textContent = atk ? atk.icon || '⚔' : '⚔'; }
      $('hud-mp').style.width = `${h.maxMana ? (h.mana / h.maxMana) * 100 : 0}%`;
      $('hud-mp-res').style.width = `${h.maxMana ? Math.min(100, ((h.reserve || 0) / h.maxMana) * 100) : 0}%`;
      { // the aura button: lit while on; the number is the mana it holds back
        const b = $('aura-btn'), sk = D.skills[h.auraId || w.P.auraId];
        b.classList.toggle('none', !sk); b.classList.toggle('on', !!h.auraOn); b.classList.toggle('off', !h.auraOn);
        if (sk && this.lastAura !== sk.id) { this.lastAura = sk.id; b.querySelector('.ic').textContent = sk.icon || '♪'; b.style.setProperty('--aura', sk.color || '#ffd56a'); b.title = `${sk.name}: on / off`; }
        b.querySelector('.amt').textContent = h.auraOn ? `−${Math.round(h.reserve || 0)}` : '';
      }
      $('hud-mp-txt').textContent = `${Math.floor(h.mana)} / ${Math.round(h.maxMana || 0)}`;
      $('hud-mp').parentNode.classList.toggle('low', weak);
    }
    { // the dodge button: the class's dodge skill (its icon), shaded while it recharges
      const dcd = h.cd.dash || 0; if (dcd <= 0) this.dashFull = 0; else if (dcd > (this.dashFull || 0)) this.dashFull = dcd;
      $('dash-btn').querySelector('.cd').style.height = `${dcd > 0 ? Math.min(1, dcd / this.dashFull) * 100 : 0}%`;
      const ms = D.skills[w.P.moveSkill] || Object.values(D.skills).find((x) => x.movement === w.P.classId);
      if (ms && this.lastMove !== ms.id) { this.lastMove = ms.id; $('dash-btn').querySelector('.ic').textContent = ms.icon || '≫'; $('dash-btn').title = ms.name; }
    }
    $('hud-hp').style.width = `${(h.hp / h.maxHp) * 100}%`;
    $('hud-hp-txt').textContent = h.dead && w.coop ? `Back in ${Math.ceil(h.respawn || 0)}s` : `${Math.ceil(Math.min(h.hp, h.maxHp))} / ${Math.ceil(h.maxHp)}${h.shield > 0 ? ` +${Math.ceil(h.shield)}🛡` : ''}`;
    $('hud-xp').style.width = `${Math.min(100, (h.xp / w.xpNeeded()) * 100)}%`;
    $('hud-level').textContent = h.level;
    if (this.hudT <= 0) { const rc = w.repairAllCost(); $('repair-cost').textContent = rc ? `🪙 ${fmt(rc)}` : 'Repair'; $('repair-btn').classList.toggle('need', rc > 0); }
    $('hud-cavern').style.width = `${(w.cavern.hp / w.cavern.maxHp) * 100}%`;
    if (this.game.minimap) this.game.minimap.update(w, dt);
    const ws = w.waveState;
    if (ws.phase === 'break') {
      $('hud-wave').textContent = !w.run.wave ? 'Get ready' : w.enemies.size ? `Wave ${w.run.wave} · ${w.enemies.size} left` : `Wave ${w.run.wave} cleared`;
      $('hud-pattern').textContent = ws.next ? `Next: ${ws.next.pattern}${ws.next.boss ? ' · BOSS' : ''}` : '';
      $('hud-timer').textContent = `${Math.ceil(ws.timer)}s`;
      $('next-wave').classList.remove('hidden');
      const W = D.game.waves || {};
      $('next-wave').textContent = `Call wave ${w.run.wave + 1} ▶ +${Math.round(ws.timer * (W.callEarlyGoldPerSecond || 1) * (1 + 0.1 * w.run.wave))}g${w.coop ? ' each' : ''}`;
    } else {
      $('hud-wave').textContent = `Wave ${w.run.wave}`;
      $('hud-pattern').textContent = ws.cur ? ws.cur.pattern : '';
      $('hud-timer').textContent = `${w.enemies.size + ws.queue.length} left to come`;
      $('next-wave').classList.add('hidden');
    }
    const bf = $('hud-buff');
    if (w.buff) { bf.classList.remove('hidden'); bf.textContent = `${w.buff.name} ${Math.ceil(w.buff.until - w.t)}s`; } else bf.classList.add('hidden');
    // resources (cheap to rebuild 4x a second)
    if (this.hudT <= 0) {
      this.hudT = 0.25;
      const gems = Object.entries(w.run.gems).filter(([, v]) => v > 0).map(([k, v]) => { const m = D.materials[k] || {}; return `<span class="r gem" title="${esc(m.name || k)}"><span style="color:${m.color}">${m.icon || '♦'}</span>${v}</span>`; }).join('');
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
        html += `<button class="tower-opt${t.id === sel ? ' sel' : ''}" data-act="pick" data-k="${t.id}"${gold < cost ? ' data-poor="1"' : ''}><span class="ti">${t.icon || '▲'}</span><span><div class="tn">${esc(t.name)}</div><div class="td">${esc(t.description)}</div></span><span class="tc${gold < cost ? ' poor' : ''}">🪙 ${cost}</span></button>`;
      }
      html += `<div class="muted">${sel ? `Tap free tiles to place ${esc(D.towers[sel].name)}s. Tap 🔨 Build again (or ✕) to stop.` : 'Pick a tower, then tap free tiles to place it.'}</div>`;
    } else if (s.towerId) {
      const t = w.towers.get(s.towerId);
      if (!t) { this.closePanel(); return; }
      const S = t.S, def = t.def, A = def.attack || {}, U = def.upgrades || {};
      const caps = {};
      for (const sp of def.specials || []) { const rk = t.specials[sp.id] || 0; for (const [k, v] of Object.entries(sp.effects || {})) caps[k] = (caps[k] || 0) + v * rk; }
      const mine = w.canModify(t);
      html += `<h3>${def.icon || ''} ${esc(def.name)}<button class="btn round x" data-act="close">✕</button></h3>`;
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
        html += `<div class="up-row"><div><div class="nm">${sp.icon || ''} ${esc(sp.name)} <span class="rk">${rk}${sp.max ? '/' + sp.max : ''}</span></div><div class="vl">${esc(sp.description)}</div></div>${maxed ? '<span class="muted">Max</span>' : `<button class="btn stone" data-act="sp" data-k="${sp.id}" ${stones < cost ? 'disabled' : ''}>🔷 ${cost}</button>`}</div>`;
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

  /* ------------------------------------------------------------ end of run */

  showOver(over, record, unlocked) {
    const D = this.data;
    $('over-title').textContent = { hero: 'Your hero has fallen', heroes: 'Every hero has fallen', quit: 'Run ended', host: 'The game ended' }[over.reason] || 'The cavern has fallen';
    $('again-btn').textContent = this.game.mode === 'host' ? 'Back to the lobby' : this.game.mode === 'client' ? (this.game.session && this.game.session.link ? 'Back to the lobby' : 'Co-op menu') : 'Play again';
    const m = Math.floor(over.time / 60), s = Math.floor(over.time % 60);
    $('over-stats').innerHTML = (over.why ? `<span>Note</span><span>${esc(over.why)}</span>` : '') + `<span>Region</span><span>${esc(D.regions[over.region].name)} · difficulty ${over.difficulty}</span><span>Wave reached</span><span>${over.wave}${record ? ' <span class="record">New record!</span>' : ''}</span><span>Monsters slain</span><span>${over.kills}</span><span>Time</span><span>${m}:${String(s).padStart(2, '0')}</span>` +
      (over.per && Object.keys(over.per).length > 1 ? `<span>Team</span><span>${Object.values(over.per).map((q) => `${esc(q.name)} (level ${q.level})`).join(', ')}</span>` : '');
    const gems = Object.entries(over.gems).filter(([, v]) => v > 0);
    $('over-gems').innerHTML = (gems.length ? gems.map(([k, v]) => { const mm = D.materials[k] || {}; return `<span class="gem"><span style="color:${mm.color}">${mm.icon || '♦'}</span> +${v} ${esc(mm.name || k)}</span>`; }).join('') : '<span class="muted">No gems this time. Enchanted monsters drop them, and a cleared wave without one gives one.</span>') + ((over.items || []).length ? `<div style="width:100%;text-align:center">${over.items.map((id) => { const it = D.items[id] || {}; return `<span class="gem">${it.icon || '◆'} ${esc(it.name || id)}</span>`; }).join(' ')}${(over.itemsLost || []).length ? ' <span class="warn">(bag full: some were lost)</span>' : ''}</div>` : '') + (unlocked ? `<div class="record" style="width:100%;text-align:center">${esc(unlocked)}</div>` : '');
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
    const regions = sorted(D.regions);
    if (host) {
      if (!this.coopRegion || !regionUnlocked(D, this.P, D.regions[this.coopRegion])) this.coopRegion = (this.P.last.region && D.regions[this.P.last.region]) ? this.P.last.region : regions[0].id;
      const r = D.regions[this.coopRegion], maxD = maxDifficulty(D, this.P, r);
      this.coopDiff = Math.max(1, Math.min(this.coopDiff || 1, maxD));
      $('lobby-settings').innerHTML = `<label>Region <select id="lobby-region">${regions.filter((q) => regionUnlocked(D, this.P, q)).map((q) => `<option value="${q.id}"${q.id === this.coopRegion ? ' selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label><div class="diff"><span>Difficulty</span><button class="btn round" id="lobby-dm">−</button><b>${this.coopDiff}</b><button class="btn round" id="lobby-dp">+</button></div><div class="ench-pick" id="lobby-ench"></div><label class="rogue-tog"><input type="checkbox" id="lobby-rogue"${this.coopRogue !== false ? ' checked' : ''}><span>Roguelike level ups</span><small>${this.coopRogue !== false ? 'For every player' : 'Off: levels only raise basic stats'}</small></label>`;
      $('lobby-rogue').addEventListener('change', (e) => { this.coopRogue = e.target.checked; S.broadcastLobby(); this.renderLobby(); });
      this.renderEnchPicker($('lobby-ench'), this.coopDiff, this.coopEnch || {}, (v) => { this.coopEnch = v; S.broadcastLobby(); this.renderLobby(); });
      $('lobby-region').addEventListener('change', (e) => { this.coopRegion = e.target.value; G.previewRegion(this.coopRegion); S.broadcastLobby(); });
      $('lobby-dm').addEventListener('click', () => { this.coopDiff = Math.max(1, this.coopDiff - 1); S.broadcastLobby(); });
      $('lobby-dp').addEventListener('click', () => { this.coopDiff = Math.min(maxD, this.coopDiff + 1); S.broadcastLobby(); });
    } else {
      const r = lob && D.regions[lob.region];
      $('lobby-settings').innerHTML = r ? `<div><b>${esc(r.name)}</b> · difficulty ${lob.difficulty} · roguelike level ups ${lob.rogue === false ? 'off' : 'on'}</div>` : '';
      if (r && this.shownRegion !== r.id && G.state === 'menu') { this.shownRegion = r.id; G.previewRegion(r.id); }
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
    S.start(this.coopRegion, this.coopDiff, this.enchFor(this.coopEnch, this.coopDiff), this.coopRogue !== false);
  }
}
