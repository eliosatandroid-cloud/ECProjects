// v70: saving to Google Drive by itself (Settings > Saved game, "Save automatically"). Never during a battle: right after one, and in the village and the menus about
// once a minute if something has changed. Google hands out a pass for an hour at a time and only when somebody presses a button; when it has run out (or the save in
// Drive comes from another device, or a hero has gone missing here) nothing is written, and a small button says so.
import { heroSaves } from './profile.js';
import { makeSave } from './savefile.js';
import { cloudAuto, cloudNote, noteSig, cloudBlocked, hasPass, signIn, loadGoogle, cloudFind, cloudWrite } from './cloud.js';
import { $t } from './lang.js';

const EVERY = 60000;
/** Everything that is worth saving, as one short number: has anything changed? */
export function saveSig(profile) { const all = heroSaves(profile), s = JSON.stringify([all.heroes.map((h) => [h.id, h.data]), all.stash]); let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31 + c) | 0; } return { sig: `${s.length}.${a >>> 0}.${b >>> 0}`, n: all.heroes.length }; }

export class AutoSave {
  constructor(game) { this.game = game; this.id = (game.data.game.cloud || {}).google || ''; this.next = 0; this.busy = false; this.tried = 0; this.state = ''; this.el = document.getElementById('cloud-chip'); this.el.addEventListener('click', () => this.press()); setInterval(() => this.look(), 5000); document.addEventListener('visibilitychange', () => { if (document.hidden) this.look(true); }); }
  get on() { return !!this.id && cloudAuto() && !cloudBlocked(); }
  /** In a battle? Then it waits. */
  get fighting() { const g = this.game, w = g.world; return !!(w && !w.village && !w.over && g.state !== 'menu'); }
  soon() { this.next = 0; setTimeout(() => this.look(true), 900); }
  show(state, text) {
    this.state = state; const E = this.el, hide = !state || (this.fighting && state !== 'ok'); E.classList.toggle('hidden', hide); if (hide) return; E.className = `cloud-chip ${state}`; E.textContent = text; clearTimeout(this.hideT); if (state === 'ok') this.hideT = setTimeout(() => { if (this.state === 'ok') this.show(''); }, 2200);
  }
  tell(state) { this.show(state, state === 'sign' ? $t('☁ Tap to go on saving to Drive') : state === 'other' ? $t('☁ Another save is in your Drive: tap to choose') : state === 'fewer' ? $t('☁ A hero is missing here: tap to choose what to keep') : $t('☁ Not saved to Drive: tap to try again')); }
  async look(now) {
    if (!this.on || this.busy || this.fighting) { if (!this.on && this.state) this.show(''); else if (this.fighting && this.state) this.el.classList.add('hidden'); return; }
    if (this.state && this.state !== 'ok') this.el.classList.remove('hidden');
    if (this.state === 'other' || this.state === 'fewer') { const s = cloudNote(); if (s.at > this.askedAt) this.show(''); else return; }
    if (!now && Date.now() < this.next) return; this.next = Date.now() + EVERY;
    const N = cloudNote(), S = saveSig(this.game.profile); if (!S.n || S.sig === N.sig) { if (this.state === 'sign') this.show(''); return; }
    if (N.n > S.n) { this.askedAt = Date.now(); this.tell('fewer'); return; } // (never let an emptied device wipe a full save)
    if (!hasPass()) { loadGoogle().catch(() => {}); this.tell('sign'); return; }
    await this.save(S);
  }
  async save(S) {
    this.busy = true;
    try {
      const f = await cloudFind(), N = cloudNote(); if (f && f.made !== N.made) { this.askedAt = Date.now(); this.tell('other'); return; }
      const text = await makeSave(this.game.profile, this.game.data.game.version || '', ''); await cloudWrite(f, text, JSON.parse(text).made); noteSig(S.sig, S.n); this.show('ok', $t('☁ Saved to Drive'));
    } catch (e) { console.warn('automatic save:', e); this.tell(e.message === 'again' ? 'sign' : 'failed'); this.next = Date.now() + EVERY * 2; } finally { this.busy = false; }
  }
  /** The small button: signs in (Google wants a press for that) and saves, or opens the settings where one chooses. */
  async press() {
    if (this.busy) return; const g = this.game; if (this.state === 'ok') return;
    if (this.state === 'other' || this.state === 'fewer') { g.ui.openSaves(); return; }
    this.busy = true; this.show('wait', $t('☁ Connecting to Google…'));
    try { await signIn(this.id); } catch (e) { this.busy = false; if (e.message === 'closed' || e.message === 'popup') this.tell('sign'); else this.tell('failed'); return; }
    this.busy = false; await this.save(saveSig(g.profile));
  }
}
