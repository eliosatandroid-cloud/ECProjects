// Co-op sessions. The host's device runs the game; every other device sends its inputs and orders (build, upgrade, ...)
// and gets the game back in two streams (v26): what happened and what changed, on the sure lane, and where everything is,
// 20 times a second in small packets on the fast lane, which it plays back smoothly (its own hero moves at once).
import { NET_VERSION, RoomHost, joinRoom, directInvite, directReply } from './net.js';
import { KIND, Changes, packRows, packMain, unpack, addSample, sampleAt } from './netpack.js';
import { $t, $x, say, toEnglish } from './lang.js';
import { minDifficulty, weaponNeed } from './profile.js';
import { useStones } from './mapstones.js';

const r2 = (v) => Math.round(v * 100) / 100;
const r1 = (v) => Math.round(v * 10) / 10;

/** What other devices need of a profile to work out this player's hero and tower bonuses. */
export function publicProfile(P) { return { noStep: !!P.noStep, hero: { ...(P.hero || {}) }, towers: { ...(P.towers || {}) }, attackForm: { ...(P.attackForm || {}) }, skillOrder: { ...(P.skillOrder || {}) }, levelUpPicks: { ...(P.levelUpPicks || {}) }, aura: P.aura || null, aura2: P.aura2 || null, auraOn: P.auraOn, inventory: P.inventory ? { equip: { ...P.inventory.equip }, bag: P.inventory.bag.filter((x) => Object.values(P.inventory.equip).includes(x.uid) || Object.values((P.merc && P.merc.equip) || {}).includes(x.uid)) } : null, merc: P.merc ? { ...P.merc, equip: { ...(P.merc.equip || {}) } } : null, gems: {}, settings: (P.settings || {}).unlockAll ? { unlockAll: true } : {}, backArm: (P.settings || {}).backArm !== false, free: { hero: 0, towers: 0 } }; }

/** Events that are only for show: the first to go when a connection is choked. */
const COSMETIC = new Set(['beam', 'arc', 'link', 'fence', 'rodArc', 'rammed', 'shatterHit', 'garden', 'towerSafe', 'missed', 'hit', 'shot', 'boom', 'swing', 'zap', 'matk', 'minionAtk', 'spikes', 'puff', 'status', 'drop', 'mark', 'streak', 'fizzle', 'towerHit', 'mercFx']);

/* ================================================================ host */

export class HostSession {
  constructor(game) {
    this.game = game;
    this.role = 'host';
    this.links = new Map(); // pid -> { link, name, classId, profile, ready }
    this.room = null; this.code = ''; this.status = '';
    this.nextPid = 2;
    this.invites = [];
    this.inGame = false;
    this.snapT = 0;
    this.onChange = () => {};
  }

  get maxPlayers() { return (this.game.data.game.coop && this.game.data.game.coop.maxPlayers) || 4; }

  async openRoom() {
    if (!navigator.onLine) { this.status = $t('No internet, so no room code: friends join by Direct connect (on the right).'); this.onChange(); return ''; }
    this.status = $t('Getting a room code…'); this.onChange();
    this.room = new RoomHost((link) => this.accept(link), (st) => { this.status = st === 'reconnecting' ? $t('Reconnecting to the matchmaking service…') : $t('Matchmaking: {0}', st); this.onChange(); });
    try { this.code = await this.room.open(); this.status = ''; }
    catch (e) { this.status = e.message; this.room = null; }
    this.onChange();
    return this.code;
  }

  /** Direct connect: an invite for one more player. */
  async newInvite() {
    const inv = await directInvite();
    inv.accepting = false;
    this.invites.push(inv);
    return inv;
  }

  async acceptReply(inv, reply) {
    const link = await inv.accept(reply);
    this.invites = this.invites.filter((x) => x !== inv);
    this.accept(link);
  }

  accept(link) {
    const slot = { link, pid: null };
    const timer = setTimeout(() => { if (!slot.pid) link.close(); }, 15000);
    link.onmessage = (m) => {
      if (!slot.pid) {
        if (m.t !== 'hello') return;
        clearTimeout(timer);
        if (m.v !== NET_VERSION || m.data !== this.game.dataHash) { link.send({ t: 'bye', why: $x('Your game is a different version. Both players should reload the game (or update the app) and try again.') }); setTimeout(() => link.close(), 300); return; }
        if (this.inGame) { link.send({ t: 'bye', why: $x('That game has already started.') }); setTimeout(() => link.close(), 300); return; }
        if (this.links.size + 1 >= this.maxPlayers) { link.send({ t: 'bye', why: $x('That game is full ({0} players).', this.maxPlayers) }); setTimeout(() => link.close(), 300); return; }
        slot.pid = 'p' + this.nextPid++;
        this.links.set(slot.pid, { link, pid: slot.pid, name: String(m.name || $t('Player')).slice(0, 18), classId: this.game.data.classes[m.classId] ? m.classId : Object.keys(this.game.data.classes)[0], profile: m.profile || {}, ready: false });
        link.send({ t: 'welcome', pid: slot.pid });
        this.broadcastLobby();
        this.game.sfx('build');
        return;
      }
      this.onMessage(slot.pid, m);
    };
    link.onclose = () => { if (slot.pid) this.dropPlayer(slot.pid, 'left'); };
  }

