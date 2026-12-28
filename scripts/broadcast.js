// scripts/broadcast.js: starts Diamond Radio SF and puts it on its web address.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline/promises');
const { spawn, spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const envPath = path.join(root, 'backend/.env');
const children = [];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) c.kill();
  process.exit(code);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
process.on('SIGHUP', () => stop());

function fail(message) {
  console.error(`\n${message}\n`);
  stop(1);
}

function run(cmd, args, what) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) fail(`${what} failed. The message above says why.`);
}

// True the first time, and whenever the list of packages has changed since
function needsInstall(dir) {
  const wanted = path.join(root, dir, 'package-lock.json');
  const installed = path.join(root, dir, 'node_modules/.package-lock.json');
  return !fs.existsSync(installed) || fs.statSync(wanted).mtimeMs > fs.statSync(installed).mtimeMs + 1000;
}

// The guest DJ code. A new one every start, so old guest links stop working.
function newGuestCode() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789'; // none that look alike
  const pick = () => Array.from({ length: 5 }, () => letters[crypto.randomInt(letters.length)]).join('');
  return `${pick()}-${pick()}`;
}

const has = (cmd) => spawnSync('which', [cmd]).status === 0;

// Reads backend/.env, adding random passwords the first time
function loadSettings() {
  let text = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const get = (key) => text.match(new RegExp(`^${key}=(.+)$`, 'm'))?.[1].trim();
  for (const key of ['SOURCE_PASSWORD', 'ADMIN_PASSWORD']) {
    if (!get(key)) {
      if (text && !text.endsWith('\n')) text += '\n';
      text += `${key}=${crypto.randomBytes(9).toString('hex')}\n`;
      fs.writeFileSync(envPath, text, { mode: 0o600 });
    }
  }
  return {
    port: get('PORT') || '4000',
    sourcePort: get('SOURCE_PORT') || '8000',
    password: get('SOURCE_PASSWORD'),
    address: get('PUBLIC_ADDRESS') || 'diamondradiosf.stream',
  };
}

async function startServer(port, guestCode) {
  const server = spawn(process.execPath, ['backend/server.js'], {
    cwd: root,
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    env: { ...process.env, GUEST_CODE: guestCode },
  });
  children.push(server);
  let exited = false;
  server.on('exit', () => {
    exited = true;
    if (!stopping) fail('The radio server stopped. Is Diamond Radio SF already running in another window?');
  });
  for (let i = 0; i < 60 && !exited; i++) {
    await new Promise((r) => setTimeout(r, 500));
    try {
      if ((await fetch(`http://127.0.0.1:${port}/api/health`)).ok) return server;
    } catch { /* still starting */ }
  }
  fail('The radio server did not start.');
}

async function findCloudflared() {
  if (has('cloudflared')) return true;
  if (!has('brew')) return false;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question('\nTo make a link for friends, this needs "cloudflared", a free tool from Cloudflare.\nInstall it now with Homebrew? (y/n) ');
  rl.close();
  if (!/^y/i.test(answer.trim())) return false;
  spawnSync('brew', ['install', 'cloudflared'], { stdio: 'inherit' });
  return has('cloudflared');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// True once the internet knows the link, false if it still doesn't after this many seconds.
// Asks a public address book, not this Mac's own: opening a link too early makes the Mac
// remember a "no such site" for a while.
async function linkWorks(link, seconds) {
  const ask = `https://cloudflare-dns.com/dns-query?type=A&name=${new URL(link).hostname}`;
  const until = Date.now() + seconds * 1000;
  let answered = false;
  while (Date.now() < until && !stopping) {
    try {
      const r = await fetch(ask, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(5000) });
      if (r.ok) {
        if ((await r.json()).Answer?.length) return true;
        answered = true;
      }
    } catch { /* ask again */ }
    await wait(3000);
  }
  return !answered; // no address book to ask, so trust the link
}

function startTunnel(port) {
  return new Promise((resolve) => {
    const t = spawn('cloudflared', ['tunnel', '--url', `http://127.0.0.1:${port}`]);
    children.push(t);
    let log = '';
    const timer = setTimeout(() => resolve(null), 45000);
    const read = (d) => {
      log = (log + d).slice(-20000);
      const url = log.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/)?.[0];
      if (url) { clearTimeout(timer); resolve(url); }
    };
    t.stdout.on('data', read);
    t.stderr.on('data', read);
    t.on('error', () => { clearTimeout(timer); resolve(null); });
    t.on('exit', () => {
      clearTimeout(timer);
      resolve(null);
      if (!stopping) console.log('\nThe friends link has closed. Restart Diamond Radio SF to get a new one.');
    });
  });
}

const TUNNEL = 'diamondradio';

