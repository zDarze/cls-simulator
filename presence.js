// Discord Rich Presence por IPC local (el mismo protocolo que usa la librería oficial), sin dependencias.
// Si Discord no está abierto, reintenta en silencio cada 20 s; nunca lanza errores hacia el juego.
const net = require('net');
const path = require('path');

const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2, PING: 3, PONG: 4 };
const RETRY_MS = 20000;
const MIN_GAP_MS = 4000; // Discord acepta ~5 SET_ACTIVITY cada 20 s

function pipePath(i) {
  if (process.platform === 'win32') return `\\\\?\\pipe\\discord-ipc-${i}`;
  const { XDG_RUNTIME_DIR, TMPDIR, TMP, TEMP } = process.env;
  return path.join(XDG_RUNTIME_DIR || TMPDIR || TMP || TEMP || '/tmp', `discord-ipc-${i}`);
}

function encode(op, data) {
  const body = Buffer.from(JSON.stringify(data));
  const head = Buffer.alloc(8);
  head.writeInt32LE(op, 0); head.writeInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

// Discord rechaza textos de menos de 2 o más de 128 caracteres
const txt = s => { s = String(s || '').trim(); return s.length < 2 ? undefined : s.length > 128 ? s.slice(0, 127) + '…' : s; };

function createPresence({ clientId, largeImage, largeText, startedAt = Date.now() }) {
  let sock = null, ready = false, closed = false, retry = null, timer = null, lastSent = 0;
  let want = null, sent = null; // actividad pedida por el juego y la última que Discord confirmó recibir

  function connect(i = 0) {
    if (closed || !clientId) return;
    if (i > 9) { retry = setTimeout(connect, RETRY_MS); return; }
    const s = net.createConnection(pipePath(i));
    let buf = Buffer.alloc(0);
    s.once('error', () => { s.destroy(); if (!ready && sock !== s) connect(i + 1); });
    s.once('connect', () => {
      sock = s;
      s.on('error', () => {});
      s.on('close', () => { if (sock !== s) return; sock = null; ready = false; sent = null; if (!closed) retry = setTimeout(connect, RETRY_MS); });
      s.on('data', chunk => {
        buf = Buffer.concat([buf, chunk]);
        while (buf.length >= 8) {
          const op = buf.readInt32LE(0), len = buf.readInt32LE(4);
          if (buf.length < 8 + len) break;
          let msg = {}; try { msg = JSON.parse(buf.slice(8, 8 + len)); } catch {}
          buf = buf.slice(8 + len);
          if (op === OP.PING) s.write(encode(OP.PONG, msg));
          else if (op === OP.CLOSE) s.destroy(); // p. ej. Application ID inválido
          else if (msg.evt === 'READY') { ready = true; flush(); }
        }
      });
      s.write(encode(OP.HANDSHAKE, { v: 1, client_id: clientId }));
    });
  }

  function activity(a) {
    const act = { type: 0, details: txt(a.details), state: txt(a.state), timestamps: { start: a.start || startedAt }, assets: {}, instance: false };
    if (largeImage) act.assets.large_image = largeImage;
    if (txt(largeText)) act.assets.large_text = txt(largeText);
    if (a.smallImage) { act.assets.small_image = a.smallImage; if (txt(a.smallText)) act.assets.small_text = txt(a.smallText); }
    return act;
  }

  // envía solo lo último que pidió el juego, respetando el límite de Discord
  function flush() {
    clearTimeout(timer); timer = null;
    if (!ready || !sock || !want) return;
    const key = JSON.stringify(want);
    if (key === sent) return;
    const wait = lastSent + MIN_GAP_MS - Date.now();
    if (wait > 0) { timer = setTimeout(flush, wait); return; }
    lastSent = Date.now(); sent = key;
    sock.write(encode(OP.FRAME, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: activity(want) }, nonce: String(lastSent) }));
  }

  return {
    start() { connect(); },
    set(a) { want = a && typeof a === 'object' ? a : null; flush(); },
    // al cerrar el juego: borra la actividad y suelta la conexión (Discord también la borra al morir el proceso)
    stop() {
      closed = true; clearTimeout(retry); clearTimeout(timer);
      if (!sock) return;
      try { if (ready) sock.write(encode(OP.FRAME, { cmd: 'SET_ACTIVITY', args: { pid: process.pid }, nonce: 'bye' })); sock.end(); } catch {}
      sock = null;
    },
  };
}

module.exports = { createPresence, encode, pipePath };
