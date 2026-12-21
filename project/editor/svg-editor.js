// Icon & Texture Editor (v18): draws small vector pictures for the game.
// Icons:    saved to art/icons/<name>.svg    -> use as  "icon": "art/icons/<name>.svg"  on a skill, tree node, tower, item…
// Textures: saved to art/textures/<name>.svg -> use as  "texture": "art/textures/<name>.svg"  on a model part
// `node tools/build.js` packs every picture used this way into the game (no extra files to deploy).
// A file saved here keeps its layers in a <metadata> block, so it re-opens for editing.
import { $, esc, toast, download, source, openFolder, reopenFolder } from './common.js';

const st = { kind: 'icon', S: 64, shapes: [], sel: null, tool: 'select', undo: [], redo: [], drag: null, poly: null, nextId: 1 };
const COLORS = ['#ffd54a', '#ff7a1a', '#e5484d', '#7fd36b', '#4fb3ff', '#a77bff', '#ffffff', '#2a2f3a'];

/* ---------------- model ---------------- */
// Every shape lives in a box (x, y, w, h). Shapes made of points keep them as 0..1 inside the box, so resizing is the same for all.
function newShape(type, box, extra = {}) {
  return { id: st.nextId++, type, x: box.x, y: box.y, w: box.w, h: box.h, fill: COLORS[(st.nextId + 1) % COLORS.length], fill2: '', gAngle: 90, stroke: '#1b1f28', sw: 0, opacity: 1, rot: 0, r: 0, n: 5, inner: 0.45, text: '★', font: 'system-ui, sans-serif', bold: true, closed: true, hidden: false, name: '', ...extra };
}
const snapshot = () => JSON.stringify({ shapes: st.shapes, nextId: st.nextId, S: st.S, kind: st.kind });
function commit() { st.undo.push(st.last || snapshot()); if (st.undo.length > 120) st.undo.shift(); st.redo = []; st.last = snapshot(); render(); }
function restore(json) { const o = JSON.parse(json); st.shapes = o.shapes; st.nextId = o.nextId; st.S = o.S; st.kind = o.kind || st.kind; if (!st.shapes.some((s) => s.id === st.sel)) st.sel = null; st.last = snapshot(); syncTop(); render(); }
function undo() { if (!st.undo.length) return; st.redo.push(snapshot()); restore(st.undo.pop()); }
function redo() { if (!st.redo.length) return; st.undo.push(snapshot()); restore(st.redo.pop()); }
const selShape = () => st.shapes.find((s) => s.id === st.sel) || null;

