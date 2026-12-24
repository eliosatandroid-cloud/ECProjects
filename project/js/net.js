// Connections between devices for co-op. No game server: devices talk to each other directly (WebRTC data channels).
//  - Room codes: a free public matchmaking service (PeerJS) only introduces the devices; the game then runs device to device.
//  - Direct connect: the two devices swap a code (or QR code) by hand. Works on the same Wi-Fi without internet.
// Both give a Link: send(obj), close(), onmessage(obj), onclose(reason).
import { $t } from './lang.js';

export const NET_VERSION = 'td-coop-2';
const PREFIX = 'ecgtd-'; // room ids on the matchmaking service
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O (they look like 1 and 0)

/* ------------------------------------------------------------ helpers */

const loaded = {};
function loadScript(src) {
  if (!loaded[src]) loaded[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(($t('could not load') + ' ') + src)); document.head.appendChild(s); });
  return loaded[src];
}
export async function ensurePeer() { if (!window.Peer) await loadScript('vendor/peerjs.min.js'); if (!window.Peer) throw new Error($t('PeerJS is missing')); return window.Peer; }
export async function ensureQR() { if (!window.qrcode) await loadScript('vendor/qrcode.js'); return window.qrcode; }

/** The matchmaking server: the free PeerJS cloud, or ?peer=host:port for a local test server. */
function peerOptions() {
  const m = /[?&]peer=([^&]+)/.exec(location.search);
  const base = { debug: 0 }; // PeerJS's own defaults: STUN plus its relay (TURN) servers for strict home routers
  if (!m) return base;
  const [host, port] = decodeURIComponent(m[1]).split(':');
  return { ...base, host, port: Number(port) || 9000, path: '/', secure: false, config: { iceServers: [] } };
}

const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);

/**
 * One connection, two lanes (v26). send(): nothing gets lost and the order is kept (orders, builds, what happened).
 * sendFast(): movement; a lost or late message is forgotten, so it never holds up what comes after it.
 */
class Link {
  constructor(sendFn, closeFn, channel, pc) {
    this._send = sendFn; this._close = closeFn; this._dc = channel; this.onmessage = () => {}; this.onfast = () => {}; this.onclose = () => {}; this.open = true; this.fast = null;
    if (pc) try { // both sides open lane 100 themselves: no extra handshake
      const f = pc.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
      f.binaryType = 'arraybuffer'; f.onmessage = (ev) => this.receive(ev.data); this.fast = f;
    } catch (e) { console.warn('[net] one lane only:', e.message); }
  }
  send(obj) { if (!this.open) return; try { this._send(JSON.stringify(obj)); } catch (e) { /* channel closing */ } }
  /** Bytes still waiting to leave on the sure lane. */
  get backlog() { const d = this._dc && this._dc(); return (d && d.bufferedAmount) || 0; }
  /** data: text or bytes. Skipped (false) when the connection cannot keep up: a newer one follows anyway. */
  sendFast(data) {
    if (!this.open) return false;
    const f = this.fast;
    try {
      if (f && f.readyState === 'open') { if (f.bufferedAmount > 24000) return false; f.send(data); return true; }
      if (this.backlog > 16000) return false; // no fast lane: use the sure one while it is free
      this._send(data); return true;
    } catch (e) { return false; }
  }
  receive(raw) {
    try {
      if (typeof raw !== 'string') { if (raw instanceof ArrayBuffer) this.onfast(raw); else if (ArrayBuffer.isView(raw)) this.onfast(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)); return; }
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      this.onmessage(m);
    } catch (e) { console.error('[net]', e); }
  }
  closed(reason) { if (!this.open) return; this.open = false; try { this.onclose(reason || 'closed'); } catch (e) { console.error(e); } }
  close() { if (!this.open) return; this.open = false; try { this._close(); } catch (e) { /* ignore */ } }
}

