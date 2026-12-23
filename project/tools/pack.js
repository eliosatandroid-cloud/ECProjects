#!/usr/bin/env node
'use strict';
/**
 * Packs the web app for hosting (Vercel) as few, small files:   node tools/pack.js   (after node tools/build.js)
 * dist/web/index.html is a tiny loader; the game itself (HTML + CSS + JS + data + music, minified when `terser`
 * is installed) is gzipped and split into dist/web/pack/<version>-<n>.bin. The service worker keeps it all offline.
 * Needs a browser with DecompressionStream (Chrome/Edge 80+, Safari 16.4+, Firefox 113+).
 * (Uploading the plain project folder to Vercel works too; this just makes the upload much smaller.)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { bundleModules } = require('./bundle');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist/web');
const CHUNK = Number(process.env.PACK_CHUNK) || 14000;
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const walk = (dir, out = []) => { for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) { const p = dir + '/' + e.name; if (e.isDirectory()) walk(p, out); else out.push(p); } return out; };

async function main() {
  // data: the bundle, models without notes, numbers rounded
  const data = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'data/bundle.bin'))).toString());
  const round = (v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v);
  const clean = (o) => (Array.isArray(o) ? o.map(clean) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'note' && k !== '_readme').map(([k, v]) => [k, clean(v)])) : round(o));
  for (const k of Object.keys(data)) if (k.startsWith('models/') || k.startsWith('animations/')) data[k] = clean(data[k]);

  const mods = {};
  for (const p of walk('js')) if (p.endsWith('.js')) mods[p] = read(p);
  let js = `'use strict';\nwindow.__DATA = ${JSON.stringify(data)};\nwindow.__ASSETS = ${JSON.stringify(Object.fromEntries(walk('data/music').map((p) => [p, fs.readFileSync(path.join(ROOT, p)).toString('base64')])))};\nconst __M = {};\n${bundleModules(mods, 'js/main.js')}`;
  let terser = null;
  try { terser = require('terser'); } catch (e) { try { terser = require(path.join(process.env.TERSER_DIR || '', 'node_modules/terser')); } catch (e2) { console.log('(terser not installed: JS is packed unminified)'); } }
  if (terser) js = (await terser.minify(js, { compress: { passes: 2 }, mangle: true, ecma: 2020 })).code;

  let html = read('index.html');
  html = html.replace(/<link rel="stylesheet" href="style.css">/, () => `<style>${read('style.css').replace(/\s*\n\s*/g, '\n')}</style>`);
  html = html.replace('<script type="module" src="js/main.js"></script>', () => `<script>${js.replace(/<\/script/gi, '<\\/script')}</script>`);
  const gz = zlib.gzipSync(Buffer.from(html), { level: 9 });
  const version = crypto.createHash('sha1').update(gz).digest('hex').slice(0, 8);

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'pack'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });
  const parts = [];
  for (let i = 0, n = 0; i < gz.length; i += CHUNK, n++) { const name = `pack/${version}-${n}.bin`; fs.writeFileSync(path.join(OUT, name), gz.subarray(i, i + CHUNK)); parts.push(name); }

  const loader = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"><meta name="theme-color" content="#14171f"><meta name="apple-mobile-web-app-capable" content="yes"><title>Heroes, Towers, Monsters</title><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/icon-192.png"><link rel="apple-touch-icon" href="icons/apple-180.png">
<style>html,body{margin:0;height:100%;background:#14171f;color:#e9e4d8;font-family:system-ui,sans-serif}#l{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;font-family:Georgia,serif;letter-spacing:4px;color:#ffcf5a;font-size:22px;text-align:center}#l img{filter:drop-shadow(0 6px 14px #000)}#l small{font-family:system-ui;letter-spacing:0;color:#9aa0ad;font-size:13px}</style></head>
<body><div id="l"><img src="icons/logo-128.png" alt="" width="96" height="96">HEROES · TOWERS · MONSTERS<small id="m">Loading…</small></div><script>
(async () => {
  try {
    if (!('DecompressionStream' in window)) throw new Error('please update your browser (needs Chrome 80+, Safari 16.4+ or Firefox 113+)');
    const parts = ${JSON.stringify(parts)};
    const bufs = await Promise.all(parts.map((p) => fetch(p).then((r) => { if (!r.ok) throw new Error(p + ': ' + r.status); return r.arrayBuffer(); })));
    const html = await new Response(new Blob(bufs).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    document.open(); document.write(html); document.close();
  } catch (e) { document.getElementById('m').textContent = 'Could not load: ' + e.message; }
})();
</script></body></html>`;
  fs.writeFileSync(path.join(OUT, 'index.html'), loader);
  for (const f of fs.readdirSync(path.join(ROOT, 'icons'))) fs.copyFileSync(path.join(ROOT, 'icons', f), path.join(OUT, 'icons', f));
  fs.copyFileSync(path.join(ROOT, 'manifest.webmanifest'), path.join(OUT, 'manifest.webmanifest'));
  fs.copyFileSync(path.join(ROOT, 'vercel.json'), path.join(OUT, 'vercel.json'));
  // the co-op libraries are not packed: Vercel's build step fetches them from npm into vendor/ (see build.sh); locally they are copied
  fs.mkdirSync(path.join(OUT, 'vendor'), { recursive: true });
  const vendor = fs.readdirSync(path.join(ROOT, 'vendor')).filter((f) => f.endsWith('.js'));
  for (const f of vendor) fs.copyFileSync(path.join(ROOT, 'vendor', f), path.join(OUT, 'vendor', f));
  // the editors (/editor/) and what they read: the game modules and the plain data files (read-only on the website)
  const copyTree = (dir, keep) => { for (const p of walk(dir)) if (keep(p)) { fs.mkdirSync(path.dirname(path.join(OUT, p)), { recursive: true }); fs.copyFileSync(path.join(ROOT, p), path.join(OUT, p)); } };
  // v38: as few files as possible: the pages with their one-piece scripts, and all data files zipped into one (editor/common.js reads it)
  copyTree('editor', (p) => /\.(html|css)$/.test(p));
  for (const p of walk('editor')) if (p.endsWith('.html')) { const q = path.join(OUT, p), t = fs.readFileSync(q, 'utf8'); fs.writeFileSync(q, t.replace("if (location.protocol === 'file:') s.src", 'if (true) s.src')); }
  fs.mkdirSync(path.join(OUT, 'editor/built'), { recursive: true });
  for (const p of walk('editor/built')) fs.writeFileSync(path.join(OUT, p), terser ? (await terser.minify(read(p), { compress: true, mangle: true, ecma: 2020 })).code : read(p));
  const own = {}; for (const p of walk('data')) if (p.endsWith('.json') && !/data\/(index|bundle)\.json$/.test(p)) own[p.slice(5)] = JSON.parse(read(p));
  fs.mkdirSync(path.join(OUT, 'data'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'data/files.bin'), zlib.gzipSync(JSON.stringify(own), { level: 9 }));
  if (fs.existsSync(path.join(ROOT, 'art'))) copyTree('art', (p) => /\.(svg|png|jpe?g|webp|gif|txt)$/i.test(p)); // v18: pictures, for the editors (the game has them packed)
  const files = ['./', 'index.html', 'manifest.webmanifest', ...fs.readdirSync(path.join(OUT, 'icons')).map((f) => 'icons/' + f), ...vendor.map((f) => 'vendor/' + f), ...parts];
  const sw = `// Generated by tools/pack.js. Keeps the whole game on the device (offline). New build = new VERSION = update.
const VERSION = 'td-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSION).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/^[/](editor|data|js)[/]/.test(url.pathname) || req.cache === 'no-store') return; // the editors: always the live files, never cached
  // the page itself: network first (so a new version shows up), cache when offline; everything else: cache first
  if (req.mode === 'navigate') { e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(VERSION).then((x) => x.put('index.html', c)); return r; }).catch(() => caches.match('index.html'))); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});
`;
  fs.writeFileSync(path.join(OUT, 'sw.js'), sw);
  let total = 0;
  for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'vercel.json', ...files.filter((f) => f.startsWith('icons/') || f.startsWith('pack/'))]) total += fs.statSync(path.join(OUT, f)).size; // vendor/ is fetched on Vercel
  console.log(`dist/web: game ${(html.length / 1024).toFixed(0)} KB -> gzip ${(gz.length / 1024).toFixed(0)} KB in ${parts.length} parts; total upload ${(total / 1024).toFixed(0)} KB`);
}
main().catch((e) => { console.error(e); process.exit(1); });
