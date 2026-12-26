// v69: the saved game in the player's own Google Drive (Settings > Saved game). It is the same text as a save file (savefile.js), kept as one file in the
// hidden folder that Drive gives this game (scope drive.appdata): the game can see nothing else there. No server of ours: the browser talks to Google.
// The key to it is "cloud.google" (the Client ID) in data/game.json; empty = no Drive buttons. Errors are thrown as Error(<short name>), see WHY in ui.js.
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata', NAME = 'htm-save.txt', API = 'https://www.googleapis.com/', NOTE = 'towerdefense.cloud', PASS = 'towerdefense.cloudpass';
let script = null, token = '', until = 0;
try { const q = JSON.parse(localStorage.getItem(PASS)); if (q && q.until > Date.now()) { token = q.token; until = q.until; } } catch (e) { /* none */ } // v70: the pass (it opens the game's own folder only) outlives a reload, for the hour that it is good
const keepPass = () => { try { if (token) localStorage.setItem(PASS, JSON.stringify({ token, until })); else localStorage.removeItem(PASS); } catch (e) { /* no room */ } };
export const hasPass = () => !!token && Date.now() < until;

/** What this device knows about the save in Drive: { made (of the save it last put there or fetched), at }. */
export const cloudNote = () => { try { return JSON.parse(localStorage.getItem(NOTE)) || {}; } catch (e) { return {}; } };
const write = (o) => { try { localStorage.setItem(NOTE, JSON.stringify(o)); } catch (e) { /* no room: it asks once more next time */ } };
export const setCloudNote = (made) => write({ auto: cloudNote().auto, made, at: Date.now() });
/** v70: what was saved last (autosave.js), and whether this device saves by itself. */
export const noteSig = (sig, n) => write({ ...cloudNote(), sig, n });
export const cloudAuto = () => !!cloudNote().auto;
export const setCloudAuto = (on) => write({ ...cloudNote(), auto: !!on });

/** Why Drive cannot be used here: '' (it can), 'offline-file' (Google signs in on websites only), 'in-app' (nor inside another app's browser). */
export function cloudBlocked() {
  if (location.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return 'offline-file';
  return /; wv\)|FBAN|FBAV|Instagram|Line\//.test(navigator.userAgent) ? 'in-app' : '';
}

/** Google's sign-in script: only fetched when somebody uses Drive. */
export function loadGoogle() {
  const ready = () => window.google && window.google.accounts && window.google.accounts.oauth2;
  if (ready()) return Promise.resolve();
  if (!script) script = new Promise((res, rej) => { const s = document.createElement('script'), no = () => { script = null; s.remove(); rej(new Error('offline')); }, t = setTimeout(no, 15000); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => { clearTimeout(t); if (ready()) res(); else no(); }; s.onerror = () => { clearTimeout(t); no(); }; document.head.appendChild(s); });
  return script;
}

/** Signs in (a window of Google's, at most once an hour) and keeps the pass for that hour. other: choose another account. */
export async function signIn(id, other) {
  if (other) token = '';
  if (token && Date.now() < until) return;
  await loadGoogle(); const O = window.google.accounts.oauth2;
  await new Promise((res, rej) => {
    O.initTokenClient({
      client_id: id, scope: SCOPE, prompt: other ? 'select_account' : '',
      callback: (r) => { if (!r || r.error || !r.access_token) { rej(new Error(r && r.error === 'access_denied' ? 'denied' : 'sign-in')); return; } if (!O.hasGrantedAllScopes(r, SCOPE)) { rej(new Error('denied')); return; } token = r.access_token; until = Date.now() + (Number(r.expires_in) || 3600) * 1000 - 60000; keepPass(); res(); },
      error_callback: (e) => rej(new Error(e && e.type === 'popup_failed_to_open' ? 'popup' : e && e.type === 'popup_closed' ? 'closed' : 'sign-in')),
    }).requestAccessToken();
  });
}

async function call(path, opt = {}) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 45000);
  try {
    let r; try { r = await fetch(API + path, { ...opt, cache: 'no-store', signal: stop.signal, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + token } }); } catch (e) { throw new Error('offline'); }
    if (r.ok) { try { return await r.text(); } catch (e) { throw new Error('offline'); } }
    let why = ''; try { const e = (await r.json()).error; why = ((e.errors || [])[0] || {}).reason || e.status || ''; } catch (e) { /* no reason given */ }
    if (r.status === 401) { token = ''; keepPass(); throw new Error('again'); }
    if (/storageQuota/i.test(why)) throw new Error('full');
    if (/accessNotConfigured|SERVICE_DISABLED/i.test(why)) throw new Error('api-off');
    if (/insufficient/i.test(why)) { token = ''; keepPass(); throw new Error('denied'); }
    throw new Error('google ' + r.status + (why ? ' ' + why : ''));
  } finally { clearTimeout(t); }
}

/** The save in Drive: { id, made } or null. */
export async function cloudFind() {
  const q = JSON.parse(await call('drive/v3/files?spaces=appDataFolder&orderBy=modifiedTime%20desc&pageSize=10&fields=files(id,name,modifiedTime,appProperties)&q=' + encodeURIComponent(`name='${NAME}'`)));
  const f = (q.files || [])[0]; return f ? { id: f.id, made: (f.appProperties || {}).made || f.modifiedTime } : null;
}
export const cloudRead = (f) => call(`drive/v3/files/${encodeURIComponent(f.id)}?alt=media`);
/** Puts the text there, in the place of f (null: the first time). */
export async function cloudWrite(f, text, made) {
  const cut = 'htm' + Math.random().toString(36).slice(2) + Date.now().toString(36), meta = f ? { appProperties: { made } } : { name: NAME, parents: ['appDataFolder'], appProperties: { made } };
  const body = `--${cut}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${cut}\r\nContent-Type: text/plain\r\n\r\n${text}\r\n--${cut}--`;
  const r = JSON.parse(await call(`upload/drive/v3/files${f ? '/' + encodeURIComponent(f.id) : ''}?uploadType=multipart&fields=id`, { method: f ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + cut }, body }));
  if (!r.id) throw new Error('google no id'); setCloudNote(made);
}
