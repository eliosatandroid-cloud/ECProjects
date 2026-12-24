// Languages (v45). Every text of the game can be looked up in a language file: data/lang/<code>.json.
//   { "code": "yue", "name": "廣東話", "htmlLang": "yue-Hant-HK", "ui": { "English phrase": "..." }, "data": { "skills.fireball.name": "..." } }
// "ui" holds the buttons, menus and messages, found by their English phrase ({0}, {1} are filled in by the game: they may be moved or left out).
// "data" holds the names and descriptions of heroes, skills, monsters, towers, items, maps... found by where they stand in data/.
// Looked up in the chosen language, then in en.json, then the English in the game itself. To add a language see DATA_GUIDE.md ("v45").
const KEY = 'htm-lang', MARK = '\u0001';
const langs = {};
let cur = { ui: {} }, en = { ui: {} }, code = 'en', there = null, back = null;

/** Called by data.js for every data/lang/ file it meets. */
export function addLang(id, file) { if (file && typeof file === 'object') langs[file.code || id] = file; }
export const langList = () => Object.entries(langs).sort((a, b) => (a[1].order || 99) - (b[1].order || 99)).map(([id, L]) => [id, L.name || id]);
export const langCode = () => code;
export function saveLang(id) { try { localStorage.setItem(KEY, id); } catch (e) { /* private mode */ } }

/** A text in the player's language. */
export function $t(key, ...a) {
  const c = cur.ui[key], s = c !== undefined && c !== '' ? c : en.ui[key] || key;
  return a.length ? s.replace(/\{(\d)\}/g, (m, i) => (a[i] === undefined ? '' : a[i])) : s;
}
/** Marks a text that is looked up later (lists made before the language is known). */
export const $n = (s) => s;
/** A message made by the rules of the game (world.js, profile.js): it stays English inside, so that co-op players can each read it in their own language. say() shows it. */
export const $x = (key, ...a) => (a.length ? MARK + JSON.stringify([key, ...a]) : key);
/** Shows a message or a name, whatever language it was made in. */
export function say(s) {
  if (Array.isArray(s)) return orList(s.map(say));
  if (typeof s !== 'string' || !s) return s;
  if (s[0] === MARK) { const [k, ...a] = JSON.parse(s.slice(1)); return $t(k, ...a.map(say)); }
  if (cur.ui[s] || en.ui[s]) return $t(s);
  return (there && there.get(s)) || s;
}
/** The English of a name, before it goes to another player (co-op). */
export function toEnglish(s) {
  if (Array.isArray(s)) return s.map(toEnglish);
  if (!back || typeof s !== 'string' || !s) return s;
  if (s[0] === MARK) return MARK + JSON.stringify(JSON.parse(s.slice(1)).map(toEnglish));
  return back.get(s) || s;
}
/** "a or b", "a, b and c" */
export const orList = (l) => l.join(` ${$t('or')} `);
export const andList = (l) => l.join(` ${$t('and')} `);

/** v46: tips for the loading screen: "tips" in the language's file. */
export const tips = () => (cur.tips && cur.tips.length ? cur.tips : en.tips || []);
/** The patch notes of a version, if this language has them. */
export const notesOf = (n) => { const t = (cur.notes || {})[n.version]; return t ? { ...n, ...t } : n; };

const at = (o, path) => path.split('.').reduce((q, k) => (q ? q[k] : undefined), o);
function put(data, texts, note) {
  for (const [path, text] of Object.entries(texts || {})) {
    if (!text) continue;
    const p = path.split('.'), last = p.pop(); let o = data; for (const k of p) { o = o && o[k]; if (!o) break; }
    if (!o || typeof o[last] !== 'string') continue;
    if (note && o[last] !== text) { if (!there.has(o[last])) there.set(o[last], text); if (!back.has(text)) back.set(text, o[last]); }
    o[last] = text;
  }
}
/** Picks the saved language and puts its names and descriptions into the game data. */
export function useLang(data) {
  let id = ''; try { id = new URLSearchParams(location.search).get('lang') || localStorage.getItem(KEY) || ''; } catch (e) { /* private mode */ }
  code = langs[id] ? id : 'en';
  en = { ui: {}, ...(langs.en || {}) }; cur = code === 'en' ? { ui: {} } : { ui: {}, ...langs[code] };
  const ch = {}; for (const [k, was] of Object.entries(en.changed || {})) if ((en.data || {})[k] && at(data, k) === was) ch[k] = en.data[k]; // (a text changed in data/ since then wins)
  put(data, ch);
  if (code !== 'en') { there = new Map(); back = new Map(); put(data, cur.data, true); }
  document.documentElement.lang = cur.htmlLang || code; document.body.classList.toggle('cjk', !!cur.cjk);
  if (code !== 'en' || Object.keys(en.ui).length) page(document.body);
}
/** The fixed texts of index.html: found by their English, like the others. */
export function page(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), all = []; while (w.nextNode()) all.push(w.currentNode);
  for (const n of all) { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(n.nodeValue); if (m[2] && !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) { const s = $t(m[2]); if (s !== m[2]) n.nodeValue = m[1] + s + m[3]; } }
  for (const at of ['title', 'placeholder', 'aria-label']) for (const e of root.querySelectorAll(`[${at}]`)) { const v = e.getAttribute(at), s = $t(v); if (v && s !== v) e.setAttribute(at, s); }
}
