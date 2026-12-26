/* v65: the mercenary's page, laid out like the hero's: who it is with every bonus, its skill tree (renderMercTree in js/ui.js), and its gear beside the bag. Methods added to the UI. */
import { ensureInventory, ensureMerc, mercStats, mercSkillList, mercTreeSpent, mercEquip, mercUnequip, mercWears, MERC_SLOTS, bagNow, sellPrice, discardItem, saveProfile, factor, critOf } from './profile.js';
import { TYPES, typeName, typeIcon, hitExtras } from './dmg.js';
import { iconHtml } from './icon.js';
import { $t } from './lang.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pct = (v, d = 0) => `${v >= 0 ? '+' : '−'}${(Math.abs(v) * 100).toFixed(d)}%`;

/** The hero's bonuses that reach a mercenary's skills, too (World.spawnMerc); others on its gear do nothing for it and are not listed. */
const WORKS = /^gain[A-Z]|(Flat|Damage|CritPower)$|^crit(Effect|Duration|Freeze)$|^novaChain$/;

/** What the mercenary's basic attack does at level 1, as World.spawnMerc works it out. */
export function mercPower(D, P) {
  const M = P.merc, def = D.mercenaries[M.type], st = mercStats(D, P, 1) || {}, A = def.attack || {}, ty = A.damageType || 'physical';
  let hit = (A.damage || 10) * (st.damage || 1) * (st.basicDamage || 1) * (st[ty + 'Damage'] || 1), more = 0; const own = hit;
  for (const t of TYPES) if (st[t + 'Flat'] > 0) { const v = st[t + 'Flat'] * (st.damage || 1) * (st[t + 'Damage'] || 1); if (t === ty) hit += v; else more += v / own; }
  for (const x of hitExtras(st, ty).extra) more += x.share;
  const rate = (A.rate || 1) * (st.attackSpeed || 1) * (st.basicRate || 1), crit = critOf(st, 0.05 + (st.critChance || 0)), mul = 1.5 + (st.critDamage || 0);
  return { st, ty, hit, rate, crit, mul, range: (A.range || 1.5) * (A.ranged ? st.attackRange || 1 : 1), dps: hit * (1 + more) * rate * (1 + crit * (mul - 1)) };
}

