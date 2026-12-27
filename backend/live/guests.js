// backend/live/guests.js
// Lets one guest DJ at a time broadcast from the /dj page, over a WebSocket.
//   page -> station: {code, dj, title}, then MP3 pieces, and {title} to change the title
//   station -> page: {live: true}, {listeners}, {error} or {ended}
const crypto = require('crypto');
const express = require('express');
const { WebSocketServer } = require('ws');
const live = require('./liveServer');
const requireAdmin = require('../middleware/requireAdmin');

const MAX_WRONG_CODES = 10; // a minute, from everyone together
let code = process.env.GUEST_CODE || '';
let wrongCodes = 0;
setInterval(() => { wrongCodes = 0; }, 60000).unref();

function newCode() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789'; // none that look alike
  const pick = () => Array.from({ length: 5 }, () => letters[crypto.randomInt(letters.length)]).join('');
  return `${pick()}-${pick()}`;
}

const clean = (text) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, 60) : '');

function handleGuest(ws) {
  let show = null;
  const send = (message) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message)); };
  const refuse = (error) => { send({ error }); ws.close(); };

  // Hang up on anyone who goes quiet
  let quiet;
  const heard = () => { clearTimeout(quiet); quiet = setTimeout(() => ws.terminate(), 15000); };
  heard();

  const listeners = setInterval(() => { if (show) send({ listeners: live.status().listeners }); }, 3000);

  ws.on('error', () => {});
  ws.on('close', () => {
    clearTimeout(quiet);
    clearInterval(listeners);
    show?.stop();
  });

  ws.on('message', (data, isBinary) => {
    heard();
    if (isBinary) return show?.write(data);

    let message;
    try { message = JSON.parse(data.toString()); } catch { return; }
    if (!message || typeof message !== 'object') return;
    if (show) return show.setTitle(clean(message.title));

    if (wrongCodes >= MAX_WRONG_CODES) return refuse('Too many wrong codes. Wait a minute, then try again.');
    if (!code || !live.sameSecret(clean(message.code).toLowerCase(), code)) {
      wrongCodes++;
      return refuse('That guest link has expired. Ask Joe for a new one.');
    }
    const dj = clean(message.dj).replace(/^dj\s+/i, '');
    if (!dj) return refuse('Add your DJ name first.');
    show = live.startGuest({
      dj,
      title: clean(message.title),
      onEnd: (reason) => { show = null; send({ ended: reason }); ws.close(); },
    });
    if (!show) return refuse(`${live.status().dj} is on air right now.`);
    send({ live: true });
  });
}

function attach(server) {
  const wss = new WebSocketServer({ server, path: '/api/guest', maxPayload: 256 * 1024 });
  wss.on('connection', handleGuest);
  wss.on('error', () => {}); // the web server reports its own errors

  // "kick" typed in the Terminal window
  process.on('message', (message) => {
    if (!message?.kick) return;
    code = message.guestCode;
    if (!live.kickGuest('Joe has ended your set.')) console.log('[live] No guest is on air.');
  });
}

// The guest controls on the Admin page. A code of null means no guest can go live.
const router = express.Router();
router.use(requireAdmin);
const answer = (res) => res.set('Cache-Control', 'no-store').json({ code: code || null, ...live.status() });
router.get('/', (_req, res) => answer(res));
router.post('/link', (_req, res) => { // a new link; the old one stops working
  code = newCode();
  live.kickGuest('Joe has ended your set.');
  answer(res);
});
router.delete('/link', (_req, res) => {
  code = '';
  live.kickGuest('Joe has ended your set.');
  answer(res);
});

module.exports = { attach, router };
