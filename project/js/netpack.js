/** Co-op movement packets (v26): positions as small binary messages, each short enough for one network packet (about 1,150 bytes).
 *  They travel on a channel where a lost or late one is simply forgotten: the next is a twentieth of a second away.
 *  Kinds: 1 the main packet (time, heroes, cavern, your own mana and flasks), 2 monsters, 3 minions, 4 shots, 5 towers. */
const LIMIT = 1150, TAU = Math.PI * 2;
export const KIND = { main: 1, enemies: 2, minions: 3, projs: 4, towers: 5 };
const i16 = (v) => Math.max(-32768, Math.min(32767, Math.round(v * 100)));
const ang8 = (a) => Math.round((((a % TAU) + TAU) % TAU) / TAU * 256) & 255, ang16 = (a) => Math.round((((a % TAU) + TAU) % TAU) / TAU * 65536) & 65535;
const un8 = (b) => { const a = (b / 256) * TAU; return a > Math.PI ? a - TAU : a; }, un16 = (b) => { const a = (b / 65536) * TAU; return a > Math.PI ? a - TAU : a; };

export class Writer {
  constructor() { this.b = new ArrayBuffer(4096); this.v = new DataView(this.b); this.n = 0; }
  need(k) { if (this.n + k > this.b.byteLength) { const b = new ArrayBuffer(this.b.byteLength * 2); new Uint8Array(b).set(new Uint8Array(this.b)); this.b = b; this.v = new DataView(b); } }
  u8(x) { this.need(1); this.v.setUint8(this.n, x); this.n += 1; return this; }
  u16(x) { this.need(2); this.v.setUint16(this.n, x); this.n += 2; return this; }
  i16(x) { this.need(2); this.v.setInt16(this.n, i16(x)); this.n += 2; return this; }
  u32(x) { this.need(4); this.v.setUint32(this.n, x >>> 0); this.n += 4; return this; }
  f32(x) { this.need(4); this.v.setFloat32(this.n, x); this.n += 4; return this; }
  var(x) { while (x > 127) { this.u8((x & 127) | 128); x = Math.floor(x / 128); } return this.u8(x); }
  done() { return this.b.slice(0, this.n); }
}
class Reader {
  constructor(b) { this.v = new DataView(b); this.n = 0; }
  get more() { return this.n < this.v.byteLength; }
  u8() { return this.v.getUint8(this.n++); }
  u16() { this.n += 2; return this.v.getUint16(this.n - 2); }
  i16() { this.n += 2; return this.v.getInt16(this.n - 2) / 100; }
  u32() { this.n += 4; return this.v.getUint32(this.n - 4); }
  f32() { this.n += 4; return this.v.getFloat32(this.n - 4); }
  var() { let x = 0, m = 1, b; do { b = this.u8(); x += (b & 127) * m; m *= 128; } while (b & 128); return x; }
}

/** What a row looks like on the wire; also used to see whether a thing changed since it was last sent. */
const ROW = {
  [KIND.enemies]: { put: (w, r) => { w.i16(r.x).i16(r.z).u8(ang8(r.f)).u16(r.hp).u16(r.fl); if (r.fl & 2048) w.u8(Math.round(r.wf * 255)); }, get: (d) => { const r = { x: d.i16(), z: d.i16(), f: un8(d.u8()), hp: d.u16() / 65535, fl: d.u16(), wf: 0 }; if (r.fl & 2048) r.wf = d.u8() / 255; return r; } },
  [KIND.projs]: { put: (w, r) => { w.i16(r.x).i16(r.z).u8(Math.max(0, Math.min(255, Math.round(r.y * 20)))).i16(r.vx).i16(r.vz); }, get: (d) => ({ x: d.i16(), z: d.i16(), y: d.u8() / 20, vx: d.i16(), vz: d.i16() }) },
  [KIND.towers]: { put: (w, r) => { w.f32(r.hp).u16(ang16(r.aim)); }, get: (d) => ({ hp: d.f32(), aim: un16(d.u16()) }) },
};
ROW[KIND.minions] = ROW[KIND.enemies];

/** Rows ({ id, ... }, ids rising) as one or more packets. */
export function packRows(kind, t, rows) {
  const out = []; let w = null, last = 0;
  for (const r of rows) {
    if (!w || w.n > LIMIT - 20) { if (w) out.push(w.done()); w = new Writer(); w.u8(kind).f32(t); last = 0; }
    w.var(r.id - last); last = r.id; ROW[kind].put(w, r);
  }
  if (w) out.push(w.done());
  return out;
}

