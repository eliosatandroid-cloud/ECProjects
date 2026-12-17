// Minimal glTF 2.0 / GLB loader.
// Supported: meshes with triangles, node transforms, vertex colours or material base colours.
// Not supported yet: textures, skinning and animation clips (the model is drawn as a static mesh).
import { mat4 } from './math.js';

const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

async function readBuffers(json, glbBin, baseUrl) {
  const out = [];
  for (let i = 0; i < (json.buffers || []).length; i++) {
    const b = json.buffers[i];
    if (!b.uri) { out.push(glbBin); continue; }
    const url = /^data:/.test(b.uri) ? b.uri : new URL(b.uri, baseUrl).href;
    const res = await fetch(url);
    if (!res.ok) throw new Error('buffer ' + b.uri + ' not found');
    out.push(await res.arrayBuffer());
  }
  return out;
}

function readAccessor(json, buffers, index, asFloat) {
  const acc = json.accessors[index];
  const view = json.bufferViews[acc.bufferView];
  const [Type, size] = COMP[acc.componentType];
  const n = NCOMP[acc.type];
  const buf = buffers[view.buffer];
  const byteOffset = (view.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = view.byteStride || n * size;
  const out = asFloat ? new Float32Array(acc.count * n) : new Type(acc.count * n);
  const dv = new DataView(buf);
  for (let i = 0; i < acc.count; i++) {
    for (let c = 0; c < n; c++) {
      const o = byteOffset + i * stride + c * size;
      let v;
      switch (acc.componentType) {
        case 5120: v = dv.getInt8(o); break;
        case 5121: v = dv.getUint8(o); break;
        case 5122: v = dv.getInt16(o, true); break;
        case 5123: v = dv.getUint16(o, true); break;
        case 5125: v = dv.getUint32(o, true); break;
        default: v = dv.getFloat32(o, true);
      }
      if (asFloat && acc.normalized) {
        v = acc.componentType === 5121 ? v / 255 : acc.componentType === 5123 ? v / 65535 : acc.componentType === 5120 ? Math.max(v / 127, -1) : Math.max(v / 32767, -1);
      }
      out[i * n + c] = v;
    }
  }
  return out;
}

export async function loadGltf(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  let json, bin = null;
  const head = new DataView(buf);
  if (buf.byteLength > 12 && head.getUint32(0, true) === 0x46546c67) {
    let off = 12;
    while (off < buf.byteLength) {
      const len = head.getUint32(off, true), type = head.getUint32(off + 4, true);
      const chunk = buf.slice(off + 8, off + 8 + len);
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(chunk));
      else if (type === 0x004e4942) bin = chunk;
      off += 8 + len;
    }
  } else {
    json = JSON.parse(new TextDecoder().decode(buf));
  }
  if (!json) throw new Error('not a glTF file');
  const buffers = await readBuffers(json, bin, new URL(url, location.href).href);

  const pos = [], nrm = [], col = [];
  const nm = new Float32Array(9);
  const scene = (json.scenes && json.scenes[json.scene || 0]) || { nodes: (json.nodes || []).map((_, i) => i) };

  const visit = (idx, parent) => {
    const node = json.nodes[idx];
    const local = mat4.create();
    if (node.matrix) local.set(node.matrix);
    else mat4.composeQuat(local, node.translation || [0, 0, 0], node.rotation || [0, 0, 0, 1], node.scale || [1, 1, 1]);
    const world = mat4.multiply(mat4.create(), parent, local);
    if (node.mesh !== undefined) emit(json.meshes[node.mesh], world);
    for (const c of node.children || []) visit(c, world);
  };

  const emit = (mesh, w) => {
    const a = w[0], b = w[1], c = w[2], d = w[4], e = w[5], f = w[6], g = w[8], h = w[9], i = w[10];
    const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
    let det = a * A + b * B + c * C;
    det = det ? 1 / det : 0;
    nm.set([A * det, B * det, C * det, (c * h - b * i) * det, (a * i - c * g) * det, (b * g - a * h) * det, (b * f - c * e) * det, (c * d - a * f) * det, (a * e - b * d) * det]);
    for (const prim of mesh.primitives) {
      if (prim.mode !== undefined && prim.mode !== 4) continue;
      const P = readAccessor(json, buffers, prim.attributes.POSITION, true);
      const N = prim.attributes.NORMAL !== undefined ? readAccessor(json, buffers, prim.attributes.NORMAL, true) : null;
      const Cc = prim.attributes.COLOR_0 !== undefined ? readAccessor(json, buffers, prim.attributes.COLOR_0, true) : null;
      const ccount = Cc ? Cc.length / json.accessors[prim.attributes.COLOR_0].count : 0;
      let idxs;
      if (prim.indices !== undefined) idxs = readAccessor(json, buffers, prim.indices, false);
      else { idxs = new Uint32Array(P.length / 3); for (let k = 0; k < idxs.length; k++) idxs[k] = k; }
      let base = [1, 1, 1, 1];
      if (prim.material !== undefined) {
        const m = json.materials && json.materials[prim.material];
        if (m && m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorFactor) base = m.pbrMetallicRoughness.baseColorFactor;
      }
      const tp = (k) => {
        const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2];
        return [w[0] * x + w[4] * y + w[8] * z + w[12], w[1] * x + w[5] * y + w[9] * z + w[13], w[2] * x + w[6] * y + w[10] * z + w[14]];
      };
      const tn = (k) => {
        const x = N[k * 3], y = N[k * 3 + 1], z = N[k * 3 + 2];
        const ox = nm[0] * x + nm[3] * y + nm[6] * z, oy = nm[1] * x + nm[4] * y + nm[7] * z, oz = nm[2] * x + nm[5] * y + nm[8] * z;
        const l = Math.hypot(ox, oy, oz) || 1;
        return [ox / l, oy / l, oz / l];
      };
      for (let t = 0; t + 2 < idxs.length; t += 3) {
        const ids = [idxs[t], idxs[t + 1], idxs[t + 2]];
        const ps = ids.map(tp);
        let ns;
        if (N) ns = ids.map(tn);
        else {
          const ux = ps[1][0] - ps[0][0], uy = ps[1][1] - ps[0][1], uz = ps[1][2] - ps[0][2], vx = ps[2][0] - ps[0][0], vy = ps[2][1] - ps[0][1], vz = ps[2][2] - ps[0][2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const l = Math.hypot(nx, ny, nz) || 1;
          nx /= l; ny /= l; nz /= l;
          ns = [[nx, ny, nz], [nx, ny, nz], [nx, ny, nz]];
        }
        for (let v = 0; v < 3; v++) {
          pos.push(...ps[v]);
          nrm.push(...ns[v]);
          if (Cc) {
            const o = ids[v] * ccount;
            col.push(Cc[o] * base[0], Cc[o + 1] * base[1], Cc[o + 2] * base[2], 0);
          } else col.push(base[0], base[1], base[2], 0);
        }
      }
    }
  };

  const ident = mat4.create();
  for (const n of scene.nodes || []) visit(n, ident);
  if (!pos.length) throw new Error('no triangle meshes found');
  const P = new Float32Array(pos);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { if (P[i + k] < min[k]) min[k] = P[i + k]; if (P[i + k] > max[k]) max[k] = P[i + k]; }
  return { pos: P, nrm: new Float32Array(nrm), col: new Float32Array(col), count: P.length / 3, min, max };
}
