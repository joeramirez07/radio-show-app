# Diamond Radio SF

A live internet radio station from San Francisco, California, hosted by DJ Joe Ramirez.

- **Listeners** open one page and press Listen. The colors change on every visit.
- **The host** broadcasts from [butt](https://danielnoethen.de/butt/) and an audio interface.
- **Guest DJs** go live from their browser with a private link. Nothing to install.

## Run it on a Mac

You need [Node.js](https://nodejs.org) and butt.

1. Double-click `Start Diamond Radio SF.command`, or run `node scripts/broadcast.js`.
2. The window shows a link for friends, a private link for a guest DJ, and the settings to copy into butt.
3. Press Play in butt to go on air.

The guest link changes each time the station starts, so old guests can't come back on their own. Type `links` in the window to see both links again, or `kick` to cut a guest off and make a new guest link.

### Use your own web address

Without this, the link for friends is a temporary one that changes every time. With it, the link is always the same. The page only loads while the station is running.

1. Buy a web address at Cloudflare, or move yours there.
2. Run `cloudflared tunnel login` once and pick that address.
3. If it isn't `diamondradiosf.stream`, add `PUBLIC_ADDRESS=your-address.com` to `backend/.env`.

The next start connects it. Never share the files in `~/.cloudflared`.

## Run it on a server

This gives the station a permanent address that stays up when the Mac is off.

1. Rent a small Ubuntu 24.04 server (1 GB of memory is enough).
2. Point your web address, and `www`, at the server.
3. On the server, as root:

   ```
   curl -fsSLO https://raw.githubusercontent.com/joeramirez07/radio-show-app/main/deploy/setup.sh
   bash setup.sh your-address.com
   ```

It prints the website address, the Admin password and the settings for butt. The station starts with the server and restarts itself after a crash. Run `diamondradio-update` to get new changes from GitHub.

Guest links are made on the Admin page.

## Settings

The first start creates `backend/.env` with random passwords. That file is never uploaded. It can also hold:

| Setting | What it does |
| --- | --- |
| `MONGODB_URI` | Database for the show schedule. Optional: live audio works without it. |
| `PUBLIC_ADDRESS` | The station's web address, `diamondradiosf.stream` by default |
| `PORT` | Website port, 4000 by default |
| `SOURCE_PORT` | Port butt connects to, 8000 by default |

To change the DJ name, edit `DJ` in `backend/live/liveServer.js`. To change the city, edit `backend/routes/weather.js`.

## How it works

butt (or a guest's browser) sends MP3 to the Node server, which passes it straight on to everyone listening.

- `backend/live` receives the broadcast and the guest DJs
- `backend/routes` has the stream, weather, shows and schedule
- `frontend` is the React website, plus the start of an iPhone app

Weather data by [Open-Meteo](https://open-meteo.com/).