// The station's own address. Works on a Mac that has run "cloudflared tunnel login" once.
// Gives null if it can't connect, and then the station uses a temporary link instead.
function startOwnAddress(port, address) {
  if (!fs.existsSync(path.join(os.homedir(), '.cloudflared/cert.pem'))) return null;
  const setup = (...args) => {
    const r = spawnSync('cloudflared', ['tunnel', ...args], { encoding: 'utf8', timeout: 30000 });
    return { ok: r.status === 0, said: `${r.stdout || ''}${r.stderr || ''}`.trim() };
  };
  const made = setup('create', TUNNEL); // only makes it the first time
  const pointed = made.ok || /already exists/i.test(made.said) ? setup('route', 'dns', TUNNEL, address) : made;
  if (!pointed.ok) {
    console.log(`\nCould not set up ${address}:\n${pointed.said}\n`);
    return null;
  }
  return new Promise((resolve) => {
    const t = spawn('cloudflared', ['tunnel', 'run', '--url', `http://127.0.0.1:${port}`, TUNNEL]);
    children.push(t);
    let log = '';
    let connected = false;
    const giveUp = () => {
      if (connected || stopping) return;
      clearTimeout(timer);
      t.kill();
      console.log(`\nCould not connect ${address}:\n${log.trim().split('\n').slice(-3).join('\n')}\n`);
      resolve(null);
    };
    const timer = setTimeout(giveUp, 45000);
    const read = (d) => {
      log = (log + d).slice(-20000);
      if (connected || !/Registered tunnel connection/i.test(log)) return;
      connected = true;
      clearTimeout(timer);
      resolve(`https://${address}`);
    };
    t.stdout.on('data', read);
    t.stderr.on('data', read);
    t.on('error', giveUp);
    t.on('exit', () => {
      if (!connected) giveUp();
      else if (!stopping) console.log(`\n${address} has disconnected. Restart Diamond Radio SF to bring it back.`);
    });
  });
}

// New links sometimes take 5 to 25 minutes to appear on the internet
async function announceWhenReady(link, guestLink) {
  if (await linkWorks(link, 40 * 60)) {
    console.log(`
============================================================
  YOUR LINK IS READY. Send this to friends:
${link}

  Guest DJ link (private):
${guestLink()}
============================================================
`);
    if (process.platform === 'darwin') {
      spawn('osascript', ['-e', 'display notification "Your friends link is ready. It is in the Terminal window." with title "diamond radio sf" sound name "Glass"']);
    }
  } else if (!stopping) {
    console.log('\nThe friends link never came up. Press Control-C and start again to get another.\n');
  }
}

(async () => {
  const s = loadSettings();
  if (needsInstall('')) run('npm', ['install'], 'Installing the server');
  if (needsInstall('frontend')) run('npm', ['--prefix', 'frontend', 'install'], 'Installing the website');
  run('npm', ['--prefix', 'frontend', 'run', 'build'], 'Building the website');

  let guestCode = newGuestCode();
  const server = await startServer(s.port, guestCode);
  // Keep the Mac awake while broadcasting
  if (process.platform === 'darwin') children.push(spawn('caffeinate', ['-i', '-w', String(process.pid)]));

  const hasTool = await findCloudflared();
  if (hasTool) console.log('\nMaking your friends link...');
  const link = hasTool ? await startOwnAddress(s.port, s.address) || await startTunnel(s.port) : null;
  const ready = Boolean(link) && await linkWorks(link, 20);
  const guestLink = () => `${link || `http://localhost:${s.port}`}/dj#${guestCode}`;
  const later = '  not ready yet. You can go on air now. It will show up here, with a\n  sound, when it works. That can take 5 to 25 minutes.';

  console.log(`
============================================================
  DIAMOND RADIO SF IS READY

  On this Mac:       http://localhost:${s.port}
  Link for friends (copy the whole line):
${ready ? link : link ? later : '  not available (cloudflared is missing or did not connect)'}

  Link for a guest DJ (private, only send it to your guest):
${ready || !link ? guestLink() : '  shows up together with the friends link'}

  To cut a guest off: press Play in butt, or type kick here and
  press Return. Kick also makes a new guest link.

  To see your links again: type links here and press Return.

  butt settings (Settings > Main > Server > Add):
    Type:        Icecast
    Address:     127.0.0.1
    Port:        ${s.sourcePort}
    Password:    ${s.password}
    Mountpoint:  live
    User:        source
  In Settings > Audio, choose your interface, and MP3 at 128k
  for streaming. Then press Play in butt to go on air.

  The Admin page password is ADMIN_PASSWORD in backend/.env
  Keep this window open. Press Control-C to stop.
============================================================
${link || hasTool ? '' : '\n  To get the link, install cloudflared, then start this again:\n  https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/\n'}`);

  if (link && !ready) announceWhenReady(link, guestLink);

  readline.createInterface({ input: process.stdin }).on('line', (line) => {
    const typed = line.trim().toLowerCase();
    if (typed === 'links' || typed === 'link') {
      console.log(`\n  Link for friends:\n${link || `http://localhost:${s.port}`}\n\n  Link for a guest DJ (private):\n${guestLink()}\n`);
    }
    if (typed !== 'kick') return;
    guestCode = newGuestCode();
    server.send({ kick: true, guestCode });
    console.log(`\nThe old guest link no longer works. New guest DJ link:\n${guestLink()}\n`);
  });
})();
