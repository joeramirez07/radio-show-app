// backend/live/liveServer.js
// A tiny Icecast-compatible receiver. butt connects here and sends audio;
// whatever arrives is passed straight on to everyone listening on the website.
const fs = require('fs');
const net = require('net');
const tls = require('tls');
const crypto = require('crypto');

const MAX_HEADER = 16 * 1024;
// Recent audio (20 s at 128k) sent first. The Cloudflare link delivers in lumps of
// 128 KB, about 8 s apart, so listeners need a head start bigger than one lump.
const BURST_BYTES = 320 * 1024;
const MAX_LISTENER_LAG = 1024 * 1024; // drop listeners whose connection can't keep up
const DJ = 'Joe Ramirez';             // who's spinning, unless a guest is on air
const TYPES = ['audio/mpeg', 'audio/aac', 'audio/aacp'];

const listeners = new Set();
let source = null; // who's on air: { guest, dj, type, title, startedAt, end(reason) }
let burst = [];
let burstSize = 0;

function sameSecret(a, b) {
  const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
}

function status() {
  return {
    live: Boolean(source),
    guest: Boolean(source?.guest),
    dj: source?.dj || DJ,
    title: source?.title || null,
    startedAt: source?.startedAt || null,
    listeners: listeners.size,
  };
}

function broadcast(chunk) {
  burst.push(chunk);
  burstSize += chunk.length;
  while (burstSize - burst[0].length >= BURST_BYTES) burstSize -= burst.shift().length;
  for (const res of listeners) {
    if (res.writableLength > MAX_LISTENER_LAG) {
      listeners.delete(res);
      res.destroy();
    } else {
      res.write(chunk);
    }
  }
}

function endBroadcast(who) {
  if (!who || source !== who) return;
  source = null;
  burst = [];
  burstSize = 0;
  for (const res of listeners) res.end();
  listeners.clear();
  console.log('[live] Off air');
}

// Puts a guest on air. Returns null if someone else already is.
function startGuest({ dj, title, onEnd }) {
  if (source) return null;
  const mine = { guest: true, dj, title: title || null, type: 'audio/mpeg', startedAt: new Date().toISOString(), end: onEnd };
  source = mine;
  console.log(`[live] ON AIR: guest DJ ${dj}`);
  return {
    write: (chunk) => { if (source === mine) broadcast(chunk); },
    setTitle: (t) => { mine.title = t || null; },
    stop: () => endBroadcast(mine),
  };
}

function kickGuest(reason) {
  const guest = source;
  if (!guest?.guest) return false;
  endBroadcast(guest);
  guest.end(reason);
  return true;
}

// Express handler: GET /api/stream/live
function listen(req, res) {
  if (!source) return res.status(503).json({ error: 'Off air' });
  res.status(200).set({
    'Content-Type': source.type,
    'Cache-Control': 'no-store, no-transform',
    'Accept-Ranges': 'none',
  });
  if (req.method === 'HEAD') return res.end();
  res.flushHeaders();
  for (const chunk of burst) res.write(chunk);
  listeners.add(res);
  res.on('close', () => listeners.delete(res));
}

// Unwraps "Transfer-Encoding: chunked", in case an encoder uses it
function dechunker(onData) {
  let buf = Buffer.alloc(0);
  let need = 0;
  return (data) => {
    buf = Buffer.concat([buf, data]);
    for (;;) {
      if (need > 0) {
        if (!buf.length) return;
        const part = buf.subarray(0, need);
        onData(part);
        need -= part.length;
        buf = buf.subarray(part.length);
      } else {
        const i = buf.indexOf('\r\n');
        if (i === -1) return;
        const line = buf.toString('latin1', 0, i).trim();
        buf = buf.subarray(i + 2);
        if (line) need = parseInt(line, 16) || 0; // blank line = end of previous chunk
      }
    }
  };
}

