// backend/routes/shows.js
const router = require('express').Router();
const requireAdmin = require('../middleware/requireAdmin');
const { createShow, listShows, getShowBySlug, deleteShow } = require('../controllers/showsController');

router.get('/', listShows);
router.get('/:slug', getShowBySlug);
router.post('/', requireAdmin, createShow);
router.delete('/:id', requireAdmin, deleteShow);

module.exports = router;