/* ---------------- shape -> svg ---------------- */
const f2 = (v) => Math.round(v * 100) / 100;
function starPts(s) {
  const out = [], n = Math.max(3, s.n | 0), cx = s.x + s.w / 2, cy = s.y + s.h / 2;
  const inner = s.inner >= 0.99 ? null : s.inner; // inner 1 = plain polygon
  for (let i = 0; i < n * (inner ? 2 : 1); i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / (n * (inner ? 2 : 1)), k = inner && i % 2 ? inner : 1;
    out.push([cx + Math.cos(a) * (s.w / 2) * k, cy + Math.sin(a) * (s.h / 2) * k]);
  }
  return out;
}
const absPts = (s) => (s.pts || []).map(([u, v]) => [s.x + u * s.w, s.y + v * s.h]);
function paint(s) {
  const fill = s.fill2 ? `url(#g${s.id})` : (s.fill || 'none');
  return `fill="${s.type === 'poly' && !s.closed ? 'none' : fill}"${s.sw > 0 ? ` stroke="${s.stroke}" stroke-width="${f2(s.sw)}" stroke-linejoin="round" stroke-linecap="round"` : ''}${s.opacity < 1 ? ` opacity="${f2(s.opacity)}"` : ''}`;
}
function grad(s) {
  if (!s.fill2) return '';
  const a = ((s.gAngle || 0) * Math.PI) / 180, dx = Math.cos(a) / 2, dy = Math.sin(a) / 2;
  return `<linearGradient id="g${s.id}" x1="${f2(0.5 - dx)}" y1="${f2(0.5 - dy)}" x2="${f2(0.5 + dx)}" y2="${f2(0.5 + dy)}"><stop offset="0" stop-color="${s.fill}"/><stop offset="1" stop-color="${s.fill2}"/></linearGradient>`;
}
function shapeSvg(s) {
  if (s.hidden) return '';
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2, tr = s.rot ? ` transform="rotate(${f2(s.rot)} ${f2(cx)} ${f2(cy)})"` : '';
  const p = paint(s);
  switch (s.type) {
    case 'rect': return `<rect x="${f2(s.x)}" y="${f2(s.y)}" width="${f2(s.w)}" height="${f2(s.h)}"${s.r ? ` rx="${f2(Math.min(s.r, s.w / 2, s.h / 2))}"` : ''} ${p}${tr}/>`;
    case 'ellipse': return `<ellipse cx="${f2(cx)}" cy="${f2(cy)}" rx="${f2(s.w / 2)}" ry="${f2(s.h / 2)}" ${p}${tr}/>`;
    case 'star': return `<polygon points="${starPts(s).map((q) => q.map(f2).join(',')).join(' ')}" ${p}${tr}/>`;
    case 'poly': { const pts = absPts(s).map((q) => q.map(f2).join(',')).join(' '); return s.closed ? `<polygon points="${pts}" ${p}${tr}/>` : `<polyline points="${pts}" ${p}${tr}/>`; }
    case 'text': return `<text x="${f2(cx)}" y="${f2(cy)}" font-size="${f2(s.h)}" font-family="${esc(s.font)}"${s.bold ? ' font-weight="700"' : ''} text-anchor="middle" dominant-baseline="central" ${p}${tr}>${esc(s.text)}</text>`;
    case 'raw': return `<g transform="${s.rot ? `rotate(${f2(s.rot)} ${f2(cx)} ${f2(cy)}) ` : ''}translate(${f2(s.x)} ${f2(s.y)}) scale(${f2(s.w / s.rw)} ${f2(s.h / s.rh)})"${s.opacity < 1 ? ` opacity="${f2(s.opacity)}"` : ''}>${s.raw}</g>`;
    default: return '';
  }
}
/** The finished file: small, plus the editable layers in <metadata>. */
function exportSvg(withMeta = true) {
  const S = st.S, defs = st.shapes.filter((s) => !s.hidden).map(grad).join('');
  const meta = withMeta ? `<metadata id="htm-editor">${esc(JSON.stringify({ v: 1, kind: st.kind, S, shapes: st.shapes, nextId: st.nextId }))}</metadata>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${meta}${defs ? `<defs>${defs}</defs>` : ''}${st.shapes.map(shapeSvg).join('')}</svg>`;
}
const dataUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