export const mercUiMethods = {
  renderMercs() {
    const D = this.data, P = this.P, bag = this.game.bag, M = ensureMerc(D, P), has = !!(M && D.mercenaries[M.type]), tab = bag ? 'inv' : this.mercTab || 'info'; this.refreshWallets();
    $('mercs').querySelector('h2').textContent = bag ? $t('The mercenary\'s gear') : $t('Mercenary');
    document.querySelectorAll('#merc-tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
    for (const [id, k] of [['mercs-info', 'info'], ['mercs-tree', 'tree'], ['mercs-inv', 'inv']]) $(id).classList.toggle('hidden', has ? tab !== k : k !== 'info');
    if (!has) { $('mercs-info').innerHTML = `<div class="wiz-note"><div class="big">🍺</div><p>${$t('No mercenary yet. Hire one at the tavern in the village: they fight beside you in every battle and wear gear from your bag.')}</p></div>`; return; }
    this.game.syncGear(); if (tab === 'tree') this.renderMercTree(); else if (tab === 'inv') this.renderMercInv(); else this.renderMercInfo();
  },

  /** Who it is, what it can do, and every bonus from its tree and its gear. */
  renderMercInfo() {
    const D = this.data, P = this.P, M = P.merc, def = D.mercenaries[M.type], W = mercPower(D, P), st = W.st, inv = ensureInventory(D, P), skills = mercSkillList(D, P), T = D.game.tavern || {}, spent = Object.values(mercTreeSpent(D, P)).reduce((a, b) => a + b, 0);
    const items = MERC_SLOTS.map(([s]) => inv.bag.find((x) => x.uid === (M.equip || {})[s])).filter(Boolean), up = ((T.faintTime || 10) + Math.floor(spent / (T.faintGemsPerSecond || 100))) * factor(st.reviveTime || 0), row = (a, b) => `<span>${a}</span><span>${b}</span>`;
    const card = `<div class="class-card sel"><h3>${esc(M.name)}</h3><div class="sub">${esc(def.title || '')} · ${esc(def.name)}</div><p>${esc(def.description || '')}</p>` +
      `<div class="kv">${row($t('Best DPS'), W.dps.toFixed(1)) + row($t('Health'), Math.round(st.maxHp || 0)) + row($t('Armour'), Math.round(st.armour || 0)) + row($t('Speed'), (st.moveSpeed || 0).toFixed(1)) + row($t('Attack'), `${iconHtml(def.basic.icon, '')} ${esc(def.basic.name)} · ${W.hit.toFixed(1)} ${esc(typeName(D, W.ty))} · ${W.rate.toFixed(2)}/s`) + row($t('Gifts'), M.elements.map((t) => `${typeIcon(D, t) ? iconHtml(typeIcon(D, t)) : ''} ${esc(typeName(D, t))}`).join(' · ')) + row($t('Weapons'), esc((def.weapons || []).map((k) => $t(k)).join(', ')))}</div>` +
      `<div class="merc-skills">${skills.map((k) => `<span class="msk${k.empowered ? ' emp' : ''}">${iconHtml(k.icon, '')} ${esc(k.name)}${k.empowered ? ' 🌟' : ''}</span>`).join('')}</div>` +
      `<div class="equip">${items.map((it) => `<div><b>${esc(it.name || D.items[it.base].name)}</b> <em>${esc((D.items[it.base].stats || []).map((s) => this.fxText(s)).join(', '))}</em></div>`).join('')}</div></div>`;
    const mul = (n, v) => (Math.abs((v || 1) - 1) > 1e-6 ? row(n, `${Math.round(v * 100)}%`) : ''), cd = factor(st.cooldown || 0);
    const all = row($t('Health'), Math.round(st.maxHp || 0)) + row($t('Armour'), (st.armour || 0).toFixed(1)) + row($t('Move speed'), (st.moveSpeed || 0).toFixed(1)) + row($t('Damage'), `${Math.round((st.damage || 1) * 100)}%`) + mul($t('Basic attack damage'), st.basicDamage) + row($t('Basic attack speed'), `${Math.round((st.attackSpeed || 1) * (st.basicRate || 1) * 100)}%`) + row($t('Basic attack range'), `${W.range.toFixed(1)} m`) +
      row($t('Crit chance (all)'), `${(W.crit * 100).toFixed(1)}%`) + row($t('Crit damage'), pct(st.critDamage || 0)) + mul($t('Recharge time of skills'), cd) + row($t('Gets up after a fall in'), `${up.toFixed(1)} s`) + (st.lifeLeech ? row($t('Life leech'), pct(st.lifeLeech, 1)) : '') + (st.armourPierce ? row($t('Armour ignored'), pct(st.armourPierce)) : '') + (st.armourPierceFlat ? row($t('Armour ignored (flat)'), `+${st.armourPierceFlat}`) : '') + this.elementRows(Object.fromEntries(Object.entries(st).filter(([k]) => WORKS.test(k)))) + this.mercSkillRows(def, st, row);
    $('mercs-info').innerHTML = `<div class="class-layout"><div class="preview-box big" id="mercs-preview"></div><div class="class-grid">${card}</div></div><h3 style="font-family:var(--display);margin:12px 0 6px">${$t('{0} — all bonuses', esc(M.name))}</h3><div class="kv" style="max-width:420px;background:var(--panel);padding:10px;border-radius:10px">${all}</div><p class="muted">${$t('Numbers at level 1: a mercenary grows with your level during a battle. Bonuses come from the skill tree and from what it wears. You can hire another one at the tavern.')}</p>`;
    this.game.preview.show($('mercs-preview'), 'model', def.model, this.mercLook());
  },
  /** What the tree adds to single skills: "Arrow Rain: power +30%". */
  mercSkillRows(def, st, row) {
    const NAME = { damage: $t('power'), power: $t('power'), cooldown: $t('recharge'), duration: $t('duration'), area: $t('area'), count: $t('count'), uses: $t('uses'), hold: $t('time per song'), heal: $t('health per block'), reduce: $t('damage blocked'), wound: $t('crits on the wounded') };
    let o = ''; for (const [k, v] of Object.entries(st)) { const m = /^(?:mskill_|skill_m_)(.+)_([a-z]+)$/.exec(k); if (!m || !v) continue; const key = m[1].startsWith(def.id + '_') ? m[1].slice(def.id.length + 1) : m[1], sk = def.skills[key]; if (!sk) continue; const flat = ['count', 'uses', 'heal', 'duration'].includes(m[2]); o += row(`${esc(sk.name)}: ${NAME[m[2]] || m[2]}`, flat ? `+${+v.toFixed(1)}${m[2] === 'duration' ? ' s' : ''}` : pct(v)); } return o;
  },

  /** Its gear on the left, your bag in the middle: the same bag as the hero's, worked in the same way. */
  renderMercInv() {
    const D = this.data, P = this.P, M = P.merc, md = D.mercenaries[M.type], inv = ensureInventory(D, P), sel = this.invSel || null, itemOf = (uid) => inv.bag.find((x) => x.uid === uid), eq = M.equip || {};
    const HINT = { head: '⛑', mainHand: '⚔', offHand: '🛡', body: '👕', hands: '🧤', feet: '👢', ring1: '💍' }, AREA = { head: 'head', mainHand: 'main', offHand: 'off', body: 'body', hands: 'hands', feet: 'feet', ring1: 'ring1' };
    const slots = MERC_SLOTS.map(([slot, n]) => this.slotHtml('mslot', slot, $t(n), itemOf(eq[slot]), !!(sel && sel.merc && sel.slot === slot), AREA[slot], HINT[slot])).join('');
    const B = bagNow(D, P), selUid = sel && sel.uid && B.items.some((x) => x.uid === sel.uid) ? sel.uid : null, pick = sel && (sel.uid ? itemOf(sel.uid) : sel.merc ? itemOf(eq[sel.slot]) : null), pb = pick && D.items[pick.base], st = mercStats(D, P, 1) || {};
    let info = `<div class="merc-head"><b>${iconHtml(md.icon, '')} ${esc(M.name)}</b><small>${esc(md.name)} · ${esc(md.title || '')}</small></div><div class="muted">${$t('Health {0} · armour {1} (at level 1; grows with your level). Uses: {2}.', Math.round(st.maxHp || 0), Math.round(st.armour || 0), esc((md.weapons || []).map((k) => $t(k)).join(', ')))}</div><div class="muted">${$t('This is your own bag. Drag an item onto a slot, or tap it twice: {0} puts it on or takes it off.', esc(M.name))}</div>`;
    if (pb) { const on = mercWears(P, pick.uid); info = this.itemCardHtml(pick, `<div class="muted">${$t('Sells for 🪙{0} at the shop.', sellPrice(D, pick))}</div><div class="learn-row">${on ? `<button class="btn" id="inv-munequip">${$t('Take off')}</button>` : `${pb.mapStone ? '' : `<button class="btn primary" id="inv-mequip">${$t('Give to {0}', esc(M.name))}</button>`}<button class="btn danger" id="inv-trash" title="${$t('Throw it away')}">🗑</button>`}</div>`); }
    const keep = $('inv-bag') ? $('inv-bag').scrollTop : 0; $('hero-inv').innerHTML = '';
    $('mercs-inv').innerHTML = `<div class="inv-left"><div class="doll merc"><div class="preview-box" id="inv-preview" style="grid-area:prev"></div>${slots}</div></div><div class="inv-mid">${this.bagHead('inv-sort')}${this.gridHtml('inv-bag', 'bag', B.items, selUid, this.waitHtml(B.left, selUid))}</div><div class="inv-info">${info}</div>`;
    const done = (why) => { if (why) { this.toast(why, '', 1.8); this.game.sfx('warning'); } else { saveProfile(P); this.game.sfx('click'); } this.renderMercInv(); }, on = (id, fn) => { if ($(id)) $(id).addEventListener('click', fn); };
    on('inv-mequip', () => done(mercEquip(D, P, pick.uid))); on('inv-munequip', () => { this.invSel = { uid: pick.uid }; done(mercUnequip(D, P, pick.uid)); });
    on('inv-trash', () => { if (!confirm($t('Throw away {0} for good?', pick.name || pb.name))) return; this.invSel = null; done(discardItem(D, P, pick.uid)); });
    this.fitGrid('inv-bag', keep); this.wireInventory(inv, 'merc'); this.game.preview.show($('inv-preview'), 'model', md.model, this.mercLook()); this.game.syncGear(); this.spin($('mercs-inv'));
  },
  /** One place on the body: what is worn there, or a sign for what belongs there. attr: "slot" (you) or "mslot" (the mercenary). */
  slotHtml(attr, slot, name, it, sel, area, hint, cls = '') {
    const D = this.data, b = it && D.items[it.base];
    return `<div class="slot${attr === 'mslot' ? ' mslot' : ''}${cls}${b ? ' filled' : ''}${sel ? ' sel' : ''}" data-${attr}="${slot}"${b ? ` data-uid="${it.uid}" data-b="${b.id}"` : ''}${cls ? ` data-note="${$t('on the back')}"` : ''} style="grid-area:${area || 'auto'}${b ? `;border-color:${this.rarityColor(it)}` : ''}" title="${esc(b ? it.name || b.name : name)}">${b ? this.itemPic(b) : `<span class="ic ghost">${hint || '＋'}</span>`}<span class="nm">${b ? esc(b.name) : name}</span></div>`;
  },
  /** Items in this part of the page turn slowly, if the player likes that (v65: js/spin.js). */
  spin(root) { if (root && this.P.settings.spinItems !== false) this.game.itemSpin.show(root); },
};