  onMessage(pid, m) {
    const L = this.links.get(pid);
    if (!L) return;
    const w = this.game.world;
    switch (m.t) {
      case 'ready': L.ready = !!m.ready; this.broadcastLobby(); break;
      case 'me': if (this.game.data.classes[m.classId]) L.classId = m.classId; if (m.profile) L.profile = m.profile; if (m.name) L.name = String(m.name).slice(0, 18); this.broadcastLobby(); break;
      case 'in': {
        if (!this.inGame || !w) break;
        const P = w.players.get(pid);
        if (!P) break;
        const prev = P.input || {}, news = !(m.q <= L.inQ); // the two lanes can overtake each other: only the newest movement counts
        if (news) { L.inQ = m.q; L.ack = m.ts >>> 0; L.ackAt = performance.now(); }
        P.input = { mx: news ? +m.mx || 0 : prev.mx || 0, mz: news ? +m.mz || 0 : prev.mz || 0, autoAttack: news ? m.aa !== false : prev.autoAttack !== false, block: news ? !!m.bl : !!prev.block, dash: prev.dash || !!m.dash, skill: [0, 1, 2, 3, 4, 5].map((i) => (prev.skill && prev.skill[i]) || !!(m.sk && m.sk[i])), potion: [0, 1].map((i) => (prev.potion && prev.potion[i]) || !!(m.pt && m.pt[i])), aura: !!prev.aura || !!m.au, stance: !!prev.stance || !!m.st };
        break;
      }
      case 'lp': { if (this.inGame && w && !w.over) w.pickLevel(w.players.get(pid), +m.c); break; }
      case 'cmd': {
        if (!this.inGame || !w || w.over) break;
        const err = this.game.runCommand(pid, m.c, m.a || []);
        if (err) L.link.send({ t: 'err', m: toEnglish(err) });
        break;
      }
      case 'gear': { const P = w && w.players.get(pid); if (this.inGame && P && m.profile && !w.over) { L.profile = P.profile = m.profile; this.gear(P, pid); w.regear(P); this.game.scene.redress(P); } break; }
      case 'leave': this.dropPlayer(pid, 'left'); break;
      default: break;
    }
  }

  dropPlayer(pid, why) {
    const L = this.links.get(pid);
    if (!L) return;
    this.links.delete(pid);
    try { L.link.close(); } catch (e) { /* ignore */ }
    if (this.inGame && this.game.world && !this.game.world.over) this.game.world.removePlayer(pid); // the game shows its own message
    else this.game.ui.toast(`${L.name} ${why === 'kicked' ? $t('was removed') : $t('left the game')}`, '', 2.5);
    this.broadcastLobby();
  }

  kick(pid) { const L = this.links.get(pid); if (L) { L.link.send({ t: 'bye', why: $x('The host removed you from the game.') }); setTimeout(() => this.dropPlayer(pid, 'kicked'), 200); } }

  lobbyState() {
    const G = this.game, P = G.profile;
    return {
      t: 'lobby', code: this.code, region: G.ui.coopRegion, difficulty: Math.max(G.ui.coopDiff, minDifficulty(G.data.regions[G.ui.coopRegion], P)), rogue: G.ui.coopRogue === true, night: G.ui.coopNightOn(), max: this.maxPlayers,
      players: [{ pid: 'p1', name: P.name, classId: P.classId, ready: true, host: true }, ...[...this.links.values()].map((L) => ({ pid: L.pid, name: L.name, classId: L.classId, ready: L.ready }))],
    };
  }

  /** v57: somebody changed gear: tell the others (not the one who did). */
  gear(P, from) { const m = { t: 'gear', pid: P.pid, profile: from ? P.profile : publicProfile(P.profile) }; for (const L of this.links.values()) if (L.pid !== from) L.link.send(m); }

  broadcastLobby() { const s = this.lobbyState(); for (const L of this.links.values()) L.link.send(s); this.onChange(); }
  allReady() { return [...this.links.values()].every((L) => L.ready); }

  /** Start the game for everyone. */
  start(regionId, difficulty, extraEnch, rogue = true, night = false, picked = null) {
    const G = this.game, P = G.profile;
    const players = [{ pid: 'p1', name: P.name, classId: P.classId, profile: publicProfile(P) }, ...[...this.links.values()].map((L) => ({ pid: L.pid, name: L.name, classId: L.classId, profile: L.profile }))];
    const seed = (Math.random() * 1e9) | 0, stones = useStones(G.data, P, picked); // v64: the host's mystic stones, for everybody
    this.inGame = true;
    this.moved = { e: new Changes(), m: new Changes(), p: new Changes(8), t: new Changes(20) };
    for (const L of this.links.values()) Object.assign(L, { sec: {}, sent: { enemies: new Set(), projs: new Set(), towers: new Map() }, ev: [], cd: {}, inQ: 0, ack: 0, ackAt: 0 });
    for (const L of this.links.values()) { L.ready = false; L.link.send({ t: 'start', seed, region: regionId, difficulty, xe: extraEnch || {}, ro: rogue ? 1 : 0, nt: night ? 1 : 0, st: stones, players, you: L.pid }); }
    // the host plays with its full profile (its gems stay its own)
    players[0].profile = P;
    G.beginRun({ players, seed, regionId, difficulty, extraEnch: extraEnch || {}, rogue, night, stones, me: 'p1', coop: true });
    this.snapT = 0;
  }