/* ---------------- drawing the stage ---------------- */
const stage = $('stage');
function bounds(s) { return s.type === 'star' || s.type === 'poly' || s.type === 'rect' || s.type === 'ellipse' || s.type === 'text' || s.type === 'raw' ? { x: s.x, y: s.y, w: s.w, h: s.h } : null; }
function render() {
  const S = st.S, g = $('grid').checked;
  stage.setAttribute('viewBox', `${-S * 0.04} ${-S * 0.04} ${S * 1.08} ${S * 1.08}`);
  let grid = '';
  if (g) { const step = S >= 128 ? 8 : S >= 64 ? 4 : 2; for (let i = 0; i <= S; i += step) { const major = i % (step * 4) === 0; grid += `<line x1="${i}" y1="0" x2="${i}" y2="${S}" stroke="${major ? '#ffffff30' : '#ffffff14'}" stroke-width="${S / 512}"/><line x1="0" y1="${i}" x2="${S}" y2="${i}" stroke="${major ? '#ffffff30' : '#ffffff14'}" stroke-width="${S / 512}"/>`; } }
  const defs = st.shapes.map(grad).join('');
  let body = st.shapes.map((s) => `<g data-id="${s.id}" style="cursor:${st.tool === 'select' ? 'move' : 'crosshair'}">${shapeSvg(s)}</g>`).join('');
  // selection box and handles
  const s = selShape(); let over = '';
  const hs = S / 40;
  if (s && !s.hidden) {
    const b = bounds(s);
    over += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#7aa7ff" stroke-width="${S / 256}" stroke-dasharray="${S / 64}" pointer-events="none"/>`;
    for (const [hx, hy, k] of [[b.x, b.y, 'nw'], [b.x + b.w, b.y, 'ne'], [b.x, b.y + b.h, 'sw'], [b.x + b.w, b.y + b.h, 'se']]) over += `<rect data-handle="${k}" x="${hx - hs}" y="${hy - hs}" width="${hs * 2}" height="${hs * 2}" fill="#fff" stroke="#3b5bd6" stroke-width="${S / 256}" style="cursor:${k === 'nw' || k === 'se' ? 'nwse' : 'nesw'}-resize"/>`;
    if (s.type === 'poly') absPts(s).forEach(([px, py], i) => { over += `<circle data-pt="${i}" cx="${px}" cy="${py}" r="${hs * 0.9}" fill="#ffd54a" stroke="#000" stroke-width="${S / 400}" style="cursor:pointer"/>`; });
  }
  if (st.poly) { const p = st.poly.pts; over += `<polyline points="${p.map((q) => q.join(',')).join(' ')}" fill="none" stroke="#ffd54a" stroke-width="${S / 200}"/>` + p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${hs * 0.7}" fill="#ffd54a"/>`).join(''); }
  stage.innerHTML = `<defs>${defs}<clipPath id="cv"><rect x="0" y="0" width="${S}" height="${S}"/></clipPath></defs><g clip-path="url(#cv)">${body}</g><rect x="0" y="0" width="${S}" height="${S}" fill="none" stroke="#ffffff55" stroke-width="${S / 300}" pointer-events="none"/><g pointer-events="none">${grid}</g>${over}`;
  if (!st.quiet) { renderLayers(); renderProps(); }
  renderPreviews();
}

function renderLayers() {
  const names = { rect: '▭ Box', ellipse: '◯ Circle', star: '★ Star', poly: '⬠ Shape', text: 'A Text', raw: '🖼 Picture' };
  $('layers').innerHTML = [...st.shapes].reverse().map((s) => `<div class="it${s.id === st.sel ? ' sel' : ''}" data-id="${s.id}"><span class="vis" data-vis="${s.id}" title="Show / hide">${s.hidden ? '◌' : '●'}</span><span class="nm">${esc(s.name || (s.type === 'poly' && !s.closed ? '╱ Line' : names[s.type]) + (s.type === 'text' ? ' “' + s.text + '”' : ''))}</span><span style="width:12px;height:12px;border-radius:3px;background:${s.fill2 ? `linear-gradient(${s.fill},${s.fill2})` : s.fill}"></span></div>`).join('') || '<div class="muted">Nothing yet: pick a tool and drag on the canvas.</div>';
  $('layers').querySelectorAll('[data-id]').forEach((el) => el.addEventListener('click', (e) => {
    const id = +el.dataset.id;
    if (e.target.dataset.vis) { const s = st.shapes.find((q) => q.id === id); s.hidden = !s.hidden; commit(); return; }
    st.sel = id; render();
  }));
}

function field(label, html) { return `<label>${label}</label><div class="row" style="margin:0">${html}</div>`; }
function renderProps() {
  const s = selShape(), P = $('props');
  if (!s) { P.innerHTML = '<div class="muted" style="grid-column:1/-1">Pick a layer or draw something.</div>'; return; }
  let h = field('Name', `<input type="text" data-k="name" value="${esc(s.name)}" placeholder="(optional)">`);
  if (s.type !== 'raw') {
    h += field('Fill', `<input type="color" data-k="fill" value="${s.fill}"><label><input type="checkbox" data-k="gradOn" ${s.fill2 ? 'checked' : ''}> blend to</label>${s.fill2 ? `<input type="color" data-k="fill2" value="${s.fill2}">` : ''}`);
    if (s.fill2) h += field('Blend angle', `<input type="range" min="0" max="360" step="15" data-k="gAngle" value="${s.gAngle}"><span>${s.gAngle}°</span>`);
    h += field('Outline', `<input type="color" data-k="stroke" value="${s.stroke}"><input type="range" min="0" max="${st.S / 8}" step="0.25" data-k="sw" value="${s.sw}"><span>${s.sw}</span>`);
  }
  h += field('See-through', `<input type="range" min="0.05" max="1" step="0.05" data-k="opacity" value="${s.opacity}"><span>${Math.round(s.opacity * 100)}%</span>`);
  h += field('Turn', `<input type="range" min="-180" max="180" step="5" data-k="rot" value="${s.rot}"><span>${s.rot}°</span>`);
  if (s.type === 'rect') h += field('Round corners', `<input type="range" min="0" max="${st.S / 2}" step="0.5" data-k="r" value="${s.r}"><span>${s.r}</span>`);
  if (s.type === 'star') h += field('Points', `<input type="number" min="3" max="24" data-k="n" value="${s.n}" style="width:60px">`) + field('Inner', `<input type="range" min="0.15" max="1" step="0.05" data-k="inner" value="${s.inner}"><span>${s.inner >= 0.99 ? 'polygon' : Math.round(s.inner * 100) + '%'}</span>`);
  if (s.type === 'poly') h += field('Closed', `<label><input type="checkbox" data-k="closed" ${s.closed ? 'checked' : ''}> filled shape</label>`);
  if (s.type === 'text') h += field('Text', `<input type="text" data-k="text" value="${esc(s.text)}">`) + field('Bold', `<input type="checkbox" data-k="bold" ${s.bold ? 'checked' : ''}>`);
  h += field('Box', ['x', 'y', 'w', 'h'].map((k) => `<input type="number" step="0.5" data-k="${k}" value="${f2(s[k])}" title="${k}">`).join(''));
  h += `<label></label><div class="row wrap" style="margin:0">${['left', 'center', 'right'].map((a) => `<button class="small" data-align="${a}">${{ left: '⇤', center: '⇹ centre', right: '⇥' }[a]}</button>`).join('')}<button class="small" data-align="middle">⇕ middle</button><button class="small" data-align="fill">⛶ fill</button></div>`;
  P.innerHTML = h;
  P.querySelectorAll('[data-k]').forEach((el) => {
    const k = el.dataset.k, live = el.type === 'range' || el.type === 'color';
    const apply = (fin) => {
      if (k === 'gradOn') s.fill2 = el.checked ? (s.fill2 || '#ffffff') : '';
      else if (el.type === 'checkbox') s[k] = el.checked;
      else if (el.type === 'number' || el.type === 'range') s[k] = +el.value;
      else s[k] = el.value;
      if (fin) commit(); else { const keep = document.activeElement; renderPreviewsAndStageOnly(); if (keep) keep.focus(); }
    };
    if (live) { el.addEventListener('input', () => apply(false)); el.addEventListener('change', () => apply(true)); } else el.addEventListener('change', () => apply(true));
  });
  P.querySelectorAll('[data-align]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.align, S = st.S;
    if (a === 'left') s.x = 0; if (a === 'right') s.x = S - s.w; if (a === 'center') s.x = (S - s.w) / 2; if (a === 'middle') s.y = (S - s.h) / 2;
    if (a === 'fill') { s.x = 0; s.y = 0; s.w = S; s.h = S; }
    commit();
  }));
}
// while dragging a slider: redraw the picture but keep the panel (so the slider stays under the mouse)
function renderPreviewsAndStageOnly() {
  st.quiet = true; try { render(); } finally { st.quiet = false; }
  $('props').querySelectorAll('input[type=range]').forEach((el) => { const sp = el.nextElementSibling; if (sp && sp.tagName === 'SPAN') { const k = el.dataset.k, v = +el.value; sp.textContent = k === 'opacity' ? Math.round(v * 100) + '%' : k === 'rot' || k === 'gAngle' ? v + '°' : k === 'inner' ? (v >= 0.99 ? 'polygon' : Math.round(v * 100) + '%') : v; } });
}

