// Model editor: shows in the 3D view what the field under the pointer changes (arrows, rings, points, or the whole part).
// hint = { key, i } for a plain field (i = which number, null = all of them), or { key: 'rings' | 'points', row, col } for a table cell.
const AX = [{ c: '#ff6b5e', n: 'X · forward' }, { c: '#6fe08a', n: 'Y · up' }, { c: '#5fb4ff', n: 'Z · her right' }], HOT = '#ffd65a';
const DEG = Math.PI / 180, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((q) => q / l); };
const pt = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const dir = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
const E3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

/** What each hint says in the line under the view. */
const SAY = {
  pos: 'Position: moves the part and everything attached to it', offset: 'Offset: moves only this shape, not its joint', rot: 'Rotation: turns the part round its joint (the white dot)', scale: 'Stretch: makes the shape longer or shorter along its own axes',
  size: 'Size of the box', radii: 'How far the egg reaches each way', radius: 'Radius', radiusTop: 'Radius at the top', radiusBottom: 'Radius at the bottom', height: 'Height', tube: 'Thickness of the ring', detail: 'Detail: how many flat pieces the shape is made of (more = rounder, but slower)', smooth: 'Smooth: extra steps between the rows of the table',
  arc: 'The part of the ring that is drawn: 0 = front, 90 = right', side: 'The direction of the width', bend: 'Bend: how much the cloth is cupped', across: 'Pieces across the width', lift: 'Lift: how far it floats above the face; higher ones cover lower ones',
  chestAt: 'Where the chest is fullest: forward, height, to the side', chestSize: 'How big the chest is: depth, height, width', rise: 'Rise: how far the slope reaches up to the collar bones', lean: 'Lean: how much the slope leans back',
  anim: 'Animation: how this part moves by itself', color: 'Colour of this part', glow: 'Glow: how much it ignores light and shadow', alpha: 'Opacity: 1 = solid, lower = see-through', sway: 'Sway: how far it trails behind when walking', blockRot: 'Rotation while guarding', swing: 'Swing when attacking',
};
const COL = { head: ['height', 'front', 'back', 'where it is widest', 'half its width'],
  loft: ['height of this ring', 'reach to the front', 'reach to both sides', 'shifts the ring forward / back', 'shifts the ring right / left', 'reach to the back'],
  ribbon: ['moves this point forward / back', 'moves this point up / down', 'moves this point right / left', 'width here'], tube: ['moves this point forward / back', 'moves this point up / down', 'moves this point right / left', 'thickness of the cord here'],
  lock: ['moves this point forward / back', 'moves this point up / down', 'moves this point right / left', 'width of the lock here', 'thickness of the lock here'], patch: ['moves this point sideways on the face', 'moves this point up / down on the face', 'width of the line here'],
};
COL.torso = COL.loft;
export function sayHint(p, h) {
  if (h.row !== undefined) { const what = p.shape === 'loft' || p.shape === 'torso' ? 'Ring' : p.shape === 'head' ? 'Slice' : 'Point'; return `${what} ${h.row + 1}${h.col === undefined || h.col === null ? '' : ': ' + (COL[p.shape] || [])[h.col]}`; }
  const s = SAY[h.key] || 'This part'; return h.i === null || h.i === undefined || !['pos', 'offset', 'rot', 'scale', 'size', 'radii', 'side', 'blockRot'].includes(h.key) ? s : `${AX[h.i].n}. ${s}`;
}
/** true when the whole part should light up. */
export const wholePart = (h) => h.row === undefined && !['pos', 'offset', 'rot', 'scale', 'size', 'radii', 'radius', 'radiusTop', 'radiusBottom', 'height', 'arc', 'side', 'lift'].includes(h.key);

