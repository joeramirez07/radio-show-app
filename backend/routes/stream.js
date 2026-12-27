// backend/routes/stream.js
const router = require('express').Router();
const live = require('../live/liveServer');

router.get('/status', (_req, res) => res.set('Cache-Control', 'no-store').json(live.status()));
router.get('/live', live.listen);

module.exports = router;
