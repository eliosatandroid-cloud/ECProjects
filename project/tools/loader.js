'use strict';
/**
 * v46: the loading screen of the small page that fetches (website) or unpacks (offline file) the game. It looks exactly like #boot in
 * index.html, which takes over when the game's own code starts: one bar from the first byte to the title screen, one tip.
 * The bar shows real work: 0-60 % the parts that have arrived (tools/pack.js), 60-100 % the steps of Game.boot() in js/main.js.
 * Tips: "tips" in data/lang/<language>.json.
 */
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../data/lang');

function words() {
  const out = {};
  for (const f of fs.readdirSync(DIR).sort()) if (f.endsWith('.json')) { const L = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), t = (k) => (L.ui || {})[k] || k; out[L.code || f.slice(0, -5)] = { h: t('HEROES · TOWERS · MONSTERS'), l: t('Loading…'), t: t('Tip'), tips: L.tips || [] }; }
  return JSON.stringify(out).replace(/</g, '\\u003c');
}
const css = 'html,body{margin:0;height:100%;background:#14171f;color:#e9e4d8;font-family:system-ui,sans-serif}'
  + '#l{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;padding:0 16px}'
  + '#l img{width:96px;height:96px;margin-bottom:10px;filter:drop-shadow(0 6px 14px #000)}#l h1{margin:0;font:400 clamp(18px,4.4vw,28px) Georgia,serif;letter-spacing:6px;color:#ffcf5a}'
  + '#l i{display:block;width:min(420px,70vw);height:10px;margin:16px 0 6px;border-radius:6px;background:#0b0d13;border:1px solid #3a4256;overflow:hidden}#l i b{display:block;height:100%;background:linear-gradient(90deg,#e0a43a,#ffe08a);transform-origin:0 0;transform:scaleX(0);transition:transform .25s ease-out}'
  + '#m{color:#9aa0ad;font-size:13px;white-space:pre-wrap}#tip{margin-top:14px;max-width:min(560px,84vw);min-height:42px;font-size:15px;line-height:1.4}#tip b{color:#ffcf5a;margin-right:6px}';
/** The visible part and the function p(0..1) that moves the bar. The tip is kept in window.__tip for the game's own loading screen. */
const body = (logo) => `<div id="l"><img src="${logo}" alt="">
<h1>HEROES · TOWERS · MONSTERS</h1><i><b id="b"></b></i><div id="m">Loading…</div><div id="tip"></div></div><script>
var W = ${words()}, w; try { w = W[new URLSearchParams(location.search).get('lang') || localStorage.getItem('htm-lang')]; } catch (e) { /* private mode */ } w = w || W.en;
var T = w.tips.length ? w.tips : W.en.tips, p = function (x) { document.getElementById('b').style.transform = 'scaleX(' + x + ')'; window.__boot = x; };
document.getElementById('m').textContent = w.l; document.querySelector('#l h1').textContent = w.h;
if (T.length) { window.__tip = [w.t, T[Math.floor(Math.random() * T.length)]]; document.getElementById('tip').innerHTML = '<b></b><span></span>'; document.querySelector('#tip b').textContent = window.__tip[0]; document.querySelector('#tip span').textContent = window.__tip[1]; }
</script>`;
module.exports = { css, body };
