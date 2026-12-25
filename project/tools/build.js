#!/usr/bin/env node
'use strict';
/**
 * Build step. Run it after changing anything in data/ or js/:   node tools/build.js
 *  1. data/index.json   list of every data file (the game's ?dev mode loads them one by one)
 *  2. data/bundle.bin   every data file in one, zipped (what the game normally loads: one request)
 *  3. sw.js             the service worker's list of files to keep offline, with a new version so phones update
 *     editor/built/*.js   the editors as plain scripts (used when an editor page is opened by double-click)
 *  4. dist/HTM-offline.html   the whole game in ONE file (open it in any browser, no server, no internet)
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { bundleModules } = require('./bundle');
const loader = require('./loader'); // v46: loading bar and tips

const ROOT = path.join(__dirname, '..');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = dir + '/' + e.name;
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

(async () => {
/* ---------- 1 + 2: data index and bundle ---------- */
const dataFiles = walk('data').filter((p) => p.endsWith('.json') && !/data\/(index|bundle)\.json$/.test(p)).sort();
const files = {};
const errors = [];
for (const p of dataFiles) {
  const key = p.slice('data/'.length);
  try { files[key] = JSON.parse(read(p)); } catch (e) { errors.push(`${p}: ${e.message}`); }
}
if (errors.length) { console.error('JSON errors:\n  ' + errors.join('\n  ')); process.exitCode = 1; }
await require('./lang').sync(files); // v45: data/lang/en.json is brought up to date, and what the other languages still miss is listed
fs.writeFileSync(path.join(ROOT, 'data/index.json'), JSON.stringify(Object.keys(files)));
for (const k of Object.keys(files)) if (files[k] && files[k].editorOnly) delete files[k]; // v58: models to work with in the editor (the base bodies): not a part of the game
// v18: picture icons and textures ("icon": "art/icons/x.svg", "texture": "art/textures/y.svg") go into the bundle as data: URLs,
// so the offline file and the packed web build need no extra files (?dev mode still loads them from the folder)
const MIME = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
// v40: every picture goes in once, under "__pics" (path -> data: URL), however many skills use it; the whole of art/icons/set is there for the interface
const missing = new Set(), pics = {};
const picture = (v) => {
  if (pics[v] !== undefined) return; const f = path.join(ROOT, v); if (!fs.existsSync(f)) { missing.add(v); return; }
  const ext = v.split('.').pop().toLowerCase(), buf = fs.readFileSync(f);
  if (v.startsWith('art/icons/') && !v.startsWith('art/icons/steel/') && fs.existsSync(path.join(ROOT, v.replace('art/icons/', 'art/icons/steel/')))) picture(v.replace('art/icons/', 'art/icons/steel/')); // v57: its twin for the Cold Steel menus
  pics[v] = ext === 'svg' ? 'data:image/svg+xml;charset=utf-8,' + svgUrl(buf.toString('utf8')) : `data:${MIME[ext]};base64,${buf.toString('base64')}`;
};
const svgUrl = (t) => t.replace(/<\?xml[^>]*\?>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim().replace(/"/g, t.includes("'") ? '%22' : "'").replace(/%(?!22)|[#{}<>^`|&]/g, encodeURIComponent).replace(/[^\x20-\x7e]+/g, encodeURIComponent);
const inline = (o) => {
  if (Array.isArray(o)) return o.forEach(inline);
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) if ((k === 'icon' || k === 'texture') && typeof v === 'string' && /\.(svg|png|jpe?g|webp|gif)$/i.test(v) && !v.startsWith('data:')) picture(v); else inline(v);
};
inline(files); if (fs.existsSync(path.join(ROOT, 'art/icons/set'))) for (const f of fs.readdirSync(path.join(ROOT, 'art/icons/set')).sort()) if (/\.svg$/i.test(f)) picture('art/icons/set/' + f);
files.__pics = pics;
if (missing.size) console.warn('Picture files not found (left as paths): ' + [...missing].join(', '));
console.log(`Pictures put into the bundle: ${Object.keys(pics).length}`);
const bundle = JSON.stringify(files);
fs.writeFileSync(path.join(ROOT, 'data/bundle.bin'), zlib.gzipSync(bundle, { level: 9 }));
if (process.env.KEEP_BUNDLE) fs.writeFileSync(path.join(ROOT, 'data/bundle.json'), bundle); else fs.rmSync(path.join(ROOT, 'data/bundle.json'), { force: true }); // (plain: only for tests)

/* ---------- editors as plain scripts, so they also work when a page is opened by double-click (file://) ---------- */
{
  const m = {};
  for (const p of [...walk('js'), ...walk('editor')]) if (p.endsWith('.js') && !p.startsWith('editor/built/')) m[p] = read(p);
  fs.mkdirSync(path.join(ROOT, 'editor/built'), { recursive: true });
  for (const e of ['model', 'data', 'tree', 'svg']) fs.writeFileSync(path.join(ROOT, `editor/built/${e}-editor.js`), `// Generated by tools/build.js from editor/${e}-editor.js - do not edit by hand.\n(function () {\n'use strict';\nconst __M = {};\n${bundleModules(m, `editor/${e}-editor.js`)}\n})();\n`);
}

/* ---------- 3: service worker ---------- */
const appFiles = ['./', 'index.html', 'style.css', 'themes.css', 'manifest.webmanifest', ...walk('icons'), ...walk('js').filter((p) => p.endsWith('.js')), ...walk('vendor').filter((p) => p.endsWith('.js')), 'data/bundle.bin', ...walk('data/music')].map((p) => (p.startsWith('./') ? p : rel(path.join(ROOT, p))));
const hash = crypto.createHash('sha1');
for (const f of appFiles) if (f !== './') hash.update(fs.readFileSync(path.join(ROOT, f)));
const version = hash.digest('hex').slice(0, 10);
const sw = `// Generated by tools/build.js - do not edit by hand.
// Keeps every file of the game on the device so it runs with no internet. A new build = a new VERSION = phones update.
const VERSION = 'td-${version}';
const FILES = ${JSON.stringify(appFiles, null, 1)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.cache === 'no-store' || url.pathname.includes('/editor/')) return; // the editors always read the live files
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
`;
fs.writeFileSync(path.join(ROOT, 'sw.js'), sw);

/* ---------- 4: single offline file ---------- */
const mods = {};
for (const p of walk('js')) if (p.endsWith('.js')) mods[p] = read(p);
const client = bundleModules(mods, 'js/main.js');
const assets = {};
for (const p of walk('data/music')) assets[p] = fs.readFileSync(path.join(ROOT, p)).toString('base64');
const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/logo-128.png')).toString('base64');
let html = read('index.html');
html = html.replace('<link rel="manifest" href="manifest.webmanifest">\n', '');
html = html.replace(/<link rel="(icon|apple-touch-icon)" href="icons\/[a-z0-9-]+\.png">/g, (m, r) => `<link rel="${r}" href="${icon}">`);
{ const lg = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/logo-128.png')).toString('base64'); html = html.split('src="icons/icon-192.png"').join(`src="${lg}"`).split('src="icons/logo-128.png"').join(`src="${lg}"`); } // the title logo and boot icon
html = html.replace(/<link rel="stylesheet" href="(style|themes)\.css">/g, (m, f) => `<style>\n${read(f + '.css')}\n</style>`);
// co-op libraries (PeerJS for room codes, a QR code maker) go in first, as plain scripts
const vendor = walk('vendor').filter((p) => p.endsWith('.js')).map((p) => `<script>\n${read(p).replace(/<\/script/gi, '<\\/script')}\n</script>\n`).join('');
html = html.replace('<script type="module" src="js/main.js"></script>', () => `${vendor}<script>\n'use strict';\nwindow.__DATA = ${bundle};\nwindow.__ASSETS = ${JSON.stringify(assets)};\nconst __M = {};\n${client.replace(/<\/script/gi, '<\\/script')}\n</script>`);
if (/src="js\/main\.js"|href="(style|themes)\.css"/.test(html)) throw new Error('offline build: html patch failed');
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const out = path.join(ROOT, 'dist/HTM-offline.html');
// v38: the page is zipped into a small one that unpacks itself (a quarter of the size; it needs no internet either)
const zipped = zlib.gzipSync(Buffer.from(html), { level: 9 }).toString('base64');
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/logo-128.png')).toString('base64');
fs.writeFileSync(out, `<!DOCTYPE html><html lang="en" data-theme="steel"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"><meta name="theme-color" content="#14171f"><title>Heroes, Towers, Monsters</title><link rel="icon" href="${logo}">
<style>${loader.css}</style></head>
<body>${loader.body(logo)}<script id="z" type="text/plain">${zipped}</script><script>
(async () => {
  try {
    if (!('DecompressionStream' in window)) throw new Error('please update your browser (needs Chrome 80+, Safari 16.4+ or Firefox 113+)');
    p(0.15); await new Promise((r) => setTimeout(r, 30));
    const s = atob(document.getElementById('z').textContent), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    const html = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    p(0.5); await new Promise((r) => setTimeout(r, 30));
    document.open(); document.write(html); document.close();
  } catch (e) { document.getElementById('m').textContent = 'Could not start: ' + e.message; }
})();
</script></body></html>
`);

console.log(`data: ${dataFiles.length} files -> data/bundle.bin (${(fs.statSync(path.join(ROOT, 'data/bundle.bin')).size / 1024).toFixed(0)} KB)`);
console.log(`sw.js: ${appFiles.length} files, version ${version}`);
console.log(`offline: ${rel(out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${(html.length / 1024).toFixed(0)} KB unpacked)`);
})().catch((e) => { console.error(e); process.exit(1); });