  /** After every simulation step on the host: one-shot inputs are used up; send the picture now and then. */
  afterUpdate(dt, events) {
    const w = this.game.world;
    if (!w || !this.inGame) return;
    for (const P of w.players.values()) if (P.pid !== w.me && P.input) { P.input.dash = false; P.input.skill = [false, false, false, false, false, false]; P.input.potion = [false, false]; P.input.aura = false; }
    const evs = events.filter((e) => e.k !== 'buffEnd');
    if (evs.length) { const out = evs.map((e) => { const o = {}; for (const [k, v] of Object.entries(e)) o[k] = typeof v === 'number' ? r2(v) : toEnglish(v); return o; }); for (const L of this.links.values()) if (L.ev) L.ev.push(...out); }
    const rate = (this.game.data.game.coop && this.game.data.game.coop.snapshotRate) || 20;
    this.snapT -= dt;
    if (this.snapT > 0 && !w.over) return;
    this.snapT = Math.max(0, this.snapT + 1 / rate);
    if (!this.links.size) return;
    const packs = this.movement(w), heroes = this.heroRows(w);
    for (const L of this.links.values()) {
      const P = w.players.get(L.pid);
      if (!P || !L.sent) continue;
      // the sure lane: when it is choked (a bad connection), wait: what changed meanwhile goes out together later
      if (L.link.backlog < 60000 || w.over) { const r = this.facts(w, P, L); if (r) L.link.send(r); } else if (L.ev.length > 300) L.ev = L.ev.filter((e) => !COSMETIC.has(e.k));
      const h = P.hero;
      if (L.link.sendFast(packMain(w.t, w.caverns.map((c) => c.hp), heroes, { mana: h.mana, fh: h.flask.hp, fm: h.flask.mana, pot: h.potCd || 0, shield: h.shield || 0, reserve: h.reserve || 0, ack: L.ack, age: L.ackAt ? performance.now() - L.ackAt : 0 }))) for (const b of packs) if (!L.link.sendFast(b)) break;
    }
    if (w.over) { for (const L of this.links.values()) L.link.send({ t: 'over', over: { ...w.over, what: toEnglish(w.over.what) } }); this.inGame = false; }
  }

  heroRows(w) { return [...w.players.values()].map((P) => { const h = P.hero; return { n: +P.pid.slice(1), x: h.x, z: h.z, f: h.face, hp: h.hp, fl: (h.invuln > 0 ? 1 : 0) | (h.dashT > 0 ? 2 : 0) }; }); }

  /** Where everything is, as packets for the fast lane (the same for every player). */
  movement(w) {
    const M = this.moved, t = w.t, byId = (a, b) => a.id - b.id;
    const e = [], m = [], p = [], tw = [];
    for (const q of w.enemies.values()) {
      const wind = q.windupMax > 0 && q.windup > 0;
      const fl = (t < q.frozenUntil ? 1 : 0) | (t < q.slowUntil ? 2 : 0) | (t < q.stunUntil ? 4 : 0) | (t < q.markUntil ? 8 : 0)
        | (t < q.burnUntil && q.burnDps > 0 ? 16 : 0) | (t < q.shockUntil ? 32 : 0) | (t < q.weakUntil ? 64 : 0) | (t < q.disruptUntil ? 128 : 0) | (q.poison && q.poison.length ? 256 : 0) | (q.carry ? 512 : 0) | (q.moving > 0.05 ? 1024 : 0) | (wind ? 2048 : 0) | (t < q.woundUntil ? 4096 : 0);
      e.push({ id: q.id, x: q.x, z: q.z, f: q.face, hp: Math.max(q.hp > 0 ? 1 : 0, Math.min(65535, Math.round((q.hp / q.maxHp) * 65535))), fl, wf: wind ? 1 - q.windup / q.windupMax : 0 });
    }
    for (const q of w.minions.values()) m.push({ id: q.id, x: q.x, z: q.z, f: q.face, hp: Math.max(q.hp > 0 ? 1 : 0, Math.min(65535, Math.round((q.hp / q.maxHp) * 65535))), fl: (q.moving ? 1024 : 0) | (q.down ? 1 : 0), wf: 0 });
    for (const q of w.projs) if (q.kind !== 'lob') p.push({ id: q.id, x: q.x, z: q.z, y: q.y, vx: q.vx, vz: q.vz, k: `${r1(q.vx)},${r1(q.vz)}` });
    for (const q of w.towers.values()) tw.push({ id: q.id, hp: q.hp, aim: q.aim });
    // a shot that flies straight needs no news: only when it turns (and now and then)
    this.turn = this.turn || new Map(); const turn = new Map(), ps = [];
    for (const q of p) { const o = this.turn.get(q.id) || { k: '', left: 0 }; if (o.k !== q.k) { o.k = q.k; o.left = 2; } if (o.left > 0) { o.left--; ps.push(q); } else if ((q.id + M.e.tick) % 10 === 0) ps.push(q); turn.set(q.id, o); }
    this.turn = turn;
    return [...packRows(KIND.enemies, t, M.e.pick(KIND.enemies, e.sort(byId))), ...packRows(KIND.projs, t, ps.sort(byId)), ...packRows(KIND.minions, t, M.m.pick(KIND.minions, m.sort(byId))), ...packRows(KIND.towers, t, M.t.pick(KIND.towers, tw.sort(byId)))];
  }

