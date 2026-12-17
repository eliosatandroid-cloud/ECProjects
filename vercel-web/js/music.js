// Background music: plays the .mid files of data/music with a tiny built-in synthesizer (Web Audio), looping.
// A terrain file names its music ("music": "woods_loop.mid"); terrains without one are simply silent.

let ctx = null, master = null, comp = null;
let cur = null; // the playing track {url, gain, timer, stopped}
const cache = new Map(); // url -> parsed song (or a promise)
let volume = 0.5, enabled = true, wanted = null;

/* ----------------------------------------------------------- MIDI parser */

/** Parse a standard MIDI file into notes with times in seconds: {t, d, n, v, ch, prog, drum}. */
export function parseMidi(buf) {
  const u = new Uint8Array(buf);
  let p = 0;
  const r32 = () => ((u[p++] << 24) | (u[p++] << 16) | (u[p++] << 8) | u[p++]) >>> 0;
  const r16 = () => (u[p++] << 8) | u[p++];
  const vlq = () => { let v = 0, b; do { b = u[p++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80 && p < u.length); return v; };
  if (r32() !== 0x4d546864) throw new Error('not a MIDI file');
  const hl = r32(); r16(); const ntr = r16(); const div = r16(); p = 8 + hl;
  const tempos = [{ tick: 0, us: 500000 }];
  const raw = [];
  let endTick = 0;
  for (let t = 0; t < ntr && p < u.length; t++) {
    if (r32() !== 0x4d54726b) break;
    const len = r32(); const end = p + len;
    let tick = 0, status = 0, name = '';
    const prog = new Array(16).fill(0);
    const on = new Map();
    while (p < end) {
      tick += vlq();
      let b = u[p];
      if (b >= 0x80) { status = b; p++; }
      if (status === 0xff) {
        const type = u[p++]; const l = vlq();
        if (type === 0x51 && l === 3) tempos.push({ tick, us: (u[p] << 16) | (u[p + 1] << 8) | u[p + 2] });
        else if (type === 0x03) name = String.fromCharCode(...u.slice(p, p + l));
        p += l;
        if (type === 0x2f) break;
      } else if (status === 0xf0 || status === 0xf7) { p += vlq(); } else {
        const hi = status & 0xf0, ch = status & 0x0f;
        if (hi === 0xc0) { prog[ch] = u[p++]; } else if (hi === 0xd0) { p++; } else {
          const a = u[p++], v = u[p++];
          const key = ch * 128 + a;
          if (hi === 0x90 && v > 0) { on.set(key, { tick, v, prog: prog[ch] }); }
          else if (hi === 0x80 || (hi === 0x90 && v === 0)) {
            const o = on.get(key);
            if (o) { raw.push({ a: o.tick, b: tick, n: a, v: o.v, ch, prog: o.prog, name }); on.delete(key); }
          }
        }
      }
      endTick = Math.max(endTick, tick);
    }
    p = end;
  }
  tempos.sort((x, y) => x.tick - y.tick);
  // tick -> seconds through the tempo map
  const secs = (tick) => {
    let s = 0, lastTick = 0, us = 500000;
    for (const tp of tempos) {
      if (tp.tick >= tick) break;
      s += ((tp.tick - lastTick) * us) / div / 1e6;
      lastTick = tp.tick; us = tp.us;
    }
    return s + ((tick - lastTick) * us) / div / 1e6;
  };
  const notes = raw.map((o) => {
    const t = secs(o.a);
    return { t, d: Math.max(0.03, secs(o.b) - t), n: o.n, v: o.v / 127, prog: o.prog, drum: o.ch === 9 || /perc|drum/i.test(o.name) };
  }).sort((x, y) => x.t - y.t);
  return { notes, length: Math.max(1, secs(endTick)) };
}

/* ----------------------------------------------------------------- synth */

const freq = (n) => 440 * Math.pow(2, (n - 69) / 12);

let noiseBuf = null;
function noise() {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** Instrument recipe for a General MIDI program number. */
function patch(prog) {
  if (prog >= 32 && prog < 40) return { w: 'triangle', a: 0.01, r: 0.12, lp: 700, g: 1.1 }; // bass
  if (prog === 45 || (prog >= 24 && prog < 32) || (prog >= 104 && prog < 112) || prog < 8) return { w: 'triangle', a: 0.004, r: 0.1, lp: 3500, g: 0.9, pluck: 0.35 }; // plucked / keys
  if (prog >= 8 && prog < 16) return { w: 'sine', a: 0.003, r: 0.4, lp: 6000, g: 0.8, pluck: 0.6 }; // bells
  if (prog >= 40 && prog < 56) return { w: 'sawtooth', a: 0.12, r: 0.25, lp: 1800, g: 0.5 }; // strings
  if (prog >= 56 && prog < 72) return { w: 'sawtooth', a: 0.07, r: 0.15, lp: 1500, g: 0.55 }; // brass / reeds
  if (prog >= 72 && prog < 80) return { w: 'sine', a: 0.05, r: 0.12, lp: 5000, g: 0.9 }; // flutes
  if (prog >= 88 && prog < 104) return { w: 'sawtooth', a: 0.25, r: 0.4, lp: 1400, g: 0.4 }; // pads
  return { w: 'triangle', a: 0.02, r: 0.15, lp: 3000, g: 0.8 };
}

function voice(dest, t, d, note) {
  if (note.drum) return drum(dest, t, note);
  const pt = patch(note.prog);
  const o = ctx.createOscillator();
  o.type = pt.w;
  o.frequency.value = freq(note.n);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = pt.lp;
  const g = ctx.createGain();
  const peak = 0.16 * note.v * pt.g;
  const hold = Math.max(0.05, d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + pt.a);
  if (pt.pluck) g.gain.exponentialRampToValueAtTime(peak * 0.25, t + Math.min(hold, pt.pluck));
  g.gain.setValueAtTime(pt.pluck && hold > pt.pluck ? peak * 0.25 : peak, t + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + hold + pt.r);
  o.connect(f); f.connect(g); g.connect(dest);
  o.start(t); o.stop(t + hold + pt.r + 0.05);
}

function drum(dest, t, note) {
  const k = note.n, v = note.v;
  const g = ctx.createGain();
  g.connect(dest);
  if (k <= 36 || (k >= 41 && k <= 50 && k !== 42 && k !== 44 && k !== 46)) { // kick / toms: sine dropping in pitch
    const o = ctx.createOscillator(); o.type = 'sine';
    const f0 = k <= 36 ? 120 : 70 + (k - 41) * 14;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.4, t + 0.18);
    g.gain.setValueAtTime(0.45 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (k <= 36 ? 0.22 : 0.3));
    o.connect(g); o.start(t); o.stop(t + 0.35);
  } else if (k >= 74 && k <= 77) { // woodblock / claves: short high blip
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = k === 75 ? 1900 : k === 76 ? 1250 : 900;
    g.gain.setValueAtTime(0.3 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g); o.start(t); o.stop(t + 0.1);
  } else { // snare, hats, sticks: filtered noise
    const s = ctx.createBufferSource(); s.buffer = noise();
    const f = ctx.createBiquadFilter();
    const hat = k === 42 || k === 44 || k === 46;
    f.type = hat ? 'highpass' : 'bandpass'; f.frequency.value = hat ? 7000 : k === 37 ? 2200 : 1800;
    const len = hat ? 0.05 : k === 37 ? 0.04 : 0.16;
    g.gain.setValueAtTime(0.3 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); s.start(t, Math.random() * 0.5, len + 0.02);
  }
}

/* ---------------------------------------------------------------- player */

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  comp = ctx.createDynamicsCompressor();
  master = ctx.createGain();
  master.gain.value = enabled ? volume : 0;
  comp.connect(master); master.connect(ctx.destination);
  return ctx;
}

