#!/usr/bin/env node
'use strict';
/**
 * Languages (v45). Run by tools/build.js, or alone:   node tools/lang.js
 *  1. data/lang/en.json   every text of the game: "ui" (buttons, menus, messages: found in js/ and index.html) and "data" (names and descriptions)
 *     Change a text there and the English game changes. A name or description changed in data/ (or with the editors) is copied here again.
 *  2. says what every other language still misses, and which texts changed in English since they were translated (tools/lang_todo.txt)
 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'data/lang'), SEEN = path.join(__dirname, 'lang_seen.json');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8'), json = (p, d) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : d);
const FIELDS = new Set(['name', 'title', 'text', 'description', 'prefix', 'suffix', 'stationName', 'label', 'short', 'story']), LISTS = new Set(['gateName']);
const TABLES = ['classes', 'skills', 'monsters', 'regions', 'towers', 'towertree', 'skilltree', 'materials', 'items', 'modifiers', 'mercenaries', 'merctree', 'game'];
const SKIP = new Set(['stat', 'slot', 'icon', 'anim', 'music', 'patchNotes']);

/** Names and descriptions: { 'skills.fireball.name': 'Fireball' } */
function dataTexts(data) {
  const out = {};
  const walk = (o, p, all) => {
    if (Array.isArray(o)) o.forEach((v, i) => walk(v, [...p, i], all));
    else if (o && typeof o === 'object') { for (const [k, v] of Object.entries(o)) if (k[0] !== '_' && !SKIP.has(k)) walk(v, [...p, k], all || k === 'titles' || LISTS.has(k)); }
    else if (typeof o === 'string' && o && (all || FIELDS.has(p[p.length - 1])) && /[A-Za-z]/.test(o) && !p.some((k) => String(k).includes('.'))) out[p.join('.')] = o;
  };
  for (const t of TABLES) walk(data[t], [t], false);
  return out;
}
/** Buttons, menus and messages: every $t('...'), $n('...') and $x('...') in js/, and the fixed texts of index.html. */
function uiTexts() {
  const out = new Set(), un = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;/g, '\u00a0');
  for (const f of fs.readdirSync(path.join(ROOT, 'js')).sort()) if (f.endsWith('.js') && f !== 'lang.js') for (const m of read('js/' + f).matchAll(/\$[tnx]\('((?:[^'\\]|\\.)*)'/g)) out.add(m[1].replace(/\\(.)/g, '$1'));
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*?<\/script>/g, '');
  for (const m of html.matchAll(/>([^<]+)</g)) { const s = un(m[1]).trim(); if (/[A-Za-z]{2}/.test(s)) out.add(s); }
  for (const m of html.matchAll(/(?:title|placeholder|aria-label)="([^"]+)"/g)) if (/[A-Za-z]{2}/.test(m[1])) out.add(un(m[1]));
  for (const w of ['or', 'and']) out.add(w);
  return [...out];
}

async function sync(files) {
  const { buildData } = await import('file://' + path.join(ROOT, 'js/data.js'));
  const own = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(files).filter(([k]) => !k.startsWith('lang/') && k !== '__pics')))), src = dataTexts(buildData(own));
  fs.mkdirSync(DIR, { recursive: true });
  const old = json(path.join(DIR, 'en.json'), {}), { en: seen = {}, late: lateOf = {} } = json(SEEN, {}), en = { code: 'en', name: 'English', order: 1, ui: {}, data: {}, tips: old.tips || [] };
  for (const k of uiTexts()) en.ui[k] = (old.ui || {})[k] || k;
  // a text changed in data/ since the last build wins; otherwise what stands in en.json does
  for (const [k, v] of Object.entries(src)) en.data[k] = old.data && old.data[k] && seen[k] === v ? old.data[k] : v;
  // which names and descriptions were changed here, and what stands in data/ for them: the game (and the editors' quick rebuild) only uses those
  en.changed = {}; for (const [k, v] of Object.entries(en.data)) if (v !== src[k]) en.changed[k] = src[k];
  fs.writeFileSync(path.join(DIR, 'en.json'), JSON.stringify(en, null, 1) + '\n'); files['lang/en.json'] = en;
  const todo = [];
  for (const f of fs.readdirSync(DIR).sort()) {
    if (!f.endsWith('.json') || f === 'en.json') continue; const L = files['lang/' + f]; if (!L) continue;
    const miss = [], late = [], was = lateOf[f] || {}, now = {};
    for (const part of ['ui', 'data']) for (const k of Object.keys(en[part])) if (!((L[part] || {})[k])) miss.push(`${part}: ${k}${part === 'data' ? ` = ${en.data[k]}` : ''}`);
    for (const [k, v] of Object.entries(src)) { const tr = (L.data || {})[k]; if (tr && ((seen[k] && seen[k] !== v) || was[k] === tr)) { now[k] = tr; late.push(`data: ${k} = ${v}`); } } // (stays on the list until its translation changes)
    lateOf[f] = now;
    console.log(`language ${L.name || f}: ${Object.keys(en.ui).length + Object.keys(en.data).length} texts, ${miss.length} not translated${late.length ? `, ${late.length} changed in English since` : ''}`);
    if ((L.tips || []).length < en.tips.length) todo.push(`# ${f}: ${en.tips.length - (L.tips || []).length} loading tips fewer than in English ("tips")`, '');
    if (miss.length) todo.push(`# ${f}: not translated yet (shown in English)`, ...miss, ''); if (late.length) todo.push(`# ${f}: the English changed, please check`, ...late, '');
  }
  fs.writeFileSync(path.join(__dirname, 'lang_todo.txt'), (todo.join('\n') || 'Nothing to do: every language is complete.') + '\n');
  if (process.env.LANG_KEEP !== '1') fs.writeFileSync(SEEN, JSON.stringify({ en: src, late: lateOf }));
  // the game itself only needs what differs from the English it already has
  const small = { ...en, ui: {}, data: {} };
  for (const [k, v] of Object.entries(en.ui)) if (v !== k) small.ui[k] = v;
  for (const [k, v] of Object.entries(en.data)) if (v !== src[k]) small.data[k] = v;
  files['lang/en.json'] = small;
}
module.exports = { sync, dataTexts, uiTexts };
if (require.main === module) {
  const files = {}; const walk = (d) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (p.endsWith('.json') && !/data\/(index|bundle)\.json$/.test(p)) files[p.slice(5)] = JSON.parse(read(p)); } };
  walk('data'); sync(files);
}