  /** What is new for one player since the last message on the sure lane (or null: nothing). Every part is sent only when it changed. */
  facts(w, P, L) {
    const S = L.sent, ws = w.waveState, r = { t: 'r' }; let any = false;
    const put = (k, v, sig = v) => { const q = JSON.stringify(sig); if (L.sec[k] !== q) { L.sec[k] = q; r[k] = v; any = true; } };
    const add = (k, v) => { if (v.length) { r[k] = v; any = true; } };
    put('wv', w.wave); put('kl', w.kills); put('ga', w.gates.map((g) => (g.dead ? 2 : g.active ? 1 : 0)).join('')); put('cm', w.caverns.map((c) => Math.round(c.maxHp))); if (w.tomb) put('tb', w.tomb.open ? 1 : 0); if (w.doors && w.doors.length) put('dr', w.doors.map((d) => (d.open ? 1 : 0)).join('')); if (w.cannons.length) put('cn', w.cannons.map((c) => (c.on ? 1000 : 0) + Math.round(c.hp * 100) + (c.near ? 200 : 0)));
    { const o = { ph: ws.phase, tm: r1(ws.timer || 0), q: ws.queue.length, cur: ws.cur ? toEnglish(ws.cur.pattern) : '', nx: ws.next ? { w: ws.next.wave, p: toEnglish(ws.next.pattern), b: ws.next.boss } : null }; put('ws', o, [o.ph, o.q, o.cur, o.nx, Math.round((ws.timer || 0) + w.t)]); } // the clock runs on by itself
    put('bf', w.buff ? { n: toEnglish(w.buff.name), c: w.buff.color, u: r2(w.buff.until) } : null);
    { const hs = [...w.players.values()].map((Q) => { const h = Q.hero; return [Q.pid, Math.round(h.maxHp), h.level, r1(h.xp), h.dead ? 1 : 0, h.auraOn ? [h.aura, h.aura2].filter(Boolean).join() : 0, r1(h.respawn || 0)]; }); put('hs', hs, hs.map((q) => q.slice(0, 6))); }
    put('mi', [...w.minions.values()].map((m) => [m.id, m.owner, m.kind, r2(m.x), r2(m.z), Math.round(m.maxHp), m.decoy ? 1 : 0, m.classId || 0, m.r, m.name || 0, m.singing ? r1(m.songR || 9) : 0, m.singing || 0]), [...w.minions.values()].map((m) => [m.id, Math.round(m.maxHp), m.singing || 0, r1(m.songR || 0)]));
    put('me', { g: Math.floor(P.run.gold), st: P.run.stones, gm: P.run.gems, k: P.run.kills, ac: P.attack, au: [P.auraId, P.auraId2].filter(Boolean).join() || 0, mm: Math.round(P.hero.maxMana), lc: P.lvChoice || null, lt: P.lvTaken || [] });
    put('tc', Object.fromEntries([...w.players.values()].filter((Q) => Q.towerCards).map((Q) => [Q.pid, Q.towerCards]))); // v37: level-up cards for towers (everyone's: a guest works out every tower himself)
    { // recharge times count down over there too: news only when one starts, jumps or ends early
      const cd = {}; let jump = false; for (const [k, v] of Object.entries(P.hero.cd)) if (v > 0 && k !== 'attack') { cd[k] = r2(v); const was = L.cd[k]; if (was === undefined || Math.abs(was - (v + w.t)) > 0.12) jump = true; }
      for (const [k, end] of Object.entries(L.cd)) if (!(k in cd) && end - w.t > 0.12) jump = true;
      L.cd = Object.fromEntries(Object.entries(cd).map(([k, v]) => [k, v + w.t])); if (jump) { r.cd = cd; any = true; }
    }
    { const d = w.drops.filter((q) => q.owner === P.pid); put('d', d.map((q) => [q.id, q.mat, q.amount, r2(q.x), r2(q.z), r2(q.age)]), d.map((q) => [q.id, r1(q.x), r1(q.z)])); }
    // monsters, shots and towers: what they are the first time; and who is gone
    const en = [], rm = [];
    for (const e of w.enemies.values()) if (!S.enemies.has(e.id)) { S.enemies.add(e.id); en.push([e.id, e.type, Math.round(e.maxHp), r2(e.r), r2(e.scale), e.extra ? 2 : e.boss ? 1 : 0, e.elite ? 1 : 0, r2(e.speed), e.ench || 0, r2(e.x), r2(e.z), r2(e.face)]); }
    for (const id of S.enemies) if (!w.enemies.has(id)) { S.enemies.delete(id); rm.push(id); }
    const pn = [], rp = [], live = new Set();
    for (const p of w.projs) {
      live.add(p.id); if (S.projs.has(p.id)) continue; S.projs.add(p.id);
      const look = { k: p.kind || 'straight', m: p.model || 0, c: p.color || 0, z: p.size || 0.2, s: p.scale || 1, sp: p.spin || 0, b: p.bob || 0, o: p.owner, x: r2(p.x), y: r2(p.y), q: r2(p.z), t0: r2(p.t || 0) };
      if (p.kind === 'lob') Object.assign(look, { sx: r2(p.sx), sz: r2(p.sz), sy: r2(p.sy), ex: r2(p.ex), ez: r2(p.ez), du: r2(p.dur), ar: r2(p.arc) }); else Object.assign(look, { vx: r1(p.vx), vz: r1(p.vz) });
      pn.push([p.id, look]);
    }
    for (const id of S.projs) if (!live.has(id)) { S.projs.delete(id); rp.push(id); }
    const tf = [], rt = [];
    for (const t of w.towers.values()) if (S.towers.get(t.id) !== t.ver) { S.towers.set(t.id, t.ver); tf.push({ id: t.id, type: t.type, i: t.i, j: t.j, owner: t.owner, levels: t.levels, specials: t.specials, invested: t.invested, stones: t.stones, built: r2(t.built), ver: t.ver, hp: Math.round(t.hp), aim: r2(t.aim || 0) }); }
    for (const id of S.towers.keys()) if (!w.towers.has(id)) { S.towers.delete(id); rt.push(id); }
    add('en', en); add('rm', rm); add('pn', pn); add('rp', rp); add('tf', tf); add('rt', rt);
    { const g = w.grounds.map((q) => [r2(q.x), r2(q.z), r2(q.r), r2(q.dur), r2(q.t), q.kind || 'fire']); put('gr', g, w.grounds.map((q) => `${r1(q.x)},${r1(q.z)},${q.dur}`)); }
    put('ca', (w.caches || []).map((q) => [q.id, r2(q.x), r2(q.z), q.gem || 0]));
    if (L.ev.length) { r.ev = L.ev; L.ev = []; any = true; }
    return any ? r : null;
  }

  /** The host ends the game for everyone. */
  close() {
    for (const L of this.links.values()) { try { L.link.send({ t: 'bye', why: $x('The host closed the game.') }); L.link.close(); } catch (e) { /* ignore */ } }
    this.links.clear();
    for (const inv of this.invites) inv.cancel();
    this.invites = [];
    if (this.room) this.room.close();
    this.room = null;
  }
}

