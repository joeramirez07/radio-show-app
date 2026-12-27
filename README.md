# La Rosa Radio

A live internet radio station from San Francisco, California, hosted by DJ Joe Ramirez.

- **Listeners** open one page and press Listen. The background follows the real weather in San Francisco.
- **The host** broadcasts from [butt](https://danielnoethen.de/butt/) and an audio interface.
- **Guest DJs** go live from their browser with a private link. Nothing to install.

## Run it on a Mac

You need [Node.js](https://nodejs.org) and butt.

1. Double-click `Start La Rosa Radio.command`, or run `node scripts/broadcast.js`.
2. The window shows a link for friends, a private link for a guest DJ, and the settings to copy into butt.
3. Press Play in butt to go on air.

The links are temporary. They change each time the station starts.

## Settings

The first start creates `backend/.env` with random passwords. That file is never uploaded. It can also hold:

| Setting | What it does |
| --- | --- |
| `MONGODB_URI` | Database for the show schedule. Optional: live audio works without it. |
| `PORT` | Website port, 4000 by default |
| `SOURCE_PORT` | Port butt connects to, 8000 by default |

To change the DJ name, edit `DJ` in `backend/live/liveServer.js`. To change the city, edit `backend/routes/weather.js`.

## How it works

butt (or a guest's browser) sends MP3 to the Node server, which passes it straight on to everyone listening.

- `backend/live` receives the broadcast and the guest DJs
- `backend/routes` has the stream, weather, shows and schedule
- `frontend` is the React website, plus the start of an iPhone app

Weather data by [Open-Meteo](https://open-meteo.com/).