/** x: 2D context, W, H: its size, vp: view-projection matrix, p: the part, J: its joint's matrix, U: the matrix the joint sits in, S: the shape's matrix. */
export function drawHint(x, W, H, vp, p, J, U, S, h) {
  const P = (w) => { const q = pt(vp, w); return [(q[0] * 0.5 + 0.5) * W, (0.5 - q[1] * 0.5) * H]; };
  const pxm = H / 2 * Math.hypot(vp[1], vp[5], vp[9]); // pixels per metre
  const line = (L, c, w = 2.5, dash) => { for (const [cc, ww] of [['rgba(8,12,18,.75)', w + 3], [c, w]]) { x.strokeStyle = cc; x.lineWidth = ww; x.setLineDash(dash || []); x.beginPath(); L.forEach((a, i) => { const q = P(a); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.stroke(); } x.setLineDash([]); };
  const dot = (a, c, r = 5) => { const q = P(a); x.beginPath(); x.arc(q[0], q[1], r, 0, 7); x.fillStyle = c; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(8,12,18,.85)'; x.stroke(); };
  const text = (q, s, c) => { x.font = '600 12px system-ui, sans-serif'; const w = x.measureText(s).width, a = Math.min(W - w - 8, Math.max(6, q[0])), b = Math.min(H - 8, Math.max(16, q[1])); x.fillStyle = 'rgba(8,12,18,.8)'; x.fillRect(a - 4, b - 13, w + 8, 18); x.fillStyle = c; x.fillText(s, a, b); };
  /** An arrow from a to b (metres). Short ones are made long enough to see; one that points at the viewer becomes a dot in a ring. */
  const arrow = (a, b, c, label, both, min = 34) => {
    let A = P(a), B = P(b); let dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy); const real = len(sub(b, a)) * pxm;
    if (l < 6 && (real > l * 3 || real < 1)) { x.lineWidth = 3; x.strokeStyle = c; x.beginPath(); x.arc(A[0], A[1], 11, 0, 7); x.stroke(); x.fillStyle = c; x.beginPath(); x.arc(A[0], A[1], 4, 0, 7); x.fill(); if (label) text([A[0] + 16, A[1] + 4], label + ' (towards / away from you)', c); return; }
    if (l < min) { const k = min / (l || 1); dx *= k; dy *= k; l = min; B = [A[0] + dx, A[1] + dy]; }
    const ux = dx / l, uy = dy / l, head = (q, s) => { x.beginPath(); x.moveTo(q[0] + ux * s * 5, q[1] + uy * s * 5); x.lineTo(q[0] - ux * s * 9 - uy * 7, q[1] - uy * s * 9 + ux * 7); x.lineTo(q[0] - ux * s * 9 + uy * 7, q[1] - uy * s * 9 - ux * 7); x.closePath(); x.fillStyle = c; x.strokeStyle = 'rgba(8,12,18,.75)'; x.lineWidth = 3; x.stroke(); x.fill(); };
    if (both) A = [A[0], A[1]];
    for (const [cc, w] of [['rgba(8,12,18,.75)', 7], [c, 3.5]]) { x.strokeStyle = cc; x.lineWidth = w; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0] - ux * 6, B[1] - uy * 6); x.stroke(); }
    head(B, 1); if (both) head(A, -1);
    if (label) text([B[0] + (ux >= 0 ? 12 : -12 - x.measureText(label).width), B[1] + (uy > 0.5 ? 20 : 4)], label, c);
  };
  const L0 = 78 / pxm; // a handy arrow length in metres
  const axes = (o, D, i, names) => D.forEach((d, k) => { const on = i === null || i === undefined || i === k; x.globalAlpha = on ? 1 : 0.25; arrow(o, add(o, unit(d), L0), AX[k].c, on ? names[k] : '', on && i === k ? false : false); x.globalAlpha = 1; });
  const org = [J[12], J[13], J[14]], N = AX.map((a) => a.n);

  if (h.row !== undefined) { // a row of the rings / points table
    const rows = p.rings && (p.shape === 'loft' || p.shape === 'head' || p.shape === 'torso') ? p.rings : p.points || [], r = rows[h.row]; if (!r) return;
    if (p.shape === 'head') { // v58: one slice of the head
      const z = num(p.size, 1), y = (r[0] < 0.01 ? 0.01 + (r[0] - 0.01) * ((0.01 - num(p.chin, -0.1)) / 0.1085) : r[0]) * z, w = r[4] * num(p.wide, 1) * z, at = (a) => { const c = Math.cos(a); return pt(S, [(c > 0 ? r[3] + (r[1] - r[3]) * c : r[3] + (r[3] - r[2]) * c) * z, y, w * Math.sin(a)]); };
      line(Array.from({ length: 41 }, (_, k) => at((k / 40) * Math.PI * 2)), HOT, 3); const c = pt(S, [r[3] * z, y, 0]); dot(c, '#ffffff', 3.5);
      if (h.col === 0) { const u = unit(dir(S, E3[1])); arrow(add(c, u, -L0 * 0.6), add(c, u, L0 * 0.6), AX[1].c, 'height', true); } if (h.col === 1) arrow(c, pt(S, [r[1] * z, y, 0]), AX[0].c, 'front'); if (h.col === 2) arrow(c, pt(S, [r[2] * z, y, 0]), AX[0].c, 'back');
      if (h.col === 3) { const u = unit(dir(S, E3[0])); arrow(add(c, u, -L0 * 0.6), add(c, u, L0 * 0.6), AX[0].c, 'middle', true); } if (h.col === 4) arrow(pt(S, [r[3] * z, y, -w]), pt(S, [r[3] * z, y, w]), AX[2].c, 'width', true); return;
    }
    if (p.shape === 'loft' || p.shape === 'torso') {
      const f = r[1], sd = r[2], ox = num(r[3], 0), oz = num(r[4], 0), b = num(r[5], f), at = (a) => { const c = Math.cos(a); return pt(S, [ox + (c > 0 ? f : b) * c, r[0], oz + sd * Math.sin(a)]); };
      const a0 = p.arc ? p.arc[0] * DEG : 0, a1 = p.arc ? p.arc[1] * DEG : Math.PI * 2; line(Array.from({ length: 41 }, (_, k) => at(a0 + ((a1 - a0) * k) / 40)), HOT, 3);
      const c = pt(S, [ox, r[0], oz]); dot(c, '#ffffff', 3.5);
      if (h.col === 0) { const u = unit(dir(S, E3[1])); arrow(add(c, u, -L0 * 0.6), add(c, u, L0 * 0.6), AX[1].c, 'height', true); }
      if (h.col === 1) arrow(c, pt(S, [ox + f, r[0], oz]), AX[0].c, 'front'); if (h.col === 5) arrow(c, pt(S, [ox - b, r[0], oz]), AX[0].c, 'back');
      if (h.col === 2) arrow(pt(S, [ox, r[0], oz - sd]), pt(S, [ox, r[0], oz + sd]), AX[2].c, 'side', true);
      if (h.col === 3 || h.col === 4) { const k = h.col === 3 ? 0 : 2, u = unit(dir(S, E3[k])); arrow(add(c, u, -L0 * 0.6), add(c, u, L0 * 0.6), AX[k].c, h.col === 3 ? 'shift X' : 'shift Z', true); }
      return;
    }
    if (p.shape === 'patch') {
      const [cx, cy, cz, rx, ry, rz] = Array.isArray(p.on) && p.on.length === 6 ? p.on : [0, 0, 0, 0.12, 0.19, 0.115], lf = num(p.lift, 0.003), on = (z, y) => { const v = (y - cy) / ry, w = (z - cz) / rz, u = Math.sqrt(Math.max(0.02, 1 - v * v - w * w)), n = unit([u / rx, v / ry, w / rz]); return pt(S, [cx + rx * u + n[0] * lf, y + n[1] * lf, z + n[2] * lf]); };
      const R = rows.map((q) => on(q[0], q[1])); line(rows[0].length > 2 ? R : [...R, R[0]], 'rgba(255,214,90,.8)', 1.5, [5, 4]); R.forEach((q, k) => { if (k !== h.row) dot(q, '#ffffff', 2.5); }); const c = R[h.row]; dot(c, HOT, 6);
      if (h.col === 0 || h.col === 1) { const u = unit(dir(S, E3[h.col ? 1 : 2])); arrow(add(c, u, -L0 * 0.5), add(c, u, L0 * 0.5), AX[h.col ? 1 : 2].c, h.col ? 'height' : 'side', true); }
      if (h.col === 2) { const a = rows[Math.max(0, h.row - 1)], b = rows[Math.min(rows.length - 1, h.row + 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1, w = num(r[2], 0) / 2; arrow(on(r[0] + (dy / l) * w, r[1] - (dz / l) * w), on(r[0] - (dy / l) * w, r[1] + (dz / l) * w), HOT, 'width', true, 22); }
      return;
    }
    const R = rows.map((q) => pt(S, q)); line(R, 'rgba(255,214,90,.8)', 1.5, [5, 4]); R.forEach((q, k) => { if (k !== h.row) dot(q, '#ffffff', 3); }); const c = R[h.row]; dot(c, HOT, 6.5);
    if (h.col !== undefined && h.col !== null && h.col < 3) { const u = unit(dir(S, E3[h.col])); arrow(add(c, u, -L0 * 0.6), add(c, u, L0 * 0.6), AX[h.col].c, 'XYZ'[h.col], true); return; }
    if (h.col === undefined || h.col === null) return;
    const a = rows[Math.max(0, h.row - 1)], b = rows[Math.min(rows.length - 1, h.row + 1)], t = unit(sub(b, a)); let w;
    if (p.shape === 'tube') { const rr = num(r[3], num(p.radius, 0.04)), u = unit(cross(t, Math.abs(t[1]) < 0.9 ? E3[1] : E3[0])), v = cross(t, u); line(Array.from({ length: 25 }, (_, k) => pt(S, add(add(r, u, Math.cos(k / 24 * 6.2832) * rr), v, Math.sin(k / 24 * 6.2832) * rr))), HOT, 3); arrow(c, pt(S, add(r, u, rr)), HOT, 'radius', false, 26); return; }
    if (p.shape === 'lock' && Array.isArray(p.out)) w = cross(t, [r[0] - p.out[0], p.out[1] === null ? 0 : r[1] - p.out[1], r[2] - p.out[2]]); else w = Array.isArray(p.side) ? p.side : [0, 0, 1];
    if (p.shape === 'lock') w = sub(w, t.map((q) => q * (w[0] * t[0] + w[1] * t[1] + w[2] * t[2]))); w = unit(w);
    const dflt = p.shape === 'lock' ? 0.06 : 0.1; let k = num(r[3], dflt) / 2; if (h.col === 4) { w = unit(cross(w, t)); k = num(r[4], num(r[3], 0.06) * 0.4) / 2; }
    arrow(pt(S, add(r, w, -k)), pt(S, add(r, w, k)), HOT, h.col === 4 ? 'thickness' : 'width', true, 26); return;
  }

  const i = h.i;
  if (h.key === 'pos') { axes(org, E3.map((e) => dir(U, e)), i, N); dot(org, '#ffffff'); return; }
  if (h.key === 'offset') { const o = [S[12], S[13], S[14]]; line([org, o], '#ffffff', 1.5, [4, 4]); dot(org, '#ffffff', 4); axes(o, E3.map((e) => dir(J, e)), i, N); return; }
  if (h.key === 'rot' || h.key === 'blockRot') { // each angle turns round its own axis: X of the parent, Y after X, Z of the part itself
    const r0 = (Array.isArray(p[h.key]) ? p[h.key] : [0, 0, 0])[0] * DEG, D = [dir(U, E3[0]), dir(U, [0, Math.cos(r0), Math.sin(r0)]), dir(J, E3[2])].map(unit), rad = 62 / pxm;
    D.forEach((d, k) => {
      const on = i === null || i === undefined || i === k; if (!on) return; const u = unit(cross(d, Math.abs(d[1]) < 0.9 ? E3[1] : E3[0])), v = cross(d, u), C = Array.from({ length: 31 }, (_, q) => { const a = (q / 30) * 5.2; return add(add(org, u, Math.cos(a) * rad), v, Math.sin(a) * rad); });
      line(C, AX[k].c, 3); const A = P(C[28]), B = P(C[30]), dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy); if (l > 0.5) { const ux = dx / l, uy = dy / l; x.fillStyle = AX[k].c; x.beginPath(); x.moveTo(B[0] + ux * 11, B[1] + uy * 11); x.lineTo(B[0] - uy * 8, B[1] + ux * 8); x.lineTo(B[0] + uy * 8, B[1] - ux * 8); x.fill(); }
      line([add(org, d, -L0 * 0.5), add(org, d, L0 * 0.5)], AX[k].c, 1.5, [4, 4]); text([B[0] + 12, B[1] + 4], '+' + 'XYZ'[k], AX[k].c);
    });
    dot(org, '#ffffff'); return;
  }
  const c = pt(S, [0, 0, 0]);
  if (h.key === 'scale') { axes(c, E3.map((e) => dir(S, e)), i, N); return; }
  if (h.key === 'size' || h.key === 'radii') { const v = Array.isArray(p[h.key]) ? p[h.key] : h.key === 'size' ? [1, 1, 1] : [0.5, 0.5, 0.5], q = h.key === 'size' ? 0.5 : 1; E3.forEach((e, k) => { if (i === null || i === undefined || i === k) arrow(pt(S, e.map((n) => -n * v[k] * q)), pt(S, e.map((n) => n * v[k] * q)), AX[k].c, N[k], true); }); return; }
  if (h.key === 'side') { const s = unit(Array.isArray(p.side) ? p.side : [0, 0, 1]), r = (p.points || [])[Math.floor((p.points || []).length / 2)] || [0, 0, 0], u = unit(dir(S, s)), o = pt(S, r); arrow(add(o, u, -L0 * 0.7), add(o, u, L0 * 0.7), HOT, 'width runs this way', true); return; }
  if (h.key === 'lift') { const o = p.on || [0, 0, 0, 0.12, 0.19, 0.115], q = p.points || [], m = q.length || 1, z = q.reduce((s, k) => s + k[0], 0) / m, y = q.reduce((s, k) => s + k[1], 0) / m, u = Math.sqrt(Math.max(0.02, 1 - ((y - o[1]) / o[4]) ** 2 - ((z - o[2]) / o[5]) ** 2)), a = pt(S, [o[0] + o[3] * u, y, z]); arrow(a, add(a, unit(dir(S, [u / o[3], (y - o[1]) / o[4] ** 2, (z - o[2]) / o[5] ** 2])), L0), HOT, 'out of the face'); return; }
  if (h.key === 'arc' && Array.isArray(p.arc)) { const R = p.rings || [], r = R[Math.floor(R.length / 2)] || [0, 0.2, 0.2], at = (d) => { const a = d * DEG, q = Math.cos(a); return pt(S, [num(r[3], 0) + (q > 0 ? r[1] : num(r[5], r[1])) * q, r[0], num(r[4], 0) + r[2] * Math.sin(a)]); }; line(Array.from({ length: 31 }, (_, k) => at(p.arc[0] + ((p.arc[1] - p.arc[0]) * k) / 30)), HOT, 3); [0, 1].forEach((k) => { if (i === null || i === undefined || i === k) dot(at(p.arc[k]), k ? AX[2].c : AX[1].c, 7); }); return; }
  const circle = (y, rr) => line(Array.from({ length: 37 }, (_, k) => pt(S, p.shape === 'torus' ? [Math.cos(k / 36 * 6.2832) * rr, Math.sin(k / 36 * 6.2832) * rr, 0] : [Math.cos(k / 36 * 6.2832) * rr, y, Math.sin(k / 36 * 6.2832) * rr])), HOT, 3);
  const hh = num(p.height, 1) / 2, edge = (y, rr) => { circle(y, rr); arrow(pt(S, [0, y, 0]), pt(S, p.shape === 'torus' ? [rr, 0, 0] : [0, y, rr]), HOT, 'radius'); };
  if (h.key === 'height') arrow(pt(S, [0, -hh, 0]), pt(S, [0, hh, 0]), AX[1].c, 'height', true);
  else if (h.key === 'radiusTop') edge(hh, num(p.radiusTop, num(p.radius, 0.5))); else if (h.key === 'radiusBottom') edge(-hh, num(p.radiusBottom, num(p.radius, 0.5)));
  else if (h.key === 'radius' && p.shape !== 'tube') edge(p.shape === 'cone' ? -hh : 0, num(p.radius, 0.5));
  else if (h.key === 'radius') { const r = (p.points || [])[Math.floor((p.points || []).length / 2)]; if (r) { const o = pt(S, r), k = num(p.radius, 0.04); arrow(o, add(o, unit(dir(S, E3[2])), k * len(dir(S, E3[2]))), HOT, 'radius of every row without its own', false, 26); } }
}
