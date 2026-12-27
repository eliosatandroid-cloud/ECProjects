/**
 * The Comic look (v21, optional): ink outlines, stepped light, painted ground, cut-aways and eroding smoke.
 * These are methods added to the Renderer. Nothing here is compiled or run until setLook('comic' | 'light') is called;
 * with 'classic' the renderer uses its own original shaders.
 */
import { program, BEND, LAMPS, FACE } from './program.js';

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
varying vec3 v_lp;
varying vec3 v_wp;
${BEND}void main() {
  vec3 P = bend(a_pos, a_pos); v_nrm = mat3(u_model[0].xyz, u_model[1].xyz, u_model[2].xyz) * bend(a_pos, a_nrm);
  v_col = a_col;
  v_tp = a_pos * u_texScale; v_tn = a_nrm; v_lp = a_pos; v_wp = (u_model * vec4(P, 1.0)).xyz;
  gl_Position = u_viewProj * vec4(v_wp, 1.0);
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

// ---- comic look ----
const float u_comic = 1.0;
uniform vec3 u_eye;         // towards the camera
uniform float u_cutN;       // > 0: this mesh is cut away in front of the actors in u_cut (xyz, radius)
uniform vec4 u_cut[8];
varying vec3 v_wp;
varying vec3 v_lp;
uniform sampler2D u_noise; // v22: ready-mixed patterns (see noiseTexture)
float vn(vec2 p){ return texture2D(u_noise,p*0.015625+0.5).b; }
float fbm(vec2 p){ return texture2D(u_noise,(p-1.0)*0.05).r; }
float cel(float d, float w){ d += (w-0.5)*0.16; return 0.24 + 0.36*smoothstep(0.16,0.20,d) + 0.44*smoothstep(0.52,0.56,d); }
void cutAway(){
  if (u_cutN < 0.5 || v_wp.y < 0.4) return;
  float rag = (vn(vec2(v_wp.x+v_wp.z, v_wp.y*1.3+v_wp.x)*3.2)-0.5)*0.55 + (vn(vec2(v_wp.z-v_wp.x, v_wp.y)*9.0)-0.5)*0.10;
  for (int i=0;i<8;i++){
    if (float(i) >= u_cutN) break;
    vec3 q = v_wp - u_cut[i].xyz; float al = dot(q,u_eye);
    if (al > 0.8 && length(q - u_eye*al) < u_cut[i].w*(1.0+rag)) discard;
  }
}
uniform float u_hill; // v49: the height of the high ground: flat rock up there is ground too (painted, and without ink lines)
bool level(float y) { return y < 0.06 || abs(y - u_hill) < 0.06; }
vec3 paintIt(vec3 b, float ny, float w){
  if (ny > 0.98 && level(v_lp.y)) { // the ground: big soft patches of warmer and cooler colour, then small dry-brush flecks
    float a = fbm(v_lp.xz*0.17+11.0), c = texture2D(u_noise,(v_lp.xz*vec2(5.5,1.6)+3.0)*0.015625+0.5).g;
    b = mix(b, b*vec3(1.24,1.12,0.84), smoothstep(0.53,0.555,a)*0.7);
    b = mix(b, b*vec3(0.80,0.92,1.06), smoothstep(0.445,0.42,a)*0.7);
    b *= 1.0 + 0.10*smoothstep(0.66,0.69,c)*smoothstep(0.42,0.5,w) - 0.07*smoothstep(0.70,0.73,vn(v_lp.xz*vec2(2.1,6.3)+40.0));
  }
  return b*(0.94 + 0.07*smoothstep(0.40,0.43,w) + 0.08*smoothstep(0.56,0.585,w));
}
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
  float d = max(dot(n, u_lightDir), 0.0), w = 0.5;
  if (u_comic > 0.5) { cutAway(); w = fbm((abs(n.y)>0.6 ? v_lp.xz : vec2(v_lp.x+v_lp.z, v_lp.y))*0.55+3.1); d = cel(d, w); }
  vec3 amb = mix(u_bounce, u_sky, n.y * 0.5 + 0.5);
  vec3 base = v_col.rgb * u_color;
  if (u_texP.z > 0.5) base = faceOn(base, v_tp, u_texP.z); else if (u_texP.x > 0.5) base *= texCol();
  vec3 lit;
  if (u_comic > 0.5) { base = paintIt(base, n.y, w); lit = base * ((amb*mix(vec3(0.78,0.78,1.06),vec3(1.0),d) + u_sun * d * 1.12) * clouds(v_wp.xz) + lamps(v_wp.xz, n, v_wp.y)); }
  else lit = base * (amb + u_sun * d);
  float g = max(u_glow, v_col.a);
  gl_FragColor = vec4(mix(lit, base, g) + u_flash, (u_comic > 0.5 && ((n.y > 0.98 && level(v_lp.y)) || v_col.a < -0.1) && u_alpha > 0.99) ? 0.0 : u_alpha);
}`;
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
varying vec3 v_lp;
varying vec3 v_wp;
void main() {
  v_tp = a_pos * u_texScale; v_tn = a_nrm; v_lp = a_pos; v_wp = a_m0.xyz * a_pos.x + a_m1.xyz * a_pos.y + a_m2.xyz * a_pos.z + a_m3.xyz;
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

// ---- comic look ----
const float u_comic = 1.0;
uniform vec3 u_eye;         // towards the camera
uniform float u_cutN;       // > 0: this mesh is cut away in front of the actors in u_cut (xyz, radius)
uniform vec4 u_cut[8];
varying vec3 v_wp;
varying vec3 v_lp;
uniform sampler2D u_noise; // v22: ready-mixed patterns (see noiseTexture)
float vn(vec2 p){ return texture2D(u_noise,p*0.015625+0.5).b; }
float fbm(vec2 p){ return texture2D(u_noise,(p-1.0)*0.05).r; }
float cel(float d, float w){ d += (w-0.5)*0.16; return 0.24 + 0.36*smoothstep(0.16,0.20,d) + 0.44*smoothstep(0.52,0.56,d); }
void cutAway(){
  if (u_cutN < 0.5 || v_wp.y < 0.4) return;
  float rag = (vn(vec2(v_wp.x+v_wp.z, v_wp.y*1.3+v_wp.x)*3.2)-0.5)*0.55 + (vn(vec2(v_wp.z-v_wp.x, v_wp.y)*9.0)-0.5)*0.10;
  for (int i=0;i<8;i++){
    if (float(i) >= u_cutN) break;
    vec3 q = v_wp - u_cut[i].xyz; float al = dot(q,u_eye);
    if (al > 0.8 && length(q - u_eye*al) < u_cut[i].w*(1.0+rag)) discard;
  }
}
vec3 paintIt(vec3 b, float ny, float w){
  if (ny > 0.98 && v_lp.y < 0.06) { // the ground: big soft patches of warmer and cooler colour, then small dry-brush flecks
    float a = fbm(v_lp.xz*0.17+11.0), c = texture2D(u_noise,(v_lp.xz*vec2(5.5,1.6)+3.0)*0.015625+0.5).g;
    b = mix(b, b*vec3(1.24,1.12,0.84), smoothstep(0.53,0.555,a)*0.7);
    b = mix(b, b*vec3(0.80,0.92,1.06), smoothstep(0.445,0.42,a)*0.7);
    b *= 1.0 + 0.10*smoothstep(0.66,0.69,c)*smoothstep(0.42,0.5,w) - 0.07*smoothstep(0.70,0.73,vn(v_lp.xz*vec2(2.1,6.3)+40.0));
  }
  return b*(0.94 + 0.07*smoothstep(0.40,0.43,w) + 0.08*smoothstep(0.56,0.585,w));
}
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
  float d = max(dot(n, u_lightDir), 0.0), w = 0.5;
  if (u_comic > 0.5) { cutAway(); w = fbm((abs(n.y)>0.6 ? v_lp.xz : vec2(v_lp.x+v_lp.z, v_lp.y))*0.55+3.1); d = cel(d, w); }
  vec3 amb = mix(u_bounce, u_sky, n.y * 0.5 + 0.5);
  vec3 base = v_col.rgb * v_tint;
  if (u_texP.z > 0.5) base = faceOn(base, v_tp, u_texP.z); else if (u_texP.x > 0.5) base *= texCol();
  vec3 lit;
  if (u_comic > 0.5) { base = paintIt(base, n.y, w); lit = base * ((amb*mix(vec3(0.78,0.78,1.06),vec3(1.0),d) + u_sun * d * 1.12) * clouds(v_wp.xz) + lamps(v_wp.xz, n, v_wp.y)); }
  else lit = base * (amb + u_sun * d);
  float g = max(v_glow, v_col.a);
  gl_FragColor = vec4(mix(lit, base, g) + v_flash, 1.0);
}`;
const FS_SHADOW = `
precision mediump float;
uniform float u_alpha;
const float u_comic = 1.0;
void main() { gl_FragColor = u_comic > 0.5 ? vec4(0.12, 0.10, 0.36, min(1.0, u_alpha * 1.45)) : vec4(0.0, 0.0, 0.0, u_alpha); }`;
const VS_PUFF = `
attribute vec3 a_pos; attribute vec4 a_i0; attribute vec4 a_i1; attribute vec4 a_i2;
uniform mat4 u_viewProj;
varying vec3 v_n; varying vec3 v_wp; varying vec4 v_c; varying vec2 v_s;
void main() {
  float s = a_i2.x; vec3 p = a_pos;
  float b = sin(p.x*4.3+s)*sin(p.y*4.9+s*1.7)*sin(p.z*4.1+s*2.3) + 0.5*sin(p.x*8.1-s)*sin(p.y*7.7+s)*sin(p.z*8.9+s*1.3);
  v_n = p; v_c = a_i1; v_s = a_i2.xy;
  vec3 w = a_i0.xyz + p * a_i0.w * (1.0 + 0.26*b);
  if (a_i0.y > -0.4) w.y = max(w.y, 0.04); // (v75.1: far below the deck of a ship is the sea)
  v_wp = w; gl_Position = u_viewProj * vec4(w, 1.0);
}`;
const FS_PUFF = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 v_n; varying vec3 v_wp; varying vec4 v_c; varying vec2 v_s;
uniform vec3 u_lightDir; uniform vec3 u_eye; uniform float u_cutN; uniform vec4 u_cut[8];
uniform sampler2D u_noise; // v22: ready-mixed patterns (see noiseTexture)
float vn(vec2 p){ return texture2D(u_noise,p*0.015625+0.5).b; }
void main() {
  vec3 n = normalize(v_n); vec2 q = vec2(n.x+n.y*0.6, n.z-n.y*0.5)*1.9 + v_s.x*3.7;
  float a = vn(q)*0.62 + vn(q*2.7+5.0)*0.38, eat = v_c.a;
  for (int i=0;i<8;i++){ // sketchy where it would hide an actor
    if (float(i) >= u_cutN) break;
    vec3 d = v_wp - u_cut[i].xyz; float al = dot(d,u_eye);
    if (al > -0.3) eat = max(eat, 0.66*(1.0 - smoothstep(0.55, 1.0, length(d-u_eye*al)/u_cut[i].w)));
  }
  if (a < eat) discard;
  float L = dot(n,u_lightDir)*0.5+0.5 + (vn(q*1.7+9.0)-0.5)*0.42;
  vec3 c = v_c.rgb * mix(vec3(0.60,0.66,0.92), mix(vec3(0.84,0.89,1.0), vec3(1.0), smoothstep(0.62,0.65,L)), smoothstep(0.40,0.43,L));
  float hot = v_s.y; // fire: a pale yellow heart that shrinks as it cools
  c = mix(c, vec3(1.0,0.86,0.36), smoothstep(0.0,0.04, a + n.y*0.35 - 1.25 + hot)*step(0.01,hot));
  if (a < eat + 0.035 && eat > 0.05) c *= 0.80; // a darker rim round each hole
  gl_FragColor = vec4(c, 0.0);
}`;
const VS_POST = 'attribute vec2 a_pos; varying vec2 v; void main(){ v=a_pos*0.5+0.5; gl_Position=vec4(a_pos,0.0,1.0); }';
const FS_POST = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v; uniform sampler2D c; uniform sampler2D z; uniform vec2 px; uniform float wpp; uniform float lw; uniform float bright; uniform float lines;
float D(vec2 o){ return texture2D(z, v+o*px*lw).r*199.0; }
float lum(vec3 q){ return dot(q,vec3(0.3,0.59,0.11)); }
void main(){
  float m=D(vec2(0)), l=D(vec2(-1,0)), r=D(vec2(1,0)), u=D(vec2(0,1)), b=D(vec2(0,-1));
  float e=max(abs(l+r-2.0*m),abs(u+b-2.0*m))/(wpp*lw);  // zero on any flat face: only silhouettes and creases remain
  vec4 C=texture2D(c,v), N=texture2D(c,v+vec2(0,px.y)), S=texture2D(c,v-vec2(0,px.y)), E=texture2D(c,v+vec2(px.x,0)), W=texture2D(c,v-vec2(px.x,0));
  float mk=max(C.a,max(max(N.a,S.a),max(E.a,W.a)));
  float ink=mix(0.08,1.0,smoothstep(0.6,0.95,mk))*max(smoothstep(0.55,1.1,e)*0.55, smoothstep(5.0,9.0,e));
  // cheap edge smoothing (the off-screen picture has no antialiasing of its own)
  float ln=lum(N.rgb), ls=lum(S.rgb), le=lum(E.rgb), lo=lum(W.rgb), lc=lum(C.rgb);
  float con=max(max(ln,ls),max(max(le,lo),lc))-min(min(ln,ls),min(min(le,lo),lc));
  vec3 a=mix(C.rgb,(N.rgb+S.rgb+E.rgb+W.rgb)*0.25, smoothstep(0.05,0.2,con)*0.5);
  float g=lum(a);
  a=mix(vec3(g),a,1.22);
  a=mix(a*vec3(0.80,0.84,1.28)+vec3(0.012,0.008,0.045), a*vec3(1.08,1.02,0.93), smoothstep(0.08,0.55,g));
  a=mix(a, mix(vec3(g),a,0.78)*0.74, smoothstep(0.42,0.95,g)*0.9); // keep sand and snow from glaring
  if (bright != 1.0) a=1.0-pow(max(vec3(0.0),1.0-a),vec3(bright)); // lifts dark and middle tones, never burns out the bright ones
  a=mix(a, a*vec3(0.26,0.23,0.34)+vec3(0.015,0.01,0.035), min(1.0,ink*lines)); // ink is a deep shade of the surface's own colour, not black
  a*=1.0-0.08*smoothstep(0.5,0.85,length(v-0.5));
  gl_FragColor=vec4(a,1.0);
}`;

