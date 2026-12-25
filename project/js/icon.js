/**
 * v18: skill, tower and item icons can be an emoji / short text (as before) or a picture file.
 * Any "icon" value that ends in .svg / .png / .jpg / .jpeg / .webp / .gif (or is a data: URL) is shown as an image,
 * e.g. "icon": "art/icons/skills/fireball.svg". SVG is the better choice: tiny files, sharp at any size, transparent.
 */
const IMG = /^(data:image\/)|(\.(svg|png|jpe?g|webp|gif)(\?.*)?$)/i;

export const isImageIcon = (v) => typeof v === 'string' && IMG.test(v.trim());

/** v40: the pictures that came with the data (path -> data: URL). A path that is not in it is loaded as a file. */
export const PICS = {};
export const pic = (name) => `art/icons/set/${name}.svg`;
/** v57: a menu style may bring pictures of its own: art/icons/<style>/... (Cold Steel: tools/gen_icons_steel.py). One that is missing shows the original. */
let style = '';
export const iconSrc = (p) => (style && PICS[p.replace('art/icons/', `art/icons/${style}/`)]) || PICS[p] || p;
export function setIconStyle(name) {
  const s = name === 'original' ? '' : name || ''; if (s === style) return; style = s;
  if (typeof document !== 'undefined') for (const e of document.querySelectorAll('img.ic-img[data-p]')) e.src = iconSrc(e.dataset.p);
}
const isTile = (s) => s.includes('/skills/'); // a full square (skills), not a loose symbol

const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** HTML for an icon: an <img> for picture files, the text itself (escaped) for emoji. */
export function iconHtml(v, fallback = '•') {
  const s = v == null || v === '' ? fallback : String(v);
  if (isImageIcon(s)) { const p = s.trim(); return `<img class="ic-img${isTile(p) ? ' tile' : ''}" src="${escAttr(iconSrc(p))}" data-p="${escAttr(p)}" alt="" draggable="false" decoding="sync">`; }
  return escText(s);
}

/** Put an icon into an element (textContent for emoji, an <img> for files). */
export function setIcon(el, v, fallback = '•') {
  if (!el) return;
  const s = v == null || v === '' ? fallback : String(v);
  el.classList.toggle('pic', isImageIcon(s) && isTile(s));
  if (isImageIcon(s)) { if (el.dataset.icon !== s) { el.innerHTML = iconHtml(s); el.dataset.icon = s; } }
  else { el.textContent = s; el.dataset.icon = s; }
}

/** For plain text (toasts, canvas labels): an emoji icon as it is, a picture file as nothing. */
export const iconText = (v) => (v && !isImageIcon(v) ? String(v) : '');
