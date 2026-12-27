// scripts/broadcast.js: starts Diamond Radio SF and makes a temporary public link.
const fs = require('fs');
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

(async () => {
  const s = loadSettings();
  if (needsInstall('')) run('npm', ['install'], 'Installing the server');
  if (needsInstall('frontend')) run('npm', ['--prefix', 'frontend', 'install'], 'Installing the website');
  run('npm', ['--prefix', 'frontend', 'run', 'build'], 'Building the website');

  let guestCode = newGuestCode();
  const server = await startServer(s.port, guestCode);
  // Keep the Mac awake while broadcasting
  if (process.platform === 'darwin') children.push(spawn('caffeinate', ['-i', '-w', String(process.pid)]));

  const link = (await findCloudflared()) ? await startTunnel(s.port) : null;

  console.log(`
============================================================
  DIAMOND RADIO SF IS READY

  On this Mac:       http://localhost:${s.port}
  Link for friends (copy the whole line):
${link || '  not available (cloudflared is missing or did not connect)'}

  Link for a guest DJ (private, only send it to your guest):
${link || `http://localhost:${s.port}`}/dj#${guestCode}

  To cut a guest off: press Play in butt, or type kick here and
  press Return. Kick also makes a new guest link.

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
${link ? '' : '\n  To get the link, install cloudflared, then start this again:\n  https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/\n'}`);

  readline.createInterface({ input: process.stdin }).on('line', (line) => {
    if (line.trim().toLowerCase() !== 'kick') return;
    guestCode = newGuestCode();
    server.send({ kick: true, guestCode });
    console.log(`\nThe old guest link no longer works. New guest DJ link:\n${link || `http://localhost:${s.port}`}/dj#${guestCode}\n`);
  });
})();
