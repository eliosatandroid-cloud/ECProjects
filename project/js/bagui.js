/* v55: the bag and the stash on the screen: squares, items of their own size, dragging. Methods added to the UI (js/ui.js); the rules are in js/bag.js and js/profile.js. */
import { bagShape, sizeOf, stashTabs, under, emptyBag, cover } from './bag.js';
import { slotsFor, MERC_SLOTS, equipItem, unequipItem, mercEquip, mercUnequip, saveProfile, rarityOf, itemName, bagNow, bagMove, bagSort, bagUse, stashNow, stashPut, stashTake, stashMove, stashSort } from './profile.js';
import { iconHtml } from './icon.js';
import { $t } from './lang.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TWICE = 450, LIFT = 34; // milliseconds between two taps; how far above a finger the thing it carries is

export const bagUiMethods = {
  /** One item, as big as its squares. */
  tileHtml(it, sel) {
    const D = this.data, b = D.items[it.base], [w, h] = sizeOf(D, it.base), url = this.game.itemIcons && this.game.itemIcons.tall(b.id, w, h), c = rarityOf(D, it.rarity).color, at = it.x === undefined ? '' : `left:calc(var(--c)*${it.x});top:calc(var(--c)*${it.y});`;
    return `<div class="gi${sel === it.uid ? ' sel' : ''}${it.rarity && it.rarity !== 'common' ? ' fine' : ''}" data-uid="${it.uid}" data-b="${b.id}" title="${esc(it.name || b.name)}" style="${at}--w:${w};--h:${h};--q:${c}">${url ? `<img src="${url}" alt="" draggable="false">` : `<span class="ic">${iconHtml(b.icon, '◆')}</span>`}</div>`;
  },
  /** Squares with items in them, and a scroll bar. id: of the box that scrolls; name: what the drag code calls it; before: what stands above the squares. */
  gridHtml(id, name, items, sel, before = '') {
    const [W, H] = bagShape(this.data);
    return `<div class="bag-wrap"><div class="bagbox" id="${id}">${before}<div class="squares" data-grid="${name}" style="--gw:${W};--gh:${H}">${items.filter((x) => x.x !== undefined).map((x) => this.tileHtml(x, sel)).join('')}</div></div>` +
      `<div class="vscroll" id="${id}-scroll" title="${$t('Scroll the bag')}"><button class="vs-btn up" aria-label="${$t('Scroll up')}">▲</button><div class="vs-track"><i class="vs-thumb"></i></div><button class="vs-btn down" aria-label="${$t('Scroll down')}">▼</button></div></div>`;
  },
  bagHead(sortId) { const [n, of] = bagUse(this.data, this.P); return `<div class="bag-head"><b>${$t('Bag')}</b><small>${$t('{0} of {1} squares', n, of)}</small><button class="btn tiny" id="${sortId}">${$t('Tidy up')}</button></div>`; },
  waitHtml(left, sel) { return left.length ? `<div class="bag-wait"><small>${$t('📦 No room in the bag for these. Drag them in, sell them or put them in the stash.')}</small><div class="wait-row">${left.map((x) => this.tileHtml(x, sel)).join('')}</div></div>` : ''; },
  /** The squares as big as fits (a finger wants about 44 pixels), and the scroll bar. */
  fitGrid(id, keep = 0) {
    const box = $(id); if (!box) return; const [W] = bagShape(this.data), set = () => { const w = box.clientWidth; if (w) box.style.setProperty('--cell', Math.max(22, Math.min(54, Math.floor((w - 3) / W))) + 'px'); }; set();
    if (window.ResizeObserver) new ResizeObserver(set).observe(box); box.scrollTop = keep; this.scrollbar(box, $(id + '-scroll'));
  },

  /** Drag things about. O: { find(el) -> { it, from, slot? } or null, items(grid) -> what lies in it, hits: css of other places to drop on, begin(d), tap(el, d), drop(d, { grid, x, y } or { el }) -> why not, or '' }. */
  wireDrag(root, O) {
    const D = this.data, [W, H] = bagShape(D);
    root.querySelectorAll('.gi, .slot').forEach((el) => el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return; const d = O.find(el), x0 = e.clientX, y0 = e.clientY, r0 = el.getBoundingClientRect(), tile = el.classList.contains('gi'), lift = e.pointerType === 'touch' ? LIFT : 0;
      const gx = tile ? r0.left + r0.width / 2 - x0 : 0, gy = tile ? r0.top + r0.height / 2 - y0 : 0, [w, h] = d ? sizeOf(D, d.it.base) : [1, 1];
      let ghost = null, mark = null, goal = null, px = x0, py = y0, raf = 0, k = 0; const grids = [...root.querySelectorAll('.squares')], sq = new Map();
      const look = () => {
        const cx = px + gx * k, cy = py + gy * k - lift; ghost.style.left = cx + 'px'; ghost.style.top = cy + 'px'; goal = null; root.querySelectorAll('.drop-over').forEach((q) => q.classList.remove('drop-over')); mark.remove();
        const hits = [[px, py], [cx, cy]].map(([ax, ay]) => { const t = document.elementFromPoint(ax, ay), q = t && t.closest(O.hits); return q && root.contains(q) ? q : null; }).filter(Boolean), hit = hits.find((q) => q.classList.contains('can-drop')) || hits[0]; // (where the finger points, or where the thing floats: the one that takes it)
        if (hit) { goal = { el: hit }; hit.classList.add('drop-over'); return; }
        for (const g of grids) {
          const box = g.closest('.bagbox').getBoundingClientRect(), r = g.getBoundingClientRect(), c = r.width / W; if (cx < box.left - c / 2 || cx > box.right + c / 2 || cy < box.top - c || cy > box.bottom + c) continue;
          const x = Math.max(0, Math.min(W - w, Math.round((cx - r.left) / c - w / 2))), y = Math.max(0, Math.min(H - h, Math.round((cy - r.top) / c - h / 2))), n = under(sq.get(g), x, y, w, h, d.it);
          goal = { grid: g.dataset.grid, x, y }; mark.className = 'bag-mark ' + (!n.length ? 'ok' : n.length === 1 ? 'swap' : 'no'); mark.style.cssText = `left:calc(var(--c)*${x});top:calc(var(--c)*${y});--w:${w};--h:${h}`; g.append(mark); return;
        }
      };
      const roll = () => { raf = requestAnimationFrame(roll); for (const g of grids) { const b = g.closest('.bagbox'), r = b.getBoundingClientRect(); if (px < r.left || px > r.right || b.scrollHeight <= b.clientHeight) continue; const v = py < r.top + 26 ? -7 : py > r.bottom - 26 ? 7 : 0; if (v) { b.scrollTop += v; look(); } } };
      const begin = () => {
        const c = grids.length ? grids[0].getBoundingClientRect().width / W : 44; ghost = document.createElement('div'); ghost.className = 'bag-ghost'; ghost.style.cssText = `width:${w * c}px;height:${h * c}px`; ghost.innerHTML = this.tileHtml({ ...d.it, x: undefined }).replace('class="gi', 'class="gi in');
        document.body.append(ghost); mark = document.createElement('div'); el.classList.add('lifted'); k = tile ? 1 : 0;
        for (const g of grids) { const G = emptyBag(D); for (const q of O.items(g.dataset.grid)) if (q.x !== undefined) cover(D, G, q); sq.set(g, G); } if (O.begin) O.begin(d); roll();
      };
      const move = (ev) => { if (ev.pointerId !== e.pointerId) return; px = ev.clientX; py = ev.clientY; if (!ghost) { if (!d || Math.hypot(px - x0, py - y0) < 8) return; begin(); } look(); };
      const up = (ev) => {
        if (ev.pointerId !== e.pointerId) return; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); cancelAnimationFrame(raf);
        if (!ghost) { if (ev.type === 'pointerup') O.tap(el, d); return; } ghost.remove(); mark.remove();
        if (!goal || ev.type === 'pointercancel') { O.again(); return; } const why = O.drop(d, goal); if (why) this.toast(why, '', 1.8); this.game.sfx(why ? 'warning' : 'click'); O.again();
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }));
  },
  /** Is this the second tap on the same thing? */
  twice(uid) { const t = performance.now(), L = this.lastTap, yes = !!(uid && L && L.uid === uid && t - L.t < TWICE); this.lastTap = yes ? null : { uid, t }; return yes; },

  /** The inventory: drag an item to a slot to wear it (yours or the mercenary's), to other squares, or from a slot into the bag. A tap selects, two taps put on or take off. */
  wireInventory(inv, who) { // who: 'merc': the mercenary's page (v65)
    const D = this.data, P = this.P, merc = who === 'merc', root = $(merc ? 'mercs-inv' : 'hero-inv'), draw = () => (merc ? this.renderMercInv() : this.renderInventory()), done = (why) => { if (why) this.toast(why, '', 1.8); else saveProfile(P); this.game.sfx(why ? 'warning' : 'click'); draw(); };
    $('inv-sort').addEventListener('click', () => { bagSort(D, P); done(''); });
    this.wireDrag(root, {
      hits: '.slot', items: () => bagNow(D, P).items, again: draw,
      find: (el) => { const it = el.dataset.uid && inv.bag.find((x) => x.uid === el.dataset.uid); return it && D.items[it.base] ? { it, slot: el.dataset.slot, mslot: el.dataset.mslot } : null; },
      begin: (d) => {
        const base = D.items[d.it.base], fits = slotsFor(D, base.id), mfits = MERC_SLOTS.filter(([, , t]) => t.includes(base.slot)).map((s) => s[0]);
        root.querySelectorAll('.slot[data-slot]').forEach((s) => s.classList.toggle('can-drop', fits.includes(s.dataset.slot))); root.querySelectorAll('.slot[data-mslot]').forEach((s) => s.classList.toggle('can-drop', mfits.includes(s.dataset.mslot)));
      },
      tap: (el, d) => {
        const again = this.twice(d && d.it.uid); this.invSel = d ? (d.slot ? { slot: d.slot } : d.mslot ? { slot: d.mslot, merc: true } : { uid: d.it.uid }) : el.dataset.slot ? { slot: el.dataset.slot } : el.dataset.mslot ? { slot: el.dataset.mslot, merc: true } : null;
        if (!again || !d) { draw(); return; } if (d.slot || d.mslot) this.invSel = { uid: d.it.uid }; done(d.slot ? unequipItem(D, P, d.slot) : d.mslot ? mercUnequip(D, P, d.it.uid) : merc ? mercEquip(D, P, d.it.uid) : equipItem(D, P, d.it.uid));
      },
      drop: (d, g) => {
        const uid = d.it.uid; let why = ''; this.invSel = { uid };
        if (g.el) { const s = g.el.dataset; if (s.mslot) { if (s.mslot !== d.mslot) why = mercEquip(D, P, uid, s.mslot); } else if (s.slot && s.slot !== d.slot) why = equipItem(D, P, uid, s.slot); }
        else if (d.slot) { if (unequipItem(D, P, d.slot, g)) why = unequipItem(D, P, d.slot); } else if (d.mslot) { if (mercUnequip(D, P, uid, g)) why = mercUnequip(D, P, uid); } else why = bagMove(D, P, uid, g.x, g.y);
        if (!why) saveProfile(P); return why;
      },
    });
  },

  /** v54, v55: the shared stash: what lies in it, every hero on this device can take. Tabs of squares on the left, the bag on the right. */
  renderStash() {
    const D = this.data, P = this.P, S = stashNow(D), B = bagNow(D, P), box = $('stash-body'), tab = Math.min(this.stashTab || 0, S.tabs - 1), old = (id) => ($(id) ? $(id).scrollTop : 0), keep = [this.stashWas === tab ? old('stash-box') : 0, old('stash-bag')]; this.stashTab = this.stashWas = tab;
    for (const it of S.items) it.name = itemName(D, it); const mine = S.items.filter((x) => x.t === tab), sel = this.stashSel, from = !!sel && sel.side === 'stash', pick = sel && (from ? S.items : B.items).find((x) => x.uid === sel.uid), uid = pick ? pick.uid : null;
    const info = pick ? this.itemCardHtml(pick, `${from && pick.by ? `<div class="muted">${$t('Put in by {0}.', esc(pick.by))}</div>` : ''}<div class="learn-row"><button class="btn primary" id="stash-move">${from ? $t('Take it') : $t('Put it in the stash')}</button></div>`) : `<div class="muted">${$t('What you put in here, every hero on this device can take out again. Drag things across, or tap them twice. Drop something on a number to put it in that tab.')}</div>`;
    const tabs = Array.from({ length: S.tabs }, (_, i) => `<button class="btn tiny st-tab${i === tab ? ' on' : ''}${i >= stashTabs(D) ? ' extra' : ''}" data-tab="${i}">${i + 1}<small>${S.items.filter((x) => x.t === i).length || ''}</small></button>`).join('');
    box.innerHTML = `<div class="stash-col"><div class="bag-head">${tabs}<button class="btn tiny" id="stash-sort">${$t('Tidy up')}</button></div>${this.gridHtml('stash-box', 'stash', mine, uid)}</div><div class="stash-col">${this.bagHead('stash-bag-sort')}${this.gridHtml('stash-bag', 'bag', B.items, uid, this.waitHtml(B.left, uid))}</div><div class="trade-info stash-info${pick ? ' open' : ''}${from ? ' right' : ''}"><button class="btn tiny stash-close" id="stash-close" aria-label="${$t('Close')}">✕</button>${info}</div>`;
    this.fitGrid('stash-box', keep[0]); this.fitGrid('stash-bag', keep[1]); const again = () => this.renderStash();
    const over = (side, id) => (side === 'stash' ? stashTake(D, P, id) : stashPut(D, P, id, { t: tab })), move = (side, id) => { const why = over(side, id); if (why) this.toast(why, '', 1.8); else this.stashSel = null; this.game.sfx(why ? 'warning' : 'click'); again(); };
    box.querySelectorAll('.st-tab').forEach((b) => b.addEventListener('click', () => { this.stashTab = +b.dataset.tab; again(); }));
    $('stash-close').addEventListener('click', () => { this.stashSel = null; again(); }); $('stash-sort').addEventListener('click', () => { stashSort(D, tab); this.game.sfx('click'); again(); }); $('stash-bag-sort').addEventListener('click', () => { bagSort(D, P); saveProfile(P); this.game.sfx('click'); again(); });
    if ($('stash-move')) $('stash-move').addEventListener('click', () => move(sel.side, pick.uid)); $('stash-gear').onclick = () => { this.heroTab = 'inv'; this.show('hero'); };
    this.spin(box);
    this.wireDrag(box, {
      hits: '.st-tab', items: (g) => (g === 'stash' ? mine : B.items), again, begin: () => { box.querySelector('.stash-info').classList.remove('open'); },
      find: (el) => { const side = el.closest('#stash-box') ? 'stash' : 'bag', it = (side === 'stash' ? mine : B.items).find((x) => x.uid === el.dataset.uid); return it ? { it, side } : null; },
      tap: (el, d) => { if (!d) return; if (this.twice(d.it.uid)) { move(d.side, d.it.uid); return; } this.stashSel = { side: d.side, uid: d.it.uid }; again(); },
      drop: (d, g) => {
        const id = d.it.uid; this.stashSel = null; if (g.el) { const t = +g.el.dataset.tab; return d.side === 'stash' ? (t === tab ? '' : stashMove(D, id, { t })) : stashPut(D, P, id, { t }); }
        if (g.grid === 'stash') return d.side === 'stash' ? stashMove(D, id, { t: tab, x: g.x, y: g.y }) : stashPut(D, P, id, { t: tab, x: g.x, y: g.y }); if (d.side === 'stash') return stashTake(D, P, id, g); const why = bagMove(D, P, id, g.x, g.y); if (!why) saveProfile(P); return why;
      },
    });
  },
};