function renderPreviews() {
  const url = dataUrl(exportSvg(false));
  if (st.kind === 'icon') {
    $('previews').innerHTML = [[62, 34, 'skill tree'], [44, 26, 'battle button'], [34, 24, 'list'], [20, 16, 'text']].map(([box, img, nm]) =>
      `<div class="pv"><div class="box" style="width:${box}px;height:${box}px;border-radius:${box / 4.5}px"><img src="${url}" width="${img}" height="${img}" alt=""></div>${nm}</div>`).join('');
    $('tilewrap').style.display = 'none';
  } else {
    $('previews').innerHTML = [128, 64, 32].map((n) => `<div class="pv"><img src="${url}" width="${n}" height="${n}" alt="" style="border-radius:6px">${n}px</div>`).join('');
    $('tilewrap').style.display = ''; $('tile').style.backgroundImage = `url("${url}")`;
  }
  const dir = st.kind === 'icon' ? 'art/icons' : 'art/textures', name = cleanName();
  $('pathout').value = `${dir}/${name}.svg`;
  $('usehint').innerHTML = st.kind === 'icon'
    ? `Put this path in an <code>"icon"</code> field (a skill, a tree node, a tower, an item, a gem…): <code>"icon": "${dir}/${name}.svg"</code>. Emoji still work everywhere. Then run <code>node tools/build.js</code>: the picture is packed into the game.`
    : `Put this path in a model part's <code>"texture"</code> field (the Model editor has it under the part's colour): <code>"texture": "${dir}/${name}.svg"</code>. The texture is tinted by the part's colour, so draw it in light greys for best results. Then run <code>node tools/build.js</code>.`;
}
const cleanName = () => ($('name').value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'untitled');

