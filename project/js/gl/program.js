/** Compile and link a WebGL program; `u` holds its uniform locations by name. */
function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('Shader error: ' + gl.getShaderInfoLog(sh));
  return sh;
}

export function program(gl, vs, fs, attribs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  attribs.forEach((a, i) => { if (a) gl.bindAttribLocation(p, i, a); });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Program link error: ' + gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    u[info.name] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}

/** Shared by all vertex shaders of single meshes (v33). */
export const BEND = `uniform vec4 u_bend; uniform vec3 u_bendA; // v33: a strand that curves: the turn at its tip, 1 / its length; its direction
vec3 bend(vec3 p, vec3 q) { // q: the point (p itself, or the normal that belongs to p)
  if (u_bend.w <= 0.0) return q;
  float a = length(u_bend.xyz) * clamp(dot(p, u_bendA) * u_bend.w, 0.0, 1.25); if (a < 0.0005) return q;
  vec3 k = normalize(u_bend.xyz); float c = cos(a); return q * c + cross(k, q) * sin(a) + k * dot(k, q) * (1.0 - c);
}
`;

/** v34: a face painted on a head ("wrap": "face"): the picture has two halves, eyes open and eyes closed (f = 1 or 2). p: the point on the head, in metres. */
export const FACE = `vec3 faceOn(vec3 base, vec3 p, float f) {
  float a = atan(-p.z, p.x + 0.06) / 2.5, v = (p.y + 0.135) / 0.24, e = min(0.5 - abs(a), min(v, 1.0 - v)); if (e <= 0.004) return base;
  return mix(base, texture2D(u_tex, vec2((a + 0.5 + (f > 1.5 ? 1.0 : 0.0)) * 0.5, v)).rgb, smoothstep(0.004, 0.03, e));
}
`;

/** Shared by all shaders of lit meshes (v33). */
export const LAMPS = `uniform sampler2D u_lamp; uniform vec4 u_lampP; // v33: lamps: offset, dots per metre, strength (0 = none)
vec3 lamps(vec2 p, vec3 n, float y) { return u_lampP.w <= 0.0 ? vec3(0.0) : texture2D(u_lamp, (p + n.xz * 0.9) * u_lampP.z + u_lampP.xy).rgb * u_lampP.w * (0.75 + 0.35 * n.y) * (1.0 - 0.35 * smoothstep(0.5, 3.5, y)); } // (a side that faces the lamp looks up a brighter spot)
`;
