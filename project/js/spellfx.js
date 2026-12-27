/* v62: how Storm Seal, Ring of Fire, Meteor, Arcane Infusion, Mana Shield, Hurl Weapon and Wild Swing look (Ice Lance: its trail is in js/mercfx.js).
 * Methods added to the Scene (js/render.js). Only for the eye: the rules are in js/spells.js. On a guest's screen the events also keep its hero right. */
import { hexToRgb, mat4 } from './gl/math.js';
import { updateWorld } from './gl/model.js';
import * as Sfx from './sfx.js';
import { iconSrc } from './icon.js';
import { $t } from './lang.js';

const TAU = Math.PI * 2, R = Math.random, WHITE = [1, 1, 1], SKY = [1, 0.94, 0.5], VIOLET = [0.72, 0.42, 1], PALE = [0.9, 0.8, 1], BLUE = [0.42, 0.66, 1], FIRE = [1, 0.5, 0.14], EMBER = [1, 0.82, 0.36], STONE = [0.6, 0.5, 0.4], GOLD = [1, 0.86, 0.5];
const EFFECTS = new Set(['seal', 'sealEnd', 'sealBolt', 'fireRing', 'meteor', 'meteorHit', 'infuse', 'infuseBurst', 'manaShield', 'shieldHit', 'hurl', 'hurlHop', 'hurlLand', 'hurlBack', 'hurlHome', 'wildSwing']);

