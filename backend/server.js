// backend/server.js
const path = require('path');
const fs = require('fs');
const express = require('express');
const logger = require('morgan');
const cors = require('cors');

require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });
require('./db');
const live = require('./live/liveServer');
const guests = require('./live/guests');
const requireDb = require('./middleware/requireDb');

const app = express();

/* ------------------- CORS ------------------- */
// The website is served from here, so it needs no entry. These are the
// dev server and the iPhone app.
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'capacitor://localhost'],
}));

/* --------------- Core middleware ------------ */
app.use(logger('dev', { skip: (req) => ['/api/stream/status', '/api/weather'].includes(req.originalUrl) }));
app.use(express.json());

/* ------------------- API -------------------- */
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/stream', require('./routes/stream'));
app.use('/api/guests', guests.router);
app.use('/api/weather', require('./routes/weather'));
app.use('/api/shows', requireDb, require('./routes/shows'));
app.use('/api/schedule', requireDb, require('./routes/schedule'));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

/* ------------- Built website ---------------- */
const distPath = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(path.join(distPath, 'index.html'))) {
  app.use(express.static(distPath));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
}

/* ------------------- Boot ------------------- */
const port = process.env.PORT || 4000;
const server = app.listen(port, process.env.HOST, (err) => {
  if (err) {
    console.error(`Can't open port ${port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`The express app is listening on ${port}`);
});
guests.attach(server);
const { SOURCE_PORT, SOURCE_PASSWORD, SOURCE_CERT, SOURCE_KEY } = process.env;
live.start({
  port: Number(SOURCE_PORT) || 8000,
  password: SOURCE_PASSWORD,
  certificate: SOURCE_CERT && SOURCE_KEY ? { cert: SOURCE_CERT, key: SOURCE_KEY } : null,
});

module.exports = app;