/* ================================================================ joining player */

export class ClientSession {
  constructor(game) {
    this.game = game;
    this.role = 'client';
    this.link = null; this.pid = null; this.lobby = null; this.ready = false;
    this.status = '';
    this.inGame = false;
    this.inT = 0; this.lastIn = '';
    this.onChange = () => {};
    this.pendingDirect = null;
  }

  async joinByCode(code) {
    this.status = $t('Connecting…'); this.onChange();
    const link = await joinRoom(code);
    this.attach(link);
  }

  /** Direct connect: from the host's invite, make the reply code to show them. */
  async replyTo(invite) {
    const r = await directReply(invite);
    this.pendingDirect = r;
    r.link.then((link) => { this.pendingDirect = null; this.attach(link); }).catch((e) => { this.status = e.message; this.onChange(); });
    return r.code;
  }

  attach(link) {
    const G = this.game, P = G.profile;
    this.link = link;
    this.status = $t('Connected. Waiting for the host…');
    link.onmessage = (m) => this.onMessage(m);
    link.onfast = (b) => { if (this.inGame && this.ready2) this.applyMovement(unpack(b)); };
    link.onclose = () => this.lost();
    link.send({ t: 'hello', v: NET_VERSION, data: G.dataHash, name: P.name, classId: P.classId, profile: publicProfile(P) });
    this.onChange();
  }

  onMessage(m) {
    const G = this.game;
    switch (m.t) {
      case 'welcome': this.pid = m.pid; this.status = ''; this.onChange(); break;
      case 'lobby': this.lobby = m; this.onChange(); break;
      case 'bye': this.byeWhy = m.why; break;
      case 'start': this.start(m); break;
      case 'r': if (this.inGame) this.applyFacts(m); break;
      case 'gear': { const w = G.world, P = this.inGame && w && w.players.get(m.pid); if (P && m.pid !== w.me) { P.profile = m.profile; w.regear(P); G.scene.redress(P); } break; } // v57
      case 'err': G.ui.toast(m.m, '', 1.2); G.sfx('warning'); break;
      case 'over': if (this.inGame) { this.inGame = false; G.world.over = { ...m.over, reason: m.over.reason === 'quit' ? 'host' : m.over.reason, why: m.over.reason === 'quit' ? $t('The host ended the game.') : '', gems: (m.over.per && m.over.per[this.pid] && m.over.per[this.pid].gems) || {}, items: (m.over.per && m.over.per[this.pid] && m.over.per[this.pid].items) || [] }; } break;
      default: break;
    }
  }

  lost() {
    const G = this.game, why = this.byeWhy || $t('The connection to the host was lost.');
    this.link = null;
    if (this.inGame && G.world && !G.world.over) {
      this.inGame = false;
      G.world.over = { reason: 'host', why, wave: G.world.wave, kills: G.world.kills, gems: { ...G.world.run.gems }, time: G.world.t, region: G.world.region.id, difficulty: G.world.difficulty, night: G.world.night, coop: true };
    } else if (!this.inGame) { G.ui.toast($t('Disconnected'), why, 4); G.leaveCoop(true); }
  }

  // send the hero as it is now first: gems, items and skills may have changed since joining (an earlier run in this session) (v14 fix)
  setReady(v) { this.ready = v; if (this.link) { if (v) this.sendMe(); this.link.send({ t: 'ready', ready: v }); } this.onChange(); }
  sendMe() { const P = this.game.profile; if (this.link) this.link.send({ t: 'me', classId: P.classId, profile: publicProfile(P), name: P.name }); }

  gear(P) { if (this.link) this.link.send({ t: 'gear', profile: publicProfile(P.profile) }); } // v57

  start(m) {
    const G = this.game;
    this.inGame = true; this.ready = false;
    const players = m.players.map((p) => (p.pid === m.you ? { ...p, profile: G.profile } : p));
    G.beginRun({ players, seed: m.seed, regionId: m.region, difficulty: m.difficulty, extraEnch: m.xe || {}, rogue: m.ro !== 0, night: !!m.nt, stones: m.st || null, me: m.you, coop: true, remote: true });
    this.tick = 1 / ((G.data.game.coop && G.data.game.coop.snapshotRate) || 20);
    this.shots = new Map(); this.trail = []; this.inQ = 0; this.stay = 0;
    this.clock = { list: [], base: 0, want: this.tick * 2, delay: this.tick * 2, at: 0, last: 0 };
    this.ready2 = true;
  }

  /** Inputs: movement 20 times a second on the fast lane (a few repeats after a change, then a keep-alive); a skill, dash or potion at once on the sure lane. */
  sendInput(inp, dt) {
    if (!this.link || !this.inGame) return;
    this.inT -= dt;
    const one = inp.dash || inp.aura || inp.stance || inp.skill.some(Boolean) || (inp.potion && inp.potion.some(Boolean)) || !!inp.block !== !!this.lastBl; this.lastBl = !!inp.block; // (v43: block pressed or let go: on the sure lane)
    const mx = r2(inp.mx), mz = r2(inp.mz), key = `${mx},${mz},${inp.autoAttack},${!!inp.block}`;
    if (key !== this.lastIn) { this.stay = 4; this.inT = Math.min(this.inT, 0); }
    if (!one && this.inT > 0) return;
    if (!one && this.stay <= 0 && !(mx || mz) && this.inT > -0.2) return;
    this.stay--; this.inT = 0.05; this.lastIn = key;
    const m = { t: 'in', q: ++this.inQ, ts: Math.round(performance.now()), mx, mz, aa: inp.autoAttack, bl: inp.block ? 1 : 0 };
    if (one) this.link.send({ ...m, dash: inp.dash ? 1 : 0, sk: [0, 1, 2, 3, 4, 5].map((i) => (inp.skill[i] ? 1 : 0)), pt: [0, 1].map((i) => (inp.potion && inp.potion[i] ? 1 : 0)), au: inp.aura ? 1 : 0, st: inp.stance ? 1 : 0 });
    else this.link.sendFast(JSON.stringify(m));
  }