/**
 * A 512 x 512 picture of ready-mixed random patterns, made once (v22). The v21 shaders added up 3 to 9 layers of random numbers for
 * every pixel of every frame; now one look-up gives the finished mix. It uses the same random numbers, so the look is the same.
 * red: the soft paint mix (repeats every 20 cells) / green: the dry-brush flecks (64) / blue: plain noise (64)
 */
function noiseTexture(gl) {
  const f = Math.fround, fract = (v) => f(v - Math.floor(v)), N = 512, px = new Uint8Array(N * N * 4);
  const hash = (x, y) => {
    let a = fract(f(x * f(123.34))), b = fract(f(y * f(345.45)));
    const d = f(f(a * f(a + f(34.345))) + f(b * f(b + f(34.345)))); a = f(a + d); b = f(b + d);
    return fract(f(a * b));
  };
  /** One layer: noise at (x, y) that repeats after nx, ny cells, counted from the cell of x0, y0. */
  const layer = (x0, y0, nx, ny) => {
    const ax = Math.floor(x0), ay = Math.floor(y0), T = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) T[j * nx + i] = hash(ax + i, ay + j);
    return (x, y) => {
      const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
      const i0 = (i - ax) % nx, i1 = (i0 + 1) % nx, j0 = ((j - ay) % ny) * nx, j1 = ((j - ay + 1) % ny) * nx;
      return (T[j0 + i0] * (1 - u) + T[j0 + i1] * u) * (1 - v) + (T[j1 + i0] * (1 - u) + T[j1 + i1] * u) * v;
    };
  };
  const a1 = layer(1, 1, 20, 20), a2 = layer(9.6, 9.6, 46, 46), a3 = layer(6.8, 6.8, 102, 102); // starts at 1: the middle of the map keeps its v21 patches
  const b1 = layer(-32, -32, 64, 64), b2 = layer(-70, -67.8125, 128, 124), c1 = layer(-32, -32, 64, 64);
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) {
    const u = (x + 0.5) / N, v = (y + 0.5) / N, p = 1 + u * 20, q = 1 + v * 20, s = u * 64 - 32, t = v * 64 - 32;
    px[o] = 255 * (a1(p, q) * 0.55 + a2(p * 2.3 + 7.3, q * 2.3 + 7.3) * 0.28 + a3(p * 5.1 + 1.7, q * 5.1 + 1.7) * 0.17) + 0.5;
    px[o + 1] = 255 * (b1(s, t) * 0.6 + b2((s - 3) * 2, (t - 3) * 1.9375) * 0.4) + 0.5;
    px[o + 2] = 255 * c1(s, t) + 0.5; px[o + 3] = 255;
  }
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); // stays on unit 2: nothing else uses it
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  return t;
}