/* ---------------- pointer ---------------- */
function svgPt(e) { const p = stage.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(stage.getScreenCTM().inverse()); return [q.x, q.y]; }
function snap(v, force) { if (!$('snap').checked && !force) return v; const step = st.S >= 128 ? 2 : st.S >= 64 ? 1 : 0.5; return Math.round(v / step) * step; }
function boxFrom(a, b, square) {
  let w = b[0] - a[0], h = b[1] - a[1];
  if (square) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
  return { x: Math.min(a[0], a[0] + w), y: Math.min(a[1], a[1] + h), w: Math.abs(w), h: Math.abs(h) };
}
// normalise a poly's absolute points into its box
function setPolyAbs(s, pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  s.x = Math.min(...xs); s.y = Math.min(...ys); s.w = Math.max(0.01, Math.max(...xs) - s.x); s.h = Math.max(0.01, Math.max(...ys) - s.y);
  s.pts = pts.map(([x, y]) => [(x - s.x) / s.w, (y - s.y) / s.h]);
}

stage.addEventListener('pointerdown', (e) => {
  const [x0, y0] = svgPt(e), p0 = [snap(x0), snap(y0)];
  stage.setPointerCapture(e.pointerId);
  const t = st.tool;
  if (t === 'poly') {
    if (!st.poly) st.poly = { pts: [] };
    st.poly.pts.push(p0); render(); return;
  }
  if (t === 'select') {
    const hd = e.target.dataset && e.target.dataset.handle, pt = e.target.dataset && e.target.dataset.pt;
    const s = selShape();
    if (s && hd) { st.drag = { kind: 'resize', hd, s, b0: { x: s.x, y: s.y, w: s.w, h: s.h }, abs0: s.type === 'poly' ? absPts(s) : null }; return; }
    if (s && pt !== undefined) { st.drag = { kind: 'point', i: +pt, s, abs: absPts(s) }; return; }
    const g = e.target.closest && e.target.closest('[data-id]');
    if (g) { st.sel = +g.dataset.id; const q = selShape(); st.drag = { kind: 'move', s: q, from: [x0, y0], o: [q.x, q.y] }; render(); return; }
    st.sel = null; render(); return;
  }
  // a drawing tool: drag out a box
  const s = t === 'line' ? newShape('poly', { x: p0[0], y: p0[1], w: 0.01, h: 0.01 }, { closed: false, sw: Math.max(1, st.S / 32), stroke: COLORS[st.nextId % COLORS.length], pts: [[0, 0], [1, 1]] })
    : newShape(t, { x: p0[0], y: p0[1], w: 0.01, h: 0.01 }, t === 'text' ? { fill: '#ffffff' } : {});
  st.shapes.push(s); st.sel = s.id; st.drag = { kind: 'create', s, a: p0 };
  render();
});
stage.addEventListener('pointermove', (e) => {
  const d = st.drag; if (!d) return;
  const [x, y] = svgPt(e), p = [snap(x), snap(y)], s = d.s;
  if (d.kind === 'create') {
    if (s.type === 'poly' && !s.closed) { setPolyAbs(s, [d.a, p]); }
    else Object.assign(s, boxFrom(d.a, p, e.shiftKey || s.type === 'text'));
  } else if (d.kind === 'move') { s.x = snap(d.o[0] + x - d.from[0]); s.y = snap(d.o[1] + y - d.from[1]); }
  else if (d.kind === 'resize') {
    const b = d.b0, fx = d.hd.includes('w') ? b.x + b.w : b.x, fy = d.hd.includes('n') ? b.y + b.h : b.y; // the fixed corner
    const nb = boxFrom([fx, fy], p, e.shiftKey);
    if (s.type === 'poly' && nb.w > 0.01 && nb.h > 0.01) Object.assign(s, nb);
    else Object.assign(s, { ...nb, w: Math.max(0.5, nb.w), h: Math.max(0.5, nb.h) });
  } else if (d.kind === 'point') { d.abs[d.i] = p; setPolyAbs(s, d.abs.map((q) => q.slice())); }
  renderPreviewsAndStageOnly();
});
const endDrag = () => {
  const d = st.drag; if (!d) return; st.drag = null;
  if (d.kind === 'create' && d.s.w < 1 && d.s.h < 1 && !(d.s.type === 'poly')) { // a click, not a drag: a ready-sized shape
    const S = st.S, k = S / 4; Object.assign(d.s, { x: d.s.x - k / 2, y: d.s.y - k / 2, w: k, h: k });
  }
  commit();
};
stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);
stage.addEventListener('dblclick', () => finishPoly());
function finishPoly() {
  if (!st.poly) return;
  const pts = st.poly.pts; st.poly = null;
  // a double-click adds the same point twice: drop repeats
  const clean = pts.filter((q, i) => i === 0 || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 0.01);
  if (clean.length < 3) { render(); return; }
  const s = newShape('poly', { x: 0, y: 0, w: 1, h: 1 }); setPolyAbs(s, clean);
  st.shapes.push(s); st.sel = s.id; setTool('select'); commit();
}