/** Things that did not change are not sent again: a changed one goes out in three packets running (in case one is lost), then once in a while. */
export class Changes {
  constructor(refresh = 10) { this.m = new Map(); this.refresh = refresh; this.tick = 0; }
  pick(kind, rows) {
    this.tick++; const out = [], W = this.w || (this.w = new Writer()), seen = this.m, next = new Map();
    for (const r of rows) {
      W.n = 0; ROW[kind].put(W, r);
      let sig = ''; for (let i = 0; i < W.n; i++) sig += String.fromCharCode(W.v.getUint8(i));
      const o = seen.get(r.id) || { sig: null, left: 0 };
      if (o.sig !== sig) { o.sig = sig; o.left = 3; }
      if (o.left > 0) { o.left--; out.push(r); } else if ((r.id + this.tick) % this.refresh === 0) out.push(r);
      next.set(r.id, o);
    }
    this.m = next;
    return out;
  }
}

/** The main packet. heroes: [{ n (player number), x, z, f, hp, fl }]; me: { mana, hp flask, mana flask, potion wait, shield, reserve, ack, age }. */
export function packMain(t, caverns, heroes, me) {
  const w = new Writer(); w.u8(KIND.main).f32(t).u8(caverns.length); for (const c of caverns) w.f32(c); w.u8(heroes.length); // (v39: one or more defended points)
  for (const h of heroes) w.u8(h.n).i16(h.x).i16(h.z).u8(ang8(h.f)).f32(h.hp).u8(h.fl);
  w.f32(me.mana).f32(me.fh).f32(me.fm).f32(me.pot).f32(me.shield).f32(me.reserve).u32(me.ack).u16(Math.min(65535, me.age));
  return w.done();
}

export function unpack(buf) {
  const d = new Reader(buf), kind = d.u8(), t = d.f32();
  if (kind === KIND.main) {
    const o = { kind, t, caverns: [], heroes: [] }; for (let k = d.u8(); k > 0; k--) o.caverns.push(d.f32());
    for (let k = d.u8(); k > 0; k--) o.heroes.push({ n: d.u8(), x: d.i16(), z: d.i16(), f: un8(d.u8()), hp: d.f32(), fl: d.u8() });
    o.me = { mana: d.f32(), fh: d.f32(), fm: d.f32(), pot: d.f32(), shield: d.f32(), reserve: d.f32(), ack: d.u32(), age: d.u16() };
    return o;
  }
  const R = ROW[kind]; if (!R) return null;
  const rows = []; let id = 0;
  while (d.more) { id += d.var(); rows.push(Object.assign(R.get(d), { id })); }
  return { kind, t, rows };
}

/** Where a thing was at time t, from its last few reported places (s: [[t, x, z, face], ...]); a little ahead of the last one if need be. */
export function sampleAt(s, t, out) {
  const n = s.length; let a = s[n - 1], b = null;
  if (t < a[0]) { let i = n - 1; while (i > 0 && s[i - 1][0] > t) i--; b = s[i]; a = i > 0 ? s[i - 1] : s[0]; }
  if (b && b !== a) {
    const u = Math.max(0, Math.min(1, (t - a[0]) / Math.max(1e-4, b[0] - a[0])));
    let q = b[3] - a[3]; while (q > Math.PI) q -= TAU; while (q < -Math.PI) q += TAU;
    out.x = a[1] + (b[1] - a[1]) * u; out.z = a[2] + (b[2] - a[2]) * u; out.f = a[3] + q * u; return out;
  }
  let x = a[1], z = a[2];
  if (n > 1 && t > a[0]) { const p = s[n - 2], g = a[0] - p[0], lead = Math.min(t - a[0], 0.12); if (g > 0 && g < 0.2) { x += ((a[1] - p[1]) / g) * lead; z += ((a[2] - p[2]) / g) * lead; } }
  out.x = x; out.z = z; out.f = a[3]; return out;
}
/** A new place for the list. After a pause without news the thing stood still, so it starts moving only now, not long ago. */
export function addSample(s, t, x, z, f, tick) {
  const l = s[s.length - 1];
  if (l) {
    if (t <= l[0]) return;
    if (Math.hypot(x - l[1], z - l[2]) > 4) s.length = 0; // carried off or thrown: do not slide across the map
    else if (t - l[0] > tick * 2.6) s.push([t - tick, l[1], l[2], l[3]]);
  }
  s.push([t, x, z, f]); while (s.length > 8) s.shift();
}
