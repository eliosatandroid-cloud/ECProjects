// A very small WebGL 1 renderer: flat-shaded meshes with a hemisphere + sun light,
// planar (stencil-masked) shadows, additive point-sprite particles.
// It is deliberately tiny and dependency free; swap it for three.js later if you wish.
import { mat4 } from './math.js';
import { program, BEND, LAMPS, FACE, lifted } from './program.js';
import { comicMethods } from './comic.js';

const VS_MAIN = `
attribute vec3 a_pos;
attribute vec3 a_nrm;
attribute vec4 a_col;
uniform mat4 u_viewProj;
uniform mat4 u_model;
uniform float u_texScale;
varying vec3 v_nrm;
varying vec4 v_col;
varying vec3 v_tp;
varying vec3 v_tn;
varying vec2 v_wxz;
${BEND}void main() {
  vec3 P = bend(a_pos, a_pos); vec4 W = u_model * vec4(P, 1.0); v_wxz = W.xz;
  v_nrm = mat3(u_model[0].xyz, u_model[1].xyz, u_model[2].xyz) * bend(a_pos, a_nrm);
  v_col = a_col;
  v_tp = a_pos * u_texScale; v_tn = a_nrm;
  gl_Position = u_viewProj * W;
}`;

const FS_MAIN = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 v_nrm;
varying vec4 v_col;
varying vec3 v_tp;
varying vec3 v_tn;
varying vec2 v_wxz;
uniform sampler2D u_noise;
uniform vec4 u_cloud; // v23: cloud shadows: offset x, y, strength (0 = none), scale
vec3 clouds(vec2 p) { return u_cloud.z < 0.01 ? vec3(1.0) : mix(vec3(1.0), vec3(0.66, 0.71, 0.90), u_cloud.z * smoothstep(0.56, 0.625, texture2D(u_noise, p * u_cloud.w + u_cloud.xy).r)); }
uniform sampler2D u_tex;
uniform vec3 u_texP; // on (0/1), strength, 1 / 2 = a face, eyes open / closed
${FACE}// v18: a texture wrapped on by "triplanar" mapping (three flat projections blended by the face direction), so the
// low-poly models need no UV coordinates. The texture multiplies the part's colour (draw textures in light greys).
vec3 texCol() {
  vec3 w = abs(v_tn); w = w * w; w = w * w; w /= (w.x + w.y + w.z + 0.0001);
  vec4 t = texture2D(u_tex, v_tp.zy) * w.x + texture2D(u_tex, v_tp.xz) * w.y + texture2D(u_tex, v_tp.xy) * w.z;
  return mix(vec3(1.0), t.rgb, t.a * u_texP.y);
}
uniform vec3 u_color;
uniform vec3 u_flash;
uniform float u_glow;
uniform float u_alpha;
uniform vec3 u_sky;
uniform vec3 u_bounce;
uniform vec3 u_sun;
uniform vec3 u_lightDir;
${LAMPS}void main() {
  vec3 n = normalize(v_nrm);
  float d = max(dot(n, u_lightDir), 0.0);
  vec3 amb = mix(u_bounce, u_sky, n.y * 0.5 + 0.5);
  vec3 base = v_col.rgb * u_color;
  if (u_texP.z > 0.5) base = faceOn(base, v_tp, u_texP.z); else if (u_texP.x > 0.5) base *= texCol();
  vec3 lit = base * ((amb + u_sun * d) * clouds(v_wxz) + lamps(v_wxz, n, 0.5));
  float g = max(u_glow, v_col.a);
  gl_FragColor = vec4(mix(lit, base, g) + u_flash, u_alpha);
}`;

const VS_SHADOW = `
attribute vec3 a_pos;
uniform mat4 u_viewProj;
uniform mat4 u_model;
uniform mat4 u_shadow;
${BEND}void main() { gl_Position = u_viewProj * u_shadow * u_model * vec4(bend(a_pos, a_pos), 1.0); }`;

const FS_SHADOW = `
precision mediump float;
uniform float u_alpha;
void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, u_alpha); }`;

const VS_POINTS = `
attribute vec3 a_pos;
attribute vec4 a_col;
attribute float a_size;
uniform mat4 u_viewProj;
uniform float u_scale;
varying vec4 v_col;
void main() {
  v_col = a_col;
  gl_Position = u_viewProj * vec4(a_pos, 1.0);
  gl_PointSize = min(a_size * u_scale, 120.0);
}`;

const FS_POINTS = `
precision mediump float;
varying vec4 v_col;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = clamp(1.0 - d, 0.0, 1.0);
  a *= a;
  gl_FragColor = vec4(v_col.rgb, a * v_col.a);
}`;

// v40: the spiral in a portal, drawn on one square: arms that wind into a bright heart and fray out, half see-through, at the rim.
const VS_SWIRL = `
attribute vec2 a_q;
uniform mat4 u_viewProj;
uniform mat4 u_model;
uniform vec4 u_at; // y, z, half height, half width
varying vec2 v_q;
void main() { v_q = a_q; gl_Position = u_viewProj * u_model * vec4(0.0, u_at.x + a_q.y * u_at.z, u_at.y + a_q.x * u_at.w, 1.0); }`;
const FS_SWIRL = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_q;
uniform float u_t;
uniform float u_power;
uniform vec3 u_c0;
uniform vec3 u_c1;
uniform vec3 u_c2;
void main() {
  float r = length(v_q); if (r > 1.0) discard;
  float a = atan(v_q.y, v_q.x), l = log(r + 0.07);
  float f = 0.5 + 0.5 * sin(3.0 * a - 7.0 * l - u_t * 2.4), g = 0.5 + 0.5 * sin(5.0 * a - 5.0 * l - u_t * 1.3 + 1.7), h = 0.5 + 0.5 * sin(2.0 * a - 11.0 * l - u_t * 3.1);
  float arm = smoothstep(0.3, 0.85, f * 0.72 + g * 0.28); arm = mix(arm, floor(arm * 3.0 + 0.5) / 3.0, 0.6);
  float thin = smoothstep(0.86, 0.97, h) * smoothstep(0.1, 0.4, r);
  float heart = 1.0 - smoothstep(0.05, 0.42 + 0.05 * sin(u_t * 3.0), r);
  vec3 c = mix(u_c0, u_c1, arm); c = mix(c, u_c2, clamp(heart * 0.95 + thin * 0.55 + arm * arm * (1.0 - r) * 0.45, 0.0, 1.0));
  float rim = 1.0 - smoothstep(0.52, 0.98, r + 0.2 * (1.0 - arm) - 0.06);
  float al = rim * mix(0.62 + 0.3 * (1.0 - r), 0.96, max(arm, heart));
  gl_FragColor = vec4(c * (1.0 + 0.25 * u_power), al);
}`;