export const comicMethods = {
  /* -------------------------------------------------------------- comic look */

  /** look: 'comic', 'light' (drawn at 70% size) or 'classic'. Falls back to classic when the device lacks what it needs. */
  setLook(look) {
    const gl = this.gl;
    if (look !== 'classic' && !this.fx) {
      try {
        const ext = gl.getExtension('WEBGL_depth_texture');
        if (!ext || !this.inst) throw new Error('depth textures or instancing missing');
        const F = { src: { VS_MAIN, FS_MAIN, FS_SHADOW }, ext, main: program(gl, VS_MAIN, FS_MAIN, ['a_pos', 'a_nrm', 'a_col']), mainI: program(gl, VS_MAIN_I, FS_MAIN_I, ['a_pos', 'a_nrm', 'a_col', 'a_m0', 'a_m1', 'a_m2', 'a_m3', 'a_tint']), shadow: program(gl, this.src.VS_SHADOW, FS_SHADOW, ['a_pos']), shadowI: program(gl, this.src.VS_SHADOW_I, FS_SHADOW, ['a_pos', null, null, 'a_m0', 'a_m1', 'a_m2', 'a_m3']), post: program(gl, VS_POST, FS_POST, ['a_pos']), puff: program(gl, VS_PUFF, FS_PUFF, ['a_pos', null, null, 'a_i0', 'a_i1', 'a_i2']) };
        F.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, F.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        F.ibuf = gl.createBuffer(); F.idata = new Float32Array(12 * 400);
        // a smooth ball: an icosahedron split twice
        const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
        let T = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map((f) => f.map((i) => V[i]));
        const nz = (q) => { const L = Math.hypot(...q); return q.map((k) => k / L); }, mid = (p, q) => nz([p[0] + q[0], p[1] + q[1], p[2] + q[2]]);
        T = T.map((f) => f.map(nz));
        for (let k = 0; k < 2; k++) T = T.flatMap(([p, q, o]) => { const x = mid(p, q), y = mid(q, o), z = mid(o, p); return [[p, x, z], [x, q, y], [z, y, o], [x, y, z]]; });
        const P = new Float32Array(T.flat(2)); F.ballN = P.length / 3; F.ball = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, F.ball); gl.bufferData(gl.ARRAY_BUFFER, P, gl.STATIC_DRAW);
        this.noise();
        for (const P of [F.main, F.mainI, F.puff]) { gl.useProgram(P.p); gl.uniform1i(P.u.u_noise, 2); }
        this.fx = F;
      } catch (err) { console.warn('Comic look is off:', err.message); look = 'classic'; this.lookErr = err.message; }
    }
    if (!this.classic) this.classic = { main: this.main, mainI: this.mainI, shadow: this.shadow, shadowI: this.shadowI }; // the original shaders, untouched
    const S = look === 'classic' ? this.classic : this.fx;
    this.main = S.main; this.mainI = S.mainI; this.shadow = S.shadow; this.shadowI = S.shadowI; this.lastGeo = null;
    this.look = look; this.comic = look !== 'classic'; if (this.hgt) this.useHeights();
    return look;
  },

  /** The ready-made noise picture (made at the first use, on texture unit 2). */
  noise() { return this.noiseTex || (this.noiseTex = noiseTexture(this.gl)); },

  comicTarget() {
    const gl = this.gl, F = this.fx, k = this.look === 'light' ? 0.7 : 1, W = Math.max(2, Math.round(this.width * k)), H = Math.max(2, Math.round(this.height * k));
    this.rw = W; this.rh = H;
    if (F.w !== W || F.h !== H) {
      F.w = W; F.h = H; F.fb = F.fb || gl.createFramebuffer(); F.c = F.c || gl.createTexture(); F.z = F.z || gl.createTexture();
      const set = (t, f) => { gl.bindTexture(gl.TEXTURE_2D, t); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, f); };
      gl.activeTexture(gl.TEXTURE0);
      set(F.c, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      set(F.z, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_STENCIL, W, H, 0, gl.DEPTH_STENCIL, F.ext.UNSIGNED_INT_24_8_WEBGL, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, F.c, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, F.z, 0);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.fb);
  },

  comicEnd() {
    if (!this.comic) return;
    const gl = this.gl, F = this.fx, u = F.post.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(F.post.p);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
    for (let i = 1; i < 8; i++) gl.disableVertexAttribArray(i);
    gl.enableVertexAttribArray(0); gl.bindBuffer(gl.ARRAY_BUFFER, F.quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, F.z); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, F.c);
    gl.uniform1i(u.c, 0); gl.uniform1i(u.z, 1); gl.uniform2f(u.px, 1 / F.w, 1 / F.h);
    gl.uniform1f(u.wpp, (2 * this.zoom) / F.h); gl.uniform1f(u.lw, Math.max(1, F.h / 800) * (this.lineW || 1)); gl.uniform1f(u.bright, this.bright || 1); gl.uniform1f(u.lines, this.lines === undefined ? 0.55 : this.lines);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    this.lastGeo = null; this.stats.draws++;
  },

  /** Actors that scenery is cut away for: Float32Array of [x, y, z, radius] (up to 8). */
  setCuts(data, n) { this.cutData = data; this.cutN = n; },
  /** Turn the cut-away on or off for what is drawn next. */
  cut(on) { this.cutOn = on && this.comic; if (this.comic) this.gl.uniform1f(this.main.u.u_cutN, this.cutOn ? this.cutN : 0); },
  comicUniforms(u, cut) {
    const gl = this.gl;
    if (!this.comic) return;
    const V = this.view; gl.uniform3f(u.u_eye, V[2], V[6], V[10]);
    gl.uniform1f(u.u_cutN, cut ? this.cutN || 0 : 0); if (u.u_hill) gl.uniform1f(u.u_hill, this.hill || 0);
    if (this.cutData) gl.uniform4fv(u['u_cut[0]'], this.cutData);
  },

  /** Smoke: list of puffs { x, y, z, r, c: [r, g, b], eat, seed, hot }. */
  drawPuffs(list, dim) {
    if (!this.comic || !list.length) return;
    const gl = this.gl, F = this.fx, u = F.puff.u, ext = this.inst, d = F.idata; let n = 0;
    for (const q of list) { if (!(q.t > 0)) continue; if (n >= 400) break; const o = n++ * 12; d[o] = q.x; d[o + 1] = q.y; d[o + 2] = q.z; d[o + 3] = q.r; const k = dim && !(q.hot > 0) ? dim(q.x, q.z) : 1; d[o + 4] = q.c[0] * k; d[o + 5] = q.c[1] * k; d[o + 6] = q.c[2] * k; d[o + 7] = q.eat; d[o + 8] = q.seed; d[o + 9] = q.hot; }
    if (!n) return;
    gl.useProgram(F.puff.p);
    gl.uniformMatrix4fv(u.u_viewProj, false, this.viewProj); gl.uniform3fv(u.u_lightDir, this.light.dir);
    const V = this.view; gl.uniform3f(u.u_eye, V[2], V[6], V[10]);
    gl.uniform1f(u.u_cutN, this.cutN || 0); if (this.cutData) gl.uniform4fv(u['u_cut[0]'], this.cutData);
    gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.enableVertexAttribArray(0);
    gl.bindBuffer(gl.ARRAY_BUFFER, F.ball); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, F.ibuf); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * 12), gl.DYNAMIC_DRAW);
    this.instOn(5);
    for (let i = 0; i < 3; i++) gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 48, i * 16);
    ext.drawArraysInstancedANGLE(gl.TRIANGLES, 0, F.ballN, n);
    this.instOff(5); this.stats.draws++;
    this.useMain();
  },
};
