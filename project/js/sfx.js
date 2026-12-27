// Sound effects: small synthesized sounds (Web Audio, no files needed) plus optional files from data/sounds.
// A skill names its sound with "sound": a built-in name below, a file such as "my_swing.ogg" in data/sounds, or "none".

let ctx = null, master = null, noiseBuf = null;
let volume = 0.6, enabled = true;
let lx = 0, lz = 0; // listener (the local player) for distance fading
const recent = new Map(); // name -> [times] to keep floods of the same sound down
const files = new Map(); // file name -> AudioBuffer | Promise | null
let assetBase = '';

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  master = ctx.createGain();
  master.gain.value = enabled ? volume : 0;
  master.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

// browsers only start audio after the player clicked or pressed a key
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { if (ensure() && ctx.state === 'suspended') ctx.resume(); }, { capture: true });

export function setVolume(v) { volume = Math.min(1, Math.max(0, v)); if (master) master.gain.value = enabled ? volume : 0; }
export function setEnabled(on) { enabled = !!on; if (master) master.gain.value = enabled ? volume : 0; }
export function setListener(x, z) { lx = x; lz = z; }

/* ------------------------------------------------------------ building blocks */

/** Filtered noise with an envelope; the filter frequency glides from f0 to f1. */
function noise(out, t, { dur = 0.2, type = 'bandpass', f0 = 1000, f1 = f0, q = 1, gain = 0.5, attack = 0.005, curve = 1, loop = false }) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = loop;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur * curve);
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 0.5, dur + 0.05);
}

/** A tone gliding from f0 to f1 with a quick attack and an exponential fade. */
function tone(out, t, { type = 'sine', f0 = 440, f1 = f0, dur = 0.2, gain = 0.3, attack = 0.005 }) {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.05);
}

const rnd = (a, b) => a + Math.random() * (b - a);

/* ------------------------------------------------------------- the sounds */