  command(c, a) { if (this.link) this.link.send({ t: 'cmd', c, a }); }
  pickLevel(c) { if (this.link) this.link.send({ t: 'lp', c }); }

  /* ---------------------------------------------------------- the game from the host */

  /** The sure lane: what is new, what is gone, what happened. */
  applyFacts(r) {
    const G = this.game, w = G.world, ws = w.waveState;
    if (r.wv !== undefined) { w.wave = r.wv; for (const P of w.players.values()) P.run.wave = r.wv; }
    if (r.kl !== undefined) w.kills = r.kl;
    if (r.ws) { ws.phase = r.ws.ph; ws.timer = r.ws.tm; ws.queue = { length: r.ws.q }; ws.cur = r.ws.cur ? { pattern: say(r.ws.cur) } : null; ws.next = r.ws.nx ? { wave: r.ws.nx.w, pattern: say(r.ws.nx.p), boss: r.ws.nx.b } : null; }
    if (r.ga !== undefined) w.gates.forEach((g, i) => { g.active = r.ga[i] === '1'; g.dead = r.ga[i] === '2'; });
    if (r.cm) [].concat(r.cm).forEach((v, i) => { if (w.caverns[i]) w.caverns[i].maxHp = v; }); if (r.tb !== undefined && w.tomb) w.tomb.open = !!r.tb; if (r.dr) w.doors.forEach((d, i) => w.setDoor(d, r.dr[i] === '1', true)); if (r.cn) w.cannons.forEach((c, i) => { const q = r.cn[i] | 0; c.on = q >= 1000; c.near = q % 1000 >= 200 ? 1 : 0; c.hp = (q % 1000 % 200) / 100; });
    if (r.bf !== undefined) w.buff = r.bf ? { name: say(r.bf.n), color: r.bf.c, until: r.bf.u } : null;
    if (r.hs) {
      const seen = new Set();
      for (const [pid, maxHp, level, xp, dead, au, resp] of r.hs) { const P = w.players.get(pid); if (!P) continue; seen.add(pid); const h = P.hero; if (h.dead !== !!dead) h.jump = true; h.maxHp = maxHp; h.level = level; h.xp = xp; h.dead = !!dead; h.respawn = resp; { const [a1, a2] = au ? String(au).split(',') : []; h.aura = a1 || null; h.aura2 = a2 || null; } h.auraOn = !!au; }
      for (const pid of [...w.players.keys()]) if (!seen.has(pid) && pid !== w.me) w.removePlayer(pid);
    }
    if (r.mi) {
      const keep = new Map();
      for (const [id, owner, kind, x, z, maxHp, decoy, cls, rr, nm, song, keys] of r.mi) { const m = w.minions.get(id) || { id, x, z, face: 0, hp: maxHp, sm: [] }; Object.assign(m, { owner, kind, maxHp, decoy: !!decoy, classId: cls || null, r: rr || 0.4, name: nm || null, merc: String(kind).startsWith('merc:'), singing: song ? keys || 'song' : '', songR: song || 0 }); keep.set(id, m); }
      w.minions = keep;
    }
    if (r.me) { const R = w.run, m = r.me; R.gold = m.g; R.stones = m.st; R.gems = m.gm || {}; R.kills = m.k; if (m.ac) w.P.attack = m.ac; { const [a1, a2] = m.au ? String(m.au).split(',') : []; w.hero.auraId = a1 || null; w.hero.auraId2 = a2 || null; } w.hero.maxMana = m.mm; w.lvMe = m.lc || null; w.lvTakenMe = m.lt || []; }
    if (r.cd) w.hero.cd = r.cd;
    if (r.tc) for (const [pid, c] of Object.entries(r.tc)) { const Q = w.players.get(pid); if (Q) { Q.towerCards = c; w.refreshTowerCards(Q); } }
    // monsters
    for (const [id, type, maxHp, rr, scale, boss, elite, speed, ench, x, z, face] of r.en || []) {
      const def = G.data.monsters[type]; if (!def) continue;
      w.enemies.set(id, { id, def, type, maxHp, hp: maxHp, r: rr, scale, boss: !!boss, extra: boss === 2, elite: !!elite, speed, ench: ench || null, x, z, face, sm: [], moving: 0, frozenUntil: 0, slowUntil: 0, stunUntil: 0, markUntil: 0, burnUntil: 0, shockUntil: 0, weakUntil: 0, disruptUntil: 0, windup: 0, windupMax: 0, flash: 0, armour: def.armour || 0 });
    }
    for (const id of r.rm || []) w.enemies.delete(id);
    // towers
    for (const o of r.tf || []) {
      const old = w.towers.get(o.id), t = w.makeTower(o);
      w.recalcTower(t, true); t.hp = old ? old.hp : o.hp; t.aim = old ? old.aim : o.aim;
      if (old) { t.flash = old.flash; w.towers.set(t.id, t); } else w.placeTower(t);
    }
    for (const id of r.rt || []) { const t = w.towers.get(id); if (!t) continue; w.towers.delete(id); const k = t.j * w.N + t.i; w.cells[k] = 0; w.towerAt[k] = 0; }
    // shots: they fly on by themselves; the fast lane says when they turn
    for (const [id, look] of r.pn || []) {
      const p = { id, kind: look.k, model: look.m || null, color: look.c || '#ffffff', size: look.z, scale: look.s, spin: look.sp || null, bob: look.b || null, owner: look.o, t: look.t0 || 0, x: look.x, y: look.y, z: look.q };
      if (look.k === 'lob') Object.assign(p, { sx: look.sx, sz: look.sz, sy: look.sy, ex: look.ex, ez: look.ez, dur: look.du, arc: look.ar }); else { p.vx = look.vx; p.vz = look.vz; }
      this.shots.set(id, p);
    }
    for (const id of r.rp || []) this.shots.delete(id);
    if (r.pn || r.rp) w.projs = [...this.shots.values()];
    if (r.gr) w.grounds = r.gr.map(([x, z, rr, dur, t, kind]) => ({ x, z, r: rr, dur, t, kind }));
    if (r.ca) w.caches = r.ca.map(([id, x, z, gem]) => ({ id, x, z, gem: gem || null }));
    if (r.d) { const old = new Map(w.drops.map((d) => [d.id, d])); w.drops = r.d.map(([id, mat, amount, x, z, age]) => { const d = old.get(id) || { id, mat, amount, x, z }; d.tx = x; d.tz = z; d.age = age; return d; }); }
    this.events = (this.events || []).concat((r.ev || []).map((e) => { for (const k of ['name', 'text', 'pattern']) if (typeof e[k] === 'string') e[k] = say(e[k]); return e; })); // (v45: in this player's own language)
  }