// v44: bent sheets of light, drawn on a small grid. u_kind 0: the guard, a see-through white shield round the front of the hero;
// 1: the counterstrike's wind, a flat fan of streaks that rushes outwards behind a bright edge.
const VS_VEIL = `
attribute vec2 a_q; // across -1..1, along 0..1
uniform mat4 u_viewProj;
uniform mat4 u_model;
uniform vec4 u_k; // kind, half angle, bowl (wind: how much the outside is lifted), whirl: how far in it starts
varying vec2 v_q;
void main() {
  v_q = a_q; float a = a_q.x * u_k.y; vec3 p;
  if (u_k.x < 0.5) { float e = a_q.y * 2.0 - 1.0, r = sqrt(max(0.0, 1.0 - 0.32 * e * e)); p = vec3(cos(a) * r, a_q.y, sin(a) * r); }
  else if (u_k.x > 1.5) { float r = mix(u_k.w, 1.0, a_q.y), b = a_q.x * 3.1415927; p = vec3(cos(b) * r, u_k.z * a_q.y * a_q.y, sin(b) * r); } // v47: a whirl: a whole ring
  else { float r = 0.3 + 0.7 * a_q.y; p = vec3(cos(a) * r, u_k.z * r * r * (0.35 + 0.65 * cos(a_q.x * 1.45)), sin(a) * r); }
  gl_Position = u_viewProj * u_model * vec4(p, 1.0);
}`;
const FS_VEIL = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_q;
uniform vec4 u_k;
uniform float u_t;
uniform vec4 u_c;    // colour, how much of it shows
uniform vec2 u_x;    // guard: white (0..1), hit (0..1); wind: how far on (0..1), seed
float h1(float n) { return fract(sin(n * 91.345) * 4758.5453); }
float wn(float a, float y, float p) { // soft noise that closes round the circle: a = 0..p round it
  vec2 i = floor(vec2(a, y)), f = vec2(a, y) - i; f = f * f * (3.0 - 2.0 * f); float x0 = mod(i.x, p), x1 = mod(i.x + 1.0, p), y1 = i.y + 1.0;
  return mix(mix(h1(x0 + i.y * 57.0), h1(x1 + i.y * 57.0), f.x), mix(h1(x0 + y1 * 57.0), h1(x1 + y1 * 57.0), f.x), f.y);
}
void main() {
  if (u_k.x > 2.5) { // v50: a breath of air: wisps and fine threads that stream outwards on a slight curve and thin out in front, with no hard edge anywhere
    float q = v_q.y, sd = floor(u_x.y), a = fract(v_q.x * 0.5 + 0.5 + q * 0.13 + u_x.y * 0.37), run = q * 2.6 - u_t * 1.5 + sd;
    float big = wn(a * 9.0, run * 0.8, 9.0) * 0.62 + wn(a * 21.0, run * 1.7, 21.0) * 0.38, wisp = smoothstep(0.44, 0.78, big);
    float th = a * 34.0 + wn(a * 7.0, run * 0.6, 7.0) * 2.4, id = mod(floor(th), 34.0), l = fract(q * (0.8 + 0.5 * h1(id)) - u_t * (0.7 + 0.5 * h1(id + 5.0)) + h1(id + 9.0));
    float thread = (1.0 - smoothstep(0.02, 0.05 + 0.1 * l, abs(fract(th) - 0.5) * (0.35 + 0.65 * q))) * smoothstep(0.35, 0.8, l) * (1.0 - smoothstep(0.93, 1.0, l)) * step(0.45, h1(id + 3.0));
    float front = 0.72 + 0.28 * wn(a * 13.0, sd + u_t * 0.8, 13.0), feather = 1.0 - smoothstep(front - 0.34, front, q), hollow = smoothstep(u_x.x - 0.25, u_x.x + 0.4, q);
    gl_FragColor = vec4(mix(u_c.rgb, vec3(1.0), clamp(thread * 0.9 + wisp * 0.3, 0.0, 1.0)), clamp(wisp * 0.5 + thread * 0.85, 0.0, 1.0) * feather * hollow * u_c.a); return;
  }
  if (u_k.x < 0.5) {
    vec2 q = vec2(v_q.x, v_q.y * 2.0 - 1.0); float w = u_k.y; // even borders: across, one unit is the half angle
    vec2 d = vec2((1.0 - abs(q.x)) * w, (1.0 - abs(q.y)) * 0.85); float c = 0.34, m = min(d.x, d.y);
    if (d.x < c && d.y < c) m = c - length(vec2(c - d.x, c - d.y)); if (m < 0.0) discard;
    float rim = 1.0 - smoothstep(0.02, 0.085, m), halo = 1.0 - smoothstep(0.0, 0.42, m);
    float s = fract((q.x * w * 0.55 + q.y * 0.35) - u_t * 0.55), sheen = smoothstep(0.0, 0.1, s) * (1.0 - smoothstep(0.1, 0.24, s));
    float al = mix(0.2, 0.62, u_x.x) + halo * 0.2 + rim * 0.55 + sheen * mix(0.1, 0.22, u_x.x) + u_x.y * 0.35;
    gl_FragColor = vec4(mix(u_c.rgb, vec3(1.0), clamp(u_x.x + rim * 0.5 + u_x.y, 0.0, 1.0)), clamp(al, 0.0, 0.96) * u_c.a);
    return;
  }
  if (u_k.x > 1.5) { // v47: a whirl of wind: three arms that wind outwards, fine lines in them, and an edge where it ends
    float q = v_q.y, p3 = fract(v_q.x * 1.5 + q * 0.85 - u_t), arm = smoothstep(0.0, 0.07, p3) * (1.0 - smoothstep(0.07, 0.7, p3));
    float n = q * 7.0 + p3 * 1.6 + u_x.y, id = floor(n), f = abs(fract(n) - 0.5), ln = (1.0 - smoothstep(0.05 + 0.12 * h1(id), 0.2 + 0.14 * h1(id), f)) * smoothstep(0.0, 0.2, arm);
    float rim = smoothstep(0.86, 0.95, q) * (1.0 - smoothstep(0.985, 1.0, q)), al = (arm * 0.55 + ln * 0.95) * smoothstep(0.0, 0.3, q) * (1.0 - smoothstep(0.97, 1.0, q)) + rim * u_x.x * (0.45 + 0.55 * arm);
    gl_FragColor = vec4(mix(u_c.rgb, vec3(1.0), clamp(ln * 0.85 + rim * 0.35, 0.0, 1.0)), clamp(al, 0.0, 1.0) * u_c.a); return;
  }
  float x = v_q.x, r = v_q.y, end = 1.0 - x * x; // thick in the middle, pointed at both ends
  float inn = 1.0 - (0.2 + 0.62 * end) * (1.0 - 0.45 * u_x.x);
  float body = smoothstep(inn, 1.0, r) * smoothstep(0.0, 0.22, end);
  float bx = r * 17.0 - x * x * 1.6 + sin(x * 3.0 + u_x.y) * 0.5, id = floor(bx), f = fract(bx); // streaks: each a line of its own that slides along the fan
  float k = h1(id + u_x.y), k2 = h1(id * 1.7 + 3.1 + u_x.y), mid = mix(-0.75, 0.75, k) + (u_x.x - 0.35) * (k2 > 0.5 ? 1.0 : -1.0) * 0.55, len = 0.28 + 0.5 * k2;
  float lx = clamp(1.0 - abs(x - mid) / len, 0.0, 1.0), line = smoothstep(0.0, 0.25, lx) * (1.0 - smoothstep(0.08 + 0.12 * lx, 0.14 + 0.3 * lx, abs(f - 0.5)));
  float edge = smoothstep(1.0 - 0.02 - 0.11 * end, 0.965, r) * (1.0 - smoothstep(0.985, 1.0, r)) * smoothstep(0.0, 0.3, end);
  float al = body * 0.42 + line * smoothstep(inn - 0.15, inn + 0.2, r) * 0.95 + edge;
  gl_FragColor = vec4(mix(u_c.rgb, vec3(1.0), clamp(edge + line * 0.7, 0.0, 1.0)), clamp(al, 0.0, 1.0) * u_c.a);
}`;

// Instanced versions (v14): one draw call for every copy of the same mesh. Per instance: the model matrix's
// three axis columns and its position (an affine matrix: the 4th row is always 0 0 0 1, so its slots carry the
// flash colour and the glow), plus the colour tint. 8 vertex attributes in all, the WebGL 1 minimum.
const VS_MAIN_I = `
attribute vec3 a_pos;
attribute vec3 a_nrm;
attribute vec4 a_col;
attribute vec4 a_m0;
attribute vec4 a_m1;
attribute vec4 a_m2;
attribute vec4 a_m3;
attribute vec3 a_tint;
uniform mat4 u_viewProj;
uniform float u_texScale;
varying vec3 v_nrm;
varying vec4 v_col;
varying vec3 v_tint;
varying vec3 v_flash;
varying float v_glow;
varying vec3 v_tp;
varying vec3 v_tn;
varying vec2 v_wxz;
void main() {
  v_wxz = a_m0.xz * a_pos.x + a_m1.xz * a_pos.y + a_m2.xz * a_pos.z + a_m3.xz;
  v_tp = a_pos * u_texScale; v_tn = a_nrm;
  mat4 m = mat4(vec4(a_m0.xyz, 0.0), vec4(a_m1.xyz, 0.0), vec4(a_m2.xyz, 0.0), vec4(a_m3.xyz, 1.0));
  v_nrm = mat3(a_m0.xyz, a_m1.xyz, a_m2.xyz) * a_nrm;
  v_col = a_col;
  v_tint = a_tint;
  v_flash = vec3(a_m0.w, a_m1.w, a_m2.w);
  v_glow = a_m3.w;
  gl_Position = u_viewProj * m * vec4(a_pos, 1.0);
}`;

const FS_MAIN_I = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 v_tp;
varying vec3 v_tn;
varying vec2 v_wxz;
uniform sampler2D u_noise;
uniform vec4 u_cloud; // v23: cloud shadows: offset x, y, strength (0 = none), scale
vec3 clouds(vec2 p) { return u_cloud.z < 0.01 ? vec3(1.0) : mix(vec3(1.0), vec3(0.66, 0.71, 0.90), u_cloud.z * smoothstep(0.56, 0.625, texture2D(u_noise, p * u_cloud.w + u_cloud.xy).r)); }
uniform sampler2D u_tex;
uniform vec3 u_texP; // on (0/1), strength, 1 / 2 = a face, eyes open / closed
${FACE}// v18: a texture wrapped on by "triplanar" mapping (three flat projections blended by the face direction), so the
// low-poly models need no UV coordinates. The texture multiplies the part's colour (draw textures in light greys).
vec3 texCol() {
  vec3 w = abs(v_tn); w = w * w; w = w * w; w /= (w.x + w.y + w.z + 0.0001);
  vec4 t = texture2D(u_tex, v_tp.zy) * w.x + texture2D(u_tex, v_tp.xz) * w.y + texture2D(u_tex, v_tp.xy) * w.z;
  return mix(vec3(1.0), t.rgb, t.a * u_texP.y);
}
varying vec3 v_nrm;
varying vec4 v_col;
varying vec3 v_tint;
varying vec3 v_flash;
varying float v_glow;
uniform vec3 u_sky;
uniform vec3 u_bounce;
uniform vec3 u_sun;
uniform vec3 u_lightDir;
${LAMPS}void main() {
  vec3 n = normalize(v_nrm);
  float d = max(dot(n, u_lightDir), 0.0);
  vec3 amb = mix(u_bounce, u_sky, n.y * 0.5 + 0.5);
  vec3 base = v_col.rgb * v_tint;
  if (u_texP.z > 0.5) base = faceOn(base, v_tp, u_texP.z); else if (u_texP.x > 0.5) base *= texCol();
  vec3 lit = base * ((amb + u_sun * d) * clouds(v_wxz) + lamps(v_wxz, n, 0.5));
  float g = max(v_glow, v_col.a);
  gl_FragColor = vec4(mix(lit, base, g) + v_flash, 1.0);
}`;