function load(url) {
  if (!cache.has(url)) {
    cache.set(url, (window.__ASSETS && window.__ASSETS[url] ? Promise.resolve(Uint8Array.from(atob(window.__ASSETS[url]), (c) => c.charCodeAt(0)).buffer) : fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })).then(parseMidi).catch((e) => { cache.delete(url); console.warn('music:', url, e.message); return null; }));
  }
  return cache.get(url);
}

function stopTrack(tr) {
  if (!tr || tr.stopped) return;
  tr.stopped = true;
  clearInterval(tr.timer);
  try { tr.gain.gain.cancelScheduledValues(ctx.currentTime); tr.gain.gain.setValueAtTime(tr.gain.gain.value, ctx.currentTime); tr.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1); } catch (e) { /* ignore */ }
  setTimeout(() => { try { tr.gain.disconnect(); } catch (e) { /* ignore */ } }, 1500);
}

async function begin(url) {
  const song = await load(url);
  if (!song || wanted !== url || !ensureCtx()) return;
  if (cur && cur.url === url && !cur.stopped) return;
  stopTrack(cur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.5);
  gain.connect(comp);
  const tr = { url, gain, stopped: false, timer: 0 };
  let start = ctx.currentTime + 0.15, i = 0;
  tr.timer = setInterval(() => {
    if (ctx.state !== 'running') { start = Math.max(start, ctx.currentTime + 0.1); return; }
    const horizon = ctx.currentTime + 0.35;
    while (i < song.notes.length && start + song.notes[i].t < horizon) {
      const n = song.notes[i++];
      voice(gain, Math.max(ctx.currentTime, start + n.t), n.d, n);
    }
    if (i >= song.notes.length && horizon >= start + song.length) { start += song.length; i = 0; }
  }, 60);
  cur = tr;
}

/** Play the music of a file in data/music (null stops). Safe to call before the first click: it starts once audio is allowed. */
export function play(file) {
  const url = file ? `data/music/${encodeURIComponent(file)}` : null; // relative: works from any folder, offline file and PWA alike
  wanted = url;
  if (!url) { if (ctx) stopTrack(cur); cur = null; return; }
  if (cur && cur.url === url && !cur.stopped) return;
  if (ctx || unlocked) begin(url); // otherwise wait for the first click/key (browsers block audio before that)
}

let unlocked = false;
function unlock() {
  unlocked = true;
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume();
  if (wanted && !(cur && cur.url === wanted && !cur.stopped)) begin(wanted);
}
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { passive: true });

export function setVolume(v) { volume = Math.min(1, Math.max(0, v)); if (master) master.gain.value = enabled ? volume : 0; }
export function setEnabled(on) { enabled = !!on; if (master) master.gain.value = enabled ? volume : 0; }