  /** The fast lane: where things are at the host's time o.t. */
  applyMovement(o) {
    if (!o) return;
    const w = this.game.world, now = performance.now() / 1000, C = this.clock;
    // the host's clock: the quickest packets of the last seconds show how far apart the two clocks are; how late the others come sets the delay
    C.list.push([now, now - o.t]); while (C.list.length > 2 && now - C.list[0][0] > 2.5) C.list.shift();
    if (now - C.at > 0.25 || !C.at) { C.at = now; const q = C.list.map((v) => v[1]).sort((a, b) => a - b); C.base = q[0]; C.want = Math.max(this.tick * 1.6, Math.min(0.35, q[Math.floor(q.length * 0.93)] - q[0] + this.tick * 1.3)); }
    C.base = Math.min(C.base, now - o.t);
    if (o.kind === KIND.main) {
      if (o.t < C.last) return; C.last = o.t; // overtaken by a newer one
      o.caverns.forEach((v, i) => { if (w.caverns[i]) w.caverns[i].hp = v; });
      const M = w.hero; M.mana = o.me.mana; M.flask = { hp: o.me.fh, mana: o.me.fm }; M.potCd = o.me.pot; M.shield = o.me.shield; M.reserve = o.me.reserve;
      for (const q of o.heroes) {
        const pid = 'p' + q.n, P = w.players.get(pid); if (!P) continue;
        const h = P.hero; h.hp = q.hp; h.invuln = q.fl & 1 ? 0.5 : 0;
        if (pid !== w.me) { h.dashT = q.fl & 2 ? 0.1 : 0; if (h.jump) { h.jump = false; h.sm = []; } addSample(h.sm || (h.sm = []), o.t, q.x, q.z, q.f, this.tick); continue; }
        this.correctMe(h, q, o.me);
      }
      return;
    }
    if (o.kind === KIND.towers) { for (const q of o.rows) { const t = w.towers.get(q.id); if (t) { t.hp = q.hp; t.aim = q.aim; } } return; }
    if (o.kind === KIND.projs) {
      const age = Math.min(0.2, Math.max(0, now - C.base - o.t));
      for (const q of o.rows) { const p = this.shots.get(q.id); if (!p || p.kind === 'lob') continue; const x = q.x + q.vx * age, z = q.z + q.vz * age; p.vx = q.vx; p.vz = q.vz; p.y = q.y; if (p.ry !== undefined) p.hb = q.y - p.ry; if (Math.hypot(p.x - x, p.z - z) > 2) { p.x = x; p.z = z; } else { p.x += (x - p.x) * 0.5; p.z += (z - p.z) * 0.5; } }
      return;
    }
    const mon = o.kind === KIND.enemies, all = mon ? w.enemies : w.minions, on = (f) => (f ? 1e9 : 0);
    for (const q of o.rows) {
      const e = all.get(q.id); if (!e) continue;
      const s = e.sm; if (s.length && o.t <= s[s.length - 1][0]) continue;
      addSample(s, o.t, q.x, q.z, q.f, this.tick);
      e.hp = q.hp * e.maxHp; e.moving = q.fl & 1024 ? 1 : 0;
      if (!mon) { e.down = !!(q.fl & 1); continue; }
      e.frozenUntil = on(q.fl & 1); e.slowUntil = on(q.fl & 2); e.stunUntil = on(q.fl & 4); e.markUntil = on(q.fl & 8); e.burnUntil = on(q.fl & 16); e.burnFlag = !!(q.fl & 16);
      e.shockUntil = on(q.fl & 32); e.weakUntil = on(q.fl & 64); e.disruptUntil = on(q.fl & 128); e.poisonFlag = !!(q.fl & 256); e.woundUntil = on(q.fl & 4096); e.carry = q.fl & 512 ? (e.carry || 'gem') : null;
      e.windupMax = 1; e.windup = q.wf > 0 ? 1 - q.wf : 0;
    }
  }