function linkFromPeerConn(conn, peerToDestroy) {
  const link = new Link((s) => conn.send(s), () => { conn.close(); if (peerToDestroy) setTimeout(() => peerToDestroy.destroy(), 200); }, () => conn.dataChannel, conn.peerConnection);
  conn.on('data', (d) => link.receive(d));
  conn.on('close', () => { link.closed('closed'); if (peerToDestroy) peerToDestroy.destroy(); });
  conn.on('error', (e) => link.closed(e && e.message));
  return link;
}

function linkFromChannel(dc, pc) {
  dc.binaryType = 'arraybuffer';
  const link = new Link((s) => dc.send(s), () => { dc.close(); pc.close(); }, () => dc, pc);
  dc.onmessage = (ev) => link.receive(ev.data);
  dc.onclose = () => link.closed('closed');
  pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) { if (pc.connectionState === 'disconnected') setTimeout(() => { if (pc.connectionState !== 'connected') link.closed('lost'); }, 4000); else link.closed(pc.connectionState); } };
  return link;
}

/* ------------------------------------------------------------ room codes */

export function randomCode() { let s = ''; for (let i = 0; i < 4; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return s; }
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

/** Hosting: listen under a room code. onLink(link) for every device that connects. */
export class RoomHost {
  constructor(onLink, onStatus) { this.onLink = onLink; this.onStatus = onStatus || (() => {}); this.peer = null; this.code = ''; this.closed = false; }

  async open() {
    const Peer = await ensurePeer();
    for (let tries = 0; tries < 5; tries++) {
      const code = randomCode();
      const peer = new Peer(PREFIX + code, peerOptions());
      const ok = await new Promise((res) => {
        peer.on('open', () => res(true));
        peer.on('error', (e) => { if (e.type === 'unavailable-id') res(false); else if (!this.code) res(e); else this.onStatus('error', e.type || e.message); });
        setTimeout(() => res(new Error($t('The matchmaking service did not answer. Check the internet connection, or use Direct connect.'))), 12000);
      });
      if (ok === true) {
        this.peer = peer; this.code = code;
        peer.on('connection', (conn) => {
          const open = () => this.onLink(linkFromPeerConn(conn));
          if (conn.open) open(); else conn.on('open', open);
        });
        peer.on('disconnected', () => { if (!this.closed) { this.onStatus('reconnecting'); try { peer.reconnect(); } catch (e) { /* ignore */ } } });
        return code;
      }
      peer.destroy();
      if (ok !== false) throw new Error(ok && ok.message && /did not answer/.test(ok.message) ? ok.message : $t('Could not reach the matchmaking service (') + ((ok && (ok.type || ok.message)) || 'error') + $t('). Check the internet connection, or use Direct connect.'));
    }
    throw new Error($t('Could not get a room code. Try again.'));
  }

  close() { this.closed = true; if (this.peer) this.peer.destroy(); this.peer = null; }
}

/** Joining by room code: resolves to a Link once connected. */
export async function joinRoom(code) {
  const Peer = await ensurePeer();
  const peer = new Peer(peerOptions());
  await withTimeout(new Promise((res, rej) => { peer.on('open', res); peer.on('error', (e) => rej(new Error(e.type === 'network' || e.type === 'server-error' ? $t('The matchmaking service did not answer. Check the internet connection, or use Direct connect.') : e.message || e.type))); }), 12000, $t('The matchmaking service did not answer. Check the internet connection, or use Direct connect.'));
  const conn = peer.connect(PREFIX + cleanCode(code), { reliable: true, serialization: 'raw' });
  try {
    await withTimeout(new Promise((res, rej) => {
      conn.on('open', res);
      peer.on('error', (e) => rej(new Error(e.type === 'peer-unavailable' ? $t('No game with the code {0}. Check the code with the host.', cleanCode(code)) : e.message || e.type)));
    }), 15000, $t('Could not reach the host. Check the code, or use Direct connect.'));
  } catch (e) { peer.destroy(); throw e; }
  return linkFromPeerConn(conn, peer);
}

/* ------------------------------------------------------------ direct connect (codes swapped by hand) */

async function packSdp(type, sdp) {
  const json = JSON.stringify({ t: type, s: sdp.replace(/\r\n/g, '\n') });
  let bytes = new TextEncoder().encode(json);
  if ('CompressionStream' in window) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return 'TD1' + ('CompressionStream' in window ? 'z' : 'p') + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function unpackSdp(code) {
  code = String(code || '').trim().replace(/^.*#td-invite=/, '').replace(/\s+/g, '');
  if (!code.startsWith('TD1')) throw new Error($t('That is not a Heroes, Towers, Monsters connection code.'));
  const zipped = code[3] === 'z';
  const b64 = code.slice(4).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  let bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  if (zipped) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const o = JSON.parse(new TextDecoder().decode(bytes));
  return { type: o.t, sdp: o.s.replace(/\n/g, '\r\n') };
}

function iceConfig() { return { iceServers: navigator.onLine ? [{ urls: 'stun:stun.l.google.com:19302' }] : [] }; }

function gathered(pc) {
  return new Promise((res) => {
    if (pc.iceGatheringState === 'complete') { res(); return; }
    const done = () => { if (pc.iceGatheringState === 'complete') res(); };
    pc.addEventListener('icegatheringstatechange', done);
    setTimeout(res, 3000); // offline the STUN look-up never answers: go with what there is
  });
}

/** Host side of a direct connection: makes an invite code; accept(replyCode) finishes it and resolves to a Link. */
export async function directInvite() {
  const pc = new RTCPeerConnection(iceConfig());
  const dc = pc.createDataChannel('td', { ordered: true });
  await pc.setLocalDescription(await pc.createOffer());
  await gathered(pc);
  const code = await packSdp('o', pc.localDescription.sdp);
  const opened = new Promise((res, rej) => { dc.onopen = () => res(linkFromChannel(dc, pc)); setTimeout(() => rej(new Error($t('No answer from the other device. Make a new invite and try again.'))), 120000); });
  return {
    code,
    async accept(reply) {
      const r = await unpackSdp(reply);
      if (r.type !== 'a') throw new Error($t('That is an invite code, not a reply code. Paste the code the joining player shows.'));
      await pc.setRemoteDescription({ type: 'answer', sdp: r.sdp });
      return withTimeout(opened, 20000, $t('Could not connect. Are both devices on the same network?'));
    },
    cancel() { pc.close(); },
  };
}

/** Joining side: takes the host's invite code, makes a reply code; `link` resolves once the host has entered it. */
export async function directReply(invite) {
  const o = await unpackSdp(invite);
  if (o.type !== 'o') throw new Error($t('That is a reply code. Paste the invite code from the host.'));
  const pc = new RTCPeerConnection(iceConfig());
  const link = new Promise((res, rej) => {
    pc.ondatachannel = (ev) => { const dc = ev.channel; const go = () => res(linkFromChannel(dc, pc)); if (dc.readyState === 'open') go(); else dc.onopen = go; };
    setTimeout(() => rej(new Error($t('The host did not connect. Ask them to enter your reply code, or start again.'))), 180000);
  });
  await pc.setRemoteDescription({ type: 'offer', sdp: o.sdp });
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  return { code: await packSdp('a', pc.localDescription.sdp), link, cancel() { pc.close(); } };
}

/** A QR code as an <svg> string (or '' if the QR library is not there). */
export async function qrSvg(text) {
  try {
    const qr = await ensureQR();
    const q = qr(0, 'L'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 3, margin: 2, scalable: true });
  } catch (e) { return ''; }
}

/** Scan a QR code with the camera (where the browser can: Chrome on Android, Edge, ...). Resolves to the text. */
export async function scanQR(video) {
  if (!('BarcodeDetector' in window)) throw new Error($t('This browser cannot scan QR codes: paste the code instead.'));
  const det = new window.BarcodeDetector({ formats: ['qr_code'] });
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  video.srcObject = stream; await video.play();
  try {
    for (let i = 0; i < 600; i++) {
      const found = await det.detect(video).catch(() => []);
      if (found.length) return found[0].rawValue;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error($t('No QR code found.'));
  } finally { stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; }
}