/* ---------------- keys and buttons ---------------- */
function setTool(t) { if (st.tool === 'poly' && t !== 'poly') finishPoly(); st.tool = t; $('tools').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tool === t)); render(); }
$('tools').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
function del() { if (!st.sel) return; st.shapes = st.shapes.filter((s) => s.id !== st.sel); st.sel = null; commit(); }
function dup() { const s = selShape(); if (!s) return; const c = { ...JSON.parse(JSON.stringify(s)), id: st.nextId++, x: s.x + st.S / 16, y: s.y + st.S / 16 }; st.shapes.push(c); st.sel = c.id; commit(); }
function move(dz) { const i = st.shapes.findIndex((s) => s.id === st.sel), j = i + dz; if (i < 0 || j < 0 || j >= st.shapes.length) return; [st.shapes[i], st.shapes[j]] = [st.shapes[j], st.shapes[i]]; commit(); }
$('l-del').onclick = del; $('l-dup').onclick = dup; $('l-up').onclick = () => move(1); $('l-down').onclick = () => move(-1);
$('b-undo').onclick = undo; $('b-redo').onclick = redo;
$('grid').onchange = render; $('darkbg').onchange = () => stage.classList.toggle('dark', $('darkbg').checked);
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
  const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (c && k === 'y') { e.preventDefault(); redo(); return; }
  if (c && k === 'd') { e.preventDefault(); dup(); return; }
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); del(); return; }
  if (k === 'enter') { finishPoly(); return; }
  if (k === 'escape') { st.poly = null; st.sel = null; setTool('select'); return; }
  const s = selShape(), step = e.shiftKey ? st.S / 16 : st.S / 64;
  const mv = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[k];
  if (mv && s) { e.preventDefault(); s.x += mv[0]; s.y += mv[1]; commit(); return; }
  const tk = { v: 'select', r: 'rect', e: 'ellipse', s: 'star', p: 'poly', l: 'line', t: 'text' }[k];
  if (tk && !c) setTool(tk);
});

