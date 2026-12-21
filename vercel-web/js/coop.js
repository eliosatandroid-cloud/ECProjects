// Co-op sessions. The host's device runs the game; every other device sends its inputs and orders (build, upgrade, ...)
// and gets a picture of the game about 15 times a second, which it smooths out (its own hero moves at once).
import { NET_VERSION, RoomHost, joinRoom, directInvite, directReply } from './net.js';

const r2 = (v) => Math.round(v * 100) / 100;
const r1 = (v) => Math.round(v * 10) / 10;

/** What other devices need of a profile to work out this player's hero and tower bonuses. */
export function publicProfile(P) { return { hero: { ...(P.hero || {}) }, towers: { ...(P.towers || {}) }, attackForm: { ...(P.attackForm || {}) }, skillOrder: { ...(P.skillOrder || {}) }, levelUpPicks: { ...(P.levelUpPicks || {}) }, aura: P.aura || null, auraOn: P.auraOn, inventory: P.inventory ? { equip: { ...P.inventory.equip }, bag: P.inventory.bag.filter((x) => Object.values(P.inventory.equip).includes(x.uid) || Object.values((P.merc && P.merc.equip) || {}).includes(x.uid)) } : null, merc: P.merc ? { ...P.merc, equip: { ...(P.merc.equip || {}) } } : null, gems: {}, settings: {}, free: { hero: 0, towers: 0 } }; }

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
    if (!navigator.onLine) { this.status = 'No internet, so no room code: friends join by Direct connect (on the right).'; this.onChange(); return ''; }
    this.status = 'Getting a room code…'; this.onChange();
    this.room = new RoomHost((link) => this.accept(link), (st) => { this.status = st === 'reconnecting' ? 'Reconnecting to the matchmaking service…' : `Matchmaking: ${st}`; this.onChange(); });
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
        if (m.v !== NET_VERSION || m.data !== this.game.dataHash) { link.send({ t: 'bye', why: 'Your game is a different version. Both players should reload the game (or update the app) and try again.' }); setTimeout(() => link.close(), 300); return; }
        if (this.inGame) { link.send({ t: 'bye', why: 'That game has already started.' }); setTimeout(() => link.close(), 300); return; }
        if (this.links.size + 1 >= this.maxPlayers) { link.send({ t: 'bye', why: `That game is full (${this.maxPlayers} players).` }); setTimeout(() => link.close(), 300); return; }
        slot.pid = 'p' + this.nextPid++;
        this.links.set(slot.pid, { link, pid: slot.pid, name: String(m.name || 'Player').slice(0, 18), classId: this.game.data.classes[m.classId] ? m.classId : Object.keys(this.game.data.classes)[0], profile: m.profile || {}, ready: false });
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
        const prev = P.input || {};
        P.input = { mx: +m.mx || 0, mz: +m.mz || 0, autoAttack: m.aa !== false, dash: prev.dash || !!m.dash, skill: [0, 1, 2, 3].map((i) => (prev.skill && prev.skill[i]) || !!(m.sk && m.sk[i])), potion: [0, 1].map((i) => (prev.potion && prev.potion[i]) || !!(m.pt && m.pt[i])), aura: !!prev.aura || !!m.au, stance: !!prev.stance || !!m.st };
        break;
      }
      case 'lp': { if (this.inGame && w && !w.over) w.pickLevel(w.players.get(pid), +m.c); break; }
      case 'cmd': {
        if (!this.inGame || !w || w.over) break;
        const err = this.game.runCommand(pid, m.c, m.a || []);
        if (err) L.link.send({ t: 'err', m: err });
        break;
      }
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
    else this.game.ui.toast(`${L.name} ${why === 'kicked' ? 'was removed' : 'left the game'}`, '', 2.5);
    this.broadcastLobby();
  }

  kick(pid) { const L = this.links.get(pid); if (L) { L.link.send({ t: 'bye', why: 'The host removed you from the game.' }); setTimeout(() => this.dropPlayer(pid, 'kicked'), 200); } }

  lobbyState() {
    const G = this.game, P = G.profile;
    return {
      t: 'lobby', code: this.code, region: G.ui.coopRegion, difficulty: G.ui.coopDiff, rogue: G.ui.coopRogue !== false, max: this.maxPlayers,
      players: [{ pid: 'p1', name: P.name, classId: P.classId, ready: true, host: true }, ...[...this.links.values()].map((L) => ({ pid: L.pid, name: L.name, classId: L.classId, ready: L.ready }))],
    };
  }

  broadcastLobby() { const s = this.lobbyState(); for (const L of this.links.values()) L.link.send(s); this.onChange(); }
  allReady() { return [...this.links.values()].every((L) => L.ready); }

  /** Start the game for everyone. */
  start(regionId, difficulty, extraEnch, rogue = true) {
    const G = this.game, P = G.profile;
    const players = [{ pid: 'p1', name: P.name, classId: P.classId, profile: publicProfile(P) }, ...[...this.links.values()].map((L) => ({ pid: L.pid, name: L.name, classId: L.classId, profile: L.profile }))];
    const seed = (Math.random() * 1e9) | 0;
    this.inGame = true;
    this.sent = { enemies: new Set(), towers: new Map(), projs: new Set(), groundsKey: '', cachesKey: '' };
    for (const L of this.links.values()) { L.ready = false; L.link.send({ t: 'start', seed, region: regionId, difficulty, xe: extraEnch || {}, ro: rogue ? 1 : 0, players, you: L.pid }); }
    // the host plays with its full profile (its gems stay its own)
    players[0].profile = P;
    G.beginRun({ players, seed, regionId, difficulty, extraEnch: extraEnch || {}, rogue, me: 'p1', coop: true });
    this.snapT = 0;
  }

  /** After every simulation step on the host: one-shot inputs are used up; send the picture now and then. */
  afterUpdate(dt, events) {
    const w = this.game.world;
    if (!w || !this.inGame) return;
    for (const P of w.players.values()) if (P.pid !== w.me && P.input) { P.input.dash = false; P.input.skill = [false, false, false, false]; P.input.potion = [false, false]; P.input.aura = false; }
    this.evBuf = (this.evBuf || []).concat(events.filter((e) => e.k !== 'buffEnd'));
    const rate = (this.game.data.game.coop && this.game.data.game.coop.snapshotRate) || 15;
    this.snapT -= dt;
    if (this.snapT > 0 && !w.over) return;
    this.snapT = 1 / rate;
    const evs = this.evBuf; this.evBuf = [];
    if (!this.links.size) return;
    const base = this.snapshot(w, evs);
    for (const L of this.links.values()) {
      const P = w.players.get(L.pid);
      if (!P) continue;
      const own = { ...base, me: { g: Math.floor(P.run.gold), st: P.run.stones, gm: P.run.gems, k: P.run.kills, mn: [Math.round(P.hero.mana * 10) / 10, Math.round(P.hero.maxMana)], fl: [Math.round(P.hero.flask.hp), Math.round(P.hero.flask.mana), Math.round(P.hero.potCd * 10) / 10, Math.round(P.hero.shield || 0)], ac: P.attack, ar: [P.auraId || 0, Math.round(P.hero.reserve || 0)], lc: P.lvChoice || null, lt: P.lvTaken || [], cd: Object.fromEntries(Object.entries(P.hero.cd).filter(([, v]) => v > 0).map(([k, v]) => [k, r2(v)])) },
        d: w.drops.filter((d) => d.owner === L.pid).map((d) => [d.id, d.mat, d.amount, r2(d.x), r2(d.z), r2(d.age)]) };
      L.link.send(own);
    }
    if (w.over) { for (const L of this.links.values()) L.link.send({ t: 'over', over: w.over }); this.inGame = false; }
  }

  snapshot(w, evs) {
    const S = this.sent, ws = w.waveState;
    const s = { t: 's', tm: r2(w.t), wv: w.wave, ws: { ph: ws.phase, tm: r1(ws.timer || 0), q: ws.queue.length, cur: ws.cur ? ws.cur.pattern : '', nx: ws.next ? { w: ws.next.wave, p: ws.next.pattern, b: ws.next.boss } : null },
      ga: w.gates.map((g) => (g.active ? 1 : 0)).join(''), cv: [r1(w.cavern.hp), Math.round(w.cavern.maxHp)], bf: w.buff ? { n: w.buff.name, c: w.buff.color, u: r2(w.buff.until) } : null, kl: w.kills };
    s.h = [...w.players.values()].map((P) => { const h = P.hero; return [P.pid, r2(h.x), r2(h.z), r2(h.face), Math.round(h.hp), Math.round(h.maxHp), h.level, r1(h.xp), h.dead ? 1 : 0, h.invuln > 0 ? 1 : 0, h.dashT > 0 ? 1 : 0, r1(h.respawn || 0), h.auraOn ? h.aura : 0]; });
    // minions and effigies (v12): id, owner, kind, x, z, face, hp, max hp, flags (1 effigy, 2 moving), class of an effigy's hero
    s.mi = [...w.minions.values()].map((m) => [m.id, m.owner, m.kind, r2(m.x), r2(m.z), r2(m.face), Math.ceil(m.hp), Math.round(m.maxHp), (m.decoy ? 1 : 0) | (m.moving ? 2 : 0) | (m.down ? 4 : 0), m.classId || 0, m.r, m.name || 0]);
    // monsters: what they are the first time, then just where they are
    const en = [];
    s.e = [];
    for (const e of w.enemies.values()) {
      if (!S.enemies.has(e.id)) { S.enemies.add(e.id); en.push([e.id, e.type, Math.round(e.maxHp), r2(e.r), r2(e.scale), e.boss ? 1 : 0, e.elite ? 1 : 0, r2(e.speed), e.ench || 0]); }
      const fl = (w.t < e.frozenUntil ? 1 : 0) | (w.t < e.slowUntil ? 2 : 0) | (w.t < e.stunUntil ? 4 : 0) | (w.t < e.markUntil ? 8 : 0)
        | (w.t < e.burnUntil && e.burnDps > 0 ? 16 : 0) | (w.t < e.shockUntil ? 32 : 0) | (w.t < e.weakUntil ? 64 : 0) | (w.t < e.disruptUntil ? 128 : 0) | (e.poison && e.poison.length ? 256 : 0) | (e.carry ? 512 : 0);
      s.e.push([e.id, r2(e.x), r2(e.z), r2(e.face), Math.round(e.hp), fl, r1(e.moving || 0), e.windupMax > 0 && e.windup > 0 ? r2(1 - e.windup / e.windupMax) : 0]);
    }
    if (en.length) s.en = en;
    for (const id of S.enemies) if (!w.enemies.has(id)) S.enemies.delete(id);
    // towers: everything when new or changed, then health and aim
    const tf = [];
    s.tw = [];
    for (const t of w.towers.values()) {
      if (S.towers.get(t.id) !== t.ver) { S.towers.set(t.id, t.ver); tf.push({ id: t.id, type: t.type, i: t.i, j: t.j, owner: t.owner, levels: t.levels, specials: t.specials, invested: t.invested, stones: t.stones, built: r2(t.built), ver: t.ver }); }
      s.tw.push([t.id, Math.round(t.hp), r2(t.aim)]);
    }
    if (tf.length) s.tf = tf;
    for (const id of S.towers.keys()) if (!w.towers.has(id)) S.towers.delete(id);
    // projectiles: their look once, then position and speed
    const pn = [];
    s.p = [];
    for (const p of w.projs) {
      if (!S.projs.has(p.id)) {
        S.projs.add(p.id);
        const look = { k: p.kind || 'straight', m: p.model || 0, c: p.color || 0, z: p.size || 0.2, s: p.scale || 1, sp: p.spin || 0, b: p.bob || 0, o: p.owner };
        if (p.kind === 'lob') Object.assign(look, { sx: r2(p.sx), sz: r2(p.sz), sy: r2(p.sy), ex: r2(p.ex), ez: r2(p.ez), du: r2(p.dur), ar: r2(p.arc), t0: r2(p.t) });
        pn.push([p.id, look]);
      }
      if (p.kind !== 'lob') s.p.push([p.id, r2(p.x), r2(p.y), r2(p.z), r1(p.vx), r1(p.vz)]); else s.p.push([p.id]);
    }
    if (pn.length) s.pn = pn;
    if (S.projs.size > 4000) { const live = new Set(w.projs.map((p) => p.id)); for (const id of S.projs) if (!live.has(id)) S.projs.delete(id); }
    // burning ground: the whole list when it changes
    const gk = w.grounds.map((g) => `${r1(g.x)},${r1(g.z)},${g.dur}`).join('|');
    if (gk !== S.groundsKey) { S.groundsKey = gk; s.gr = w.grounds.map((g) => [r2(g.x), r2(g.z), r2(g.r), r2(g.dur), r2(g.t), g.kind || 'fire']); }
    // treasure caches: the whole (short) list when it changes
    const ck = (w.caches || []).map((q) => q.id + (q.gem || '')).join(',');
    if (ck !== S.cachesKey) { S.cachesKey = ck; s.ca = w.caches.map((q) => [q.id, r2(q.x), r2(q.z), q.gem || 0]); }
    // what happened (sounds, hits, effects)
    s.ev = evs.map((e) => { const o = {}; for (const [k, v] of Object.entries(e)) o[k] = typeof v === 'number' ? r2(v) : v; return o; });
    return s;
  }

  /** The host ends the game for everyone. */
  close() {
    for (const L of this.links.values()) { try { L.link.send({ t: 'bye', why: 'The host closed the game.' }); L.link.close(); } catch (e) { /* ignore */ } }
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
    this.status = 'Connecting…'; this.onChange();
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
    this.status = 'Connected. Waiting for the host…';
    link.onmessage = (m) => this.onMessage(m);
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
      case 's': if (this.inGame) this.applySnapshot(m); break;
      case 'err': G.ui.toast(m.m, '', 1.2); G.sfx('warning'); break;
      case 'over': if (this.inGame) { this.inGame = false; G.world.over = { ...m.over, reason: m.over.reason === 'quit' ? 'host' : m.over.reason, why: m.over.reason === 'quit' ? 'The host ended the game.' : '', gems: (m.over.per && m.over.per[this.pid] && m.over.per[this.pid].gems) || {}, items: (m.over.per && m.over.per[this.pid] && m.over.per[this.pid].items) || [] }; } break;
      default: break;
    }
  }

  lost() {
    const G = this.game, why = this.byeWhy || 'The connection to the host was lost.';
    this.link = null;
    if (this.inGame && G.world && !G.world.over) {
      this.inGame = false;
      G.world.over = { reason: 'host', why, wave: G.world.wave, kills: G.world.kills, gems: { ...G.world.run.gems }, time: G.world.t, region: G.world.region.id, difficulty: G.world.difficulty, coop: true };
    } else if (!this.inGame) { G.ui.toast('Disconnected', why, 4); G.leaveCoop(true); }
  }

  // send the hero as it is now first: gems, items and skills may have changed since joining (an earlier run in this session) (v14 fix)
  setReady(v) { this.ready = v; if (this.link) { if (v) this.sendMe(); this.link.send({ t: 'ready', ready: v }); } this.onChange(); }
  sendMe() { const P = this.game.profile; if (this.link) this.link.send({ t: 'me', classId: P.classId, profile: publicProfile(P), name: P.name }); }

  start(m) {
    const G = this.game;
    this.inGame = true; this.ready = false;
    const players = m.players.map((p) => (p.pid === m.you ? { ...p, profile: G.profile } : p));
    G.beginRun({ players, seed: m.seed, regionId: m.region, difficulty: m.difficulty, extraEnch: m.xe || {}, rogue: m.ro !== 0, me: m.you, coop: true, remote: true });
    this.looks = new Map();
    this.snapAt = 0;
  }

  /** Inputs go to the host 20 times a second (and at once when a skill or dash is pressed). */
  sendInput(inp, dt) {
    if (!this.link || !this.inGame) return;
    this.inT -= dt;
    const one = inp.dash || inp.aura || inp.stance || inp.skill.some(Boolean) || (inp.potion && inp.potion.some(Boolean));
    const key = `${r2(inp.mx)},${r2(inp.mz)},${inp.autoAttack}`;
    if (!one && this.inT > 0) return;
    if (!one && key === this.lastIn && this.inT > -0.5) return; // nothing changed: a keep-alive every half second is enough
    this.inT = 0.05; this.lastIn = key;
    this.link.send({ t: 'in', mx: r2(inp.mx), mz: r2(inp.mz), aa: inp.autoAttack, dash: inp.dash ? 1 : 0, sk: [0, 1, 2, 3].map((i) => (inp.skill[i] ? 1 : 0)), pt: [0, 1].map((i) => (inp.potion && inp.potion[i] ? 1 : 0)), au: inp.aura ? 1 : 0, st: inp.stance ? 1 : 0 });
  }

  command(c, a) { if (this.link) this.link.send({ t: 'cmd', c, a }); }
  pickLevel(c) { if (this.link) this.link.send({ t: 'lp', c }); }

  /* ---------------------------------------------------------- the picture from the host */

  applySnapshot(s) {
    const G = this.game, w = G.world, now = performance.now() / 1000;
    const dtSnap = this.snapAt ? Math.min(0.5, Math.max(0.02, now - this.snapAt)) : 0.066;
    this.snapAt = now;
    w.t = s.tm; w.wave = s.wv;
    const ws = w.waveState;
    ws.phase = s.ws.ph; ws.timer = s.ws.tm; ws.queue = { length: s.ws.q }; ws.cur = s.ws.cur ? { pattern: s.ws.cur } : null;
    ws.next = s.ws.nx ? { wave: s.ws.nx.w, pattern: s.ws.nx.p, boss: s.ws.nx.b } : null;
    w.gates.forEach((g, i) => { g.active = s.ga[i] === '1'; });
    w.cavern.hp = s.cv[0]; w.cavern.maxHp = s.cv[1];
    w.buff = s.bf ? { name: s.bf.n, color: s.bf.c, until: s.bf.u } : null;
    w.kills = s.kl;
    // heroes
    const seen = new Set();
    if (s.mi) { // minions: keep the same objects so they move smoothly
      const keep = new Map();
      for (const [id, owner, kind, x, z, face, hp, maxHp, fl, cls, r, nm] of s.mi) { const m = w.minions.get(id) || { id }; Object.assign(m, { owner, kind, x, z, face, hp, maxHp, decoy: !!(fl & 1), moving: fl & 2 ? 1 : 0, down: !!(fl & 4), classId: cls || null, r: r || 0.4, name: nm || null, merc: String(kind).startsWith('merc:') }); keep.set(id, m); }
      w.minions = keep;
    }
    for (const [pid, x, z, face, hp, maxHp, level, xp, dead, inv, dash, resp, au] of s.h) {
      const P = w.players.get(pid);
      if (!P) continue;
      seen.add(pid);
      const h = P.hero;
      P.run.wave = s.wv;
      h.hp = hp; h.maxHp = maxHp; h.level = level; h.xp = xp; h.invuln = inv ? 0.5 : 0; h.dashT = dash ? 0.1 : 0; h.respawn = resp; h.aura = au || null; h.auraOn = !!au;
      if (pid === w.me) {
        // our own hero moves at once on this device: only pull it back when it has drifted
        const err = Math.hypot(x - h.x, z - h.z);
        if (dead !== (h.dead ? 1 : 0) || err > 2.5) { h.x = x; h.z = z; }
        else if (!h.moving) { h.x += (x - h.x) * 0.3; h.z += (z - h.z) * 0.3; }
        else { h.x += (x - h.x) * 0.05; h.z += (z - h.z) * 0.05; }
        h.dead = !!dead;
        if (h.dead) h.face = face;
      } else {
        h.dead = !!dead;
        this.track(h, x, z, face, dtSnap);
      }
    }
    for (const pid of [...w.players.keys()]) if (!seen.has(pid) && pid !== w.me) w.removePlayer(pid);
    // me
    const R = w.run;
    R.gold = s.me.g; R.stones = s.me.st; R.gems = s.me.gm || {}; R.kills = s.me.k;
    w.hero.cd = s.me.cd || {};
    if (s.me.mn) { w.hero.mana = s.me.mn[0]; w.hero.maxMana = s.me.mn[1]; }
    if (s.me.ar) { w.hero.auraId = s.me.ar[0] || null; w.hero.reserve = s.me.ar[1] || 0; }
    w.lvMe = s.me.lc || null; w.lvTakenMe = s.me.lt || [];
    if (s.me.fl) { w.hero.flask = { hp: s.me.fl[0], mana: s.me.fl[1] }; w.hero.potCd = s.me.fl[2]; w.hero.shield = s.me.fl[3]; }
    if (s.me.ac) w.P.attack = s.me.ac;
    // monsters
    for (const [id, type, maxHp, r, scale, boss, elite, speed, ench] of s.en || []) {
      const def = G.data.monsters[type];
      if (!def) continue;
      w.enemies.set(id, { id, def, type, maxHp, hp: maxHp, r, scale, boss: !!boss, elite: !!elite, speed, ench: ench || null, x: NaN, z: NaN, face: 0, moving: 0, frozenUntil: 0, slowUntil: 0, stunUntil: 0, markUntil: 0, burnUntil: 0, shockUntil: 0, weakUntil: 0, disruptUntil: 0, windup: 0, windupMax: 0, flash: 0, armour: def.armour || 0 });
    }
    const live = new Set();
    for (const [id, x, z, face, hp, fl, mv, wf] of s.e) {
      const e = w.enemies.get(id);
      if (!e) continue;
      live.add(id);
      e.hp = hp; e.moving = mv;
      e.frozenUntil = fl & 1 ? w.t + 1 : 0; e.slowUntil = fl & 2 ? w.t + 1 : 0; e.stunUntil = fl & 4 ? w.t + 1 : 0; e.markUntil = fl & 8 ? w.t + 1 : 0;
      e.burnUntil = fl & 16 ? w.t + 1 : 0; e.burnFlag = !!(fl & 16); e.shockUntil = fl & 32 ? w.t + 1 : 0; e.weakUntil = fl & 64 ? w.t + 1 : 0; e.disruptUntil = fl & 128 ? w.t + 1 : 0; e.poisonFlag = !!(fl & 256); e.carry = fl & 512 ? (e.carry || 'gem') : null;
      e.windupMax = 1; e.windup = wf > 0 ? 1 - wf : 0;
      if (Number.isNaN(e.x)) { e.x = x; e.z = z; e.face = face; e.nx = x; e.nz = z; e.vx = 0; e.vz = 0; e.nface = face; }
      else this.track(e, x, z, face, dtSnap);
    }
    for (const id of [...w.enemies.keys()]) if (!live.has(id)) w.enemies.delete(id);
    // towers
    for (const o of s.tf || []) {
      const old = w.towers.get(o.id);
      const t = w.makeTower(o);
      w.recalcTower(t, true);
      if (old) { t.hp = old.hp; t.aim = old.aim; t.flash = old.flash; w.towers.set(t.id, t); }
      else w.placeTower(t);
    }
    const tl = new Set();
    for (const [id, hp, aim] of s.tw) { const t = w.towers.get(id); if (!t) continue; tl.add(id); t.hp = hp; t.aim = aim; }
    for (const t of [...w.towers.values()]) if (!tl.has(t.id)) { w.towers.delete(t.id); const k = t.j * w.N + t.i; w.cells[k] = 0; w.towerAt[k] = 0; }
    // projectiles
    for (const [id, look] of s.pn || []) this.looks.set(id, look);
    const projs = [], old = new Map(w.projs.map((p) => [p.id, p]));
    for (const row of s.p) {
      const id = row[0], look = this.looks.get(id);
      if (!look) continue;
      let p = old.get(id);
      if (!p) {
        p = { id, kind: look.k, model: look.m || null, color: look.c || '#ffffff', size: look.z, scale: look.s, spin: look.sp || null, bob: look.b || null, owner: look.o, t: look.t0 || 0, y: 1 };
        if (look.k === 'lob') Object.assign(p, { sx: look.sx, sz: look.sz, sy: look.sy, ex: look.ex, ez: look.ez, dur: look.du, arc: look.ar, x: look.sx, z: look.sz, y: look.sy });
      }
      if (look.k !== 'lob') { const [, x, y, z, vx, vz] = row; if (p.x === undefined || Math.hypot(p.x - x, p.z - z) > 1.2) { p.x = x; p.z = z; } else { p.x += (x - p.x) * 0.5; p.z += (z - p.z) * 0.5; } p.y = y; p.vx = vx; p.vz = vz; }
      projs.push(p);
    }
    w.projs = projs;
    const liveP = new Set(s.p.map((row) => row[0]));
    for (const id of this.looks.keys()) if (!liveP.has(id)) this.looks.delete(id);
    // grounds
    if (s.gr) w.grounds = s.gr.map(([x, z, r, dur, t, kind]) => ({ x, z, r, dur, t, kind }));
    if (s.ca) w.caches = s.ca.map(([id, x, z, gem]) => ({ id, x, z, gem: gem || null }));
    // my drops
    const dOld = new Map(w.drops.map((d) => [d.id, d]));
    w.drops = s.d.map(([id, mat, amount, x, z, age]) => { const d = dOld.get(id) || { id, mat, amount, x, z, age }; d.tx = x; d.tz = z; d.age = age; if (!dOld.has(id)) { d.x = x; d.z = z; } return d; });
    // events
    this.events = (this.events || []).concat(s.ev || []);
  }

  /** Smooth movement for things the host moves: aim at where it is now plus where it is heading. */
  track(o, x, z, face, dtSnap) {
    if (o.nx !== undefined) { o.vx = (x - o.nx) / dtSnap; o.vz = (z - o.nz) / dtSnap; if (Math.hypot(o.vx, o.vz) > 20) { o.vx = 0; o.vz = 0; } }
    o.nx = x; o.nz = z; o.nface = face; o.age = 0;
    if (o.x === undefined || Number.isNaN(o.x) || Math.hypot(o.x - x, o.z - z) > 4) { o.x = x; o.z = z; o.face = face; }
  }

  /** Every frame on the joined device: move things smoothly, our hero by our own input. */
  advance(dt, inp) {
    const w = this.game.world;
    if (!w) return;
    const k = Math.min(1, dt * 12);
    const step = (o) => {
      if (o.nx === undefined) return;
      o.age = (o.age || 0) + dt;
      const lead = Math.min(o.age, 0.12);
      const tx = o.nx + (o.vx || 0) * lead, tz = o.nz + (o.vz || 0) * lead;
      o.x += (tx - o.x) * k; o.z += (tz - o.z) * k;
      if (o.nface !== undefined) { let d = o.nface - o.face; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; o.face += d * Math.min(1, dt * 14); }
    };
    for (const e of w.enemies.values()) step(e);
    for (const P of w.players.values()) if (P.pid !== w.me) step(P.hero);
    for (const p of w.projs) {
      p.t += dt;
      if (p.kind === 'lob') { const q = Math.min(1, p.t / p.dur); p.x = p.sx + (p.ex - p.sx) * q; p.z = p.sz + (p.ez - p.sz) * q; p.y = p.sy * (1 - q) + 0.2 * q + p.arc * 4 * q * (1 - q); }
      else if (p.vx !== undefined) { p.x += p.vx * dt; p.z += p.vz * dt; }
    }
    for (const g of w.grounds) g.t += dt;
    for (const d of w.drops) { if (d.tx !== undefined) { d.x += (d.tx - d.x) * k; d.z += (d.tz - d.z) * k; } d.age += dt; }
    if (w.buff && w.t >= w.buff.until) w.buff = null;
    w.t += dt;
    // our own hero: move it here at once (the host agrees, give or take)
    const h = w.hero, P = w.P;
    if (h.dead) { h.moving = false; return; }
    if (h.pdash > 0) { h.pdash -= dt; w.moveCircle(h, h.pdx * dt, h.pdz * dt, false); return; }
    const ml = Math.hypot(inp.mx, inp.mz);
    h.moving = ml > 0.05;
    if (h.moving) {
      const sp = P.stats.moveSpeed * Math.min(1, ml);
      w.moveCircle(h, (inp.mx / ml) * sp * dt, (inp.mz / ml) * sp * dt, false);
      h.face = Math.atan2(inp.mz, inp.mx);
    }
    if (inp.dash && !(h.cd.dash > 0)) {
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