const VS_SHADOW_I = `
attribute vec3 a_pos;
attribute vec4 a_m0;
attribute vec4 a_m1;
attribute vec4 a_m2;
attribute vec4 a_m3;
uniform mat4 u_viewProj;
uniform mat4 u_shadow;
void main() {
  mat4 m = mat4(vec4(a_m0.xyz, 0.0), vec4(a_m1.xyz, 0.0), vec4(a_m2.xyz, 0.0), vec4(a_m3.xyz, 1.0));
  gl_Position = u_viewProj * u_shadow * m * vec4(a_pos, 1.0);
}`;

const STRIDE = 19; // floats per instance
const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

let batches = 0;

/** Mesh copies collected over a pass and drawn with one instanced call per geometry (Renderer.flushMain / flushShadow). */
export class InstanceBatch {
  constructor() { this.id = batches++; this.order = []; } // v22: a geometry keeps its own group per batch (geo.slots), no look-up table
  reset() { for (const g of this.order) g.n = 0; this.order.length = 0; }
  /** m: model matrix (affine) or null; color [r,g,b]; flash [r,g,b] or null; glow 0..1. The matrix is copied now. */
  add(geo, m, color, flash, glow) {
    if (geo.subs) for (const s of geo.subs) this.add(s, m, color, flash, glow);
    if (!geo.count) return;
    const sl = geo.slots || (geo.slots = []);
    let g = sl[this.id];
    if (!g) g = sl[this.id] = { geo, n: 0, data: new Float32Array(STRIDE * 8), at: 0 };
    if (g.n === 0) this.order.push(g);
    if ((g.n + 1) * STRIDE > g.data.length) { const d = new Float32Array(g.data.length * 2); d.set(g.data); g.data = d; }
    const d = g.data, o = g.n * STRIDE, M = m || IDENT;
    d[o] = M[0]; d[o + 1] = M[1]; d[o + 2] = M[2]; d[o + 3] = flash ? flash[0] : 0;
    d[o + 4] = M[4]; d[o + 5] = M[5]; d[o + 6] = M[6]; d[o + 7] = flash ? flash[1] : 0;
    d[o + 8] = M[8]; d[o + 9] = M[9]; d[o + 10] = M[10]; d[o + 11] = flash ? flash[2] : 0;
    d[o + 12] = M[12]; d[o + 13] = M[13]; d[o + 14] = M[14]; d[o + 15] = glow || 0;
    if (color) { d[o + 16] = color[0]; d[o + 17] = color[1]; d[o + 18] = color[2]; } else { d[o + 16] = d[o + 17] = d[o + 18] = 1; }
    g.n++;
  }
  get count() { let n = 0; for (const g of this.order) n += g.n; return n; }
}