/** Built-in sounds. Each gets (output node, start time, pitch variation 0.9..1.1). */
export const SOUNDS = {
  swing: (o, t, p) => noise(o, t, { dur: 0.2, f0: 500 * p, f1: 2600 * p, q: 1.4, gain: 0.45, attack: 0.04 }),
  swing_heavy: (o, t, p) => { noise(o, t, { dur: 0.34, f0: 260 * p, f1: 1300 * p, q: 1.2, gain: 0.6, attack: 0.08 }); tone(o, t + 0.05, { f0: 90 * p, f1: 60, dur: 0.25, gain: 0.15, attack: 0.05 }); },
  slash_magic: (o, t, p) => { noise(o, t, { dur: 0.22, f0: 700 * p, f1: 3000 * p, q: 1.5, gain: 0.35, attack: 0.03 }); tone(o, t, { type: 'triangle', f0: 700 * p, f1: 1500 * p, dur: 0.3, gain: 0.12 }); tone(o, t + 0.04, { f0: 1400 * p, f1: 2200 * p, dur: 0.25, gain: 0.07 }); },
  stab: (o, t, p) => noise(o, t, { dur: 0.1, f0: 1600 * p, f1: 900 * p, q: 2, gain: 0.4, attack: 0.01 }),
  bow: (o, t, p) => { tone(o, t, { type: 'triangle', f0: 240 * p, f1: 170 * p, dur: 0.16, gain: 0.3 }); noise(o, t, { dur: 0.04, type: 'highpass', f0: 2500, gain: 0.25 }); noise(o, t + 0.02, { dur: 0.22, f0: 3200 * p, f1: 1800 * p, q: 6, gain: 0.08, attack: 0.02 }); },
  cast: (o, t, p) => { tone(o, t, { f0: 320 * p, f1: 900 * p, dur: 0.28, gain: 0.18, attack: 0.03 }); noise(o, t, { dur: 0.3, f0: 4000, f1: 6000, q: 3, gain: 0.08, attack: 0.05 }); },
  fire: (o, t, p) => { noise(o, t, { dur: 0.45, type: 'lowpass', f0: 1800 * p, f1: 400, gain: 0.45, attack: 0.02 }); tone(o, t, { f0: 110 * p, f1: 70, dur: 0.35, gain: 0.15 }); },
  ice: (o, t, p) => { noise(o, t, { dur: 0.25, type: 'highpass', f0: 3500 * p, f1: 6000, gain: 0.2, attack: 0.01 }); tone(o, t, { type: 'triangle', f0: 1300 * p, f1: 2600 * p, dur: 0.2, gain: 0.12 }); tone(o, t + 0.06, { type: 'triangle', f0: 1900 * p, f1: 3100 * p, dur: 0.18, gain: 0.08 }); },
  lightning: (o, t, p) => { for (let i = 0; i < 6; i++) noise(o, t + i * 0.03 + rnd(0, 0.015), { dur: 0.05, type: 'highpass', f0: 2500 * p, f1: 1500, gain: rnd(0.2, 0.4), attack: 0.002 }); tone(o, t, { type: 'sawtooth', f0: 180 * p, f1: 90, dur: 0.2, gain: 0.08 }); },
  rain: (o, t, p) => { noise(o, t, { dur: 1.45, type: 'bandpass', f0: 1500 * p, f1: 1300, q: 0.4, gain: 0.05, attack: 0.55, loop: true }); noise(o, t, { dur: 1.45, type: 'highpass', f0: 5200, f1: 5000, gain: 0.018, attack: 0.55, loop: true }); }, // v75
  thunder: (o, t, p) => { noise(o, t, { dur: 0.08, type: 'highpass', f0: 2000, gain: 0.5, attack: 0.002 }); noise(o, t + 0.02, { dur: 0.9, type: 'lowpass', f0: 900 * p, f1: 80, gain: 0.7, attack: 0.02 }); },
  explosion: (o, t, p) => { noise(o, t, { dur: 0.7, type: 'lowpass', f0: 1400 * p, f1: 90, gain: 0.85, attack: 0.005 }); tone(o, t, { f0: 90 * p, f1: 35, dur: 0.5, gain: 0.45 }); },
  heal: (o, t, p) => { tone(o, t, { f0: 660 * p, dur: 0.5, gain: 0.14, attack: 0.03 }); tone(o, t + 0.08, { f0: 990 * p, dur: 0.5, gain: 0.1, attack: 0.03 }); tone(o, t + 0.16, { f0: 1320 * p, dur: 0.45, gain: 0.07, attack: 0.03 }); },
  summon: (o, t, p) => { tone(o, t, { type: 'sawtooth', f0: 70 * p, f1: 140 * p, dur: 0.6, gain: 0.1, attack: 0.2 }); tone(o, t, { f0: 400 * p, f1: 1200 * p, dur: 0.6, gain: 0.1, attack: 0.25 }); noise(o, t, { dur: 0.6, f0: 2500, f1: 5000, q: 2, gain: 0.08, attack: 0.3 }); },
  spit: (o, t, p) => { noise(o, t, { dur: 0.15, f0: 900 * p, f1: 500, q: 3, gain: 0.35, attack: 0.01 }); tone(o, t, { f0: 300 * p, f1: 160, dur: 0.12, gain: 0.1 }); },
  dash: (o, t, p) => noise(o, t, { dur: 0.25, f0: 1200 * p, f1: 300 * p, q: 0.8, gain: 0.4, attack: 0.02 }),
  hit: (o, t, p) => { noise(o, t, { dur: 0.08, f0: 1300 * p, q: 1, gain: 0.45 }); tone(o, t, { f0: 170 * p, f1: 60, dur: 0.11, gain: 0.35 }); },
  hit_heavy: (o, t, p) => { noise(o, t, { dur: 0.14, type: 'lowpass', f0: 1800 * p, f1: 300, gain: 0.6 }); tone(o, t, { f0: 120 * p, f1: 40, dur: 0.18, gain: 0.5 }); },
  hit_fire: (o, t, p) => { noise(o, t, { dur: 0.22, type: 'lowpass', f0: 2200 * p, f1: 300, gain: 0.4 }); tone(o, t, { f0: 150 * p, f1: 60, dur: 0.1, gain: 0.2 }); },
  hit_ice: (o, t, p) => { tone(o, t, { type: 'triangle', f0: 2400 * p, f1: 1800 * p, dur: 0.12, gain: 0.15 }); noise(o, t, { dur: 0.1, type: 'highpass', f0: 4000, gain: 0.25 }); tone(o, t, { f0: 160 * p, f1: 70, dur: 0.08, gain: 0.2 }); },
  hit_magic: (o, t, p) => { tone(o, t, { type: 'triangle', f0: 900 * p, f1: 500 * p, dur: 0.14, gain: 0.18 }); noise(o, t, { dur: 0.08, f0: 2500 * p, q: 2, gain: 0.25 }); },
  zap: (o, t, p) => { for (let i = 0; i < 3; i++) noise(o, t + i * 0.025, { dur: 0.04, type: 'highpass', f0: 3000 * p, gain: 0.3, attack: 0.002 }); },
  splat: (o, t, p) => { noise(o, t, { dur: 0.15, f0: 700 * p, f1: 300, q: 2, gain: 0.4 }); },
  clang: (o, t, p) => { for (const [f, g] of [[880, 0.16], [1320, 0.1], [2093, 0.07], [2960, 0.04]]) tone(o, t, { type: 'triangle', f0: f * p, f1: f * p * 0.98, dur: 0.45, gain: g, attack: 0.002 }); noise(o, t, { dur: 0.05, type: 'highpass', f0: 3000, gain: 0.3 }); },
  thud: (o, t, p) => { tone(o, t, { f0: 120 * p, f1: 45, dur: 0.18, gain: 0.45 }); noise(o, t, { dur: 0.1, type: 'lowpass', f0: 800, f1: 200, gain: 0.35 }); },
  blade_land: (o, t, p) => { tone(o, t, { type: 'triangle', f0: 1500 * p, f1: 1450 * p, dur: 0.3, gain: 0.08, attack: 0.002 }); tone(o, t, { f0: 110 * p, f1: 50, dur: 0.15, gain: 0.35 }); noise(o, t, { dur: 0.12, type: 'lowpass', f0: 1500, f1: 300, gain: 0.35 }); },
  footstep: (o, t, p) => noise(o, t, { dur: 0.06, type: 'lowpass', f0: 700 * p, f1: 250, gain: 0.18, attack: 0.004 }),
  footstep_heavy: (o, t, p) => { noise(o, t, { dur: 0.16, type: 'lowpass', f0: 500 * p, f1: 90, gain: 0.5 }); tone(o, t, { f0: 60 * p, f1: 32, dur: 0.22, gain: 0.45 }); },
  // v59: the heroes' own steps: a boot (a soft thump, then the sole), and a high heel (a sharp click, then the toe)
  step_boots: (o, t, p) => { noise(o, t, { dur: 0.085, type: 'lowpass', f0: 520 * p, f1: 130, gain: 0.3, attack: 0.004 }); tone(o, t, { f0: 105 * p, f1: 52, dur: 0.075, gain: 0.2 }); noise(o, t + 0.035, { dur: 0.05, f0: 1500 * p, f1: 900, q: 0.8, gain: 0.05, attack: 0.012 }); },
  step_heels: (o, t, p) => { noise(o, t, { dur: 0.02, f0: 1900 * p, f1: 1300, q: 0.9, gain: 0.177, attack: 0.001 }); tone(o, t, { type: 'triangle', f0: 760 * p, f1: 420 * p, dur: 0.045, gain: 0.062, attack: 0.001 }); tone(o, t, { f0: 330 * p, f1: 150, dur: 0.07, gain: 0.068, attack: 0.002 }); tone(o, t + 0.003, { f0: 150 * p, f1: 70, dur: 0.09, gain: 0.039, attack: 0.004 }); noise(o, t + 0.002, { dur: 0.05, type: 'lowpass', f0: 900 * p, f1: 220, gain: 0.068, attack: 0.002 }); noise(o, t + 0.07, { dur: 0.04, type: 'lowpass', f0: 1000 * p, f1: 350, gain: 0.036, attack: 0.005 }); }, // v61: heavier: a hard, low knock with her weight behind it, then the sole
  coin: (o, t, p) => { tone(o, t, { type: 'square', f0: 1320 * p, dur: 0.07, gain: 0.06 }); tone(o, t + 0.07, { type: 'square', f0: 1760 * p, dur: 0.14, gain: 0.06 }); },
  pickup: (o, t, p) => { [523, 659, 784].forEach((f, i) => tone(o, t + i * 0.06, { type: 'triangle', f0: f * p, dur: 0.12, gain: 0.12 })); },
  levelup: (o, t) => { [523, 659, 784, 1047].forEach((f, i) => tone(o, t + i * 0.1, { type: 'triangle', f0: f, dur: 0.35, gain: 0.16, attack: 0.01 })); },
  death: (o, t, p) => { tone(o, t, { type: 'sawtooth', f0: 300 * p, f1: 60, dur: 0.5, gain: 0.12, attack: 0.01 }); noise(o, t, { dur: 0.3, type: 'lowpass', f0: 900, f1: 150, gain: 0.25 }); },
  monster_death: (o, t, p) => { tone(o, t, { type: 'square', f0: 220 * p, f1: 70, dur: 0.25, gain: 0.07 }); noise(o, t, { dur: 0.2, type: 'lowpass', f0: 1200, f1: 200, gain: 0.25 }); },
  roar: (o, t, p) => { // a deep, rough bellow: low saw tones with a rumble and a fading growl
    tone(o, t, { type: 'sawtooth', f0: 110 * p, f1: 62 * p, dur: 1.0, gain: 0.22, attack: 0.08 });
    tone(o, t, { type: 'sawtooth', f0: 165 * p, f1: 90 * p, dur: 0.9, gain: 0.12, attack: 0.1 });
    noise(o, t, { dur: 1.0, type: 'lowpass', f0: 900 * p, f1: 200, gain: 0.5, attack: 0.08 });
    for (let i = 0; i < 6; i++) noise(o, t + 0.1 + i * 0.12, { dur: 0.12, type: 'bandpass', f0: 420 * p, q: 2, gain: 0.25, attack: 0.02 });
  },
  splash: (o, t, p) => { noise(o, t, { dur: 0.3, f0: 2200 * p, f1: 600, q: 0.9, gain: 0.45, attack: 0.005 }); noise(o, t + 0.04, { dur: 0.25, type: 'highpass', f0: 3500, gain: 0.15 }); tone(o, t, { f0: 260 * p, f1: 110, dur: 0.12, gain: 0.15 }); },
  build: (o, t, p) => { for (let i = 0; i < 3; i++) { noise(o, t + i * 0.09, { dur: 0.08, type: 'bandpass', f0: 900 * p, q: 3, gain: 0.35, attack: 0.003 }); tone(o, t + i * 0.09, { type: 'triangle', f0: 320 * p, f1: 180, dur: 0.08, gain: 0.12 }); } },
  wave: (o, t, p) => { tone(o, t, { type: 'sawtooth', f0: 110 * p, f1: 98, dur: 0.9, gain: 0.08, attack: 0.08 }); tone(o, t + 0.3, { type: 'sawtooth', f0: 147 * p, f1: 131, dur: 1.0, gain: 0.08, attack: 0.08 }); noise(o, t, { dur: 0.8, type: 'lowpass', f0: 400, f1: 150, gain: 0.2, attack: 0.1 }); },
  warning: (o, t) => { tone(o, t, { type: 'square', f0: 220, dur: 0.12, gain: 0.08 }); tone(o, t + 0.16, { type: 'square', f0: 220, dur: 0.12, gain: 0.08 }); },
};