  /** Our own hero moved here at once; the host's answer is about where it was a moment ago. Compare it with where we were THEN, and mend only the difference. */
  correctMe(h, q, me) {
    const T = me.ack + me.age, H = this.trail; let was = null;
    for (let i = H.length - 1; i >= 0; i--) if (H[i][0] <= T) { was = H[i]; break; }
    if (!was) was = H[0] || [0, h.x, h.z];
    const ex = q.x - was[1], ez = q.z - was[2], err = Math.hypot(ex, ez);
    if (h.jump || err > 3) { h.jump = false; h.x = q.x; h.z = q.z; H.length = 0; return; }
    if (h.dead) { h.face = q.f; h.x = q.x; h.z = q.z; return; }
    if (err < 0.03) return;
    const k = err > 1 ? 0.35 : 0.18; h.x += ex * k; h.z += ez * k; for (const o of H) { o[1] += ex * k; o[2] += ez * k; }
  }

  /** Every frame on the joined device: play the movement back a moment behind the host, our hero by our own input. */
  advance(dt, inp) {
    const w = this.game.world;
    if (!w) return;
    const k = Math.min(1, dt * 12), C = this.clock, now = performance.now() / 1000, out = this.out || (this.out = {});
    C.delay += Math.max(-dt * 0.1, Math.min(dt * 0.25, C.want - C.delay)); // the delay itself changes gently: nobody speeds up or stops
    const at = now - C.base - C.delay;
    if (C.list.length) w.t = Math.max(C.last, Math.min(C.last + 0.4, now - C.base));
    const step = (o) => { const s = o.sm; if (!s || !s.length) return; sampleAt(s, at, out); o.x = out.x; o.z = out.z; let d = out.f - o.face; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; o.face += d * Math.min(1, dt * 20); };
    for (const e of w.enemies.values()) step(e);
    for (const m of w.minions.values()) step(m);
    for (const P of w.players.values()) if (P.pid !== w.me) step(P.hero);
    { const ws = w.waveState; if (ws.timer > 0) ws.timer = Math.max(0, ws.timer - dt); const cd = w.hero.cd; const qi = w.qiOf(w.hero); for (const q in cd) if (cd[q] > 0) cd[q] = Math.max(0, cd[q] - dt * w.qiPace(qi, q)); for (const P of w.players.values()) if (P.hero.respawn > 0) P.hero.respawn = Math.max(0, P.hero.respawn - dt); }
    for (const p of w.projs) {
      p.t += dt; if (w.heights && p.hb === undefined) { p.wire = true; w.aimShot(p); } // v47
      if (p.kind === 'lob') { const q = Math.min(1, p.t / p.dur); p.x = p.sx + (p.ex - p.sx) * q; p.z = p.sz + (p.ez - p.sz) * q; p.y = p.sy * (1 - q) + 0.2 * q + p.arc * 4 * q * (1 - q) + (w.heights ? p.hb + (p.ht - p.hb) * q : 0); }
      else if (p.vx !== undefined) { p.x += p.vx * dt; p.z += p.vz * dt; if (w.heights) w.rideShot(p, Math.hypot(p.vx, p.vz) * dt); }
    }
    for (const g of w.grounds) g.t += dt;
    for (const d of w.drops) { if (d.tx !== undefined) { d.x += (d.tx - d.x) * k; d.z += (d.tz - d.z) * k; } d.age += dt; }
    if (w.buff && w.t >= w.buff.until) w.buff = null;
    this.moveMe(dt, inp);
    this.trail.push([performance.now(), w.hero.x, w.hero.z]); while (this.trail.length > 90) this.trail.shift();
  }

  /** Our own hero: moved here at once (the host agrees, give or take). */
  moveMe(dt, inp) {
    const w = this.game.world;
    const h = w.hero, P = w.P;
    if (h.dead) { h.moving = false; return; }
    if (h.pdash > 0) { h.pdash -= dt; w.moveCircle(h, h.pdx * dt, h.pdz * dt, false); return; }
    if ((h.cross && h.cross.mode === 'fly') || h.catchUntil > w.t) { h.moving = false; return; } // v49: she waits for her cross; v53: and catches it
    const ml = Math.hypot(inp.mx, inp.mz);
    h.moving = ml > 0.05;
    if (h.moving) {
      const sp = P.stats.moveSpeed * Math.min(1, ml) * w.backSlow(h) * (1 - w.ailAmt(h, 'chill')) * (h.swift && h.swift.until > w.t ? 1 + h.swift.amt : 1);
      w.moveCircle(h, (inp.mx / ml) * sp * dt, (inp.mz / ml) * sp * dt, false);
      if (!h.block) h.face = Math.atan2(inp.mz, inp.mx);
    }
    if (h.block) w.guardTurn(h, dt);
    const mv = this.game.data.skills[P.moveSkill], stays = h.cross || (mv && (mv.type === 'sanctuary' || mv.type === 'beastrage' || mv.type === 'qiburst') && h.mana >= w.skillCost(P, mv) && !weaponNeed(this.game.data, w.gearOf(P), P.classId, mv)); // (v49: a dodge that stays on the spot)
    if (inp.dash && stays) { if (!(h.cd.dash > 0)) h.cd.dash = 0.4; }
    else if (inp.dash && !(h.cd.dash > 0)) {
      const sk = this.game.data.skills.dash || { distance: 5, duration: 0.2 };
      let dx = inp.mx, dz = inp.mz;
      if (Math.hypot(dx, dz) < 0.05) { dx = Math.cos(h.face); dz = Math.sin(h.face); }
      const l = Math.hypot(dx, dz) || 1;
      h.pdash = sk.duration; h.pdx = (dx / l) * sk.distance / sk.duration; h.pdz = (dz / l) * sk.distance / sk.duration;
      h.cd.dash = 0.5; // until the host says how long
    }
  }

  takeEvents() { const e = this.events || []; this.events = []; return e; }

  leave() {
    if (this.link) { this.link.send({ t: 'leave' }); const l = this.link; setTimeout(() => l.close(), 150); }
    if (this.pendingDirect) this.pendingDirect.cancel();
    this.link = null; this.inGame = false;
  }

  close() { this.leave(); }
}