/** The classic height of the camera: 35.26 degrees (v57: it can be tilted). */
export const CLASSIC = Math.asin(1 / Math.sqrt(3));

export class Renderer {
  constructor(canvas, options = {}) {
    const opts = { antialias: options.antialias !== false, stencil: true, alpha: !!options.alpha, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!options.preserve };
    this.transparent = !!options.alpha;
    const gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!gl) throw new Error('WebGL is not available in this browser.');
    this.gl = gl;
    this.canvas = canvas;
    this.main = program(gl, VS_MAIN, FS_MAIN, ['a_pos', 'a_nrm', 'a_col']);
    this.shadow = program(gl, VS_SHADOW, FS_SHADOW, ['a_pos']);
    this.points = program(gl, VS_POINTS, FS_POINTS, ['a_pos', 'a_col', 'a_size']);
    this.pointBuf = gl.createBuffer();

    this.view = mat4.create();
    this.proj = mat4.create();
    this.viewProj = mat4.create();
    this.invViewProj = mat4.create();
    this.shadowMat = mat4.create();
    this.identity = mat4.create();
    this.zoom = 11;
    this.cam = { x: 0, z: 0 };
    this.camY = 0;
    this.yaw = Math.PI / 4;
    this.tilt = CLASSIC; // how high the camera stands (v57); slope: how steeply the line of sight falls
    this.width = 1;
    this.height = 1;
    this.cssW = 1;
    this.cssH = 1;
    this.lastGeo = null;
    this.light = { sky: [0.8, 0.85, 0.9], bounce: [0.4, 0.38, 0.3], sun: [0.8, 0.75, 0.6], dir: [-0.4, 0.8, 0.4], shadow: 0.35 };
    this.setLight({});
    this.clear = [0.5, 0.6, 0.7];
    this.stats = { draws: 0 };
    this.shadowCasting = true;
    this.src = { VS_SHADOW, VS_SHADOW_I, VS_MAIN, FS_MAIN, FS_SHADOW }; this.look = 'classic'; this.comic = false; // v21: see gl/comic.js
    this.initInstancing();
  }

  /** Instanced drawing where the browser has it (nearly all do); this.inst stays null otherwise and callers draw one by one. */
  initInstancing() {
    const gl = this.gl;
    this.inst = null;
    try {
      const ext = gl.getExtension('ANGLE_instanced_arrays');
      if (!ext || gl.getParameter(gl.MAX_VERTEX_ATTRIBS) < 8) return;
      this.mainI = program(gl, VS_MAIN_I, FS_MAIN_I, ['a_pos', 'a_nrm', 'a_col', 'a_m0', 'a_m1', 'a_m2', 'a_m3', 'a_tint']);
      this.shadowI = program(gl, VS_SHADOW_I, FS_SHADOW, ['a_pos', null, null, 'a_m0', 'a_m1', 'a_m2', 'a_m3']);
      this.instBuf = gl.createBuffer();
      this.instData = new Float32Array(STRIDE * 1024);
      this.inst = ext;
    } catch (err) { console.warn('Instanced drawing is off:', err); this.inst = null; }
  }

  /** Copy every group of a batch into one buffer upload; returns false when there is nothing to draw. */
  uploadBatch(batch) {
    const total = batch.count;
    if (!total) return false;
    if (total * STRIDE > this.instData.length) { let n = this.instData.length; while (n < total * STRIDE) n *= 2; this.instData = new Float32Array(n); }
    let at = 0;
    for (const g of batch.order) { this.instData.set(g.data.subarray(0, g.n * STRIDE), at * STRIDE); g.at = at; at += g.n; }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.instData.subarray(0, total * STRIDE), gl.DYNAMIC_DRAW);
    return true;
  }

  instAttribs(g, last) {
    const gl = this.gl, B = STRIDE * 4, o = g.at * B;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, B, o + i * 16);
    if (last >= 7) gl.vertexAttribPointer(7, 3, gl.FLOAT, false, B, o + 64);
  }

  instOn(last) { const gl = this.gl, ext = this.inst; for (let i = 3; i <= last; i++) { gl.enableVertexAttribArray(i); ext.vertexAttribDivisorANGLE(i, 1); } }
  instOff(last) { const gl = this.gl, ext = this.inst; for (let i = 3; i <= last; i++) { ext.vertexAttribDivisorANGLE(i, 0); gl.disableVertexAttribArray(i); } }

  /** Draw an opaque batch (lit, alpha 1), one call per geometry. */
  flushMain(batch) {
    if (!this.inst || !this.uploadBatch(batch)) return;
    const gl = this.gl, ext = this.inst, u = this.mainI.u, L = this.light;
    gl.useProgram(this.mainI.p);
    gl.uniformMatrix4fv(u.u_viewProj, false, this.viewProj);
    gl.uniform3fv(u.u_sky, L.sky); gl.uniform3fv(u.u_bounce, L.bounce); gl.uniform3fv(u.u_sun, L.sun); gl.uniform3fv(u.u_lightDir, L.dir);
    if (this.comic) this.comicUniforms(u, this.cutOn);
    this.cloudUniforms(u); this.lampUniforms(u);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
    this.instOn(7);
    for (const g of batch.order) {
      const geo = g.geo;
      gl.bindBuffer(gl.ARRAY_BUFFER, geo.vPos); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, geo.vNrm); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      if (geo.vCol) { gl.enableVertexAttribArray(2); gl.bindBuffer(gl.ARRAY_BUFFER, geo.vCol); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0); }
      else { gl.disableVertexAttribArray(2); gl.vertexAttrib4f(2, 1, 1, 1, 0); }
      this.bindTex(u, geo);
      this.instAttribs(g, 7);
      ext.drawArraysInstancedANGLE(gl.TRIANGLES, 0, geo.count, g.n);
      this.stats.draws++;
    }
    this.instOff(7);
    this.useMain();
  }

  /** Draw a shadow batch: call between shadowBegin and shadowEnd. */
  flushShadow(batch) {
    if (!this.inst || !this.uploadBatch(batch)) return;
    const gl = this.gl, ext = this.inst, u = this.shadowI.u;
    gl.useProgram(this.shadowI.p);
    gl.uniformMatrix4fv(u.u_viewProj, false, this.viewProj);
    gl.uniformMatrix4fv(u.u_shadow, false, this.shadowMat);
    gl.uniform1f(u.u_alpha, this.light.shadow); this.hgtUniforms(u);
    gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    this.instOn(6);
    for (const g of batch.order) {
      gl.bindBuffer(gl.ARRAY_BUFFER, g.geo.vPos); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      this.instAttribs(g, 6);
      if (g.geo.shade) ext.drawArraysInstancedANGLE(gl.TRIANGLES, 0, g.geo.shade, g.n);
      this.stats.draws++;
    }
    this.instOff(6);
    gl.useProgram(this.shadow.p);
    this.shadowGeo = null;
  }

  resize(cssW, cssH, dpr) {
    this.cssW = cssW; this.cssH = cssH;
    this.width = Math.max(1, Math.floor(cssW * dpr));
    this.height = Math.max(1, Math.floor(cssH * dpr));
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.gl.viewport(0, 0, this.width, this.height);
    this.updateCamera();
  }

  setLight(l) {
    const L = this.light;
    if (l.sky) L.sky = l.sky;
    if (l.bounce) L.bounce = l.bounce;
    if (l.sun) L.sun = l.sun;
    if (l.dir) { const d = l.dir, n = Math.hypot(...d) || 1; L.dir = [d[0] / n, d[1] / n, d[2] / n]; }
    if (l.shadow !== undefined) L.shadow = l.shadow;
    // planar shadow matrix: projects points onto y = 0.03 along the light direction
    const d = L.dir, m = this.shadowMat;
    mat4.identity(m);
    m[4] = -d[0] / d[1]; m[5] = 0; m[6] = -d[2] / d[1];
    m[13] = 0.03;
  }

  setCamera(x, z, zoom) {
    this.cam.x = x; this.cam.z = z;
    if (zoom) this.zoom = zoom;
    this.updateCamera();
  }

  updateCamera() {
    const aspect = this.cssW / this.cssH;
    const hh = this.zoom, hw = this.zoom * aspect;
    const T = this.tilt, a = this.yaw; this.slope = Math.tan(T); // yaw: the camera turns around the target (PI/4 = the classic view from +X+Z)
    const D = Math.max(60, Math.min(120, hh / this.slope + 15)), hk = D * Math.cos(T); // (a flat view sees far: the camera steps back, so that nothing in front is cut off)
    const eye = [this.cam.x + hk * Math.sin(a), this.camY + D * Math.sin(T), this.cam.z + hk * Math.cos(a)];
    mat4.lookAt(this.view, eye, [this.cam.x, this.camY, this.cam.z], [0, 1, 0]);
    mat4.ortho(this.proj, -hw, hw, -hh, hh, 1, 200);
    mat4.multiply(this.viewProj, this.proj, this.view);
    mat4.invert(this.invViewProj, this.viewProj);
  }

  /** World -> CSS pixel position. */
  project(x, y, z) {
    const c = mat4.transform(this.viewProj, x, y, z);
    return [(c[0] / c[3] * 0.5 + 0.5) * this.cssW, (1 - (c[1] / c[3] * 0.5 + 0.5)) * this.cssH];
  }

  /** CSS pixel -> point on the ground plane (y = 0). */
  unprojectGround(sx, sy) {
    const nx = (sx / this.cssW) * 2 - 1, ny = 1 - (sy / this.cssH) * 2;
    const a = mat4.transform(this.invViewProj, nx, ny, -1), b = mat4.transform(this.invViewProj, nx, ny, 1);
    const ax = a[0] / a[3], ay = a[1] / a[3], az = a[2] / a[3];
    const bx = b[0] / b[3], by = b[1] / b[3], bz = b[2] / b[3];
    const t = ay / (ay - by);
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t };
  }

  /** CSS pixel -> the point of the line of sight that is `y` metres up. */
  unprojectAt(sx, sy, y) {
    const nx = (sx / this.cssW) * 2 - 1, ny = 1 - (sy / this.cssH) * 2, a = mat4.transform(this.invViewProj, nx, ny, -1), b = mat4.transform(this.invViewProj, nx, ny, 1), t = (a[1] - y) / (a[1] - b[1]); // (straight on: no perspective)
    return { x: a[0] + (b[0] - a[0]) * t, z: a[2] + (b[2] - a[2]) * t };
  }

  /** Pixels per world unit at the current zoom. */
  get pixelsPerUnit() { return this.height / (2 * this.zoom); }

  /** Upload a geometry. `col` (optional) is an RGBA float array, 4 per vertex. */
  createGeometry(g) {
    const gl = this.gl;
    const mk = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    return { pos: g.pos, nrm: g.nrm, col: g.col || null, count: g.count, shade: g.shade === undefined ? g.count : g.shade, min: g.min, max: g.max, vPos: mk(g.pos), vNrm: mk(g.nrm), vCol: g.col ? mk(g.col) : null, tex: g.tex || null, subs: g.subs || null };
  }

  /** v79: other places for the same corners (the arms of the Kraken move). */
  refill(geo, pos, nrm) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, geo.vPos); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, geo.vNrm); gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.DYNAMIC_DRAW); }

  freeGeometry(geo) {
    const gl = this.gl;
    gl.deleteBuffer(geo.vPos); gl.deleteBuffer(geo.vNrm); if (geo.vCol) gl.deleteBuffer(geo.vCol);
    if (geo.subs) for (const s of geo.subs) this.freeGeometry(s);
  }

  /* -------------------------------------------------------------- textures (v18) */

  /** A texture by its source (a data: URL, or a path such as art/textures/bricks.svg). SVG, PNG, JPG, WebP all work:
   *  the picture is drawn onto a 256 x 256 canvas (power of two, so it can repeat) and uploaded once, then shared. */
  texture(src, face) {
    this.textures = this.textures || new Map();
    let t = this.textures.get(src);
    if (t) return t;
    const gl = this.gl;
    t = { tex: gl.createTexture(), ready: false, failed: false };
    this.textures.set(src, t);
    if (typeof Image === 'undefined' || typeof document === 'undefined') return t;
    const img = new Image();
    img.onload = () => {
      try {
        const N = face ? 512 : 256, W = face ? 1024 : N, c = document.createElement('canvas'); c.width = W; c.height = N;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, W, N);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, face ? gl.CLAMP_TO_EDGE : gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, face ? gl.CLAMP_TO_EDGE : gl.REPEAT);
        const an = gl.getExtension('EXT_texture_filter_anisotropic');
        if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        t.ready = true;
      } catch (e) { t.failed = true; console.warn('Texture could not be used:', src.slice(0, 80), e.message); }
    };
    img.onerror = () => { t.failed = true; console.warn('Texture not found:', src.slice(0, 80)); };
    const own = typeof window !== 'undefined' && window.__art && window.__art[src]; // the editors: the picture from the opened game folder
    img.src = own || (/^(data:|https?:|blob:)/.test(src) ? src : (typeof location !== 'undefined' && /\/editor\//.test(location.pathname) ? '../' : '') + src);
    return t;
  }

  /** Set the texture uniforms for one geometry (geo.tex = { src, scale, strength } or null). */
  bindTex(u, geo, frame) {
    const gl = this.gl, T = geo.tex, t = T && this.texture(T.src, T.face);
    if (t && t.ready) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.uniform1i(u.u_tex, 0); gl.uniform3f(u.u_texP, 1, T.strength, T.face ? frame || 1 : 0); gl.uniform1f(u.u_texScale, T.scale);
    } else gl.uniform3f(u.u_texP, 0, 0, 0);
  }

  /* -------------------------------------------------------------- frame */

  begin() {
    const gl = this.gl;
    this.rw = this.width; this.rh = this.height; this.cutOn = false;
    if (this.comic) this.comicTarget(); else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.rw, this.rh);
    gl.clearColor(this.clear[0], this.clear[1], this.clear[2], this.transparent ? 0 : 1);
    gl.clearStencil(0);
    gl.depthMask(true);
    gl.colorMask(true, true, true, true);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.disable(gl.BLEND);
    gl.disable(gl.STENCIL_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this.stats.draws = 0;
    this.useMain();
  }

  /** v23: cloud shadows: [offset x, offset y, strength, scale] or null for none. The pattern is the ready-made noise picture of the Comic look. */
  setClouds(c) { if (c) this.noise(); this.clouds = c; }

  /**
   * v33: the light of the lamps, as a picture seen from above (see lights.js): n x n dots over "span" metres round the middle of the map.
   * It stays on texture unit 3. null = no lamps.
   */
  setLamps(px, n, span, power) {
    const gl = this.gl; if (!px) { this.lamps = null; return; }
    gl.activeTexture(gl.TEXTURE3);
    if (!this.lampTex) { this.lampTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.lampTex); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); }
    gl.bindTexture(gl.TEXTURE_2D, this.lampTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (this.lampN !== n) { this.lampN = n; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, n, n, 0, gl.RGB, gl.UNSIGNED_BYTE, px); } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGB, gl.UNSIGNED_BYTE, px);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0); this.lamps = [0.5, 0.5, 1 / span, power];
  }
  lampUniforms(u) { const gl = this.gl, L = this.lamps; gl.uniform1i(u.u_lamp, 3); if (L) gl.uniform4f(u.u_lampP, L[0], L[1], L[2], L[3]); else gl.uniform4f(u.u_lampP, 0, 0, 0, 0); }

  cloudUniforms(u) {
    const c = this.clouds, gl = this.gl;
    if (!c) { gl.uniform4f(u.u_cloud, 0, 0, 0, 0); return; }
    gl.uniform1i(u.u_noise, 2); gl.uniform4f(u.u_cloud, c[0], c[1], c[2], c[3]);
  }

  useMain() {
    const gl = this.gl, u = this.main.u, L = this.light;
    gl.useProgram(this.main.p);
    gl.uniformMatrix4fv(u.u_viewProj, false, this.viewProj);
    gl.uniform3fv(u.u_sky, L.sky);
    gl.uniform3fv(u.u_bounce, L.bounce);
    gl.uniform3fv(u.u_sun, L.sun);
    gl.uniform3fv(u.u_lightDir, L.dir);
    if (this.comic) this.comicUniforms(u, this.cutOn);
    this.cloudUniforms(u); this.lampUniforms(u); if (u.u_hgt) this.hgtUniforms(u);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.disableVertexAttribArray(3);
    this.lastGeo = null;
  }

  bindMain(geo) {
    if (this.lastGeo === geo) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, geo.vPos);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, geo.vNrm);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    if (geo.vCol) {
      gl.enableVertexAttribArray(2);
      gl.bindBuffer(gl.ARRAY_BUFFER, geo.vCol);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    } else {
      gl.disableVertexAttribArray(2);
      gl.vertexAttrib4f(2, 1, 1, 1, 0);
    }
    this.lastGeo = geo;
  }

  /** v33: the curve of the next mesh (hair, cloth), or none. */
  setBend(u, b, P) { const gl = this.gl; if (b) { gl.uniform4f(u.u_bend, b.r[0], b.r[1], b.r[2], b.k); gl.uniform3fv(u.u_bendA, b.a); P.bent = true; } else if (P.bent) { gl.uniform4f(u.u_bend, 0, 0, 0, 0); P.bent = false; } }

  /** Draw a lit mesh. opts: flash [r,g,b] added colour, glow 0..1 self light, alpha, bend. */
  draw(geo, model, color, opts) {
    const gl = this.gl, u = this.main.u;
    if (geo.subs) for (const s of geo.subs) this.draw(s, model, color, opts);
    if (!geo.count) return;
    this.bindMain(geo);
    this.bindTex(u, geo, opts && opts.frame);
    gl.uniformMatrix4fv(u.u_model, false, model || this.identity);
    gl.uniform3fv(u.u_color, color || [1, 1, 1]);
    this.setBend(u, opts && opts.bend, this.main);
    if (opts) {
      gl.uniform3fv(u.u_flash, opts.flash || [0, 0, 0]);
      gl.uniform1f(u.u_glow, opts.glow || 0);
      gl.uniform1f(u.u_alpha, opts.alpha === undefined ? 1 : opts.alpha);
    } else {
      gl.uniform3f(u.u_flash, 0, 0, 0);
      gl.uniform1f(u.u_glow, 0);
      gl.uniform1f(u.u_alpha, 1);
    }
    // opts.solidBlend: inside the (additive) effects pass, blend normally so a colour keeps its own hue on a bright ground
    if (opts && opts.solidBlend) gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, geo.count);
    if (opts && opts.solidBlend) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    this.stats.draws++;
  }

  /** See-through meshes (tree nodes) over a finished solid picture: the class preview and the Model editor. */
  sheerDraw(nodes, flashOf, least = 0) {
    const gl = this.gl; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const n of nodes) this.draw(n.mesh.geo, n.world, n.mesh.color, { glow: n.mesh.glow, alpha: Math.max(least, n.mesh.alpha), flash: flashOf ? flashOf(n) : null, bend: n.mesh.bend });
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  /* ------------------------------------------------ high ground (v47) */

  /** The heights of the map: px: n x n dots (0..255 = 0..top metres) from (lo, lo), `step` metres apart; null: flat. They stay on texture unit 4. */
  setHeights(px, n, lo, step, top) {
    const gl = this.gl, had = !!this.hgt; this.hgt = null; this.hill = px ? top : 0;
    if (!px || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) { if (had) { const S = this.comic ? this.fx : this.classic || this.flat; this.main = S.main; this.shadow = S.shadow; this.shadowI = S.shadowI; this.lastGeo = null; } return; }
    gl.activeTexture(gl.TEXTURE4);
    if (!this.hgtTex) this.hgtTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.hgtTex); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, n, n, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, px); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0);
    const k = 1 / (n * step), o = (0.5 * step - lo) * k; this.hgt = [o, o, k, top]; this.useHeights();
  }
  /** Take the shaders that know about heights for the look in use (made the first time they are needed). */
  useHeights() {
    const gl = this.gl, U = this.ups || (this.ups = {}), q = this.comic ? 'comic' : 'classic'; if (!this.flat) this.flat = this.classic || { main: this.main, shadow: this.shadow, shadowI: this.shadowI };
    if (!U[q]) {
      const V = this.comic ? this.fx.src : this.src, S = this.src; U[q] = { main: program(gl, lifted(V.VS_MAIN, 'up'), V.FS_MAIN, ['a_pos', 'a_nrm', 'a_col']), shadow: program(gl, lifted(S.VS_SHADOW, 'shadow'), V.FS_SHADOW, ['a_pos']), shadowI: this.inst ? program(gl, lifted(S.VS_SHADOW_I, 'shadow'), V.FS_SHADOW, ['a_pos', null, null, 'a_m0', 'a_m1', 'a_m2', 'a_m3']) : null };
      if (U[q].main.u.u_noise !== undefined) { gl.useProgram(U[q].main.p); gl.uniform1i(U[q].main.u.u_noise, 2); }
    }
    this.up = U[q]; this.shadow = U[q].shadow; if (U[q].shadowI) this.shadowI = U[q].shadowI; this.lastGeo = null;
  }
  hgtUniforms(u) { const H = this.hgt, D = this.light.dir; if (!H) return; this.gl.uniform1i(u.u_hgt, 4); this.gl.uniform4f(u.u_hgtP, H[0], H[1], H[2], H[3]); if (u.u_sunD) this.gl.uniform3f(u.u_sunD, D[0], D[1], D[2]); }
  /** From here on everything is drawn on top of the ground under it (true), or where its matrix says (false). */
  lift(on) { if (!this.hgt) return; const S = this.comic ? this.fx : this.classic || this.flat; this.main = on ? this.up.main : S.main; this.useMain(); }

  /** Shadow pass: call begin, draw, end. Shadows are stencil-masked so overlaps do not darken twice. */
  shadowBegin() {
    const gl = this.gl;
    gl.useProgram(this.shadow.p);
    const u = this.shadow.u;
    gl.uniformMatrix4fv(u.u_viewProj, false, this.viewProj);
    gl.uniformMatrix4fv(u.u_shadow, false, this.shadowMat);
    gl.uniform1f(u.u_alpha, this.light.shadow); this.hgtUniforms(u);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.EQUAL, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.enableVertexAttribArray(0);
    gl.disableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    this.shadowGeo = null;
  }

  drawShadow(geo, model, bend) {
    const gl = this.gl;
    if (geo.subs) for (const sg of geo.subs) this.drawShadow(sg, model, bend);
    if (!geo.count) return;
    if (this.shadowGeo !== geo) {
      gl.bindBuffer(gl.ARRAY_BUFFER, geo.vPos);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      this.shadowGeo = geo;
    }
    gl.uniformMatrix4fv(this.shadow.u.u_model, false, model || this.identity); this.setBend(this.shadow.u, bend, this.shadow);
    if (geo.shade) gl.drawArrays(gl.TRIANGLES, 0, geo.shade); // (v38: baked scenery: only what throws a shadow)
    this.stats.draws++;
  }

  shadowEnd() {
    const gl = this.gl;
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    this.useMain();
  }

  /** Transparent / additive pass for effect meshes. */
  effectsBegin() {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    this.useMain();
  }

  effectsEnd() {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
  }

  /** v40: the spiral of a portal; S = { pos, r: [half height, half width], c: three colours, speed }. Between effectsBegin and effectsEnd. */
  drawSwirl(S, model, t, power) {
    const gl = this.gl; if (!this.swirl) { this.swirl = program(gl, VS_SWIRL, FS_SWIRL, ['a_q']); this.swirlBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.swirlBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW); }
    const u = this.swirl.u; gl.useProgram(this.swirl.p); gl.uniformMatrix4fv(u.u_viewProj, false, this.viewProj); gl.uniformMatrix4fv(u.u_model, false, model); gl.uniform4f(u.u_at, S.pos[1], S.pos[2] || 0, S.r[0], S.r[1]);
    gl.uniform1f(u.u_t, (t * (S.speed || 1)) % 628.3185); gl.uniform1f(u.u_power, power || 0); gl.uniform3fv(u.u_c0, S.c[0]); gl.uniform3fv(u.u_c1, S.c[1]); gl.uniform3fv(u.u_c2, S.c[2]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.swirlBuf); gl.enableVertexAttribArray(0); for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); this.lastGeo = null; this.stats.draws++;
  }

  /** v44: a guard's shield or a wave of wind (FS_VEIL). o: { kind, half, bowl, t, color, a, x: [2 numbers] }. Between effectsBegin() and useMain(). */
  drawVeil(model, o) {
    const gl = this.gl; if (this.hgt && !this.veilUp) this.veilUp = program(gl, lifted(VS_VEIL, 'up'), FS_VEIL, ['a_q']); if (!this.veil) {
      this.veil = program(gl, VS_VEIL, FS_VEIL, ['a_q']); const N = 28, M = 7, d = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const x0 = i / N * 2 - 1, x1 = (i + 1) / N * 2 - 1, y0 = j / M, y1 = (j + 1) / M; d.push(x0, y0, x1, y0, x1, y1, x0, y0, x1, y1, x0, y1); }
      this.veilN = d.length / 2; this.veilBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.veilBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
    }
    const VP = this.hgt ? this.veilUp : this.veil, u = VP.u; gl.useProgram(VP.p); this.hgtUniforms(u); gl.uniformMatrix4fv(u.u_viewProj, false, this.viewProj); gl.uniformMatrix4fv(u.u_model, false, model);
    gl.uniform4f(u.u_k, o.kind, o.half || 0, o.bowl || 0, o.inner || 0); gl.uniform1f(u.u_t, o.t % 100); gl.uniform4f(u.u_c, o.color[0], o.color[1], o.color[2], o.a); gl.uniform2f(u.u_x, o.x[0], o.x[1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.veilBuf); gl.enableVertexAttribArray(0); for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.CULL_FACE); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, this.veilN); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); if (o.glow > 0.01) { gl.uniform4f(u.u_c, o.color[0], o.color[1], o.color[2], o.a * o.glow); gl.drawArrays(gl.TRIANGLES, 0, this.veilN); } this.lastGeo = null; this.stats.draws++;
  }

  /** data = Float32Array of [x,y,z, r,g,b,a, size] per point (additive). */
  drawPoints(data, count) {
    if (!count) return;
    const gl = this.gl, u = this.points.u;
    gl.useProgram(this.points.p);
    gl.uniformMatrix4fv(u.u_viewProj, false, this.viewProj);
    gl.uniform1f(u.u_scale, this.pixelsPerUnit * ((this.rw || this.width) / this.cssW));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pointBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * 8), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.disableVertexAttribArray(3);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 12);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 28);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    this.lastGeo = null;
    this.stats.draws++;
  }
}

Object.assign(Renderer.prototype, comicMethods);