// tuning.json "sounds": { variation, files, replace } (see the _readme there)
let cfg = { variation: { pitch: 0.06, volume: 0.12, brightness: 0.2, noise: 0.03, noiseTone: 3000, start: 0 }, files: {}, replace: {} };

const pick = (v) => (Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v);
const isFile = (n) => /\.(wav|ogg|mp3)$/i.test(n);

/** Which sound actually plays: a random one of a list, built-ins swapped for files by "replace". */
export function resolve(name) {
  let n = pick(name);
  if (n && !isFile(n) && cfg.replace[n]) n = pick(cfg.replace[n]);
  return n;
}

function loadFile(name) {
  if (files.has(name)) return files.get(name);
  const p = fetch(`${assetBase}sounds/${encodeURIComponent(name)}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((b) => ctx.decodeAudioData(b)).then((buf) => { files.set(name, buf); return buf; }).catch((e) => { console.warn('sound:', name, e.message); files.set(name, null); return null; });
  files.set(name, p);
  return p;
}

/** The randomizer: a soft noise burst laid under the sound, following its length. */
function noiseLayer(out, t, dur, v) {
  if (!(v.noise > 0)) return;
  noise(out, t, { dur: Math.min(1.5, Math.max(0.04, dur)), type: 'bandpass', f0: v.noiseTone * rnd(0.7, 1.4), f1: v.noiseTone * rnd(0.5, 1.1), q: 0.8, gain: v.noise * 0.5, attack: 0.004 });
}

/** One play of a sound with its random variation: pitch and speed, loudness, brightness, noise. */
function voice(name, out, t) {
  const v = cfg.files[name] || cfg.variation;
  const rate = 1 + rnd(-v.pitch, v.pitch);
  const g = ctx.createGain(); g.gain.value = Math.max(0, 1 + rnd(-v.volume, v.volume));
  let head = g;
  if (v.brightness > 0) { // random muffling of the top end
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = 20000 * Math.pow(0.12, Math.random() * v.brightness); lp.Q.value = 0.5;
    lp.connect(g); head = lp;
  }
  g.connect(out);
  if (isFile(name)) {
    const buf = files.get(name);
    const go = (b) => {
      if (!b) return;
      const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; // pitch and speed change together, like tape
      s.connect(head);
      const off = Math.min(b.duration * 0.5, Math.random() * v.start);
      const at = Math.max(t, ctx.currentTime);
      s.start(at, off);
      noiseLayer(g, at, (b.duration - off) / rate, v);
    };
    if (buf instanceof AudioBuffer) go(buf); else if (buf === undefined || buf instanceof Promise) loadFile(name).then(go); // the very first play waits for the download
    return;
  }
  const fn = SOUNDS[name];
  if (!fn) return;
  fn(head, t, rate);
  noiseLayer(g, t, 0.18, v);
}

/**
 * Play a sound by name (or a list: one is picked at random). opts: { x, z } (fades with distance from the local player), vol (0..1), delay (seconds).
 * Unknown names and "none" are silent.
 */
export function play(name, opts = {}) {
  if (!enabled || volume <= 0) return;
  name = resolve(name);
  if (!name || name === 'none') return;
  if (!ensure() || ctx.state !== 'running') return;
  let vol = opts.vol === undefined ? 1 : opts.vol;
  if (opts.x !== undefined) {
    const d = Math.hypot(opts.x - lx, opts.z - lz);
    vol *= Math.max(0, 1 - d / 24);
    if (vol <= 0.02) return;
  }
  const now = ctx.currentTime;
  const list = (recent.get(name) || []).filter((t) => now - t < 0.06);
  if (list.length >= 3) return; // many of the same sound at once (Blade Dance on a crowd) would only be noise
  list.push(now); recent.set(name, list);
  const g = ctx.createGain(); g.gain.value = vol;
  if (opts.x !== undefined && ctx.createStereoPanner) { // a little left/right placement
    const pan = ctx.createStereoPanner(); pan.pan.value = Math.max(-0.6, Math.min(0.6, ((opts.x - lx) - (opts.z - lz)) * 0.05));
    g.connect(pan); pan.connect(master);
  } else g.connect(master);
  voice(name, g, now + (opts.delay || 0));
}