/* ---------------- presets ---------------- */
const PRESETS = {
  icon: {
    'Orb': (S) => [newShape('ellipse', { x: S * 0.12, y: S * 0.12, w: S * 0.76, h: S * 0.76 }, { fill: '#4fb3ff', fill2: '#1a3d8f', gAngle: 120, sw: S / 32, stroke: '#0c1430' }), newShape('ellipse', { x: S * 0.28, y: S * 0.22, w: S * 0.24, h: S * 0.16 }, { fill: '#ffffff', opacity: 0.7, rot: -25 })],
    'Shield': (S) => { const s = newShape('poly', { x: S * 0.16, y: S * 0.1, w: S * 0.68, h: S * 0.8 }, { fill: '#7fa7d9', fill2: '#2f4f80', sw: S / 28, stroke: '#151d2b', pts: [[0, 0.08], [0.5, 0], [1, 0.08], [1, 0.45], [0.5, 1], [0, 0.45]] }); return [s, newShape('star', { x: S * 0.34, y: S * 0.3, w: S * 0.32, h: S * 0.32 }, { fill: '#ffd54a', n: 5, inner: 0.45 })]; },
    'Flame': (S) => [newShape('poly', { x: S * 0.2, y: S * 0.06, w: S * 0.6, h: S * 0.86 }, { fill: '#ff7a1a', fill2: '#e5484d', gAngle: 90, pts: [[0.5, 0], [0.82, 0.38], [1, 0.62], [0.88, 0.9], [0.5, 1], [0.12, 0.9], [0, 0.62], [0.2, 0.42], [0.34, 0.55], [0.36, 0.25]] }), newShape('poly', { x: S * 0.36, y: S * 0.42, w: S * 0.28, h: S * 0.46 }, { fill: '#ffd54a', pts: [[0.5, 0], [1, 0.6], [0.5, 1], [0, 0.6]] })],
    'Sword': (S) => [newShape('rect', { x: S * 0.45, y: S * 0.08, w: S * 0.1, h: S * 0.58 }, { fill: '#e8eef7', fill2: '#8796ad', gAngle: 0, r: S / 64, rot: 45 }), newShape('rect', { x: S * 0.3, y: S * 0.62, w: S * 0.4, h: S * 0.08 }, { fill: '#c9922f', r: S / 40, rot: 45 }), newShape('rect', { x: S * 0.46, y: S * 0.68, w: S * 0.08, h: S * 0.2 }, { fill: '#6b4524', r: S / 64, rot: 45 })],
    'Badge': (S) => [newShape('star', { x: S * 0.06, y: S * 0.06, w: S * 0.88, h: S * 0.88 }, { fill: '#a77bff', fill2: '#4a2a9a', n: 8, inner: 0.82, sw: S / 40, stroke: '#1a1033' }), newShape('text', { x: S * 0.25, y: S * 0.25, w: S * 0.5, h: S * 0.5 }, { text: 'IV', fill: '#ffffff' })],
  },
  texture: {
    'Bricks': (S) => { const out = [newShape('rect', { x: 0, y: 0, w: S, h: S }, { fill: '#5a5f68' })]; const bh = S / 4; for (let r = 0; r < 4; r++) for (let c = -1; c < 2; c++) { const off = r % 2 ? S / 4 : 0; out.push(newShape('rect', { x: c * (S / 2) + off + S / 64, y: r * bh + S / 64, w: S / 2 - S / 32, h: bh - S / 32 }, { fill: '#d9d9d9', r: S / 64 })); } return out; },
    'Planks': (S) => { const out = [newShape('rect', { x: 0, y: 0, w: S, h: S }, { fill: '#7a7a7a' })]; for (let i = 0; i < 4; i++) out.push(newShape('rect', { x: i * (S / 4) + S / 96, y: 0, w: S / 4 - S / 48, h: S }, { fill: i % 2 ? '#e6e6e6' : '#d0d0d0' })); for (let i = 0; i < 4; i++) out.push(newShape('ellipse', { x: i * (S / 4) + S / 10, y: ((i * 37) % 60) / 64 * S, w: S / 22, h: S / 14 }, { fill: '#9a9a9a' })); return out; },
    'Scales': (S) => { const out = [newShape('rect', { x: 0, y: 0, w: S, h: S }, { fill: '#8a8a8a' })]; const d = S / 4; for (let r = -1; r < 5; r++) for (let c = -1; c < 5; c++) out.push(newShape('ellipse', { x: c * d + (r % 2 ? d / 2 : 0), y: r * d * 0.75, w: d, h: d }, { fill: '#e0e0e0', fill2: '#a8a8a8', gAngle: 90, sw: S / 128, stroke: '#6a6a6a' })); return out; },
    'Stone': (S) => { const out = [newShape('rect', { x: 0, y: 0, w: S, h: S }, { fill: '#9b9b9b' })]; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 14; i++) { const w = S * (0.12 + rnd() * 0.18), x = rnd() * S, y = rnd() * S; for (const [dx, dy] of [[0, 0], [-S, 0], [0, -S], [-S, -S]]) out.push(newShape('ellipse', { x: x + dx, y: y + dy, w, h: w * 0.8 }, { fill: rnd() > 0.5 ? '#d6d6d6' : '#b5b5b5', rot: rnd() * 90 })); } return out; },
  },
};
function renderPresets() {
  $('presets').innerHTML = Object.keys(PRESETS[st.kind]).map((k) => `<button class="small" data-p="${k}">${k}</button>`).join('');
  $('presets').querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => {
    if (st.shapes.length && !confirm('Replace the current picture with this starter?')) return;
    st.shapes = PRESETS[st.kind][b.dataset.p](st.S); st.sel = null; if ($('name').value === 'my-icon' || $('name').value === 'my-texture') $('name').value = b.dataset.p.toLowerCase(); commit();
  }));
}

