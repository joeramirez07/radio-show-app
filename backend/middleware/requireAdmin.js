// backend/middleware/requireAdmin.js
const { sameSecret } = require('../live/liveServer');

module.exports = (req, res, next) => {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return res.status(503).json({ error: 'ADMIN_PASSWORD is not set' });
  const given = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!sameSecret(given, password)) return res.status(401).json({ error: 'Wrong password' });
  next();
};
