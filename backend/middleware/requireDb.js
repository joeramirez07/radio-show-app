// backend/middleware/requireDb.js
// The live stream works without the database; shows and schedule don't.
const mongoose = require('mongoose');

module.exports = (_req, res, next) =>
  mongoose.connection.readyState === 1
    ? next()
    : res.status(503).json({ error: 'The show database is not connected' });