function handleConnection(socket, password) {
  let head = Buffer.alloc(0);
  const reply = (line, body = '', type = 'text/xml') =>
    socket.end(`HTTP/1.0 ${line}\r\nContent-Type: ${type}\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);

  let mine = null;
  socket.on('error', () => {});
  socket.on('close', () => endBroadcast(mine));
  socket.setTimeout(15000, () => socket.destroy());

  const onHead = (data) => {
    head = Buffer.concat([head, data]);
    const end = head.indexOf('\r\n\r\n');
    if (end === -1) {
      if (head.length > MAX_HEADER) socket.destroy();
      return;
    }
    socket.off('data', onHead);

    const [first, ...lines] = head.toString('latin1', 0, end).split('\r\n');
    const rest = head.subarray(end + 4);
    const [method, target = '/'] = first.split(' ');
    const headers = {};
    for (const l of lines) {
      const i = l.indexOf(':');
      if (i > 0) headers[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim();
    }

    // butt polls this to show how many people are listening
    if (method === 'GET' && target === '/status-json.xsl') {
      const stats = { icestats: { source: { listeners: listeners.size, listenurl: 'http://127.0.0.1/live' } } };
      return reply('200 OK', JSON.stringify(stats), 'application/json');
    }
    if (method === 'GET' && !target.startsWith('/admin/metadata')) return reply('404 Not Found');

    const given = Buffer.from((headers.authorization || '').replace(/^Basic\s+/i, ''), 'base64').toString();
    if (!sameSecret(given.slice(given.indexOf(':') + 1), password)) {
      console.log('[live] Refused a broadcaster: wrong password');
      return reply('401 Unauthorized');
    }

    // butt sends song titles here
    if (method === 'GET') {
      const song = new URL(target, 'http://localhost').searchParams.get('song');
      if (source && song !== null) source.title = song.trim().slice(0, 200) || null;
      return reply('200 OK', '<?xml version="1.0"?><iceresponse><message>Metadata update successful</message><return>1</return></iceresponse>');
    }

    if (method !== 'SOURCE' && method !== 'PUT') return reply('405 Method Not Allowed');
    if (source && !source.guest) return reply('403 Mountpoint in use');
    const type = (headers['content-type'] || 'audio/mpeg').split(';')[0].toLowerCase();
    if (!TYPES.includes(type)) {
      console.log(`[live] Refused "${type}". In butt, set Settings > Audio > Streaming codec to MP3.`);
      return reply('415 Unsupported Media Type');
    }

    if (source) kickGuest(`${DJ} has taken over the station.`); // butt always wins
    mine = { guest: false, dj: DJ, type, title: null, startedAt: new Date().toISOString() };
    source = mine;
    console.log('[live] ON AIR');
    if (/100-continue/i.test(headers.expect || '')) socket.write('HTTP/1.1 100 Continue\r\n\r\n');
    else socket.write('HTTP/1.0 200 OK\r\n\r\n');

    const onAudio = /chunked/i.test(headers['transfer-encoding'] || '') ? dechunker(broadcast) : broadcast;
    if (rest.length) onAudio(rest);
    socket.on('data', onAudio);
  };
  socket.on('data', onHead);
}

// The certificate that encrypts butt's connection, picked up again when it's renewed
function openSecure({ cert, key }, onConnection) {
  const read = () => ({ cert: fs.readFileSync(cert), key: fs.readFileSync(key) });
  const server = tls.createServer(read(), onConnection);
  server.on('tlsClientError', () => {}); // scanners and dropped connections
  let seen = fs.statSync(cert).mtimeMs;
  setInterval(() => {
    try {
      const now = fs.statSync(cert).mtimeMs;
      if (now === seen) return;
      server.setSecureContext(read());
      seen = now;
      console.log('[live] Using the renewed certificate');
    } catch (e) {
      console.warn(`[live] Couldn't read the renewed certificate: ${e.message}`);
    }
  }, 60 * 60 * 1000).unref();
  return server;
}

// On a Mac, only programs on that Mac can broadcast. On a server, butt connects
// over the internet, which is only allowed with a certificate.
function start({ port, password, certificate }) {
  if (!password) {
    console.warn('[live] SOURCE_PASSWORD is not set, so butt cannot connect.');
    return null;
  }
  const onConnection = (s) => handleConnection(s, password);
  const server = certificate ? openSecure(certificate, onConnection) : net.createServer(onConnection);
  server.on('error', (e) => {
    console.error(`[live] Can't open port ${port}: ${e.message}`);
    process.exit(1);
  });
  server.listen(port, certificate ? undefined : '127.0.0.1', () => console.log(`[live] Waiting for butt on port ${port}`));
  return server;
}

module.exports = { start, listen, status, sameSecret, startGuest, kickGuest };