export const spellFxMethods = {
  /** One of these events? Shows it and says so. */
  spellEvent(e, other) {
    if (!EFFECTS.has(e.k)) return false;
    const w = this.world, P = w.players.get(e.pid), h = P && P.hero, v = P && this.heroViewFor(P), guest = w.remote && h, k = Math.max(0.35, this.gfx.particles), vol = other ? 0.55 : 1, now = this.time;
    const x = e.x, z = e.z, col = hexToRgb(e.color || '#ffffff'), snd = (id, n) => Sfx.play(id, { x, z, vol: n * vol }), shake = (n) => { this.shake = Math.max(this.shake, other ? n * 0.4 : n); }, S = this.spellViews(), fk = e.off ? `${e.pid}|s` : e.pid, hk = e.off ? 'flungOff' : 'flung'; // (v78: a weapon and a shield can both be out)
    const ring = (r0, r1, c, dur, a = 0.9, t = 0, solid = false) => this.rings.push({ x, z, r0, r1, color: c, t: -t, dur, a, solid }), flash = (r, c, t, n) => { if (this.lights.on) this.lights.flash(x, z, r, c, t, n); }, decal = (kind, r) => { if (this.fx.on) this.fx.event({ k: kind, x, z, r, color: e.color }); };
    const forget = () => { if (this.myBuffs && !other) for (const [n, b] of this.myBuffs) if (b.color === e.color) this.myBuffs.delete(n); }; // (it ended early: out of the line of buffs)
    switch (e.k) {
      case 'seal': {
        if (guest) h.seal = { until: w.t + e.dur }; S.seals.set(e.pid, { x, z, r: e.r, from: now, until: now + e.dur, acc: 0 }); this.breathe(x, z, e.r * 0.8, SKY, 0.7, 0.9, WHITE); this.whirl(x, z, 1.2, SKY, 0.8, 1); ring(0.3, e.r, SKY, 0.55, 1, 0, true);
        for (let i = 0; i < 26 * k; i++) { const a = R() * TAU, u = 1.1 + R() * 0.8; this.emit(x + Math.cos(a) * u, 0.1, z + Math.sin(a) * u, -Math.sin(a) * 3, 1 + R() * 2, Math.cos(a) * 3, 0.4 + R() * 0.3, 0.1, i % 3 ? SKY : WHITE, 0); }
        flash(7, SKY, 0.5, 1.2); snd('thunder', 0.4); snd('zap', 0.5); shake(0.12); break;
      }
      case 'sealEnd': { if (guest) h.seal = null; S.seals.delete(e.pid); this.burst(x, 0.2, z, SKY, Math.round(12 * k), 2.6, 0.5, 0.11); ring(1.7, 0.3, SKY, 0.35, 0.7); snd('fizzle', 0.25); break; }
      case 'sealBolt': this.skyBolt(e, vol, 0.07); break;
      case 'fireRing': {
        if (guest) h.ring = e.on ? {} : null;
        if (e.on) { S.fires.set(e.pid, { r: e.r, from: now, acc: 0, noise: 0 }); this.breathe(x, z, e.r * 1.05, FIRE, 0.7, 1, EMBER); ring(0.4, e.r, FIRE, 0.4, 1, 0, true); snd('fire', 0.9); flash(e.r + 2.5, FIRE, 0.5, 1.3); shake(0.08); break; }
        S.fires.delete(e.pid); if (!e.burst) { ring(e.r, e.r * 0.5, FIRE, 0.35, 0.5); for (let i = 0; i < 10 * k; i++) { const a = R() * TAU; this.puff(x + Math.cos(a) * e.r, 0.2, z + Math.sin(a) * e.r, { vy: 0.8, r0: 0.08, r1: 0.24, dur: 0.7, c0: [0.5, 0.45, 0.42], c1: [0.3, 0.28, 0.28], from: 0.15 }); } snd('fizzle', 0.4); break; }
        this.breathe(x, z, e.r * 1.2, FIRE, 0.6, 1, EMBER); ring(0.5, e.r * 1.1, EMBER, 0.35, 1, 0, true); ring(0.3, e.r, FIRE, 0.45, 0.9, 0.06, true); for (let i = 0; i < 46 * k; i++) { const a = R() * TAU, sp = 4 + R() * 5; this.emit(x + Math.cos(a) * 0.6, 0.3 + R() * 0.7, z + Math.sin(a) * 0.6, Math.cos(a) * sp, 1 + R() * 2.4, Math.sin(a) * sp, 0.45 + R() * 0.25, 0.18, i % 3 ? FIRE : EMBER, 0); }
        decal('boom', e.r); flash(e.r + 3, FIRE, 0.4, 1.6); snd('explosion', 0.7); shake(0.25); break;
      }
      case 'meteor': { // its shadow, and the rock on its way
        S.rocks.push({ x, z, r: e.r, t: 0, dur: e.dur, size: e.small ? 0.62 : 1, model: this.lib.build('proj_meteor'), ax: Math.SQRT1_2, az: Math.SQRT1_2, acc: 0, turn: R() * TAU }); if (!e.small) snd('fire', 0.5); break;
      }
      case 'meteorHit': {
        const big = e.small ? 0.62 : 1; this.breathe(x, z, e.r * 1.25, FIRE, 0.75, 1, [1, 0.9, 0.75]); ring(0.4, e.r * 1.15, EMBER, 0.4, 1, 0, true); ring(0.3, e.r * 1.4, FIRE, 0.55, 0.8, 0.07);
        this.burst(x, 0.4, z, FIRE, Math.round(40 * k * big), 8 * big, 0.6, 0.24); this.burst(x, 0.5, z, EMBER, Math.round(22 * k * big), 6, 0.5, 0.18); this.burst(x, 0.3, z, [0.34, 0.26, 0.22], Math.round(26 * k * big), 7 * big, 0.8, 0.24);
        this.cloud(x, 0.3, z, Math.round(9 * big), 0.8, { speed: 3.6, r0: 0.16, r1: 0.55 * big, dur: 1, c0: [0.98, 0.72, 0.42], c1: [0.32, 0.27, 0.26], from: 0.25 }); decal('boom', e.r); decal('slam', e.r); flash(e.r + 5, FIRE, 0.6, 1.8 * big); snd('explosion', 1 * big); snd('thunder', 0.6 * big); shake(0.5 * big); break;
      }
      case 'infuse': {
        if (guest) h.infuse = { until: w.t + e.dur, as: 0, crit: 0, share: 0 }; if (v) v.infuse = { from: now + 0.25, until: now + e.dur }; this.whirl(x, z, 1, VIOLET, 0.9, 1.1, { pid: e.pid }); ring(1.8, 0.3, VIOLET, 0.35);
        for (let i = 0; i < 30 * k; i++) { const a = R() * TAU, u = 1 + R() * 0.8; this.emit(x + Math.cos(a) * u, 0.3 + R() * 1.8, z + Math.sin(a) * u, -Math.cos(a) * 2.4, 0.6, -Math.sin(a) * 2.4, 0.4, 0.13, i % 3 ? VIOLET : PALE, 0); } flash(5, VIOLET, 0.5, 1); snd('summon', 0.4); break;
      }
      case 'infuseBurst': { ring(0.2, e.r, VIOLET, 0.28, 0.9, 0, true); this.burst(x, 0.9, z, VIOLET, Math.round(12 * k), 4.5, 0.35, 0.15, -1); this.gust('breath', x, z, { r1: e.r * 1.1, dur: 0.35, y: 0.5, color: PALE, a: 0.7 }); snd('hit_magic', 0.4); break; }
      case 'manaShield': {
        if (e.on) {
          if (guest) { const sk = this.data.skills.mana_shield; h.ms = { until: w.t + e.dur, cost: w.skillMod(P, sk, 'cost') }; } if (v) v.manaShield = { from: now, until: now + e.dur, hit: 0 }; this.whirl(x, z, 1.1, BLUE, 0.8, 1, { pid: e.pid }); ring(1.9, 0.7, BLUE, 0.35, 1);
          for (let i = 0; i < 24 * k; i++) { const a = R() * TAU; this.emit(x + Math.cos(a) * 1.05, 0.1 + R() * 1.7, z + Math.sin(a) * 1.05, -Math.sin(a) * 2, 0.8, Math.cos(a) * 2, 0.45, 0.11, i % 3 ? BLUE : WHITE, 0); } flash(5, BLUE, 0.5, 1); snd('cast', 0.6); break;
        }
        if (guest) h.ms = null; if (v) v.manaShield = null; forget(); const hard = e.why === 'broke' || e.r > 0;
        if (e.r > 0) { this.breathe(x, z, e.r, BLUE, 0.6, 1, PALE); ring(0.4, e.r, VIOLET, 0.4, 1, 0, true); flash(e.r + 2, BLUE, 0.4, 1.4); snd('explosion', 0.4); shake(0.18); } for (let i = 0; i < (hard ? 34 : 14) * k; i++) { const a = R() * TAU, sp = hard ? 2 + R() * 4 : 0.6; this.emit(x + Math.cos(a) * 0.95, 0.2 + R() * 1.5, z + Math.sin(a) * 0.95, Math.cos(a) * sp, 0.5 + R() * 1.6, Math.sin(a) * sp, 0.4 + R() * 0.2, 0.13, i % 3 ? BLUE : WHITE, hard ? -5 : 0); }
        if (e.why === 'broke') { snd('clang', 0.6); snd('ice', 0.4); if (!other) this.floaters.push({ x, y: 2.7, z, text: $t('The shield breaks'), color: '#9fc0ff', age: 0, life: 1.2, size: 14, dx: 0 }); } else snd('fizzle', 0.25); break;
      }
      case 'shieldHit': { const M = v && v.manaShield; if (M) M.hit = 1; if (this.gfx.damageNumbers && e.d > 0) this.floaters.push({ x, y: 2.2, z, text: String(e.d), color: '#8fb6ff', age: 0, life: 0.8, size: 14, dx: (R() - 0.5) * 24 }); for (let i = 0; i < 5 * k; i++) { const a = R() * TAU; this.emit(x + Math.cos(a) * 0.9, 0.5 + R(), z + Math.sin(a) * 0.9, Math.cos(a) * 2, 1, Math.sin(a) * 2, 0.25, 0.1, BLUE, -3); } if (!(this.shieldNoise > now)) { this.shieldNoise = now + 0.14; snd('hit_ice', 0.3); } break; }
      case 'hurl': {
        if (guest) { h[hk] = { mode: 'fly', pace: e.pace }; w.armed(P, false, e.slot); h.drawnUntil = 0; } if (v) this.dressHands(P, v); const it = this.data.items[e.item], m = it ? this.lib.build(it.model) : null;
        S.flung.set(fk, { pid: e.pid, shield: !!e.off, model: m, tall: m ? Math.max(0.5, Math.min(2.2, m.height || 1)) : 1, x, z, face: e.face, left: e.d, speed: e.speed, mode: 'fly', t: 0, spin: 0, col, other }); this.lines.push({ x, z, face: e.face, len: e.d, w: 0.8, color: col, t: 0, dur: 0.35 });
        const c = Math.cos(e.face), s = Math.sin(e.face); this.gust('breath', x + c, z + s, { r1: 1.8, dur: 0.35, y: 0.9, color: WHITE, a: 0.9 }); snd('dash', 0.8); shake(0.08); break;
      }
      case 'hurlHop': { const F = S.flung.get(fk); if (F) Object.assign(F, { x, z, face: e.face, left: e.d }); ring(0.2, 1.1, WHITE, 0.22); this.burst(x, 1, z, col, Math.round(12 * k), 4, 0.3, 0.14); snd('clang', 0.6); break; }
      case 'hurlLand': {
        if (guest && h[hk]) h[hk].mode = 'down'; const F = S.flung.get(fk); if (F) Object.assign(F, { mode: 'down', x, z, t: 0, call: !!e.call }); ring(0.3, e.r, GOLD, 0.35, 1, 0, true); ring(0.3, e.r * 1.15, STONE, 0.5, 0.8, 0.06); this.breathe(x, z, e.r, [0.86, 0.72, 0.5], 0.6, 0.9, WHITE);
        this.burst(x, 0.2, z, STONE, Math.round(26 * k), 6, 0.6, 0.2); this.cloud(x, 0.12, z, 5, 0.5, { speed: 3, r0: 0.1, r1: 0.3, dur: 0.8, c0: [0.95, 0.9, 0.8], c1: [0.66, 0.58, 0.48], from: 0.22 }); decal('slam', e.r); snd('thud', 1); snd('thunder', 0.4); snd('clang', 0.35); shake(0.28); break;
      }
      case 'hurlBack': { if (guest && h[hk]) h[hk].mode = 'back'; const F = S.flung.get(fk); if (F) Object.assign(F, { mode: 'back', speed: e.speed, t: 0 }); this.recallPose(P); this.burst(x, 0.4, z, VIOLET, Math.round(16 * k), 3.4, 0.5, 0.15); snd('summon', 0.5); snd('dash', 0.5); break; }
      case 'hurlHome': {
        if (guest) { h[hk] = null; w.armed(P, true, e.slot); } S.flung.delete(fk); if (v) { this.dressHands(P, v); if (v.act && v.act.recall) v.act = null; } if (e.lost) break; const c = e.called ? VIOLET : GOLD;
        ring(0.2, 1.3, c, 0.28); this.burst(x, 1.1, z, c, Math.round(12 * k), 3, 0.35, 0.13); snd('clang', e.called ? 0.45 : 0.3); if (e.called) { snd('thud', 0.4); shake(0.1); } break;
      }
      case 'wildSwing': {
        const L = String(e.els).split(','), dc = (this.data.game || {}).damageColors || {}, c = Math.cos(e.face), s = Math.sin(e.face), d = e.r * 0.62, px = x + c * d, pz = z + s * d; this.heavyLands({ ...e, heavy: 'chop', range: e.r * 0.86, sound: 'thud' }, other); if (v) v.wild = 0;
        L.forEach((t, i) => { const q = hexToRgb(dc[t] || '#ffffff'); this.waves.push({ x, z, face: e.face, r: e.r + 0.3, arc: (e.arc * Math.PI) / 180, dur: 0.36 + i * 0.08, t: 0, seed: Math.floor(R() * 40), color: q }); this.rings.push({ x: px, z: pz, r0: 0.2, r1: 1.5 + i * 0.4, color: q, t: -i * 0.05, dur: 0.4, a: 1, solid: !i }); this.burst(px, 0.4, pz, q, Math.round((e.lucky ? 34 : 20) * k), e.lucky ? 7 : 5, 0.5, 0.18, -2); this.element(t, px, pz, k); if (this.lights.on) this.lights.flash(px, pz, 5, q, 0.4, 1.2); });
        shake(e.lucky ? 0.3 : 0.2); break;
      }
      default:
    }
    return true;
  },
  /** What the elements of a Wild Swing leave in the air for a moment. */
  element(t, x, z, k) {
    const f = this.fx, S = { fire: 'fire', cold: 'ice', lightning: 'zap', arcane: 'hit_magic', poison: 'splat', seismic: 'thunder' }; Sfx.play(S[t] || 'hit', { x, z, vol: 0.45 });
    if (t === 'lightning') for (let i = 0; i < 3; i++) { const a = R() * TAU, b = 1 + R() * 0.8; this.zaps.push({ segs: [[x, 0.2, z, x + Math.cos(a) * b * 0.5, 0.7, z + Math.sin(a) * b * 0.4], [x + Math.cos(a) * b * 0.5, 0.7, z + Math.sin(a) * b * 0.4, x + Math.cos(a) * b, 0.15, z + Math.sin(a) * b]], color: SKY, t: -i * 0.04, dur: 0.22 }); }
    else if (t === 'cold') { if (f.on && f.cfg.frost) f.shards(x, z, 0.9, 7, f.cfg.frost.height * 0.8, 0.4); } else if (t === 'seismic') { if (f.on) f.event({ k: 'slam', x, z, r: 1.6 }); }
    else if (t === 'fire') { if (f.on && f.cfg.fire) f.embers(x, z, 0.9, Math.round(16 * k), f.cfg.fire.rise); } else if (t === 'poison') { if (f.on && f.cfg.poison) for (let i = 0; i < 9 * k; i++) f.bubble(x + (R() - 0.5) * 1.8, z + (R() - 0.5) * 1.8, 0.3); } else this.gust('whirl', x, z, { r0: 0.3, r1: 1.4, dur: 0.6, bowl: 1, inner: 0.4, color: VIOLET, a: 0.8, speed: 2.4 });
  },

  /** A bolt out of the sky onto a spot (the BattleWitch's Thunderstorm and the Storm Seal). */
  skyBolt(e, vol, shake) {
    if (!this.inView(e.x, e.z, 300)) return; const k = Math.max(0.35, this.gfx.particles), at = { x: e.x, z: e.z };
    const bolt = (j, col, w, t) => { let x = e.x + (R() - 0.5) * 1.6, z = e.z + (R() - 0.5) * 1.2, y = 9; const segs = []; for (let i = 1; i <= 9; i++) { const f = i / 9, nx = e.x + (x - e.x) * (1 - f) * 0.9 + (i < 9 ? (R() - 0.5) * j : 0), nz = e.z + (z - e.z) * (1 - f) * 0.9 + (i < 9 ? (R() - 0.5) * j : 0), ny = 9 * (1 - f) + 0.1; segs.push([x, y, z, nx, ny, nz]); x = nx; y = ny; z = nz; } this.zaps.push({ segs, color: col, t: -t, dur: 0.3, w }); };
    bolt(0.7, [1, 0.96, 0.7], 0.7, 0); bolt(1, [1, 0.8, 0.2], 0.55, 0.03); this.burst(e.x, 0.3, e.z, SKY, Math.round(14 * k), 5, 0.35, 0.13, -4); this.rings.push({ x: e.x, z: e.z, r0: 0.2, r1: 1.3, color: SKY, t: 0, dur: 0.28, a: 0.9 }); this.gust('breath', e.x, e.z, { r1: 1.5, dur: 0.4, color: [1, 1, 0.85], a: 0.8 });
    if (this.lights.on) this.lights.flash(e.x, e.z, 6, SKY, 0.3, 1.2); Sfx.play('thunder', { ...at, vol: 0.38 * vol }); this.shake = Math.max(this.shake, shake * vol);
  },

  /** v64: where the thrown weapon is: its skill's picture on the same oval as the north sign; once the weapon itself is well in view, the picture floats over it. */
  flungPointer(ctx) { const w = this.world, h = w.hero, S = this.spellV; if (!h || h.dead || !S || S.w !== w) return; for (const F of S.flung.values()) if (F.pid === w.me) this.pointTo(ctx, F, h); },
  pointTo(ctx, F, h) {
    const r = this.r, sk = Object.values(this.data.skills).find((q) => q.type === 'hurl' && (q.what === 'shield') === !!F.shield), src = iconSrc(sk.icon), pk = F.shield ? 'flungPic2' : 'flungPic'; let im = this[pk]; if (!im || im.of !== src) { im = this[pk] = new Image(); im.of = src; im.src = src; }
    const [hx, hy] = this.prj(h.x, 0, h.z), [wx, wy] = this.prj(F.x, F.tall, F.z), rx = r.cssW / 2 - 90, ry = r.cssH / 2 - 95, dx = (wx - r.cssW / 2) / rx, dy = (wy - r.cssH / 2) / ry, near = Math.hypot(dx, dy) < 0.86;
    let a = Math.atan2(wy - hy, wx - hx), x = r.cssW / 2 + Math.cos(a) * rx, y = r.cssH / 2 + Math.sin(a) * ry; if (near) { a = Math.PI / 2; x = wx; y = wy - 30 + Math.sin(this.time * 4) * 3; }
    ctx.save(); ctx.globalAlpha = near ? 0.85 : 0.95; ctx.translate(x, y); ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(15, -6); ctx.lineTo(15, 6); ctx.closePath(); ctx.fillStyle = '#ffd98a'; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fillStyle = 'rgba(12,14,22,0.8)'; ctx.fill(); ctx.save(); ctx.clip(); try { if (im.complete && im.naturalWidth !== 0) ctx.drawImage(im, -15, -15, 30, 30); } catch (err) { /* (the ring alone) */ } ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffd98a'; ctx.stroke(); ctx.restore();
  },

  /** What stands, burns, falls and lies about: made anew with every world. */
  spellViews() { const w = this.world; if (!this.spellV || this.spellV.w !== w) this.spellV = { w, seals: new Map(), fires: new Map(), flung: new Map(), rocks: [] }; return this.spellV; },
  /** The weapons in a hero's hands: where each begins, which way it points and how long it is. */
  heldWeapons(v) {
    const L = []; for (const k of ['mainHand', 'offHand']) { const s = v.model.sockets && v.model.sockets[k], q = s && s.children.find((c) => c.isHeld && c.world); if (!q || (k === 'offHand' && !(v.eqInfo && v.eqInfo.dual))) continue; if (q.long === undefined) { let top = 0.6; const walk = (n, y, d) => { for (const c of n.children) { const t = y + (c.pos ? c.pos[1] : 0); if (c.mesh) top = Math.max(top, t + (c.scl ? c.scl[1] : 1) * (c.mesh.geo && c.mesh.geo.max ? c.mesh.geo.max[1] : 0.1)); if (d < 3) walk(c, t, d + 1); } }; walk(q, 0, 0); q.long = Math.min(2, top); } L.push(q); }
    return L;
  },

  /** Every frame. */
  updateSpellFx(dt) {
    const S = this.spellViews(), w = this.world, k = Math.max(0.35, this.gfx.particles), now = this.time;
    for (const [pid, q] of S.seals) {
      if (now > q.until + 0.5) { S.seals.delete(pid); continue; } const c = this.fx.circles; if (c) { c.push([q.x, q.z, 1.9 * Math.min(1, (now - q.from) * 4), SKY]); c.push([q.x, q.z, q.r * Math.min(1, (now - q.from) * 3), SKY, 0.3]); }
      q.acc += dt * 34 * k; while (q.acc > 1) { q.acc--; const a = R() * TAU, u = R() < 0.4 ? q.r * (0.96 + R() * 0.05) : 1.8 * Math.sqrt(R()); this.emit(q.x + Math.cos(a) * u, 0.1, q.z + Math.sin(a) * u, 0, 1 + R() * 1.6, 0, 0.35 + R() * 0.25, 0.09, R() < 0.3 ? WHITE : SKY, 0); }
      if (R() < dt * 5) { const a = R() * TAU, b = a + 0.5 + R() * 0.6, u = 1.75; this.zaps.push({ segs: [[q.x + Math.cos(a) * u, 0.15, q.z + Math.sin(a) * u, q.x + Math.cos((a + b) / 2) * 1.5, 0.5, q.z + Math.sin((a + b) / 2) * 1.5], [q.x + Math.cos((a + b) / 2) * 1.5, 0.5, q.z + Math.sin((a + b) / 2) * 1.5, q.x + Math.cos(b) * u, 0.15, q.z + Math.sin(b) * u]], color: SKY, t: 0, dur: 0.14, w: 0.5 }); }
    }
    for (const [pid, q] of S.fires) { // a wall of low flames that runs round with the hero
      const P = w.players.get(pid), h = P && P.hero; if (!h || h.dead) { S.fires.delete(pid); continue; } const up = Math.min(1, (now - q.from) * 4), r = q.r * up;
      q.acc += dt * (60 + 52 * q.r) * k; while (q.acc > 1) { q.acc--; const a = R() * TAU, u = r * (0.9 + R() * 0.12), c = Math.cos(a), s = Math.sin(a), hot = R(); this.emit(h.x + c * u, 0.1 + R() * 0.2, h.z + s * u, -s * 1.6, 1.5 + R() * 2.3, c * 1.6, 0.28 + R() * 0.24, 0.13 + R() * 0.12, hot < 0.5 ? FIRE : hot < 0.8 ? [1, 0.3, 0.07] : EMBER, 0); }
      for (q.puffs = (q.puffs || 0) + dt * (16 + 13 * q.r) * k; q.puffs > 1; q.puffs--) { const a = R() * TAU, c = Math.cos(a), s = Math.sin(a); this.puff(h.x + c * r * 0.97, 0.16, h.z + s * r * 0.97, { vx: -s * 1.4, vz: c * 1.4, vy: 1.7 + R(), r0: 0.17, r1: 0.3, dur: 0.38 + R() * 0.14, c0: [1, 0.78, 0.3], c1: [0.95, 0.3, 0.1], hot0: 0.8, from: 0.15 }); }
      if (R() < dt * 22 * k) { const a = R() * TAU, u = r * Math.sqrt(R()) * 0.85; this.emit(h.x + Math.cos(a) * u, 0.1, h.z + Math.sin(a) * u, 0, 0.8 + R(), 0, 0.5, 0.08, EMBER, 0); }
      if ((q.noise -= dt) < 0) { q.noise = 0.5; Sfx.play('fire', { x: h.x, z: h.z, vol: pid === w.me ? 0.22 : 0.12 }); if (this.lights.on) this.lights.flash(h.x, h.z, q.r + 2.5, FIRE, 0.7, 0.9); }
    }
    for (const q of S.rocks) {
      q.t += dt; const f = q.t / q.dur; if (f > 1) continue; const [x, y, z] = this.rockAt(q, f); q.acc += dt * 120 * k * q.size; while (q.acc > 1) { q.acc--; const o = 0.5 * q.size; this.emit(x + (R() - 0.5) * o, y + (R() - 0.5) * o, z + (R() - 0.5) * o, q.ax * 2 + (R() - 0.5), 3 + R() * 3, q.az * 2 + (R() - 0.5), 0.35 + R() * 0.3, (0.2 + R() * 0.2) * q.size, R() < 0.6 ? FIRE : EMBER, 0); }
      if (R() < dt * 34 * k) this.puff(x + q.ax * 0.4, y + 0.3, z + q.az * 0.4, { vx: q.ax, vz: q.az, vy: 1.5, r0: 0.22 * q.size, r1: 0.5 * q.size, dur: 0.6, c0: [1, 0.66, 0.26], c1: [0.36, 0.28, 0.26], hot0: 0.7, from: 0.2 });
    }
    if (S.rocks.length) S.rocks = S.rocks.filter((q) => q.t < q.dur + 0.05);
    for (const v of this.heroViews.values()) {
      const I = v.infuse; if (v.manaShield) v.manaShield.hit = Math.max(0, v.manaShield.hit - dt * 4); const A = v.act && v.act.anim.id === 'wild_swing' && v.act.t < 0.5; if (!A && !(I && I.until > now && now > I.from)) { if (I && I.until <= now) v.infuse = null; continue; }
      const L = this.heldWeapons(v), dc = (this.data.game || {}).damageColors || {}; for (const q of L) for (let n = dt * (A ? 90 : 34) * k + R(); n > 1; n--) { const W = q.world, u = q.long * (0.25 + 0.8 * R()), x = W[12] + W[4] * u, z = W[14] + W[6] * u, y = W[13] + W[5] * u - this.gy(x, z), c = A ? hexToRgb(dc[['fire', 'cold', 'lightning', 'arcane', 'poison', 'seismic'][Math.floor(R() * 6)]] || '#ffffff') : R() < 0.7 ? VIOLET : PALE; this.emit(x + (R() - 0.5) * 0.12, y, z + (R() - 0.5) * 0.12, (R() - 0.5) * 0.5, 0.5 + R() * 0.6, (R() - 0.5) * 0.5, 0.28 + R() * 0.25, A ? 0.14 : 0.1, c, 0); }
    }
    for (const [key, F] of S.flung) {
      const P = w.players.get(F.pid), h = P && P.hero; if (!h) { S.flung.delete(key); continue; } F.t += dt; const fly = F.mode !== 'down';
      if (F.mode === 'fly') { const s = Math.min(F.left, F.speed * dt); F.x += Math.cos(F.face) * s; F.z += Math.sin(F.face) * s; F.left -= s; } else if (F.mode === 'back') { const dx = h.x - F.x, dz = h.z - F.z, d = Math.hypot(dx, dz), s = Math.min(d, F.speed * dt); F.face = Math.atan2(dz, dx); if (d > 0.3) { F.x += (dx / d) * s; F.z += (dz / d) * s; } }
      if (fly) { F.spin += dt * 17; const c = F.mode === 'back' ? VIOLET : F.col; for (let i = 0; i < 3 * k + R(); i++) this.emit(F.x + (R() - 0.5) * 0.9, 0.7 + R() * 0.9, F.z + (R() - 0.5) * 0.9, -Math.cos(F.face) * 3, 0.2, -Math.sin(F.face) * 3, 0.25 + R() * 0.15, 0.13, R() < 0.35 ? WHITE : c, 0); if (F.noise === undefined || (F.noise -= dt) < 0) { F.noise = 0.18; Sfx.play('swing', { x: F.x, z: F.z, vol: F.other ? 0.2 : 0.4 }); } }
      else if (R() < dt * 12 * k) { const a = R() * TAU, u = 0.25 + R() * 0.3; this.emit(F.x + Math.cos(a) * u, 0.2 + R() * F.tall, F.z + Math.sin(a) * u, 0, 0.9, 0, 0.7, 0.1, F.call ? VIOLET : GOLD, 0); }
    }
  },
  /** Where the rock is on its way down (f: 0..1). */
  rockAt(q, f) { const u = 1 - f * f * 0.55 - f * 0.45; return [q.x + q.ax * 7 * u, 0.4 + 15 * u, q.z + q.az * 7 * u]; },

  /** Rocks on their way and weapons that are out, for the list of everything that is drawn. */
  spellActors(actors) {
    const S = this.spellViews(), m = this._sm || (this._sm = mat4.create());
    for (const q of S.rocks) { const f = q.t / q.dur; if (f > 1 || f < 0) continue; const [x, y, z] = this.rockAt(q, f); mat4.compose(m, x, y + this.gy(q.x, q.z), z, q.turn + q.t * 5, q.t * 3, 0, q.size, q.size, q.size); updateWorld(q.model.root, m); actors.push({ root: q.model.root, flash: [0.25, 0.08, 0], glow: 0.15 }); }
    for (const F of S.flung.values()) {
      if (!F.model || !this.inView(F.x, F.z, 160)) continue; const y = this.gy(F.x, F.z), root = F.model.root;
      if (F.shield) { root.pos[1] = 0; if (F.mode === 'down') { const wob = Math.sin(F.t * 30) * 0.16 * Math.max(0, 1 - F.t / 0.6); mat4.compose(m, F.x, y + 0.34, F.z, 0, -F.face, 0.42 + wob, 1.15, 1.15, 1.15); } else mat4.compose(m, F.x, y + 1.05, F.z, 0.12, F.spin * 1.3, Math.PI / 2, 1.3, 1.3, 1.3); } // v78: flat and spinning; then it stands in the ground, leaning
      else if (F.mode === 'down') { root.pos[1] = 0; const wob = Math.sin(F.t * 38) * 0.12 * Math.max(0, 1 - F.t / 0.5); mat4.compose(m, F.x - Math.cos(F.face) * 0.3, y + F.tall * 0.86, F.z - Math.sin(F.face) * 0.3, 0, -F.face, Math.PI + 0.3 + wob, 1, 1, 1); } // it sticks in the ground, head first, and still trembles
      else { root.pos[1] = -F.tall * 0.45; mat4.compose(m, F.x, y + 1.1, F.z, 0, -F.face, -F.spin, 1, 1, 1); }
      updateWorld(root, m); this.modelSmoke(F.model, this.dt || 0); const g = F.mode === 'down' ? 0.07 + 0.07 * Math.sin(this.time * 4) : 0.14; actors.push({ root, flash: F.mode === 'back' || F.call ? [g * 0.8, g * 0.5, g * 1.2] : [g, g * 0.85, g * 0.5], glow: 0 });
    }
  },
  /** The see-through things: the shields of mana, the light round an infused weapon, the rocks' shadows, and the ring round a weapon that waits. */
  drawSpellFx(m) {
    const S = this.spellViews(), r = this.r, now = this.time, w = this.world; let veil = 0;
    for (const v of this.heroViews.values()) {
      const M = v.manaShield; if (!M || v.x === undefined) continue; const up = Math.min(1, (now - M.from) * 5), left = M.until - now, out = left < 1.5 ? 0.55 + 0.45 * Math.sin(now * 16) : 1, g = 0.86 + 0.14 * up + M.hit * 0.05, B = 0.95 * g * (v.grow || 1);
      mat4.compose(m, v.x, this.gy(v.x, v.z) + 0.05, v.z, 0, Math.atan2(-Math.cos(r.yaw), Math.sin(r.yaw)), 0, B, 1.95 * g * (v.grow || 1), B); r.drawVeil(m, { kind: 0, half: Math.PI, t: now, color: [0.26 + M.hit * 0.3, 0.52 + M.hit * 0.25, 1], a: up * out * (0.6 + M.hit * 0.3), glow: 0.12 + M.hit * 0.25, x: [0, M.hit * 0.4] }); veil++;
    }
    if (veil) r.useMain();
    for (const q of S.rocks) { const f = Math.min(1, Math.max(0, q.t / q.dur)); mat4.compose(m, q.x, 0.13, q.z, 0, 0, 0, q.r, 1, q.r); r.draw(this.thinRing, m, FIRE, { glow: 1, alpha: 0.35 + 0.5 * f, solidBlend: true }); mat4.compose(m, q.x, 0.12, q.z, 0, 0, 0, q.r * f, 1, q.r * f); r.draw(this.disc, m, [1, 0.35, 0.08], { glow: 1, alpha: 0.12 + 0.24 * f }); }
    for (const q of S.seals.values()) { const a = Math.min(1, (now - q.from) * 3); mat4.compose(m, q.x, 0.11, q.z, 0, 0, 0, q.r * a, 1, q.r * a); r.draw(this.thinRing, m, SKY, { glow: 1, alpha: 0.4 + 0.15 * Math.sin(now * 7), solidBlend: true }); if (!this.fx.on) { /* (a six-pointed star of plain bars instead of the fx layer's circle) */ for (const u of [1.9, 1.62]) { mat4.compose(m, q.x, 0.12, q.z, 0, 0, 0, u * a, 1, u * a); r.draw(this.thinRing, m, SKY, { glow: 1, alpha: 0.85, solidBlend: true }); } for (let i = 0; i < 6; i++) { const b = i * TAU / 6 + now * 0.5; mat4.compose(m, q.x + Math.cos(b) * 0.8 * a, 0.12, q.z + Math.sin(b) * 0.8 * a, 0, Math.PI / 2 - b, 0, 2.8 * a, 0.01, 0.07); r.draw(this.cube, m, SKY, { glow: 1, alpha: 0.75, solidBlend: true }); } } }
    for (const [pid, q] of S.fires) { const h = this.heroOf(pid); if (!h) continue; const s = q.r * Math.min(1, (now - q.from) * 4); mat4.compose(m, h.x, 0.1, h.z, 0, 0, 0, s, 1, s); r.draw(this.thinRing, m, FIRE, { glow: 1, alpha: 0.7, solidBlend: true }); r.draw(this.disc, m, [1, 0.3, 0.05], { glow: 1, alpha: 0.09 }); }
    for (const v of this.heroViews.values()) { // the light round an infused weapon
      const I = v.infuse; if (!I || now < I.from || now > I.until) continue; const a = Math.min(1, (now - I.from) * 3) * (I.until - now < 2 ? 0.6 + 0.4 * Math.sin(now * 14) : 1);
      for (const q of this.heldWeapons(v)) { const W = q.world, L = q.long, c = [W[12] + W[4] * L * 0.55, W[13] + W[5] * L * 0.55, W[14] + W[6] * L * 0.55]; for (const [s, al] of [[0.11, 0.55], [0.2, 0.26]]) { const T = this._iw || (this._iw = mat4.create()); for (let i = 0; i < 3; i++) { T[i] = W[i] * s; T[4 + i] = W[4 + i] * L * 0.62; T[8 + i] = W[8 + i] * s; T[12 + i] = c[i]; } T[3] = T[7] = T[11] = 0; T[15] = 1; r.lift(false); r.draw(this.octa, T, [0.66, 0.36, 1], { glow: 1, alpha: al * a, solidBlend: true }); r.lift(true); } }
    }
    for (const F of S.flung.values()) {
      const pid = F.pid; if (F.mode !== 'down') continue; const c = F.call ? VIOLET : GOLD, p = 0.5 + 0.5 * Math.sin(now * 4); mat4.compose(m, F.x, 0.12, F.z, 0, 0, 0, 0.8 + 0.12 * p, 1, 0.8 + 0.12 * p); r.draw(this.thinRing, m, c, { glow: 1, alpha: 0.55 + 0.35 * p, solidBlend: true });
      const h = this.heroOf(pid); if (pid !== w.me || !h || h.dead) continue; const dx = F.x - h.x, dz = F.z - h.z; if (Math.hypot(dx, dz) < 3) continue; const a = Math.atan2(dz, dx); mat4.compose(m, h.x + Math.cos(a) * 1.5, 0.2, h.z + Math.sin(a) * 1.5, 0, -a, 0, 0.8, 1, 0.8); r.draw(this.arrowGeo, m, c, { glow: 0.7, alpha: 0.5 + 0.3 * p }); // (this way to the weapon)
    }
  },
};
