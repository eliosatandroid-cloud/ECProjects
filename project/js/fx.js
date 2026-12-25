/**
 * Full effects (optional): air lines behind arrows, healing sparkles, slashes, embers, ice, lightning branches, bubbles, notes, starbursts.
 * It only listens to what the game already reports and draws on top; the rules of the game never see it. Numbers live in data/fx.json;
 * a skill can name its own style with "fx" (slash, frost, spark, fire, poison, cracks, none) and "fxColor".
 * Everything is a flat shape drawn by one small shader, in ONE draw call per frame.
 */
import { program } from './gl/program.js';
import { hexToRgb } from './gl/math.js';
import { GROUNDS } from './prestigefx.js';

const TAU = Math.PI * 2, MAX = 1500, F = 13, R = Math.random;
const S = { line: 0, star: 1, slash: 2, bubble: 3, burst: 4, note: 5, scorch: 6, shard: 7, circle: 8, plus: 9, cracks: 10, dot: 11, frost: 12, flake: 13, wave: 14, dust: 15 };
const rnd = (a, b) => a + R() * (b - a), pick = (v) => (Array.isArray(v) ? rnd(v[0], v[1]) : v);

const VS = `
attribute vec3 a_pos; attribute vec2 a_uv; attribute vec4 a_col; attribute vec4 a_x;
uniform mat4 u_viewProj; varying vec2 p; varying vec4 c; varying vec4 x;
void main(){ p=a_uv; c=a_col; x=a_x; gl_Position=u_viewProj*vec4(a_pos,1.0); }`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 p; varying vec4 c; varying vec4 x; // x: shape, seed, additive 0..1, age 0..1
float h(vec2 q){ q=fract(q*vec2(123.34,345.45)); q+=dot(q,q+34.345); return fract(q.x*q.y); }
float vn(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float edge(float d, float w){ return 1.0 - smoothstep(0.0, w, d); } // 1 inside (d < 0)
void main(){
  float s=x.x, a=0.0, r=length(p), k=x.w; vec3 col=c.rgb;
  if (s<0.5) { float w=smoothstep(-1.0,0.7,p.x)*(1.0-smoothstep(0.86,1.0,p.x)); a=edge(abs(p.y)-w*0.75,0.35)*smoothstep(-1.0,0.3,p.x); }
  else if (s<1.5) { float d=pow(abs(p.x),0.55)+pow(abs(p.y),0.55); a=edge(d-0.86,0.12); col=mix(vec3(1.0),col,smoothstep(0.25,0.7,d)); a=max(a,(1.0-smoothstep(0.0,0.75,r))*0.28); }
  else if (s<2.5) { // p.x 0 tail .. 1 head, p.y -1 inner .. 1 outer
    float w=pow(p.x,0.7)*(1.0-smoothstep(0.93,1.0,p.x)), q=(1.0-p.y)*0.5; // q: 0 at the outer edge
    a=edge(q-w,0.06)*smoothstep(0.0,0.35,p.x); float st=vn(vec2(p.y*7.0+x.y,p.x*1.5));
    a*=mix(1.0,smoothstep(0.30,0.55,st+p.x*0.35),smoothstep(0.12,0.5,q)); col=mix(vec3(1.0),col,smoothstep(0.05,0.35,q)); }
  else if (s<3.5) { float ring=edge(abs(r-0.8)-0.09,0.07); a=ring+(1.0-smoothstep(0.7,0.82,r))*0.30; float hi=edge(length(p-vec2(-0.32,0.38))-0.15,0.06); col=mix(col*mix(1.0,0.62,ring),vec3(1.0),hi); a=max(a,hi); }
  else if (s<4.5) { float an=atan(p.y,p.x)/6.28318*11.0+x.y; float sp=abs(fract(an)-0.5)*2.0, L=0.52+0.46*pow(sp,1.4)*(0.72+0.28*h(vec2(floor(an+0.5),x.y)));
    float inn=k*k*0.9; a=edge(r-L,0.035)*smoothstep(inn-0.02,inn+0.02,r+0.02*sp); col=mix(vec3(1.0,1.0,0.92),col,smoothstep(L*0.52,L*0.58,r)); col=mix(col,col*vec3(0.62,0.32,0.22),smoothstep(L-0.12,L-0.08,r)); }
  else if (s<5.5) { vec2 q=p-vec2(-0.28,-0.58); q=vec2(q.x*0.94+q.y*0.34,-q.x*0.34+q.y*0.94); float d=length(q*vec2(1.0,1.35))-0.30;
    d=min(d,max(abs(p.x-0.0)-0.055,abs(p.y-0.12)-0.74)); float fy=0.86-(p.x)*0.75; d=min(d,max(max(-p.x,p.x-0.52),abs(p.y-fy)-0.15*(1.15-p.x)));
    a=edge(d,0.04); float o=edge(d-0.07,0.05); col=mix(col*0.35,mix(col,vec3(1.0),0.25),a); a=o; }
  else if (s<6.5) { float n=vn(p*3.0+x.y)*0.6+vn(p*7.0+x.y)*0.4; a=edge(r-(0.50+n*0.46),0.10)*(0.55+0.45*step(0.42,vn(p*5.0+x.y*2.0))); }
  else if (s<7.5) { // an ice crystal: straight sides, a cut tip, three facets
    float w=min(0.50+0.10*p.y,(1.0-p.y-0.12*p.x)*1.15), d=abs(p.x)-w; a=edge(d,0.05); float f=p.x/max(w,0.05); col=f<-0.30?mix(col,vec3(1.0),0.70):f<0.38?mix(col,vec3(1.0),0.18):col*0.70;
    col=mix(col,vec3(1.0),edge(abs(f+0.30)-0.05,0.05)*0.6); col=mix(col,col*0.42,smoothstep(-0.13,-0.06,d)); a*=0.96; }
  else if (s<8.5) { float an=atan(p.y,p.x); float d=min(abs(r-0.94)-0.012,abs(r-0.74)-0.010); float t=abs(fract(an/6.28318*12.0)-0.5); d=min(d,max(abs(r-0.84)-0.055,(0.5-t)*0.5-0.03));
    for(int i=0;i<2;i++){ float o=float(i)*3.14159; for(int j=0;j<3;j++){ float b=o+float(j)*2.0944; d=min(d,max(abs(dot(p,vec2(cos(b),sin(b)))-0.37)-0.010,r-0.74)); } }
    a=edge(d,0.018)+ (1.0-smoothstep(0.55,0.98,r))*0.05; }
  else if (s<9.5) { vec2 q=abs(p); float d=max(min(q.x,q.y)-0.26,max(q.x,q.y)-0.82); a=edge(d-0.12,0.05); col=mix(col*0.35,mix(col,vec3(1.0),0.35),edge(d,0.05)); }
  else if (s<10.5) { float an=atan(p.y,p.x)/6.28318*9.0; float zz=r*6.0+h(vec2(floor(an+0.5),x.y+3.0))*4.0; an+=(abs(fract(zz)-0.5)-0.25)*0.9*(0.4+r); float id=floor(an+0.5), L=0.5+0.5*h(vec2(id,x.y)); a=edge(abs(an-id)*r*0.7-0.050*(1.0-r/L),0.02)*step(r,L); }
  else if (s<11.5) { a=edge(r-0.55,0.25); col=mix(vec3(1.0),col,smoothstep(0.0,0.5,r)); a=max(a,(1.0-smoothstep(0.3,1.0,r))*0.35); }
  else if (s>12.5&&s<13.5) { // a snowflake: one arm, folded six ways
    float an=mod(atan(p.y,p.x)+0.5236,1.0472)-0.5236; vec2 q=abs(vec2(cos(an),sin(an))*r); float d=max(q.y-0.055,q.x-0.92);
    d=min(d,max(abs(q.y-(q.x-0.42)*0.9)-0.05,max(q.x-0.70,0.42-q.x))); d=min(d,max(abs(q.y-(q.x-0.66)*0.9)-0.045,max(q.x-0.86,0.66-q.x))); d=min(d,r-0.16);
    a=edge(d,0.05); col=mix(vec3(1.0),col,smoothstep(0.1,0.8,r)); a=max(a,(1.0-smoothstep(0.1,1.0,r))*0.22); }
  else if (s>13.5&&s<14.5) { // an icy front running outwards
    float an=atan(p.y,p.x), j=vn(vec2(an*7.0+x.y,2.0))*0.10+abs(fract(an*4.7746+x.y)-0.5)*0.10, L=0.98-j; float t=smoothstep(L-0.34,L,r);
    a=edge(r-L,0.02)*(t*t*0.65+edge(abs(r-L+0.03)-0.02,0.02)*0.5); col=mix(col,vec3(1.0),t*0.55); }
  else if (s>14.5) { // a small puff of dust, shaded in two steps
    float n=vn(p*2.6+x.y)*0.6+vn(p*5.5+x.y)*0.4, L=0.62+n*0.36-k*0.10; a=edge(r-L,0.07)*step(k*0.62,n+0.12); col*=mix(0.80,1.06,step(0.30,p.y*0.6-p.x*0.35+n)); }
  else { float an=atan(p.y,p.x), L=0.62+0.34*vn(vec2(an*4.0+x.y,x.y)); L-=0.14*abs(fract(an*3.2+x.y)-0.5); float v=abs(fract(an/6.28318*14.0+vn(p*4.0+x.y)*0.7)-0.5); a=edge(r-L,0.05)*0.55+edge(abs(r-L)-0.02,0.03)*0.5+(1.0-smoothstep(0.02,0.07,v))*edge(r-L,0.02)*0.35; }
  a=clamp(a,0.0,1.0)*c.a; if (a<0.004) discard;
  gl_FragColor=vec4(col*a,a*(1.0-x.z));
}`;

export class FxLayer {
  constructor(scene) {
    this.s = scene; this.on = false; this.L = []; this.data = new Float32Array(MAX * 6 * F); this.n = 0;
  }

  setOn(on) {
    const gl = this.s.r.gl;
    if (on && !this.prog) { this.prog = program(gl, VS, FS, ['a_pos', 'a_uv', 'a_col', 'a_x']); this.buf = gl.createBuffer(); }
    this.on = on; this.clear();
  }
  clear() { this.L.length = 0; this.dustN = new Map(); this.dustAll = 0; this.marks = new Map(); this.circles = []; }
  get cfg() { return this.s.data.fx || {}; }

  /** o: s (shape), x y z, vx vy vz, g (gravity), drag, s0 s1 (size from, to), h (height / width), c, a, add, dur, delay, rot, vr, mode: undefined (faces you) | 'up' (stands) | 'flat', grow, flick */
  add(o) {
    if (o.mode !== 'flat' && !o.high) { const S = this.s, y = S.gy(o.x || 0, o.z || 0); if (y || S.world.heights) { o.y = (o.y || 0) + y; o.low = y; if (o.by !== undefined) o.by += S.gy(o.bx, o.bz); } } // v47: on the ground under it (high: it knows its height already)
    if (this.L.length < MAX) this.L.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: 0.2, h: 1, a: 1, add: 0, dur: 1, rot: 0, vr: 0, seed: R() * 50, ...o, t: -(o.delay || 0) }); }

  /** "Particles: Few / Some" in Settings thins the small stuff out. */
  get few() { const q = this.s.gfx.particles; return q < 1 && R() > q; }

  sparkle(x, y, z, c, size, life, vy, delay = 0, s = S.star) { if (this.few) return; this.add({ s, x, y, z, vy, vx: rnd(-0.15, 0.15), vz: rnd(-0.15, 0.15), s0: size, s1: size * 0.3, c, add: 0.7, dur: life * rnd(0.7, 1.3), delay, rot: rnd(-0.2, 0.2), flick: 1 }); }
  embers(x, z, r, n, rise) { const f = this.cfg.fire, a = hexToRgb(f.color), b = hexToRgb(f.color2); for (let i = 0; i < n; i++) { if (this.few) continue; const q = R() * TAU, u = Math.sqrt(R()) * r; this.add({ s: S.dot, x: x + Math.cos(q) * u, y: rnd(0.2, 0.9), z: z + Math.sin(q) * u, vx: Math.cos(q) * rnd(0.2, 1.4), vz: Math.sin(q) * rnd(0.2, 1.4), vy: rise * rnd(0.5, 1.3), drag: 1.2, delay: n > 2 ? rnd(0, 0.5) : 0, s0: rnd(0.06, 0.13), s1: 0.02, c: R() < 0.5 ? a : b, add: 0.8, dur: rnd(0.7, 1.7), sway: rnd(1, 2.5), flick: 1, back: -1.6 }); } }
  shards(x, z, r, n, hgt, inner) { const f = this.cfg.frost, a = hexToRgb(f.color), b = hexToRgb(f.color2); for (let i = 0; i < n; i++) { const q = (i / n) * TAU + rnd(-0.2, 0.2), u = r * rnd(inner, 1), k = hgt * rnd(0.55, 1.2); this.add({ s: S.shard, mode: 'up', x: x + Math.cos(q) * u, z: z + Math.sin(q) * u, y: 0, s0: k * 0.2, h: 3, c: R() < 0.6 ? a : b, dur: f.life * rnd(0.8, 1.25), delay: u * 0.045, rot: Math.cos(q) * -0.35 * rnd(0.4, 1.2), grow: 1 }); } }
  /** Frost Nova and Frost Tower: like the healing ring, in ice. A front runs out, snowflakes rise in a ring at its reach, crystals stand up under them. */
  frostRing(x, z, r) {
    const f = this.cfg.frost, a = hexToRgb(f.color), b = hexToRgb(f.color2);
    this.add({ s: S.wave, mode: 'flat', x, y: 0.12, z, s0: 0.4, s1: r * 1.06, c: a, add: 0.35, dur: 0.6, hold: 1 });
    this.add({ s: S.frost, mode: 'flat', x, y: 0.08, z, s0: r, c: a, a: 0.5, dur: f.ground, rot: R() * TAU, slow: 1 });
    for (let i = 0; i < f.ring; i++) { const q = (i / f.ring) * TAU + rnd(-0.07, 0.07), u = r * rnd(0.9, 1); this.sparkle(x + Math.cos(q) * u, 0.2, z + Math.sin(q) * u, R() < 0.65 ? a : b, f.size * rnd(0.6, 1.25), 1.25, f.rise * rnd(0.6, 1.2), 0.22 + rnd(0, 0.3), S.flake); }
    for (let i = 0; i < f.inside; i++) { const q = R() * TAU, u = r * Math.sqrt(R()) * 0.85; this.sparkle(x + Math.cos(q) * u, 0.2, z + Math.sin(q) * u, b, f.size * 0.65, 1.1, f.rise, u * 0.06, S.flake); }
    this.shards(x, z, r * 0.97, f.shards, f.height, 0.94);
  }

  /** A ring of plain sparkles in one colour (arcane, lightning and other spells that burst around the caster). */
  sparkRing(x, z, r, c) { const f = this.cfg.heal; this.add({ s: S.wave, mode: 'flat', x, y: 0.12, z, s0: 0.4, s1: r * 1.05, c, add: 0.6, dur: 0.5, hold: 1 }); for (let i = 0; i < f.ring; i++) { const q = (i / f.ring) * TAU, u = r * rnd(0.9, 1); this.sparkle(x + Math.cos(q) * u, 0.2, z + Math.sin(q) * u, c, f.size * rnd(0.6, 1.2), 0.9, f.rise, 0.2 + rnd(0, 0.2)); } }

  /** A skill's own style: "fx" in the skill's file, then the damage type for bursts around the caster, else a slash. */
  burstOf(e) {
    const sk = this.s.data.skills[e.skill], ty = e.type || (sk && sk.damageType) || 'physical', c = hexToRgb((sk && sk.fxColor) || e.color || '#ffffff');
    const st = (sk && sk.fx) || (e.ring ? { cold: 'frost', fire: 'fire', poison: 'poison', physical: 'slash', seismic: 'cracks' }[ty] || 'spark' : 'slash'), r = e.range;
    if (st === 'none') return;
    if (st === 'frost') this.frostRing(e.x, e.z, r);
    else if (st === 'spark') this.sparkRing(e.x, e.z, r, c);
    else if (st === 'fire') { this.sparkRing(e.x, e.z, r, c); this.embers(e.x, e.z, r * 0.8, this.cfg.fire.embers * 2, this.cfg.fire.rise); }
    else if (st === 'poison') { this.add({ s: S.wave, mode: 'flat', x: e.x, y: 0.12, z: e.z, s0: 0.4, s1: r * 1.05, c, dur: 0.6, hold: 1 }); for (let i = 0; i < 22; i++) { const q = R() * TAU, u = Math.sqrt(R()) * r; if (!this.few) this.bubble(e.x + Math.cos(q) * u, e.z + Math.sin(q) * u, 0.3); } }
    else if (st === 'claw') { const n = 3, a = ((e.arc || 120) * Math.PI) / 180, hv = this.s.heroViews && this.s.heroViews.get(e.pid || (this.s.world && this.s.world.me)), sw = hv && hv.act && hv.act.anim.sweep, dir = sw === 2 ? 1 : sw || (sk && sk.fxSweep) || (R() < 0.5 ? 1 : -1); if (sw && !e.ring) this.rake(e, r, a, c, sw, (sk && sk.fxDelay) || 0); else if (e.ring) for (let i = 0; i < n; i++) this.slash(e.x, e.z, R() * TAU, r * (1 - i * 0.2), Math.PI * 1.6, c, 0.7 + i * 0.25, dir); else for (let i = 0; i < n; i++) this.slash(e.x, e.z, e.face, (r + 0.25) * (1 - i * 0.19), a * (1 - i * 0.08), c, 1.12 - i * 0.2, dir, (sk && sk.fxDelay) || 0, 0.5); } // v29: three blades, three cuts
    else if (st === 'cracks') this.add({ s: S.cracks, mode: 'flat', x: e.x, y: 0.075, z: e.z, s0: r, c: hexToRgb(this.cfg.cracks.color), a: 0.85, dur: this.cfg.cracks.life, rot: R() * TAU, slow: 1 });
    else if (e.ring) { this.slash(e.x, e.z, R() * TAU, r, Math.PI * 1.7, c); this.slash(e.x, e.z, R() * TAU, r * 0.8, Math.PI * 1.3, c, 0.6); }
    else this.slash(e.x, e.z, e.face, r + 0.25, ((e.arc || 120) * Math.PI) / 180, c, 0.95, sk && sk.fxSweep, sk && sk.fxDelay);
  }

  /** Dust at the feet: one puff every stride, in the colour of the ground there, a little darker. Each TILE holds only a few puffs at
   *  a time (fx.json: dust.perTile), so a crowd packed together raises no more dust than two or three walkers. */
  step(v, x, z, size, dt) {
    const f = this.cfg.dust, lx = v.fxX, lz = v.fxZ; v.fxX = x; v.fxZ = z; if (lx === undefined) return;
    const dx = x - lx, dz = z - lz, d = Math.hypot(dx, dz); if (d < 1e-4 || d / dt > 40) return;
    v.fxStep = (v.fxStep || R() * f.stride) + d; if (v.fxStep < f.stride) return; v.fxStep = 0;
    const w = this.s.world, i = w.tileOf(x), j = w.tileOf(z); if (w.cellAt(i, j) >= 5 || !this.s.inView(x, z, 20)) return; // no dust on water or over the edge
    const key = j * 4096 + i, n = this.dustN.get(key) || 0; if (n >= f.perTile || this.dustAll >= f.max || this.few) return;
    const L = this.s.r.light, k = L.sky[0] * 0.33 + L.sky[1] * 0.33 + L.sky[2] * 0.33 + (L.sun[0] + L.sun[1] + L.sun[2]) * 0.333 * L.dir[1] * (this.s.r.comic ? 1.22 : 1), c = this.s.groundColor ? this.s.groundColor(x, z).map((q) => Math.min(1, q * k * f.shade)) : [0.4, 0.35, 0.28];
    this.dustN.set(key, n + 1); this.dustAll++;
    const ux = dx / d, uz = dz / d; const side = (v.fxFoot = -(v.fxFoot || 1)) * 0.14 * size, s = f.size * size * rnd(0.75, 1.25);
    this.add({ s: S.dust, x: x - ux * 0.18 - uz * side, y: 0.1 + s * 0.4, z: z - uz * 0.18 + ux * side, vx: -ux * 0.5 + rnd(-0.2, 0.2), vz: -uz * 0.5 + rnd(-0.2, 0.2), vy: 0.32, drag: 2.5, s0: s * 0.55, s1: s, c, a: f.alpha, dur: f.life * rnd(0.75, 1.25), rot: rnd(-0.5, 0.5), tile: key });
  }

  /** A curved cut that fills the swing's real reach; the blade of it grows thicker with the reach too (v25). sweep: 1 from the hero's left to right, -1 the other way. */
  slash(x, z, face, range, arc, c, y = 0.95, sweep = 0, delay = 0, thin = 1) { const f = this.cfg.slash; this.add({ s: S.slash, mode: 'arc', x, y, z, face, range, arc, flip: sweep || (R() < 0.5 ? 1 : -1), tilt: sweep ? 0.12 : rnd(-0.35, 0.35), th: thin * Math.min(range * 0.55, f.thickness * Math.max(1, range / 2.6)), c, a: f.alpha, add: 0.35, dur: f.life, delay }); }

  /** v35: a claw's rake, the way that claw goes: three marks close together, slanting down across the front. sweep: 1 or -1 (right or left claw), 2: both at once, crossed. */
  rake(e, r, a, c, sweep, delay) {
    const pale = c.map((v) => v * 0.45 + 0.55), f = this.cfg.slash;
    for (const d of sweep === 2 ? [1, -1] : [sweep]) for (let i = 0; i < 3; i++) this.add({ s: S.slash, mode: 'arc', x: e.x, y: 1.32 - i * 0.24, z: e.z, face: e.face - d * 0.12, range: (r + 0.42) * (1 - i * 0.13), arc: a * (sweep === 2 ? 0.8 : 1.05), flip: d, tilt: d * 0.5, th: 0.17 + r * 0.05, c: i === 1 ? pale : c, a: 1, add: 0.45, dur: f.life * 1.15, delay: delay + i * 0.018 });
  }

  /** Listen to one thing the game reports. */
  event(e) {
    const C = this.cfg; if (!C.heal) return;
    switch (e.k) {
      case 'heal': {
        const f = C.heal, a = hexToRgb(f.color), b = hexToRgb(f.color2);
        if (e.r) { // a Healing Tower's pulse: sparkles rise in a ring at its reach
          for (let i = 0; i < f.ring; i++) { const q = (i / f.ring) * TAU + rnd(-0.06, 0.06), u = e.r * rnd(0.93, 1.02); this.sparkle(e.x + Math.cos(q) * u, 0.15, e.z + Math.sin(q) * u, R() < 0.7 ? a : b, f.size * rnd(0.6, 1.3), f.life, f.rise * rnd(0.6, 1.2), 0.25 + rnd(0, 0.35)); }
          for (let i = 0; i < f.inside; i++) { const q = R() * TAU, u = e.r * Math.sqrt(R()) * 0.85; this.sparkle(e.x + Math.cos(q) * u, 0.2, e.z + Math.sin(q) * u, a, f.size * 0.7, f.life, f.rise, u * 0.05); }
        } else this.healed(e.x, e.z, a, b);
        break;
      }
      case 'healT': this.healed(e.x, e.z, hexToRgb(C.heal.color), hexToRgb(C.heal.color2)); break;
      case 'potion': { const c = e.kind === 'hp' ? [1, 0.45, 0.5] : [0.5, 0.72, 1]; this.healed(e.x, e.z, c, [1, 1, 1]); break; }
      case 'swing': this.burstOf(e); break;
      case 'matk': if (e.type !== 'projectile') this.slash(e.x, e.z, e.face, (e.range || 1.2) + 0.35, ((e.arc || 120) * Math.PI) / 180, hexToRgb(e.color || C.slash.monster), 0.8); break;
      case 'minionAtk': { const v = this.s.minionViews.get(e.id); if (v && !e.ranged) this.slash(v.x, v.z, e.face || 0, Math.max(1.4, ((v.m && v.m.range) || 1.5)) + 0.2, 2, hexToRgb(C.slash.mercenary)); break; }
      case 'boom': {
        const c = hexToRgb(e.color || '#ffffff');
        if (c[0] > c[1] * 1.15 && c[0] > c[2] * 1.15) { // fire
          this.embers(e.x, e.z, e.r * 0.6, e.small ? 6 : C.fire.embers, C.fire.rise);
          if (!e.small) this.add({ s: S.scorch, mode: 'flat', x: e.x, y: 0.07, z: e.z, s0: e.r * 0.85, c: [0.07, 0.045, 0.05], a: C.fire.scorch, dur: C.fire.scorchLife, rot: R() * TAU, slow: 1 });
        } else if (!e.small) for (let i = 0; i < 8; i++) { const q = R() * TAU; this.sparkle(e.x + Math.cos(q) * e.r * 0.5, 0.6, e.z + Math.sin(q) * e.r * 0.5, c, 0.22, 0.6, 1.4); }
        break;
      }
      case 'nova': { const c = hexToRgb(e.color || '#bfe8ff'); if (c[2] < c[0]) { this.slash(e.x, e.z, R() * TAU, e.r, 5.5, c, 0.4); break; }
        this.frostRing(e.x, e.z, e.r); break; }
      case 'freeze': this.shards(e.x, e.z, 0.6, 5, C.frost.height * 0.7, 0.8); this.add({ s: S.frost, mode: 'flat', x: e.x, y: 0.08, z: e.z, s0: 0.95, c: hexToRgb(C.frost.color), a: 0.7, dur: 1.8, rot: R() * TAU, slow: 1 }); break;
      case 'zap': {
        const c = hexToRgb(e.color || '#fff36b');
        for (let i = 1; i < e.pts.length; i++) {
          const [x, y, z] = e.pts[i]; this.add({ s: S.star, x, y, z, s0: C.lightning.flash, s1: 0.2, c, add: 0.8, dur: 0.2, rot: R() * 3 });
          const [ax, ay, az] = e.pts[i - 1];
          for (let b = 0; b < C.lightning.branches; b++) { // side forks
            const f = rnd(0.2, 1); let px = ax + (x - ax) * f, py = ay + (y - ay) * f, pz = az + (z - az) * f; const q = R() * TAU, dy = rnd(-0.9, 0.4);
            for (let k = 0; k < 3; k++) { const L = rnd(0.25, 0.5), nx = px + Math.cos(q + rnd(-0.9, 0.9)) * L, ny = Math.max(0.1, py + dy * L), nz = pz + Math.sin(q + rnd(-0.9, 0.9)) * L; this.add({ s: S.line, mode: 'line', x: px, y: py, z: pz, bx: nx, by: ny, bz: nz, w: 0.09 - k * 0.022, c, add: 0.7, dur: rnd(0.1, 0.24), delay: k * 0.012 }); px = nx; py = ny; pz = nz; }
          }
        }
        break;
      }
      case 'slamWave': { // v37: Slam: cracks open one after another along the line, splinters of rock stand up at their edges
        const c = Math.cos(e.face), s = Math.sin(e.face), n = Math.max(3, Math.round(e.len / 1.05));
        for (let i = 0; i < n; i++) {
          const f = (i + 0.35) / n, d = f * e.len, wd = e.w0 + (e.w1 - e.w0) * f, late = f * e.dur;
          this.add({ s: S.cracks, mode: 'flat', x: e.x + c * d, y: 0.075 + i * 0.002, z: e.z + s * d, s0: wd * 0.62 + 0.25, c: hexToRgb(C.cracks.color), a: 0.85, dur: C.cracks.life * 0.8, rot: R() * TAU, slow: 1, delay: late });
          for (let j = 0; j < 4; j++) { if (this.few) continue; const o = (j % 2 ? 1 : -1) * wd * rnd(0.12, 0.5), k = rnd(0.45, 0.95) * (0.7 + 0.5 * f); this.add({ s: S.shard, mode: 'up', x: e.x + c * (d + rnd(-0.4, 0.4)) - s * o, z: e.z + s * (d + rnd(-0.4, 0.4)) + c * o, y: 0, s0: k * 0.36, h: 1.7, c: j % 3 ? [0.5, 0.45, 0.4] : [0.66, 0.58, 0.48], dur: rnd(0.45, 0.8), delay: late, rot: rnd(-0.5, 0.5), grow: 1 }); }
        }
        break;
      }
      case 'overdrive': { const c = hexToRgb(e.color); this.sparkRing(e.x, e.z, e.r, c); for (const id of e.ids) { const t = this.s.world.towers.get(id); if (t) for (let i = 0; i < 9; i++) { const q = R() * TAU; this.sparkle(t.x + Math.cos(q) * 0.9, rnd(0.2, 2), t.z + Math.sin(q) * 0.9, c, 0.24, 0.8, 1.7, 0.15 + rnd(0, 0.3)); } } break; }
      case 'slam': this.add({ s: S.cracks, mode: 'flat', x: e.x, y: 0.075, z: e.z, s0: e.r, c: hexToRgb(C.cracks.color), a: 0.85, dur: C.cracks.life, rot: R() * TAU, slow: 1 }); break;
      case 'hit': if (e.crit && !e.dot) this.add({ s: S.burst, x: e.x, y: 1.15, z: e.z, s0: C.crit.size * (0.8 + 0.25 * Math.min(3, e.crit)), pop: 1, c: e.crit > 1 ? [1, 0.5, 0.2] : hexToRgb(C.crit.color), dur: C.crit.life, rot: R() * 6 }); break;
      case 'build': case 'upgrade': case 'special': for (let i = 0; i < 12; i++) { const q = R() * TAU; this.sparkle(e.x + Math.cos(q) * 0.9, rnd(0.2, 1.8), e.z + Math.sin(q) * 0.9, [1, 0.9, 0.55], 0.22, 0.7, 1.2, rnd(0, 0.25)); } break;
      case 'cacheOpen': for (let i = 0; i < 16; i++) { const q = R() * TAU; this.sparkle(e.x + Math.cos(q) * 0.4, 0.8, e.z + Math.sin(q) * 0.4, [1, 0.85, 0.4], 0.3, 0.9, rnd(1, 3)); } break;
      default:
    }
  }
  healed(x, z, a, b) { const f = this.cfg.heal; for (let i = 0; i < f.target; i++) { const q = R() * TAU; this.sparkle(x + Math.cos(q) * 0.5, rnd(0.2, 1), z + Math.sin(q) * 0.5, i % 2 ? a : b, f.size * 0.8, 0.8, rnd(1, 2), rnd(0, 0.3)); } this.add({ s: S.plus, x: x + rnd(-0.3, 0.3), y: 1.3, z, vy: 1.1, s0: 0.17, c: a, dur: 0.8 }); }

  update(dt) {
    if (!this.on || !(dt > 0)) return;
    const w = this.s.world, C = this.cfg, sc = this.s; if (!w || !C.trails) return;
    // projectiles: lines of air
    for (const p of w.projs) {
      const f = C.trails[p.model] || C.trails.default; if (p.fxX === undefined) { p.fxX = p.x; p.fxY = p.y; p.fxZ = p.z; p.fxT = 0; continue; }
      p.fxT += dt; if (p.fxT < f.every) continue;
      const dx = p.x - p.fxX, dy = p.y - p.fxY, dz = p.z - p.fxZ, d = Math.hypot(dx, dy, dz); p.fxX = p.x; p.fxY = p.y; p.fxZ = p.z; p.fxT = 0;
      if (d < 0.05 || d > 6 || !sc.inView(p.x, p.z, 60)) continue;
      const ux = dx / d, uy = dy / d, uz = dz / d, L = pick(f.length), o = f.spread, ox = rnd(-o, o), oy = rnd(-o, o), oz = rnd(-o, o), c = hexToRgb(f.color === 'own' ? p.color || '#ffffff' : f.color), back = rnd(0.1, 0.6);
      const hx = p.x - ux * back + ox, hy = p.y - uy * back + oy, hz = p.z - uz * back + oz;
      this.add({ high: true, s: S.line, mode: 'line', x: hx - ux * L, y: Math.max(0.1, hy - uy * L), z: hz - uz * L, bx: hx, by: Math.max(0.1, hy), bz: hz, w: f.width * rnd(0.6, 1.4), c, a: f.alpha * rnd(0.5, 1), add: 0.25, dur: pick(f.life), shrink: 1 });
      if (f.embers && R() < f.embers) this.embers(p.x, p.z, 0.15, 1, 0.8);
    }
    for (const q of sc.falls) if (!q.fxLine && q.t < q.dur) { q.fxLine = 1; for (let i = 0; i < 2; i++) { const x = q.x + rnd(-0.15, 0.15), z = q.z + rnd(-0.15, 0.15), h = rnd(1.4, 3.2); this.add({ s: S.line, mode: 'line', x, y: h + 1.4, z, bx: x, by: 0.3, bz: z, w: 0.05, c: [1, 1, 1], a: 0.5, add: 0.25, dur: 0.36, delay: 0.12, shrink: 1 }); } }
    // burning, poisoned, frozen ground
    for (const g of w.grounds) {
      if (GROUNDS[g.kind]) continue; // v63
      g.fxT = (g.fxT || 0) + dt;
      const step = 1 / (C.poison.rate * Math.max(0.5, g.r * 0.6));
      while (g.fxT > step) {
        g.fxT -= step; const q = R() * TAU, u = Math.sqrt(R()) * g.r * 0.92, x = g.x + Math.cos(q) * u, z = g.z + Math.sin(q) * u;
        if (g.kind === 'poison') this.bubble(x, z, sc.r.comic ? rnd(0.5, 0.9) : 0.12); else if (g.kind === 'frost') { if (R() < 0.35) this.shards(x, z, 0.1, 1, C.frost.height * 0.6, 0.5); else this.sparkle(x, 0.2, z, hexToRgb(C.frost.color2), 0.18, 0.8, 0.5); } else if (g.kind === 'quake') { if (R() < 0.25) this.add({ s: S.shard, mode: 'up', x, z, y: 0, s0: rnd(0.08, 0.16), h: 2.4, c: [0.66, 0.52, 0.38], dur: 0.5, rot: rnd(-0.5, 0.5), grow: 1 }); } else this.embers(x, z, 0.1, 1, C.fire.rise);
      }
      const mk = `${g.x.toFixed(1)},${g.z.toFixed(1)},${g.dur}`; // by place, not by object: a co-op guest gets new objects now and then
      if (!((this.marks.get(mk) || 0) > sc.time)) { this.marks.set(mk, sc.time + g.dur - g.t + 0.1); if (this.marks.size > 200) for (const [q, t] of this.marks) if (t < sc.time) this.marks.delete(q); if (g.kind !== 'poison') this.add({ s: g.kind === 'frost' ? S.frost : g.kind === 'quake' ? S.cracks : S.scorch, mode: 'flat', x: g.x, y: 0.07, z: g.z, s0: g.r, c: g.kind === 'frost' ? hexToRgb(C.frost.color) : g.kind === 'quake' ? hexToRgb(C.cracks.color) : [0.07, 0.045, 0.05], a: 0.6, dur: g.dur + 1.5, rot: R() * 6, slow: 1 }); }
    }
    // burning and poisoned monsters
    for (const v of sc.enemyViews.values()) { if (v.burning && R() < dt * 5) this.embers(v.x, v.z, 0.3, 1, 1.8); if (v.poisoned && R() < dt * 2.5) this.bubble(v.x + rnd(-0.3, 0.3), v.z + rnd(-0.3, 0.3), 0.8); }
    // footsteps
    if (C.dust) {
      for (const v of sc.enemyViews.values()) if (!v.fly && !(v.e.def.traits || []).includes('ethereal')) this.step(v, v.x, v.z, Math.min(2, 0.55 + v.e.r), dt);
      for (const v of sc.minionViews.values()) if (!v.fly && !v.decoy && !(v.m && v.m.down)) this.step(v, v.x, v.z, 1, dt);
      for (const P of w.players.values()) if (!P.hero.dead) this.step(P.fxFeet || (P.fxFeet = {}), P.hero.x, P.hero.z, 1, dt);
    }
    // auras and songs
    this.at = (this.at || 0) + dt;
    // v25: a song's notes rise all over the ground it reaches (R), not only round the singer: as many in the air as before, bigger for a wider song, slower and longer
    const sing = (x, z, f, c, reach) => {
      this.circles.push([x, z, f.circle, c]);
      if (f.symbol === 'note') {
        const N = C.notes; if (R() >= (dt * f.rate * 1.5) / N.life) return; // rate: as if a note lived 1.5 s
        const q = R() * TAU, u = Math.sqrt(R()) * reach * 0.95, s = Math.min(N.max, N.size + N.perMetre * reach) * rnd(0.85, 1.15);
        this.add({ s: S.note, x: x + Math.cos(q) * u, y: 0.3 + s, z: z + Math.sin(q) * u, vy: N.rise * rnd(0.85, 1.15), sway: 1.4, s0: s, c, dur: N.life * rnd(0.9, 1.1), rot: rnd(-0.25, 0.25), a: 0.95, pop: 1 });
      } else if (R() < dt * f.rate) { const q = R() * TAU, u = rnd(0.5, 1.1) * f.circle * 0.8; this.sparkle(x + Math.cos(q) * u, 0.15, z + Math.sin(q) * u, c, 0.22, 1.1, 1.1); }
    };
    this.circles = [];
    for (const P of w.players.values()) { const h = P.hero; if (h.dead) continue; for (const au of [h.aura, h.aura2]) { if (!au) continue; const sk = w.data.skills[au] || {}, f = C.auras[au] || C.auras.default; sing(h.x, h.z, f, hexToRgb(f.color || sk.color || '#ffd56a'), (sk.radius || 9) * (1 + (w.skillMod ? w.skillMod(P, sk, 'area') : 0))); } }
    for (const m of w.minions.values()) if (m.merc && !m.down && m.singing) { const v = sc.minionViews.get(m.id), L = sc.songColors(m); if (v) (L.length ? L : [C.auras.song.color]).forEach((c, i) => sing(v.x, v.z, { ...C.auras.song, circle: C.auras.song.circle + i * 0.35 }, hexToRgb(c), m.songR || C.notes.mercenary)); } // (v54: every song in its own colour)
    // move
    const L = this.L; this.L = [];
    for (const o of L) {
      o.t += dt; if (o.t >= o.dur) { if (o.tile !== undefined) { const n = this.dustN.get(o.tile) - 1; if (n > 0) this.dustN.set(o.tile, n); else this.dustN.delete(o.tile); this.dustAll--; } if (o.bub) { for (let i = 0; i < 3; i++) this.sparkle(o.x, o.y - (o.low || 0), o.z, o.c, 0.1, 0.25, rnd(-0.6, 1)); } continue; }
      if (o.t > 0) { const d = o.drag ? Math.exp(-o.drag * dt) : 1; o.vx *= d; o.vz *= d; o.vy += o.g * dt; o.x += (o.vx + (o.sway ? Math.sin(o.t * 5 + o.seed) * o.sway * 0.3 : 0)) * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rot += o.vr * dt; }
      this.L.push(o);
    }
  }
  bubble(x, z, y = 0.12) { const f = this.cfg.poison; const s = f.size * rnd(0.55, 1.35); this.add({ s: S.bubble, x, y, z, vy: rnd(0.35, 0.95), sway: 1, s0: s * 0.4, s1: s, c: hexToRgb(R() < 0.6 ? f.color : f.color2), a: 0.95, dur: rnd(0.7, 1.5), bub: 1, back: -1.4 }); }

  quad(a, b, c, d, u0, u1, v0, v1, o, al, k) {
    if (this.n >= MAX * 6 - 6) return; const D = this.data;
    const put = (p, u, v) => { const i = this.n * F; D[i] = p[0]; D[i + 1] = p[1]; D[i + 2] = p[2]; D[i + 3] = u; D[i + 4] = v; D[i + 5] = o.c[0]; D[i + 6] = o.c[1]; D[i + 7] = o.c[2]; D[i + 8] = al; D[i + 9] = o.s; D[i + 10] = o.seed; D[i + 11] = o.add; D[i + 12] = k; this.n++; };
    put(a, u0, v0); put(b, u1, v0); put(c, u1, v1); put(a, u0, v0); put(c, u1, v1); put(d, u0, v1);
  }

  /** Build this frame's shapes and draw them all. */
  draw() {
    if (!this.on || !this.prog) return;
    const r = this.s.r, V = r.view, gl = r.gl, X = [V[0], V[4], V[8]], Y = [V[1], V[5], V[9]], E = [V[2], V[6], V[10]]; this.n = 0;
    for (const [x, z, s, c, a = 0.8] of this.circles || []) this.flat({ x, y: 0.09, z, c, s: S.circle, seed: 0, add: 0.5, rot: this.at * 0.5 }, s, a, 0);
    for (const o of this.L) if (o.mode === 'flat' && o.t > 0) { const k = o.t / o.dur, s = o.s1 === undefined ? o.s0 * (o.slow ? Math.min(1, 0.55 + o.t * 4) : 1) : o.s0 + (o.s1 - o.s0) * (1 - (1 - k) * (1 - k)); this.flat(o, s, o.a * (o.slow ? Math.min(1, (1 - k) * 2.2) : o.hold ? Math.min(1, (1 - k) * 2) : 1 - k), k); }
    for (const o of this.L) {
      if (o.t <= 0 || o.mode === 'flat') continue;
      const k = o.t / o.dur;
      if (o.mode === 'line') {
        const f = o.shrink ? k * 0.7 : 0, ax = o.x + (o.bx - o.x) * f, ay = o.y + (o.by - o.y) * f, az = o.z + (o.bz - o.z) * f, dx = o.bx - ax, dy = o.by - ay, dz = o.bz - az;
        let nx = dy * E[2] - dz * E[1], ny = dz * E[0] - dx * E[2], nz = dx * E[1] - dy * E[0]; const l = o.w / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
        this.quad([ax - nx, ay - ny, az - nz], [o.bx - nx, o.by - ny, o.bz - nz], [o.bx + nx, o.by + ny, o.bz + nz], [ax + nx, ay + ny, az + nz], -1, 1, -1, 1, o, o.a * (1 - k * k), k); continue;
      }
      if (o.mode === 'arc') {
        const N = 16, sweep = 1 - Math.pow(1 - Math.min(1, k * 1.9), 3), tail = Math.max(0, k * 1.5 - 0.45), a0 = o.face - (o.flip * o.arc) / 2, al = o.a * (1 - Math.max(0, k - 0.45) / 0.55);
        const pt = (t, rad) => { const an = a0 + o.flip * o.arc * t; return [o.x + Math.cos(an) * rad, Math.max(0.12 + (o.low || 0), o.y + (t - 0.5) * o.tilt * 2), o.z + Math.sin(an) * rad]; };
        for (let i = 0; i < N; i++) { const u0 = i / N, u1 = (i + 1) / N, t0 = tail + (sweep - tail) * u0, t1 = tail + (sweep - tail) * u1; if (sweep <= tail) break; this.quad(pt(t0, o.range - o.th), pt(t1, o.range - o.th), pt(t1, o.range), pt(t0, o.range), u0, u1, -1, 1, o, al, k); }
        continue;
      }
      let s = o.s1 === undefined ? o.s0 : o.s0 + (o.s1 - o.s0) * k, al = o.a * Math.min(1, (1 - k) * 3);
      if (o.pop) s *= 0.55 + 0.45 * Math.min(1, k * 6);
      if (o.flick) al *= 0.65 + 0.35 * Math.sin(o.t * 22 + o.seed);
      const cs = Math.cos(o.rot), sn = Math.sin(o.rot);
      if (o.mode === 'up') { // stands on the ground and shoots up out of it
        const g = Math.min(1, k * 7), out = Math.min(1, (1 - k) * 4), hh = s * o.h * 2 * g * out, w = s, bx = X, up = [sn * X[0], cs, sn * X[2]], P = [o.x, o.y - 0.02, o.z], q = (a, b) => [P[0] + bx[0] * a + up[0] * b, P[1] + b * up[1], P[2] + bx[2] * a + up[2] * b];
        this.quad(q(-w, 0), q(w, 0), q(w, hh), q(-w, hh), -1, 1, -1, 1, o, al, k); continue;
      }
      const bk = o.back || 0, bx = o.x - E[0] * bk, by = o.y - E[1] * bk + Math.max(0, bk) * 0.55, bz = o.z - E[2] * bk; // 'back': behind whoever stands there
      const q = (a, b) => { const u = (a * cs - b * sn) * s, v = (a * sn + b * cs) * s; return [bx + X[0] * u + Y[0] * v, by + X[1] * u + Y[1] * v, bz + X[2] * u + Y[2] * v]; };
      this.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), -1, 1, -1, 1, o, al, k);
    }
    if (!this.n) return;
    gl.useProgram(this.prog.p); gl.uniformMatrix4fv(this.prog.u.u_viewProj, false, r.viewProj);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, false);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * F), gl.DYNAMIC_DRAW);
    const B = F * 4; for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, B, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, B, 12); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, 20); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, B, 36);
    gl.drawArrays(gl.TRIANGLES, 0, this.n); r.stats.draws++;
    gl.disableVertexAttribArray(3); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); r.lastGeo = null;
  }
  flat(o, s, al, k) { const S = this.s, c = Math.cos(o.rot) * s, n = Math.sin(o.rot) * s, q = (a, b) => { const x = o.x + a * c - b * n, z = o.z + a * n + b * c; return [x, o.y + (S.world.heights ? S.gy(o.x + (x - o.x) * 0.7, o.z + (z - o.z) * 0.7) : 0), z]; }; this.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), -1, 1, -1, 1, o, al, k); }
}