/* ---------------- files ---------------- */
function syncTop() { $('kind').value = st.kind; $('size').value = String(st.S); renderPresets(); }
$('kind').onchange = () => { st.kind = $('kind').value; if (/^my-(icon|texture)$/.test($('name').value)) $('name').value = st.kind === 'icon' ? 'my-icon' : 'my-texture'; renderPresets(); render(); };
$('size').onchange = () => {
  const n = +$('size').value, k = n / st.S;
  for (const s of st.shapes) { s.x *= k; s.y *= k; s.w *= k; s.h *= k; s.sw *= k; s.r *= k; }
  st.S = n; commit();
};
$('name').oninput = () => renderPreviews();
$('b-new').onclick = () => { if (st.shapes.length && !confirm('Start a new picture? (The current one is not saved.)')) return; st.shapes = []; st.sel = null; st.undo = []; st.redo = []; st.last = snapshot(); render(); };
$('b-download').onclick = () => download(cleanName() + '.svg', exportSvg(), 'image/svg+xml');
$('b-open').onclick = () => $('file').click();
$('file').onchange = async () => { const f = $('file').files[0]; if (!f) return; loadSvgText(await f.text(), f.name.replace(/\.svg$/i, '')); $('file').value = ''; };
function loadSvgText(text, name) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg') { toast('That is not an SVG file.', true); return; }
  const meta = doc.getElementById('htm-editor');
  if (meta) {
    try { const o = JSON.parse(meta.textContent); st.shapes = o.shapes; st.nextId = o.nextId; st.S = o.S; st.kind = o.kind || 'icon'; }
    catch (e) { toast('Could not read the layers: opening it as one picture.', true); }
  }
  if (!meta) { // any other SVG: one picture layer, fitted into the canvas
    const vb = (root.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    const rw = vb.length === 4 ? vb[2] : parseFloat(root.getAttribute('width')) || 64, rh = vb.length === 4 ? vb[3] : parseFloat(root.getAttribute('height')) || 64;
    const ox = vb.length === 4 ? vb[0] : 0, oy = vb.length === 4 ? vb[1] : 0;
    const inner = [...root.childNodes].map((n) => new XMLSerializer().serializeToString(n)).join('').replace(/ xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
    const k = Math.min(st.S / rw, st.S / rh);
    st.shapes.push(newShape('raw', { x: (st.S - rw * k) / 2, y: (st.S - rh * k) / 2, w: rw * k, h: rh * k }, { raw: ox || oy ? `<g transform="translate(${-ox} ${-oy})">${inner}</g>` : inner, rw, rh, name: name || 'Picture' }));
  }
  $('name').value = name || $('name').value; st.sel = null; syncTop(); commit();
  toast(meta ? 'Opened with its layers.' : 'Opened as one picture layer: you can move, resize and draw over it.');
}

function status() { const s = $('source'); s.textContent = source.root ? `Game folder: ${source.root.name} (Save writes to art/)` : 'No game folder open: Save downloads the file'; s.className = source.root ? 'ok' : ''; }
$('b-folder').onclick = async () => { if (await openFolder()) { if (!source.root) toast('Pick the game folder itself (the one with index.html), not data/.', true, 6); status(); } };
$('b-reopen').onclick = async () => { if (await reopenFolder()) status(); };
$('b-save').onclick = async () => {
  const name = cleanName(), dir = st.kind === 'icon' ? 'icons' : 'textures', svg = exportSvg();
  if (!source.root) { download(name + '.svg', svg, 'image/svg+xml'); toast(`Downloaded ${name}.svg: put it in the game's art/${dir}/ folder.`, false, 7); return; }
  try {
    if ((await source.root.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await source.root.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('no permission');
    const art = await source.root.getDirectoryHandle('art', { create: true }), d = await art.getDirectoryHandle(dir, { create: true });
    const fh = await d.getFileHandle(name + '.svg', { create: true }), w = await fh.createWritable(); await w.write(svg); await w.close();
    toast(`Saved art/${dir}/${name}.svg (${(svg.length / 1024).toFixed(1)} KB). Use the path on the right, then run node tools/build.js.`, false, 7);
  } catch (e) { toast('Could not save: ' + e.message, true); }
};

/* ---------------- start ---------------- */
st.last = snapshot(); syncTop(); setTool('select'); status();
st.shapes = PRESETS.icon.Orb(st.S); st.last = snapshot(); render();
